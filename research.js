(function(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAResearch = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
    'use strict';
    function validate(report) {
        if (!report || report.schemaVersion !== 1 || !Array.isArray(report.records) || !report.engineState || !report.setup || !(Number.isFinite(report.baseline) && report.baseline > 0) || report.records.length > 100) throw Error('Not a supported Advanced research report.');
        return report;
    }
    // Protect text cells against spreadsheet formula execution.
    function cell(value) {
        let text = value == null ? '' : String(value);
        if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
    }
    function csv(report) {
        validate(report);
        const rows = [['game','calculator_version','comparison','phase','shown_A','shown_B','response','outcome','hybrid_score','flags','performance_A','performance_B','comfort_A','comfort_B','objective_runs_JSON']];
        report.records.forEach((r,i) => {
            const data = r.assessment?.input, evalData = r.assessment?.evaluation;
            rows.push([report.setup.game,report.calculatorVersion,i+1,r.phase,r.shownA ?? r.a,r.shownB ?? r.b,r.response,r.outcome,evalData?.score,evalData?.flags?.join('; '),data?.a?.performance,data?.b?.performance,data?.a?.comfort,data?.b?.comfort,data ? JSON.stringify(data.scenarios) : '']);
        });
        return rows.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
    }
    function summarize(reports) {
        const groups = new Map();
        for (const report of reports) {
            validate(report);
            const key = `${report.calculatorVersion || 'unknown'} / ${report.setup.game || 'custom'}`;
            const group = groups.get(key) || { group:key, sessions:0, searchAttempts:0, validationAttempts:0, recommendations:0, discomfortStops:0, uncertainResponses:0 };
            group.sessions++;
            group.searchAttempts += Number(report.engineState.searchAttempts) || 0;
            group.validationAttempts += Number(report.engineState.validationAttempts) || 0;
            if (Number.isFinite(report.result?.recommendation)) group.recommendations++;
            if (report.stoppedForDiscomfort) group.discomfortStops++;
            group.uncertainResponses += report.records.filter(r => r.assessment?.evaluation?.response === 'unsure' || r.response === 'Unsure').length;
            groups.set(key,group);
        }
        return [...groups.values()].map(g=>({...g,meanSearch:g.searchAttempts/g.sessions,meanValidation:g.validationAttempts/g.sessions}));
    }
    function downloadCSV(report) {
        const url = URL.createObjectURL(new Blob([csv(report)],{type:'text/csv;charset=utf-8'}));
        const a = document.createElement('a'); a.href=url; a.download='psa-comparisons.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    return Object.freeze({ validate, csv, summarize, downloadCSV });
});
