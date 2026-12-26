# Changelog

## v1.5.1 Experimental — Accessibility and usability

- Limits nearly identical BPSA probe pairs regardless of A/B order, using displayed precision; limited retests are explicitly labeled.
- Explores new widths and centers; adds honest early-stop reasons for diminishing returns, uncertainty and lack of distinct pairs.
- Adds confirmed clipboard status and manual fallback for testing and recommendation copy buttons.
- Adds four color palettes and independent reading-friendly and number-friendly layouts, saved locally.
- Charts use palette variables, text labels and dashed/solid prior/current lines.
- Comparison history collapses separately and scrolls inside its panel.
- Classic, Adaptive and Advanced calculation engines are unchanged.
- Requires further real-player and accessibility testing.

## v1.5 Experimental — Consolidated major update (December 2026)

Combines the previously planned v0.7.1–v1.5 milestones into one standalone application. The original release train is replaced by a single experimental release package.

### Four calculation methods
- Preserves the documented seven-round Classic 180° PSA multiplier method.
- Provides logarithmic ternary Adaptive PSA, confirmations, validation and optional expansion.
- Offers Advanced hybrid subjective/objective scoring, adaptation checks and custom testing configurations.
- Introduces Bayesian PSA (BPSA Experimental), probability updates, model-based candidate selection, optional hybrid evaluation and probabilistic visualizer.

### Reliability and productivity
- Local auto-save/resume, backups, imported backup validation, undo, and physical-discomfort stops.
- Optional everyday-sensitivity comparisons, completed result history and relative change summaries.
- Quick / Thorough / Research budgets and precision profiles.

### Utilities
- Centralized game formatting presets with quick filtering.
- Player-supplied sensitivity increment support for Adaptive/BPSA; original Classic unchanged.
- Converter using manual verified yaw coefficients or physical movement measurement.
- DPI, eDPI, cm/360 and source-to-target conversion process visualization.

### Advanced research and transparency
- Custom evaluation profiles and objective scenario configurations.
- CSV/JSON comparison exports, portable backups, separate research reports, imported research analysis and local completed-result comparisons.
- Live method visualizers, step-by-step explanations, previous vs current Bayesian posterior, hybrid component contribution charts and histories.
- Lightweight guides, keyboard controls and reduced-motion support.

### Provenance and limitations
The v1.5 source was reconstructed from the documented methodology and scope because the previously generated ZIP release files and the linked PSA GitHub source were not available in this session. It is *not* a byte-identical merge of those files. Older session-backup migration is not implemented or claimed. This is an experimental mega-release that still requires live-origin testing and human evaluation. The BPSA model has known asymmetric/multimodal preference limitations.
