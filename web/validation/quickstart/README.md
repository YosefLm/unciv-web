# Quickstart browser smoke test

Serve the generated game at port 18082, then run from the repository root.

```powershell
python -m http.server 18082 --bind 127.0.0.1 --directory web/build/pages/game
# In another terminal
node web/validation/quickstart/run.cjs
```

Set PLAYWRIGHT_MODULE and CHROME_PATH for local installations if needed.
UNCIV_PREVIEW_URL and UNCIV_QUICKSTART_ARTIFACTS override the URL and output directory.

The runner uses a fresh browser context at 1280x720, selects English, and
clicks Quickstart. It checks browser errors and waits for three visual cues
in the default skin, the English flag, the new-game plus sign and the world
menu icon. If the layout changes, inspect the PNGs in
`web/build/validation/quickstart` before adjusting coordinates. The test
stops at the world screen and does not check movement or saved games.
