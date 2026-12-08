# 180° PSA Calculator

**Sensitivities, made easy**

**Current version: v1.3 BPSA engine preview**

This is the consolidated public update covering v0.7.1 through v1.3, including the Method Visualizer editions. Install this package directly over an earlier release; intermediate packages are not required. Recommendations are estimates, not guarantees of optimal performance.

### What's included in the bulk update

- Session persistence, portable backups, and clearer result reasoning for all three modes.
- Live Classic, Adaptive and Advanced Adaptive visualizers and exportable comparison history.
- Searchable game presets, sensitivity conversion, DPI/eDPI, cm/360 and optional confirmed sensitivity increments.
- Advanced evaluation profiles, custom weights, longer testing budgets and CSV comparison exports.
- Local completed-result history, research report analysis and method comparison charts.
- Optional precision profiles, mathematical documentation and accessibility styling improvements.
- An interactive educational BPSA demonstration and independent experimental engine with synthetic benchmarks.

The public personal calculator still offers Classic, Adaptive and Advanced Adaptive PSA. BPSA is available only as an educational demonstration using a fixed example. The v1.4 private preview and v1.5 personal BPSA mode are excluded. This release does not imply that the stability or human-validation gates have been met.

A game-independent mouse sensitivity calculator based on a comfortable 180-degree turn rather than a
full revolution. It provides a seven-comparison recreation of the original spreadsheet and a
separate experimental adaptive mode with an optional advanced assessment interface.

## Getting started

Extract the entire package and open `index.html` in a browser. Keep all included files in the same directory structure. No server, dependencies, or build step are required.

1. Select a game display preset or set Custom precision and unit.
2. Find the in-game sensitivity that allows one comfortable 180-degree mouse movement.
3. Enter that sensitivity. Optionally measure the distance of that movement for cm/360 estimates.
4. Test both offered sensitivities with the same aiming tasks. Select the one you prefer.
5. Validate the final estimate against nearby settings over multiple sessions.

## Game display presets

The game dropdown controls decimal places and optional percent suffixes throughout comparisons,
history, results and validation. Custom supports 0–8 decimal places or automatic precision.
Percentage settings are entered as in-game numbers (3.05 for 3.05%), not fractions. Copy
recommendation copies the displayed numeric value without the percent sign, ready for numeric game
fields. The main calculator does not automatically convert game settings; the separate utility can convert a result. Internal calculations and cm/360 estimates retain
full precision. Presets are editable conventions, not verified limits for every game version or
configuration; if rounded values coincide or become zero, a warning suggests using a supported
higher precision or recalibrating.

## Modes

Classic is the original modified PSA method by ChaSam, using a 180-degree baseline. It uses spreads of 50%, 50%, 40%, 30%, 20%, 10%, and 5%. Each choice moves the base halfway
toward the preferred candidate. This reproduces the inferred original spreadsheet formula without
intermediate rounding. Classic is a linear iterative approximation with binary preference feedback, not a strict binary search.

Adaptive PSA uses logarithmic ternary search with an initial interval of 0.5–2 times the 180°
baseline. Test A and then B under comparable conditions and choose a strong or slight preference,
equal performance, or unsure. Early decisions and slight preferences require confirmation in
reversed order. Retests count toward the default ten-attempt search budget. You can finish early.
Default optional validation uses up to four further attempts to compare nearby challengers; a challenger
must win twice to replace the recommendation. Boundary expansion requires explicit approval.

The Adaptive interface disables feedback when the displayed pair rounds to the same value or
zero. Select a supported higher precision using Custom, or finish at the precision limit.
The format is locked during confirmation to preserve the same displayed values. By default, the engine
retains full numerical precision and uses the displayed values as approximations to its internal
candidates; it does not quantize the search unless the optional confirmed increment is supplied. Adaptive cm/360 values
use the displayed sensitivity. History preserves the values shown when a decision was made.
Changing the game preset does not convert values between games.

### Advanced Adaptive PSA

Select Advanced Adaptive PSA for detailed comparisons using the same search engine as standard Adaptive. The default attempt limits are the same; later optional budgets are described below. After testing A and B under comparable conditions, enter perceived
performance and physical comfort ratings from 1 to 10. Confirm that you have adapted to each.
If you cannot judge the comparison fairly, continue testing or use Unsure / Retest. An uncertain
attempt counts toward the search or validation budget. Stop if either setting causes physical discomfort.
The stop action suppresses the recommendation and disables validation and copying.

Objective measurements are optional. Before starting, choose up to five uniquely named repeatable
scenarios. Select score (higher is better), time (lower is better), or accuracy (0–100%) for each.
Enter three runs per candidate per scenario. All scenarios are equally weighted; do not use multiple
near-identical metrics unless you intend to increase their influence. Use identical settings and units
for A and B. The game display format and scenario list are fixed for the session. Everyday sensitivity
and DPI are optional context for exported data; neither changes the search algorithm.

With objective measurements, overall weights are 42% objective performance, 18% perceived
performance and 40% comfort. Without objective measurements, weights are 60% perceived performance
and 40% comfort. Typical performance uses medians. Positive scores and times use log ratios, accuracy
uses percentage-point differences, and subjective ratings use differences in rating points. The
normalization references are a factor of 1.10, five percentage points and two rating points,
respectively. Each component is clipped to [-1, 1]. Absolute combined scores of 0.15 and 0.35
are provisional slight and strong thresholds. Adaptation, variation and score drift can override directional preferences with Unsure. Strong component disagreement now downgrades a directional preference to Slight (confirmation required), rather than automatically discarding a meaningful weighted advantage. Equal requires explicit agreement and
small differences in every combined component. These settings are experimental, not validated.

