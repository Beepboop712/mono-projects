/*
 * Test harness: registers tests, runs them one at a time with a timeout, and builds
 * the report. It records observations only. Pass and fail are decided later by
 * shared/core.js against a profile.
 *
 * ES5 only, no dependencies. Needs Promise (checked by ui.js before anything runs).
 */
(function (root) {
  'use strict';

  var VERSION = '0.1.0';
  var REPORT_SCHEMA = 'certkit.report/1';
  var DEFAULT_TIMEOUT_MS = 10000;
  var registry = {};

  function now() {
    if (root.performance && typeof root.performance.now === 'function') {
      return root.performance.now();
    }
    return new Date().getTime();
  }

  function delay(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  /** Rejects with a timeout error if the promise has not settled after ms. */
  function withTimeout(promise, ms, label) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) { return; }
        settled = true;
        var err = new Error((label || 'operation') + ' timed out after ' + ms + ' ms');
        err.certkitTimeout = true;
        reject(err);
      }, ms);
      promise.then(function (value) {
        if (settled) { return; }
        settled = true;
        clearTimeout(timer);
        resolve(value);
      }, function (err) {
        if (settled) { return; }
        settled = true;
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  /** Runs fn over items one after another and resolves with the list of results. */
  function sequence(items, fn) {
    var out = [];
    var chain = Promise.resolve();
    for (var i = 0; i < items.length; i++) {
      (function (item, index) {
        chain = chain.then(function () { return fn(item, index); }).then(function (v) { out.push(v); });
      })(items[i], i);
    }
    return chain.then(function () { return out; });
  }

  function errorText(err) {
    if (!err) { return 'unknown error'; }
    if (typeof err === 'string') { return err.slice(0, 500); }
    var name = err.name && err.name !== 'Error' ? err.name + ': ' : '';
    return (name + (err.message || String(err))).slice(0, 500);
  }

  /**
   * Registers the code for one catalog test.
   *
   * fn(ctx) returns, or resolves to, one of:
   *   { observed: true|false, note, details }   for boolean tests
   *   { value: number, note, details }          for metric tests
   *   { status: 'na', note }                    when the test does not apply
   * Throwing or rejecting marks the test as an error (the harness could not finish
   * it), which is different from the device failing it.
   */
  function define(id, options, fn) {
    if (typeof options === 'function') {
      fn = options;
      options = {};
    }
    registry[id] = { fn: fn, timeoutMs: options.timeoutMs || DEFAULT_TIMEOUT_MS };
  }

  function normalize(id, out) {
    out = out || {};
    var result = { id: id, status: out.status === 'na' ? 'na' : 'ok' };
    if (typeof out.observed === 'boolean') { result.observed = out.observed; }
    if (typeof out.value === 'number' && isFinite(out.value)) {
      result.value = Math.round(out.value * 100) / 100;
    }
    if (out.note) { result.note = String(out.note).slice(0, 2000); }
    if (out.details) { result.details = out.details; }
    if (result.status === 'ok' && result.observed === undefined && result.value === undefined) {
      result.status = 'error';
      result.note = 'The test returned neither an observation nor a value.';
    }
    return result;
  }

  function runOne(id, env) {
    var entry = registry[id];
    if (!entry) {
      return Promise.resolve({ id: id, status: 'error', note: 'No test code is registered for this id.', durationMs: 0 });
    }
    var cleanups = [];
    var ctx = {
      caps: env.caps,
      media: env.media,
      stage: env.stage,
      onCleanup: function (fn) { cleanups.push(fn); }
    };
    var started = now();
    var work;
    try {
      work = Promise.resolve(entry.fn(ctx));
    } catch (err) {
      work = Promise.reject(err);
    }
    return withTimeout(work, entry.timeoutMs, id).then(function (out) {
      return normalize(id, out);
    }, function (err) {
      return { id: id, status: err && err.certkitTimeout ? 'timeout' : 'error', note: errorText(err) };
    }).then(function (result) {
      result.durationMs = Math.round(now() - started);
      for (var i = cleanups.length - 1; i >= 0; i--) {
        try { cleanups[i](); } catch (ignore) { /* cleanup is best effort */ }
      }
      return result;
    });
  }

  function randomId() {
    var out = '';
    var chars = '0123456789abcdef';
    var bytes = null;
    if (root.crypto && typeof root.crypto.getRandomValues === 'function') {
      bytes = new Uint8Array(12);
      root.crypto.getRandomValues(bytes);
    }
    for (var i = 0; i < 12; i++) {
      var n = bytes ? bytes[i] % 16 : Math.floor(Math.random() * 16);
      out += chars.charAt(n);
    }
    return out;
  }

  function deviceInfo(label) {
    var nav = root.navigator || {};
    var scr = root.screen || {};
    return {
      label: label || '',
      userAgent: String(nav.userAgent || ''),
      platform: String(nav.platform || ''),
      language: String(nav.language || ''),
      screen: {
        width: scr.width || 0,
        height: scr.height || 0,
        devicePixelRatio: root.devicePixelRatio || 1,
        colorDepth: scr.colorDepth || 0
      },
      viewport: { width: root.innerWidth || 0, height: root.innerHeight || 0 },
      deviceMemoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
      hardwareConcurrency: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
      secureContext: typeof root.isSecureContext === 'boolean' ? root.isSecureContext : null
    };
  }

  /**
   * Runs the suite and resolves with the report.
   *
   * options: catalog, media, stage (an element tests can attach video to), label,
   * runId, groupId, only (list of ids to run), onProgress(done, total, id, result).
   */
  /**
   * The ids to run, in catalog order. With "only", the listed tests run together
   * with everything they need, so a single test can be debugged on its own.
   */
  function selectTests(catalog, only) {
    var byId = {};
    var i;
    for (i = 0; i < catalog.tests.length; i++) { byId[catalog.tests[i].id] = catalog.tests[i]; }
    var wanted = null;
    if (only) {
      wanted = {};
      var queue = only.slice();
      while (queue.length) {
        var next = queue.pop();
        if (wanted[next] || !byId[next]) { continue; }
        wanted[next] = true;
        queue = queue.concat(byId[next].needs || []);
      }
    }
    var ids = [];
    for (i = 0; i < catalog.tests.length; i++) {
      if (!wanted || wanted[catalog.tests[i].id]) { ids.push(catalog.tests[i].id); }
    }
    return { ids: ids, byId: byId };
  }

  /** Returns the id of the first prerequisite that has not passed, or null. */
  function unmetNeed(test, passed) {
    var needs = (test && test.needs) || [];
    for (var i = 0; i < needs.length; i++) {
      if (!passed[needs[i]]) { return needs[i]; }
    }
    return null;
  }

  function run(options) {
    var catalog = options.catalog;
    var selection = selectTests(catalog, options.only);
    var ids = selection.ids;
    var passed = {};

    var startedAt = new Date();
    var startedClock = now();
    var report = {
      schema: REPORT_SCHEMA,
      kitVersion: VERSION,
      specVersion: catalog.specVersion,
      runId: options.runId || randomId(),
      groupId: options.groupId || null,
      startedAt: startedAt.toISOString(),
      finishedAt: null,
      durationMs: null,
      device: deviceInfo(options.label),
      capabilities: null,
      results: []
    };

    var collect = CertKit.collectCapabilities ? CertKit.collectCapabilities(options.media) : Promise.resolve({});
    return collect.then(function (caps) {
      report.capabilities = caps;
      var env = { caps: caps, media: options.media, stage: options.stage };
      return sequence(ids, function (id, index) {
        if (options.onProgress) { options.onProgress(index, ids.length, id, null); }
        var blockedBy = unmetNeed(selection.byId[id], passed);
        var pending = blockedBy
          ? Promise.resolve({ id: id, status: 'na', note: 'Not run: it needs ' + blockedBy + ' to pass first.', durationMs: 0 })
          : runOne(id, env);
        return pending.then(function (result) {
          // "Passed" here means the device did the thing. Thresholds are not applied
          // on the device, so a metric test counts once it produced a measurement.
          passed[id] = result.status === 'ok' && result.observed !== false;
          report.results.push(result);
          if (options.onProgress) { options.onProgress(index + 1, ids.length, id, result); }
        });
      });
    }).then(function () {
      report.finishedAt = new Date().toISOString();
      report.durationMs = Math.round(now() - startedClock);
      return report;
    });
  }

  var CertKit = root.CertKit = {
    VERSION: VERSION,
    define: define,
    run: run,
    now: now,
    delay: delay,
    withTimeout: withTimeout,
    sequence: sequence,
    errorText: errorText,
    randomId: randomId
  };
})(this);
