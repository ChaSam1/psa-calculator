(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAVisual = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const esc = v => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const fmt = v => Number.isFinite(v) ? Number(v.toPrecision(7)).toString() : '—';
    function point(x, min, max) {
        return 25 + Math.max(0, Math.min(1, (Math.log(Math.max(x, 1e-20)) - Math.log(min)) / (Math.log(max) - Math.log(min)))) * 670;
    }
    function marker(x, min, max, label, color, level = 1) {
        if (!(x > 0)) return '';
        const xx = point(x, min, max);
        return `<line x1="${xx}" y1="50" x2="${xx}" y2="${level === 1 ? 85 : 95}" stroke="${color}" stroke-width="2"/><circle cx="${xx}" cy="72" r="5" fill="${color}"/><text x="${xx}" y="${level === 1 ? 110 : 125}" text-anchor="middle" fill="${color}">${esc(label)} ${esc(fmt(x))}</text>`;
    }
    function scale(min, max, markers = [], region = null, title = 'Sensitivity (logarithmic scale)') {
        if (!(min > 0 && max > min)) return '';
        let band = '';
        if (region && region[1] > region[0]) {
            const a = point(Math.max(min, region[0]), min, max), b = point(Math.min(max, region[1]), min, max);
            band = `<rect x="${a}" y="63" width="${Math.max(0, b - a)}" height="18" rx="8" fill="var(--accent)" opacity=".35"/>`;
        }
        const ticks = Array.from({ length: 5 }, (_, i) => {
            const x = 25 + i * 167.5, v = min * Math.exp(Math.log(max / min) * i / 4);
            return `<line x1="${x}" x2="${x}" y1="63" y2="83" stroke="var(--chart-axis)"/><text x="${x}" y="143" text-anchor="middle">${fmt(v)}</text>`;
        }).join('');
        return `<svg class="viz-svg" viewBox="0 0 720 170" role="img" aria-label="${esc(title)}"><rect x="25" y="63" width="670" height="18" rx="8" fill="var(--chart-track)"/>${band}${ticks}${markers.map((m, i) => marker(m.value, min, max, m.label, m.color || 'var(--chart-a)', i % 2 + 1)).join('')}<text x="360" y="165" text-anchor="middle">${esc(title)}</text></svg>`;

    }
    function historyTable(rows) {
        if (!rows.length) return '<p class="muted">No decisions yet.</p>';
        let body;
        body = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.phase || r.round || 'search')}</td><td>${esc(fmt(r.a))}</td><td>${esc(fmt(r.b))}</td><td>${esc(r.response || r.approved === true ? '' : r.response || '')}</td><td>${esc(r.outcome || (r.approved === true ? 'Expansion approved' : r.approved === false ? 'Expansion declined' : ''))}</td></tr>`).join('');
        // Operator precedence is deliberately avoided for response labels in the final output.
        body = rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.phase || ('Round ' + r.round) || 'search')}</td><td>${esc(fmt(r.a))}</td><td>${esc(fmt(r.b))}</td><td>${esc(r.response || (r.approved === true ? 'Approved' : r.approved === false ? 'Declined' : '—'))}</td><td>${esc(r.outcome || (r.newBase ? 'New base ' + fmt(r.newBase) : r.medianAfter ? 'Posterior median ' + fmt(r.medianAfter) : '—'))}</td></tr>`).join('');
        return `<div class="table-wrap"><table><thead><tr><th>Step</th><th>Stage</th><th>Test A / Lower</th><th>Test B / Higher</th><th>Response</th><th>Mathematical effect</th></tr></thead><tbody>${body}</tbody></table></div>`;

    }
    function confidenceText(mode) {
        return mode === 'bayesian' ? 'The 80% interval is conditional on the assumed preference model. It is not externally calibrated.' : 'Search bounds are an algorithmic interval, NOT a statistical confidence interval.';
    }
    function standard(session, engine) {
        const s = session.state, p = engine.pair(s), result = engine.result(s), initial = s.initial;
        if (session.mode === 'classic') {
            const spread = s.phase === 'search' ? engine.SPREADS[s.round] : 0;
            const markers = [];
            if (p) {
                markers.push({ value: p.a, label: 'Lower', color: 'var(--chart-a)' }, { value: s.base, label: 'Base', color: 'var(--accent)' }, { value: p.b, label: 'Higher', color: 'var(--chart-a)' });
            } else markers.push({ value: s.base, label: 'Result', color: 'var(--accent)' });
            const lo = initial * .35, hi = initial * 1.8;
            return { chart: scale(lo, hi, markers, null, 'Sensitivity (linear values; markers positioned logarithmically for visibility)'), what: `Round ${Math.min(s.round + 1, 7)} of 7 · Spread ${Math.round(spread * 100)}%`, why: `Next base = (previous base + preferred candidate) ÷ 2. Fixed schedule: ${engine.SPREADS.map(v => Math.round(v * 100) + '%').join(', ')}. Binary preference feedback, not binary search.` };

        }
        const lo = initial * Math.exp(s.domainLower), hi = initial * Math.exp(s.domainUpper);
        const markers = p ? [{ value: p.a, label: 'Test A', color: 'var(--chart-a)' }, { value: p.b, label: 'Test B', color: 'var(--chart-b)' }] : [];
        if (result) markers.push({ value: result.recommendation, label: 'Estimate', color: 'var(--accent)' });
        const interval = [initial * Math.exp(s.lower), initial * Math.exp(s.upper)];
        const why = s.phase === 'search' ? 'The next two candidates divide the remaining logarithmic search interval. Strongly supported preferences narrow one side; confirmation repeats the exact values in reverse order.' : s.phase === 'validation' ? 'Validation compares the incumbent estimate with nearby challengers. Successful challenger preferences may change the final estimate.' : 'The midpoint of the remaining log interval is an estimate, not necessarily directly tested.';
        return { chart: scale(lo, hi, markers, interval), what: `Current retained interval: ${fmt(interval[0])} – ${fmt(interval[1])}; ${s.searchAttempts}/${s.config.searchLimit} search attempts and ${s.validationAttempts}/${s.config.validationLimit} validation attempts.`, why };

    }
    function bayesian(session, engine) {
        const s = session.state, st = engine.stats(s), min = s.initial * Math.exp(s.domainLower), max = s.initial * Math.exp(s.domainUpper), current = s.weights, previous = s.previousWeights;
        const peak = Math.max(...current, ...(previous || []));
        const coords = arr => arr.map((v, i) => `${i === 0 ? 'M' : 'L'}${25 + i * 670 / (arr.length - 1)} ${125 - 100 * v / peak}`).join(' ');
        const prev = previous ? `<path d="${coords(previous)}" fill="none" stroke="var(--chart-previous)" stroke-dasharray="5 5" stroke-width="2"/>` : '';
        const left = point(st.lower, min, max), right = point(st.upper, min, max), median = point(st.median, min, max);
        const p = engine.pair(s), markers = p ? [{ value: p.a, label: 'Test A', color: 'var(--chart-a)' }, { value: p.b, label: 'Test B', color: 'var(--chart-b)' }] : [];
        const chart = `<svg class="viz-svg" viewBox="0 0 720 185" role="img" aria-label="Model posterior probability over logarithmic sensitivity"><rect x="${left}" y="15" width="${Math.max(1, right - left)}" height="120" fill="var(--accent)" opacity=".10"/><path d="${coords(current)}" fill="none" stroke="var(--accent)" stroke-width="3"/>${prev}<line x1="25" y1="125" x2="695" y2="125" stroke="var(--chart-axis)"/><line x1="${median}" y1="15" x2="${median}" y2="135" stroke="var(--accent)" stroke-width="2" stroke-dasharray="5 3"/><text x="${median}" y="12" text-anchor="middle">Median ${fmt(st.median)}</text>${markers.map((m, i) => `<circle cx="${point(m.value, min, max)}" cy="125" r="5" fill="${m.color}"/><text x="${point(m.value, min, max)}" y="${146 + i * 12}" text-anchor="middle">${esc(m.label)} ${fmt(m.value)}</text>`).join('')}<text x="25" y="181">${fmt(min)}</text><text x="695" y="181" text-anchor="end">${fmt(max)}</text></svg>`;
        return { chart, what: `Model median ${fmt(st.median)} · central 80% posterior interval ${fmt(st.lower)} – ${fmt(st.upper)} · ${s.searchAttempts}/${s.budget} comparisons`, why: 'Posterior = prior × response likelihood, normalized. The dashed line shows the previous posterior; the solid line shows the current posterior. A response changes the probability mass rather than permanently excluding a region. Candidates use the model and recent comparisons. Limited retesting can check noisy preferences; after too many similar pairs the engine explores alternatives. It may stop for diminishing returns. The model assumes one preference peak and may be wrong.' };

    }
    function scoreCard(session) {
        const score = session.assessments?.at(-1)?.evaluation;
        if (!score) return '';
        if (!Number.isFinite(score.score)) return '<div class="viz-box"><h3>Evaluation explanation</h3><p>Physical discomfort stopped the assessment.</p></div>';
        const c = score.contributions || {};
        return `<div class="viz-box"><h3>Hybrid scoring breakdown</h3>${[['Objective', c.objective], ['Perceived performance', c.perceived], ['Physical comfort', c.comfort]].map(([label, value]) => `<div class="viz-row"><div class="heading"><span>${esc(label)}</span><strong>${fmt(value)}</strong></div><div class="bar"><span style="width:${Math.abs(value || 0) * 100}%;background:${value < 0 ? 'var(--warn)' : 'var(--accent)'}"></span></div></div>`).join('')}<p><strong>Combined score: ${fmt(score.score)}</strong> · ${esc(score.response)}</p><p class="helper">${esc((score.flags || []).join(', ') || 'No reliability warnings')}</p><p class="helper">Positive values favor B; negative values favor A. Contributions are weighted.</p></div>`;

    }
    function render(session) {
        if (!session) return '<p class="muted">Start a session to see its mathematical steps.</p>';
        const mode = session.mode, engine = mode === 'classic' ? rootEngine('PSAClassic') : mode === 'bayesian' ? rootEngine('PSABayesian') : rootEngine('PSAAdaptive');
        if (!engine) return '<p>Visualizer engine unavailable.</p>';
        const base = mode === 'bayesian' ? bayesian(session, engine) : standard(session, engine);
        const title = {
            classic: 'Classic iterative approximation',
            adaptive: 'Adaptive logarithmic ternary search',
            advanced: 'Advanced hybrid logarithmic search',
            bayesian: 'Bayesian preference learning'
        }[mode];
        const extra = mode === 'advanced' || session.bayesianHybrid ? scoreCard(session) : '';
        return `<div class="viz-layout"><div class="viz-box"><h3>${esc(title)}</h3>${base.chart}<p class="helper">${esc(confidenceText(mode))}</p></div><div class="viz-box"><h3>What happens next?</h3><p>${esc(base.what)}</p><h3>Why?</h3><p>${esc(base.why)}</p></div></div>${extra}<div class="viz-box" style="margin-top:15px"><details class="comparison-history"><summary>Comparison history (${(session.state.history || []).length} entries)</summary>${historyTable(session.state.history || [])}</details></div>`;

    }
    function rootEngine(name) {
        return typeof globalThis !== 'undefined' ? globalThis[name] : null;
    }
    return Object.freeze({
        render,
        esc,
        fmt,
        scale,
        historyTable
    });
});
