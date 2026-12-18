/*
 * Evaluation core: turns raw device observations into a verdict against a profile.
 *
 * The device reports what it observed (true or false, or a measured value). It never
 * grades itself. This module applies the profile (which tests are required, and
 * with what thresholds) to those observations. Keeping the two apart means a stored
 * report can be scored again when a profile changes, without touching the device.
 *
 * Loaded by the device page (as a script) and by the Node CLI (as a CommonJS module).
 * ES5 only.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CertKitCore = factory();
  }
})(this, function () {
  'use strict';

  var REPORT_SCHEMA = 'certkit.report/1';
  var EVALUATION_SCHEMA = 'certkit.evaluation/1';
  var LEVELS = { required: 1, optional: 1, info: 1 };
  var STATUSES = { ok: 1, na: 1, error: 1, timeout: 1 };
  var ID_PATTERN = /^[A-Z]{2,6}-\d{3}$/;
  var RUN_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

  var VERDICT_LABELS = {
    certified: 'CERTIFIED',
    not_certified: 'NOT CERTIFIED',
    incomplete: 'INCOMPLETE'
  };

  function isNumber(v) {
    return typeof v === 'number' && !isNaN(v) && isFinite(v);
  }

  function formatNumber(v) {
    return String(Math.round(v * 10) / 10);
  }

  function formatValue(value, unit) {
    if (!isNumber(value)) { return ''; }
    if (!unit) { return formatNumber(value); }
    return formatNumber(value) + (unit === '%' ? '%' : ' ' + unit);
  }

  function thresholdText(threshold, unit) {
    if (!threshold) { return ''; }
    var parts = [];
    if (isNumber(threshold.min)) { parts.push('at least ' + formatValue(threshold.min, unit)); }
    if (isNumber(threshold.max)) { parts.push('at most ' + formatValue(threshold.max, unit)); }
    return parts.join(' and ');
  }

  function withinThreshold(value, threshold) {
    if (isNumber(threshold.min) && value < threshold.min) { return false; }
    if (isNumber(threshold.max) && value > threshold.max) { return false; }
    return true;
  }

  function emptyCounts() {
    return { total: 0, pass: 0, fail: 0, error: 0, na: 0 };
  }

  function indexTests(catalog) {
    var byId = {};
    for (var i = 0; i < catalog.tests.length; i++) { byId[catalog.tests[i].id] = catalog.tests[i]; }
    return byId;
  }

  /** Returns a list of problems with a profile. An empty list means it is usable. */
  function validateProfile(profile, catalog) {
    var errors = [];
    if (!profile || typeof profile !== 'object') { return ['profile is not an object']; }
    if (!profile.id || typeof profile.id !== 'string') { errors.push('profile.id is missing'); }
    if (!profile.version || typeof profile.version !== 'string') { errors.push('profile.version is missing'); }
    if (!profile.tests || typeof profile.tests !== 'object') {
      errors.push('profile.tests is missing');
      return errors;
    }
    var byId = indexTests(catalog);
    for (var id in profile.tests) {
      if (!Object.prototype.hasOwnProperty.call(profile.tests, id)) { continue; }
      var entry = profile.tests[id];
      var test = byId[id];
      if (!test) { errors.push(id + ': not in the test catalog'); continue; }
      if (!entry || !LEVELS[entry.level]) {
        errors.push(id + ': level must be required, optional or info');
      }
      if (entry && entry.threshold) {
        if (test.type !== 'metric') {
          errors.push(id + ': thresholds only apply to metric tests');
        } else if (!isNumber(entry.threshold.min) && !isNumber(entry.threshold.max)) {
          errors.push(id + ': threshold needs a numeric min or max');
        }
      }
    }
    return errors;
  }

  /** Returns a list of problems with a device report. An empty list means it is well formed. */
  function validateReport(report) {
    var errors = [];
    if (!report || typeof report !== 'object') { return ['report is not an object']; }
    if (report.schema !== REPORT_SCHEMA) { errors.push('schema must be ' + REPORT_SCHEMA); }
    if (typeof report.startedAt !== 'string' || isNaN(Date.parse(report.startedAt))) {
      errors.push('startedAt must be an ISO timestamp');
    }
    if (typeof report.runId !== 'string' || !RUN_ID_PATTERN.test(report.runId)) {
      errors.push('runId must be 1 to 64 letters, digits, hyphens or underscores');
    }
    if (report.groupId !== undefined && report.groupId !== null &&
        (typeof report.groupId !== 'string' || !RUN_ID_PATTERN.test(report.groupId))) {
      errors.push('groupId must be 1 to 64 letters, digits, hyphens or underscores');
    }
    if (!report.device || typeof report.device !== 'object' || typeof report.device.userAgent !== 'string') {
      errors.push('device.userAgent is missing');
    } else if (report.device.label !== undefined && report.device.label !== null &&
               (typeof report.device.label !== 'string' || report.device.label.length > 200)) {
      errors.push('device.label must be a string of at most 200 characters');
    }
    if (!(report.results instanceof Array)) {
      errors.push('results must be an array');
      return errors;
    }
    if (report.results.length > 500) { errors.push('results has too many entries'); }
    var seen = {};
    for (var i = 0; i < report.results.length && errors.length < 20; i++) {
      var r = report.results[i];
      var where = 'results[' + i + ']';
      if (!r || typeof r !== 'object') { errors.push(where + ' is not an object'); continue; }
      if (typeof r.id !== 'string' || !ID_PATTERN.test(r.id)) { errors.push(where + '.id is invalid'); continue; }
      if (seen[r.id]) { errors.push(r.id + ' is reported more than once'); }
      seen[r.id] = true;
      if (!STATUSES[r.status]) { errors.push(r.id + ': status must be ok, na, error or timeout'); }
      if (r.observed !== undefined && r.observed !== null && typeof r.observed !== 'boolean') {
        errors.push(r.id + ': observed must be a boolean');
      }
      if (r.value !== undefined && r.value !== null && !isNumber(r.value)) {
        errors.push(r.id + ': value must be a number');
      }
      if (r.note !== undefined && r.note !== null && (typeof r.note !== 'string' || r.note.length > 2000)) {
        errors.push(r.id + ': note must be a string of at most 2000 characters');
      }
    }
    return errors;
  }

  function judge(test, result, threshold) {
    if (!result) {
      return { outcome: 'error', reason: 'No result was reported for this test.' };
    }
    if (result.status === 'na') {
      return { outcome: 'na', reason: result.note || 'Not applicable to this device.' };
    }
    if (result.status === 'error' || result.status === 'timeout') {
      return {
        outcome: 'error',
        reason: 'The test did not complete' + (result.note ? ': ' + result.note : '.')
      };
    }
    if (test.type === 'metric') {
      if (!isNumber(result.value)) {
        return { outcome: 'error', reason: 'The test reported no measurement.' };
      }
      var measured = 'Measured ' + formatValue(result.value, test.unit) + '.';
      if (!threshold) { return { outcome: 'pass', reason: measured }; }
      var limit = ' Limit: ' + thresholdText(threshold, test.unit) + '.';
      return {
        outcome: withinThreshold(result.value, threshold) ? 'pass' : 'fail',
        reason: measured + limit
      };
    }
    if (result.observed === true) {
      return { outcome: 'pass', reason: result.note || '' };
    }
    if (result.observed === false) {
      return { outcome: 'fail', reason: result.note || 'The device did not meet this requirement.' };
    }
    return { outcome: 'error', reason: 'The test reported no observation.' };
  }

  /**
   * Scores a device report against a profile.
   *
   * Verdict rules:
   *   not_certified  at least one required test failed
   *   incomplete     no required test failed, but at least one could not be completed
   *   certified      every required test passed or was not applicable
   */
  function evaluate(report, profile, catalog) {
    var results = {};
    var i;
    for (i = 0; i < report.results.length; i++) { results[report.results[i].id] = report.results[i]; }

    var counts = { required: emptyCounts(), optional: emptyCounts(), info: emptyCounts() };
    var rows = [];
    var blocking = [];

    for (i = 0; i < catalog.tests.length; i++) {
      var test = catalog.tests[i];
      var entry = profile.tests[test.id];
      var level = entry && LEVELS[entry.level] ? entry.level : 'info';
      var threshold = (entry && entry.threshold) || test.threshold || null;
      var result = results[test.id];
      var verdict = judge(test, result, threshold);

      counts[level].total += 1;
      counts[level][verdict.outcome] += 1;

      var row = {
        id: test.id,
        title: test.title,
        category: test.category,
        kind: test.kind,
        stability: test.stability,
        type: test.type,
        level: level,
        outcome: verdict.outcome,
        reason: verdict.reason,
        observed: result && typeof result.observed === 'boolean' ? result.observed : null,
        value: result && isNumber(result.value) ? result.value : null,
        unit: test.unit || null,
        threshold: test.type === 'metric' ? threshold : null,
        note: (result && result.note) || '',
        durationMs: result && isNumber(result.durationMs) ? result.durationMs : null
      };
      rows.push(row);

      if (level === 'required' && (verdict.outcome === 'fail' || verdict.outcome === 'error')) {
        blocking.push({
          id: test.id,
          title: test.title,
          outcome: verdict.outcome,
          reason: verdict.reason,
          requirement: test.requirement,
          remediation: test.remediation
        });
      }
    }

    var status = 'certified';
    if (counts.required.fail > 0) {
      status = 'not_certified';
    } else if (counts.required.error > 0) {
      status = 'incomplete';
    }

    var known = indexTests(catalog);
    var unknown = [];
    for (i = 0; i < report.results.length; i++) {
      if (!known[report.results[i].id]) { unknown.push(report.results[i].id); }
    }

    return {
      schema: EVALUATION_SCHEMA,
      profile: { id: profile.id, version: profile.version, title: profile.title || profile.id },
      specVersion: catalog.specVersion,
      verdict: status,
      verdictLabel: VERDICT_LABELS[status],
      counts: counts,
      blocking: blocking,
      tests: rows,
      unknownResults: unknown
    };
  }

  return {
    REPORT_SCHEMA: REPORT_SCHEMA,
    EVALUATION_SCHEMA: EVALUATION_SCHEMA,
    VERDICT_LABELS: VERDICT_LABELS,
    evaluate: evaluate,
    validateProfile: validateProfile,
    validateReport: validateReport,
    formatValue: formatValue,
    thresholdText: thresholdText
  };
});
