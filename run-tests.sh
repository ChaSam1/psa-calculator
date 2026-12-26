#!/bin/sh
set -eu
cd "$(dirname "$0")"
for file in ./*.js; do node --check "$file"; done
node tests/engine-tests.js
node tests/v151-bayesian-tests.js
if python -c 'import playwright' >/dev/null 2>&1 && command -v chromium >/dev/null 2>&1; then
    python tests/browser-smoke.py
else
    echo 'Browser test skipped: install Python Playwright and Chromium.'
fi
