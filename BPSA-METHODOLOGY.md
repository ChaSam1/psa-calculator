# Bayesian PSA (BPSA) experimental specification

ChaSam's 180° reference remains the starting anchor. Bayesian preference learning replaces hard elimination with probability updates. This specification is a proposed model, not a validated human performance method.

## State
Let z = ln(s / S). Initial bounds are ln(0.5) and ln(2); a log-uniform prior is represented by a finite equally spaced grid. Each grid point represents a hypothetical optimum. The posterior is a belief conditional on this model, not the probability of objectively optimal performance in the real world.

## Response likelihood
Use a single-peak log-distance utility with a smooth response model. For candidate A and B, d = |a-z| - |b-z|, where a,b are log sensitivities. P(B wins | z) = logistic(d / noise). A nonzero lapse probability prevents a hard zero likelihood. An ordinal likelihood partitions responses into strong A, slight A, equal, slight B and strong B using thresholds around d. An unsure response is uninformative; it uses one attempt without changing posterior. Update w_i' = w_i L_i / sum_j w_j L_j. All supported grid points retain positive weight.

## Candidate selection
Enumerate pairs on a coarse log grid, include quantiles and candidate values near the posterior median, reject pairs that collide at verified display precision, and maximize expected reduction in posterior entropy. Use an explicit tie-breaker and minimum log spacing; avoid testing pairs with nearly identical values. Record actual displayed values. Randomize A/B order with a reproducible seed.

## Stopping and evidence
Use configurable attempt budget, uncertainty width, precision limits and repeated unsure handling. Report a posterior median and central model interval, not calibrated confidence. Validate with direct comparisons against nearby candidates and everyday sensitivity; expansion requires permission and replay of previous evidence over an expanded grid. Preserve all observed responses, including contradictory ones. Hybrid evaluation is optional; use its reliability flags before mapping to ordinal feedback. Keep standard UI simple.

## Evaluation
Compare against Classic and Adaptive at matched maximum budgets (7,10,14,20); also report Classic's actual seven-comparison budget. Simulate ordinary preferences, noisy and wrong early decisions, broad preferences, bias, asymmetric/multiple peaks and out-of-domain optima. Separate parameter tuning from held-out evaluation. Assess error only where a meaningful simulated ground truth exists; for plateaus measure distance to acceptable region, for multiple peaks use utility regret. Record actual comparison counts, failures, and interval coverage under the simulated model. No human validation claim is allowed until independent real testing.

## Implemented engine (v1.3)
The ordinal model uses a logistic latent preference with cutpoints −0.10, −0.025, +0.025, +0.10 in log-distance units, noise 0.075 and a 6% uniform lapse mixture. It uses 101 log-spaced hypotheses, a coarse candidate pool with quantiles, and maximizes mutual information. The target is a central 80% model interval with ratio 1.10 / 1.05 / 1.025; at least five informative comparisons are required. Three consecutive unsure responses stop the search. Expansion may occur once with approval; it adds four attempts and replays search responses. Final validation uses up to four attempts. The model is not calibrated. `simulate-bayesian.js` is a held-out illustrative synthetic benchmark, not independent human evidence; profile definitions and parameter values are designer choices. The benchmark uses search only, not validation or expansion.
