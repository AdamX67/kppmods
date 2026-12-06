#!/bin/sh
# Scan /mnt/us/documents and Kindle catalog DB (/var/local/cc.db) for real
# user books, comics, PDFs, EPUBs, and cover thumbnails on firmware 5.20.3.
# Outputs a clean JSON array; never fails even if sqlite3 or cc.db is absent.

printf '['
first=1

emit_item() {
  id="$1"
  title="$2"
  author="$3"
  path="$4"
  pct="$5"
  cat="$6"
  cover="$7"

  # Escape quotes/backslashes/newlines for valid JSON
  esc() {
    printf '%s' "$1" | tr '\r\n\t' '   ' | sed 's/\\/\\\\/g; s/"/\\"/g'
  }

  if [ "$first" -eq 0 ]; then
    printf ','
  fi
  first=0

  printf '{"id":"%s","title":"%s","author":"%s","path":"%s","progress":%s,"category":"%s","cover":"%s"}' \
    "$(esc "$id")" \
    "$(esc "$title")" \
    "$(esc "$author")" \
    "$(esc "$path")" \
    "${pct:-0}" \
    "$(esc "$cat")" \
    "$(esc "$cover")"
}

# 1. Try Kindle's Content Catalog SQLite DB (/var/local/cc.db) first if sqlite3 exists
if command -v sqlite3 >/dev/null 2>&1 && [ -r /var/local/cc.db ]; then
  sqlite3 -separator '|' /var/local/cc.db \
    "SELECT p_uuid, COALESCE(p_titles_0_nominal,''), COALESCE(p_authors_0_nominal,''), COALESCE(p_location,''), COALESCE(p_percentFinished,0), COALESCE(p_cdeType,''), COALESCE(p_thumbnail,'') FROM Entries WHERE p_isArchived=0 AND p_type NOT LIKE '%Collection%' AND p_location LIKE '/mnt/us/%' ORDER BY p_lastAccess DESC LIMIT 36;" 2>/dev/null |
  while IFS='|' read -r uuid title author loc pct cde thumb; do
    [ -n "$loc" ] || continue
    [ -f "$loc" ] || continue
    if [ -z "$title" ]; then
      base=$(basename "$loc")
      title="${base%.*}"
    fi
    [ -n "$author" ] || author="Local Kindle Book"
    case "$loc" in
      *.cbz|*.cbr|*.pdf|*Manga*|*manga*|*Comic*|*comic*) cat="comics" ;;
      *) cat="book" ;;
    esac
    pct_int=$(printf '%s' "$pct" | awk '{printf "%d", $1 + 0}' 2>/dev/null || echo 0)
    cover_uri=""
    if [ -n "$thumb" ] && [ -f "$thumb" ]; then
      cover_uri="file://$thumb"
    fi
    printf '%s|%s|%s|%s|%s|%s|%s\n' "$uuid" "$title" "$author" "$loc" "$pct_int" "$cat" "$cover_uri"
  done > /tmp/colorsoft_cc_scan.$$ 2>/dev/null || true

  if [ -s /tmp/colorsoft_cc_scan.$$ ]; then
    while IFS='|' read -r uuid title author loc pct cat cover; do
      emit_item "$uuid" "$title" "$author" "$loc" "$pct" "$cat" "$cover"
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
    -iname "*.azw3" -o -iname "*.kfx" -o -iname "*.epub" -o \
    -iname "*.mobi" -o -iname "*.pdf" -o -iname "*.cbz" \
  \) 2>/dev/null | head -n 36 | while IFS= read -r filepath; do
    idx=$((idx + 1))
    base=$(basename "$filepath")
    stem="${base%.*}"
    ext="${base##*.}"
    ext_upper=$(printf '%s' "$ext" | tr 'a-z' 'A-Z')
    dir_name=$(basename "$(dirname "$filepath")")
    if [ "$dir_name" = "documents" ]; then
      author="$ext_upper · Local Document"
    else
      author="$dir_name · $ext_upper"
    fi
    case "$base" in
      *.cbz|*.cbr|*.pdf|*Manga*|*manga*|*Comic*|*comic*) cat="comics" ;;
      *) cat="book" ;;
    esac
    printf 'doc-%d|%s|%s|%s|0|%s|\n' "$idx" "$stem" "$author" "$filepath" "$cat"
  done > /tmp/colorsoft_fs_scan.$$ 2>/dev/null || true

  if [ -s /tmp/colorsoft_fs_scan.$$ ]; then
    while IFS='|' read -r id title author loc pct cat cover; do
      emit_item "$id" "$title" "$author" "$loc" "$pct" "$cat" "$cover"
    done < /tmp/colorsoft_fs_scan.$$
  fi
  rm -f /tmp/colorsoft_fs_scan.$$
fi

printf ']\n'
exit 0
