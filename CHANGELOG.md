# Changelog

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
