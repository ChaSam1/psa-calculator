# Testing and quality gates — v1.5

## Automated checks

```bash
./run-tests.sh
node tests/synthetic-benchmark.js
```

The Node tests cover 128 Classic sequences, accurate round formula, Adaptive confirmation and no-elimination-on-uncertainty, precision profiles, quantized increments, 500 noisy-state transitions, hybrid scoring and reliability flags, Bayesian posterior normalization/replay/validation/expansion, conversion arithmetic and backup validation.

The Chromium test checks browser startup, all four modes, Advanced objective run entry, undo, session persistence through an emulated storage layer, visualizers, file download, and utility calculations at mobile width.

The synthetic benchmark contains 1,440 sessions with deterministic hypothetical player profiles. It is not a human study, and the profiles partially resemble assumptions built into the algorithms. Do not cite the benchmark as evidence that a method is more accurate for real people.

## Manual checks required before a public release

- [ ] Confirm the Git remote and repository still exist. Back up the current source and active session files before replacement.
- [ ] Open the website on the actual intended HTTPS origin and test `Start → comparison → refresh → Resume` (not merely in an inline browser test).
- [ ] Test all four methods in the deployed site, including a complete Classic seven-round session and both Adaptive validation choices.
- [ ] Verify both positive and zero-display/duplicate-increment guards with the actual target game settings.
- [ ] Test Advanced with and without objective runs, and confirm that missing adaptation produces an uncertain attempt.
- [ ] Test BPSA with contradictory responses, narrow/high-variance posterior, validation, and boundary behavior.
- [ ] Inspect the visualizer after an unsure response; intervals must not falsely appear narrowed.
- [ ] Confirm JSON backup download/import restores the current mode, state and partially entered ratings.
- [ ] Import multiple research reports, export comparison CSV and test no automatic network traffic.
- [ ] Confirm all controls are keyboard accessible on desktop and screen reader usage is understandable.
- [ ] Test on mobile Safari/Chrome and common game input precisions.
- [ ] Ask real players to independently test recommended sensitivities on separate days and record practical comfort and performance.

## Scientific validation gates

The algorithms and their stopping criteria are heuristics, not validated estimates of a unique biomechanical optimum. The single-peaked Bayesian model can fail when actual preferences are asymmetric or multimodal. Credible intervals in the interface are only conditional on its assumed likelihood and prior. Public BPSA use should be clearly marked experimental until controlled repeated testing supports reliability and calibration.

## Backup compatibility

The portable backup parser supports `format: psa-session-backup`, `schema: 1` for the new v1.5 application. Do not import v0.7 / v0.7.1 historical research JSON as if it were a resumable backup. Its data format cannot be assumed to match.
