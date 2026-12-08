# Changelog

## v1.3 BPSA engine preview (consolidated public update)

This package combines the v0.7.1–v1.3 milestones and their visualizer additions in one cumulative release. The individual milestone entries below are retained as development history, not a claim that each was published separately.

- Includes local saving, session backups, result summaries and the revised hybrid disagreement rule.
- Includes searchable game presets, sensitivity conversion, DPI/eDPI, physical distance calculations and optional confirmed increments.
- Includes configurable Advanced evaluations and budgets, CSV exports, local result history and research analysis.
- Includes optional precision profiles and consolidated methodology and testing documentation.
- Includes live Classic, Adaptive and Advanced visualizers, conversion visualization, visual-history JSON exports and saved-method comparison charts.
- Adds the independent Bayesian ordinal preference engine, active comparison selection, interactive educational demonstration, synthetic benchmark and regression tests.
- BPSA is not a selectable personal calculation mode. v1.4 private testing and v1.5 public experimental mode are not included. The model is still uncalibrated and benchmark limitations remain unresolved.
- No additional search or scoring changes were made during consolidation.

## v1.2 BPSA methodology preview

- Documented BPSA model and planned testing criteria.
- Existing public calculator remains unchanged; no Bayesian mode yet.
- Model assumptions and thresholds are provisional.

## v1.1 Experimental

- Optional Quick, Thorough and Research convergence profiles for both adaptive modes.
- Direct validation comparison against everyday sensitivity as an optional manual check.
- Standard defaults remain unchanged; precision is not accuracy.

## v1.0 Release candidate

- Consolidated mathematical documentation, community-testing release gates and automated regression runner.
- Keyboard focus and reduced-motion styling.
- Candidate only: human validation, real-origin persistence and live deployment remain release gates.

## v0.9 Beta candidate

- Advanced evaluation profiles, including custom performance and objective weights.
- Optional longer Advanced comparison budgets.
- CSV comparison exports and local multi-report analysis page.
- Community testing protocol.
- Human testing remains pending; beta candidate rather than validated beta.

## v0.8 Experimental

- Central game preset database and searchable game selector.
- Separate sensitivity utility: measured-distance or user-supplied yaw conversion, DPI conversion, eDPI, cm/360, explicit target step and rounding error.
- Transfer the displayed PSA result into the utility.
- Optional discrete Adaptive search uses a user-confirmed increment; display presets are not proof of game input increments.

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
