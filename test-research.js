 'use strict';
const assert=require('node:assert/strict');
const R=require('./research');const A=require('./adaptive-engine');const S=require('./advanced-scoring');
const report={schemaVersion:1,baseline:.3,calculatorVersion:'0.9',setup:{game:'=cmd'},engineState:{searchAttempts:5,validationAttempts:1},records:[{phase:'search',response:'Unsure',a:.2,b:.4}],result:{recommendation:.3}};
assert.ok(R.csv(report).includes("'=cmd"));assert.equal(R.summarize([report,report])[0].meanSearch,5);assert.throws(()=>R.csv({}));
for(const [budget,limits] of Object.entries(A.BUDGETS)) { const s=A.create(.3,{budget});const cfg=A.configuration(s);assert.deepEqual([cfg.searchLimit,cfg.validationLimit],limits); }
const x={a:{performance:6,comfort:9,adapted:true,discomfort:false},b:{performance:9,comfort:6,adapted:true,discomfort:false}};
assert.equal(S.evaluate(x,S.PROFILES.performance).response,'slight-b');assert.equal(S.evaluate(x,S.PROFILES.comfort).response,'slight-a');assert.throws(()=>S.evaluate(x,{performanceWeight:2,objectiveShare:0}));
console.log('Research exports, budgets and profile scoring passed.');
