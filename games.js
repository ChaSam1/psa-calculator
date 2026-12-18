(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAGames = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const presets = Object.freeze([
        {
            id: 'valorant',
            name: 'Valorant',
            decimals: 3,
            percent: false
        },
        {
            id: 'overwatch',
            name: 'Overwatch',
            decimals: 2,
            percent: true
        },
        {
            id: 'cs2',
            name: 'Counter-Strike 2',
            decimals: 3,
            percent: false
        },
        {
            id: 'apex',
            name: 'Apex Legends',
            decimals: 2,
            percent: false
        },
        {
            id: 'siege',
            name: 'Rainbow Six Siege',
            decimals: 0,
            percent: false
        },
        {
            id: 'rivals',
            name: 'Marvel Rivals',
            decimals: 2,
            percent: false
        },
        {
            id: 'fortnite',
            name: 'Fortnite',
            decimals: 1,
            percent: true
        },
        {
            id: 'cod',
            name: 'Call of Duty',
            decimals: 2,
            percent: false
        },
        {
            id: 'rematch',
            name: 'Rematch',
            decimals: 1,
            percent: false
        },
        {
            id: 'custom',
            name: 'Custom game',
            decimals: 3,
            percent: false
        }
    ]);
    function get(id) {
        return presets.find(x => x.id === id) || presets[presets.length - 1];
    }
    function numeric(value, decimals) {
        if (!Number.isFinite(value)) return '—';
        return decimals === 'auto' ? Number(value.toPrecision(10)).toString() : value.toFixed(Number(decimals));
    }
    function format(value, options = {}) {
        const d = options.decimals ?? 3;
        return numeric(value, d) + (options.percent ? '%' : '');
    }
    function quantize(value, increment) {
        if (!(increment > 0)) return value;
        const steps = Math.round(value / increment);
        return Number((steps * increment).toPrecision(14));
    }
    function visiblePair(a, b, options = {}) {
        const va = quantize(a, options.increment), vb = quantize(b, options.increment);
        const sa = numeric(va, options.decimals), sb = numeric(vb, options.decimals);
        return { a: va, b: vb, issue: va <= 0 || vb <= 0 ? 'A setting rounds to zero at this increment.' : sa === sb ? 'Both candidates are indistinguishable at the selected display precision.' : '' };
    }
    function convert(sensitivity, sourceDpi, targetDpi, sourceYaw, targetYaw) {
        if (![sensitivity, sourceDpi, targetDpi, sourceYaw, targetYaw].every(x => Number.isFinite(x) && x > 0)) throw Error('Provide positive sensitivity, both DPI values and verified yaw coefficients.');
        return sensitivity * sourceDpi * sourceYaw / (targetDpi * targetYaw);
    }
    function cm360(cm180) {
        if (!Number.isFinite(cm180) || cm180 <= 0) throw Error('Enter a positive measured cm/180.');
        return 2 * cm180;
    }
    function edpi(sensitivity, dpi) {
        if (!(sensitivity > 0 && dpi > 0)) throw Error('Enter positive sensitivity and DPI.');
        return sensitivity * dpi;
    }
    return Object.freeze({
        presets,
        get,
        numeric,
        format,
        quantize,
        visiblePair,
        convert,
        cm360,
        edpi
    });
});
