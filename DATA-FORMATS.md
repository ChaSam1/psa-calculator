# Local data formats

- `psa-v1.5-session-backup.json`: `format="psa-session-backup"`, `schema=1`, and a session with mode, full engine state, settings, history/checkpoints, optional assessments, draft fields. This format is resumable in the consolidated v1.5 application only.
- `psa-v1.5-research.json`: `format="psa-research-report"`, version, mode, settings, current engine state, raw assessments, optional everyday-vs-result preference, and final result. This is a research report, **not** a resumable backup.
- `psa-v1.5-transparency.json`: `format="psa-visual-history"`; includes the mathematical comparison history, scoring assessments, and BPSA posterior weights if applicable.
- `psa-v1.5-comparisons.csv`: flattened per-comparison history with normalized Advanced scores where present.
- `psa-completed-results.json` / `psa-completed-results.csv`: locally saved or voluntarily imported completed recommendations for local comparisons. Imports accept completed-results JSON and completed research-report JSON produced by v1.5.

All exports are explicit actions. `localStorage` is used for one active session and up to thirty completed recommendations if the browser permits it. Imported research reports are kept in memory only until tab close. Avoid sharing reports containing personal metadata unless you intend to disclose it.

Compatibility with v0.7/v0.7.1 backup exports is not established. Use original version of the app to finish or export those sessions before upgrading.
