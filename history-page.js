'use strict';
(() => {
    const selector = document.getElementById('compareGame');
    const graph = document.getElementById('compareVisualizerContent');
    function compare() {
        const records = PSAResultHistory.load();
        const current = selector.value;
        const games = [...new Set(records.map(r => r.game))].filter(game => game && game !== 'custom');
        selector.replaceChildren(...games.map(game => new Option(game, game)));
        if (games.includes(current)) selector.value = current;
        PSAVisualizer.compareResults(graph, records, selector.value);
    }
    selector.addEventListener('change', compare);
    const render=()=>{const records=PSAResultHistory.load();document.getElementById('savedResults').replaceChildren(...records.map(r=>{const tr=document.createElement('tr');for(const value of [new Date(r.savedAt).toLocaleDateString(),r.mode,r.game,r.baseline,r.recommendation,`${r.searchAttempts} / ${r.validationAttempts}`]){const td=document.createElement('td');td.textContent=value;tr.append(td);}return tr;}));document.getElementById('savedResultsStatus').textContent=`${records.length} saved result(s).`;compare();};
    document.getElementById('clearResults').onclick=()=>{try{if(confirm('Clear local completed results?')){PSAResultHistory.clear();render();}}catch(e){document.getElementById('savedResultsStatus').textContent=e.message;}};
    render();
})();
