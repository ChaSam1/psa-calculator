'use strict';
// Local, opt-in completed result records, separate from active session backups.
const PSAResultHistory = (() => {
    const KEY = 'psa.completed.results.v1';
    function load() {
        try {
            const data = JSON.parse(localStorage.getItem(KEY) || '[]');
            return Array.isArray(data) ? data.filter(r => r && typeof r.mode === 'string' && Number.isFinite(r.recommendation) && r.recommendation > 0).slice(0,50) : [];
        } catch { return []; }
    }
    function save(record) {
        if (!record || !Number.isFinite(record.recommendation) || record.recommendation <= 0) throw Error('No completed recommendation available.');
        const list = load();
        const key = JSON.stringify(record);
        // Repeated clicks do not duplicate an identical summary. Independent report files retain their own data.
        const previous = list.filter(item => JSON.stringify(Object.fromEntries(Object.entries(item).filter(([k])=>k!=='savedAt'))) !== key);
        localStorage.setItem(KEY, JSON.stringify([{...record,savedAt:new Date().toISOString()},...previous].slice(0,50)));
    }
    function clear() { localStorage.removeItem(KEY); }
    return {load,save,clear};
})();
