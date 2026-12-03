'use strict';
const assert = require('node:assert/strict');
const C = require('./engine');
const A = require('./adaptive-engine');
const S = require('./session-store');
const format = ['valorant', '3', 'number'];
const wrap = (mode, state, extra = {}) => ({ schemaVersion: 1, calculatorVersion: S.VERSION, mode, state, format, distance: null, ...extra });
let classic = C.create(.3);
for (let i = 0; i < 7; i++) classic = C.choose(classic, 'high');
assert.deepEqual(S.parse(JSON.stringify(wrap('classic', classic)), C, A).state, classic);
assert.throws(() => S.validate(wrap('classic', { ...classic, base: 999 }), C, A));
for (let seed = 0; seed < 100; seed++) {
    let state = A.create(.3, { seed });
    const snapshots = [];
    function transition(next) {
        snapshots.push({ session: state, records: [], format, stoppedForDiscomfort: false });
        state = next;
    }
    while (state.phase === 'search') transition(A.choose(state, state.pair.a === state.pair.second ? 'strong-a' : 'strong-b'));
    transition(A.startValidation(state));
    while (state.phase === 'validation' || state.phase === 'expansion-offer') {
        transition(state.phase === 'expansion-offer' ? A.respondExpansion(state, true) : A.choose(state, state.pair.a === state.pair.second ? 'strong-a' : 'strong-b'));
    }
    const payload = wrap('adaptive', state, { snapshots, records: [], advanced: null, stoppedForDiscomfort: false });
    assert.deepEqual(S.parse(JSON.stringify(payload), C, A).state, state);
    assert.throws(() => S.validate({ ...payload, state: { ...state, recommendation: 999 } }, C, A));
}
assert.throws(() => S.parse('{bad', C, A));
assert.throws(() => S.validate({ ...wrap('classic', classic), calculatorVersion: '0.7-experimental' }, C, A));
console.log('Session tests passed: Classic replay, 100 adaptive backup replays, invalid state and incompatible backup rejection.');
