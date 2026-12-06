#!/bin/sh
# Scan /var/local/cc.db (Kindle Content Catalog) and /mnt/us/documents for
# real local books, comics, manga, PDFs, EPUBs, nested folder paths, authors,
# formats, and last-opened timestamps.
# Outputs a clean JSON array; never fails even if sqlite3 or cc.db is absent.

printf '['
first=1

esc() {
  printf '%s' "$1" | tr '\r\n\t' '   ' | sed 's/\\/\\\\/g; s/"/\\"/g'
}

compute_rel_folder() {
  p=$(printf '%s' "$1" | sed 's#^/mnt/base-us/#/mnt/us/#')
  dir=$(dirname "$p")
  case "$dir" in
    /mnt/us/documents)
      printf 'Unsorted'
      ;;
    /mnt/us/documents/*)
      printf '%s' "${dir#/mnt/us/documents/}"
      ;;
    /mnt/us/*)
      printf '%s' "${dir#/mnt/us/}"
      ;;
    *)
      b=$(basename "$dir")
      [ -n "$b" ] && printf '%s' "$b" || printf 'Unsorted'
      ;;
  esac
}

compute_format() {
  loc="$1"
  ext="${loc##*.}"
  if [ "$ext" = "$loc" ] || [ -z "$ext" ]; then
    printf 'BOOK'
  else
    printf '%s' "$ext" | tr 'a-z' 'A-Z'
  fi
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
  folder="${10}"
  rel_folder="${11}"
  fmt="${12}"
  last_ts="${13}"

  if [ "$first" -eq 0 ]; then
    printf ','
  fi
  first=0

  printf '{"id":"%s","title":"%s","author":"%s","path":"%s","progress":%s,"category":"%s","cover":"%s","cdeKey":"%s","cdeType":"%s","folder":"%s","relFolder":"%s","format":"%s","lastAccess":%s}' \
    "$(esc "$id")" \
    "$(esc "$title")" \
    "$(esc "$author")" \
    "$(esc "$path")" \
    "${pct:-0}" \
    "$(esc "$cat")" \
    "$(esc "$cover")" \
    "$(esc "$cde_key")" \
    "$(esc "$cde_type")" \
    "$(esc "$folder")" \
    "$(esc "$rel_folder")" \
    "$(esc "$fmt")" \
    "${last_ts:-0}"
}

# 1. Query Kindle's Content Catalog SQLite DB (/var/local/cc.db)
#    Keep exact `p_location` so Kindle's reader never shows "item has been removed".
if command -v sqlite3 >/dev/null 2>&1 && [ -r /var/local/cc.db ]; then
  sqlite3 -separator '|' /var/local/cc.db \
    "SELECT p_uuid, COALESCE(p_titles_0_nominal,''), COALESCE(p_authors_0_nominal,''), COALESCE(p_location,''), COALESCE(p_percentFinished,0), COALESCE(p_cdeKey,''), COALESCE(p_cdeType,''), COALESCE(p_mimeType,''), COALESCE(p_thumbnail,''), COALESCE(p_lastAccess,0) FROM Entries WHERE p_isArchived=0 AND p_type NOT LIKE '%Collection%' AND (p_location LIKE '/mnt/us/%' OR p_location LIKE '/mnt/base-us/%') AND p_location NOT LIKE '%.sh' AND p_location NOT LIKE '%.sdr%' ORDER BY p_lastAccess DESC LIMIT 120;" 2>/dev/null |
  while IFS='|' read -r uuid title author raw_loc pct cde_key cde_type mime thumb last_ts; do
    [ -n "$raw_loc" ] || continue
    check_loc=$(printf '%s' "$raw_loc" | sed 's#^/mnt/base-us/#/mnt/us/#')
    [ -f "$raw_loc" ] || [ -f "$check_loc" ] || continue
    if [ -z "$title" ]; then
      base=$(basename "$raw_loc")
      title="${base%.*}"
    fi
    [ -n "$author" ] || author="Unknown Author"
    rel_folder=$(compute_rel_folder "$check_loc")
    folder_name=$(basename "$rel_folder")
    [ -n "$folder_name" ] || folder_name="Unsorted"
    fmt=$(compute_format "$check_loc")
    case "$raw_loc|$mime" in
      *.cbz*|*.cbr*|*.pdf*|*comic*|*Manga*|*manga*|*Comic*|*application/pdf*) cat="comics" ;;
      *) cat="book" ;;
    esac
    pct_int=$(printf '%s' "$pct" | awk '{printf "%d", $1 + 0}' 2>/dev/null || echo 0)
    ts_int=$(printf '%s' "$last_ts" | awk '{printf "%.0f", $1 + 0}' 2>/dev/null || echo 0)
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
    printf '%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s|%s\n' \
      "$uuid" "$title" "$author" "$raw_loc" "$pct_int" "$cat" "$cover_uri" "$cde_key" "$cde_type" "$folder_name" "$rel_folder" "$fmt" "$ts_int"
  done > /tmp/colorsoft_cc_scan.$$ 2>/dev/null || true

  if [ -s /tmp/colorsoft_cc_scan.$$ ]; then
    while IFS='|' read -r uuid title author raw_loc pct cat cover cde_key cde_type folder_name rel_folder fmt ts_int; do
      emit_item "$uuid" "$title" "$author" "$raw_loc" "$pct" "$cat" "$cover" "$cde_key" "$cde_type" "$folder_name" "$rel_folder" "$fmt" "$ts_int"
    done < /tmp/colorsoft_cc_scan.$$
    rm -f /tmp/colorsoft_cc_scan.$$
    printf ']\n'
    exit 0
  fi
  rm -f /tmp/colorsoft_cc_scan.$$
fi

# 2. Fallback: scan /mnt/us/documents directly for e-books & comics (nested up to 5 levels)
if [ -d /mnt/us/documents ]; then
  idx=0
  find /mnt/us/documents -maxdepth 5 -type f \( \
    -iname "*.azw3" -o -iname "*.azw" -o -iname "*.kfx" -o -iname "*.epub" -o \
    -iname "*.mobi" -o -iname "*.prc" -o -iname "*.pdf" -o -iname "*.cbz" \
  \) 2>/dev/null | head -n 120 | while IFS= read -r filepath; do
    idx=$((idx + 1))
    base=$(basename "$filepath")
    stem="${base%.*}"
    fmt=$(compute_format "$filepath")
    rel_folder=$(compute_rel_folder "$filepath")
    dir_name=$(basename "$rel_folder")
    if [ "$rel_folder" = "Unsorted" ]; then
      author="$fmt Book"
    else
      author="$dir_name"
    fi
    case "$base" in
      *.cbz|*.cbr|*.pdf|*Manga*|*manga*|*Comic*|*comic*) cat="comics" ;;
      *) cat="book" ;;
    esac
    printf 'doc-%d|%s|%s|%s|0|%s||||%s|%s|%s|0\n' "$idx" "$stem" "$author" "$filepath" "$cat" "$dir_name" "$rel_folder" "$fmt"
  done > /tmp/colorsoft_fs_scan.$$ 2>/dev/null || true

  if [ -s /tmp/colorsoft_fs_scan.$$ ]; then
    while IFS='|' read -r id title author loc pct cat cover cde_key cde_type folder_name rel_folder fmt ts_int; do
      emit_item "$id" "$title" "$author" "$loc" "$pct" "$cat" "$cover" "$cde_key" "$cde_type" "$folder_name" "$rel_folder" "$fmt" "$ts_int"
    done < /tmp/colorsoft_fs_scan.$$
  fi
  rm -f /tmp/colorsoft_fs_scan.$$
fi

printf ']\n'
exit 0
