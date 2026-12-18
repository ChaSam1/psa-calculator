(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAStore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const VERSION = 1, ACTIVE = 'chasam.psa.v1.5.active', RESULTS = 'chasam.psa.v1.5.results', MAX_BYTES = 1024 * 1024;
    const clone = x => JSON.parse(JSON.stringify(x));
    function storage() {
        try {
            return typeof localStorage !== 'undefined' ? localStorage : null;
        } catch {
            return null;
        }
    }
    function validate(snapshot) {
        if (!snapshot || snapshot.format !== 'psa-session-backup' || snapshot.schema !== VERSION || !snapshot.session || typeof snapshot.session !== 'object') throw Error('Unsupported or invalid session backup.');
        const session = snapshot.session;
        if (!['classic', 'adaptive', 'advanced', 'bayesian'].includes(session.mode) || !session.state || typeof session.state !== 'object' || !Number.isFinite(session.state.initial) || session.state.initial <= 0) throw Error('Backup is missing a valid calculation state.');
        if (!Array.isArray(session.checkpoints) || session.checkpoints.length > 100 || !Array.isArray(session.assessments) || session.assessments.length > 100) throw Error('Backup history is invalid.');
        const state = session.state;
        if (!['search', 'preliminary', 'validation', 'expansion-offer', 'done'].includes(state.phase)) throw Error('Backup state is unsupported.');
        if (!Array.isArray(state.history) || state.history.length > 200) throw Error('Backup contains excessive history.');
        if (session.mode === 'bayesian' && (!Array.isArray(state.weights) || state.weights.length !== 241 || state.weights.some(x => !Number.isFinite(x) || x < 0) || Math.abs(state.weights.reduce((a, b) => a + b, 0) - 1) > .02)) throw Error('Bayesian posterior is invalid.');
        // Keep the parser strict and reject any unsafe embedded object keys.
        const prohibited = /"(?:__proto__|prototype|constructor)"\s*:/;
        if (prohibited.test(JSON.stringify(snapshot))) throw Error('Backup contains unsupported keys.');
        return clone(session);

    }
    function envelope(session) {
        return {
            format: 'psa-session-backup',
            schema: VERSION,
            createdAt: new Date().toISOString(),
            session: clone(session)
        };
    }
    function save(session) {
        const store = storage();
        if (!store) return false;
        try {
            const data = JSON.stringify(envelope(session));
            if (data.length > MAX_BYTES) return false;
            store.setItem(ACTIVE, data);
            return true;
        } catch {
            return false;
        }
    }
    function load() {
        const store = storage();
        if (!store) return null;
        try {
            const data = store.getItem(ACTIVE);
            if (!data) return null;
            if (data.length > MAX_BYTES) return null;
            return validate(JSON.parse(data));
        } catch {
            return null;
        }
    }
    function clear() {
        try {
            storage()?.removeItem(ACTIVE);
        } catch {
        }
    }
    function parse(text) {
        if (typeof text !== 'string' || text.length > MAX_BYTES) throw Error('Backup exceeds the supported size.');
        return validate(JSON.parse(text));
    }
    function listResults() {
        try {
            const x = JSON.parse(storage()?.getItem(RESULTS) || '[]');
            return Array.isArray(x) ? x.slice(0, 50) : [];
        } catch {
            return [];
        }
    }
    function saveResult(record) {
        const store = storage();
        if (!store) return false;
        const r = [{ ...clone(record), savedAt: new Date().toISOString() }, ...listResults()].slice(0, 30);
        try {
            store?.setItem(RESULTS, JSON.stringify(r));
            return true;
        } catch {
            return false;
        }
    }
    function clearResults() {
        try {
            storage()?.removeItem(RESULTS);
        } catch {
        }
    }
    return Object.freeze({
        VERSION,
        ACTIVE,
        RESULTS,
        MAX_BYTES,
        validate,
        envelope,
        save,
        load,
        clear,
        parse,
        listResults,
        saveResult,
        clearResults
    });
});
