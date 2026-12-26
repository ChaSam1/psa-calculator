(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSABayesian = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const VERSION = '1.5-bayesian.1';
    const N = 241;
    const RESPONSES = Object.freeze(['strong-a', 'slight-a', 'equal', 'slight-b', 'strong-b', 'unsure']);
    const copy = x => JSON.parse(JSON.stringify(x));
    const logistic = x => 1 / (1 + Math.exp(-Math.max(-50, Math.min(50, x))));
    function prior(n = N) {
        return Array(n).fill(1 / n);
    }
    function create(initial, options = {}) {
        if (!Number.isFinite(initial) || initial < 1e-12 || initial > 1e12) throw Error('Enter a valid positive starting sensitivity.');
        const budget = Number(options.budget || 20), target = Number(options.target || .10), increment = Number(options.increment || 0);
        if (!Number.isInteger(budget) || budget < 6 || budget > 40 || !(target >= .03 && target <= .3) || !Number.isFinite(increment) || increment < 0 || increment > initial) throw Error('Invalid Bayesian testing configuration.');
        const seed = options.seed ?? Math.floor(Math.random() * 4294967296);
        if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw Error('Invalid seed.');
        const s = {
            version: VERSION,
            initial,
            budget,
            target,
            increment,
            decimals: options.decimals === 'auto' || (Number.isInteger(options.decimals) && options.decimals >= 0 && options.decimals <= 12) ? options.decimals : 'auto',
            seed,
            randomize: options.randomize !== false,
            phase: 'search',
            domainLower: Math.log(.5),
            domainUpper: Math.log(2),
            weights: prior(),
            previousWeights: null,
            history: [],
            searchAttempts: 0,
            validationAttempts: 0,
            pair: null,
            recommendation: null,
            searchReason: null,
            validationReason: null,
            expansionOffered: false,
            expanded: false,
            validationChoices: [],
            model: 'single-peak-noise-aware',
            likelihoodNoise: .10
        };
        nextSearch(s);
        return s;

    }
    function grid(s, i) {
        return s.domainLower + (s.domainUpper - s.domainLower) * i / (s.weights.length - 1);
    }
    function actual(s, log) {
        let value = s.initial * Math.exp(log);
        if (s.increment > 0) value = Number((Math.round(value / s.increment) * s.increment).toPrecision(14));
        return value;
    }
    function quantileLog(s, q) {
        let sum = 0;
        for (let i = 0; i < s.weights.length; i++) {
            sum += s.weights[i];
            if (sum >= q) return grid(s, i);
        }
        return s.domainUpper;
    }
    function stats(s) {
        const left = quantileLog(s, .10), median = quantileLog(s, .50), right = quantileLog(s, .90);
        const peak = s.weights.indexOf(Math.max(...s.weights));
        return {
            median: actual(s, median),
            mode: actual(s, grid(s, peak)),
            lower: actual(s, left),
            upper: actual(s, right),
            logSpan: right - left,
            edgeMass: s.weights.slice(0, 14).reduce((a, b) => a + b, 0) + s.weights.slice(-14).reduce((a, b) => a + b, 0),
            medianLog: median,
            lowerLog: left,
            upperLog: right
        };
    }
    function setPair(s, first, second, kind) {
        if (first >= second) throw Error('Candidates must be distinct and ordered.');
        if (s.increment > 0) {
            const a = actual(s, first), b = actual(s, second);
            if (a > 0 && b > 0 && a !== b) {
                first = Math.log(a / s.initial);
                second = Math.log(b / s.initial);
            }
        }
        let swapped = false;
        if (s.randomize) {
            s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
            swapped = s.seed >= 2147483648;
        }
        s.pair = {
            first,
            second,
            a: swapped ? second : first,
            b: swapped ? first : second,
            kind
        };
        return actual(s, first) > 0 && actual(s, second) > 0 && actual(s, first) !== actual(s, second);

    }
    function pair(s) {
        if (!s.pair) return null;
        return {
            a: actual(s, s.pair.a),
            b: actual(s, s.pair.b),
            first: actual(s, s.pair.first),
            second: actual(s, s.pair.second),
            kind: s.pair.kind,
            confirmation: false,
            retest: s.pair.kind === 'search' && s.history.slice(-4).some(h => {
                if (h.phase !== 'search' || !(h.a > 0 && h.b > 0)) return false;
                const old = [displayed(s, h.a), displayed(s, h.b)].sort((a, b) => a - b);
                const next = visible(s, s.pair.first, s.pair.second);
                return usable(old) && next.every((value, i) => Math.abs(Math.log(value / old[i])) <= Math.log(1.025));
            })
        };
    }
    function originalCandidates(s) {
        const st = stats(s);
        let low = quantileLog(s, .28), high = quantileLog(s, .72);
        // Preserve a physically meaningful test separation even after model variance shrinks.
        const mid = st.medianLog, half = Math.max(Math.log(1.07), Math.min(Math.log(1.32), (high - low) / 2));
        low = Math.max(s.domainLower, Math.min(low, mid - half));
        high = Math.min(s.domainUpper, Math.max(high, mid + half));
        if (high - low < Math.log(1.03)) {
            low = Math.max(s.domainLower, mid - Math.log(1.08));
            high = Math.min(s.domainUpper, mid + Math.log(1.08));
        }
        return [low, high];

    }
    // Match the displayed precision and ignore randomized A/B order.
    function displayed(s, value) {
        const d = s.decimals;
        return d === 'auto' || !Number.isInteger(d) || d < 0 || d > 12
            ? Number(value.toPrecision(10)) : Number(value.toFixed(d));
    }
    function visible(s, a, b) {
        return [displayed(s, actual(s, a)), displayed(s, actual(s, b))].sort((x, y) => x - y);
    }
    function usable(values) {
        return values.every(x => Number.isFinite(x) && x > 0) && values[1] / values[0] >= 1.03;
    }
    function selectCandidates(s) {
        const st = stats(s), mid = st.medianLog;
        const seen = s.history.filter(h => h.phase === 'search' && h.a > 0 && h.b > 0).slice(-4)
            .map(h => [displayed(s, h.a), displayed(s, h.b)].sort((a, b) => a - b))
            .filter(usable);
        // A small number of retests can help noisy preference judgments. Cap
        // close matches within a rolling window, rather than force unnecessary
        // wide exploration after every response.
        const novel = values => usable(values) && seen.filter(old =>
            values.every((value, i) => Math.abs(Math.log(value / old[i])) <= Math.log(1.025))).length < 3;
        const preferred = originalCandidates(s);
        if (novel(visible(s, ...preferred))) return preferred;
        // Alternate centers and widths; preference variance is a discrimination
        // heuristic, not calibrated information gain or real-player accuracy.
        const candidates = [];
        const add = (a, b) => {
            a = Math.max(s.domainLower, Math.min(s.domainUpper, a));
            b = Math.max(s.domainLower, Math.min(s.domainUpper, b));
            if (a >= b || !novel(visible(s, a, b))) return;
            let mean = 0, second = 0;
            s.weights.forEach((w, i) => {
                const x = grid(s, i);
                const p = logistic((((a - x) / .28) ** 2 - ((b - x) / .28) ** 2) / .65);
                mean += w * p;
                second += w * p * p;
            });
            candidates.push({ a, b, score: (second - mean * mean) / (1 + 30 * (Math.abs(a - preferred[0]) + Math.abs(b - preferred[1]))) });
        };
        for (const offset of [0, -.04, .04, -.08, .08, -.14, .14]) {
            for (const half of [.025, .045, .07, .11, .18, .26]) {
                add(mid + offset - half, mid + offset + half);
            }
        }
        for (const distance of [.04, .07, .12, .20]) {
            add(mid - distance, mid);
            add(mid, mid + distance);
        }
        candidates.sort((a, b) => b.score - a.score);
        return candidates.length ? [candidates[0].a, candidates[0].b] : null;
    }
    function diminishingReturns(s) {
        const recent = s.history.slice(-5);
        if (recent.length < 5 || !recent.every(h => h.phase === 'search' && h.response === 'equal')) return false;
        const medians = [recent[0].medianBefore, ...recent.map(h => h.medianAfter)];
        return medians.every(value => value > 0) && Math.max(...medians) / Math.min(...medians) <= 1.02;
    }
    function repeatedUncertainty(s) {
        const recent = s.history.slice(-3);
        return recent.length === 3 && recent.every(h => h.phase === 'search' && h.response === 'unsure');
    }
    function finishSearch(s, reason) {
        s.searchReason = reason;
        s.recommendation = stats(s).medianLog;
        s.phase = 'preliminary';
        s.pair = null;
    }
    function nextSearch(s) {
        if (s.searchAttempts >= s.budget) return finishSearch(s, 'comparison-limit');
        if (s.searchAttempts >= 6 && stats(s).logSpan <= Math.log(1 + s.target)) return finishSearch(s, 'model-converged');
        if (repeatedUncertainty(s)) return finishSearch(s, 'repeated-uncertainty');
        if (s.searchAttempts >= 6 && diminishingReturns(s)) return finishSearch(s, 'diminishing-returns');
        const next = selectCandidates(s);
        if (!next) return finishSearch(s, s.searchAttempts ? 'no-distinct-pairs' : 'precision-limit');
        if (!setPair(s, next[0], next[1], 'search')) return finishSearch(s, 'precision-limit');

    }
    function likelihood(response, probB) {
        const floor = .085;
        const p = floor + (1 - 2 * floor) * probB;
        switch (response) {
            case 'strong-a': return (1 - p) ** 1.3;
            case 'slight-a': return (1 - p) ** .55;
            case 'strong-b': return p ** 1.3;
            case 'slight-b': return p ** .55;
            case 'equal': return .15 + .85 * 4 * p * (1 - p);
            default: return 1;
        }

    }
    function apply(s, p, response) {
        s.previousWeights = [...s.weights];
        if (response === 'unsure') return;
        const scores = s.weights.map((w, i) => {
            const optimum = grid(s, i), ua = -(((p.a - optimum) / .28) ** 2), ub = -(((p.b - optimum) / .28) ** 2);
            const preference = logistic((ub - ua) / .65);
            return Math.max(1e-100, w) * likelihood(response, preference);

        });
        const sum = scores.reduce((a, b) => a + b, 0);
        if (!Number.isFinite(sum) || sum <= 0) throw Error('Posterior normalization failed.');
        // Small mixing prevents model overconfidence after one odd or biased sequence.
        const mix = .003;
        s.weights = scores.map(x => (1 - mix) * x / sum + mix / scores.length);

    }
    function choose(previous, response) {
        if (!previous.pair || !['search', 'validation'].includes(previous.phase) || !RESPONSES.includes(response)) throw Error('Invalid Bayesian comparison.');
        const s = copy(previous), p = s.pair, before = stats(s);
        apply(s, p, response);
        if (p.kind === 'search') s.searchAttempts++;
        else s.validationAttempts++;
        const after = stats(s);
        s.history.push({
            phase: p.kind,
            a: actual(s, p.a),
            b: actual(s, p.b),
            response,
            medianBefore: before.median,
            medianAfter: after.median,
            intervalBefore: [before.lower, before.upper],
            intervalAfter: [after.lower, after.upper],
            outcome: response === 'unsure' ? 'no-evidence' : response === 'equal' ? 'equivalence-evidence' : 'posterior-updated'
        });
        if (p.kind === 'search') nextSearch(s);
        else {
            if (s.validationChoices.length) {
                const challenge = s.validationChoices.shift();
                const center = stats(s).medianLog;
                if (Math.abs(center - challenge) < 1e-8 || !setPair(s, Math.min(center, challenge), Math.max(center, challenge), 'validation')) finishValidation(s, 'precision-limit');

            } else finishValidation(s, 'model-validated');

        }
        return s;

    }
    function finishValidation(s, reason) {
        s.phase = 'done';
        s.validationReason = reason;
        s.pair = null;
        s.recommendation = stats(s).medianLog;
    }
    function startValidation(previous) {
        if (previous.phase !== 'preliminary') throw Error('Finish Bayesian search first.');
        const s = copy(previous), m = stats(s).medianLog;
        const a = Math.max(s.domainLower, m - Math.log(1.10)), b = Math.min(s.domainUpper, m + Math.log(1.10));
        s.phase = 'validation';
        s.validationChoices = [b];
        if (Math.abs(m - a) < 1e-8 || !setPair(s, Math.min(m, a), Math.max(m, a), 'validation')) {
            const challenger = s.validationChoices.shift();
            if (Math.abs(m - challenger) < 1e-8 || !setPair(s, Math.min(m, challenger), Math.max(m, challenger), 'validation')) finishValidation(s, 'precision-limit');

        }
        return s;

    }
    function expansionOffer(s) {
        if (s.phase !== 'preliminary' || s.expansionOffered) return null;
        const st = stats(s);
        if (s.searchAttempts < 6 || st.edgeMass < .25) return null;
        const distance = Math.min(st.medianLog - s.domainLower, s.domainUpper - st.medianLog);
        const direction = st.medianLog - s.domainLower < s.domainUpper - st.medianLog ? -1 : 1;
        return { direction, boundary: actual(s, direction === 1 ? s.domainUpper : s.domainLower), candidate: actual(s, (direction === 1 ? s.domainUpper : s.domainLower) + direction * Math.log(1.25)) };

    }
    function expand(previous, approve) {
        if (previous.phase !== 'preliminary') throw Error('Expansion requires a preliminary result.');
        const s = copy(previous), offer = expansionOffer(s);
        if (!offer) throw Error('No boundary expansion offer.');
        s.expansionOffered = true;
        s.history.push({ phase: 'expansion-decision', approved: !!approve });
        if (!approve) return s;
        const oldWeights = [...s.weights], lo = s.domainLower, hi = s.domainUpper;
        if (offer.direction === 1) s.domainUpper += Math.log(1.25);
        else s.domainLower -= Math.log(1.25);
        const width = hi - lo;
        s.weights = oldWeights.map((_, i) => {
            const x = grid(s, i);
            const idx = (x - lo) / width * (N - 1);
            if (idx < 0 || idx > N - 1) return .00001;
            const l = Math.floor(idx), r = Math.min(N - 1, l + 1), t = idx - l;
            return oldWeights[l] * (1 - t) + oldWeights[r] * t;
        });
        const sum = s.weights.reduce((a, b) => a + b, 0);
        s.weights = s.weights.map(x => x / sum);
        s.expanded = true;
        s.phase = 'search';
        s.searchReason = null;
        s.recommendation = null;
        s.budget = Math.min(40, s.budget + 4);
        nextSearch(s);
        return s;

    }
    function finish(previous, reason = 'player-ended') {
        const s = copy(previous);
        if (s.phase === 'search') finishSearch(s, reason);
        else if (s.phase === 'preliminary' || s.phase === 'validation') finishValidation(s, reason);
        return s;
    }
    function result(s) {
        if (!['done', 'preliminary'].includes(s.phase)) return null;
        const st = stats(s);
        return {
            recommendation: st.median,
            searchInterval: [st.lower, st.upper],
            searchReason: s.searchReason,
            validationReason: s.validationReason,
            searchAttempts: s.searchAttempts,
            validationAttempts: s.validationAttempts,
            evidence: 'model-based-estimate',
            credibleLevel: 0.8,
            model: 'single-peak-unvalidated',
            expanded: s.expanded,
            modelIntervalNote: 'This model-based interval is not calibrated to human accuracy.'
        };
    }
    return Object.freeze({
        VERSION,
        N,
        RESPONSES,
        create,
        pair,
        choose,
        stats,
        grid,
        actual,
        startValidation,
        expansionOffer,
        expand,
        finish,
        result
    });
});
