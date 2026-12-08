'use strict';
(() => {
    for (const [buttonId, parentId, adaptive] of [['copy','result',false], ['adaptiveCopy','adaptivePanel',true]]) {
        const copy = document.getElementById(buttonId);
        const link = document.createElement('button');
        link.type = 'button'; link.textContent = 'Convert recommendation';
        copy.after(link);
        link.onclick = () => {
            if (copy.disabled) return;
            const data = captureSession();
            const result = adaptive ? PSAAdaptive.result(data.state) : { recommendation: data.state.base };
            if (!result || data.stoppedForDiscomfort) return;
            const shown = Number(PSAFormat.numeric(result.recommendation, display));
            if (!(shown > 0)) return;
            const query = new URLSearchParams({ sensitivity: shown });
            if (data.advanced?.dpi) query.set('dpi', data.advanced.dpi);
            if (data.distance) query.set('cm360', 2 * data.distance * data.state.initial / shown);
            location.href = 'utilities.html?' + query;
        };
        const sync = () => { link.hidden = copy.hidden || copy.disabled; };
        new MutationObserver(sync).observe(copy, { attributes: true, attributeFilter: ['hidden','disabled'] }); sync();
    }
})();
