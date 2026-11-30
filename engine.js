(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports)
        module.exports = api;
    else
        root.PSA = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const classicSpreads = [0.5, 0.5, 0.4, 0.3, 0.2, 0.1, 0.05];

    function create(base, mode = 'classic') {
        if (!Number.isFinite(base) || base <= 0 || !['classic', 'adaptive'].includes(mode))
            throw Error('Enter a positive, finite sensitivity.');
        if (base < 1e-12 || base > 1e12)
            throw Error('Sensitivity is outside the supported numeric range.');
        return {
            initial: base,
            base,
            mode,
            spread: 0.5,
            last: null,
            history: [],
            done: false,
            reason: ''
        };
    }

    function pair(s) {
        const low = s.base * (1 - s.spread), high = s.base * (1 + s.spread);
        return {
            low: s.mode === 'adaptive' ? Math.max(s.initial * 0.5, low) : low,
            base: s.base,
            high: s.mode === 'adaptive' ? Math.min(s.initial * 2, high) : high
        };
    }

    function choose(s, choice) {
        if (s.done || !['low', 'high', 'tie'].includes(choice) || (s.mode === 'classic' && choice === 'tie'))
            throw Error('Invalid choice.');
        const p = pair(s), next = choice === 'tie' ? s.base : (s.base + p[choice]) / 2;
        const history = [...s.history, {
                ...p,
                choice,
                next,
                spread: s.spread
            }];
        let spread = s.spread, last = s.last, done = false, reason = '';
        if (s.mode === 'classic') {
            done = history.length === classicSpreads.length;
            spread = classicSpreads[Math.min(history.length, 6)];
            if (done)
                reason = 'Seven comparisons completed.';
        }
        else {
            // Hold the search width on consistent choices; shrink on reversal or tie.
            if (choice === 'tie' || (last && last !== choice))
                spread /= 2;
            if (choice !== 'tie')
                last = choice;
            if (spread <= 0.03125) {
                done = true;
                reason = 'Comparison spread reached the 3.125% stopping threshold.';
            }
            else if ((choice === 'high' && next >= s.initial * 2 * 0.99) || (choice === 'low' && next <= s.initial * 0.5 * 1.01)) {
                done = true;
                reason = 'Reached the experimental search boundary. The preferred sensitivity may be outside this range.';
            }
            else if (history.length >= 14) {
                done = true;
                reason = 'Comparison limit reached before the spread converged.';
            }
        }
        return {
            ...s,
            base: next,
            history,
            spread,
            last,
            done,
            reason
        };
    }

    function undo(s) {
        return s.history.slice(0, -1).reduce((a, r) => choose(a, r.choice), create(s.initial, s.mode));
    }

    function physical(value, initial, distance) {
        return 2 * distance * initial / value;
    }
    return {
        create, pair, choose, undo, physical, classicSpreads
    };
});
