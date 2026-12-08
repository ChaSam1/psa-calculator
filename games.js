(function(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAGames = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
    'use strict';
    // Display conventions only. A decimal count does not verify a game's actual input step.
    // Confirm the actual step in-game before using the optional discrete search.
    const games = [
        { id: 'valorant', name: 'Valorant', decimals: 3, percent: false },
        { id: 'overwatch', name: 'Overwatch 2', decimals: 2, percent: true },
        { id: 'cs2', name: 'Counter-Strike 2', decimals: 3, percent: false },
        { id: 'apex', name: 'Apex Legends', decimals: 2, percent: false },
        { id: 'siege', name: 'Rainbow Six Siege', decimals: 0, percent: false },
        { id: 'rivals', name: 'Marvel Rivals', decimals: 2, percent: false },
        { id: 'fortnite', name: 'Fortnite', decimals: 1, percent: true },
        { id: 'cod', name: 'Call of Duty', decimals: 2, percent: false },
        { id: 'rematch', name: 'Rematch', decimals: 1, percent: false },
        { id: 'custom', name: 'Custom', decimals: 3, percent: false }
    ].map(Object.freeze);
    return Object.freeze(games);
});
