(function(root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PSAUtils = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
    'use strict';
    function positive(n, label) {
        if (!Number.isFinite(n) || n <= 0) throw Error(`${label} must be positive and finite.`);
        return n;
    }
    // yaw: degrees per mouse count at an in-game sensitivity of 1.
    function cm360(sensitivity, dpi, yaw) {
        return positive(360 * 2.54 / (positive(sensitivity, 'Sensitivity') * positive(dpi, 'DPI') * positive(yaw, 'Yaw')), 'Distance');
    }
    function yawFromMeasurement(sensitivity, dpi, distance, degrees = 360) {
        return positive(positive(degrees, 'Degrees') * 2.54 / (positive(sensitivity, 'Sensitivity') * positive(dpi, 'DPI') * positive(distance, 'Distance')), 'Yaw');
    }
    function convert(sensitivity, sourceDpi, sourceYaw, targetDpi, targetYaw, step = null) {
        const physical = cm360(sensitivity, sourceDpi, sourceYaw);
        const raw = positive(360 * 2.54 / (physical * positive(targetDpi, 'Target DPI') * positive(targetYaw, 'Target yaw')), 'Converted sensitivity');
        const rounded = step === null ? raw : Math.round(raw / positive(step, 'Target increment')) * step;
        if (!(rounded > 0) || !Number.isFinite(rounded)) throw Error('The converted value rounds to zero or is invalid. Check the target increment.');
        return { raw, rounded, cm360: physical, actualCm360: cm360(rounded, targetDpi, targetYaw), percentError: (rounded / raw - 1) * 100 };
    }
    function edpi(sensitivity, dpi) { return positive(positive(sensitivity, 'Sensitivity') * positive(dpi, 'DPI'), 'eDPI'); }
    return Object.freeze({ cm360, yawFromMeasurement, convert, edpi });
});
