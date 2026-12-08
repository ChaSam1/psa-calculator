"use strict";
(() => {
    const B = PSABayesian;
    const make = () => B.create(0.325, { seed: 42, budget: 7, target: 1.1, increment: 0.001 });
    let state = make();
    const buttons = [...document.querySelectorAll('[data-demo]')];
    const fmt = value => Number(value.toPrecision(6)).toString();
    function render() {
        const pair = state.pair;
        document.getElementById('examplePair').textContent = pair ? `Example A: ${fmt(pair.a)} · B: ${fmt(pair.b)}` : 'Example finished. Reset to explore another sequence.';
        buttons.forEach(button => { button.disabled = !pair; });
        PSAVisualizer.bayesian('examplePlot', state, B, fmt, {}, false);
    }
    buttons.forEach(button => { button.onclick = () => { state = B.choose(state, button.dataset.demo); render(); }; });
    document.getElementById('demoReset').onclick = () => { state = make(); render(); };
    render();
})();
