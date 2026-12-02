'use strict';

const assert = require('node:assert/strict');
const A = require('./adaptive-engine');
const fresh = () => A.create(1, { seed: 123, randomize: false });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
function chooseValue(s, value, strength = 'strong') {
    const p = A.pair(s);
    return A.choose(s, `${strength}-${Math.abs(p.a - value) < Math.abs(p.b - value) ? 'a' : 'b'}`);
}
function prefer(s, direction, strength = 'strong') {
    const p = A.pair(s);
    return chooseValue(s, direction === 'high' ? Math.max(p.a, p.b) : Math.min(p.a, p.b), strength);
}
function search(direction) {
    let s = fresh();
    while (s.phase === 'search') s = prefer(s, direction);
    return s;
}

assert.throws(() => A.create(0));
assert.throws(() => A.create(Infinity));
assert.throws(() => A.choose(fresh(), 'invalid'));
assert.throws(() => A.startValidation(fresh()));
let s = fresh();
const original = JSON.stringify(s);
const first = A.pair(s);
close(first.a, Math.pow(2, -1/3));
close(first.b, Math.pow(2, 1/3));
s = A.choose(s, 'strong-b');
assert.equal(JSON.stringify(fresh()), original);
assert.equal(s.adjustments, 0);
assert.equal(A.pair(s).confirmation, true);
close(A.pair(s).a, first.b);
close(A.pair(s).b, first.a);
s = A.choose(s, 'slight-a');
assert.equal(s.adjustments, 1);
close(s.lower, Math.log(first.a));
assert.equal(s.checkpoints.length, 1);
s = prefer(s, 'high');
assert.equal(s.adjustments, 1);
s = prefer(s, 'high');
assert.equal(s.adjustments, 2);
s = prefer(s, 'low');
assert.equal(s.adjustments, 3);
s = prefer(s, 'high', 'slight');
assert.equal(s.adjustments, 3);
s = prefer(s, 'low', 'slight');
assert.equal(s.adjustments, 3);
assert.equal(s.conflicts, 1);
assert.equal(s.history.at(-1).outcome, 'conflicting-confirmation');

s = fresh();
s = A.choose(s, 'equal');
close(A.pair(s).b, 1);
s = A.choose(s, 'equal');
assert.equal(s.phase, 'preliminary');
assert.equal(A.result(s).searchReason, 'indistinguishable');
close(A.result(s).recommendation, 1);
s = fresh();
for (let i = 0; i < 3; i++) s = A.choose(s, 'unsure');
assert.equal(s.phase, 'preliminary');
assert.equal(s.searchReason, 'uncertain-or-conflicting');
assert.equal(s.adjustments, 0);
s = A.finish(fresh(), 'precision-limit');
assert.equal(s.searchReason, 'precision-limit');
assert.equal(A.finish(s).phase, 'done');

for (const direction of ['high', 'low']) {
    s = search(direction);
    assert.ok(s.searchAttempts <= 10);
    assert.equal(s.phase, 'preliminary');
    const edge = direction === 'high' ? 2 : .5;
    s = A.startValidation(s);
    s = prefer(s, direction);
    assert.equal(s.acceptedChallengers, 0);
    s = prefer(s, direction);
    assert.equal(s.phase, 'expansion-offer');
    close(A.result(s).recommendation, edge);
    const offer = A.expansionOffer(s);
    close(offer.candidate, direction === 'high' ? 2.5 : .4);
    let declined = A.respondExpansion(s, false);
    assert.equal(declined.expanded, false);
    while (declined.phase === 'validation') declined = A.choose(declined, 'equal');
    close(A.result(declined).recommendation, edge);
    let rejected = A.respondExpansion(s, true);
    rejected = prefer(rejected, direction);
    rejected = prefer(rejected, direction === 'high' ? 'low' : 'high');
    close(A.result(rejected).recommendation, edge);
    s = A.respondExpansion(s, true);
    s = prefer(s, direction);
    s = prefer(s, direction);
    assert.equal(s.phase, 'done');
    close(A.result(s).recommendation, offer.candidate);
    assert.equal(s.validationAttempts, 4);
    assert.equal(s.recovered, true);
    assert.equal(s.expanded, true);
}

// Exhaust every possible search response sequence, deduplicating equivalent
// structural states so we cover every decision branch within the search cap.
let layer = [fresh()];
let terminal = 0, visited = 0;
for (let depth = 0; layer.length; depth++) {
    const next = new Map();
    for (const state of layer) {
        for (const response of A.RESPONSES) {
            const n = A.choose(state, response);
            visited++;
            assert.ok(n.lower >= Math.log(.5) && n.upper <= Math.log(2));
            assert.ok(n.lower < n.upper && n.searchAttempts <= 10);
            assert.ok(n.lower >= state.lower && n.upper <= state.upper);
            if (n.phase !== 'search') {
                terminal++;
                assert.ok(A.result(n).recommendation >= .5 && A.result(n).recommendation <= 2);
                continue;
            }
            assert.ok(depth < 9);
            const key = JSON.stringify([n.lower,n.upper,n.adjustments,n.ties,n.conflicts,n.midpointSide,n.pending,n.pair]);
            next.set(key, n);
        }
    }
    layer = [...next.values()];
}

// Seed reproducibility, JSON restoration and scale invariance.
for (let i = 0; i < 100; i++) {
    let x = A.create(.28, { seed: i * 100000 });
    let y = A.create(44, { seed: i * 100000 });
    while (x.phase === 'search') {
        const p = A.pair(x), q = A.pair(y);
        close(p.a / .28, q.a / 44);
        close(p.b / .28, q.b / 44);
        const response = A.RESPONSES[(i + x.searchAttempts * 3) % 6];
        x = A.choose(JSON.parse(JSON.stringify(x)), response);
        y = A.choose(y, response);
    }
    close(A.result(x).recommendation / .28, A.result(y).recommendation / 44);
}
console.log(`Adaptive engine tests passed: ${visited} search transitions, ${terminal} terminal transitions, plus validation, expansion, serialization and scale tests.`);
