/*
 * Page controller: loads the profile, runs the suite, shows the scorecard on the
 * device, and (when a collector is listening) posts the raw report back.
 *
 * Query parameters:
 *   profile    profile id, default "hd-baseline"
 *   label      a name for the device under test
 *   collector  "1" to POST the report to api/report (set by `certkit run` and `certkit serve`)
 *   run, group ids supplied by the collector so it can match the report to a run
 *   only       comma-separated test ids, for debugging a single test
 *
 * The verdict shown here is for the person standing at the device. The collector
 * scores the raw report again with its own copy of the profile and does not trust
 * this page's evaluation.
 */
(function (root) {
  'use strict';

  var doc = root.document;
  var LEVEL_LABELS = { required: 'Required', optional: 'Optional', info: 'Info' };
  var OUTCOME_LABELS = { pass: 'Pass', fail: 'Fail', error: 'Error', na: 'N/A' };
  var OUTCOME_GLYPHS = { pass: '', fail: '×', error: '!', na: '' };
  var VERDICT_MARKS = { certified: 'pass', not_certified: 'fail', incomplete: 'error' };

  function byId(id) { return doc.getElementById(id); }

  function node(tag, className, text) {
    var el = doc.createElement(tag);
    if (className) { el.className = className; }
    if (text !== undefined && text !== null) { el.appendChild(doc.createTextNode(String(text))); }
    return el;
  }

  function setText(el, text) {
    while (el.firstChild) { el.removeChild(el.firstChild); }
    el.appendChild(doc.createTextNode(String(text)));
  }

  function show(el) { el.style.display = ''; }
  function hide(el) { el.style.display = 'none'; }

  function plural(count, word) {
    return count + ' ' + word + (count === 1 ? '' : 's');
  }

  function fatal(message) {
    hide(byId('progress'));
    setText(byId('fatal-text'), message);
    show(byId('fatal'));
    root.__CERTKIT__ = { done: true, fatal: message };
  }

  function queryParams() {
    var out = {};
    var pairs = root.location.search.replace(/^\?/, '').split('&');
    for (var i = 0; i < pairs.length; i++) {
      var cut = pairs[i].indexOf('=');
      var key = cut < 0 ? pairs[i] : pairs[i].slice(0, cut);
      var value = cut < 0 ? '' : pairs[i].slice(cut + 1);
      if (!key) { continue; }
      try {
        out[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, ' '));
      } catch (e) { /* skip a malformed pair */ }
    }
    return out;
  }

  function request(method, url, body) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open(method, url, true);
      if (body) { xhr.setRequestHeader('Content-Type', 'application/json'); }
      xhr.onload = function () { resolve({ status: xhr.status, text: xhr.responseText }); };
      xhr.onerror = function () { reject(new Error(method + ' ' + url + ' failed with a network error')); };
      xhr.send(body || null);
    });
  }

  function loadProfile(id) {
    return request('GET', 'profiles/' + id + '.json').then(function (res) {
      if (res.status !== 200) { throw new Error('Profile "' + id + '" was not found (HTTP ' + res.status + ').'); }
      return JSON.parse(res.text);
    });
  }

  function mark(outcome, large) {
    var el = node('span', 'mark mark-' + outcome + (large ? ' mark-large' : ''), OUTCOME_GLYPHS[outcome]);
    el.setAttribute('aria-hidden', 'true');
    return el;
  }

  function status(outcome) {
    var wrap = node('span', 'status');
    wrap.appendChild(mark(outcome, false));
    wrap.appendChild(doc.createTextNode(OUTCOME_LABELS[outcome]));
    return wrap;
  }

  function tile(label, value) {
    var outer = node('div', 'tile');
    var inner = node('div', 'tile-inner');
    inner.appendChild(node('p', 'tile-label', label));
    inner.appendChild(node('p', 'tile-value', value));
    outer.appendChild(inner);
    return outer;
  }

  function verdictSummary(evaluation) {
    var req = evaluation.counts.required;
    var name = evaluation.profile.title + ' ' + evaluation.profile.version;
    if (evaluation.verdict === 'certified') {
      return req.pass + ' of ' + plural(req.total, 'required test') + ' passed for ' + name +
        (req.na ? ' (' + req.na + ' not applicable).' : '.');
    }
    if (evaluation.verdict === 'not_certified') {
      return plural(req.fail, 'required test') + ' failed for ' + name + '. The fixes are listed below.';
    }
    return plural(req.error, 'required test') + ' could not be completed for ' + name +
      '. Fix the setup and run again.';
  }

  function renderVerdict(evaluation) {
    byId('verdict').className = 'verdict verdict-' + evaluation.verdict;
    var slot = byId('verdict-mark');
    while (slot.firstChild) { slot.removeChild(slot.firstChild); }
    slot.appendChild(mark(VERDICT_MARKS[evaluation.verdict], true));
    setText(byId('verdict-label'), evaluation.verdictLabel);
    setText(byId('verdict-summary'), verdictSummary(evaluation));
  }

  function renderTiles(evaluation, report) {
    var req = evaluation.counts.required;
    var opt = evaluation.counts.optional;
    var tiles = byId('tiles');
    tiles.appendChild(tile('Required passed', req.pass + ' / ' + (req.total - req.na)));
    tiles.appendChild(tile('Optional passed', opt.pass + ' / ' + (opt.total - opt.na)));
    tiles.appendChild(tile('Blocking issues', String(evaluation.blocking.length)));
    tiles.appendChild(tile('Run time', (Math.round(report.durationMs / 100) / 10) + ' s'));
  }

  function renderBlocking(evaluation) {
    if (!evaluation.blocking.length) { return; }
    var list = byId('blocking-list');
    for (var i = 0; i < evaluation.blocking.length; i++) {
      var b = evaluation.blocking[i];
      var item = node('div', 'block-item');
      var title = node('p', 'block-title');
      title.appendChild(mark(b.outcome, false));
      title.appendChild(doc.createTextNode(b.id + '  ' + b.title));
      item.appendChild(title);
      item.appendChild(node('p', 'block-reason', b.reason));
      var fix = node('p', 'block-fix');
      fix.appendChild(node('span', 'block-fix-label', 'What to do: '));
      fix.appendChild(doc.createTextNode(b.remediation));
      item.appendChild(fix);
      list.appendChild(item);
    }
    show(byId('blocking'));
  }

  function renderResults(evaluation, catalog) {
    var host = byId('results');
    for (var c = 0; c < catalog.categories.length; c++) {
      var category = catalog.categories[c];
      var table = node('table');
      var body = node('tbody');
      var rows = 0;
      for (var i = 0; i < evaluation.tests.length; i++) {
        var t = evaluation.tests[i];
        if (t.category !== category.id) { continue; }
        var tr = node('tr');
        tr.appendChild(node('td', 'col-id', t.id));
        tr.appendChild(node('td', 'col-title', t.title));
        tr.appendChild(node('td', 'col-level', LEVEL_LABELS[t.level]));
        var cell = node('td', 'col-status');
        cell.appendChild(status(t.outcome));
        tr.appendChild(cell);
        tr.appendChild(node('td', 'col-detail', t.reason));
        body.appendChild(tr);
        rows += 1;
      }
      if (!rows) { continue; }
      table.appendChild(body);
      host.appendChild(node('p', 'category', category.title));
      host.appendChild(table);
    }
  }

  function offerDownload(report) {
    if (!root.Blob || !root.URL || typeof root.URL.createObjectURL !== 'function') { return; }
    try {
      var blob = new root.Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      var link = byId('download');
      link.href = root.URL.createObjectURL(blob);
      link.setAttribute('download', 'certkit-report-' + report.runId + '.json');
      show(link);
    } catch (e) { /* the on-screen scorecard is still complete without the file */ }
  }

  function submit(profile, report) {
    var line = byId('submit-status');
    setText(line, 'Sending the report to the collector.');
    return request('POST', 'api/report', JSON.stringify({ profileId: profile.id, report: report })).then(function (res) {
      var ok = res.status === 200;
      setText(line, ok ? 'Report received by the collector.'
        : 'The collector refused the report (HTTP ' + res.status + '). Use the download link instead.');
      return ok;
    }, function () {
      setText(line, 'Could not reach the collector. Use the download link instead.');
      return false;
    });
  }

  function finish(profile, report, params) {
    var evaluation = root.CertKitCore.evaluate(report, profile, root.CertKitCatalog);
    hide(byId('progress'));
    renderVerdict(evaluation);
    renderTiles(evaluation, report);
    renderBlocking(evaluation);
    renderResults(evaluation, root.CertKitCatalog);
    setText(byId('meta'), 'Kit ' + report.kitVersion + ', spec ' + report.specVersion + ', run ' +
      report.runId + '. ' + report.device.userAgent);
    offerDownload(report);
    show(byId('outcome'));

    var state = { done: false, report: report, evaluation: evaluation, submitted: null };
    root.__CERTKIT__ = state;
    if (params.collector === '1') {
      return submit(profile, report).then(function (ok) {
        state.submitted = ok;
        state.done = true;
      });
    }
    state.done = true;
    return null;
  }

  function start() {
    if (typeof Promise !== 'function') {
      fatal('This runtime has no Promise support, so the suite cannot run. That alone fails PLAT-001.');
      return;
    }
    var params = queryParams();
    var profileId = params.profile || 'hd-baseline';
    if (!/^[a-z0-9-]+$/.test(profileId)) {
      fatal('The profile id may only contain lowercase letters, digits and hyphens.');
      return;
    }
    var catalog = root.CertKitCatalog;
    var titles = {};
    for (var i = 0; i < catalog.tests.length; i++) { titles[catalog.tests[i].id] = catalog.tests[i].title; }

    loadProfile(profileId).then(function (profile) {
      var problems = root.CertKitCore.validateProfile(profile, catalog);
      if (problems.length) { throw new Error('Profile "' + profileId + '" is invalid: ' + problems.join('; ')); }
      setText(byId('subtitle'), 'Profile: ' + profile.title + ' ' + profile.version +
        (params.label ? '. Device: ' + params.label : ''));
      return root.CertKit.run({
        catalog: catalog,
        media: root.CertKitMedia,
        stage: byId('stage'),
        label: params.label || '',
        runId: params.run || null,
        groupId: params.group || null,
        only: params.only ? params.only.split(',') : null,
        onProgress: function (done, total, id) {
          setText(byId('progress-label'), id + '  ' + (titles[id] || ''));
          setText(byId('progress-count'), done + ' of ' + total + ' tests done');
          byId('progress-fill').style.width = Math.round((100 * done) / total) + '%';
        }
      }).then(function (report) {
        return finish(profile, report, params);
      });
    }).then(null, function (err) {
      fatal(root.CertKit ? root.CertKit.errorText(err) : String(err));
    });
  }

  start();
})(this);
