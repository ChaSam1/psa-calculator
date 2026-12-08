'use strict';
const assert=require('node:assert/strict');const A=require('./adaptive-engine');const S=require('./session-store');const C=require('./engine');
const check=(v,step)=>assert.ok(Math.abs(v/step-Math.round(v/step))<1e-7,`Off grid: ${v}`);
for(const [initial,step,target] of [[44,1,41],[.3,.001,.26],[.3,.1,.5],[1,.5,.5],[.3,.1,.14],[.3,.1,.85]]) {
    let s=A.create(initial,{seed:17,step});const snapshots=[];const format=['custom','3','number'];
    const commit=next=>{snapshots.push({session:s,records:[],format,stoppedForDiscomfort:false});s=next;};
    while(s.phase==='search') {const p=A.pair(s);check(p.a,step);check(p.b,step);assert.notEqual(p.a,p.b);commit(A.choose(s,Math.abs(Math.log(p.a/target))<Math.abs(Math.log(p.b/target))?'strong-a':'strong-b'));}
    check(A.result(s).recommendation,step);commit(A.startValidation(s));
    while(s.phase==='validation'||s.phase==='expansion-offer') {if(s.phase==='expansion-offer'){commit(A.respondExpansion(s,true));continue;}const p=A.pair(s);check(p.a,step);check(p.b,step);assert.notEqual(p.a,p.b);commit(A.choose(s,Math.abs(Math.log(p.a/target))<Math.abs(Math.log(p.b/target))?'strong-a':'strong-b'));}
    check(A.result(s).recommendation,step);assert.equal(S.validate({schemaVersion:1,calculatorVersion:S.VERSION,mode:'adaptive',state:s,distance:null,format,snapshots,records:[],advanced:null,stoppedForDiscomfort:false},C,A).state,s);
}
assert.throws(()=>A.create(.3,{step:1}));
console.log('Optional discrete increment and backup replay tests passed.');
