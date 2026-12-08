# Development checks

From the project folder, with Node.js installed:

```sh
node test.js
node test-adaptive.js
node test-simulation-parity.js
node test-advanced.js
node test-session.js
```

The optional browser smoke test requires Python and Playwright with Chromium.
It inlines the local scripts and styles because file URL navigation was blocked in the development environment.
It tests the Classic interface, Adaptive confirmations, undo, conflicting responses, validation,
expansion approval and rejection, precision collisions, percentages and mobile layout. It also checks
Advanced mode setup, required blank ratings, reversed-order scoring, adaptation feedback, discomfort stop,
JSON export contents, objective scenario validation, and Advanced validation and precision handling.

```sh
pip install playwright
python -m playwright install chromium
python tests/browser-smoke.py
python tests/browser-session.py
```

To use an installed Chromium executable instead, set the `CHROMIUM_PATH` environment variable.
No dependencies are needed to use the website itself. These checks do not establish real-world
accuracy or verify GitHub Pages deployment.

The persistence browser test emulates the localStorage API across simulated page reloads because the sandbox blocks real-origin navigation. It checks backup downloads and imports, undo, partial Advanced evaluations, and restoring the discomfort stop. Real-origin storage and GitHub Pages should also be checked manually after deployment.

Run `node test-utilities.js`. Verify the game search, converter and result transfer in a normal browser.

Run `node test-research.js`. Check all profile controls, custom weights, budget persistence, CSV download and multi-report analysis in a browser.

Run `node test-increments.js` for optional discrete-grid candidates, recommendations, validation and backup replay. Confirm supported increments manually in your game.

Run `python tests/browser-release-train.py` (with Playwright Chromium) for milestone-specific UI checks. These use inlined assets and simulated localStorage; they do not verify real navigation, hosting, or live persistence.

### Method visualizer checks

Run `node test-visualizer.js` and `CHROMIUM_PATH=/usr/bin/chromium python tests/browser-visualizer.py` (Playwright required). The browser test inlines local files and emulates localStorage; verify real GitHub Pages refresh/resume separately.
