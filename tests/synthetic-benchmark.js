'use strict';
/** Deterministic synthetic profiles. NOT a human validation study. */
const fs=require('node:fs');
const path=require('node:path');
const C=require('../classic-engine'),A=require('../adaptive-engine'),B=require('../bayesian-engine');
const profiles=['consistent','noisy','incorrect-first','asymmetric','two-peaks'];
let seed=29347;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
function utility(s,target,profile){
    const x=Math.log(s/target),w=profile==='asymmetric'?(x<0?.08:.34):.20;
    const one=-.5*(x/w)**2;
    if(profile==='two-peaks')return Math.max(-.5*(Math.log(s/(target*.84))/.08)**2,-.5*(Math.log(s/(target*1.20))/.09)**2);
    return one;
}
function feedback(a,b,target,profile,index){
    const diff=utility(b,target,profile)-utility(a,target,profile);
    let winner=Math.sign(diff);
    if(profile==='noisy'&&random()<.22)winner=-winner;
    if(profile==='incorrect-first'&&index===0)winner=-winner;
    if(profile==='consistent'&&random()<.02)winner=-winner;
    if(Math.abs(diff)<.04&&profile!=='incorrect-first')return'equal';
    const strength=Math.abs(diff)>.75?'strong':'slight';
    return`${strength}-${winner>=0?'b':'a'}`;
}
function error(recommendation,target,profile){
    const targets=profile==='two-peaks'?[target*.84,target*1.20]:[target];
    return 100*(Math.exp(Math.min(...targets.map(t=>Math.abs(Math.log(recommendation/t)))))-1);
}
const rows=[];
for(const profile of profiles){
    for(const [baseline,target] of [[.325,.22],[.325,.31],[.325,.44],[.325,.55]]){
        for(let replicate=0;replicate<24;replicate++){
            for(const mode of ['classic','adaptive','bayesian']){
                let state=mode==='classic'?C.create(baseline):mode==='adaptive'?A.create(baseline,{seed:replicate+19,randomize:true}):B.create(baseline,{budget:10,seed:replicate+19,randomize:true});
                let calls=0;
                while(state.phase==='search'&&calls<30){
                    const engine=mode==='classic'?C:mode==='adaptive'?A:B,p=engine.pair(state);
                    if(!p)break;
                    let response=feedback(p.a,p.b,target,profile,calls);
                    if(mode==='classic')response=response.endsWith('-b')?'higher':'lower';
                    state=engine.choose(state,response);calls++;
                }
                const e=mode==='classic'?C:mode==='adaptive'?A:B;
                let r=e.result(state);
                if(!r){state=e.finish(state);r=e.result(state);}
                rows.push({profile,mode,baseline,target,replicate,comparisons:calls,recommendation:r.recommendation,error_percent:Number(error(r.recommendation,target,profile).toFixed(5))});
            }
        }
    }
}
const summaries=[];
for(const profile of profiles)for(const mode of ['classic','adaptive','bayesian']){
    const sub=rows.filter(r=>r.profile===profile&&r.mode===mode),avg=sub.reduce((s,x)=>s+x.error_percent,0)/sub.length,meanComparisons=sub.reduce((s,x)=>s+x.comparisons,0)/sub.length;
    summaries.push({profile,mode,n:sub.length,mean_error_percent:Number(avg.toFixed(3)),mean_comparisons:Number(meanComparisons.toFixed(2))});
}
function csv(data){return[Object.keys(data[0]).join(','),...data.map(x=>Object.values(x).join(','))].join('\n')+'\n';}
fs.writeFileSync(path.join(__dirname,'synthetic-benchmark.csv'),csv(rows));
fs.writeFileSync(path.join(__dirname,'synthetic-benchmark-summary.csv'),csv(summaries));
for(const row of summaries)console.log(`${row.profile.padEnd(17)} ${row.mode.padEnd(8)} mean error=${String(row.mean_error_percent).padStart(7)}% comparisons=${row.mean_comparisons}`);
console.log(`Generated ${rows.length} simulated sessions. These are not real player results.`);
