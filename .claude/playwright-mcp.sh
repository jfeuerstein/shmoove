#!/usr/bin/env bash
# Starts the Playwright MCP for portrait mobile playtesting (iPhone 15, touch,
# headless, fresh profile each run). "--caps vision" adds x/y clicks and drags,
# which a canvas game needs because its buttons aren't in the page's DOM.
#
# Cloud sessions can't download Playwright's browser (cdn.playwright.dev is not
# on the network allowlist), so reuse a Chromium already on the machine when
# there is one. On a Mac nothing matches and the MCP uses its own browser.
args=(--headless --browser chromium --device "iPhone 15" --isolated --caps vision)
for dir in "${PLAYWRIGHT_BROWSERS_PATH:-}" /opt/pw-browsers "$HOME/.cache/ms-playwright"; do
  [ -n "$dir" ] && [ -d "$dir" ] || continue
  exe=$(ls -d "$dir"/chromium-*/chrome-linux*/chrome 2>/dev/null | sort -V | tail -1)
  if [ -n "$exe" ]; then args+=(--executable-path "$exe"); break; fi
done
exec npx -y @playwright/mcp@latest "${args[@]}"
