#!/bin/sh
# Open a local book, manga, PDF, or EPUB on Kindle Colorsoft (firmware 5.20.3).
# $1 = file path (/mnt/us/documents/...)
# $2 = cdeKey / ASIN (optional)
# $3 = cdeType (optional)
# $4 = uuid (optional)

filepath="$1"
cde_key="$2"
cde_type="$3"
uuid="$4"

urlencode_path() {
  printf '%s' "$1" | sed \
    -e 's/%/%25/g' \
    -e 's/ /%20/g' \
    -e 's/#/%23/g' \
    -e 's/?/%3F/g' \
    -e 's/&/%26/g'
}

enc_file_uri="file://$(urlencode_path "$filepath")"
enc_query_val=$(printf '%s' "$filepath" | sed \
  -e 's/%/%25/g' \
  -e 's/ /%20/g' \
  -e 's/#/%23/g' \
  -e 's/&/%26/g' \
  -e 's/?/%3F/g' \
  -e 's/+/%2B/g' \
  -e 's/=/%3D/g')

# 1. CBZ/CBR comics (or EPUB when native KPP EPUB mod is not active) -> KOReader if installed
case "$filepath" in
  *.cbz|*.CBZ|*.cbr|*.CBR)
    if [ -x /mnt/us/koreader/koreader.sh ]; then
      /mnt/us/koreader/koreader.sh "$filepath" >/dev/null 2>&1 &
      exit 0
    fi
    ;;
  *.epub|*.EPUB)
    if [ ! -f /var/local/ENABLE_KPPREADER ] && [ -x /mnt/us/koreader/koreader.sh ]; then
      /mnt/us/koreader/koreader.sh "$filepath" >/dev/null 2>&1 &
      exit 0
    fi
    ;;
esac

if [ -x /usr/bin/lipc-set-prop ]; then
  # 2. If catalog has a CDE key + type (Amazon / KFX / AZW3 / MOBI indexed books),
  #    Kindle 5.18-5.20 reader booklet accepts `app://com.lab126.booklet.reader/<file_uri>`
  #    and `asin` / `contentURI` routes via appmgrd.
  if [ -n "$filepath" ] && [ -f "$filepath" ]; then
    # Format A: `app://com.lab126.booklet.reader/file:///mnt/us/documents/...`
    if /usr/bin/lipc-set-prop com.lab126.appmgrd start "app://com.lab126.booklet.reader/${enc_file_uri}" >/dev/null 2>&1; then
      exit 0
    fi
    # Format B: `app://com.lab126.booklet.reader/?contentURI=file%3A%2F%2F...`
    if /usr/bin/lipc-set-prop com.lab126.appmgrd start "app://com.lab126.booklet.reader/?contentURI=file%3A%2F%2F${enc_query_val}" >/dev/null 2>&1; then
      exit 0
    fi
  fi

  if [ -n "$cde_key" ]; then
    t="${cde_type:-EBOK}"
    if /usr/bin/lipc-set-prop com.lab126.appmgrd start "app://com.lab126.booklet.reader/?asin=${cde_key}&type=${t}" >/dev/null 2>&1; then
      exit 0
    fi
  fi
fi

exit 0
