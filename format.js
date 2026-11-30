(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports)
        module.exports = api;
    else
        root.PSAFormat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const presets = Object.freeze(Object.fromEntries(Object.entries({
        valorant: [3, false],
        overwatch: [2, true],
        cs2: [3, false],
        apex: [2, false],
        siege: [0, false],
        rivals: [2, false],
        fortnite: [1, true],
        cod: [2, false],
        rematch: [1, false]
    }).map(([key, [decimals, percent]]) => [key, Object.freeze({ decimals, percent })])));

    function numeric(n, settings) {
        return settings.decimals === 'auto' ? Number(n.toPrecision(10)).toString() : n.toFixed(settings.decimals);
    }

    function format(n, settings) {
        return numeric(n, settings) + (settings.percent ? '%' : '');
    }

    function precisionIssue(values, settings) {
        const shown = values.map(n => numeric(n, settings));
        if (shown.some(v => Number(v) <= 0))
            return 'The selected precision rounds a sensitivity to zero. Use a higher precision if your game supports it, or recalibrate your baseline.';
        if (new Set(shown).size !== shown.length)
            return 'Some settings round to the same value at this precision. If your game supports it, choose a higher precision using Custom; otherwise, these settings cannot be meaningfully distinguished in-game.';
        return '';
    }
    return {
        presets, numeric, format, precisionIssue
    };
});