Use **Export session (JSON)** to save a local record of committed comparisons, raw ratings and
runs, scoring output, displayed sensitivity values, search history, settings and version information.
An Unsure / Retest pressed without submitting ratings is recorded as a skipped evaluation, not
fabricated data. Undo removes the undone decision from the active exported history. Export is
voluntary; the website does not automatically transmit session data. The file is a research report,
not a resumable session. Advanced comparisons can also be exported as CSV.

The cm/360 estimate assumes proportional in-game sensitivity, unchanged mouse settings and a
measured 180-degree distance. The separate utility provides calibration-based conversion. None of the modes is
validated as a method for finding a universally optimal sensitivity.

## Saving and resuming tests

All three modes automatically save one active or completed session in browser local storage, including comparison history and undo state. Advanced also saves partially entered ratings and runs. After reopening, select **Resume saved session**. Starting a new test replaces the previous save after confirmation. Restart clears the save. **Download session backup** creates a resumable JSON file; **Import session backup** restores compatible backups from the v0.7.1–v1.3 series after replay validation. Compatibility is checked for each backup; finish important active tests or export reports before upgrading. Research report JSON from v0.7 is not a backup and cannot be imported. Backups are version-specific and validated by replaying the recorded engine transitions. Browser storage may be blocked, cleared, or unavailable in private browsing; use a downloaded backup for portability. No accounts or automatic uploads are used. One saved session per browser origin is supported; avoid working in multiple tabs simultaneously.

The Adaptive result summary reports search interval, search and validation attempts, confirmation attempts and validation status. The search interval is not a statistical confidence interval or necessarily a range of equally good performance. An accepted challenger can lie outside it.

## Development

Run `node test.js` to test the calculation engine and display formatting. The tests cover sample
spreadsheet results, all 128 classic choice sequences, adaptive ties and boundary behavior, undo and
the physical distance formula.

Run `node test-adaptive.js` and `node test-simulation-parity.js` for the redesigned engine.
The parity test reuses simulated players, not independent human data. The optional browser smoke
check is documented in `TESTING.md`. `adaptive-ui.js` contains the standard UI and
`adaptive-engine.js` contains the methodology and configurable constants. The Classic engine and default continuous search behavior remain unchanged.

Run `node test-advanced.js` for advanced scoring checks. `advanced-scoring.js` contains the experimental normalization and scoring rules, and `advanced-ui.js` contains the detailed form.
CSV export, customizable scoring weights and longer Advanced budgets are described below. Run `node test-session.js` for backup replay and validation checks. Feedback and contributions are welcome. The name, visual style, adaptive algorithm, and feature set
are provisional. 

## v0.8 utilities
The game display list is generated from `games.js`. Use the separate utility to convert by measured physical distance or known yaw. Use a verified target increment to see the rounded conversion and error. Adaptive and Advanced can optionally search a user-confirmed zero-origin increment grid; continuous search remains the default. The converter and presets assert no unverified game coefficients or actual input increments. Older documentation above describes the calculator itself, not this separate utility.

## v0.9 advanced research
Optional presets and custom weights are fixed at session setup. The budgets are ceilings, not mandatory counts. JSON reports preserve weights and effective engine configuration. Export comparisons as CSV or load multiple JSON research reports at `research.html`. The summary is descriptive, not a performance validation. The beta candidate has not received human testing. See `COMMUNITY-TESTING.md`.

## v1.0 release candidate
See `METHODOLOGY.md`, `RELEASE-GATES.md` and `COMMUNITY-TESTING.md`. Run `node run-tests.js` for all Node tests. Stable status depends on real player and live browser checks, not version number.

## v1.1 precision profiles
Optional finer convergence targets are shared by both adaptive modes. Default behavior and Classic remain unchanged. Everyday-sensitivity comparison is suggested as a separate manual validation step, not an automatic search adjustment.

## BPSA methodology preview
`BPSA-METHODOLOGY.md` defines the proposed Bayesian model. BPSA is not yet exposed in the calculator in this milestone.

## v1.3 engine preview
Run `node test-bayesian.js` and `node simulate-bayesian.js 8` for the ordinal preference engine and benchmark. BPSA is not exposed in the public calculator yet.

Completed Classic/Adaptive/Advanced results can be saved explicitly to local result history and reviewed in the research page. Identical summaries are deduplicated; retain JSON reports to distinguish independent tests. BPSA uses its separate research report format.

### Method visualizer

Open **Method visualizer** below the calculator to inspect the actual calculation state. It is collapsed by default and read-only. Classic shows the previous base, candidates, arithmetic update, and fixed spread schedule. Adaptive shows actual logarithmic bounds, comparison markers, interval history, and confirmation outcomes. Advanced adds the weighted contribution of the latest submitted evaluation and reliability flags. Graph positions use internal values; displayed test values are listed separately. A search interval is not a confidence interval. No search or scoring algorithms have changed.

The conversion visualizer compares physical turning distances and shows the raw and rounded outputs using your entered calibration.

The BPSA methodology visualizer is an educational example, not a player test. v1.2 uses a labeled conceptual illustration; v1.3 onward uses a fixed seeded example from the experimental engine.

The visualizer also provides a voluntary JSON transparency report, separate from resumable backups. It records the actual comparison history and (where applicable) hybrid scores or reconstructed posterior changes.

The research page can chart up to 15 saved results for the same game preset. This is descriptive, not a controlled test of accuracy. Custom presets are excluded because their scales may differ.
