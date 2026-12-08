 'use strict';
const assert=require('node:assert/strict');const A=require('./adaptive-engine');
for(const [precision,target] of [['quick',1.1],['thorough',1.05],['research',1.025]]) { let s=A.create(.3,{seed:2,budget:'research',precision});assert.equal(A.configuration(s).convergence,target);while(s.phase==='search') {const p=A.pair(s);s=A.choose(s,Math.abs(Math.log(p.a/.3))<Math.abs(Math.log(p.b/.3))?'strong-a':'strong-b');} assert.ok(s.upper-s.lower<=Math.log(target)+1e-10 || s.searchAttempts>=24); }
assert.throws(()=>A.create(.3,{precision:'fake'}));console.log('Precision profile tests passed.');
