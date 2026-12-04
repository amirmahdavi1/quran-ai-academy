#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

if ! node --input-type=module -e 'import "node:sqlite"; if (+process.versions.node.split(".")[0] < 24) process.exit(1)' >/dev/null 2>&1; then
  printf '%s\n' 'در Termux نسخهٔ جدید nodejs-lts را نصب کن تا SQLite در دسترس باشد.' >&2
  exit 1
fi

if [[ ! -d node_modules/linkedom ]]; then
  npm ci --no-audit --no-fund
fi

if [[ ! -e .env ]]; then
  IFS= read -rs -p 'توکن @QuranAcademyStudyBot از BotFather را وارد کن: ' bot_token
  printf '\n'
  TELEGRAM_BOT_TOKEN="$bot_token" node android-setup.mjs
  unset bot_token
fi

if command -v termux-wake-lock >/dev/null && command -v termux-wake-unlock >/dev/null; then
  if termux-wake-lock; then
    trap 'termux-wake-unlock' EXIT
  fi
fi

node --env-file=.env main.mjs
