#!/bin/sh
# Open a local book, manga, PDF, or EPUB on Kindle Colorsoft (firmware 5.20.3).
# $1 = exact p_location from /var/local/cc.db (e.g. /mnt/us/documents/... or /mnt/base-us/documents/...)
# $2 = cdeKey / ASIN (optional)
# $3 = cdeType (optional)
# $4 = uuid (optional)

filepath="$1"
cde_key="$2"
cde_type="$3"
uuid="$4"

check_path=$(printf '%s' "$filepath" | sed 's#^/mnt/base-us/#/mnt/us/#')

# 1. CBZ/CBR comics (or EPUB when native KPP EPUB mod is not active) -> KOReader if installed
case "$check_path" in
  *.cbz|*.CBZ|*.cbr|*.CBR)
    if [ -x /mnt/us/koreader/koreader.sh ]; then
      /mnt/us/koreader/koreader.sh "$check_path" >/dev/null 2>&1 &
      exit 0
    fi
    ;;
  *.epub|*.EPUB)
    if [ ! -f /var/local/ENABLE_KPPREADER ] && [ -x /mnt/us/koreader/koreader.sh ]; then
      /mnt/us/koreader/koreader.sh "$check_path" >/dev/null 2>&1 &
      exit 0
    fi
    ;;
esac

# 2. Catalog-indexed books (Amazon KFX/AZW3/MOBI/PDF with a cdeKey in cc.db):
#    Use asin + type first — never triggers "item has been removed" path mismatches!
if [ -x /usr/bin/lipc-set-prop ]; then
  if [ -n "$cde_key" ]; then
    t="${cde_type:-EBOK}"
    if /usr/bin/lipc-set-prop com.lab126.appmgrd start "app://com.lab126.booklet.reader/?asin=${cde_key}&type=${t}" >/dev/null 2>&1; then
      exit 0
    fi
  fi

  # 3. Sideloaded documents without a cdeKey: pass exact file:// URI matching cc.db p_location
  if [ -n "$filepath" ]; then
    enc_path=$(printf '%s' "$filepath" | sed \
      -e 's/%/%25/g' \
      -e 's/ /%20/g' \
      -e 's/#/%23/g' \
      -e 's/?/%3F/g' \
      -e 's/&/%26/g')
    /usr/bin/lipc-set-prop com.lab126.appmgrd start "app://com.lab126.booklet.reader/file://${enc_path}" >/dev/null 2>&1 || true
  fi
fi

exit 0
