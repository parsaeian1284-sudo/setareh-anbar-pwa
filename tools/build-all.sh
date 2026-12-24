#!/bin/sh
# بازسازی کامل styles.css از نسخه‌ی main
#   sh tools/build-all.sh <main-styles.css>
set -e
SRC="${1:-/tmp/old.css}"
if [ ! -f "$SRC" ]; then
  echo "فایل مبدأ پیدا نشد: $SRC" >&2
  echo "مسیر درست را به‌عنوان آرگومان بده: sh tools/build-all.sh <main-styles.css>" >&2
  exit 1
fi
python3 tools/repalette.py "$SRC" styles.css
python3 tools/build_theme.py >> styles.css
python3 tools/purge_maroon.py
python3 tools/fix_legacy.py
echo "styles.css بازسازی شد"
