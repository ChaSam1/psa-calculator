(function (root, factory) {
    const api = factory(typeof module === 'object' && module.exports ? require('./games') : root.PSAGames);
    if (typeof module === 'object' && module.exports)
        module.exports = api;
    else
        root.PSAFormat = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (games) {
    'use strict';

    const presets = Object.freeze(Object.fromEntries(games.filter(game => game.id !== 'custom').map(game => [
        game.id, Object.freeze({ decimals: game.decimals, percent: game.percent })
    ])));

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
