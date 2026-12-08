(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PSAAdaptive = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const VERSION = '0.6-engine.1';
    const CONFIG = Object.freeze({
        minimum: 0.5,
        maximum: 2,
        earlyConfirmations: 2,
        convergence: 1.10,
        searchLimit: 10,
        validationLimit: 4,
        challengerFactor: 1.10,
        boundaryProximity: 1.15,
        expansionFactor: 1.25,
        tieLimit: 2,
        conflictLimit: 3
    });
    const C = CONFIG;
    const MIN = Math.log(C.minimum);
    const MAX = Math.log(C.maximum);
    const EPS = 1e-10;
    const RESPONSES = Object.freeze([
        'strong-a', 'slight-a', 'equal', 'slight-b', 'strong-b', 'unsure'
    ]);

    // Internal coordinates are log(sensitivity / initial sensitivity).
    // State contains only JSON data, so it can be saved and restored later.
    function copy(state) {
        return JSON.parse(JSON.stringify(state));
    }

    const BUDGETS = Object.freeze({ quick: Object.freeze([10, 4]), thorough: Object.freeze([16, 6]), research: Object.freeze([24, 10]) });
    function settings(options = {}) {
        const budget = options.budget ?? 'quick';
        if (!Object.hasOwn(BUDGETS, budget)) throw Error('Invalid testing budget.');
        const [searchLimit, validationLimit] = BUDGETS[budget];
        const precision = options.precision ?? 'quick';
        const targets = { quick: 1.10, thorough: 1.05, research: 1.025 };
        if (!Object.hasOwn(targets, precision)) throw Error('Invalid precision profile.');
        return { ...C, searchLimit, validationLimit, convergence: targets[precision] };
    }
    function configuration(state) { return settings(state.settings); }
    function create(initial, options = {}) {
        settings(options);
        if (!Number.isFinite(initial) || initial < 1e-12 || initial > 1e12) {
            throw Error('Enter a positive sensitivity between 1e-12 and 1e12.');
        }
        const seed = options.seed ?? Math.floor(Math.random() * 4294967296);
        if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295) {
            throw Error('Invalid random seed.');
        }
        const state = {
            version: VERSION,
            initial,
            phase: 'search',
            lower: MIN,
            upper: MAX,
            domainLower: MIN,
            domainUpper: MAX,
            adjustments: 0,
            ties: 0,
            conflicts: 0,
            midpointSide: 0,
            searchAttempts: 0,
            validationAttempts: 0,
            seed,
            randomize: options.randomize !== false,
            pair: null,
            pending: null,
            history: [],
            checkpoints: [],
            recommendation: null,
            searchReason: null,
            validationReason: null,
            validationOrder: [],
            edge: 0,
            activeDirection: 0,
            expansionOffered: false,
            expanded: false,
            recovered: false,
            acceptedChallengers: 0
        };
        if ((options.budget && options.budget !== 'quick') || (options.precision && options.precision !== 'quick')) state.settings = { ...(options.budget && options.budget !== 'quick' ? { budget: options.budget } : {}), ...(options.precision && options.precision !== 'quick' ? { precision: options.precision } : {}) };
        if (options.step !== undefined && options.step !== null) {
            const step = options.step;
            if (!Number.isFinite(step) || step <= 0 || initial / step > 1e10) throw Error('Invalid or excessively fine sensitivity increment.');
            state.settings = { ...state.settings, step };
            if (!gridLimits(state, MIN, MAX)) throw Error('No supported sensitivity lies in the initial search range. Choose a smaller increment or adjust the baseline.');
        }
        nextSearch(state);
        return state;
    }

    function value(state, x) {
        const raw = state.initial * Math.exp(x);
        return state.settings?.step && Math.abs(raw / state.settings.step - Math.round(raw / state.settings.step)) <= 1e-8 ? Number((Math.round(raw / state.settings.step) * state.settings.step).toPrecision(12)) : raw;
    }

    // An optional user-confirmed increment is a zero-origin in-game sensitivity grid.
    function gridLimits(state, lower, upper) {
        const step = state.settings?.step;
        if (!step) return null;
        const lo = Math.max(1, Math.ceil(value(state, lower) / step - 1e-9));
        const hi = Math.floor(value(state, upper) / step + 1e-9);
        return lo <= hi ? [lo, hi] : null;
    }
    function gridCoordinate(state, index) {
        return Math.log(index * state.settings.step / state.initial);
    }
    function quantize(state, coordinate, lower, upper) {
        if (!state.settings?.step) return coordinate;
        const limits = gridLimits(state, lower, upper);
        if (!limits) return null;
        const index = Math.max(limits[0], Math.min(limits[1], Math.round(value(state, coordinate) / state.settings.step)));
        return gridCoordinate(state, index);
    }
    function expansionCoordinate(state) {
        const raw = state.recommendation + state.edge * Math.log(C.expansionFactor);
        if (!state.settings?.step) return raw;
        const candidate = state.edge === 1 ? quantize(state, raw, MAX, MAX + Math.log(C.expansionFactor)) : quantize(state, raw, MIN - Math.log(C.expansionFactor), MIN);
        if (candidate === null || (state.edge === 1 ? candidate <= MAX + EPS : candidate >= MIN - EPS)) return null;
        return candidate;
    }

    function setPair(state, first, second, kind, reverse = false) {
        let swapped = reverse;
        if (!reverse && state.randomize) {
            // Seeded order makes replay and saved sessions deterministic.
            state.seed = (Math.imul(1664525, state.seed) + 1013904223) >>> 0;
            swapped = state.seed >= 2147483648;
        }
        state.pair = {
            first,
            second,
            a: swapped ? second : first,
            b: swapped ? first : second,
            kind
        };
    }

    function reversePair(state) {
        const p = state.pair;
        state.pair = { ...p, a: p.b, b: p.a };
    }

    function pair(state) {
        if (!state.pair) return null;
        return {
            a: value(state, state.pair.a),
            b: value(state, state.pair.b),
            kind: state.pair.kind,
            confirmation: state.pending !== null
        };
    }

    function finishSearch(state, reason) {
        state.phase = 'preliminary';
        state.searchReason = reason;
        state.recommendation = quantize(state, (state.lower + state.upper) / 2, state.lower, state.upper);
        state.pair = null;
        state.pending = null;
    }

    function nextSearch(state) {
        if (state.upper - state.lower <= Math.log(configuration(state).convergence) + EPS) {
            return finishSearch(state, 'converged');
        }
        if (state.searchAttempts >= configuration(state).searchLimit) {
            return finishSearch(state, 'comparison-limit');
        }
        if (state.ties >= C.tieLimit) {
            return finishSearch(state, 'indistinguishable');
        }
        if (state.conflicts >= C.conflictLimit) {
            return finishSearch(state, 'uncertain-or-conflicting');
        }
        const width = state.upper - state.lower;
        let low = state.lower + width / 3;
        let high = state.upper - width / 3;
        const mid = (state.lower + state.upper) / 2;
        if (state.midpointSide === 1) high = mid;
        if (state.midpointSide === 2) low = mid;
        if (state.settings?.step) {
            const limits = gridLimits(state, state.lower, state.upper);
            if (!limits || limits[0] === limits[1]) return finishSearch(state, 'precision-limit');
            low = quantize(state, low, state.lower, state.upper);
            high = quantize(state, high, state.lower, state.upper);
            if (Math.abs(high - low) <= EPS) {
                const index = Math.round(value(state, low) / state.settings.step);
                if (index < limits[1]) high = gridCoordinate(state, index + 1);
                else low = gridCoordinate(state, index - 1);
            }
        }
        setPair(state, low, high, 'search');
    }

    function finishValidation(state, reason) {
        state.phase = 'done';
        state.validationReason = reason;
        state.pair = null;
        state.pending = null;
    }

    function remainingValidation(state) {
        const config = configuration(state);
        return Math.min(config.validationLimit - state.validationAttempts,
            config.searchLimit + config.validationLimit - state.searchAttempts - state.validationAttempts);
    }

    function nextValidation(state) {
        if (remainingValidation(state) <= 0) {
            return finishValidation(state, 'comparison-limit');
        }
        while (state.validationOrder.length) {
            const dir = state.validationOrder.shift();
            state.activeDirection = dir;
            const endpoint = dir === 1 ? MAX : MIN;
            const rawProbe = dir === state.edge ? endpoint : Math.max(MIN,
                Math.min(MAX, state.recommendation + dir * Math.log(C.challengerFactor)));
            const probe = quantize(state, rawProbe, MIN, MAX);
            if (probe === null || Math.abs(probe - state.recommendation) <= EPS) continue;
            setPair(state, state.recommendation, probe, 'validation');
            return;
        }
        finishValidation(state, 'challengers-complete');
    }

    function startValidation(previous) {
        if (previous.phase !== 'preliminary') throw Error('Search is not complete.');
        const s = copy(previous);
        const x = s.recommendation;
        const near = Math.log(C.boundaryProximity);
        s.edge = s.upper === MAX && MAX - x <= near ? 1
            : s.lower === MIN && x - MIN <= near ? -1 : 0;
        s.validationOrder = s.edge ? [s.edge, -s.edge]
            : x - MIN < MAX - x ? [-1, 1] : [1, -1];
        s.phase = 'validation';
        nextValidation(s);
        return s;
    }

    function resolveSearch(s, p, direction, outcome) {
        s.pending = null;
        if (direction === 0 && outcome === 'equal') {
            s.ties++;
            s.midpointSide = (s.midpointSide + 1) % 3;
        } else if (direction === 0) {
            s.conflicts++;
        } else {
            s.checkpoints.push({ lower: s.lower, upper: s.upper, attempt: s.searchAttempts });
            if (s.settings?.step) {
                // Under the single-peak assumption, a strictly losing supported point can be removed.
                if (direction === 1) s.lower = gridCoordinate(s, Math.round(value(s, p.first) / s.settings.step) + 1);
                else s.upper = gridCoordinate(s, Math.round(value(s, p.second) / s.settings.step) - 1);
            } else if (direction === 1) s.lower = p.first;
            else s.upper = p.second;
            s.adjustments++;
            s.ties = 0;
            s.conflicts = 0;
            s.midpointSide = 0;
        }
        nextSearch(s);
    }

    function resolveValidation(s, p, direction) {
        s.pending = null;
        // first is always the incumbent; second is always its challenger.
        if (direction === 1) {
            s.recommendation = p.second;
            s.acceptedChallengers++;
            if (p.second < s.lower || p.second > s.upper) s.recovered = true;
            if (p.kind === 'expansion') return finishValidation(s, 'expansion-tested');
            if (s.activeDirection === s.edge && !s.expansionOffered && remainingValidation(s) >= 2 && expansionCoordinate(s) !== null) {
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
        if (!RESPONSES.includes(response) || !previous.pair ||
            !['search', 'validation'].includes(previous.phase)) {
            throw Error('Invalid comparison response or phase.');
        }
        const s = copy(previous);
        const p = s.pair;
        const isSearch = p.kind === 'search';
        if (isSearch) s.searchAttempts++;
        else s.validationAttempts++;
        const neutral = response === 'equal' || response === 'unsure';
        const winner = neutral ? null : response.endsWith('-a') ? p.a : p.b;
        const direction = neutral ? 0 : winner === p.second ? 1 : -1;
        const strong = response.startsWith('strong');
        const wasConfirmation = s.pending !== null;
        const oldDirection = s.pending;
        const needConfirm = !neutral && (!isSearch || s.adjustments < C.earlyConfirmations || !strong);
        const remaining = isSearch ? configuration(s).searchLimit - s.searchAttempts : remainingValidation(s);
        let accepted = 0;
        let outcome = response;

        if (wasConfirmation) {
            if (direction !== 0 && direction === oldDirection) {
                accepted = direction;
                outcome = 'confirmed';
            } else {
                outcome = 'conflicting-confirmation';
            }
        } else if (needConfirm && remaining > 0) {
            s.pending = direction;
            outcome = 'confirmation-required';
        } else if (needConfirm) {
            outcome = 'unconfirmed-budget';
        } else {
            accepted = direction;
        }

        s.history.push({
            phase: p.kind,
            a: value(s, p.a),
            b: value(s, p.b),
            response,
            confirmation: wasConfirmation,
            outcome,
            acceptedDirection: accepted,
            lowerBefore: value(s, s.lower),
            upperBefore: value(s, s.upper)
        });
        if (outcome === 'confirmation-required') {
            reversePair(s);
        } else if (isSearch) {
            resolveSearch(s, p, accepted, outcome);
        } else {
            resolveValidation(s, p, accepted);
        }
        const record = s.history[s.history.length - 1];
        record.lowerAfter = value(s, s.lower);
        record.upperAfter = value(s, s.upper);
        record.recommendationAfter = s.recommendation === null ? null : value(s, s.recommendation);
        return s;
    }

    function expansionOffer(s) {
        if (s.phase !== 'expansion-offer') return null;
        return {
            boundary: value(s, s.recommendation),
            candidate: value(s, expansionCoordinate(s))
        };
    }

    function respondExpansion(previous, approve) {
        if (previous.phase !== 'expansion-offer' || typeof approve !== 'boolean') {
            throw Error('No expansion decision is available.');
        }
        const s = copy(previous);
        s.phase = 'validation';
        s.history.push({ phase: 'expansion-decision', approved: approve });
        if (!approve) {
            nextValidation(s);
        } else {
            const candidate = expansionCoordinate(s);
            if (candidate === null) throw Error('No supported expansion candidate.');
            s.expanded = true;
            if (s.edge === 1) s.domainUpper = candidate;
            else s.domainLower = candidate;
            setPair(s, s.recommendation, candidate, 'expansion');
        }
        return s;
    }

    // Also lets a future UI stop when game precision makes tests indistinguishable.
    function finish(previous, reason = 'player-ended') {
        if (!['player-ended', 'precision-limit'].includes(reason)) throw Error('Invalid stop reason.');
        const s = copy(previous);
        if (s.phase === 'search') finishSearch(s, reason);
        else if (['preliminary', 'validation', 'expansion-offer'].includes(s.phase)) {
            finishValidation(s, reason);
        } else throw Error('Session has already finished.');
        return s;
    }

    function result(s) {
        if (s.recommendation === null) return null;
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
            // A midpoint is an estimate; a confirmed challenger has direct comparison evidence.
            evidence: s.acceptedChallengers ? 'confirmed-challenger' : 'estimated-midpoint'
        };
    }

    return Object.freeze({ VERSION, CONFIG, BUDGETS, configuration, RESPONSES, create, pair, choose,
        startValidation, expansionOffer, respondExpansion, finish, result });
});
