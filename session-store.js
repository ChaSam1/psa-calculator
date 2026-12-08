(function (root, factory) {
    const api = factory(typeof module === 'object' && module.exports ? require('./games') : root.PSAGames);
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSASession = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (games) {
    'use strict';
    const KEY = 'psa.session.v1';
    const VERSION = '1.3-engine-preview';
    const COMPATIBLE = Object.freeze(["0.7.1-experimental", "0.8-experimental", "0.9-beta-candidate", "1.0-release-candidate", "1.1-experimental", "1.2-methodology-preview", "1.3-engine-preview"]);
    const MAX_BYTES = 16_000_000;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const validFormat = f => Array.isArray(f) && f.length === 3 &&
        games.some(game => game.id === f[0]) &&
        ['0', '1', '2', '3', '4', '5', '6', '7', '8', 'auto'].includes(f[1]) &&
        ['number', 'percent'].includes(f[2]);
    const positive = n => Number.isFinite(n) && n > 0;
    function validate(payload, classic, adaptive) {
        const fail = () => { throw Error('Invalid or incompatible saved session.'); };
        if (!payload || payload.schemaVersion !== 1 || !COMPATIBLE.includes(payload.calculatorVersion) ||
            !['classic', 'adaptive', 'advanced'].includes(payload.mode) || !validFormat(payload.format) ||
            (payload.distance !== null && !positive(payload.distance)) || !payload.state) fail();
        const s = payload.state;
        if (!positive(s.initial)) fail();
        if (payload.mode === 'classic') {
            if (s.mode !== 'classic' || !Array.isArray(s.history) || s.history.length > 7) fail();
            let replay = classic.create(s.initial, 'classic');
            for (const row of s.history) replay = classic.choose(replay, row.choice);
            if (!same(replay, s)) fail();
            return payload;
        }
        if (s.version !== adaptive.VERSION || !Array.isArray(payload.snapshots) || payload.snapshots.length > 40 ||
            !Array.isArray(payload.records) || payload.records.length > 40 || typeof payload.stoppedForDiscomfort !== 'boolean') fail();
        const setup = payload.advanced;
        if (payload.mode === 'advanced') {
            if (!setup || (setup.budget !== undefined && !['quick','thorough','research'].includes(setup.budget)) || (setup.profile !== undefined && !['balanced','performance','comfort','custom'].includes(setup.profile)) || (setup.weights !== undefined && (!setup.weights || !['performanceWeight','objectiveShare'].every(key => Number.isFinite(setup.weights[key]) && setup.weights[key] >= 0 && setup.weights[key] <= 1))) || typeof setup.objective !== 'boolean' || !Array.isArray(setup.scenarios) ||
                setup.scenarios.length > 5 || (setup.objective ? !setup.scenarios.length : setup.scenarios.length) ||
                setup.scenarios.some(x => typeof x.name !== 'string' || !x.name.trim() || x.name.length > 100 || !['higher', 'lower', 'accuracy'].includes(x.kind)) ||
                new Set(setup.scenarios.map(x => x.name.trim().toLowerCase())).size !== setup.scenarios.length ||
                (setup.everyday !== null && !positive(setup.everyday)) || (setup.dpi !== null && !positive(setup.dpi))) fail();
        } else if (setup !== null || (s.settings?.budget && s.settings.budget !== 'quick')) fail();
        if (setup && (setup.budget ?? 'quick') !== (s.settings?.budget ?? 'quick')) fail();
        if (payload.snapshots.some(x => !x || !x.session || !validFormat(x.format) || !Array.isArray(x.records) || x.records.length > 40 || typeof x.stoppedForDiscomfort !== 'boolean')) fail();
        // Replay each transition, including non-comparison actions, instead of trusting imported engine state.
        const states = [...payload.snapshots.map(x => x.session), s];
        const first = states[0];
        const seed = first.randomize ? Math.imul(4276115653, first.seed - 1013904223) >>> 0 : first.seed;
        if (!same(adaptive.create(s.initial, { ...first.settings, seed, randomize: first.randomize }), first)) fail();
        for (let i = 1; i < states.length; i++) {
            const prev = states[i - 1], next = states[i];
            const candidates = [];
            const tryAction = action => { try { candidates.push(action()); } catch {} };
            for (const response of adaptive.RESPONSES) tryAction(() => adaptive.choose(prev, response));
            tryAction(() => adaptive.startValidation(prev));
            for (const approve of [true, false]) tryAction(() => adaptive.respondExpansion(prev, approve));
            for (const reason of ['player-ended', 'precision-limit']) tryAction(() => adaptive.finish(prev, reason));
            tryAction(() => adaptive.finish(adaptive.finish(prev))); // discomfort stop
            if (!candidates.some(candidate => same(candidate, next))) fail();
        }
        return payload;
    }
    function parse(text, classic, adaptive) {
        if (typeof text !== 'string' || text.length > MAX_BYTES) throw Error('Saved session is too large.');
        return validate(JSON.parse(text), classic, adaptive);
    }
    return Object.freeze({ KEY, VERSION, MAX_BYTES, validate, parse });
});
