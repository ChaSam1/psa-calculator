(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PSAAdvanced = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const VERSION = '0.9-scoring.1';
    // Provisional experimental values, not calibrated human thresholds.
    const CONFIG = Object.freeze({
        performanceWeight: 0.60,
        objectiveShare: 0.70,
        ratioReference: 1.10,
        accuracyReference: 5,
        ratingReference: 2,
        slightThreshold: 0.15,
        strongThreshold: 0.35,
        minimumRuns: 3,
        ratioVariabilityLimit: 0.10,
        accuracyVariabilityLimit: 5,
        ratioDriftLimit: Math.log(1.10),
        accuracyDriftLimit: 5
    });

    const clamp = value => Math.max(-1, Math.min(1, value));
    const mean = values => values.reduce((sum, x) => sum + x, 0) / values.length;

    function median(values) {
        const ordered = [...values].sort((a, b) => a - b);
        const middle = Math.floor(ordered.length / 2);
        return ordered.length % 2 ? ordered[middle] : (ordered[middle - 1] + ordered[middle]) / 2;
    }

    function rating(value) {
        if (!Number.isInteger(value) || value < 1 || value > 10) {
            throw Error('Ratings must be integers from 1 to 10.');
        }
        return value;
    }

    function runs(values, kind) {
        if (!Array.isArray(values) || values.length < CONFIG.minimumRuns ||
            values.some(x => !Number.isFinite(x) || (kind === 'accuracy' ? x < 0 || x > 100 : x <= 0))) {
            throw Error('Enter at least three valid runs per sensitivity. Ratio metrics must be positive; accuracy must be 0–100.');
        }
        const center = mean(values);
        const sd = Math.sqrt(mean(values.map(x => (x - center) ** 2)));
        const first = values[0];
        const last = values[values.length - 1];
        return {
            median: median(values),
            mean: center,
            sd,
            cv: kind === 'accuracy' ? null : sd / center,
            drift: kind === 'accuracy' ? last - first : Math.log(last) - Math.log(first)
        };
    }

    function scenario(metric) {
        const { name, kind, a, b } = metric;
        if (typeof name !== 'string' || !name.trim() || !['higher', 'lower', 'accuracy'].includes(kind)) {
            throw Error('Each scenario needs a name and a supported metric type.');
        }
        const statsA = runs(a, kind);
        const statsB = runs(b, kind);
        if (a.length !== b.length) throw Error('Use equal numbers of runs for A and B.');
        const accuracy = kind === 'accuracy';
        const rawDifference = accuracy ? statsB.median - statsA.median :
            (Math.log(statsB.median) - Math.log(statsA.median)) * (kind === 'lower' ? -1 : 1);
        const difference = clamp(rawDifference / (accuracy ? CONFIG.accuracyReference : Math.log(CONFIG.ratioReference)));
        const variable = [statsA, statsB].some(s => accuracy ? s.sd > CONFIG.accuracyVariabilityLimit : s.cv > CONFIG.ratioVariabilityLimit);
        // First-to-last change is a crude screening signal, not proof of adaptation.
        const drifting = [statsA, statsB].some(s => Math.abs(s.drift) > (accuracy ? CONFIG.accuracyDriftLimit : CONFIG.ratioDriftLimit));
        return { name, kind, a: [...a], b: [...b], statsA, statsB, rawDifference, difference, variable, drifting };
    }

    const PROFILES = Object.freeze({
        balanced: Object.freeze({ performanceWeight: .60, objectiveShare: .70 }),
        performance: Object.freeze({ performanceWeight: .80, objectiveShare: .75 }),
        comfort: Object.freeze({ performanceWeight: .40, objectiveShare: .625 })
    });
    function weights(options = PROFILES.balanced) {
        if (!options || !['performanceWeight', 'objectiveShare'].every(key => Number.isFinite(options[key]) && options[key] >= 0 && options[key] <= 1)) throw Error('Invalid evaluation weights.');
        return { performanceWeight: options.performanceWeight, objectiveShare: options.objectiveShare };
    }
    function evaluate(input, options) {
        const w = weights(options);
        const { a, b, scenarios = [], objective = false, equivalent = false } = input;
        if (!a || !b || !Array.isArray(scenarios)) throw Error('Missing comparison data.');
        if (typeof objective !== 'boolean' || typeof equivalent !== 'boolean') throw Error('Invalid assessment options.');
        if (![a.adapted, b.adapted, a.discomfort, b.discomfort].every(v => typeof v === 'boolean')) {
            throw Error('Record adaptation and discomfort for both candidates.');
        }
        if (a.discomfort || b.discomfort) {
            // Do not infer an optimum from a physically uncomfortable test.
            return { version: VERSION, response: null, action: 'stop-test', flags: ['physical-discomfort'] };
        }
        const perceived = clamp((rating(b.performance) - rating(a.performance)) / CONFIG.ratingReference);
        const comfort = clamp((rating(b.comfort) - rating(a.comfort)) / CONFIG.ratingReference);
        if (objective && !scenarios.length) throw Error('Objective mode requires at least one scenario.');
        if (!objective && scenarios.length) throw Error('Choose objective mode to include scenario data.');
        const details = scenarios.map(scenario);
        if (new Set(details.map(s => s.name.trim().toLowerCase())).size !== details.length) {
            throw Error('Scenario names must be unique.');
        }
        const objectiveDifference = objective ? mean(details.map(s => s.difference)) : null;
        const performance = objective ? w.objectiveShare * objectiveDifference + (1 - w.objectiveShare) * perceived : perceived;
        const score = w.performanceWeight * performance + (1 - w.performanceWeight) * comfort;
        const flags = [];
        if (!a.adapted || !b.adapted) flags.push('adaptation-incomplete');
        if (details.some(s => s.variable)) flags.push('variable-runs');
        if (details.some(s => s.drifting)) flags.push('performance-drift');
        const components = [
            ...(w.performanceWeight * (objective ? 1 - w.objectiveShare : 1) > 0 ? [perceived] : []),
            ...(1 - w.performanceWeight > 0 ? [comfort] : []),
            ...(objective && w.performanceWeight * w.objectiveShare > 0 ? [objectiveDifference] : [])
        ];
        if (components.some(v => v >= CONFIG.strongThreshold) && components.some(v => v <= -CONFIG.strongThreshold)) flags.push('component-disagreement');
        const magnitude = Math.abs(score);
        const side = score < 0 ? 'a' : 'b';
        let response = 'unsure';
        // Trade-offs are meaningful in a hybrid evaluation. Confirm a directional
        // result instead of automatically discarding it when components disagree.
        const hardFlags = flags.filter(flag => flag !== 'component-disagreement');
        const disagreement = flags.includes('component-disagreement');
        if (!hardFlags.length) {
            if (magnitude < CONFIG.slightThreshold) {
                // A near-zero net score alone is not evidence of equivalence.
                if (equivalent && components.every(v => Math.abs(v) < CONFIG.slightThreshold)) response = 'equal';
            } else {
                response = `${magnitude >= CONFIG.strongThreshold && !disagreement ? 'strong' : 'slight'}-${side}`;
            }
        }
        return { version: VERSION, weights: w, score, objectiveDifference, perceived, comfort, details, flags, response,
            action: response === 'unsure' ? 'retest' : 'submit-preference' };
    }

    return Object.freeze({ VERSION, CONFIG, PROFILES, weights, evaluate });
});
