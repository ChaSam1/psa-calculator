(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const APP_VERSION = '1.5.1-experimental';
    const E = {
        classic: PSAClassic,
        adaptive: PSAAdaptive,
        advanced: PSAAdaptive,
        bayesian: PSABayesian
    };
    const DESCRIPTIONS = {
        classic: 'The original modified PSA method created by ChaSam: a comfortable 180° baseline, seven fixed multiplier rounds and binary preference feedback.',
        adaptive: 'Logarithmic ternary interval search with reversed-order confirmations, optional validation and explicit boundaries.',
        advanced: 'Adaptive search with ratings for perceived performance and comfort, optional objective measurements, and reliability checks.',
        bayesian: 'Experimental Bayesian preference learning. Updates a probability distribution after every comparison; its single-peaked model and intervals have not been validated against real-player data.'

    };
    const METHODS = {
        classic: 'Classic 180° PSA',
        adaptive: 'Adaptive PSA',
        advanced: 'Advanced Adaptive PSA',
        bayesian: 'Bayesian PSA (BPSA)'
    };
    const clone = v => JSON.parse(JSON.stringify(v));
    const num = id => {
        const v = $(id).value.trim();
        return v === '' ? null : Number(v);
    };
    const positive = (value, name) => {
        if (!(Number.isFinite(value) && value > 0)) throw Error(`${name} must be positive.`);
        return value;
    };
    let session = null;
    let savedForResume = null;
    const importedResearch = [];
    function escapeHtml(s) {
        return PSAVisual.esc(s);
    }
    function display(value) {
        return PSAGames.format(value, { decimals: session?.settings?.decimals ?? 3, percent: session?.settings?.percent ?? false });
    }
    function rawDisplay(value) {
        return PSAGames.numeric(value, session?.settings?.decimals ?? 3);
    }
    function engine() {
        return E[session.mode];
    }
    function mode() {
        return $('mode').value;
    }
    function clearError() {
        for (const id of ['setupError', 'testingError']) $(id).textContent = '';
    }
    function report(id, message) {
        $(id).textContent = message;
    }
    function updateSetup() {
        const name = mode(), isHybrid = name === 'advanced' || (name === 'bayesian' && $('bayesianEvaluation').value === 'hybrid');
        $('modeDescription').textContent = DESCRIPTIONS[name];
        $('advancedSetup').hidden = !isHybrid;
        $('bayesianSetup').hidden = name !== 'bayesian';
        $('customWeights').hidden = $('evaluationProfile').value !== 'custom';
        $('scenarioSetup').hidden = !$('objective').checked;
        $('game').disabled = !!session;
        $('mode').disabled = !!session;
        $('start').disabled = !!session;
        $('increment').disabled = !!session || name === 'classic';
        $('customPercentWrap').hidden = $('game').value !== 'custom';

    }
    function setupGame() {
        const g = PSAGames.get($('game').value);
        $('decimals').value = String(g.decimals);
        $('customPercentWrap').hidden = g.id !== 'custom';

    }
    function initGames() {
        const options = PSAGames.presets.map(x => `<option value="${x.id}">${escapeHtml(x.name)}</option>`).join('');
        $('game').innerHTML = options;
        $('targetGame').innerHTML = options;
        $('targetGame').value = 'overwatch';
        $('decimals').innerHTML = '<option value="auto">Auto</option>' + Array.from({ length: 9 }, (_, i) => `<option value="${i}">${i} decimal places</option>`).join('');
        $('game').value = 'valorant';
        setupGame();

    }
    function scenarioTemplate(index, name = '', kind = 'higher') {
        return `<div class="scenario-row" data-scenario="${index}"><label>Scenario name<input class="scenario-name" value="${escapeHtml(name)}" placeholder="e.g. Tracking" maxlength="100"></label><label>Measurement<select class="scenario-kind"><option value="higher" ${kind === 'higher' ? 'selected' : ''}>Score (higher better)</option><option value="lower" ${kind === 'lower' ? 'selected' : ''}>Time (lower better)</option><option value="accuracy" ${kind === 'accuracy' ? 'selected' : ''}>Accuracy (0–100%)</option></select></label><button type="button" class="button quiet remove-scenario small">Remove</button></div>`;

    }
    function addScenario(name = '', kind = 'higher') {
        const rows = $('scenarioRows').children;
        if (rows.length >= 5) {
            report('setupError', 'At most five scenarios are supported.');
            return;
        }
        $('scenarioRows').insertAdjacentHTML('beforeend', scenarioTemplate(rows.length, name, kind));
        if (rows.length === 1) $('scenarioRows').querySelector('.remove-scenario').disabled = true;

    }
    function getScenarios() {
        const a = Array.from($('scenarioRows').querySelectorAll('.scenario-row')).map(row => ({ name: row.querySelector('.scenario-name').value.trim(), kind: row.querySelector('.scenario-kind').value }));
        const names = a.map(x => x.name.toLowerCase());
        if (a.some(x => !x.name) || new Set(names).size !== names.length) throw Error('Each objective scenario needs a unique name.');
        return a;
    }
    function weights() {
        const profile = $('evaluationProfile').value;
        if (profile !== 'custom') return [...PSAAdvanced.PROFILES[profile]];
        const values = ['weightObjective', 'weightPerformance', 'weightComfort'].map(id => num(id));
        if (values.some(v => v === null || !Number.isInteger(v) || v < 0) || values.reduce((a, b) => a + b, 0) !== 100) throw Error('Custom evaluation weights must be nonnegative integers totaling 100%.');
        return values;

    }
    function settingsFromForm() {
        const name = mode(), initial = positive(num('initial'), 'Starting sensitivity');
        if (initial < 1e-12 || initial > 1e12) throw Error('Starting sensitivity must be between 1e-12 and 1e12.');
        const g = PSAGames.get($('game').value), increment = num('increment') || 0;
        if (!Number.isFinite(increment) || increment < 0 || increment >= initial * 2) throw Error('The optional sensitivity increment is invalid.');
        const everyday = num('everyday'), dpi = num('dpi');
        if (everyday !== null && !(everyday > 0)) throw Error('Everyday sensitivity must be positive.');
        if (dpi !== null && (!Number.isInteger(dpi) || dpi <= 0)) throw Error('DPI must be a positive integer.');
        const isHybrid = name === 'advanced' || (name === 'bayesian' && $('bayesianEvaluation').value === 'hybrid');
        return {
            initial,
            game: g.id,
            decimals: $('decimals').value === 'auto' ? 'auto' : Number($('decimals').value),
            percent: g.id === 'custom' ? $('customPercent').checked : g.percent,
            increment: name === 'classic' ? 0 : increment,
            everyday,
            dpi,
            hybrid: isHybrid,
            objective: isHybrid && $('objective').checked,
            scenarios: isHybrid && $('objective').checked ? getScenarios() : [],
            weights: isHybrid ? weights() : [42, 18, 40],
            budget: $('budget').value,
            precision: $('precision').value,
            bayesianBudget: Number($('bayesianBudget').value),
            bayesianTarget: Number($('bayesianTarget').value)
        };

    }
    function restoreForm(s) {
        $('mode').value = s.mode;
        $('game').value = s.settings.game || 'custom';
        $('initial').value = s.settings.initial;
        $('customPercent').checked = s.settings.percent === true;
        $('decimals').value = String(s.settings.decimals);
        $('increment').value = s.settings.increment || '';
        $('everyday').value = s.settings.everyday || '';
        $('dpi').value = s.settings.dpi || '';
        $('evaluationProfile').value = 'custom';
        const w = s.settings.weights || [42, 18, 40];
        ['weightObjective', 'weightPerformance', 'weightComfort'].forEach((id, i) => $(id).value = w[i]);
        $('budget').value = s.settings.budget || 'quick';
        $('precision').value = s.settings.precision || 'quick';
        $('objective').checked = !!s.settings.objective;
        $('bayesianEvaluation').value = s.bayesianHybrid ? 'hybrid' : 'simple';
        $('bayesianBudget').value = String(s.settings.bayesianBudget || 20);
        $('bayesianTarget').value = String(s.settings.bayesianTarget || .10);
        $('scenarioRows').innerHTML = '';
        for (const item of s.settings.scenarios || []) addScenario(item.name, item.kind);
        if (!$('scenarioRows').children.length) addScenario('Tracking', 'higher');
        updateSetup();

    }
    function createSession() {
        clearError();
        try {
            const settings = settingsFromForm(), name = mode();
            let state;
            if (name === 'classic') state = PSAClassic.create(settings.initial);
            else if (name === 'bayesian') state = PSABayesian.create(settings.initial, { budget: settings.bayesianBudget, target: settings.bayesianTarget, increment: settings.increment, decimals: settings.decimals });
            else {
                const limits = { quick: [10, 4, 1.10], thorough: [16, 6, 1.05], research: [24, 10, 1.025] };
                const c = name === 'advanced' ? limits[settings.budget] : [10, 4, 1.10];
                state = PSAAdaptive.create(settings.initial, {
                    searchLimit: c[0],
                    validationLimit: c[1],
                    convergence: name === 'advanced' ? limits[settings.precision][2] : 1.10,
                    increment: settings.increment
                });

            }
            session = {
                schema: 1,
                appVersion: APP_VERSION,
                mode: name,
                settings,
                state,
                checkpoints: [],
                assessments: [],
                draft: {},
                discomfort: false,
                bayesianHybrid: name === 'bayesian' && settings.hybrid,
                savedResult: false,
                startedAt: new Date().toISOString()
            };
            savedForResume = null;
            save();
            render();
            $('testing')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        } catch (e) {
            report('setupError', e.message);
        }

    }
    function save() {
        if (!session) return;
        $('saveStatus').textContent = PSAStore.save(session) ? 'Saved locally' : 'Manual backup recommended';
    }
    function beforeMove() {
        session.checkpoints.push({ state: clone(session.state), assessmentLength: session.assessments.length });
        if (session.checkpoints.length > 80) session.checkpoints.shift();
        session.draft = {};
    }
    function move(response, evaluation = null, raw = null) {
        if (!session || !engine().pair(session.state)) return;
        const p = engine().pair(session.state);
        if (!p) return;
        if (session.mode === 'bayesian' && p.retest) $('comparisonNotice').textContent = 'Limited retest: these values are close to an earlier comparison. Choose equal or unsure if appropriate.';
        const issue = PSAGames.visiblePair(p.a, p.b, { decimals: session.settings.decimals, increment: session.settings.increment }).issue;
        if (issue) {
            report('testingError', issue + ' Finish at the supported precision limit.');
            return;
        }
        try {
            beforeMove();
            if (session.mode === 'classic') session.state = engine().choose(session.state, response.endsWith('-a') ? 'lower' : 'higher');
            else session.state = engine().choose(session.state, response);
            if (evaluation) session.assessments.push({
                historyIndex: session.state.history.length - 1,
                evaluation,
                raw,
                recordedAt: new Date().toISOString()
            });
            report('testingError', '');
            save();
            render();

        } catch (e) {
            const previous = session.checkpoints.pop();
            if (previous) session.state = previous.state;
            report('testingError', e.message);
        }

    }
    function objectiveFields() {
        if (!session?.settings.objective) return '';
        return `<h3>Objective measurements</h3>` + session.settings.scenarios.map((scenario, j) => `<div class="viz-box"><strong>${escapeHtml(scenario.name)}</strong> <span class="helper">(${escapeHtml(scenario.kind)})</span><div class="score-grid">${['A', 'B'].map(side => `<div class="score-pair"><strong>Test ${side}</strong><div class="fields">${[0, 1, 2].map(i => `<label>Run ${i + 1}<input type="number" min="0" step="any" required id="metric-${j}-${side}-${i}" aria-label="${escapeHtml(scenario.name)} Test ${side} run ${i + 1}"></label>`).join('')}</div></div>`).join('')}</div></div>`).join('');

    }
    function rawEvaluation() {
        const a = {
            performance: num('aPerformance'),
            comfort: num('aComfort'),
            adapted: $('aAdapted').checked,
            discomfort: false
        };
        const b = {
            performance: num('bPerformance'),
            comfort: num('bComfort'),
            adapted: $('bAdapted').checked,
            discomfort: false
        };
        const scenarios = session.settings.objective ? session.settings.scenarios.map((s, j) => ({ ...s, a: [0, 1, 2].map(i => num(`metric-${j}-A-${i}`)), b: [0, 1, 2].map(i => num(`metric-${j}-B-${i}`)) })) : [];
        const equivalent = $('equivalent').checked;
        return {
            a,
            b,
            scenarios,
            objective: session.settings.objective,
            equivalent,
            weights: session.settings.weights
        };

    }
    function draft() {
        if (!session) return;
        const ids = ['aPerformance', 'bPerformance', 'aComfort', 'bComfort', 'aAdapted', 'bAdapted', 'equivalent'];
        const d = {};
        for (const id of ids) {
            const e = $(id);
            if (e) d[id] = e.type === 'checkbox' ? e.checked : e.value;
        }
        for (const input of $('objectiveInputs').querySelectorAll('input')) d[input.id] = input.value;
        session.draft = d;
        save();
    }
    function restoreDraft() {
        const d = session?.draft || {};
        for (const [id, value] of Object.entries(d)) {
            const e = $(id);
            if (!e) continue;
            if (e.type === 'checkbox') e.checked = !!value;
            else e.value = String(value);
        }
    }
    function submitHybrid() {
        if (!session) return;
        try {
            const raw = rawEvaluation(), evaluation = PSAAdvanced.evaluate(raw);
            if (evaluation.action === 'stop-test') return stopDiscomfort();
            move(evaluation.response, evaluation, raw);
            if (evaluation.flags.length) {
                report('testingError', `Reliability notes: ${evaluation.flags.join(', ')}. ${evaluation.response === 'unsure' ? 'The attempt was recorded as uncertain.' : ''}`);
            }

        } catch (e) {
            report('testingError', e.message);
        }

    }
    function undo() {
        if (!session || !session.checkpoints.length) return;
        const old = session.checkpoints.pop();
        session.state = old.state;
        session.assessments.length = old.assessmentLength;
        session.draft = {};
        session.discomfort = false;
        session.savedResult = false;
        save();
        render();
    }
    function stopDiscomfort() {
        if (!session) return;
        session.discomfort = true;
        session.state = engine().finish(session.state, 'player-ended');
        if (session.state.phase === 'preliminary') session.state = engine().finish(session.state, 'player-ended');
        save();
        render();
        report('testingError', 'Testing stopped because discomfort was reported. No recommendation will be provided.');
    }
    function finishEarly() {
        if (!session) return;
        session.checkpoints.push({ state: clone(session.state), assessmentLength: session.assessments.length });
        const reason = engine().pair(session.state) ? 'player-ended' : 'player-ended';
        session.state = engine().finish(session.state, reason);
        save();
        render();
    }
    function transition(yes) {
        if (!session) return;
        try {
            const s = session.state;
            if (session.mode === 'bayesian') {
                if (PSABayesian.expansionOffer(s)) {
                    session.state = PSABayesian.expand(s, yes);
                }
                else session.state = yes ? PSABayesian.startValidation(s) : PSABayesian.finish(s);

            } else if (s.phase === 'expansion-offer') session.state = PSAAdaptive.respondExpansion(s, yes);
            else if (s.phase === 'preliminary') session.state = yes ? PSAAdaptive.startValidation(s) : PSAAdaptive.finish(s);
            save();
            render();

        } catch (e) {
            report('testingError', e.message);
        }

    }
    function resultObject() {
        if (!session) return null;
        return engine().result(session.state);
    }
    function stat(label, value) {
        return `<div class="stat"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
    }
    const searchReasons = {
        'diminishing-returns': 'Similar feel; diminishing returns',
        'repeated-uncertainty': 'Repeated uncertainty; limited evidence',
        'no-distinct-pairs': 'No meaningfully different test pairs remain',
        'comparison-limit': 'Comparison budget reached',
        'model-converged': 'Model interval target reached',
        'precision-limit': 'Available numerical precision reached',
        'player-ended': 'Finished by player'
    };
    function renderResult() {
        const result = resultObject(), show = !!result && !session.discomfort && ['preliminary', 'done'].includes(session.state.phase);
        $('resultPanel').hidden = !show;
        if (!show) return;
        $('resultValue').textContent = display(result.recommendation);
        PSAA11y.resetCopy();
        const kind = result.evidence === 'confirmed-challenger' ? 'Confirmed challenger' : result.evidence === 'model-based-estimate' ? 'Bayesian model estimate' : result.evidence === 'iterative-estimate' ? 'Seven-round estimate' : 'Interval midpoint estimate';
        $('resultEvidence').textContent = kind;
        const provisional = session.state.phase === 'preliminary';
        $('resultExplanation').textContent = (provisional ? 'Preliminary estimate. You can validate before finishing. ' : '') + (session.mode === 'bayesian' ? 'Bayesian uncertainty is conditional on a single-peaked preference model, not scientifically calibrated.' : session.mode === 'classic' ? 'Classic averages the preferred candidate toward the base for seven rounds.' : 'The search interval is not a statistical confidence interval.') + ' Test your recommendation again in normal gameplay.';
        if (session.mode === 'bayesian' && ['diminishing-returns', 'repeated-uncertainty', 'no-distinct-pairs', 'precision-limit'].includes(result.searchReason)) {
            $('resultExplanation').textContent += ' Search stopped without meeting the model precision target. Treat this as tentative; no extra confidence is implied.';
        }
        const rows = [stat('Search comparisons', result.searchAttempts ?? 0), stat('Validation comparisons', result.validationAttempts ?? 0), stat('Search outcome', searchReasons[result.searchReason] || result.searchReason || '—')];
        if (result.searchInterval) rows.push(stat(session.mode === 'bayesian' ? 'Central 80% model interval' : 'Remaining log search interval', result.searchInterval.map(x => display(x)).join(' – ')));
        if (session.settings.everyday) rows.push(stat('Change from everyday sensitivity', ((result.recommendation / session.settings.everyday - 1) * 100).toFixed(2) + '%'));
        if (session.settings.dpi) rows.push(stat('In-game eDPI', PSAGames.numeric(result.recommendation * session.settings.dpi, 2)));
        $('resultDetails').innerHTML = rows.join('');
        $('copyResult').disabled = !(result.recommendation > 0 && Number(rawDisplay(result.recommendation)) > 0);
        $('saveResult').disabled = session.savedResult || session.state.phase !== 'done';
        const showEveryday = session.state.phase === 'done' && session.settings.everyday > 0 && Math.abs(session.settings.everyday - result.recommendation) > 1e-12;
        $('everydayValidation').hidden = !showEveryday;
        if (showEveryday) {
            $('everydayStatus').textContent = session.everydayValidation ? 'Recorded: ' + session.everydayValidation.response + '. The result is unchanged.' : 'Compare ' + display(session.settings.everyday) + ' (everyday) against ' + display(result.recommendation) + ' (recommendation).';
        }

    }
    function renderTransitions() {
        const s = session?.state;
        if (!s) {
            $('transitionPanel').hidden = true;
            return;
        }
        const isAdaptive = ['adaptive', 'advanced'].includes(session.mode);
        const offer = session.mode === 'bayesian' && s.phase === 'preliminary' ? PSABayesian.expansionOffer(s) : null;
        const transition = s.phase === 'preliminary' || (isAdaptive && s.phase === 'expansion-offer');
        $('transitionPanel').hidden = !transition;
        if (!transition) return;
        if (s.phase === 'expansion-offer') {
            const o = PSAAdaptive.expansionOffer(s);
            $('transitionTitle').textContent = 'Optional boundary expansion';
            $('transitionText').textContent = `A confirmed preference approached a boundary. Test ${display(o.candidate)} beyond the initial range?`;
            $('transitionYes').textContent = 'Test expanded candidate';
            $('transitionNo').textContent = 'Keep within range';

        } else if (offer) {
            $('transitionTitle').textContent = 'Possible Bayesian boundary bias';
            $('transitionText').textContent = `The posterior retains meaningful mass near a search boundary. Expand the model toward ${display(offer.candidate)}? This does not guarantee better accuracy.`;
            $('transitionYes').textContent = 'Explore larger range';
            $('transitionNo').textContent = 'Skip expansion';
        }
        else {
            $('transitionTitle').textContent = 'Optional final validation';
            $('transitionText').textContent = 'Compare your current estimate with nearby challengers before finishing? Validation uses additional testing; it cannot establish universal optimality.';
            $('transitionYes').textContent = 'Validate estimate';
            $('transitionNo').textContent = 'Keep estimate';
        }

    }
    function renderTesting() {
        const s = session?.state, p = s ? engine().pair(s) : null;
        $('testing').hidden = !p;
        $('transitionPanel').hidden = true;
        if (!p) return;
        if (session.mode === 'bayesian' && s.decimals === undefined) s.decimals = session.settings.decimals;
        $('candidateA').textContent = display(p.a);
        $('candidateB').textContent = display(p.b);
        $('numberHintA').textContent = rawDisplay(p.a) === rawDisplay(p.b) ? 'Same displayed sensitivity' : p.a < p.b ? 'Lower sensitivity · slower turn' : 'Higher sensitivity · faster turn';
        $('numberHintB').textContent = rawDisplay(p.a) === rawDisplay(p.b) ? 'Same displayed sensitivity' : p.b < p.a ? 'Lower sensitivity · slower turn' : 'Higher sensitivity · faster turn';
        PSAA11y.resetCopy();
        $('progress').textContent = session.mode === 'classic' ? `Round ${s.round + 1}/7` : session.mode === 'bayesian' ? `${s.phase === 'validation' ? 'Validation' : 'Search'} ${s.searchAttempts}/${s.budget}` : `${s.phase === 'validation' ? 'Validation' : 'Search'} ${s.searchAttempts}/${s.config.searchLimit} · ${s.validationAttempts}/${s.config.validationLimit} validation`;
        $('comparisonNotice').textContent = p.confirmation ? 'Confirmation: the same values are shown in reversed A/B order.' : p.kind === 'validation' ? 'Final validation compares the current estimate with a challenger.' : session.mode === 'bayesian' ? 'BPSA uses the current model and recent comparison history. If both feel similar, choose equal; do not force a preference.' : '';
        const issue = PSAGames.visiblePair(p.a, p.b, { decimals: session.settings.decimals, increment: session.settings.increment }).issue;
        if (issue) $('comparisonNotice').textContent = issue + ' Finish early or change the game precision in a new session.';
        const hybrid = session.settings.hybrid;
        $('simpleFeedback').hidden = hybrid;
        $('hybridFeedback').hidden = !hybrid;
        for (const button of $('simpleFeedback').querySelectorAll('[data-answer]')) {
            const response = button.dataset.answer;
            button.hidden = session.mode === 'classic' && !['strong-a', 'strong-b'].includes(response);
            button.disabled = !!issue;
            if (session.mode === 'classic') {
                button.textContent = response === 'strong-a' ? 'Prefer lower' : 'Prefer higher';
            }

        }
        if (hybrid) {
            $('objectiveInputs').innerHTML = objectiveFields();
            for (const id of ['aPerformance', 'bPerformance', 'aComfort', 'bComfort']) $(id).value = '';
            for (const id of ['aAdapted', 'bAdapted', 'equivalent']) $(id).checked = false;
            restoreDraft();
            const submit = $('hybridFeedback').querySelector('[type="submit"]');
            submit.disabled = !!issue;
        }
        $('undo').disabled = !session.checkpoints.length;

    }
    function render() {
        updateSetup();
        const active = !!session;
        $('restore').hidden = active || !savedForResume;
        $('discard').hidden = active || !savedForResume;
        $('start').textContent = 'Start testing';
        $('start').disabled = active;
        if (active) {
            renderTesting();
            renderTransitions();
            renderResult();
            $('methodVisualizer').hidden = false;
            const historyOpen = $('visualizerBody').querySelector('.comparison-history')?.open;
            $('visualizerBody').innerHTML = PSAVisual.render(session);
            if (historyOpen) {
                const history = $('visualizerBody').querySelector('.comparison-history');
                if (history) history.open = true;
            }
            if (!engine().pair(session.state)) $('testing').hidden = true;

        } else {
            $('testing').hidden = true;
            $('transitionPanel').hidden = true;
            $('resultPanel').hidden = true;
            $('visualizerBody').innerHTML = '<p class="muted">Start a session to see its mathematical steps.</p>';
            $('methodVisualizer').hidden = false;
        }
        renderSavedResults();

    }
    function download(filename, content, mime = 'application/json') {
        const blob = new Blob([content], { type: mime + ';charset=utf-8' }), url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

    }
    function researchData() {
        if (!session) throw Error('No session exists.');
        return {
            format: 'psa-research-report',
            version: APP_VERSION,
            createdAt: new Date().toISOString(),
            method: session.mode,
            settings: session.settings,
            searchState: clone(session.state),
            assessments: clone(session.assessments),
            discomfort: session.discomfort,
            everydayValidation: session.everydayValidation || null,
            result: session.discomfort ? null : resultObject(),
            dataSharedVoluntarily: true
        };
    }
    function toCsv(records) {
        const safe = v => {
            let x = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
            if (/^[=+@\t\r]/.test(x) || /^-(?!\d)/.test(x)) x = "'" + x;
            return `"${x.replaceAll('"', '""')}"`;
        };
        if (!records.length) return '';
        const headers = [...new Set(records.flatMap(x => Object.keys(x)))];
        return [headers.map(safe).join(','), ...records.map(row => headers.map(k => safe(row[k])).join(','))].join('\r\n') + '\r\n';

    }
    function researchRows() {
        if (!session) return [];
        return (session.state.history || []).map((r, i) => ({
            method: session.mode,
            index: i + 1,
            phase: r.phase || r.round || 'search',
            A: r.a ?? '',
            B: r.b ?? '',
            response: r.response || '',
            outcome: r.outcome || '',
            everydayValidation: session.everydayValidation?.response || '',
            lowerBefore: r.lowerBefore ?? '',
            upperBefore: r.upperBefore ?? '',
            lowerAfter: r.lowerAfter ?? '',
            upperAfter: r.upperAfter ?? '',
            medianBefore: r.medianBefore ?? '',
            medianAfter: r.medianAfter ?? '',
            score: session.assessments.find(x => x.historyIndex === i)?.evaluation?.score ?? ''
        }));
    }
    function saveCompleted() {
        if (!session || session.state.phase !== 'done' || session.discomfort || session.savedResult) return;
        const result = resultObject();
        if (!result) return;
        const record = {
            method: session.mode,
            game: session.settings.game,
            initial: session.settings.initial,
            recommendation: result.recommendation,
            searchAttempts: result.searchAttempts,
            validationAttempts: result.validationAttempts,
            evidence: result.evidence,
            searchReason: result.searchReason,
            appVersion: APP_VERSION
        };
        if (PSAStore.saveResult(record)) {
            session.savedResult = true;
            save();
            render();
            $('sessionMessage').textContent = 'Completed result saved locally.';
        } else $('sessionMessage').textContent = 'Local storage unavailable. Export a report to keep the result.';

    }
    function allResearchResults() {
        return [...PSAStore.listResults().map(x => ({ ...x, source: 'Local' })), ...importedResearch];
    }
    function renderSavedResults() {
        const list = allResearchResults();
        $('savedResults').innerHTML = !list.length ? '<p class="muted">No locally saved completed results yet.</p>' : `<table><thead><tr><th>Date</th><th>Mode</th><th>Game</th><th>Start</th><th>Recommended</th><th>Difference</th><th>Source</th></tr></thead><tbody>${list.map(r => `<tr><td>${escapeHtml((r.savedAt || '').slice(0, 10))}</td><td>${escapeHtml(METHODS[r.method] || r.method)}</td><td>${escapeHtml(r.game)}</td><td>${escapeHtml(PSAVisual.fmt(r.initial))}</td><td>${escapeHtml(PSAVisual.fmt(r.recommendation))}</td><td>${Number.isFinite(r.recommendation / r.initial) ? ((r.recommendation / r.initial - 1) * 100).toFixed(2) + '%' : '—'}</td><td>${escapeHtml(r.source || 'Local')}</td></tr>`).join('')}</tbody></table>`;
        $('researchSummary').innerHTML = list.length ? stat('Completed results', list.length) + stat('Methods used', new Set(list.map(x => x.method)).size) + stat('Median search attempts', PSAAdvanced.median(list.map(x => Number(x.searchAttempts) || 0))) + repeatabilityStat(list) : '';
        renderComparisonChart(list);

    }
    function repeatabilityStat(list) {
        const key = list[0]?.method + '|' + list[0]?.game;
        const matches = list.filter(r => r.method + '|' + r.game === key && Number.isFinite(r.recommendation) && r.recommendation > 0);
        if (matches.length < 2) return '';
        const values = matches.map(x => x.recommendation);
        const span = (Math.max(...values) / Math.min(...values) - 1) * 100;
        return stat('Same-method repeatability range (' + matches.length + ' results)', span.toFixed(2) + '%');
    }
    function renderComparisonChart(list) {
        const container = $('comparisonChart'), game = list[0]?.game;
        const group = list.filter(r => r.game === game && Number.isFinite(r.recommendation) && r.recommendation > 0).slice(0, 8);
        container.hidden = group.length < 2;
        if (container.hidden) return;
        const max = Math.max(...group.map(r => r.recommendation));
        const min = Math.min(...group.map(r => r.recommendation));
        const width = 670;
        const bars = group.map((r, i) => {
            const len = Math.max(3, (r.recommendation / max) * width);
            const label = (METHODS[r.method] || r.method) + ' • ' + (r.savedAt || '').slice(0, 10);
            return `<text x="10" y="${25 + i * 40}">${escapeHtml(label)}</text><rect x="10" y="${31 + i * 40}" rx="4" height="10" width="${len}" fill="var(--accent)"/><text x="${Math.min(675, len + 14)}" y="${40 + i * 40}">${escapeHtml(PSAVisual.fmt(r.recommendation))}</text>`;
        }).join('');
        container.innerHTML = `<h3>Saved method comparison: ${escapeHtml(PSAGames.get(game).name)}</h3><p class="helper">Only results from the same game are plotted. Differences may reflect player conditions, not merely methodology.</p><svg class="viz-svg" viewBox="0 0 720 ${group.length * 40 + 15}" role="img" aria-label="Comparison of saved sensitivity recommendations">${bars}</svg>`;
    }
    function parseResearchReport(text) {
        if (text.length > PSAStore.MAX_BYTES) throw Error('Research report exceeds 1 MB.');
        const doc = JSON.parse(text);
        let records = [];
        if (doc?.format === 'psa-research-report' && doc.result && doc.settings) {
            records = [{
                method: doc.method,
                game: doc.settings.game,
                initial: doc.settings.initial,
                recommendation: doc.result.recommendation,
                searchAttempts: doc.result.searchAttempts,
                validationAttempts: doc.result.validationAttempts,
                evidence: doc.result.evidence,
                searchReason: doc.result.searchReason,
                appVersion: doc.version,
                savedAt: doc.createdAt
            }];
        }
        else if (doc?.format === 'psa-completed-results' && Array.isArray(doc.records)) {
            records = doc.records.slice(0, 50);
        }
        else throw Error('Unsupported research-report format. Import v1.5 research JSON or completed-results JSON.');
        const clean = records.filter(r => ['classic', 'adaptive', 'advanced', 'bayesian'].includes(r.method) && typeof r.game === 'string' && r.game.length < 100 && Number.isFinite(r.initial) && r.initial > 0 && Number.isFinite(r.recommendation) && r.recommendation > 0).map(r => ({
            method: r.method,
            game: r.game,
            initial: r.initial,
            recommendation: r.recommendation,
            searchAttempts: Number(r.searchAttempts) || 0,
            validationAttempts: Number(r.validationAttempts) || 0,
            evidence: String(r.evidence || ''),
            searchReason: String(r.searchReason || ''),
            appVersion: String(r.appVersion || ''),
            savedAt: String(r.savedAt || ''),
            source: 'Imported'
        }));
        if (!clean.length) throw Error('No completed, valid results in this report.');
        return clean;

    }
    async function importResearch(files) {
        let imported = 0, failed = 0;
        for (const file of Array.from(files).slice(0, 25)) {
            try {
                const result = parseResearchReport(await file.text());
                importedResearch.push(...result);
                imported += result.length;
            } catch {
                failed++;
            }
        }
        while (importedResearch.length > 150) importedResearch.shift();
        $('importResearchStatus').textContent = `Imported ${imported} completed result(s). Skipped ${failed} incompatible file(s). Imported data is only retained in this tab.`;
        renderSavedResults();

    }
    function calculateUtilities() {
        const x = num('utilSensitivity'), dpi = num('utilDpi'), targetDpi = num('utilTargetDpi'), cm180 = num('utilCm180'), yaw = num('utilSourceYaw'), targetYaw = num('utilTargetYaw');
        let cells = [];
        try {
            positive(x, 'Sensitivity');
            positive(dpi, 'DPI');
            positive(targetDpi, 'Target DPI');
            cells.push(stat('eDPI (within the same game)', PSAGames.numeric(PSAGames.edpi(x, dpi), 3)));
            cells.push(stat('Same-game DPI adjustment', PSAGames.numeric(x * dpi / targetDpi, 7)));
            if (cm180 !== null) {
                positive(cm180, 'Measured cm/180');
                cells.push(stat('Measured cm/360', PSAGames.numeric(PSAGames.cm360(cm180), 3) + ' cm'));
            }
            const derived = cm180 > 0 ? 360 / (dpi * (cm180 * 2 / 2.54) * x) : null;
            if (derived) cells.push(stat('Yaw inferred from your measurement', PSAGames.numeric(derived, 9) + '° per count per sensitivity unit'));
            if (targetYaw !== null) {
                positive(targetYaw, 'Target yaw');
                const sourceYaw = yaw > 0 ? yaw : derived;
                positive(sourceYaw, 'Source yaw or measured calibration');
                cells.push(stat('Target-game sensitivity', PSAGames.numeric(PSAGames.convert(x, dpi, targetDpi, sourceYaw, targetYaw), 7)));
                cells.push(stat('Target game selected', PSAGames.get($('targetGame').value).name));
            }
            $('utilityResults').innerHTML = cells.join('');
            const derivedSource = yaw > 0 ? yaw : derived;
            const angle = derivedSource ? x * dpi * derivedSource : null;
            const output = targetYaw > 0 && angle ? angle / (targetDpi * targetYaw) : null;
            $('utilityVisual').innerHTML = `<div class="viz-box"><h3>Conversion process visualizer</h3><div class="processflow"><div class="process-step"><span>Source input</span><strong>${escapeHtml(PSAVisual.fmt(x))} × ${escapeHtml(PSAVisual.fmt(dpi))} DPI</strong></div><span aria-hidden="true">→</span><div class="process-step"><span>Degrees per inch</span><strong>${angle ? escapeHtml(PSAVisual.fmt(angle)) + '°' : 'Needs calibrated yaw'}</strong></div><span aria-hidden="true">→</span><div class="process-step"><span>Target equivalent</span><strong>${output ? escapeHtml(PSAVisual.fmt(output)) : 'Supply target yaw'}</strong></div></div><p class="helper">The physical angular conversion uses your provided coefficients or measured cm/180. It is not inferred from display precision or game name.</p></div>`;

        } catch (e) {
            $('utilityResults').innerHTML = `<p class="error">${escapeHtml(e.message)}</p>`;
            $('utilityVisual').innerHTML = '';
        }

    }
    function importBackup(file) {
        if (!file) return;
        if (file.size > PSAStore.MAX_BYTES) {
            $('sessionMessage').textContent = 'Backup is too large.';
            return;
        }
        file.text().then(text => {
            const s = PSAStore.parse(text);
            session = s;
            savedForResume = null;
            restoreForm(s);
            save();
            render();
            $('sessionMessage').textContent = 'Portable backup imported successfully.';
        }).catch(e => {
            $('sessionMessage').textContent = 'Import failed: ' + e.message;
        });

    }
    function setEvents() {
        $('mode').addEventListener('change', updateSetup);
        $('game').addEventListener('change', setupGame);
        $('gameSearch').addEventListener('input', () => {
            const q = $('gameSearch').value.trim().toLowerCase(), current = $('game').value;
            const matches = PSAGames.presets.filter(g => g.name.toLowerCase().includes(q) || g.id.includes(q));
            $('game').innerHTML = (matches.length ? matches : PSAGames.presets).map(g => `<option value="${g.id}">${escapeHtml(g.name)}</option>`).join('');
            if (matches.some(g => g.id === current)) $('game').value = current;
            else setupGame();
        });
        $('objective').addEventListener('change', updateSetup);
        $('evaluationProfile').addEventListener('change', updateSetup);
        $('bayesianEvaluation').addEventListener('change', updateSetup);
        $('addScenario').addEventListener('click', () => addScenario());
        $('scenarioRows').addEventListener('click', e => {
            if (!e.target.matches('.remove-scenario')) return;
            const rows = $('scenarioRows');
            if (rows.children.length <= 1) return;
            e.target.closest('.scenario-row').remove();
            if (rows.children.length === 1) rows.querySelector('.remove-scenario').disabled = true;
        });
        $('start').addEventListener('click', createSession);
        $('restore').addEventListener('click', () => {
            if (!savedForResume) return;
            session = savedForResume;
            savedForResume = null;
            restoreForm(session);
            render();
        });
        $('discard').addEventListener('click', () => {
            PSAStore.clear();
            savedForResume = null;
            render();
        });
        $('simpleFeedback').addEventListener('click', e => {
            const b = e.target.closest('[data-answer]');
            if (b && !b.disabled) move(b.dataset.answer);
        });
        $('hybridFeedback').addEventListener('submit', e => {
            e.preventDefault();
            submitHybrid();
        });
        $('hybridFeedback').addEventListener('input', draft);
        $('hybridFeedback').addEventListener('change', draft);
        $('hybridUnsure').addEventListener('click', () => move('unsure', null, null));
        $('undo').addEventListener('click', undo);
        $('finish').addEventListener('click', finishEarly);
        $('discomfort').addEventListener('click', stopDiscomfort);
        $('transitionYes').addEventListener('click', () => transition(true));
        $('transitionNo').addEventListener('click', () => transition(false));
        $('testing').addEventListener('click', e => {
            const b = e.target.closest('.copy-candidate');
            if (b && session) {
                const p = engine().pair(session.state);
                if (p) PSAA11y.copy(b, rawDisplay(p[b.dataset.side]));
            }
        });
        $('copyResult').addEventListener('click', () => {
            const r = resultObject();
            if (r) PSAA11y.copy($('copyResult'), rawDisplay(r.recommendation));
        });
        $('saveResult').addEventListener('click', saveCompleted);
        $('everydayValidation').addEventListener('click', e => {
            const b = e.target.closest('[data-everyday]');
            if (!b || !session) return;
            session.everydayValidation = { response: b.dataset.everyday, recordedAt: new Date().toISOString() };
            save();
            renderResult();
        });
        $('exportResearch').addEventListener('click', () => {
            try {
                download('psa-v1.5-research.json', JSON.stringify(researchData(), null, 2));
            } catch (e) {
                $('sessionMessage').textContent = e.message;
            }
        });
        $('exportCsv').addEventListener('click', () => {
            if (session) download('psa-v1.5-comparisons.csv', toCsv(researchRows()), 'text/csv');
        });
        $('exportVisualization').addEventListener('click', () => {
            if (session) download('psa-v1.5-transparency.json', JSON.stringify({
                format: 'psa-visual-history',
                version: APP_VERSION,
                method: session.mode,
                settings: session.settings,
                history: session.state.history,
                assessments: session.assessments,
                bayesianDistribution: session.mode === 'bayesian' ? session.state.weights : null
            }, null, 2));
        });
        $('downloadBackup').addEventListener('click', () => {
            if (!session) {
                $('sessionMessage').textContent = 'Start or resume a session first.';
                return;
            }
            download('psa-v1.5-session-backup.json', JSON.stringify(PSAStore.envelope(session), null, 2));
        });
        $('importBackup').addEventListener('change', e => {
            importBackup(e.target.files[0]);
            e.target.value = '';
        });
        $('newSession').addEventListener('click', () => {
            if (session && !confirm('Discard the current active session? Download a backup first if you want to keep it.')) return;
            session = null;
            PSAStore.clear();
            savedForResume = null;
            updateSetup();
            render();
            $('sessionMessage').textContent = 'Ready for a new session.';
        });
        $('calculateUtilities').addEventListener('click', calculateUtilities);
        $('exportAll').addEventListener('click', () => download('psa-completed-results.json', JSON.stringify({ format: 'psa-completed-results', version: APP_VERSION, records: allResearchResults() }, null, 2)));
        $('exportAllCsv').addEventListener('click', () => download('psa-completed-results.csv', toCsv(allResearchResults()), 'text/csv'));
        $('importResearch').addEventListener('change', e => {
            importResearch(e.target.files);
            e.target.value = '';
        });
        for (const label of document.querySelectorAll('.file-label')) label.addEventListener('keydown', e => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                label.querySelector('input[type=file]')?.click();
            }
        });
        $('clearImportedResearch').addEventListener('click', () => {
            importedResearch.length = 0;
            $('importResearchStatus').textContent = 'Imported results cleared.';
            renderSavedResults();
        });
        $('clearResults').addEventListener('click', () => {
            if (PSAStore.listResults().length && !confirm('Permanently clear locally saved completed results?')) return;
            PSAStore.clearResults();
            renderSavedResults();
        });

    }
    initGames();
    addScenario('Tracking', 'higher');
    setEvents();
    savedForResume = PSAStore.load();
    updateSetup();
    render();
})();
