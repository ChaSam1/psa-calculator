# v1.3 Engine Preview — Consolidated Update

Sensitivities, made easy

This release combines the prepared v0.7.1 through v1.3 updates into one cumulative package. It includes all three established calculation modes and the new transparency features.

## Highlights

- Automatic local saving, resume, portable JSON backups and improved recommendation summaries.
- Live Method Visualizers for Classic, Adaptive and Advanced Adaptive PSA, with comparison history, scoring contributions and JSON transparency reports.
- Searchable game selection, a centralized preset database, sensitivity conversion, DPI/eDPI and cm/360 tools, and optional user-confirmed in-game sensitivity increments.
- Advanced evaluation profiles, custom weights, extended testing budgets and CSV exports.
- Local completed-result history, multi-session research analysis and method comparison charts.
- Optional Quick, Thorough and Research convergence profiles, mathematical documentation and accessibility styling.
- Independent experimental Bayesian PSA engine, interactive educational probability demonstration and synthetic benchmark results.

## BPSA status

The BPSA methodology demonstration uses a fixed illustrative baseline and is not a personal sensitivity calculator. The private v1.4 interface and public v1.5 calculation mode are not included. The initial model underperforms Adaptive overall on the tested in-domain synthetic profiles and requires refinement, particularly for asymmetric preferences. See BPSA-BENCHMARK-NOTES.md. All recommendations remain estimates; this is not a human-validated stable release.

## Upgrade and deployment

Use this package instead of installing each milestone in sequence. Finish important active tests and download session backups and research reports before upgrading. Backup import is subject to replay validation. Preserve your existing .git directory and independent customizations.

1. Run `git status` and `git pull --ff-only origin main` in your existing repository before copying files. Resolve any conflicting local changes without forcing a reset.
2. Extract the ZIP into the repository root so index.html and its scripts remain together, and keep the tests directory intact.
3. Optionally run `node run-tests.js`.
4. Run `git add -A`, `git diff --cached --stat` and review the staged changes.
5. Run `git commit -m "v1.3: Consolidated sensitivity utilities, research and method visualizers"`.
6. Run `git push origin main`.
7. Check GitHub Actions and hard-refresh the live site. Verify the v1.3 label, all three methods, visualizers, converter, research page, and actual refresh/resume behavior.

Suggested release title: v1.3 Engine Preview — Consolidated Update
Suggested tag: v1.3-engine-preview
Mark as a pre-release.

The original Classic 180° method by ChaSam is retained. No algorithm changes were made for this consolidation. Automated checks are not proof of human accuracy; see RELEASE-GATES.md and TESTING.md.
