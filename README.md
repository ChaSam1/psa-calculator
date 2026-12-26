# 180° PSA Calculator — v1.5.1 Experimental

**Sensitivities, made easy**

This is a single, standalone browser application that combines the planned PSA utilities, usability, research and transparency features with **Bayesian PSA (BPSA) as an experimental fourth calculation mode**.

**Important provenance notice:** This v1.5 package was reconstructed as a self-contained application from the documented methodology and project plan. The old release archives and the original GitHub repository source were not accessible while preparing it. Therefore this package has not been proven byte-for-byte compatible with older v0.7–v1.3 source, and old backup schema compatibility is **not** guaranteed. Make a complete backup of the current repository and export any active user sessions before upgrading.

## Accessibility and BPSA improvements

Use **Accessibility and display preferences** near the top of the page. Standard, protanopia, deuteranopia and tritanopia palettes can be combined independently with reading-friendly and number-friendly layouts. Preferences stay on this device. These are optional design aids, not a guarantee that one palette or font works for everyone; they do not modify numerical precision or results.

Copy controls confirm success only after the clipboard operation resolves, with a manual fallback on failure. Comparison history can be expanded independently.

BPSA limits near-identical retests using a rolling window of four prior displayed pairs, regardless of A/B order. It explores other centers and widths when the cap is reached and can stop for diminishing returns or repeated uncertainty. Early stops are not model convergence. The underlying likelihood remains experimental and unvalidated for real-player accuracy.

## Getting started

Open `index.html` with its adjacent JavaScript and CSS files in the same folder. It requires no framework, server or online dependency. Browser privacy policies may restrict local storage on `file://` addresses; a normal website origin is more reliable for save/resume. No user account is required.

1. Determine your comfortable **180°** mouse movement and the corresponding in-game sensitivity.
2. Choose one of the four methodologies and select a game display preset.
3. Test the candidates with comparable practice tasks, allowing adequate adaptation before responding.
4. Open the optional **Method visualizer** to inspect each step and the mathematical evidence.
5. Finish, optionally validate the result, and export or save the report. Verify it again during regular gameplay.

## Four methodologies

| Mode | Core mathematics | Interaction |
|---|---|---|
| Classic 180° PSA | Seven fixed, linear iterative adjustments, averaging toward each chosen candidate | Original lower/higher binary feedback |
| Adaptive PSA | Logarithmic ternary interval search, reversed-order confirmations, optional validation | Strong/slight A/B, equal or unsure |
| Advanced Adaptive PSA | Same logarithmic search with hybrid normalized scoring | Perceived performance, physical comfort and optional objective runs |
| BPSA Experimental | Noise-aware Bayesian posterior over a grid of log sensitivities; model-guided next pairs | Basic preferences or optional hybrid evaluation |

Classic is **not strict binary search**, and Advanced is not a different search from standard Adaptive. The original modified 180° Classic method is attributed to ChaSam. The algorithms are estimates rather than guarantees of an ideal sensitivity.

## Combined features

- Local auto-save and session resume; portable **v1.5 backup JSON** and replayable state.
- Undo and stop-for-discomfort safeguards.
- Customizable Advanced weights and Balanced / Performance-focused / Comfort-focused profiles.
- Optional measured scores, completion times or accuracy values, three runs per candidate per scenario; up to five uniquely named scenarios.
- Quick / Thorough / Research search budgets and precision targets.
- Game display presets, a quick filter, and optional user-confirmed discrete sensitivity increments for Adaptive and BPSA. Classic keeps its original calculation.
- Game-to-game conversions using supplied verified yaw coefficients, or a measured cm/180 calibration; DPI, eDPI and cm/360 utilities.
- Local saved-completion history, same-game method comparison chart and repeatability range indicator.
- Voluntary JSON/CSV exports and importing **v1.5 research reports** for local research comparisons.
- Live collapsible visualizers for each method, round-by-round history, Advanced scoring breakdown and Bayesian posterior/previous-posterior curves.
- Optional comparison of the final recommendation against everyday sensitivity, recorded without secretly adjusting the result.
- Concise and advanced tutorials, keyboard-accessible controls and reduced-motion styling.

### Privacy and backup compatibility

Nothing is uploaded automatically. Active sessions and saved completed results use browser local storage where available. Imported research reports are retained only until the tab is closed. JSON backup and report files are downloaded only on request. The v1.5 backup format is not intended as a drop-in import format for v0.7.1 or prior exported research files. Always export your active session before major upgrades.

### Conversion limitations

A display preset does **not** prove a game's actual accepted sensitivity increments, angular conversion or maximum value. The app never fabricates game yaw constants. For physical equivalence, you must supply source/target yaw coefficients or a measured source cm/180 distance and a verified target yaw coefficient. eDPI is not automatically equivalent across games.

### Bayesian limitations

BPSA's grid assumes a single-peaked, stationary preference curve. Its noisy-response likelihoods, candidate acquisition choices, mixing floor and stopping threshold are *experimental*. Model credible intervals are conditional on those assumptions and **not calibrated estimates of actual player accuracy**. A narrow posterior can be confidently wrong on asymmetric or multiple-peak preference profiles. A synthetic benchmark is included, but it is not evidence from human subjects. BPSA should be used as an optional research mode and directly compared with the established Classic and Adaptive results.

## Source files

- `classic-engine.js`: original seven-round iterative method reconstructed from the documented multiplier schedule.
- `adaptive-engine.js`: interval search, confirmation, validation, expansion and discrete increments.
- `advanced-scoring.js`: subjective/objective normalization, hybrid profiles, reliability flags.
- `bayesian-engine.js`: posterior grid, likelihood updates, candidate selection and model validation.
- `games.js`: display presets, quantization, calibration and converter formulas.
- `session-store.js`: local persistence, backup validation and locally completed results.
- `method-visualizer.js`: chart and comparison-history presentation independent of calculations.
- `app.js`: UI coordination, inputs, exports, local research analysis and event handlers.
- `index.html`, `style.css`: accessible responsive website.
- `tests/`: deterministic engine tests, Chromium browser tests and synthetic benchmark files.

No bundler, minifier or dependencies are necessary for the application itself. Code is kept readable and distributed as separate source files.

## Development tests

Run `./run-tests.sh` or `node tests/engine-tests.js`. The optional browser test requires Python Playwright and Chromium. The browser test uses **inline website assets and emulated local storage** because Chromium file-origin navigation is restricted in the test environment. Manual live-origin persistence testing is still required. `node tests/synthetic-benchmark.js` creates transparent, deterministic, synthetic comparison tables.

## Release readiness

This is a **v1.5 Experimental release candidate**, not a certified stable methodology. Software regression tests pass, but the BPSA response model still needs private human testing, especially for asymmetric and multimodal preferences. There is no claim that it is more accurate for actual players. The package was not pushed to GitHub while being prepared.
