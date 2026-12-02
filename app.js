'use strict';
const $ = id => document.getElementById(id);
let state = null, distance = null;
let display = PSAFormat.presets.valorant;
const fmt = n => PSAFormat.format(n, display);

function updateFormat() {
    const custom = $('game').value === 'custom';
    $('decimalsField').hidden = !custom;
    $('unitField').hidden = !custom;
    display = custom
        ? {
            decimals: $('decimals').value === 'auto' ? 'auto' : Number($('decimals').value),
            percent: $('unit').value === 'percent'
        }
        : PSAFormat.presets[$('game').value];
    $('formatExample').textContent = `Example: ${fmt(3.05678)}`;
    $('baseLabel').textContent = '180° in-game sensitivity' + (display.percent ? ' (%)' : '');
    $('base').placeholder = PSAFormat.numeric(display.percent ? 3.05 : .28, display);
    if (AdaptiveUI.active())
        AdaptiveUI.render();
    else if (state)
        render();
}
for (const id of ['game', 'decimals', 'unit'])
    $(id).onchange = updateFormat;
const cm = n => distance ? `${PSA.physical(n, state.initial, distance).toFixed(2)} cm/360` : '';

function warn(values) {
    const rotations = values.map(v => 180 * v / state.initial);
    return rotations.some(v => v > 360 || v < 90);
}

function render() {
    $('setup').hidden = !!state;
    $('test').hidden = !state || state.done;
    $('result').hidden = !state || !state.done;
    $('historyPanel').hidden = !state || !state.history.length;
    if (!state)
        return;
    const s = state,
        p = PSA.pair(s),
        total = s.mode === 'classic' ? 7 : 14;
    $('round').textContent = `Comparison ${s.history.length + 1} of ${s.mode === 'classic' ? '7' : 'up to 14'}`;
    $('modeTag').textContent = s.mode === 'classic' ? 'CLASSIC' : 'EXPERIMENTAL';
    $('bar').style.width = `${s.history.length / total * 100}%`;
    for (const [id, key] of [['low', 'low'], ['mid', 'base'], ['high', 'high']]) {
        $(id + 'Value').textContent = fmt(p[key]);
        $(id + 'Cm').textContent = cm(p[key]);
    }
    const issue = PSAFormat.precisionIssue([p.low, p.high], display);
    $('precisionWarning').hidden = !issue;
    $('precisionWarning').textContent = issue;
    $('tie').hidden = s.mode === 'classic';
    $('undo').disabled = !s.history.length;
    $('warning').hidden = !warn([p.low, p.high]);
    $('warning').textContent = 'One of these settings turns less than 90° or more than 360° over your original 180° movement. Only choose it if it is genuinely useful to you.';
    $('history').replaceChildren(...s.history.map((r, i) => {
        const tr = document.createElement('tr');
        for (const v of [
            i + 1,
            fmt(r.low),
            fmt(r.base),
            fmt(r.high),
            r.choice === 'tie' ? 'Tie' : r.choice === 'low' ? 'Lower' : 'Upper',
            fmt(r.next)
        ]) {
            const td = document.createElement('td');
            td.textContent = v;
            tr.append(td);
        }
        return tr;
    }));
    if (s.done) {
        const issue = PSAFormat.precisionIssue([s.base * .95, s.base, s.base * 1.05], display);
        $('resultPrecisionWarning').hidden = !issue;
        $('resultPrecisionWarning').textContent = issue;
        $('resultValue').textContent = fmt(s.base);
        $('resultCm').textContent = cm(s.base);
        $('reason').textContent = s.reason;
        const directional = s.history.every(r => r.choice === 'high') || s.history.every(r => r.choice === 'low');
        $('resultWarning').hidden = !directional && !warn([s.base]) && !(s.mode === 'adaptive' && s.spread > 0.03125);
        $('resultWarning').textContent = directional
            ? 'You preferred the same direction every time. This may indicate that the search has not located a comfortable middle ground. Treat the result as provisional.'
            : s.spread > 0.03125 && s.mode === 'adaptive'
                ? 'The adaptive test ended before its spread threshold. Treat this estimate as provisional.'
                : 'The estimate lies outside 90°–360° per original calibration movement. Validate it carefully.';
        $('validation').replaceChildren(...[[-5, .95], [0, 1], [5, 1.05]].map(([pct, m]) => {
            const el = document.createElement('div'), label = document.createElement('span'), val = document.createElement('strong');
            label.textContent = pct === 0 ? 'ESTIMATE' : `${pct > 0 ? '+' : ''}${pct}%`;
            val.textContent = fmt(s.base * m);
            el.append(label, val);
            return el;
        }));
    }
}
$('mode').onchange = () => {
    $('modeInfo').textContent = $('mode').value === 'classic'
        ? 'The original version of the modified PSA method created by ChaSam, using a 180° baseline instead of the traditional 360° baseline.'
        : $('mode').value === 'advanced'
            ? 'An expanded version of Adaptive PSA for players who want a more detailed sensitivity assessment using subjective evaluations and optional objective performance data.'
            : 'An experimental evolution of ChaSam’s modified PSA method, designed to improve consistency and reduce extreme results.';
    AdvancedUI.setupVisible($('mode').value === 'advanced');
};
$('setupForm').onsubmit = e => {
    e.preventDefault();
    try {
        if ($('mode').value !== 'classic') {
            const advanced = $('mode').value === 'advanced' ? AdvancedUI.readSetup() : null;
            AdaptiveUI.start(Number($('base').value), $('distance').value ? Number($('distance').value) : null, advanced);
            $('error').textContent = '';
            return;
        }
        state = PSA.create(Number($('base').value), 'classic');
        distance = $('distance').value ? Number($('distance').value) : null;
        $('error').textContent = '';
        $('status').textContent = '';
        $('copyStatus').textContent = '';
        render();
    }
    catch (err) {
        $('error').textContent = err.message;
    }
};

function select(choice) {
    state = PSA.choose(state, choice);
    $('status').textContent = '';
    $('copyStatus').textContent = '';
    render();
}
$('low').onclick = () => select('low');
$('high').onclick = () => select('high');
$('tie').onclick = () => select('tie');
$('retest').onclick = () => {
    $('status').textContent = 'Retest the same two sensitivities. No choice has been recorded.';
};

function undo() {
    state = PSA.undo(state);
    $('status').textContent = 'Last choice undone.';
    $('copyStatus').textContent = '';
    render();
}
$('undo').onclick = undo;
$('resultUndo').onclick = undo;

function restart() {
    if (state.history.length && !confirm('Start over and clear the current comparison history?'))
        return;
    state = null;
    render();
}
$('restart').onclick = restart;
$('again').onclick = restart;
$('copy').onclick = async () => {
    try {
        await navigator.clipboard.writeText(PSAFormat.numeric(state.base, display));
        $('copyStatus').textContent = 'Copied.';
    }
    catch {
        $('copyStatus').textContent = 'Clipboard unavailable. Select and copy the displayed result manually.';
    }
};
updateFormat();
