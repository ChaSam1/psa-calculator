'use strict';
const assert=require('node:assert/strict');
const C=require('../classic-engine'),A=require('../adaptive-engine'),B=require('../bayesian-engine'),H=require('../advanced-scoring'),G=require('../games'),S=require('../session-store');
let tests=0;
function test(name,fn){try{fn();tests++;console.log('PASS',name);}catch(e){console.error('FAIL',name);throw e;}}
const near=(x,y,tolerance=1e-8)=>assert(Math.abs(x-y)<tolerance,`${x} not within ${tolerance} of ${y}`);
test('Classic fixed seven-round schedule matches original spreadsheet formula',()=>{
    assert.deepEqual(C.SPREADS,[.5,.5,.4,.3,.2,.1,.05]);
    for(let mask=0;mask<128;mask++){
        let state=C.create(.28),manual=.28;
        for(let r=0;r<7;r++){
            const spread=C.SPREADS[r],lower=manual*(1-spread),higher=manual*(1+spread),choice=(mask>>r)&1?'higher':'lower';
            const p=C.pair(state);near(p.a,lower);near(p.b,higher);
            manual=(manual+(choice==='lower'?lower:higher))/2;state=C.choose(state,choice);
        }
        assert.equal(state.phase,'done');near(C.result(state).recommendation,manual,1e-10);assert.equal(state.history.length,7);
    }
});
test('Adaptive preserves log intervals and confirms early preferences',()=>{
    let s=A.create(.325,{seed:42,randomize:false});let p=A.pair(s);
    near(p.a,.325*Math.pow(.5,1/3)*Math.pow(2,1/3),.1); // smoke geometric coordinates
    near(p.a,.325*Math.pow(.5,2/3)*Math.pow(2,1/3),1e-9);
    near(p.b,.325*Math.pow(.5,1/3)*Math.pow(2,2/3),1e-9);
    const before=s.lower;s=A.choose(s,'strong-b');assert(A.pair(s).confirmation);near(s.lower,before);let reversed=A.pair(s);near(reversed.a,p.b);near(reversed.b,p.a);
    s=A.choose(s,'strong-a');assert(s.lower>before);assert.equal(s.history.at(-1).outcome,'confirmed');
});
test('Adaptive neutral confirmation does not narrow search',()=>{
    let s=A.create(.325,{seed:0,randomize:false});let initial=[s.lower,s.upper];s=A.choose(s,'slight-b');s=A.choose(s,'unsure');near(s.lower,initial[0]);near(s.upper,initial[1]);
});
test('Adaptive precision profiles and finish early',()=>{
    let s=A.create(.325,{searchLimit:24,validationLimit:10,convergence:1.025,seed:1,randomize:false});assert.equal(s.config.searchLimit,24);s=A.finish(s);assert.equal(s.phase,'preliminary');s=A.startValidation(s);assert(['validation','done'].includes(s.phase));
});
test('Adaptive checkpoint replay and optional increment',()=>{
    for(const increment of [0,.001,.005]){let s=A.create(.325,{seed:99,increment});const steps=[];for(let k=0;k<12&&s.phase==='search';k++){const p=A.pair(s);if(!p)break;steps.push(s);s=A.choose(s,k%2?'strong-b':'slight-a');}const before=steps.at(-1);if(before){const response=(steps.length-1)%2?'strong-b':'slight-a';const a=A.choose(before,response),b=A.choose(JSON.parse(JSON.stringify(before)),response);assert.deepEqual(a,b);}if(increment&&A.pair(s)){const p=A.pair(s);near(Math.round(p.a/increment)*increment,p.a,1e-9);}}
});
test('Adaptive randomized noisy feedback transitions do not crash',()=>{
    let n=0;for(let seed=0;seed<500;seed++){let s=A.create(.1+seed*.0008,{seed});for(let k=0;k<30&&s.phase==='search';k++){const r=A.RESPONSES[(seed*53+k*17)%A.RESPONSES.length];s=A.choose(s,r);assert(Number.isFinite(s.lower)&&Number.isFinite(s.upper));assert(s.lower<s.upper);}assert.equal(s.phase,'preliminary');n++;}assert.equal(n,500);
});
test('Hybrid scoring implements objective, subjective and comfort weighting',()=>{
    const a={performance:7,comfort:9,adapted:true,discomfort:false},b={performance:9,comfort:8,adapted:true,discomfort:false};
    let r=H.evaluate({a,b});assert.equal(r.response,'slight-b');near(r.contributions.perceived,.6,1e-8);near(r.contributions.comfort,-.2,1e-8);
    r=H.evaluate({a,b,objective:true,scenarios:[{name:'Tracking',kind:'higher',a:[100,101,99],b:[112,113,111]}]});assert(r.objectiveDifference>.5);near(r.weightsUsed[0],42);assert(r.flags.includes('performance-comfort-disagreement'));assert(r.response==='slight-b');
});
test('Hybrid ratio, time, accuracy, adaptation and high-variance checks',()=>{
    const a={performance:7,comfort:7,adapted:true,discomfort:false},b={performance:8,comfort:8,adapted:true,discomfort:false};
    for(const kind of ['higher','lower','accuracy']){const values=kind==='lower'?[[12,12,12],[10,10,10]]:kind==='accuracy'?[[70,70,70],[75,75,75]]:[[100,100,100],[110,110,110]];let r=H.evaluate({a,b,objective:true,scenarios:[{name:kind,kind,a:values[0],b:values[1]}]});assert(r.objectiveDifference>.9);}
    let r=H.evaluate({a:{...a,adapted:false},b});assert.equal(r.response,'unsure');assert(r.flags.includes('adaptation-incomplete'));
    r=H.evaluate({a,b,objective:true,scenarios:[{name:'Var',kind:'higher',a:[100,140,50],b:[101,140,50]}]});assert.equal(r.response,'unsure');assert(r.flags.includes('variable-runs'));
    assert.throws(()=>H.evaluate({a,b,weights:[1,1,1]}),/100/);
    assert.equal(H.evaluate({a:{...a,discomfort:true},b}).action,'stop-test');
});
test('BPSA distribution normalization, noise-aware updating, undo replay',()=>{
    let s=B.create(.325,{seed:7,randomize:false});assert.equal(s.weights.length,241);const prior=[...s.weights],p=B.pair(s);s=B.choose(s,'slight-b');assert.equal(s.searchAttempts,1);near(s.weights.reduce((x,y)=>x+y,0),1,1e-9);assert(s.weights.every(x=>x>0));assert.notDeepEqual(s.weights,prior);const rerun=B.choose(B.create(.325,{seed:7,randomize:false}),'slight-b');assert.deepEqual(s,rerun);
    let t=B.create(.325,{seed:3,randomize:false});t=B.choose(t,'unsure');near(t.weights[100],1/241,1e-12);
    assert(p.a<p.b);
});
test('BPSA model convergence, validation, expansion, and increments',()=>{
    for(const choice of ['strong-a','strong-b','slight-a','equal','unsure']){
        let s=B.create(.325,{seed:4,randomize:false,increment:.001,budget:10});let tries=0;
        while(s.phase==='search'&&tries<40){s=B.choose(s,choice);tries++;}
        assert.equal(s.phase,'preliminary');const st=B.stats(s);assert(st.lower>0&&st.upper>=st.lower);const offer=B.expansionOffer(s);
        if(offer){const copy=JSON.parse(JSON.stringify(s));const dismissed=B.expand(s,false);assert.equal(dismissed.expansionOffered,true);s=copy;}
        let v=B.startValidation(s);if(v.phase==='validation'){for(let i=0;i<10&&v.phase==='validation';i++)v=B.choose(v,'slight-a');}assert.equal(v.phase,'done');assert(B.result(v).recommendation>0);
    }
});
test('Conversion requires verified coefficient and physically measured scale',()=>{
    near(G.cm360(14),28);near(G.edpi(.325,800),260);near(G.convert(.325,800,1600,.02,.01),.325);near(G.quantize(.2337,.001),.234,1e-9);
    assert.throws(()=>G.convert(.325,800,800,0,.01));assert.equal(G.visiblePair(.2344,.23449,{decimals:3}).issue!=='' ,true);
});
test('Session backup parsing rejects malformed data',()=>{
    const state=C.create(.325),session={mode:'classic',settings:{initial:.325},state,checkpoints:[],assessments:[]};const backup=S.envelope(session);
    assert.equal(S.parse(JSON.stringify(backup)).mode,'classic');assert.throws(()=>S.parse('{}'));
    assert.throws(()=>S.parse(JSON.stringify({...backup,session:{...session,mode:'unknown'}})));
    assert.throws(()=>S.parse('{"format":"psa-session-backup","schema":1,"session":{"__proto__":{},"mode":"classic"}}'));
});
console.log(`All ${tests} consolidated module test groups passed.`);
