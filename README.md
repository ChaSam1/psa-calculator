# 180° PSA Calculator

**Sensitivities, made easy**

**Current version: v0.5 Experimental**

This is the first experimental public release. Feedback on both calculation modes, game presets,
and usability is welcome. The recommendations are estimates, not guarantees of optimal performance.

A game-independent mouse sensitivity calculator based on a comfortable 180-degree turn rather than a
full revolution. It provides a seven-comparison recreation of the original spreadsheet and a
separate experimental adaptive mode.

## Getting started

Open `index.html` in a browser, with `style.css`, `engine.js`, `format.js` and `app.js` in the same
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

Classic uses spreads of 50%, 50%, 40%, 30%, 20%, 10%, and 5%. Each choice moves the base halfway
toward the preferred candidate. This reproduces the inferred original spreadsheet formula without
intermediate rounding.

Adaptive is experimental. It holds the spread on consistent directional choices and halves it on
reversals or ties. Candidates are bounded to 0.5–2 times the starting sensitivity, corresponding to
90–360 degrees per calibration movement. It ends at a 3.125% spread, within 1% of a boundary when
moving toward it, or after 14 comparisons. Results at boundaries or before convergence are
provisional. The range is a design choice, not a universal recommendation.

The cm/360 estimate assumes proportional in-game sensitivity, unchanged mouse settings and a
measured 180-degree distance. This is not a game-specific sensitivity converter. Neither mode is
validated as a method for finding a universally optimal sensitivity.

## Development

Run `node test.js` to test the calculation engine and display formatting. The tests cover sample
spreadsheet results, all 128 classic choice sequences, adaptive ties and boundary behavior, undo and
the physical distance formula.

Feedback and contributions are welcome. The name, visual style, adaptive algorithm, and feature set
are provisional. 
