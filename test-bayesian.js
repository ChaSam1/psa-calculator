 'use strict';
const assert=require('node:assert/strict');const B=require('./bayesian-engine');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
for(const z of [-2,-.1,0,.4,2]) {
    const p=B.likelihood(z,-.2,.3),q=B.likelihood(z,.3,-.2);close(p.reduce((a,b)=>a+b,0),1);p.forEach((x,i)=>{assert.ok(x>0);close(x,q[4-i]);});
}
let s=B.create(.3,{seed:2,budget:10});const first=JSON.stringify(s);const prior=s.weights.slice();
s=B.choose(s,'unsure');assert.deepEqual(s.weights,prior);assert.equal(s.attempts,1);assert.equal(JSON.stringify(B.create(.3,{seed:2,budget:10})),first);
for(const target of [.16,.22,.30,.45,.59]) {
    let state=B.create(.3,{seed:4,budget:14,increment:.001});
    while(state.phase==='search') {
        const {a,b}=state.pair;close(a/.001,Math.round(a/.001));close(b/.001,Math.round(b/.001));assert.notEqual(a,b);
        const response=Math.abs(Math.log(a/target))<Math.abs(Math.log(b/target))?'strong-a':'strong-b';
        state=B.choose(state,response);close(state.weights.reduce((x,y)=>x+y,0),1);assert.ok(state.weights.every(x=>x>0));
    }
    assert.ok(state.recommendation>0);assert.deepEqual(B.restore(JSON.parse(JSON.stringify(state))),state);
    if(B.expansionOffer(state)) {state=B.expand(state);assert.deepEqual(B.restore(state),state);while(state.phase==='search') { const {a,b}=state.pair;state=B.choose(state,Math.abs(Math.log(a/target))<Math.abs(Math.log(b/target))?'strong-a':'strong-b'); }}
    state=B.startValidation(state);while(state.phase==='validation') state=B.choose(state,state.pair.a===state.pair.challenger?'strong-a':'strong-b');assert.deepEqual(B.restore(state),state);
    assert.throws(()=>B.restore({...state,recommendation:999}));
}
let u=B.create(.3,{seed:7});for(let i=0;i<3;i++)u=B.choose(u,'unsure');assert.equal(u.recommendation,null);assert.equal(u.reason,'repeated-uncertainty');
let collision=B.create(.3,{increment:1,seed:1});assert.equal(collision.reason,'precision-limit');assert.equal(collision.recommendation,null);
let discomfort=B.finish(B.create(.3,{seed:9}),true);assert.equal(discomfort.recommendation,null);assert.deepEqual(B.restore(discomfort),discomfort);
console.log('Bayesian likelihood, replay, precision, expansion, validation, uncertainty and discomfort tests passed.');
