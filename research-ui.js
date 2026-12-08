 'use strict';
const el = id => document.getElementById(id);
el('reports').onchange = async () => {
    const files = [...el('reports').files];
    const reports = [], errors = [], seen = new Set();
    for (const file of files) {
        try {
            if (file.size > 16_000_000) throw Error('Report too large.');
            const report = PSAResearch.validate(JSON.parse(await file.text()));
            const key = JSON.stringify(report);
            if (!seen.has(key)) { seen.add(key); reports.push(report); }
        } catch (e) { errors.push(`${file.name}: ${e.message}`); }
    }
    el('researchStatus').textContent = `${reports.length} unique reports loaded. ${errors.join(' ')}`;
    const list = PSAResearch.summarize(reports).map(g => {
        const box=document.createElement('section'); box.className='panel';
        const h=document.createElement('h3'); h.textContent=g.group; box.append(h);
        for (const text of [`Sessions: ${g.sessions}`,`Mean search attempts: ${g.meanSearch.toFixed(2)}`,`Mean validation attempts: ${g.meanValidation.toFixed(2)}`,`Recommendations: ${g.recommendations}`,`Discomfort stops: ${g.discomfortStops}`,`Uncertain responses: ${g.uncertainResponses}`]) { const p=document.createElement('p');p.textContent=text;box.append(p); }
        return box;
    });
    el('researchResults').replaceChildren(...list);
};
