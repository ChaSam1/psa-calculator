'use strict';
const $ = id => document.getElementById(id);
const num = id => Number($(id).value);
const fmt = n => Number(n.toPrecision(10)).toString();
const params = new URLSearchParams(location.search);
for (const [id,key] of [['sourceSens','sensitivity'], ['sourceDpi','dpi'], ['sourceDistance','cm360']]) {
    const value = Number(params.get(key));
    if (Number.isFinite(value) && value > 0) $(id).value = value;
}
let converted = null;
$('convertForm').onsubmit = event => {
    event.preventDefault();
    $('utilityResult').textContent = '';
    $('utilityError').textContent = '';
    $('copyConverted').hidden = true;
    PSAVisualizer.utility(null);
    try {
        const u = PSAUtils;
        const sy = $('sourceYaw').value ? num('sourceYaw') : u.yawFromMeasurement(num('sourceSens'), num('sourceDpi'), num('sourceDistance'), num('sourceDegrees'));
        const ty = $('sameGame').checked ? sy : $('targetYaw').value ? num('targetYaw') : u.yawFromMeasurement(num('targetSens'), num('targetDpi'), num('targetDistance'), num('targetDegrees'));
        const r = u.convert(num('sourceSens'), num('sourceDpi'), sy, num('targetDpi'), ty, $('targetStep').value ? num('targetStep') : null);
        converted = fmt(r.rounded);
        PSAVisualizer.utility(r, { sy, ty });
        for (const line of [`Converted sensitivity: ${converted}`, `Unrounded: ${fmt(r.raw)}`, `Target cm/360: ${fmt(r.actualCm360)}`, `Source cm/360: ${fmt(r.cm360)}`, `Target 180° distance: ${fmt(r.actualCm360/2)} cm`, `Sensitivity rounding error: ${r.percentError.toFixed(3)}%`, `Source eDPI: ${fmt(u.edpi(num('sourceSens'),num('sourceDpi')))}`, `Target eDPI: ${fmt(u.edpi(r.rounded,num('targetDpi')))}`]) {
            const p = document.createElement('p'); p.textContent = line; $('utilityResult').append(p);
        }
        $('copyConverted').hidden = false;
    } catch (e) { $('utilityError').textContent = e.message; }
};
$('copyConverted').onclick = async () => {
    try { await navigator.clipboard.writeText(converted); $('utilityError').textContent = 'Copied.'; }
    catch { $('utilityError').textContent = 'Clipboard unavailable; copy the displayed value.'; }
};

PSAVisualizer.utility(null);
