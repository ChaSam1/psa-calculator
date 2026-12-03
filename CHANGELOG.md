# Changelog

## v0.7.1 Experimental

- Added local session saving, resume, discard and portable JSON backups for all modes.
- Preserved Advanced draft ratings, objective runs and undo history across resume.
- Added version-specific backup validation through engine replay.
- Added search interval, confirmation and validation summaries.
- Changed strong component disagreement to require confirmation for directional hybrid scores instead of automatically returning uncertainty. Adaptation, instability and discomfort safeguards remain.
- Clarified Classic as linear iterative approximation and Adaptive as logarithmic ternary search.
- Classic and Adaptive search engines, game presets and scoring weights remain unchanged.

## v0.7 Experimental

- Added Advanced Adaptive PSA as a separate calculation mode with subjective ratings and optional objective metrics.
- Added up to five named testing scenarios with three runs per candidate, using score, time or accuracy metrics.
- Integrated the tested hybrid scoring module with the existing adaptive search, confirmation and validation logic.
- Added adaptation and reliability checks, uncertainty feedback, and an explicit discomfort stop without a recommendation.
- Added voluntary JSON session export with algorithm configuration, recorded evaluations and results.
- Added Advanced-specific guidance and browser integration tests.
- Preserved Classic and standard Adaptive calculation engines and game presets.
- Session persistence, CSV export and configurable advanced budgets remain planned.

## v0.6 Experimental

- Integrates the redesigned Adaptive engine with six preference responses.
- Randomized A/B ordering and reversed confirmation, ten search attempts, optional four-attempt validation.
- Optional boundary expansion, undo, early stop and comparison history.
- Blocks feedback when displayed test settings are indistinguishable or nonpositive.
- Preserves Classic PSA and game presets.
- Credits ChaSam for the 180-degree modification and removes duplicate result messages.
- Advanced scoring, persistent sessions and exports are still pending.

## v0.5 Experimental

First experimental public release, based on the v0.2.1 prototype.

### Features

- Comfortable 180-degree turn as the starting sensitivity.
- Classic seven-comparison PSA mode based on the original spreadsheet.
- Experimental adaptive PSA mode with bounded search and preference-based narrowing.
- Game-specific display presets and custom decimal precision and percentage formatting.
- Full-precision internal calculations, comparison history, undo, and retest.
- Optional cm/360 estimates and final sensitivity validation.
- Simple and advanced tutorials.
- Readable source code and automated calculation and formatting tests.

### Known limitations

- Neither method has been validated as a way to find an objectively optimal sensitivity.
- Adaptive search bounds and stopping rules are experimental.
- Game formatting presets are provisional and do not convert sensitivity between games.
- Rounded display values may coincide; the calculator warns when this happens.
