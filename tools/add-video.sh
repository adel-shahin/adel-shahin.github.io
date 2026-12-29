#!/usr/bin/env bash
# إضافة فيديو جديد للمنصة: ينسخ الملف، يطلّع صورة الغلاف، ويحدّث data/videos.json
# الاستخدام:
#   tools/add-video.sh lesson.mp4 "عنوان الدرس" "ثانية بكالوريا" "نحو" 2026-12-30 [id]
set -euo pipefail

FILE="${1:-}"; TITLE="${2:-}"; GRADE="${3:-}"; TOPIC="${4:-}"; DATE="${5:-}"; ID="${6:-}"
if [ -z "$FILE" ] || [ -z "$TITLE" ] || [ -z "$DATE" ]; then
  echo "الاستخدام: tools/add-video.sh <file.mp4> \"<العنوان>\" \"<الصف>\" \"<الفرع>\" <YYYY-MM-DD> [id]" >&2
  exit 2
fi
[ -f "$FILE" ] || { echo "مش لاقي الملف: $FILE" >&2; exit 1; }

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$ROOT/videos"

if [ -z "$ID" ]; then
  BASE="$(basename "${FILE%.*}")"
  ID="${DATE}-$(echo "$BASE" | tr '[:upper:] ' '[:lower:]-' | tr -cd 'a-z0-9-')"
fi

DEST="$ROOT/videos/${ID}.mp4"
POSTER="$ROOT/videos/${ID}.jpg"

cp "$FILE" "$DEST"

# صورة الغلاف من الفيديو نفسه (أول ثانية)
if command -v ffmpeg >/dev/null 2>&1; then
  ffmpeg -hide_banner -loglevel error -y -ss 1 -i "$DEST" -frames:v 1 -vf "scale=1280:-2" -q:v 4 "$POSTER" || true
fi

# المدة
DUR=""
if command -v ffprobe >/dev/null 2>&1; then
  SECS="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$DEST" | cut -d. -f1 || true)"
  if [ -n "${SECS:-}" ]; then
    DUR="$((SECS / 60)):$(printf '%02d' "$((SECS % 60))")"
  fi
fi

python3 - "$ROOT" "$ID" "$TITLE" "$GRADE" "$TOPIC" "$DATE" "$DUR" <<'PY'
import json, os, sys
root, vid, title, grade, topic, date, dur = sys.argv[1:8]
p = os.path.join(root, "data", "videos.json")
with open(p, encoding="utf-8") as f:
    data = json.load(f)
data["videos"] = [v for v in data.get("videos", []) if v.get("id") != vid]
entry = {
    "id": vid,
    "title": title,
    "grade": grade,
    "topic": topic,
    "date": date,
    "file": f"videos/{vid}.mp4",
}
poster = os.path.join(root, "videos", vid + ".jpg")
if os.path.exists(poster):
    entry["poster"] = f"videos/{vid}.jpg"
if dur:
    entry["duration"] = dur
entry["summary"] = ""
data["videos"].append(entry)
with open(p, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, indent=2)
    f.write("\n")
print("اتضاف في data/videos.json:", vid)
PY

echo "الفيديو: videos/${ID}.mp4"
[ -f "$POSTER" ] && echo "الغلاف: videos/${ID}.jpg"
echo "افتح data/videos.json واكتب سطر الوصف (summary) لو حبيت، وبعدين: git add -A && git commit -m 'فيديو: ${TITLE}' && git push"
