'use strict';
(() => {
    for (const [id,adaptive] of [['copy',false],['adaptiveCopy',true]]) {
        const reference=document.getElementById(id);const button=document.createElement('button');button.type='button';button.textContent='Save result to history';reference.after(button);
        const sync=()=>{const core=captureSession();button.hidden=!core||core.stoppedForDiscomfort||reference.disabled||(adaptive?core.state.phase!=='done':!core.state.done);};
        const status=document.createElement('span');status.className='muted';status.setAttribute('role','status');button.after(status);
        button.onclick=()=>{try{const core=captureSession();if(!core||core.stoppedForDiscomfort||(adaptive?core.state.phase!=='done':!core.state.done))throw Error('Complete the test first.');const r=adaptive?PSAAdaptive.result(core.state):{recommendation:core.state.base,searchAttempts:core.state.history.length,validationAttempts:0};PSAResultHistory.save({mode:core.mode,version:PSA_RELEASE,game:document.getElementById('game').value,baseline:core.state.initial,recommendation:Number(PSAFormat.numeric(r.recommendation,display)),searchAttempts:r.searchAttempts,validationAttempts:r.validationAttempts});status.textContent='Result saved locally.';}catch(e){status.textContent=e.message;}};
        const observer=new MutationObserver(sync);observer.observe(reference,{attributes:true,attributeFilter:['hidden','disabled']});observer.observe(document.getElementById(adaptive?'adaptiveResult':'result'),{attributes:true,attributeFilter:['hidden']});if(adaptive)observer.observe(document.getElementById('adaptiveKeep'),{attributes:true,attributeFilter:['hidden']});sync();
    }
})();
