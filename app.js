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
    saveSession();
}
$('mode').onchange = () => {
    $('modeInfo').textContent = $('mode').value === 'classic'
        ? 'The original version of the modified PSA method created by ChaSam, using a 180° baseline instead of the traditional 360° baseline.'
        : $('mode').value === 'advanced'
            ? 'An expanded version of Adaptive PSA for players who want a more detailed sensitivity assessment using subjective evaluations and optional objective performance data.'
            : 'An experimental evolution of ChaSam’s modified PSA method, designed to improve consistency and reduce extreme results.';
    AdvancedUI.setupVisible($('mode').value === 'advanced');
    $('stepSetup').hidden = !['adaptive','advanced'].includes($('mode').value);
    $('sensitivityStep').disabled = $('stepSetup').hidden;
    $('precisionSetup').hidden = $('mode').value === 'classic';
};
$('setupForm').onsubmit = e => {
    e.preventDefault();
    try {
        if (savedSession && !captureSession() && !confirm('Replace your saved session with a new test?')) return;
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
    clearSavedSession();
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
// Session persistence is separate from the calculation engines.
let restoring = false;
let savedSession = null;
const formatIds = ['game', 'decimals', 'unit'];

function captureSession() {
    const core = AdaptiveUI.active() ? AdaptiveUI.capture() : state ? { mode: 'classic', state, distance } : null;
    if (!core) return null;
    const draft = {};
    if (core.mode === 'advanced' && ['search', 'validation'].includes(core.state.phase)) {
        for (const field of $('advancedForm').querySelectorAll('input')) {
            if (field.id) draft[field.id] = field.type === 'checkbox' ? field.checked : field.value;
        }
    }
    return { schemaVersion: 1, calculatorVersion: PSASession.VERSION, ...core,
        format: formatIds.map(id => $(id).value), draft, savedAt: new Date().toISOString() };
}

// Refresh only an open visualizer; never modify session state or stored drafts.
function refreshMethodVisualizer() {
    const details = $('methodVisualizer');
    if (!details.open) return;
    const core = AdaptiveUI.active() ? AdaptiveUI.capture() : state ? { mode: 'classic', state } : null;
    try {
        PSAVisualizer.main(core, $('mode').value, fmt, PSA, PSAAdaptive, PSAAdvanced.CONFIG);
    } catch (error) {
        $('methodVisualizerContent').textContent = 'Visualization unavailable: ' + error.message;
    }
}
$('methodVisualizer').addEventListener('toggle', refreshMethodVisualizer);
$('mode').addEventListener('change', refreshMethodVisualizer);

function saveSession() {
    refreshMethodVisualizer();
    if (restoring) return;
    const payload = captureSession();
    if (!payload) return;
    savedSession = payload;
    $('sessionDownload').hidden = false;
    $('sessionResume').hidden = true;
    $('sessionDiscard').hidden = true;
    try {
        localStorage.setItem(PSASession.KEY, JSON.stringify(payload));
        $('sessionStatus').textContent = 'Progress saved on this device.';
    } catch {
        $('sessionStatus').textContent = 'Browser storage is unavailable or full. Download a session backup to keep your progress.';
    }
}

function clearSavedSession() {
    refreshMethodVisualizer();
    savedSession = null;
    try { localStorage.removeItem(PSASession.KEY); } catch {}
    $('sessionResume').hidden = true;
    $('sessionDiscard').hidden = true;
    $('sessionDownload').hidden = true;
    $('sessionStatus').textContent = 'Progress is saved locally on this device once a test starts.';
}

function offerResume(payload) {
    savedSession = payload;
    $('sessionResume').hidden = false;
    $('sessionDiscard').hidden = false;
    $('sessionDownload').hidden = false;
    $('sessionStatus').textContent = `Saved ${payload.mode} session found. Resume it or start a new test.`;
}

function restoreSession(payload) {
    PSASession.validate(payload, PSA, PSAAdaptive);
    restoring = true;
    try {
        formatIds.forEach((id, i) => { $(id).value = payload.format[i]; });
        $('mode').value = payload.mode;
        $('sensitivityStep').value = payload.state.settings?.step ?? ''; 
        $('precisionProfile').value = payload.state.settings?.precision ?? 'quick';
        $('mode').onchange();
        if (payload.mode === 'advanced') AdvancedUI.restoreSetup(payload.advanced);
        $('base').value = payload.state.initial;
        $('distance').value = payload.distance ?? '';
        updateFormat();
        if (payload.mode === 'classic') {
            state = payload.state;
            distance = payload.distance;
            render();
        } else {
            AdaptiveUI.restore(payload);
        }
        if (payload.mode === 'advanced' && payload.draft && ['search', 'validation'].includes(payload.state.phase)) {
            for (const field of $('advancedForm').querySelectorAll('input')) {
                const value = payload.draft[field.id];
                if (field.type === 'checkbox' && typeof value === 'boolean') field.checked = value;
                else if (field.type === 'number' && typeof value === 'string') field.value = value;
            }
        }
    } finally { restoring = false; }
    saveSession();
}

$('sessionResume').onclick = () => {
    try { restoreSession(savedSession); }
    catch (error) { $('sessionStatus').textContent = error.message; }
};
$('sessionDiscard').onclick = () => {
    if (confirm('Discard the saved session?')) clearSavedSession();
};
$('sessionDownload').onclick = () => {
    const payload = captureSession() || savedSession;
    if (!payload) return;
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 4)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'psa-session-backup.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('sessionImport').onclick = () => $('sessionFile').click();
$('sessionFile').onchange = async () => {
    const file = $('sessionFile').files[0];
    $('sessionFile').value = '';
    if (!file) return;
    try {
        if (file.size > PSASession.MAX_BYTES) throw Error('Saved session is too large.');
        const payload = PSASession.parse(await file.text(), PSA, PSAAdaptive);
        if ((captureSession() || savedSession) && !confirm('Replace the current saved session with this backup?')) return;
        // Only replace the current interface after the backup passes validation.
        if (AdaptiveUI.active()) AdaptiveUI.restart(true);
        state = null;
        render();
        restoreSession(payload);
    } catch (error) { $('sessionStatus').textContent = `Import failed: ${error.message}`; }
};
$('advancedForm').addEventListener('input', saveSession);
$('advancedForm').addEventListener('change', saveSession);
updateFormat();
try {
    const raw = localStorage.getItem(PSASession.KEY);
    if (raw) offerResume(PSASession.parse(raw, PSA, PSAAdaptive));
} catch {
    $('sessionStatus').textContent = 'No compatible saved session could be restored. You can start a new test or import a backup.';
}
