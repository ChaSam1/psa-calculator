(function(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSABayesian = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
    'use strict';
    const VERSION = '1.3-bpsa.1';
    const CONFIG = Object.freeze({ minimum: .5, maximum: 2, points: 101, candidatePoints: 13, noise: .075, lapse: .06, tie: .025, strong: .10, minSpacing: Math.log(1.035), minEvidence: 5, maxUnsure: 3, expansionFactor: 1.25, expansionAttempts: 4, validationAttempts: 4 });
    const RESPONSES = Object.freeze(['strong-a','slight-a','equal','slight-b','strong-b','unsure']);
    const BUDGETS = Object.freeze([7,10,14,20]);
    const EPS = 1e-12;
    const clone = value => JSON.parse(JSON.stringify(value));
    function positive(value) { return Number.isFinite(value) && value > 0; }
    const logistic = x => 1 / (1 + Math.exp(-x));
    // Ordinal response probabilities sum to one; a lapse mixture prevents hard exclusions.
    function likelihood(z, a, b) {
        const d = Math.abs(a-z) - Math.abs(b-z);
        const cuts = [-CONFIG.strong,-CONFIG.tie,CONFIG.tie,CONFIG.strong];
        const cumulative = [0, ...cuts.map(c => logistic((c-d)/CONFIG.noise)), 1];
        return cumulative.slice(1).map((v,i) => (1-CONFIG.lapse)*(v-cumulative[i])+CONFIG.lapse/5);
    }
    function grid(lower, upper) {
        return Array.from({length:CONFIG.points}, (_,i) => lower+(upper-lower)*i/(CONFIG.points-1));
    }
    function prior(lower, upper) { return grid(lower, upper).map(() => 1/CONFIG.points); }
    function update(state, a, b, response) {
        if (response === 'unsure') return;
        const i=RESPONSES.indexOf(response);
        const ga=Math.log(a/state.initial), gb=Math.log(b/state.initial);
        const next=grid(state.lower,state.upper).map((z,j)=>state.weights[j]*likelihood(z,ga,gb)[i]);
        const sum=next.reduce((x,y)=>x+y,0);
        state.weights=next.map(w=>w/sum);
    }
    function quantile(state, q) {
        const points=grid(state.lower,state.upper);
        let total=0;
        for(let i=0;i<points.length;i++) { total+=state.weights[i]; if(total>=q) return points[i]; }
        return points[points.length-1];
    }
    function round(state, sensitivity) {
        if(state.increment===null) return Number(sensitivity.toPrecision(10));
        const index=Math.round(sensitivity/state.increment);
        const value=index*state.increment;
        return Number(value.toPrecision(12));
    }
    function candidates(state) {
        const z=Array.from({length:CONFIG.candidatePoints},(_,i)=>state.lower+(state.upper-state.lower)*i/(CONFIG.candidatePoints-1));
        for(const q of [.05,.10,.25,.50,.75,.90,.95]) z.push(quantile(state,q));
        const low=state.initial*Math.exp(state.lower), high=state.initial*Math.exp(state.upper);
        if(state.increment!==null) {
            const step=state.increment;
            const lo=Math.max(1,Math.ceil(low/step-1e-10)), hi=Math.floor(high/step+1e-10);
            if(lo<=hi) {
                z.push(Math.log(lo*step/state.initial),Math.log(hi*step/state.initial));
                const mid=Math.round(state.initial*Math.exp(quantile(state,.5))/step);
                for(const k of [mid-1,mid,mid+1]) if(k>=lo&&k<=hi) z.push(Math.log(k*step/state.initial));
            }
        }
        return [...new Set(z.map(x=>round(state,state.initial*Math.exp(x))).filter(v=>positive(v)&&v>=low*(1-1e-10)&&v<=high*(1+1e-10)))].sort((a,b)=>a-b);
    }
    const entropy = weights => -weights.reduce((sum,w)=>sum+(w>0?w*Math.log(w):0),0);
    function information(state, a, b, points) {
        const predictive=[0,0,0,0,0]; let expected=0;
        const ga=Math.log(a/state.initial),gb=Math.log(b/state.initial);
        for(let i=0;i<points.length;i++) {
            const l=likelihood(points[i],ga,gb), w=state.weights[i];
            expected+=w*entropy(l);
            for(let j=0;j<5;j++) predictive[j]+=w*l[j];
        }
        return entropy(predictive)-expected;
    }
    function selectPair(state) {
        const values=candidates(state), points=grid(state.lower,state.upper);
        let best=null;
        for(let i=0;i<values.length;i++) for(let j=i+1;j<values.length;j++) {
            const a=values[i],b=values[j];
            if(Math.log(b/a)<CONFIG.minSpacing-EPS && j!==i+1) continue;
            // Adjacent supported settings may be closer than minimum spacing; do not fabricate a difference.
            if(Math.log(b/a)<CONFIG.minSpacing-EPS && state.increment===null) continue;
            const gain=information(state,a,b,points);
            if(!best || gain>best.gain+EPS) best={a,b,gain};
        }
        return best;
    }
    function randomOrder(state, a, b) {
        state.seed=(Math.imul(1664525,state.seed)+1013904223)>>>0;
        return state.seed>=2147483648 ? {a:b,b:a} : {a,b};
    }
    function evidence(state) { return state.history.filter(r=>r.kind==='search' && r.response!=='unsure').length; }
    function edge(state) {
        const n=Math.ceil(CONFIG.points*.15);
        const mass = arr => arr.reduce((a,b)=>a+b,0);
        const low=mass(state.weights.slice(0,n)), high=mass(state.weights.slice(-n));
        return Math.max(low,high)>.35 ? (low>high?-1:1) : 0;
    }
    function finishSearch(state, reason) {
        state.phase='preliminary'; state.reason=reason; state.pair=null;
        const median=state.initial*Math.exp(quantile(state,.5));
        const values=candidates(state);
        state.recommendation=values.length ? values.reduce((a,b)=>Math.abs(Math.log(a/median))<=Math.abs(Math.log(b/median))?a:b) : null;
        // No recommendation if the session has no informative observations.
        if(!evidence(state)) state.recommendation=null;
    }
    function next(state) {
        if(state.attempts>=state.limit) return finishSearch(state,'comparison-limit');
        if(state.unsure>=CONFIG.maxUnsure) return finishSearch(state,'repeated-uncertainty');
        if(evidence(state)>=CONFIG.minEvidence && quantile(state,.9)-quantile(state,.1)<=Math.log(state.target)) return finishSearch(state,'model-width-target');
        const p=selectPair(state);
        if(!p) return finishSearch(state,'precision-limit');
        state.pair={...randomOrder(state,p.a,p.b),kind:'search',gain:p.gain};
    }
    function create(initial, options={}) {
        if(!positive(initial)||initial<1e-12||initial>1e12) throw Error('Enter a positive baseline within supported numerical limits.');
        const budget=options.budget??10, target=options.target??1.10, increment=options.increment??null;
        const seed=options.seed??Math.floor(Math.random()*4294967296);
        if(!BUDGETS.includes(budget)||![1.10,1.05,1.025].includes(target)||!(increment===null||positive(increment))||!Number.isInteger(seed)||seed<0||seed>4294967295) throw Error('Invalid Bayesian settings.');
        if(increment!==null && (initial/increment>1e12 || initial/increment<1e-6)) throw Error('Unsupported baseline / increment ratio.');
        const lower=Math.log(CONFIG.minimum),upper=Math.log(CONFIG.maximum);
        const s={version:VERSION,initial,initialSeed:seed,seed,budget,limit:budget,target,increment,lower,upper,weights:prior(lower,upper),phase:'search',reason:null,attempts:0,unsure:0,history:[],pair:null,recommendation:null,expanded:false,validated:false,validationCount:0,validationQueue:[],pending:null};
        next(s); return s;
    }
    function expansionOffer(state) {
        if(state.phase!=='preliminary'||state.expanded||!state.recommendation||state.reason==='precision-limit') return null;
        const direction=edge(state); if(!direction) return null;
        return {direction,boundary:state.initial*Math.exp(direction<0?state.lower:state.upper),candidate:state.initial*Math.exp(direction<0?state.lower-Math.log(CONFIG.expansionFactor):state.upper+Math.log(CONFIG.expansionFactor))};
    }
    function expand(previous) {
        const offer=expansionOffer(previous); if(!offer) throw Error('Expansion not available.');
        const s=clone(previous); const direction=offer.direction;
        s.history.push({kind:'expansion',direction});
        if(direction<0) s.lower-=Math.log(CONFIG.expansionFactor); else s.upper+=Math.log(CONFIG.expansionFactor);
        s.weights=prior(s.lower,s.upper);
        for(const r of s.history) if(r.kind==='search') update(s,r.a,r.b,r.response);
        s.expanded=true;s.limit+=CONFIG.expansionAttempts;s.unsure=0;s.phase='search';s.reason=null;s.recommendation=null;next(s);return s;
    }
    function nextValidation(s) {
        s.pending=null;
        if(s.validationCount>=CONFIG.validationAttempts || !s.validationQueue.length) {s.phase='done';s.pair=null;return;}
        const candidate=s.validationQueue.shift();
        if(candidate===s.recommendation) return nextValidation(s);
        s.pair={...randomOrder(s,s.recommendation,candidate),kind:'validation',incumbent:s.recommendation,challenger:candidate,confirmation:false};
    }
    function startValidation(previous) {
        if(previous.phase!=='preliminary'||!positive(previous.recommendation)) throw Error('No preliminary recommendation to validate.');
        const s=clone(previous), low=s.initial*Math.exp(s.lower), high=s.initial*Math.exp(s.upper), r=s.recommendation;
        s.phase='validation';
        const alternatives=[round(s,r/1.10),round(s,r*1.10)].filter(v=>positive(v)&&v>=low*(1-1e-10)&&v<=high*(1+1e-10)&&v!==r);
        s.validationQueue=[...new Set(alternatives)];
        s.history.push({kind:'validation-start'});nextValidation(s);return s;
    }
    function choose(previous,response,assessment=null) {
        if(!RESPONSES.includes(response)||!previous.pair||!['search','validation'].includes(previous.phase)) throw Error('Invalid comparison response.');
        const s=clone(previous), p=s.pair;
        s.history.push({kind:p.kind,a:p.a,b:p.b,response,confirmation:!!p.confirmation,...(assessment===null?{}:{assessment:clone(assessment)})});
        if(p.kind==='search') {
            s.attempts++; s.unsure=response==='unsure'?s.unsure+1:0;
            update(s,p.a,p.b,response);next(s);return s;
        }
        s.validationCount++;
        const winner=response.endsWith('-a')?p.a:response.endsWith('-b')?p.b:null;
        if(winner===p.challenger && p.confirmation && s.pending===p.challenger) {s.recommendation=p.challenger;s.validated=true;nextValidation(s);}
        else if(winner===p.challenger && !p.confirmation && s.validationCount<CONFIG.validationAttempts) {s.pending=p.challenger;s.pair={...p,a:p.b,b:p.a,confirmation:true};}
        else { if(winner===p.incumbent) s.validated=true; nextValidation(s); }
        return s;
    }
    function finish(previous, discomfort=false) {
        const s=clone(previous);
        if(s.phase==='search') finishSearch(s,'player-ended');
        else if(['preliminary','validation'].includes(s.phase)) {s.phase='done';s.pair=null;s.pending=null;}
        else throw Error('Session already finished.');
        s.history.push({kind:'finish',discomfort:!!discomfort});
        if(discomfort) {s.phase='done';s.recommendation=null;s.reason='physical-discomfort';s.pair=null;s.pending=null;}
        return s;
    }
    function result(s) {
        const physical=x=>s.initial*Math.exp(x);
        return {recommendation:s.recommendation,median:physical(quantile(s,.5)),interval:[physical(quantile(s,.1)),physical(quantile(s,.9))],domain:[physical(s.lower),physical(s.upper)],attempts:s.attempts,validationCount:s.validationCount,reason:s.reason,expanded:s.expanded,validated:s.validated,evidence:evidence(s)};
    }
    function distribution(s) {return grid(s.lower,s.upper).map((x,i)=>({sensitivity:s.initial*Math.exp(x),weight:s.weights[i]}));}
    function restore(saved) {
        if(!saved || saved.version!==VERSION || !Array.isArray(saved.history) || saved.history.length>40) throw Error('Invalid BPSA backup.');
        let s=create(saved.initial,{seed:saved.initialSeed,budget:saved.budget,target:saved.target,increment:saved.increment});
        for(const r of saved.history) {
            if(r.kind==='expansion') s=expand(s);
            else if(r.kind==='validation-start') s=startValidation(s);
            else if(r.kind==='finish') s=finish(s,r.discomfort);
            else {if(s.pair?.a!==r.a||s.pair?.b!==r.b) throw Error('Backup comparison does not match replay.');s=choose(s,r.response,r.assessment??null);}
        }
        if(JSON.stringify(s)!==JSON.stringify(saved)) throw Error('Backup state does not match replay.');
        return s;
    }
    return Object.freeze({VERSION,CONFIG,RESPONSES,BUDGETS,create,choose,finish,expand,expansionOffer,startValidation,result,distribution,likelihood,restore});
});
