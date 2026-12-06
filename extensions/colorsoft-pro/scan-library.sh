#!/bin/sh
# Scan /var/local/cc.db (Kindle Content Catalog) and /mnt/us/documents for
# real local books, comics, manga, PDFs, EPUBs, and cover thumbnails on 5.20.3.
# Outputs a clean JSON array; never fails even if sqlite3 or cc.db is absent.

printf '['
first=1

esc() {
  printf '%s' "$1" | tr '\r\n\t' '   ' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

emit_item() {
  id="$1"
  title="$2"
  author="$3"
  path="$4"
  pct="$5"
  cat="$6"
  cover="$7"
  cde_key="$8"
  cde_type="$9"
  mime="${10}"

  if [ "$first" -eq 0 ]; then
    printf ','
  fi
  first=0

  printf '{"id":"%s","title":"%s","author":"%s","path":"%s","progress":%s,"category":"%s","cover":"%s","cdeKey":"%s","cdeType":"%s","mimeType":"%s"}' \
    "$(esc "$id")" \
    "$(esc "$title")" \
    "$(esc "$author")" \
    "$(esc "$path")" \
    "${pct:-0}" \
    "$(esc "$cat")" \
    "$(esc "$cover")" \
    "$(esc "$cde_key")" \
    "$(esc "$cde_type")" \
    "$(esc "$mime")"
}

# 1. Query Kindle's Content Catalog SQLite DB (/var/local/cc.db)
#    CRITICAL: Keep exact `p_location` from cc.db (`/mnt/us/...` or `/mnt/base-us/...`)
#    because Kindle's reader checks string equality against cc.db!
if command -v sqlite3 >/dev/null 2>&1 && [ -r /var/local/cc.db ]; then
  sqlite3 -separator '|' /var/local/cc.db \
    "SELECT p_uuid, COALESCE(p_titles_0_nominal,''), COALESCE(p_authors_0_nominal,''), COALESCE(p_location,''), COALESCE(p_percentFinished,0), COALESCE(p_cdeKey,''), COALESCE(p_cdeType,''), COALESCE(p_mimeType,''), COALESCE(p_thumbnail,'') FROM Entries WHERE p_isArchived=0 AND p_type NOT LIKE '%Collection%' AND (p_location LIKE '/mnt/us/%' OR p_location LIKE '/mnt/base-us/%') AND p_location NOT LIKE '%.sh' AND p_location NOT LIKE '%.sdr%' ORDER BY p_lastAccess DESC LIMIT 48;" 2>/dev/null |
  while IFS='|' read -r uuid title author raw_loc pct cde_key cde_type mime thumb; do
    [ -n "$raw_loc" ] || continue
    check_loc=$(printf '%s' "$raw_loc" | sed 's#^/mnt/base-us/#/mnt/us/#')
    [ -f "$raw_loc" ] || [ -f "$check_loc" ] || continue
    if [ -z "$title" ]; then
      base=$(basename "$raw_loc")
      title="${base%.*}"
    fi
    [ -n "$author" ] || author="On Your Kindle"
    case "$raw_loc|$mime" in
      *.cbz*|*.cbr*|*.pdf*|*comic*|*Manga*|*manga*|*Comic*|*application/pdf*) cat="comics" ;;
      *) cat="book" ;;
    esac
    pct_int=$(printf '%s' "$pct" | awk '{printf "%d", $1 + 0}' 2>/dev/null || echo 0)
    cover_uri=""
    thumb_us=$(printf '%s' "$thumb" | sed 's#^/mnt/base-us/#/mnt/us/#')
    if [ -n "$thumb_us" ] && [ -f "$thumb_us" ]; then
      cover_uri="file://$thumb_us"
    elif [ -n "$cde_key" ]; then
      for cand in \
        "/mnt/us/system/thumbnails/thumbnail_${cde_key}_${cde_type}_portrait.jpg" \
        "/mnt/us/system/thumbnails/thumbnail_${cde_key}_${cde_type}_portrait.png" \
        "/var/local/thumbnails/${uuid}.jpg"
      do
        if [ -f "$cand" ]; then
          cover_uri="file://$cand"
          break
        fi
      done
    fi
    printf '%s|%s|%s|%s|%s|%s|%s|%s|%s|%s\n' \
      "$uuid" "$title" "$author" "$raw_loc" "$pct_int" "$cat" "$cover_uri" "$cde_key" "$cde_type" "$mime"
  done > /tmp/colorsoft_cc_scan.$$ 2>/dev/null || true

  if [ -s /tmp/colorsoft_cc_scan.$$ ]; then
    while IFS='|' read -r uuid title author loc pct cat cover cde_key cde_type mime; do
      emit_item "$uuid" "$title" "$author" "$loc" "$pct" "$cat" "$cover" "$cde_key" "$cde_type" "$mime"
    done < /tmp/colorsoft_cc_scan.$$
    rm -f /tmp/colorsoft_cc_scan.$$
    printf ']\n'
    exit 0
  fi
  rm -f /tmp/colorsoft_cc_scan.$$
fi

# 2. Fallback: scan /mnt/us/documents directly for e-books & comics
if [ -d /mnt/us/documents ]; then
  idx=0
  find /mnt/us/documents -maxdepth 3 -type f \( \
    -iname "*.azw3" -o -iname "*.azw" -o -iname "*.kfx" -o -iname "*.epub" -o \
    -iname "*.mobi" -o -iname "*.prc" -o -iname "*.pdf" -o -iname "*.cbz" \
  \) 2>/dev/null | head -n 48 | while IFS= read -r filepath; do
    idx=$((idx + 1))
    base=$(basename "$filepath")
    stem="${base%.*}"
    ext="${base##*.}"
    ext_upper=$(printf '%s' "$ext" | tr 'a-z' 'A-Z')
    dir_name=$(basename "$(dirname "$filepath")")
    if [ "$dir_name" = "documents" ]; then
      author="$ext_upper · On Your Kindle"
    else
      author="$dir_name · $ext_upper"
    fi
    case "$base" in
      *.cbz|*.cbr|*.pdf|*Manga*|*manga*|*Comic*|*comic*) cat="comics" ;;
      *) cat="book" ;;
    esac
    printf 'doc-%d|%s|%s|%s|0|%s||||\n' "$idx" "$stem" "$author" "$filepath" "$cat"
  done > /tmp/colorsoft_fs_scan.$$ 2>/dev/null || true

  if [ -s /tmp/colorsoft_fs_scan.$$ ]; then
    while IFS='|' read -r id title author loc pct cat cover cde_key cde_type mime; do
      emit_item "$id" "$title" "$author" "$loc" "$pct" "$cat" "$cover" "$cde_key" "$cde_type" "$mime"
    done < /tmp/colorsoft_fs_scan.$$
  fi
  rm -f /tmp/colorsoft_fs_scan.$$
fi

printf ']\n'
exit 0
