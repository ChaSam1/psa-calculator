 'use strict';
const fs=require('node:fs');const B=require('./bayesian-engine');const A=require('./adaptive-engine');const C=require('./engine');
function random(seed){let x=seed>>>0;return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};}
const profiles=['consistent','noise','early-mistake','familiarity','plateau','outside','asymmetric','multi-peak'];
const budgets=[7,10,14,20];const N=Number(process.argv[2]||8);if(!Number.isInteger(N)||N<1||N>1000)throw Error('Choose 1–1000 players per profile.');
function player(profile,seed){const rng=random(seed),target=Math.exp((rng()-.5)*1.15), familiar=target*Math.exp(.3);const optimum=profile==='outside'?(seed%2===0?2.4:.4):target;
    const utility=(s,t)=>{const d=Math.log(s/optimum);let u=-Math.abs(d);if(profile==='plateau')u=-Math.max(0,Math.abs(d)-.12);if(profile==='asymmetric')u=-Math.abs(d)*(d<0?1.6:.65);if(profile==='multi-peak')u=Math.max(-Math.abs(d),-.035-Math.abs(Math.log(s/(optimum*1.45))));if(profile==='familiarity')u-=.45*Math.exp(-t/2)*Math.abs(Math.log(s/familiar));return u;};
    return {optimum,utility,answer:(a,b,t)=>{let d=utility(b,t)-utility(a,t);if(profile==='noise')d+=(rng()-.5)*.16;if(profile==='early-mistake'&&t===0)d=-d; if(Math.abs(d)<.02)return 'equal';return (Math.abs(d)>.09?'strong-':'slight-')+(d>0?'b':'a');}};
}
function run(method,profile,seed,budget){const P=player(profile,seed);let recommendation,attempts=0,covered=null;
    if(method==='Classic'){let s=C.create(1,'classic');while(!s.done){const p=C.pair(s);const r=P.answer(p.low,p.high,attempts++);s=C.choose(s,r.endsWith('-b')?'high':'low');}recommendation=s.base;}
    else if(method==='Adaptive'){let s=A.create(1,{seed,budget:budget<=10?'quick':budget<=14?'thorough':'research'});while(s.phase==='search'&&attempts<budget){const p=A.pair(s);s=A.choose(s,P.answer(p.a,p.b,attempts++));}if(s.phase==='search')s=A.finish(s);recommendation=A.result(s).recommendation;}
    else {let s=B.create(1,{seed,budget});while(s.phase==='search'){const p=s.pair;s=B.choose(s,P.answer(p.a,p.b,attempts++));}const r=B.result(s);recommendation=r.recommendation;covered=P.optimum>=r.interval[0]&&P.optimum<=r.interval[1];}
    const distance=recommendation===null?null:Math.abs(Math.log(recommendation/P.optimum));const error=distance===null?null:100*Math.expm1(profile==='plateau'?Math.max(0,distance-.12):distance);const regret=recommendation===null?null:P.utility(P.optimum,100)-P.utility(recommendation,100);
    return {error,regret,attempts,covered};}
const rows=['profile,budget,method,sessions,recommendations,mean_multiplicative_error_pct,mean_utility_regret,mean_attempts,model_interval_coverage'];
for(const profile of profiles)for(const budget of budgets)for(const method of ['Classic','Adaptive','BPSA']){if(method==='Classic'&&budget!==7)continue;const outcomes=Array.from({length:N},(_,i)=>run(method,profile,0x2941c7+i*7919,budget));const valid=outcomes.filter(o=>o.error!==null);const avg=(values)=>values.length?values.reduce((x,y)=>x+y,0)/values.length:null;rows.push([profile,budget,method,N,valid.length,avg(valid.map(o=>o.error)),avg(valid.map(o=>o.regret)),avg(outcomes.map(o=>o.attempts)),method==='BPSA'?avg(outcomes.map(o=>Number(o.covered))):''].join(','));}
fs.writeFileSync('bayesian-benchmark.csv',rows.join('\n')+'\n');console.log(`Synthetic benchmark written: ${rows.length-1} groups, ${N} sessions per group. No model tuning is performed.`);
