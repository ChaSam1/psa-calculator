# 180° PSA Calculator

**Sensitivities, made easy**

**Current version: v0.7.1 Experimental**

This experimental update adds session persistence, clearer results, and revised Advanced scoring. Recommendations
are estimates, not guarantees of optimal performance.

A game-independent mouse sensitivity calculator based on a comfortable 180-degree turn rather than a
full revolution. It provides a seven-comparison recreation of the original spreadsheet and a
separate experimental adaptive mode with an optional advanced assessment interface.

## Getting started

Open `index.html` in a browser, with `style.css`, `engine.js`, `format.js`, `adaptive-engine.js`, `advanced-scoring.js`, `advanced-ui.js`, `adaptive-ui.js`, `session-store.js` and `app.js` in the same
directory. No server, dependencies, or build step are required.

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
fields. No game-to-game conversion is performed. Internal calculations and cm/360 estimates retain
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
reversed order. Retests count toward the ten-attempt search budget. You can finish early.
Optional validation uses up to four further attempts to compare nearby challengers; a challenger
must win twice to replace the recommendation. Boundary expansion requires explicit approval.

The Adaptive interface disables feedback when the displayed pair rounds to the same value or
zero. Select a supported higher precision using Custom, or finish at the precision limit.
The format is locked during confirmation to preserve the same displayed values. The engine
retains full numerical precision and uses the displayed values as approximations to its internal
candidates; it does not quantize the search to a game's actual input step. Adaptive cm/360 values
use the displayed sensitivity. History preserves the values shown when a decision was made.
Changing the game preset does not convert values between games.

### Advanced Adaptive PSA

Select Advanced Adaptive PSA for detailed comparisons using the same search engine and attempt
limits as standard Adaptive. After testing A and B under comparable conditions, enter perceived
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
not a resumable session. CSV export remains planned.

The cm/360 estimate assumes proportional in-game sensitivity, unchanged mouse settings and a
measured 180-degree distance. This is not a game-specific sensitivity converter. None of the modes is
validated as a method for finding a universally optimal sensitivity.

## Saving and resuming tests

All three modes automatically save one active or completed session in browser local storage, including comparison history and undo state. Advanced also saves partially entered ratings and runs. After reopening, select **Resume saved session**. Starting a new test replaces the previous save after confirmation. Restart clears the save. **Download session backup** creates a resumable JSON file; **Import session backup** restores compatible v0.7.1 backups. Research report JSON from v0.7 is not a backup and cannot be imported. Backups are version-specific and validated by replaying the recorded engine transitions. Browser storage may be blocked, cleared, or unavailable in private browsing; use a downloaded backup for portability. No accounts or automatic uploads are used. One saved session per browser origin is supported; avoid working in multiple tabs simultaneously.

The Adaptive result summary reports search interval, search and validation attempts, confirmation attempts and validation status. The search interval is not a statistical confidence interval or necessarily a range of equally good performance. An accepted challenger can lie outside it.

## Development

Run `node test.js` to test the calculation engine and display formatting. The tests cover sample
spreadsheet results, all 128 classic choice sequences, adaptive ties and boundary behavior, undo and
the physical distance formula.

Run `node test-adaptive.js` and `node test-simulation-parity.js` for the redesigned engine.
The parity test reuses simulated players, not independent human data. The optional browser smoke
check is documented in `TESTING.md`. `adaptive-ui.js` contains the standard UI and
`adaptive-engine.js` contains the methodology and configurable constants. The classic engine and
formatting module remain unchanged.

Run `node test-advanced.js` for advanced scoring checks. `advanced-scoring.js` contains the experimental normalization and scoring rules, and `advanced-ui.js` contains the detailed form.
CSV export, customizable scoring weights and longer Advanced search budgets are not included in this build. Run `node test-session.js` for backup replay and validation checks. Feedback and contributions are welcome. The name, visual style, adaptive algorithm, and feature set
are provisional. 
