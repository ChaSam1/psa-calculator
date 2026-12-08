# BPSA synthetic benchmark

## Initial BPSA benchmark: a release blocker to investigate

At a maximum ten comparisons, across the seven in-domain synthetic profiles (eight sessions per profile), the average multiplicative approximation error is **4.45% Adaptive vs 6.89% BPSA**, with mean attempts 9.55 vs 6.09. The plateau uses distance outside its acceptable range. BPSA performs better in the consistent, noisy and early-mistake examples, but is much worse on asymmetric preferences (24.78% vs 4.31%); its nominal central 80% model interval covered none of the eight asymmetric or multi-peak optima. This exposes model misspecification and premature certainty. The results are not representative human evidence, and the new method is not universally superior. Investigate asymmetric/alternative utility models, response calibration and stopping criteria before public introduction. Do not treat the prepared v1.5 build as an approved release.
