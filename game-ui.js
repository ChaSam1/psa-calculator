'use strict';
// Generate the game selector from the single preset database.
(() => {
    const select = document.getElementById('game');
    const search = document.getElementById('gameSearch');
    for (const game of PSAGames) select.add(new Option(game.name, game.id));
    search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase();
        for (const option of select.options) {
            option.hidden = option.value !== select.value && option.value !== 'custom' && !option.text.toLowerCase().includes(q);
        }
    });
    select.addEventListener('change', () => search.dispatchEvent(new Event('input')));
})();
