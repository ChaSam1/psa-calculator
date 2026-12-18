(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAClassic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const SPREADS = Object.freeze([.50, .50, .40, .30, .20, .10, .05]);
    function create(initial) {
        if (!Number.isFinite(initial) || initial <= 0) throw Error('Starting sensitivity must be positive.');
        return {
            version: '1.5-classic.1',
            initial,
            base: initial,
            round: 0,
            history: [],
            phase: 'search'
        };
    }
    function pair(state) {
        if (state.phase !== 'search') return null;
        const spread = SPREADS[state.round];
        return {
            a: state.base * (1 - spread),
            b: state.base * (1 + spread),
            base: state.base,
            spread,
            kind: 'classic',
            confirmation: false
        };
    }
    function choose(state, response) {
        if (!['lower', 'higher'].includes(response) || state.phase !== 'search') throw Error('Choose lower or higher.');
        const next = JSON.parse(JSON.stringify(state));
        const p = pair(next);
        const chosen = response === 'lower' ? p.a : p.b;
        const newBase = (next.base + chosen) / 2;
        next.history.push({
            round: next.round + 1,
            a: p.a,
            b: p.b,
            base: p.base,
            spread: p.spread,
            response,
            chosen,
            newBase,
            phase: 'search',
            outcome: 'adjusted'
        });
        next.base = newBase;
        next.round++;
        if (next.round === SPREADS.length) next.phase = 'done';
        return next;
    }
    function finish(state) {
        const next = JSON.parse(JSON.stringify(state));
        next.phase = 'done';
        return next;
    }
    function result(state) {
        return {
            recommendation: state.base,
            searchReason: state.round === 7 ? 'seven-rounds' : 'player-ended',
            evidence: 'iterative-estimate',
            searchAttempts: state.round,
            validationAttempts: 0
        };
    }
    return Object.freeze({
        SPREADS,
        create,
        pair,
        choose,
        finish,
        result
    });
});
