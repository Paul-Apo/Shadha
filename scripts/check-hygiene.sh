#!/usr/bin/env bash
# Checks the files tracked by git (including staged ones) for things that must
# never be committed to this public repository.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

MAX_BYTES=$((5 * 1024 * 1024))
PLACEHOLDER_PHONE="971500000000"
failed=0

fail() {
  echo "✗ $1"
  failed=1
}

mapfile -d '' files < <(git ls-files -z --cached)

for file in "${files[@]}"; do
  name="$(basename "$file")"
  lower="${name,,}"

  # Environment files, except the examples.
  if [[ "$name" =~ ^\.env(\..+)?$ && "$name" != ".env.example" ]]; then
    fail "Environment file: $file"
  fi

  # Audio and video.
  case "$lower" in
    *.mp3 | *.wav | *.m4a | *.aac | *.flac | *.ogg | *.opus | *.webm | *.mp4 | *.mov | *.avi | *.mkv)
      fail "Audio or video file: $file"
      ;;
  esac

  # Planning and process documents, and agent instruction files.
  case "$lower" in
    *sdlc* | plan.md | *-plan.md | decisions.md | agents.md | claude.md)
      fail "Planning or process document: $file"
      ;;
  esac

  # Large files.
  if [[ -f "$file" ]]; then
    size=$(stat -c %s "$file" 2>/dev/null || stat -f %z "$file")
    if ((size > MAX_BYTES)); then
      fail "File over 5 MB ($((size / 1024 / 1024)) MB): $file"
    fi
  fi
done

# UAE mobile numbers (+971 5X..., 00971 5X..., 05X...), except the placeholder.
phone_pattern='(\+|00)971[ -]?5[0-9][ -]?[0-9]{3}[ -]?[0-9]{4}|(^|[^0-9])05[0-9][ -]?[0-9]{3}[ -]?[0-9]{4}([^0-9]|$)'
while IFS= read -r match; do
  location="${match%%:*}"
  rest="${match#*:}"
  line="${rest%%:*}"
  number="${rest#*:}"
  digits="$(tr -cd '0-9' <<<"$number")"
  digits="${digits#00}"
  if [[ "$digits" == "$PLACEHOLDER_PHONE" ]]; then
    continue
  fi
  fail "Phone number in $location:$line (use the placeholder +$PLACEHOLDER_PHONE)"
done < <(git grep --cached -I -n -o -E "$phone_pattern" -- . ':!pnpm-lock.yaml' || true)

if ((failed)); then
  echo
  echo "Hygiene check failed. Remove these files or values before committing."
  exit 1
fi

echo "✓ Hygiene check passed (${#files[@]} files)."
