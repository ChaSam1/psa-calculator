(function () {
    'use strict';
    const key = 'chasam.psa.accessibility.v1';
    const defaults = { palette: 'standard', reading: false, numbers: false };
    const palettes = ['standard', 'protanopia', 'deuteranopia', 'tritanopia'];
    let prefs = { ...defaults }, generation = 0;
    try {
        const saved = JSON.parse(localStorage.getItem(key) || '{}');
        if (palettes.includes(saved.palette)) prefs.palette = saved.palette;
        prefs.reading = saved.reading === true;
        prefs.numbers = saved.numbers === true;
    } catch { /* Storage is optional. */ }
    const root = document.documentElement;
    function apply() {
        root.dataset.palette = prefs.palette;
        root.classList.toggle('reading-friendly', prefs.reading);
        root.classList.toggle('numbers-friendly', prefs.numbers);
    }
    function save() {
        apply();
        try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* Session-only preferences. */ }
    }
    apply();
    const header = document.querySelector('header');
    if (header) {
        const box = document.createElement('details');
        box.className = 'accessibility-panel panel';
        box.innerHTML = '<summary>Accessibility and display preferences</summary><div class="fields two"><label>Color palette<select id="a11yPalette"><option value="standard">Standard</option><option value="protanopia">Protanopia (red-blind)</option><option value="deuteranopia">Deuteranopia (green-blind)</option><option value="tritanopia">Tritanopia (blue-blind)</option></select></label><div class="a11y-checks"><label class="check"><input id="a11yReading" type="checkbox"> Reading-friendly layout (dyslexia)</label><label class="check"><input id="a11yNumbers" type="checkbox"> Number-friendly layout (dyscalculia)</label></div></div><p class="helper">Choose any combination. These settings change the presentation only, not calculations or copied values. Preferences stay on this device.</p><button id="a11yReset" type="button" class="button secondary small">Reset display preferences</button>';
        header.insertAdjacentElement('afterend', box);
        const palette = box.querySelector('#a11yPalette');
        const reading = box.querySelector('#a11yReading');
        const numbers = box.querySelector('#a11yNumbers');
        function sync() {
            palette.value = prefs.palette;
            reading.checked = prefs.reading;
            numbers.checked = prefs.numbers;
        }
        sync();
        box.addEventListener('change', () => {
            prefs = { palette: palette.value, reading: reading.checked, numbers: numbers.checked };
            save();
        });
        box.querySelector('#a11yReset').addEventListener('click', () => {
            prefs = { ...defaults };
            sync();
            save();
        });
    }
    const status = document.createElement('div');
    status.className = 'copy-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.setAttribute('aria-atomic', 'true');
    document.body.append(status);
    let timeout;
    function resetCopy() {
        generation++;
        for (const button of document.querySelectorAll('[data-copy-label]')) {
            button.textContent = button.dataset.copyLabel;
            delete button.dataset.copyLabel;
        }
        clearTimeout(timeout);
        status.textContent = '';
    }
    async function copy(button, value) {
        resetCopy();
        const current = generation;
        button.dataset.copyLabel = button.textContent;
        button.textContent = 'Copying…';
        let ok = false;
        try {
            if (!navigator.clipboard?.writeText) throw Error('Clipboard unavailable');
            await navigator.clipboard.writeText(String(value));
            ok = true;
        } catch { /* Offer an explicit manual fallback. */ }
        if (current !== generation) return;
        button.textContent = ok ? 'Copied ✓' : 'Copy failed';
        status.textContent = ok ? 'Copied: ' + value : 'Could not copy automatically. Copy the value manually below.';
        if (!ok) {
            const field = document.createElement('input');
            field.type = 'text';
            field.readOnly = true;
            field.value = value;
            field.setAttribute('aria-label', 'Sensitivity to copy manually');
            status.append(field);
            field.focus();
            field.select();
        }
        if (ok) timeout = setTimeout(resetCopy, 3000);
    }
    window.PSAA11y = Object.freeze({ copy, resetCopy });
})();
