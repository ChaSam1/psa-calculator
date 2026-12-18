(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAAdvanced = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const VERSION = '1.5-hybrid.1';
    const PROFILES = Object.freeze({ balanced: [42, 18, 40], performance: [60, 20, 20], comfort: [25, 15, 60] });
    const clip = x => Math.max(-1, Math.min(1, x));
    function median(a) {
        const s = [...a].sort((x, y) => x - y);
        return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
    }
    function statistic(values, kind) {
        if (!Array.isArray(values) || values.length < 3 || values.some(x => !Number.isFinite(x) || (kind === 'accuracy' ? x < 0 || x > 100 : x <= 0))) throw Error('Enter at least three valid measurement runs for each candidate.');
        const mean = values.reduce((s, v) => s + v, 0) / values.length;
        const sd = Math.sqrt(values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length);
        return {
            median: median(values),
            mean,
            sd,
            cv: mean ? sd / mean : 0,
            drift: kind === 'accuracy' ? values.at(-1) - values[0] : Math.log(values.at(-1) / values[0])
        };
    }
    function evaluate(input) {
        if (!input || !input.a || !input.b) throw Error('Missing evaluation data.');
        const { a, b, scenarios = [], objective = false, equivalent = false, weights = [42, 18, 40] } = input;
        if ([a, b].some(x => x.discomfort)) return { response: 'unsure', action: 'stop-test', flags: ['physical-discomfort'] };
        for (const x of [a, b]) if (!Number.isInteger(x.performance) || x.performance < 1 || x.performance > 10 || !Number.isInteger(x.comfort) || x.comfort < 1 || x.comfort > 10) throw Error('Ratings must be integers between 1 and 10.');
        if (!Array.isArray(weights) || weights.length !== 3 || weights.some(x => !Number.isFinite(x) || x < 0) || Math.abs(weights.reduce((s, x) => s + x, 0) - 100) > 1e-9) throw Error('Scoring weights must add up to 100%.');
        const perceived = clip((b.performance - a.performance) / 2);
        const comfort = clip((b.comfort - a.comfort) / 2);
        let details = [];
        let objectiveDifference = null;
        if (objective) {
            if (!Array.isArray(scenarios) || !scenarios.length) throw Error('Objective testing requires at least one scenario.');
            const names = new Set();
            details = scenarios.map(s => {
                const name = String(s.name || '').trim(), kind = s.kind;
                if (!name || !['higher', 'lower', 'accuracy'].includes(kind) || names.has(name.toLowerCase())) throw Error('Scenario names must be unique and types valid.');
                names.add(name.toLowerCase());
                const sa = statistic(s.a, kind), sb = statistic(s.b, kind);
                if (s.a.length !== s.b.length) throw Error('Use the same number of runs per candidate.');
                const raw = kind === 'accuracy' ? sb.median - sa.median : Math.log(sb.median / sa.median) * (kind === 'lower' ? -1 : 1);
                const normalized = clip(raw / (kind === 'accuracy' ? 5 : Math.log(1.1)));
                const variable = [sa, sb].some(x => kind === 'accuracy' ? x.sd > 5 : x.cv > .10);
                const drifting = [sa, sb].some(x => Math.abs(x.drift) > (kind === 'accuracy' ? 5 : Math.log(1.1)));
                return {
                    name,
                    kind,
                    a: [...s.a],
                    b: [...s.b],
                    statsA: sa,
                    statsB: sb,
                    normalized,
                    variable,
                    drifting
                };
            });
            objectiveDifference = details.reduce((s, x) => s + x.normalized, 0) / details.length;
        }
        if (!objective && scenarios.length) throw Error('Scenarios require objective measurements.');
        // In subjective-only mode, distribute the objective weighting to perceived performance.
        const weightsUsed = objective ? [...weights] : [0, weights[0] + weights[1], weights[2]];
        const contributions = { objective: objective ? weightsUsed[0] / 100 * objectiveDifference : 0, perceived: weightsUsed[1] / 100 * perceived, comfort: weightsUsed[2] / 100 * comfort };
        const score = contributions.objective + contributions.perceived + contributions.comfort;
        const flags = [];
        if (!a.adapted || !b.adapted) flags.push('adaptation-incomplete');
        if (details.some(x => x.variable)) flags.push('variable-runs');
        if (details.some(x => x.drifting)) flags.push('performance-drift');
        const components = objective ? [objectiveDifference, perceived, comfort] : [perceived, comfort];
        const conflict = components.some(x => x >= .35) && components.some(x => x <= -.35);
        if (conflict) flags.push('performance-comfort-disagreement');
        let response = 'unsure';
        let strength = 'none';
        if (!flags.some(x => x !== 'performance-comfort-disagreement') && Math.abs(score) >= .15) {
            strength = conflict ? 'slight' : Math.abs(score) >= .35 ? 'strong' : 'slight';
            response = `${strength}-${score < 0 ? 'a' : 'b'}`;
        }
        else if (!flags.length && equivalent && components.every(x => Math.abs(x) < .15)) {
            response = 'equal';
        }
        return {
            version: VERSION,
            response,
            action: response === 'unsure' ? 'retest' : 'submit-preference',
            score,
            perceived,
            comfort,
            objectiveDifference,
            weightsUsed,
            contributions,
            details,
            flags,
            confirmationSuggested: conflict,
            role: 'advanced-evaluation'
        };

    }
    return Object.freeze({
        VERSION,
        PROFILES,
        evaluate,
        median,
        statistic
    });
});
