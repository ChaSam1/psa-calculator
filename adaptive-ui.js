'use strict';

// The standard interface wraps the independent adaptive engine.
// The classic calculator continues to use app.js and engine.js.
const AdaptiveUI = (() => {
    const A = PSAAdaptive;
    const el = id => document.getElementById(id);
    const buttons = [...document.querySelectorAll('[data-preference]')];
    const formatInputs = ['game', 'decimals', 'unit'];
    let session = null;
    let snapshots = [];
    let records = [];
    let measuredDistance = null;
    let advanced = null;
    let stoppedForDiscomfort = false;

    const responses = {
        'strong-a': 'Strong A',
        'slight-a': 'Slight A',
        'strong-b': 'Strong B',
        'slight-b': 'Slight B',
        equal: 'Equal',
        unsure: 'Unsure'
    };

    const outcomes = {
        'confirmation-required': 'Confirmation requested',
        confirmed: 'Preference confirmed',
        'conflicting-confirmation': 'Conflicting feedback',
        'unconfirmed-budget': 'Not confirmed within budget',
        equal: 'Equal preference',
        unsure: 'Uncertain',
        'strong-a': 'Preference accepted',
        'strong-b': 'Preference accepted'
    };

    const reasons = {
        converged: 'Search interval reached the experimental convergence threshold.',
        'comparison-limit': 'Comparison budget reached.',
        indistinguishable: 'Repeated equal preferences; no clear difference was established.',
        'uncertain-or-conflicting': 'Repeated uncertain or conflicting feedback.',
        'player-ended': 'Testing ended by your choice.',
        'precision-limit': 'Displayed sensitivity precision prevented further meaningful comparison.',
        'challengers-complete': 'Nearby challenger tests completed.',
        'expansion-tested': 'Expanded candidate testing completed.'
    };

    function cm(value) {
        if (!measuredDistance) return '';
        // Use the sensitivity the player can actually enter, not hidden digits.
        const shown = Number(PSAFormat.numeric(value, display));
        if (shown <= 0) return '';
        return `${PSA.physical(shown, session.initial, measuredDistance).toFixed(2)} cm/360`;
    }

    function precisionIssue(pair) {
        return PSAFormat.precisionIssue([pair.a, pair.b], display);
    }

    function renderHistory() {
        el('adaptiveHistoryPanel').hidden = records.length === 0;
        const rows = records.map((record, index) => {
            const tr = document.createElement('tr');
            for (const value of [index + 1, record.phase, record.a, record.b, record.response, record.outcome]) {
                const td = document.createElement('td');
                td.textContent = value;
                tr.append(td);
            }
            return tr;
        });
        el('adaptiveHistory').replaceChildren(...rows);
    }

    function render() {
        if (!session) return;
        const phase = session.phase;
        const pair = A.pair(session);
        const result = A.result(session);
        const searching = phase === 'search';
        const comparing = searching || phase === 'validation';
        const resultVisible = phase === 'preliminary' || phase === 'done';
        const used = searching ? session.searchAttempts : session.validationAttempts;
        const config = A.configuration(session);
        const limit = searching ? config.searchLimit : config.validationLimit;
        el('adaptivePanel').hidden = false;
        el('setup').hidden = true;
        el('adaptiveComparison').hidden = !comparing;
        el('adaptiveExpansion').hidden = phase !== 'expansion-offer';
        el('adaptiveResult').hidden = !resultVisible;
        el('adaptiveTitle').textContent = searching ? 'Adaptive PSA' : phase === 'done' ? 'Adaptive PSA result' : phase === 'preliminary' ? 'Preliminary result' : 'Optional validation';
        if (advanced) {
            el('adaptiveTitle').textContent = searching ? 'Advanced Adaptive PSA'
                : phase === 'done' ? 'Advanced Adaptive PSA result'
                : phase === 'preliminary' ? 'Preliminary Advanced result' : 'Advanced validation';
        }
        el('standardPreferences').hidden = Boolean(advanced);
        el('advancedEvaluation').hidden = !advanced;
        el('advancedExport').hidden = !advanced;
        el('advancedCSV').hidden = !advanced;
        el('adaptiveCount').textContent = comparing
            ? `${searching ? 'Search' : 'Validation'} comparison ${used + 1} of up to ${limit}`
            : `${session.searchAttempts} search attempts · ${session.validationAttempts} validation attempts`;
        el('adaptiveProgress').hidden = !comparing;
        el('adaptiveProgress').setAttribute('aria-valuemax', limit);
        el('adaptiveProgress').setAttribute('aria-valuenow', used);
        el('adaptiveBar').style.width = `${100 * used / limit}%`;
        el('adaptiveUndo').disabled = snapshots.length === 0;
        for (const id of formatInputs) el(id).disabled = Boolean(advanced || session.settings?.step || pair?.confirmation);
        el('adaptiveFormatLock').hidden = !advanced && !session.settings?.step && !pair?.confirmation;
        el('adaptiveFormatLock').textContent = advanced || session.settings?.step ? 'Formatting is fixed for this session.' : 'Formatting is locked during confirmation so you test the same displayed values.';

        if (comparing && pair) {
            el('adaptiveInstructions').textContent = pair.confirmation
                ? 'Confirmation: test the same two sensitivities again, in the reversed order (A, then B).'
                : 'Test A, then B, using the same tasks and equal time. Give yourself time to adjust before judging performance, control and comfort.';
            el('adaptiveA').textContent = fmt(pair.a);
            el('adaptiveB').textContent = fmt(pair.b);
            el('adaptiveACm').textContent = cm(pair.a);
            el('adaptiveBCm').textContent = cm(pair.b);
            const issue = precisionIssue(pair);
            el('adaptivePrecision').hidden = !issue;
            el('adaptivePrecision').textContent = issue;
            for (const button of buttons) button.disabled = Boolean(issue);
            el('adaptiveStop').textContent = issue ? 'Finish at precision limit' : 'Finish early';
            if (advanced) AdvancedUI.renderPair(advanced, pair, issue);
        }

        if (phase === 'expansion-offer') {
            const offer = A.expansionOffer(session);
            el('adaptiveExpansionText').textContent = `You confirmed a preference near the original boundary (${fmt(offer.boundary)}). You can test ${fmt(offer.candidate)} instead, or keep the original boundaries. Expansion is optional.`;
        }

        if (resultVisible) {
            const shown = Number(PSAFormat.numeric(result.recommendation, display));
            const usable = shown > 0;
            el('adaptiveResultTitle').textContent = phase === 'preliminary' ? 'Preliminary recommended sensitivity' : 'Recommended sensitivity';
            el('adaptiveResultValue').textContent = usable ? fmt(result.recommendation) : 'No positive displayed value';
            el('adaptiveResultCm').textContent = cm(result.recommendation);
            // Search and validation can end for the same reason. Show each reason only once.
            const resultReasons = [reasons[result.searchReason], reasons[result.validationReason]].filter(Boolean);
            el('adaptiveReason').textContent = [...new Set(resultReasons)].join(' ');
            el('adaptiveEvidence').textContent = result.evidence === 'confirmed-challenger'
                ? 'A challenger won two comparisons. This is comparison evidence, not proof of long-term superiority.'
                : 'This is a midpoint-based estimate, not necessarily a sensitivity you have directly tested. Validate it in-game before settling on it.';
            const warning = !usable ? 'The estimate rounds to zero. Choose a higher supported precision before copying.'
                : result.searchReason === 'converged' ? '' : 'The search ended before the interval converged. Treat the recommendation as provisional.';
            el('adaptiveResultWarning').hidden = !warning;
            el('adaptiveResultWarning').textContent = warning;
            el('adaptiveCopy').disabled = !usable;
            el('adaptiveValidate').hidden = phase !== 'preliminary';
            el('adaptiveKeep').hidden = phase !== 'preliminary';
            if (stoppedForDiscomfort) {
                el('adaptiveResultTitle').textContent = 'Testing stopped';
                el('adaptiveResultValue').textContent = 'No recommendation';
                el('adaptiveResultCm').textContent = '';
                el('adaptiveReason').textContent = 'Testing stopped because of physical discomfort.';
                el('adaptiveEvidence').textContent = 'Do not continue testing a setting that causes discomfort.';
                el('adaptiveResultWarning').hidden = true;
                el('adaptiveCopy').disabled = true;
                el('adaptiveValidate').hidden = true;
                el('adaptiveKeep').hidden = true;
            }
        }
        if (resultVisible) {
            const confirmations = session.history.filter(row => row.confirmation).length;
            const lines = stoppedForDiscomfort ? [] : [
                `Search interval: ${fmt(result.searchInterval[0])} to ${fmt(result.searchInterval[1])} (not a confidence interval).`,
                `Target interval ratio: ${config.convergence.toFixed(3)}.`,
                `Search attempts: ${result.searchAttempts}; validation attempts: ${result.validationAttempts}; confirmations: ${confirmations}.`,
                `Validation: ${phase === 'preliminary' ? 'not started' : result.validationAttempts ? (result.validationReason === 'challengers-complete' || result.validationReason === 'expansion-tested' ? 'completed' : 'ended early or at limit') : 'not performed'}.`,
                ...(advanced?.everyday ? [`Change from everyday sensitivity: ${((Number(PSAFormat.numeric(result.recommendation, display)) / advanced.everyday - 1) * 100).toFixed(2)}%.`, `Optional validation: compare ${fmt(result.recommendation)} against your everyday ${fmt(advanced.everyday)} using the same tasks, then reverse testing order. Record the outcome separately; this check does not change the algorithm.`] : [])
            ];
            el('adaptiveSummary').replaceChildren(...lines.map(text => {
                const p = document.createElement('p');
                p.textContent = text;
                return p;
            }));
        }
        renderHistory();
        saveSession();
    }

    function transition(next, status = '', record = null, discomfort = false) {
        snapshots.push({ session, records: records.slice(), format: formatInputs.map(id => el(id).value), stoppedForDiscomfort });
        session = next;
        stoppedForDiscomfort = discomfort;
        AdvancedUI.clearPair();
        if (record) records.push(record);
        el('adaptiveStatus').textContent = status;
        render();
    }

    function choose(response, assessment = null, status = '') {
        const pair = A.pair(session);
        if (!pair || precisionIssue(pair)) return;
        const next = A.choose(session, response);
        const event = next.history[next.history.length - 1];
        transition(next, status, {
            ...(assessment ? { assessment, rawA: pair.a, rawB: pair.b, shownA: PSAFormat.numeric(pair.a, display), shownB: PSAFormat.numeric(pair.b, display) } : {}),
            phase: pair.kind + (pair.confirmation ? ' (confirmation)' : ''),
            a: fmt(pair.a),
            b: fmt(pair.b),
            response: responses[response],
            outcome: (outcomes[event.outcome] || event.outcome) +
                (assessment?.evaluation?.flags.length ? ` (${AdvancedUI.explainFlags(assessment.evaluation.flags)})` : '')
        });
    }

    function start(initial, distance, advancedSetup = null) {
        const step = el('sensitivityStep').value ? Number(el('sensitivityStep').value) : null;
        if (step !== null) {
            if (!Number.isFinite(step) || step <= 0) throw Error('Enter a positive sensitivity increment.');
            const shown = Number(PSAFormat.numeric(step, display));
            if (Math.abs(shown / step - 1) > 1e-9 || shown <= 0) throw Error('Choose a display precision that represents the increment exactly.');
            if (display.decimals === 'auto' && initial / step > 1e8) throw Error('Use a fixed display precision for this fine increment.');
        }
        const next = A.create(initial, { budget: advancedSetup?.budget, precision: el('precisionProfile').value, step });
        session = next;
        measuredDistance = distance;
        advanced = advancedSetup;
        stoppedForDiscomfort = false;
        AdvancedUI.clearPair();
        snapshots = [];
        records = [];
        el('adaptiveStatus').textContent = '';
        el('adaptiveHistoryPanel').open = false;
        render();
    }

    function undo() {
        const previous = snapshots.pop();
        if (!previous) return;
        session = previous.session;
        records = previous.records;
        stoppedForDiscomfort = previous.stoppedForDiscomfort;
        AdvancedUI.clearPair();
        // Restore the formatting used when the undone decision was made.
        formatInputs.forEach((id, index) => { el(id).value = previous.format[index]; });
        el('adaptiveStatus').textContent = 'Last action undone.';
        updateFormat();
    }

    function restart(skipConfirmation = false) {
        if (skipConfirmation !== true && snapshots.length && !confirm('Start over and clear the current comparison history?')) return;
        session = null;
        advanced = null;
        stoppedForDiscomfort = false;
        AdvancedUI.clearPair();
        records = [];
        snapshots = [];
        el('adaptivePanel').hidden = true;
        for (const id of formatInputs) el(id).disabled = false;
        el('setup').hidden = false;
        clearSavedSession();
    }

    function expansion(approved) {
        const offer = A.expansionOffer(session);
        transition(A.respondExpansion(session, approved), '', {
            phase: 'Expansion decision',
            a: fmt(offer.boundary),
            b: fmt(offer.candidate),
            response: approved ? 'Approved' : 'Declined',
            outcome: approved ? 'Test expanded candidate' : 'Keep original boundaries'
        });
    }

    for (const button of buttons) button.onclick = () => choose(button.dataset.preference);
    el('adaptiveUndo').onclick = undo;
    el('adaptiveRestart').onclick = () => restart();
    el('adaptiveValidate').onclick = () => transition(A.startValidation(session));
    el('adaptiveKeep').onclick = () => transition(A.finish(session), 'Estimate kept.');
    el('adaptiveApprove').onclick = () => expansion(true);
    el('adaptiveDecline').onclick = () => expansion(false);
    el('adaptiveStop').onclick = () => {
        const issue = precisionIssue(A.pair(session));
        transition(A.finish(session, issue ? 'precision-limit' : 'player-ended'));
    };
    el('adaptiveCopy').onclick = async () => {
        const value = PSAFormat.numeric(A.result(session).recommendation, display);
        if (Number(value) <= 0) return;
        try {
            await navigator.clipboard.writeText(value);
            el('adaptiveStatus').textContent = 'Copied.';
        } catch {
            el('adaptiveStatus').textContent = 'Clipboard unavailable. Select and copy the displayed result manually.';
        }
    };

    function submitAdvanced(input) {
        if (!advanced || !A.pair(session) || precisionIssue(A.pair(session))) return;
        const evaluation = PSAAdvanced.evaluate(input, advanced.weights);
        if (evaluation.action === 'stop-test') return stopDiscomfort();
        const label = responses[evaluation.response];
        const flags = AdvancedUI.explainFlags(evaluation.flags);
        choose(evaluation.response, { input, evaluation },
            `Evaluation: ${label} (score ${evaluation.score.toFixed(3)}). ${flags}`);
    }

    function stopDiscomfort() {
        const pair = A.pair(session);
        if (!advanced || !pair) return;
        // Finish both stages so the uncomfortable test cannot be validated or copied.
        let next = A.finish(session);
        if (next.phase === 'preliminary') next = A.finish(next);
        transition(next, '', {
            phase: pair.kind, a: fmt(pair.a), b: fmt(pair.b),
            response: 'Physical discomfort', outcome: 'Testing stopped',
            rawA: pair.a, rawB: pair.b
        }, true);
    }

    function exportAdvanced(csv = false) {
        if (!advanced || !session) return;
        const payload = {
            schemaVersion: 1,
            calculatorVersion: PSA_RELEASE,
            algorithmVersion: A.VERSION,
            scoringVersion: PSAAdvanced.VERSION,
            searchConfig: A.configuration(session),
            scoringConfig: { ...PSAAdvanced.CONFIG, ...advanced.weights },
            setup: advanced,
            baseline: session.initial,
            measuredDistance,
            stoppedForDiscomfort,
            records,
            engineState: session,
            result: stoppedForDiscomfort ? null : A.result(session)
        };
        if (csv === true) PSAResearch.downloadCSV(payload);
        else AdvancedUI.download(payload);
    }

    el('advancedExport').onclick = () => exportAdvanced();
    el('advancedCSV').onclick = () => exportAdvanced(true);
    function capture() {
        if (!session) return null;
        return { mode: advanced ? 'advanced' : 'adaptive', state: session, snapshots, records,
            distance: measuredDistance, advanced, stoppedForDiscomfort };
    }

    function restore(payload) {
        session = payload.state;
        snapshots = payload.snapshots;
        records = payload.records;
        measuredDistance = payload.distance;
        advanced = payload.advanced;
        stoppedForDiscomfort = payload.stoppedForDiscomfort;
        AdvancedUI.clearPair();
        el('adaptiveStatus').textContent = 'Session restored.';
        render();
    }

    return { capture, restore, restart, active: () => session !== null, start, render, submitAdvanced,
        unsureAdvanced: () => { if (advanced) choose('unsure', { skipped: true }, 'Uncertain attempt recorded.'); },
        stopDiscomfort };

})();
