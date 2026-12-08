/* Read-only visualization of calculator state. No search decisions are made here. */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) {
        module.exports = api;
    } else {
        root.PSAVisualizer = api;
    }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    const NS = 'http://www.w3.org/2000/svg';
    const raw = n => Number.isFinite(n) ? Number(n.toPrecision(9)).toString() : 'Not available';
    const signed = n => `${n > 0 ? '+' : ''}${n.toFixed(3)}`;
    const labels = {
        'strong-a': 'Strongly prefer A', 'slight-a': 'Slightly prefer A',
        'strong-b': 'Strongly prefer B', 'slight-b': 'Slightly prefer B',
        equal: 'Equal preference', unsure: 'Unsure / retest'
    };
    const descriptions = {
        classic: 'Classic uses a linear scale and a fixed seven-round spread schedule. Only the lower and higher settings are compared; the base is a reference.',
        adaptive: 'Adaptive uses logarithmic ternary search. Directional feedback can narrow the interval; confirmation, ties and uncertain responses can leave it unchanged.',
        advanced: 'Advanced uses the same interval search as Adaptive, with weighted performance and comfort evaluations. The breakdown below describes submitted evidence, not a predicted winner.',
        bayesian: 'BPSA updates probability mass over a grid of log sensitivities. The model selects informative comparisons without permanently eliminating grid hypotheses within its current domain.'
    };
    const add = (parent, tag, text, className) => {
        const node = document.createElement(tag);
        if (text !== undefined) node.textContent = text;
        if (className) node.className = className;
        parent.append(node);
        return node;
    };
    function svgNode(parent, tag, attrs, text) {
        const node = document.createElementNS(NS, tag);
        for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
        if (text !== undefined) node.textContent = text;
        parent.append(node);
        return node;
    }
    function graph(parent, title, height = 160) {
        const svg = svgNode(parent, 'svg', { viewBox: `0 0 640 ${height}`, role: 'img', 'aria-label': title, class: 'methodGraph' });
        svgNode(svg, 'title', {}, title);
        return svg;
    }
    function coordinate(value, low, high, log = false) {
        const transform = log ? Math.log : n => n;
        const a = transform(low), b = transform(high);
        return a === b ? 320 : 30 + 580 * (transform(value) - a) / (b - a);
    }
    function table(parent, headers, rows) {
        if (!rows.length) return add(parent, 'p', 'No comparisons recorded yet.', 'muted');
        const wrap = add(parent, 'div', undefined, 'tableWrap');
        const table = add(wrap, 'table');
        const head = add(add(table, 'thead'), 'tr');
        headers.forEach(label => { add(head, 'th', label).scope = 'col'; });
        const body = add(table, 'tbody');
        for (const row of rows) {
            const tr = add(body, 'tr');
            row.forEach(value => add(tr, 'td', String(value)));
        }
        return table;
    }
    function downloadHistory(parent, payload) {
        const button = add(parent, 'button', 'Export visual history (JSON)');
        button.type = 'button';
        button.addEventListener('click', () => {
            const blob = new Blob([JSON.stringify(payload, null, 4)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'psa-visual-history.json';
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
        add(parent, 'p', 'Voluntary transparency report, not a resumable backup. Contains recorded test values and outcomes.', 'muted');
    }
    function heading(parent, text) { return add(parent, 'h3', text); }
    function facts(parent, pairs) {
        const dl = add(parent, 'dl', undefined, 'methodFacts');
        for (const [key, value] of pairs) {
            const div = add(dl, 'div');
            add(div, 'dt', key);
            add(div, 'dd', String(value));
        }
    }
    function panel(id) { return document.getElementById(id); }
    function reset(id, mode) {
        const target = panel(id);
        if (!target) return null;
        target.replaceChildren();
        add(target, 'p', descriptions[mode] || descriptions.classic, 'muted');
        return target;
    }
    function empty(id, mode = 'classic') {
        const target = reset(id, mode);
        if (target) add(target, 'p', 'Start a test to see the live process. This panel is read-only and does not change your calculations.');
    }
    // The actual history, not invented example values, determines every plotted point.
    function classicModel(state, engine) {
        const latest = state.history.at(-1) || null;
        const pair = state.done ? null : engine.pair(state);
        return { pair, latest, base: state.base, history: state.history, done: state.done };
    }
    function adaptiveModel(state, engine, stopped = false) {
        const value = x => state.initial * Math.exp(x);
        const result = engine.result(state);
        const pair = engine.pair(state);
        const interval = result?.searchInterval || [value(state.lower), value(state.upper)];
        const domain = result?.exploredDomain || [value(state.domainLower), value(state.domainUpper)];
        return { interval, domain, pair, result: stopped ? null : result, phase: state.phase,
            stopped, history: state.history.filter(row => Number.isFinite(row.a)), estimate: stopped ? null : result?.recommendation ?? null };
    }
    function hybridModel(evaluation, defaults) {
        if (!evaluation || !Number.isFinite(evaluation.score)) return null;
        const w = evaluation.weights || defaults;
        const objective = Number.isFinite(evaluation.objectiveDifference);
        const parts = [
            ['Perceived performance', evaluation.perceived, w.performanceWeight * (objective ? 1 - w.objectiveShare : 1)],
            ['Comfort', evaluation.comfort, 1 - w.performanceWeight]
        ];
        if (objective) parts.push(['Objective performance', evaluation.objectiveDifference, w.performanceWeight * w.objectiveShare]);
        return { parts: parts.map(([label, value, weight]) => ({ label, value, weight, contribution: value * weight })),
            score: evaluation.score, response: evaluation.response, flags: evaluation.flags || [] };
    }
    function replayBayesian(state, engine) {
        let current = engine.create(state.initial, { seed: state.initialSeed, budget: state.budget, target: state.target, increment: state.increment });
        const rows = [];
        let previous = null;
        for (const event of state.history) {
            const before = engine.result(current);
            const previousGrid = event.kind === 'search' ? engine.distribution(current) : null;
            if (event.kind === 'expansion') current = engine.expand(current);
            else if (event.kind === 'validation-start') current = engine.startValidation(current);
            else if (event.kind === 'finish') current = engine.finish(current, event.discomfort);
            else current = engine.choose(current, event.response, event.assessment ?? null);
            const after = engine.result(current);
            if (event.kind === 'search' || event.kind === 'expansion') previous = event.kind === 'expansion' ? null : previousGrid;
            rows.push({ event, before, after });
        }
        return { rows, previous };
    }
    function scaleLine(svg, low, high, log, y = 87) {
        const x = v => coordinate(v, low, high, log);
        svgNode(svg, 'line', { x1: 30, x2: 610, y1: y, y2: y, class: 'methodAxis' });
        for (let i = 0; i <= 4; i++) {
            const v = log ? low * Math.pow(high / low, i / 4) : low + (high - low) * i / 4;
            const at = x(v);
            svgNode(svg, 'line', { x1: at, x2: at, y1: y, y2: y + 7, class: 'methodAxis' });
            svgNode(svg, 'text', { x: at, y: y + 23, 'text-anchor': i === 0 ? 'start' : i === 4 ? 'end' : 'middle', class: 'methodTick' }, Number(v.toPrecision(4)).toString());
        }
        return x;
    }
    function point(svg, x, y, label, type = 'candidate', offset = -17) {
        svgNode(svg, 'line', { x1: x, x2: x, y1: y, y2: y + offset, class: `methodMarker ${type}` });
        svgNode(svg, 'circle', { cx: x, cy: y, r: 5, class: `methodMarker ${type}` });
        svgNode(svg, 'text', { x, y: y + offset + (offset < 0 ? -4 : 13), 'text-anchor': x < 55 ? 'start' : x > 585 ? 'end' : 'middle', class: 'methodMarkerText' }, label);
    }
    function classic(target, state, engine, fmt) {
        const m = classicModel(state, engine);
        heading(target, 'Linear base movement');
        const reference = m.latest || m.pair;
        if (reference) {
            const low = Math.min(reference.low, m.pair?.low ?? m.base);
            const high = Math.max(reference.high, m.pair?.high ?? m.base);
            const svg = graph(target, 'Classic comparison and base movement on a common linear sensitivity scale');
            const x = scaleLine(svg, low, high, false);
            point(svg, x(reference.low), 87, 'Lower');
            point(svg, x(reference.base), 87, 'Base', 'estimate', -40);
            point(svg, x(reference.high), 87, 'Higher');
            if (m.latest) {
                svgNode(svg, 'line', { x1: x(reference.base), x2: x(m.latest.next), y1: 132, y2: 132, class: 'methodMovement' });
                point(svg, x(m.latest.next), 132, 'New base', 'estimate', -15);
            }
        }
        facts(target, [['Completed rounds', `${m.history.length} / 7`], ['Current base', fmt(m.base)],
            ...(m.pair ? [['Next lower test', fmt(m.pair.low)], ['Next higher test', fmt(m.pair.high)], ['Current spread', `${state.spread * 100}%`]] : [])]);
        if (m.latest) add(target, 'p', `Last choice: ${m.latest.choice === 'low' ? 'Lower' : 'Higher'}. The base moved halfway toward the selected value: (${raw(m.latest.base)} + ${raw(m.latest[m.latest.choice])}) / 2 = ${raw(m.latest.next)}.`);
        add(target, 'p', `Spread schedule: ${engine.classicSpreads.map(v => `${Math.round(v * 100)}%`).join(' · ')}. The graph shows the last completed comparison, or the first comparison before any choice.`, 'muted');
        heading(target, 'Round history');
        table(target, ['Round', 'Lower', 'Base', 'Higher', 'Choice', 'New base'], m.history.map((r, i) => [i + 1, raw(r.low), raw(r.base), raw(r.high), r.choice === 'low' ? 'Lower' : 'Higher', raw(r.next)]));
        add(target, 'p', m.done ? 'Why this result? Seven fixed rounds are complete. The final base is an estimate, not proof of an optimal or directly tested setting.' : 'The base changes after each choice. No probability or confidence interval is calculated.', 'muted');
    }
    function scoring(target, record, defaults) {
        heading(target, 'Last submitted hybrid evaluation');
        const evaluation = record?.assessment?.evaluation;
        const model = hybridModel(evaluation, defaults);
        if (!model) { add(target, 'p', 'No scored evaluation for the latest comparison. A skipped or stopped test does not supply fabricated scores.', 'muted'); return; }
        if (record.a !== undefined && record.b !== undefined) add(target, 'p', `Evaluated A: ${record.a} · B: ${record.b}. These are the previous comparison values, not necessarily the next test.`);
        const svg = graph(target, 'Weighted contribution bars: negative favors A, positive favors B', 40 + 36 * model.parts.length);
        svgNode(svg, 'text', { x: 240, y: 15, class: 'methodTick' }, 'Favors A');
        svgNode(svg, 'text', { x: 610, y: 15, 'text-anchor': 'end', class: 'methodTick' }, 'Favors B');
        svgNode(svg, 'line', { x1: 425, x2: 425, y1: 22, y2: 35 + 36 * model.parts.length, class: 'methodAxis' });
        model.parts.forEach((part, i) => {
            const y = 31 + i * 36;
            svgNode(svg, 'text', { x: 10, y: y + 13, class: 'methodMarkerText' }, part.label);
            svgNode(svg, 'rect', { x: 240, y, width: 370, height: 16, rx: 4, class: 'methodTrack' });
            const dx = part.contribution * 185;
            svgNode(svg, 'rect', { x: Math.min(425, 425 + dx), y, width: Math.abs(dx), height: 16, rx: 3, class: dx < 0 ? 'methodNegative' : 'methodPositive' });
        });
        table(target, ['Component', 'Normalized', 'Weight', 'Contribution'], model.parts.map(p => [p.label, signed(p.value), `${(p.weight * 100).toFixed(1)}%`, signed(p.contribution)]));
        facts(target, [['Combined score', signed(model.score)], ['Engine response', labels[model.response] || model.response], ['Reliability flags', model.flags.length ? model.flags.join(', ') : 'None flagged']]);
        add(target, 'p', 'The contributions use the actual session weights. A positive score favors B; a negative score favors A. Reliability checks and confirmation can override a directional score.', 'muted');
    }
    function adaptive(target, payload, engine, fmt, defaults) {
        const state = payload.state;
        const m = adaptiveModel(state, engine, payload.stoppedForDiscomfort);
        heading(target, 'Logarithmic interval search');
        const all = [...m.domain, ...m.interval, ...(m.pair ? [m.pair.a, m.pair.b] : []), ...(m.estimate === null ? [] : [m.estimate])];
        const low = Math.min(...all), high = Math.max(...all);
        const svg = graph(target, 'Logarithmic sensitivity scale with current search interval and test markers');
        const x = scaleLine(svg, low, high, true);
        svgNode(svg, 'rect', { x: x(m.interval[0]), y: 80, width: Math.max(1, x(m.interval[1]) - x(m.interval[0])), height: 14, rx: 5, class: 'methodRange' });
        if (m.pair) {
            point(svg, x(m.pair.a), 87, 'A', 'candidate', -22);
            point(svg, x(m.pair.b), 87, 'B', 'candidate', -45);
        }
        if (m.estimate !== null) point(svg, x(m.estimate), 87, 'Estimate', 'estimate', -66);
        facts(target, [['Remaining search interval (internal)', `${raw(m.interval[0])} – ${raw(m.interval[1])}`], ['Explored domain', `${raw(m.domain[0])} – ${raw(m.domain[1])}`],
            ['Phase', m.stopped ? 'Stopped: discomfort' : m.pair?.confirmation ? 'Reversed confirmation' : m.phase], ['Search / validation attempts', `${state.searchAttempts} / ${state.validationAttempts}`],
            ...(m.pair ? [['Test A', `${fmt(m.pair.a)} (internal ${raw(m.pair.a)})`], ['Test B', `${fmt(m.pair.b)} (internal ${raw(m.pair.b)})`]] : []),
            ...(state.settings?.step ? [['Supported increment', raw(state.settings.step)]] : []), ...(m.estimate !== null ? [['Recommendation', fmt(m.estimate)]] : [])]);
        add(target, 'p', 'Highlighted bounds are algorithmic search bounds, not a confidence interval or a guarantee of a suitable sensitivity. Validation can test outside the narrowed interval. The graph uses internal values; the game may display rounded values.', 'muted');
        heading(target, 'Interval after each comparison');
        if (m.history.length) {
            const timeline = graph(target, 'Remaining interval after each recorded comparison; unchanged bars indicate no narrowing', 30 + 23 * m.history.length);
            m.history.forEach((r, i) => {
                const y = 13 + 23 * i;
                svgNode(timeline, 'text', { x: 4, y: y + 10, class: 'methodTick' }, String(i + 1));
                svgNode(timeline, 'line', { x1: 30, x2: 610, y1: y + 5, y2: y + 5, class: 'methodAxis' });
                svgNode(timeline, 'rect', { x: x(r.lowerAfter), y, width: Math.max(1, x(r.upperAfter) - x(r.lowerAfter)), height: 10, rx: 4, class: 'methodRange' });
            });
        }
        table(target, ['Step', 'Test A', 'Test B', 'Response', 'Effect', 'Interval after (internal)'], m.history.map((r, i) => {
            const record = payload.records?.filter(row => row.phase !== 'Expansion decision' && row.response !== 'Physical discomfort')[i];
            const effect = r.phase !== 'search' && r.acceptedDirection === 1 ? 'Confirmed challenger accepted' : r.lowerAfter > r.lowerBefore ? 'Lower bound raised' : r.upperAfter < r.upperBefore ? 'Upper bound lowered' : `Unchanged bounds: ${r.outcome}`;
            return [i + 1, record?.a ?? raw(r.a), record?.b ?? raw(r.b), labels[r.response] || r.response, `${r.phase}${r.confirmation ? ' / confirmation' : ''}: ${effect}`, `${raw(r.lowerAfter)} – ${raw(r.upperAfter)}`];
        }));
        if (payload.mode === 'advanced') scoring(target, payload.records?.at(-1), defaults);
        heading(target, 'Why this result?');
        if (m.stopped) add(target, 'p', 'Testing stopped because of physical discomfort. No sensitivity recommendation is available.');
        else if (m.result) add(target, 'p', `Search: ${m.result.searchReason || 'in progress'}. Validation: ${m.result.validationReason || (state.phase === 'validation' ? 'in progress' : 'not completed')}. Evidence: ${m.result.evidence === 'confirmed-challenger' ? 'a challenger won a confirmed comparison' : 'an interval-based estimate; not necessarily directly tested'}.`);
        else add(target, 'p', 'The search has not produced a recommendation yet. Confirmation repeats the same pair in reversed order; an unconfirmed or uncertain choice need not change the interval.');
    }
    function main(payload, mode, fmt, classicEngine, adaptiveEngine, defaults) {
        if (!payload) return empty('methodVisualizerContent', mode);
        const target = reset('methodVisualizerContent', payload.mode);
        if (!target) return;
        if (payload.mode === 'classic') classic(target, payload.state, classicEngine, fmt);
        else adaptive(target, payload, adaptiveEngine, fmt, defaults);
        downloadHistory(target, { type: 'psa-visual-history', schemaVersion: 1, method: payload.mode, engineVersion: payload.state.version || 'classic', baseline: payload.state.initial, stoppedForDiscomfort: !!payload.stoppedForDiscomfort, history: payload.state.history, records: payload.records || [], current: payload.mode === 'classic' ? classicModel(payload.state, classicEngine) : adaptiveModel(payload.state, adaptiveEngine, payload.stoppedForDiscomfort) });
    }
    function bayesian(id, state, engine, fmt, defaults, exportEnabled = true) {
        if (!state) return empty(id, 'bayesian');
        const target = reset(id, 'bayesian');
        if (!target) return;
        const data = engine.distribution(state), r = engine.result(state), p = state.pair;
        const { rows, previous } = replayBayesian(state, engine);
        const peak = Math.max(...data.map(d => d.weight), ...(previous || []).map(d => d.weight));
        const x = v => coordinate(v, r.domain[0], r.domain[1], true);
        const y = w => 148 - 105 * w / peak;
        heading(target, 'Posterior probability mass');
        const svg = graph(target, 'Actual Bayesian grid weights, central model interval, test candidates and posterior median', 198);
        svgNode(svg, 'rect', { x: x(r.interval[0]), y: 22, width: Math.max(1, x(r.interval[1]) - x(r.interval[0])), height: 126, class: 'methodCredible' });
        const path = points => points.map((d, i) => `${i ? 'L' : 'M'}${x(d.sensitivity)} ${y(d.weight)}`).join(' ');
        const curve = path(data);
        if (previous) svgNode(svg, 'path', { d: path(previous), class: 'methodPrevious' });
        svgNode(svg, 'path', { d: `${curve} L610 148 L30 148 Z`, class: 'methodArea' });
        svgNode(svg, 'path', { d: curve, class: 'methodCurve' });
        scaleLine(svg, r.domain[0], r.domain[1], true, 148);
        svgNode(svg, 'text', { x: 30, y: 16, class: 'methodTick' }, 'Relative mass (common peak = 1)');
        if (p) { point(svg, x(p.a), 148, 'A', 'candidate', -25); point(svg, x(p.b), 148, 'B', 'candidate', -45); }
        if (r.reason !== 'physical-discomfort') point(svg, x(r.median), 148, 'Median', 'estimate', -118);
        facts(target, [['Central 80% model interval', `${raw(r.interval[0])} – ${raw(r.interval[1])}`], ['Domain', `${raw(r.domain[0])} – ${raw(r.domain[1])}`], ['Informative responses', r.evidence], ['Search / validation attempts', `${r.attempts} / ${r.validationCount}`],
            ...(r.reason !== 'physical-discomfort' ? [['Posterior median', raw(r.median)]] : []), ...(p ? [['Test A', fmt(p.a)], ['Test B', fmt(p.b)]] : []), ...(r.recommendation !== null ? [['Recommendation', fmt(r.recommendation)]] : [])]);
        add(target, 'p', 'The solid curve connects the actual discrete grid weights. A dashed line, when present, shows the distribution before the last search response on the same grid. Both use the same vertical scale. The shaded interval is conditional on the experimental model and noise assumptions, not a calibrated probability of real-world optimality. Validation comparisons are separate from posterior updates.', 'muted');
        // Replay uses the original seed, budget, increment and recorded responses.
        heading(target, 'Comparison and model update history');
        table(target, ['Step', 'A', 'B', 'Response / action', 'Median before → after', '80% interval after'], rows.map(({event, before, after}, i) => [i + 1, event.a === undefined ? '—' : fmt(event.a), event.b === undefined ? '—' : fmt(event.b), labels[event.response] || event.kind, `${raw(before.median)} → ${raw(after.median)}`, `${raw(after.interval[0])} – ${raw(after.interval[1])}`]));
        const last = state.history.at(-1);
        if (last?.assessment) scoring(target, last, defaults);
        heading(target, 'Why this result?');
        add(target, 'p', r.reason === 'physical-discomfort' ? 'Testing stopped because of discomfort. No recommendation is available.' : r.recommendation === null ? 'The model has not issued a recommendation. Search comparisons are chosen using expected information gain; unsure responses do not update the distribution.' : `Search ended: ${r.reason || 'not recorded'}. The recommendation starts from the model median, subject to supported increments. Nearby validation can change the recommendation without changing this posterior. Validation evidence reported by engine: ${r.validated ? 'present' : 'not established'}.`);
        if (exportEnabled) downloadHistory(target, { type: 'psa-visual-history', schemaVersion: 1, method: 'bayesian', engineVersion: state.version, baseline: state.initial, model: r, distribution: data, history: rows });
    }
    function utility(result, inputs, id = 'conversionVisualizerContent') {
        const target = panel(id);
        if (!target) return;
        target.replaceChildren();
        if (!result) { add(target, 'p', 'Convert a sensitivity to see the source and target physical turning distances.'); return; }
        const max = Math.max(result.cm360, result.actualCm360);
        const svg = graph(target, 'Physical distance for one full revolution before and after conversion', 100);
        [['Source', result.cm360], ['Target', result.actualCm360]].forEach(([label, value], i) => {
            const y = 12 + i * 40;
            svgNode(svg, 'text', { x: 4, y: y + 12, class: 'methodMarkerText' }, label);
            svgNode(svg, 'rect', { x: 82, y, width: 460 * value / max, height: 16, rx: 4, class: 'methodRange' });
        });
        facts(target, [['Source cm/360', raw(result.cm360)], ['Target cm/360 after rounding', raw(result.actualCm360)], ['Source yaw', raw(inputs.sy)], ['Target yaw', raw(inputs.ty)], ['Unrounded target', raw(result.raw)], ['Selectable target', raw(result.rounded)], ['Rounding error', `${result.percentError.toFixed(3)}%`]]);
        add(target, 'p', 'Conversion matches physical turning distance using the supplied yaw and DPI. An optional increment changes the actual target distance. This does not match FOV or zoom sensitivity.', 'muted');
    }
    function compareResults(target, records, game) {
        target.replaceChildren();
        const rows = records.filter(r => r.game === game && Number.isFinite(r.recommendation) && r.recommendation > 0).slice(0, 15);
        if (!rows.length || game === 'custom') return add(target, 'p', 'Choose a known game preset with saved results. Custom settings may use incompatible scales.', 'muted');
        const max = Math.max(...rows.map(r => r.recommendation));
        const svg = graph(target, 'Saved recommendations for the same game, one bar per separate session', 25 + rows.length * 35);
        rows.forEach((r, i) => {
            const y = 10 + i * 35;
            svgNode(svg, 'text', { x: 5, y: y + 13, class: 'methodMarkerText' }, r.mode);
            svgNode(svg, 'rect', { x: 100, y, width: 430 * r.recommendation / max, height: 17, rx: 3, class: 'methodRange' });
            svgNode(svg, 'text', { x: 635, y: y + 13, 'text-anchor': 'end', class: 'methodTick' }, raw(r.recommendation));
        });
        table(target, ['Method', 'Starting baseline', 'Recommendation', 'Search / validation'], rows.map(r => [r.mode, raw(r.baseline), raw(r.recommendation), `${r.searchAttempts} / ${r.validationAttempts}`]));
        add(target, 'p', 'These are separate saved sessions for the same game preset, not a controlled accuracy comparison. Check that DPI, input settings and test conditions match. Up to 15 recent results are displayed.', 'muted');
    }
    return Object.freeze({ main, empty, bayesian, utility, compareResults, classicModel, adaptiveModel, hybridModel, replayBayesian, coordinate });
});
