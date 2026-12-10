#!/usr/bin/env bash
# Installs dependencies once per fresh cloud VM so subagents don't each pay for it.
# Local sessions: no-op.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
chmod +x scripts/*.sh 2>/dev/null
if [ -f package.json ] && [ ! -d node_modules ]; then
  if [ -f package-lock.json ]; then npm ci --no-audit --no-fund >/tmp/npm-install.log 2>&1
  else npm install --no-audit --no-fund >/tmp/npm-install.log 2>&1; fi \
    && echo "deps installed" || echo "npm install failed, see /tmp/npm-install.log"
fi
exit 0
