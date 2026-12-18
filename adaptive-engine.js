(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAAdaptive = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const VERSION = '1.5-adaptive.1';
    const DEFAULTS = Object.freeze({
        searchLimit: 10,
        validationLimit: 4,
        convergence: 1.10,
        minimum: .5,
        maximum: 2,
        earlyConfirmations: 2,
        challengerFactor: 1.10,
        expansionFactor: 1.25,
        boundaryProximity: 1.15,
        tieLimit: 2,
        conflictLimit: 3
    });
    const RESPONSES = Object.freeze(['strong-a', 'slight-a', 'equal', 'slight-b', 'strong-b', 'unsure']);
    const copy = o => JSON.parse(JSON.stringify(o));
    const EPS = 1e-10;
    function create(initial, options = {}) {
        if (!Number.isFinite(initial) || initial <= 0 || initial < 1e-12 || initial > 1e12) throw Error('Starting sensitivity must be between 1e-12 and 1e12.');
        const config = { ...DEFAULTS, ...Object.fromEntries(['searchLimit', 'validationLimit', 'convergence'].filter(k => options[k] != null).map(k => [k, options[k]])) };
        if (!Number.isInteger(config.searchLimit) || config.searchLimit < 2 || config.searchLimit > 50 || !Number.isInteger(config.validationLimit) || config.validationLimit < 0 || config.validationLimit > 20 || !(config.convergence > 1 && config.convergence <= 1.3)) throw Error('Invalid search configuration.');
        const increment = options.increment || 0;
        if (!Number.isFinite(increment) || increment < 0 || increment >= initial * 2) throw Error('Increment is not valid for this sensitivity.');
        const seed = options.seed ?? Math.floor(Math.random() * 4294967296);
        if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) throw Error('Random seed is invalid.');
        const s = {
            version: VERSION,
            initial,
            config,
            increment,
            phase: 'search',
            lower: Math.log(.5),
            upper: Math.log(2),
            domainLower: Math.log(.5),
            domainUpper: Math.log(2),
            pair: null,
            pending: null,
            seed,
            randomize: options.randomize !== false,
            adjustments: 0,
            ties: 0,
            conflicts: 0,
            searchAttempts: 0,
            validationAttempts: 0,
            history: [],
            recommendation: null,
            searchReason: null,
            validationReason: null,
            validationOrder: [],
            edge: 0,
            expansionOffered: false,
            expanded: false,
            recovered: false,
            acceptedChallengers: 0,
            midpointSide: 0
        };
        nextSearch(s);
        return s;

    }
    function value(s, log) {
        let v = s.initial * Math.exp(log);
        if (s.increment > 0) v = Number((Math.round(v / s.increment) * s.increment).toPrecision(14));
        return v;
    }
    function logFromValue(s, v) {
        return Math.log(v / s.initial);
    }
    function setPair(s, first, second, kind, reverse = false) {
        if (s.increment > 0) {
            const a = value(s, first), b = value(s, second);
            if (a > 0 && b > 0) {
                first = logFromValue(s, a);
                second = logFromValue(s, b);
            }
        }
        let swap = reverse;
        if (!reverse && s.randomize) {
            s.seed = (Math.imul(1664525, s.seed) + 1013904223) >>> 0;
            swap = s.seed >= 2147483648;
        }
        s.pair = {
            first,
            second,
            a: swap ? second : first,
            b: swap ? first : second,
            kind
        };

    }
    function pair(s) {
        if (!s.pair) return null;
        return {
            a: value(s, s.pair.a),
            b: value(s, s.pair.b),
            first: value(s, s.pair.first),
            second: value(s, s.pair.second),
            kind: s.pair.kind,
            confirmation: !!s.pending
        };
    }
    function finishSearch(s, reason) {
        s.phase = 'preliminary';
        s.searchReason = reason;
        s.recommendation = (s.lower + s.upper) / 2;
        s.pair = null;
        s.pending = null;
    }
    function nextSearch(s) {
        const c = s.config;
        if (s.upper - s.lower <= Math.log(c.convergence) + EPS) return finishSearch(s, 'converged');
        if (s.searchAttempts >= c.searchLimit) return finishSearch(s, 'comparison-limit');
        if (s.ties >= c.tieLimit) return finishSearch(s, 'indistinguishable');
        if (s.conflicts >= c.conflictLimit) return finishSearch(s, 'uncertain-or-conflicting');
        const width = s.upper - s.lower;
        let low = s.lower + width / 3, high = s.upper - width / 3;
        const mid = (s.lower + s.upper) / 2;
        if (s.midpointSide === 1) high = mid;
        if (s.midpointSide === 2) low = mid;
        setPair(s, low, high, 'search');
        if (!(value(s, s.pair.first) > 0) || Math.abs(value(s, s.pair.first) - value(s, s.pair.second)) < EPS) return finishSearch(s, 'precision-limit');

    }
    function finishValidation(s, reason) {
        s.phase = 'done';
        s.validationReason = reason;
        s.pair = null;
        s.pending = null;
    }
    function remainingValidation(s) {
        return Math.max(0, s.config.validationLimit - s.validationAttempts);
    }
    function nextValidation(s) {
        if (!remainingValidation(s)) return finishValidation(s, 'comparison-limit');
        while (s.validationOrder.length) {
            const dir = s.validationOrder.shift();
            s.activeDirection = dir;
            const endpoint = dir === 1 ? s.domainUpper : s.domainLower;
            const target = dir === s.edge ? endpoint : Math.min(s.domainUpper, Math.max(s.domainLower, s.recommendation + dir * Math.log(s.config.challengerFactor)));
            if (Math.abs(target - s.recommendation) <= EPS || Math.abs(value(s, target) - value(s, s.recommendation)) < EPS) continue;
            setPair(s, s.recommendation, target, 'validation');
            return;

        }
        finishValidation(s, 'challengers-complete');

    }
    function startValidation(previous) {
        if (previous.phase !== 'preliminary') throw Error('Search must finish before validation.');
        const s = copy(previous);
        const near = Math.log(s.config.boundaryProximity);
        s.edge = s.upper === s.domainUpper && s.domainUpper - s.recommendation <= near ? 1 : s.lower === s.domainLower && s.recommendation - s.domainLower <= near ? -1 : 0;
        s.validationOrder = s.edge ? [s.edge, -s.edge] : s.recommendation - s.domainLower < s.domainUpper - s.recommendation ? [-1, 1] : [1, -1];
        s.phase = 'validation';
        nextValidation(s);
        return s;
    }
    function settleSearch(s, p, direction, outcome) {
        s.pending = null;
        if (direction === 0 && outcome === 'equal') {
            s.ties++;
            s.midpointSide = (s.midpointSide + 1) % 3;
        }
        else if (direction === 0) s.conflicts++;
        else {
            if (direction === 1) s.lower = Math.max(s.lower, p.first);
            else s.upper = Math.min(s.upper, p.second);
            s.adjustments++;
            s.ties = 0;
            s.conflicts = 0;
            s.midpointSide = 0;
        }
        nextSearch(s);

    }
    function settleValidation(s, p, direction) {
        s.pending = null;
        if (direction === 1) {
            s.recommendation = p.second;
            s.acceptedChallengers++;
            if (p.second < s.lower || p.second > s.upper) s.recovered = true;
            if (p.kind === 'expansion') return finishValidation(s, 'expansion-tested');
            if (s.activeDirection === s.edge && !s.expansionOffered && remainingValidation(s) >= 2) {
                s.expansionOffered = true;
                s.phase = 'expansion-offer';
                s.pair = null;
                return;
            }

        }
        if (p.kind === 'expansion') return finishValidation(s, 'expansion-tested');
        nextValidation(s);

    }
    function choose(previous, response) {
        if (!RESPONSES.includes(response) || !previous.pair || !['search', 'validation'].includes(previous.phase)) throw Error('Invalid comparison.');
        const s = copy(previous), p = s.pair, isSearch = p.kind === 'search';
        if (isSearch) s.searchAttempts++;
        else s.validationAttempts++;
        const neutral = response === 'equal' || response === 'unsure';
        const winner = neutral ? null : response.endsWith('-a') ? p.a : p.b;
        const direction = neutral ? 0 : Math.abs(winner - p.second) < EPS ? 1 : -1;
        const wasConfirmation = !!s.pending, oldDirection = s.pending?.direction;
        const needConfirm = !neutral && (!isSearch || s.adjustments < s.config.earlyConfirmations || response.startsWith('slight'));
        const remaining = isSearch ? s.config.searchLimit - s.searchAttempts : remainingValidation(s);
        let accepted = 0, outcome = response;
        if (wasConfirmation) {
            if (direction !== 0 && direction === oldDirection) {
                accepted = direction;
                outcome = 'confirmed';
            } else outcome = 'conflicting-confirmation';
        }
        else if (needConfirm && remaining > 0) {
            s.pending = { direction };
            outcome = 'confirmation-required';
        }
        else if (needConfirm) outcome = 'unconfirmed-budget';
        else accepted = direction;
        const before = [value(s, s.lower), value(s, s.upper)];
        s.history.push({
            phase: p.kind,
            a: value(s, p.a),
            b: value(s, p.b),
            first: value(s, p.first),
            second: value(s, p.second),
            response,
            confirmation: wasConfirmation,
            outcome,
            acceptedDirection: accepted,
            lowerBefore: before[0],
            upperBefore: before[1]
        });
        if (outcome === 'confirmation-required') {
            s.pair = { ...p, a: p.b, b: p.a };
        }
        else if (isSearch) settleSearch(s, p, accepted, outcome);
        else settleValidation(s, p, accepted);
        const rec = s.history.at(-1);
        rec.lowerAfter = value(s, s.lower);
        rec.upperAfter = value(s, s.upper);
        rec.recommendationAfter = s.recommendation == null ? null : value(s, s.recommendation);
        return s;

    }
    function expansionOffer(s) {
        if (s.phase !== 'expansion-offer') return null;
        return { boundary: value(s, s.recommendation), candidate: value(s, s.recommendation + s.edge * Math.log(s.config.expansionFactor)) };
    }
    function respondExpansion(previous, approve) {
        if (previous.phase !== 'expansion-offer') throw Error('No expansion offer available.');
        const s = copy(previous);
        s.history.push({ phase: 'expansion-decision', approved: !!approve });
        s.phase = 'validation';
        if (approve) {
            const candidate = s.recommendation + s.edge * Math.log(s.config.expansionFactor);
            s.expanded = true;
            if (s.edge === 1) s.domainUpper = candidate;
            else s.domainLower = candidate;
            setPair(s, s.recommendation, candidate, 'expansion');
        }
        else nextValidation(s);
        return s;

    }
    function finish(previous, reason = 'player-ended') {
        if (!['player-ended', 'precision-limit'].includes(reason)) throw Error('Invalid stop reason.');
        const s = copy(previous);
        if (s.phase === 'search') finishSearch(s, reason);
        else if (['preliminary', 'validation', 'expansion-offer'].includes(s.phase)) finishValidation(s, reason);
        else if (s.phase !== 'done') throw Error('Cannot finish.');
        return s;
    }
    function result(s) {
        if (s.recommendation == null) return null;
        return {
            recommendation: value(s, s.recommendation),
            searchInterval: [value(s, s.lower), value(s, s.upper)],
            exploredDomain: [value(s, s.domainLower), value(s, s.domainUpper)],
            searchReason: s.searchReason,
            validationReason: s.validationReason,
            searchAttempts: s.searchAttempts,
            validationAttempts: s.validationAttempts,
            acceptedChallengers: s.acceptedChallengers,
            expanded: s.expanded,
            recovered: s.recovered,
            evidence: s.acceptedChallengers ? 'confirmed-challenger' : 'estimated-midpoint'
        };
    }
    return Object.freeze({
        VERSION,
        DEFAULTS,
        RESPONSES,
        create,
        value,
        pair,
        choose,
        startValidation,
        expansionOffer,
        respondExpansion,
        finish,
        result
    });
});
