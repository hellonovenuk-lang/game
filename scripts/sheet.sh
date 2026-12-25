#!/bin/bash
# sheet.sh out.png a.png b.png ... : contact sheet
out=$1; shift; montage "$@" -tile $#x1 -geometry 390x844+4+0 "$out"
