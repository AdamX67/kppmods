#!/bin/sh
set -eu

# Trigger a clean full-panel waveform flash refresh on Kindle Colorsoft (Kaleido 3)
# without failing if a service/device node differs on firmware 5.20.3.
if [ -x /usr/sbin/eips ]; then
  /usr/sbin/eips -f -c >/dev/null 2>&1 || true
fi

if [ -x /usr/bin/lipc-set-prop ]; then
  /usr/bin/lipc-set-prop com.lab126.winmgr refreshScreen 1 >/dev/null 2>&1 || true
fi

exit 0
