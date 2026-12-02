'use strict';
const A = require('./adaptive-engine');
const assert = require('node:assert/strict');
const N = 3000, MIN = Math.log(.5), MAX = Math.log(2), TOL = Math.log(1.05);
const log = Math.log, exp = Math.exp;
function random(seed) {
    let x = seed >>> 0;
    return () => { x = (Math.imul(1664525, x) + 1013904223) >>> 0; return (x+.5)/4294967296; };
}
function normal(r) { return Math.sqrt(-2*log(r()))*Math.cos(2*Math.PI*r()); }
function uniformLog(r,a,b) { return log(a)+r()*log(b/a); }
const profiles = [
    ['Consistent', 0, 0, 0, 0],
    ['Moderate noise', .05, 0, 0, 0],
    ['High noise', .12, 0, 0, 0],
    ['Familiarity bias', .05, .55, 0, 0],
    ['Broad preference', .035, 0, log(1.15), 0],
    ['Near boundary', .035, 0, 0, 1],
    ['Outside initial range', .035, 0, 0, 2],
    ['One wrong first response', 0, 0, 0, 0, true],
];
function player(profile, trial) {
    const [name, noise, bias, plateau, edge, wrong] = profile;
    const r = random(70001+trial*97), side = r()<.5;
    const target = edge===1 ? (side?uniformLog(r,.505,.56):uniformLog(r,1.8,1.98)) : edge===2 ? (side?uniformLog(r,.34,.44):uniformLog(r,2.3,2.9)) : uniformLog(r,.6,1.8);
    const familiar = target < 0 ? log(1.5):log(.7);
    return {target, familiar, noise, bias, plateau, wrong};
}
function evaluator(p, seed) {
    const r = random(seed); let count=0;
    function utility(x) { return -Math.max(0, Math.abs(x-p.target)-p.plateau); }
    return {
        get count(){return count;},
        compare(a,b) {
            count++;
            let d = utility(b)-utility(a) + p.bias*Math.exp(-(count-1)/5)*(Math.abs(a-p.familiar)-Math.abs(b-p.familiar)) + p.noise*normal(r);
            if(p.wrong && count===1) d = -d;
            return {dir:d>=0?1:-1, strength:Math.abs(d)<.012?'tie':Math.abs(d)<.08?'slight':'strong'};
        }
    };
}
// Follow-up: optional validation uses a fixed incumbent and confirms a challenger
// in reversed order before replacing it. Never returns an untested new midpoint.
function revised(e, strategy) {
    let l=MIN, u=MAX, domainL=MIN, domainU=MAX;
    let adjusted=0, ties=0, conflicts=0, midpointSide=0;
    let expanded=false, recovery=false;
    function compare(a,b,cap,force=false) {
        const q=e.compare(a,b);
        if(q.strength==='tie') return 0;
        if(!force && adjusted>=2 && q.strength==='strong') return q.dir;
        if(e.count>=cap) return null;
        const r=e.compare(b,a);
        return r.strength!=='tie' && r.dir===-q.dir ? q.dir : null;
    }
    while(e.count<10 && u-l>log(1.10)) {
        let a=l+(u-l)/3,b=u-(u-l)/3;
        if(midpointSide===1) b=(l+u)/2;
        if(midpointSide===2) a=(l+u)/2;
        const q=compare(a,b,10);
        if(q===0) {ties++;midpointSide=(midpointSide+1)%3;if(ties>=2)break;continue;}
        if(q===null) {conflicts++;if(conflicts>=3)break;continue;}
        if(q===1)l=a;else u=b;
        adjusted++;ties=0;conflicts=0;midpointSide=0;
    }
    let x=(l+u)/2;
    const cap=Math.min(14,e.count+4), delta=log(1.10), near=log(1.15);
    // Outward validation is prioritized only if the interval still touches the
    // original boundary and the provisional recommendation is near it.
    const edge=u===MAX && MAX-x<=near ? 1 : l===MIN && x-MIN<=near ? -1 : 0;
    const order=edge?[edge,-edge]:(x-MIN<MAX-x?[-1,1]:[1,-1]);
    function challenge(probe) {
        if(e.count>=cap || Math.abs(probe-x)<1e-10)return false;
        if(compare(x,probe,cap,true)!==1)return false;
        if(probe<l||probe>u)recovery=true;
        x=probe;return true;
    }
    for(const dir of order) {
        if(e.count>=cap)break;
        const boundary=dir===1?MAX:MIN;
        const probe=dir===edge?boundary:Math.max(MIN,Math.min(MAX,x+dir*delta));
        if(!challenge(probe))continue;
        if(dir===edge && e.count+2<=cap && strategy!=='local') {
            // Simulate approval of one proportional expansion, then compare the
            // boundary to a candidate outside it. No unconfirmed move is returned.
            expanded=true;
            if(dir===1)domainU+=log(1.25);else domainL-=log(1.25);
            challenge(dir===1?domainU:domainL);
            break;
        }
        if(strategy==='follow' && e.count+2<=cap) {
            challenge(Math.max(domainL,Math.min(domainU,x+dir*delta)));
            break;
        }
    }
    return {x,count:e.count,expanded,recovery};
}

// Replay the exact earlier simulation model, using fixed initial test order
// for parity. The live engine randomizes order by default.
function implementation(e) {
    let s = A.create(1, { seed: 0, randomize: false });
    while (s.phase !== 'done') {
        if (s.phase === 'preliminary') { s = A.startValidation(s); continue; }
        if (s.phase === 'expansion-offer') { s = A.respondExpansion(s, true); continue; }
        const pair = A.pair(s);
        const q = e.compare(log(pair.a), log(pair.b));
        s = A.choose(s, q.strength === 'tie' ? 'equal' : `${q.strength}-${q.dir === 1 ? 'b' : 'a'}`);
    }
    const result = A.result(s);
    return { x: log(result.recommendation), count: e.count, expanded: result.expanded, recovery: result.recovered };
}
let count = 0;
for (let pi = 0; pi < profiles.length; pi++) {
    for (let i = 0; i < N; i++) {
        const p = player(profiles[pi], i), seed = 91111+i*101+pi*131071;
        const expected = revised(evaluator(p, seed), 'expand');
        const actual = implementation(evaluator(p, seed));
        assert.ok(Math.abs(expected.x - actual.x) < 1e-9, `Recommendation mismatch: ${pi}/${i}`);
        assert.equal(actual.count, expected.count, `Count mismatch: ${pi}/${i}`);
        assert.equal(actual.expanded, expected.expanded);
        assert.equal(actual.recovery, expected.recovery);
        count++;
    }
}
console.log(`Simulation parity passed: ${count} sessions matched recommendations, comparison counts, expansion and recovery flags.`);
