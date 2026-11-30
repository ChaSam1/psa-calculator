const assert = require('node:assert/strict'), P = require('./engine');

function run(base, mode, choices) {
    return choices.reduce((s, c) => P.choose(s, c), P.create(base, mode));
}
const ow = run(3.05, 'classic', ['high', 'high', 'low', 'low', 'low', 'low', 'low']);
assert.equal(ow.done, true);
assert.equal(ow.base.toFixed(1), '2.7');
const val = run(.28, 'classic', ['low', 'low', 'high', 'low', 'high', 'high', 'low']);
assert.equal(val.base.toFixed(3), '0.181');
const apex = run(.9, 'classic', ['high', 'high', 'low', 'low', 'high', 'low', 'high']);
assert.ok(Math.abs(apex.base - 1.02426328125) < 1e-10);
for (let i = 0; i < 128; i++) {
    const s = run(1, 'classic', Array.from({ length: 7 }, (_, j) => i & (1 << j) ? 'high' : 'low'));
    assert.ok(s.done && s.base > 0);
    assert.equal(P.undo(s).history.length, 6);
}
const ties = run(1, 'adaptive', ['tie', 'tie', 'tie', 'tie']);
assert.equal(ties.base, 1);
assert.equal(ties.done, true);
for (const choice of ['high', 'low']) {
    let s = P.create(1, 'adaptive');
    while (!s.done) {
        const p = P.pair(s);
        assert.ok(p.low >= .5 && p.high <= 2);
        s = P.choose(s, choice);
    }
    assert.equal(s.spread, .5);
    assert.ok(s.base >= .5 && s.base <= 2);
    assert.equal(P.undo(s).done, false);
    assert.match(s.reason, /boundary/);
}
assert.equal(P.physical(.5, 1, 20), 80);
assert.throws(() => P.create(0));
assert.throws(() => P.choose(P.create(1), 'tie'));
console.log('All engine tests passed (including all 128 Classic paths).');
const F = require('./format');
assert.equal(F.format(.2751, F.presets.valorant), '0.275');
assert.equal(F.format(3.05, F.presets.overwatch), '3.05%');
assert.equal(F.numeric(3.05, F.presets.overwatch), '3.05');
assert.equal(F.format(1.25, F.presets.cs2), '1.250');
assert.equal(F.format(44.4, F.presets.siege), '44');
assert.equal(F.format(6.5, F.presets.fortnite), '6.5%');
assert.equal(F.format(.3, { decimals: 5, percent: true }), '0.30000%');
assert.equal(F.format(.1234567890123, { decimals: 'auto', percent: false }), '0.123456789');
assert.match(F.precisionIssue([.1, .2], F.presets.siege), /zero/);
assert.match(F.precisionIssue([44.1, 44.2], F.presets.siege), /same value/);
assert.equal(F.precisionIssue([44, 45], F.presets.siege), '');
const before = P.create(.28), saved = JSON.stringify(before);
F.format(P.pair(before).high, F.presets.overwatch);
assert.equal(JSON.stringify(before), saved);
console.log('All formatting tests passed.');
