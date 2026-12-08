# Mathematical methodology

## Classic 180° PSA
ChaSam modified the original PSA initialization to use the sensitivity for a comfortable 180° turn. The original seven-round implementation is maintained as a benchmark. A round uses lower and upper candidates B(1-m), B(1+m), then averages B with the chosen candidate. The schedule is .50, .50, .40, .30, .20, .10, .05. It is a linear iterative approximation with binary feedback, not literal binary search.

## Adaptive PSA
The engine represents x = log(s / S), with S the positive baseline. Start with log(.5) and log(2). Test one-third and two-thirds of the retained log interval. A confirmed lower preference updates the upper endpoint to the higher test; a higher preference updates the lower endpoint to the lower test. Early decisions and slight preferences require reversed confirmation. Equal, unsure and contradictory responses have bounded handling. Default convergence U/L <= 1.10. The midpoint is an estimate, not proof of an optimum. Optional validation compares nearby challengers, which must win twice. Expansion requires approval. The assumptions of a single-peaked, stable preference function are not guaranteed in humans.

## Advanced Adaptive PSA
Shares the Adaptive engine. Normalize objective positive score ratios by log(1.10), time in reverse, accuracy differences by five percentage points, ratings by two points; clip to [-1,1]. Use median runs and equal scenario weights. Balanced hybrid score is .42 objective + .18 perceived + .40 comfort (or .60 perceived + .40 comfort without objective data). Other weights may be selected before a session. Adaptation, drift and variability checks screen uncertain data. Component disagreement requires confirmation rather than overriding directional evidence. Discomfort stops the test. Thresholds and weights are experimental, not calibrated probabilities.

## Interpretation and limits
All methods are estimators of preferences under the test conditions. The interval is not a confidence interval. Repeatability is not proof of a true optimum. Game display precision is a convention, not guaranteed input resolution. The separate converter assumes linear yaw and constant DPI. Calibration does not match FOV or zoom perception. Simulation profiles are synthetic, not human trial results.

## Optional precision profiles (v1.1)
Quick targets U/L <= 1.10, Thorough 1.05, Research 1.025. These targets can be unmet at the attempt budget. Advanced users may choose longer budgets independently. A smaller interval does not certify a more accurate or reproducible result.

## Discrete sensitivity option
If a verified zero-origin increment is supplied, the adaptive engine snaps candidates and midpoint estimates to supported settings. A confirmed strict preference excludes the losing discrete setting as well as the less promising side; the original continuous algorithm is unchanged by default. Game-specific limits and nonlinear settings are not inferred.
