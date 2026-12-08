'use strict';

// Advanced setup and evaluation form. The shared Adaptive UI owns search state.
const AdvancedUI = (() => {
    const el = id => document.getElementById(id);
    const maxScenarios = 5;
    let pairKey = null;

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function labelInput(labelText, input) {
        const label = element('label', labelText);
        label.append(input);
        return label;
    }

    function numberInput(id, min, max, step) {
        const input = element('input');
        input.type = 'number';
        input.id = id;
        input.min = min;
        if (max !== null) input.max = max;
        input.step = step;
        input.required = true;
        return input;
    }

    function refreshScenarioButtons() {
        const rows = [...el('advancedScenarios').children];
        el('advancedAddScenario').disabled = rows.length >= maxScenarios;
        rows.forEach(row => { row.querySelector('button').disabled = rows.length === 1; });
    }

    function addScenario() {
        if (el('advancedScenarios').children.length >= maxScenarios) return;
        const row = element('div', '', 'advancedScenario');
        const name = element('input');
        name.type = 'text';
        name.maxLength = 100;
        name.placeholder = 'e.g. Smooth tracking';
        name.className = 'scenarioName';
        const kind = element('select');
        kind.className = 'scenarioKind';
        for (const [value, text] of [['higher', 'Score (higher is better)'], ['lower', 'Time (lower is better)'], ['accuracy', 'Accuracy (0–100%)']]) {
            const option = element('option', text);
            option.value = value;
            kind.append(option);
        }
        const remove = element('button', 'Remove');
        remove.type = 'button';
        remove.onclick = () => { row.remove(); refreshScenarioButtons(); };
        row.append(labelInput('Scenario name', name), labelInput('Measurement', kind), remove);
        el('advancedScenarios').append(row);
        refreshScenarioButtons();
    }

    function setupVisible(visible) {
        el('advancedSetup').hidden = !visible;
        // Hidden optional context fields must not block Classic or standard Adaptive.
        for (const id of ['advancedEveryday', 'advancedDpi']) el(id).disabled = !visible;
        updateWeights();
    }

    function selectedWeights() {
        const profile = el('advancedProfile').value;
        if (profile === 'custom' && [el('weightPerformance'), el('weightObjective')].some(field => !field.value || !field.validity.valid)) throw Error('Enter valid percentages between 0 and 100.');
        return PSAAdvanced.weights(profile === 'custom' ? { performanceWeight: Number(el('weightPerformance').value) / 100, objectiveShare: Number(el('weightObjective').value) / 100 } : PSAAdvanced.PROFILES[profile]);
    }
    function updateWeights() {
        const custom = el('advancedProfile').value === 'custom';
        el('customWeights').hidden = !custom;
        for (const id of ['weightPerformance', 'weightObjective']) el(id).disabled = !custom || el('advancedSetup').hidden;
        try {
            const w = selectedWeights();
            const objective = el('advancedObjective').checked ? w.performanceWeight * w.objectiveShare : 0;
            el('weightSummary').textContent = `Objective ${(100*objective).toFixed(1)}%, perceived ${(100*(w.performanceWeight-objective)).toFixed(1)}%, comfort ${(100*(1-w.performanceWeight)).toFixed(1)}%.`;
        } catch (e) { el('weightSummary').textContent = e.message; }
    }
    function readSetup() {
        const objective = el('advancedObjective').checked;
        const scenarios = objective ? [...el('advancedScenarios').children].map(row => ({
            name: row.querySelector('.scenarioName').value.trim(),
            kind: row.querySelector('.scenarioKind').value
        })) : [];
        if (objective && (scenarios.some(s => !s.name) || new Set(scenarios.map(s => s.name.toLowerCase())).size !== scenarios.length)) {
            throw Error('Enter a unique name for each objective scenario.');
        }
        return {
            profile: el('advancedProfile').value, weights: selectedWeights(), budget: el('advancedBudget').value,
            objective,
            scenarios,
            everyday: el('advancedEveryday').value ? Number(el('advancedEveryday').value) : null,
            dpi: el('advancedDpi').value ? Number(el('advancedDpi').value) : null,
            game: el('game').value,
            display: { ...display }
        };
    }

    function restoreSetup(setup) {
        el('advancedProfile').value = setup.profile ?? 'balanced';
        el('advancedBudget').value = setup.budget ?? 'quick';
        el('weightPerformance').value = (setup.weights?.performanceWeight ?? .60) * 100;
        el('weightObjective').value = (setup.weights?.objectiveShare ?? .70) * 100;
        el('advancedObjective').checked = setup.objective;
        el('advancedScenarioSetup').hidden = !setup.objective;
        el('advancedEveryday').value = setup.everyday ?? '';
        el('advancedDpi').value = setup.dpi ?? '';
        el('advancedScenarios').replaceChildren();
        for (const scenario of setup.scenarios) {
            addScenario();
            const row = el('advancedScenarios').lastElementChild;
            row.querySelector('.scenarioName').value = scenario.name;
            row.querySelector('.scenarioKind').value = scenario.kind;
        }
        if (!setup.scenarios.length) addScenario();
        updateWeights();
    }

    function clearPair() {
        pairKey = null;
        el('advancedError').textContent = '';
    }

    function buildRatings() {
        const columns = [];
        for (const side of ['A', 'B']) {
            const field = element('fieldset', '', 'advancedFieldset');
            field.append(element('legend', `Test ${side}`));
            for (const [key, label] of [['Performance', 'Perceived performance (1–10)'], ['Comfort', 'Physical comfort (1–10)']]) {
                field.append(labelInput(label, numberInput(`advanced${side}${key}`, 1, 10, 1)));
            }
            const adapted = element('input');
            adapted.id = `advanced${side}Adapted`;
            adapted.type = 'checkbox';
            const label = labelInput(' Sufficiently adjusted', adapted);
            label.className = 'checkLine';
            // Put checkbox first for consistent layout.
            label.prepend(adapted);
            field.append(label);
            columns.push(field);
        }
        el('advancedRatingFields').replaceChildren(...columns);
    }

    function buildRuns(setup) {
        const groups = setup.scenarios.map((scenario, index) => {
            const field = element('fieldset', '', 'advancedFieldset');
            field.append(element('legend', scenario.name));
            field.append(element('p', scenario.kind === 'accuracy' ? 'Accuracy in percentage points (0–100).' : scenario.kind === 'lower' ? 'Completion time in the same units for every run.' : 'Positive scores; higher is better.', 'muted'));
            const grid = element('div', '', 'advancedRatings');
            for (const side of ['A', 'B']) {
                const column = element('div');
                column.append(element('strong', `Test ${side}`));
                for (let run = 0; run < 3; run++) {
                    const input = numberInput(`scenario${index}${side}${run}`, scenario.kind === 'accuracy' ? 0 : '0.000000000001', scenario.kind === 'accuracy' ? 100 : null, 'any');
                    column.append(labelInput(`Run ${run + 1}`, input));
                }
                grid.append(column);
            }
            field.append(grid);
            return field;
        });
        el('advancedRunFields').replaceChildren(...groups);
    }

    function renderPair(setup, pair, issue) {
        const key = JSON.stringify([pair.a, pair.b, pair.kind, pair.confirmation]);
        if (key !== pairKey) {
            pairKey = key;
            buildRatings();
            buildRuns(setup);
            el('advancedEquivalent').checked = false;
            el('advancedError').textContent = '';
        }
        el('advancedSubmit').disabled = Boolean(issue);
        el('advancedUnsure').disabled = Boolean(issue);
        el('advancedForm').onsubmit = event => {
            event.preventDefault();
            if (issue) return;
            try {
                const ratings = side => ({
                    performance: Number(el(`advanced${side}Performance`).value),
                    comfort: Number(el(`advanced${side}Comfort`).value),
                    adapted: el(`advanced${side}Adapted`).checked,
                    discomfort: false
                });
                const runs = (index, side) => [0, 1, 2].map(run => Number(el(`scenario${index}${side}${run}`).value));
                const input = {
                    a: ratings('A'), b: ratings('B'),
                    objective: setup.objective,
                    equivalent: el('advancedEquivalent').checked,
                    scenarios: setup.scenarios.map((scenario, index) => ({ ...scenario, a: runs(index, 'A'), b: runs(index, 'B') }))
                };
                AdaptiveUI.submitAdvanced(input);
            } catch (error) {
                el('advancedError').textContent = error.message;
            }
        };
    }

    function explainFlags(flags) {
        const messages = {
            'adaptation-incomplete': 'Additional adaptation is recommended.',
            'variable-runs': 'Runs varied substantially.',
            'performance-drift': 'Performance changed substantially across runs.',
            'component-disagreement': 'Performance and comfort trade off; a directional result requires confirmation.'
        };
        return flags.map(flag => messages[flag] || flag).join(' ');
    }

    function download(payload) {
        const blob = new Blob([JSON.stringify(payload, null, 4)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = element('a');
        link.href = url;
        link.download = 'psa-advanced-session.json';
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    el('advancedAddScenario').onclick = addScenario;
    el('advancedObjective').onchange = () => { el('advancedScenarioSetup').hidden = !el('advancedObjective').checked; updateWeights(); };
    for (const id of ['advancedProfile','weightPerformance','weightObjective']) el(id).addEventListener('input', updateWeights);
    el('advancedUnsure').onclick = () => AdaptiveUI.unsureAdvanced();
    el('advancedDiscomfort').onclick = () => AdaptiveUI.stopDiscomfort();
    addScenario();
    setupVisible(false);
    return { setupVisible, readSetup, restoreSetup, clearPair, renderPair, explainFlags, download };
})();
