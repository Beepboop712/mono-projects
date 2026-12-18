(function () {
  'use strict';
  const {
    TYPES,
    THEMES,
    PALETTES,
    makeStyle,
    renderSpec,
    fixLevels,
    cleanSpec,
    localVariants,
    esc,
  } = Inkline;
  const $ = (s) => document.querySelector(s);

  /* ---------- state ---------- */
  const uid = () => (Math.random().toString(36).slice(2) + '00000000').slice(0, 10);
  const SEED_TEXT =
    'How a support ticket moves through our team\n\n1. Customer submits a ticket: The portal captures product version, environment and severity.\n2. Triage engineer reviews it: Severity 1 issues go to the on-call engineer within 15 minutes.\n3. Engineer investigates: Reproduce the issue, check logs and consult the knowledge base.\n4. Fix or workaround delivered: The customer gets a patch, a configuration change or a documented workaround.\n5. Ticket closed after confirmation: The customer confirms the result and a satisfaction survey goes out.';
  const META = ['updatedAt', 'shared', 'shareToken'];
  function newDoc(title, text) {
    const d = {
      id: uid(),
      title,
      text,
      variants: [],
      spec: { type: 'cards', title: '', items: [], axes: ['', ''] },
      themeId: 'clean',
      paletteId: 'ocean',
      scale: 1,
      showTitle: true,
      transparent: false,
    };
    const v = text.trim() ? localVariants(text) : null;
    if (v) {
      d.variants = v;
      d.spec = v[0];
    }
    return d;
  }
  function fromServer(sd) {
    const base = newDoc('', '');
    return Object.assign(base, sd.data, {
      id: sd.id,
      title: sd.title,
      updatedAt: sd.updatedAt,
      shared: sd.shared,
      shareToken: sd.shareToken,
    });
  }
  function payload(d) {
    const data = {};
    for (const k in d) if (k !== 'id' && k !== 'title' && !META.includes(k)) data[k] = d[k];
    return { title: String(d.title || 'Untitled').slice(0, 200), data, baseUpdatedAt: d.updatedAt };
  }

  let user = null;
  let state = { docs: [], active: null };
  const dirty = new Set();
  const deleted = new Set();
  let suppress = false;
  let claudeOn = false;
  let flushT = 0;
  let flushing = false;
  let tick = 0;
  const cur = () => state.docs.find((d) => d.id === state.active) || state.docs[0];
  const cacheKey = () => 'inkline.cache.u' + user.id;

  function persist() {
    try {
      localStorage.setItem(
        cacheKey(),
        JSON.stringify({ state, dirty: [...dirty], deleted: [...deleted] }),
      );
    } catch (e) {
      /* storage unavailable */
    }
  }
  function loadCache() {
    try {
      const c = JSON.parse(localStorage.getItem(cacheKey()));
      if (c && c.state && Array.isArray(c.state.docs)) {
        state = c.state;
        (c.dirty || []).forEach((i) => dirty.add(i));
        (c.deleted || []).forEach((i) => deleted.add(i));
      }
    } catch (e) {
      /* ignore corrupt cache */
    }
  }

  /* ---------- API and sync ---------- */
  async function api(method, path, body) {
    let res;
    try {
      res = await fetch(path, {
        method,
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-requested-with': 'inkline' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (e) {
      const err = new Error('You are offline');
      err.offline = true;
      throw err;
    }
    let json = null;
    try {
      json = await res.json();
    } catch (e) {
      /* no body */
    }
    if (!res.ok) {
      const err = new Error((json && json.message) || 'Request failed (' + res.status + ')');
      err.status = res.status;
      err.body = json;
      throw err;
    }
    return json;
  }

  const SYNC_TEXT = {
    saved: 'Saved to your account',
    saving: 'Saving...',
    pending: 'Unsaved changes',
    offline: 'Offline. Changes are kept on this device',
    error: 'Could not save',
  };
  function setSync(kind, detail) {
    const el = $('#sync');
    el.dataset.kind = kind;
    el.textContent = kind === 'error' && detail ? 'Could not save: ' + detail : SYNC_TEXT[kind];
  }
  function markDirty(id) {
    dirty.add(id);
    persist();
    setSync('pending');
    clearTimeout(flushT);
    flushT = setTimeout(flush, 900);
  }
  function save() {
    if (suppress || !user) return;
    const d = cur();
    if (d) markDirty(d.id);
  }

  function handleConflict(local, server) {
    const copy = JSON.parse(JSON.stringify(local));
    Object.assign(copy, {
      id: uid(),
      title: (local.title || 'Untitled') + ' (conflict copy)',
      shared: false,
      shareToken: null,
    });
    delete copy.updatedAt;
    const i = state.docs.indexOf(local);
    state.docs[i] = fromServer(server);
    state.docs.unshift(copy);
    dirty.add(copy.id);
    toast('Changed on another device. Your version was kept as a copy.');
    renderAll();
  }

  async function flush() {
    if (!user || flushing) return;
    flushing = true;
    clearTimeout(flushT);
    setSync('saving');
    let again = false;
    try {
      for (const id of [...deleted]) {
        await api('DELETE', '/api/docs/' + id);
        deleted.delete(id);
        persist();
      }
      for (const id of [...dirty]) {
        const d = state.docs.find((x) => x.id === id);
        dirty.delete(id);
        if (!d) continue;
        try {
          const r = await api('PUT', '/api/docs/' + id, payload(d));
          d.updatedAt = r.doc.updatedAt;
          d.shared = r.doc.shared;
          d.shareToken = r.doc.shareToken;
        } catch (e) {
          if (e.status === 409 && e.body && e.body.server) handleConflict(d, e.body.server);
          else {
            dirty.add(id);
            throw e;
          }
        }
      }
      persist();
      again = dirty.size > 0;
      setSync(again ? 'pending' : 'saved');
    } catch (e) {
      persist();
      if (e.offline) setSync('offline');
      else if (e.status === 401) {
        setSync('offline');
        showAuth('Your session expired. Sign in again.');
      } else setSync('error', e.message);
    } finally {
      flushing = false;
      if (again) flushT = setTimeout(flush, 600);
    }
  }

  async function pull() {
    const r = await api('GET', '/api/docs');
    const remote = new Map(r.docs.map((d) => [d.id, d]));
    const before = state.active;
    let activeChanged = false;
    for (const [id, sd] of remote) {
      if (deleted.has(id)) continue;
      const i = state.docs.findIndex((x) => x.id === id);
      if (i < 0) state.docs.push(fromServer(sd));
      else if (!dirty.has(id) && state.docs[i].updatedAt !== sd.updatedAt) {
        state.docs[i] = fromServer(sd);
        if (id === state.active) activeChanged = true;
      }
    }
    state.docs = state.docs.filter(
      (d) => remote.has(d.id) || dirty.has(d.id) || d.updatedAt === undefined,
    );
    if (!state.docs.some((d) => d.id === state.active))
      state.active = state.docs[0] ? state.docs[0].id : null;
    return activeChanged || before !== state.active;
  }

  async function sync() {
    if (!user || flushing) return;
    try {
      const changed = await pull();
      persist();
      if (changed) loadDoc();
      else drawDocs();
      await flush();
    } catch (e) {
      if (e.offline) setSync('offline');
      else if (e.status === 401) showAuth('Your session expired. Sign in again.');
    }
  }

  /* ---------- sign in ---------- */
  let authMode = 'login';
  function showAuth(msg) {
    const dlg = $('#authDlg');
    $('#authErr').textContent = msg || '';
    if (!dlg.open) dlg.showModal();
    $('#authEmail').focus();
  }
  function setAuthMode(m) {
    authMode = m;
    $('#authTitle').textContent = m === 'login' ? 'Sign in to Inkline' : 'Create your account';
    $('#authSubmit').textContent = m === 'login' ? 'Sign in' : 'Create account';
    $('#authSwitch').textContent =
      m === 'login' ? 'New here? Create an account' : 'Have an account? Sign in';
    $('#authPass').autocomplete = m === 'login' ? 'current-password' : 'new-password';
    $('#authErr').textContent = '';
  }
  async function onLogin(u) {
    user = u;
    try {
      localStorage.setItem('inkline.lastUser', JSON.stringify(u));
    } catch (e) {
      /* ignore */
    }
    state = { docs: [], active: null };
    dirty.clear();
    deleted.clear();
    loadCache();
    try {
      await pull();
    } catch (e) {
      if (!e.offline) throw e;
      setSync('offline');
    }
    if (!state.docs.length) {
      const d = newDoc('Example: support ticket flow', SEED_TEXT);
      state.docs.push(d);
      state.active = d.id;
      dirty.add(d.id);
    }
    if (!state.docs.some((d) => d.id === state.active)) state.active = state.docs[0].id;
    persist();
    $('#userBtn').textContent = u.email;
    loadDoc();
    flush();
    clearInterval(tick);
    tick = setInterval(sync, 30000);
  }
  function endSession() {
    clearInterval(tick);
    clearTimeout(flushT);
    try {
      localStorage.removeItem(cacheKey());
      localStorage.removeItem('inkline.lastUser');
    } catch (e) {
      /* ignore */
    }
    user = null;
    state = { docs: [], active: null };
    dirty.clear();
    deleted.clear();
    $('#text').value = '';
    $('#title').value = '';
    $('#canvas').innerHTML = '';
    $('#userBtn').textContent = 'Account';
  }

  /* ---------- UI ---------- */
  let toastT = 0;
  function toast(m) {
    const t = $('#toast');
    t.textContent = m;
    t.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('show'), 2800);
  }
  const styleOf = (d) => makeStyle(d.themeId, d.paletteId, d.scale);
  function full(d, spec, o) {
    return renderSpec(
      spec || d.spec,
      styleOf(d),
      Object.assign({ title: d.showTitle, transparent: false }, o || {}),
    );
  }

  function drawCanvas() {
    const d = cur();
    try {
      $('#canvas').innerHTML = d.spec.items.length
        ? full(d, null, { uid: 'main' }).svg
        : '<div class="hint" style="padding:40px;text-align:center;background:var(--panel)">Add text on the left and choose Visualize.</div>';
    } catch (e) {
      console.error(e);
      $('#canvas').textContent = 'This layout could not be drawn: ' + e.message;
    }
  }
  function drawVariants() {
    const d = cur(),
      box = $('#variants');
    box.innerHTML = '';
    d.variants.forEach((v, k) => {
      const b = document.createElement('button');
      b.className = 'var' + (JSON.stringify(v) === JSON.stringify(d.spec) ? ' on' : '');
      let svg = '';
      try {
        svg = full(d, v, { uid: 't' + k, title: false }).svg;
      } catch (e) {}
      b.innerHTML = svg + '<span>' + esc(TYPES[v.type]) + '</span>';
      b.onclick = () => {
        d.spec = JSON.parse(JSON.stringify(v));
        refresh(true);
      };
      box.appendChild(b);
    });
    if (!d.variants.length)
      box.innerHTML = '<div class="hint">Variants appear here after you visualize.</div>';
  }
  function drawTypes() {
    const d = cur(),
      box = $('#types');
    box.innerHTML = '';
    Object.keys(TYPES).forEach((t) => {
      const b = document.createElement('button');
      b.className = 'chip' + (d.spec.type === t ? ' on' : '');
      b.textContent = TYPES[t];
      b.onclick = () => {
        d.spec.type = t;
        fixLevels(d.spec);
        refresh(true);
      };
      box.appendChild(b);
    });
  }
  function drawStyleUI() {
    const d = cur();
    const tb = $('#themes');
    tb.innerHTML = '';
    Object.keys(THEMES).forEach((t) => {
      const b = document.createElement('button');
      b.className = 'chip' + (d.themeId === t ? ' on' : '');
      b.textContent = THEMES[t].name;
      b.onclick = () => {
        d.themeId = t;
        refresh(false);
      };
      tb.appendChild(b);
    });
    const pb = $('#palettes');
    pb.innerHTML = '';
    Object.keys(PALETTES).forEach((p) => {
      const b = document.createElement('button');
      b.className = d.paletteId === p ? 'on' : '';
      b.title = p;
      b.setAttribute('aria-label', 'Palette ' + p);
      b.style.setProperty('--a', PALETTES[p][0]);
      b.style.setProperty('--b', PALETTES[p][1]);
      b.onclick = () => {
        d.paletteId = p;
        refresh(false);
      };
      pb.appendChild(b);
    });
    $('#scale').value = d.scale;
    $('#showTitle').checked = d.showTitle;
    $('#transparent').checked = d.transparent;
  }
  function drawEditor() {
    const d = cur(),
      s = d.spec,
      box = $('#items');
    $('#vtitle').value = s.title || '';
    $('#axes').hidden = s.type !== 'matrix';
    $('#axX').value = (s.axes || [])[0] || '';
    $('#axY').value = (s.axes || [])[1] || '';
    box.innerHTML = '';
    s.items.forEach((it, k) => {
      const r = document.createElement('div');
      r.className = 'row';
      r.dataset.k = k;
      const lv = ((s.type === 'tree' || s.type === 'mindmap') && k > 0) || s.type === 'tree';
      r.innerHTML =
        '<span class="n">' +
        (k + 1) +
        '</span><div class="col">' +
        '<input type="text" class="lab" aria-label="Label ' +
        (k + 1) +
        '" value="' +
        esc(it.label) +
        '">' +
        '<textarea class="det" rows="2" aria-label="Detail ' +
        (k + 1) +
        '" placeholder="Detail">' +
        esc(it.detail || '') +
        '</textarea>' +
        (s.type === 'stats'
          ? '<input type="text" class="val" aria-label="Value ' +
            (k + 1) +
            '" placeholder="Value, for example 42%" value="' +
            esc(it.value || '') +
            '">'
          : '') +
        '<div class="tools">' +
        (lv
          ? '<select class="lvl" aria-label="Level"><option value="0">Top level</option><option value="1">Child</option><option value="2">Grandchild</option></select>'
          : '') +
        '<button class="link up">Move up</button><button class="link dn">Move down</button><button class="link danger rm">Remove</button></div></div>';
      if (lv) r.querySelector('.lvl').value = it.level || 0;
      box.appendChild(r);
    });
  }
  function drawSel() {
    const ta = $('#text'),
      n = ta.value
        .slice(ta.selectionStart, ta.selectionEnd)
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
    $('#selInfo').textContent =
      n >= 4
        ? 'Selected ' + n + ' words. Visualize will use only the selection.'
        : 'Visualizes the whole text. Select a passage to visualize only that.';
  }
  function drawDocs() {
    const sel = $('#docs');
    sel.innerHTML = state.docs
      .map((d) => '<option value="' + d.id + '">' + esc(d.title || 'Untitled') + '</option>')
      .join('');
    sel.value = state.active;
  }
  function refresh(editor) {
    drawCanvas();
    drawVariants();
    drawTypes();
    drawStyleUI();
    if (editor) drawEditor();
    save();
  }
  function loadDoc() {
    const d = cur();
    if (!d) return;
    suppress = true;
    try {
      $('#title').value = d.title;
      $('#text').value = d.text;
      drawDocs();
      drawSel();
      refresh(true);
    } finally {
      suppress = false;
    }
  }
  const renderAll = loadDoc;

  /* events */
  $('#title').addEventListener('input', (e) => {
    cur().title = e.target.value;
    drawDocs();
    save();
  });
  $('#text').addEventListener('input', (e) => {
    cur().text = e.target.value;
    save();
    drawSel();
  });
  ['select', 'keyup', 'mouseup', 'touchend'].forEach((ev) =>
    $('#text').addEventListener(ev, drawSel),
  );
  $('#docs').onchange = (e) => {
    state.active = e.target.value;
    loadDoc();
  };
  $('#newDoc').onclick = () => {
    const d = newDoc('Untitled', '');
    d.variants = [];
    state.docs.unshift(d);
    state.active = d.id;
    loadDoc();
    markDirty(d.id);
    $('#text').focus();
  };
  let delArm = 0;
  $('#delDoc').onclick = function () {
    if (!delArm) {
      delArm = 1;
      this.textContent = 'Confirm delete';
      setTimeout(() => {
        delArm = 0;
        this.textContent = 'Delete';
      }, 3000);
      return;
    }
    delArm = 0;
    this.textContent = 'Delete';
    const gone = state.active;
    if (state.docs.find((d) => d.id === gone && d.updatedAt !== undefined)) deleted.add(gone);
    dirty.delete(gone);
    state.docs = state.docs.filter((d) => d.id !== gone);
    if (!state.docs.length) {
      const n = newDoc('Untitled', '');
      state.docs = [n];
      dirty.add(n.id);
    }
    state.active = state.docs[0].id;
    persist();
    loadDoc();
    clearTimeout(flushT);
    flushT = setTimeout(flush, 300);
  };
  $('#scale').oninput = (e) => {
    cur().scale = parseFloat(e.target.value);
    drawCanvas();
    drawVariants();
    save();
  };
  $('#showTitle').onchange = (e) => {
    cur().showTitle = e.target.checked;
    drawCanvas();
    save();
  };
  $('#transparent').onchange = (e) => {
    cur().transparent = e.target.checked;
    save();
  };
  $('#vtitle').addEventListener('input', (e) => {
    cur().spec.title = e.target.value;
    drawCanvas();
    save();
  });
  $('#axX').addEventListener('input', (e) => {
    const s = cur().spec;
    s.axes = [e.target.value, (s.axes || [])[1] || ''];
    drawCanvas();
    save();
  });
  $('#axY').addEventListener('input', (e) => {
    const s = cur().spec;
    s.axes = [(s.axes || [])[0] || '', e.target.value];
    drawCanvas();
    save();
  });
  $('#addItem').onclick = () => {
    const s = cur().spec;
    s.items.push({
      label: 'New item',
      detail: '',
      level: s.type === 'tree' || s.type === 'mindmap' ? 1 : 0,
      value: '',
    });
    fixLevels(s);
    refresh(true);
    const r = $('#items').lastElementChild;
    if (r) r.querySelector('.lab').select();
  };
  $('#items').addEventListener('input', (e) => {
    const r = e.target.closest('.row');
    if (!r) return;
    const it = cur().spec.items[+r.dataset.k],
      c = e.target.classList;
    if (c.contains('lab')) it.label = e.target.value;
    else if (c.contains('det')) it.detail = e.target.value;
    else if (c.contains('val')) it.value = e.target.value;
    else if (c.contains('lvl')) {
      it.level = +e.target.value;
      fixLevels(cur().spec);
      drawCanvas();
      drawEditor();
      save();
      return;
    }
    drawCanvas();
    save();
  });
  $('#items').addEventListener('click', (e) => {
    const r = e.target.closest('.row');
    if (!r) return;
    const s = cur().spec,
      k = +r.dataset.k,
      c = e.target.classList;
    if (c.contains('rm')) {
      if (s.items.length > 1) s.items.splice(k, 1);
      else return toast('Keep at least one item');
    } else if (c.contains('up') && k > 0)
      [s.items[k - 1], s.items[k]] = [s.items[k], s.items[k - 1]];
    else if (c.contains('dn') && k < s.items.length - 1)
      [s.items[k + 1], s.items[k]] = [s.items[k], s.items[k + 1]];
    else return;
    fixLevels(s);
    refresh(true);
  });
  $('#canvas').addEventListener('click', (e) => {
    const g = e.target.closest('[data-i]');
    if (!g) return;
    const r = $('#items').querySelector('.row[data-k="' + g.dataset.i + '"]');
    if (!r) return;
    r.scrollIntoView({ block: 'center', behavior: 'smooth' });
    r.classList.add('flash');
    setTimeout(() => r.classList.remove('flash'), 1400);
    r.querySelector('.lab').focus({ preventScroll: true });
  });

  /* generate */
  let busy = false;
  function setBusy(b, msg) {
    busy = b;
    $('#genClaude').disabled = b;
    $('#genLocal').disabled = b;
    $('#status').textContent = msg || '';
  }
  async function generate(useClaude) {
    if (busy) return;
    const d = cur(),
      ta = $('#text');
    const selTxt = ta.value.slice(ta.selectionStart, ta.selectionEnd).trim();
    const src = selTxt.split(/\s+/).length >= 4 ? selTxt : ta.value.trim();
    if (!src) return toast('Add some text first');
    let specs = null,
      note = '';
    if (useClaude) {
      if (!claudeOn) toast('Claude is not set up on this server. Using the quick layout.');
      else {
        setBusy(true, 'Claude is reading your text...');
        try {
          specs = await askClaude(src);
          note = 'Made with Claude';
        } catch (err) {
          toast(
            (err && err.message ? err.message : 'Claude could not finish') +
              '. Using the quick layout.',
          );
        }
      }
    }
    if (!specs) {
      specs = localVariants(src);
      note = specs ? 'Made with the quick layout engine' : '';
    }
    setBusy(false, note);
    if (!specs) return toast('Could not find anything to lay out in that text');
    d.variants = specs;
    d.spec = JSON.parse(JSON.stringify(specs[0]));
    refresh(true);
  }
  $('#genClaude').onclick = () => generate(true);
  $('#genLocal').onclick = () => generate(false);
  $('#text').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      generate(true);
    }
  });

  /* export */
  function slug() {
    return (
      (cur().spec.title || cur().title || 'visual')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 50) || 'visual'
    );
  }
  function exportSvg() {
    const d = cur(),
      r = full(d, null, { uid: 'x', transparent: d.transparent });
    return r.svg;
  }
  async function exportPng() {
    const d = cur(),
      r = full(d, null, { uid: 'x', transparent: d.transparent });
    const img = new Image();
    await new Promise((ok, no) => {
      img.onload = ok;
      img.onerror = () => no(new Error('render'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg);
    });
    const k = 2,
      cv = document.createElement('canvas');
    cv.width = r.w * k;
    cv.height = r.h * k;
    const ctx = cv.getContext('2d');
    ctx.scale(k, k);
    ctx.drawImage(img, 0, 0, r.w, r.h);
    return new Promise((ok, no) =>
      cv.toBlob((b) => (b ? ok(b) : no(new Error('encode'))), 'image/png'),
    );
  }
  function saveFile(name, data) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: 'image/svg+xml' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Saved ' + name);
  }
  $('#savePng').onclick = async () => {
    try {
      await saveFile(slug() + '.png', await exportPng());
    } catch (e) {
      toast('Could not render the image');
    }
  };
  $('#saveSvg').onclick = () => saveFile(slug() + '.svg', exportSvg());
  $('#copyImg').onclick = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': exportPng() })]);
      toast('Image copied');
    } catch (e) {
      toast('Copy was blocked here. Use Save PNG instead.');
    }
  };

  /* ---------- Claude (server side) ---------- */
  async function askClaude(src) {
    const r = await api('POST', '/api/generate', { text: src.slice(0, 12000) });
    const arr = (r.visuals || []).map(cleanSpec).filter(Boolean);
    if (!arr.length) throw new Error('Claude returned no usable visuals');
    return arr.slice(0, 3);
  }

  /* ---------- theme ---------- */
  function applyTheme(v) {
    const root = document.documentElement;
    if (v === 'light' || v === 'dark') root.setAttribute('data-theme', v);
    else root.removeAttribute('data-theme');
    try {
      localStorage.setItem('inkline.theme', v || 'system');
    } catch (e) {
      /* ignore */
    }
  }

  /* ---------- dialogs ---------- */
  $('#authSwitch').onclick = () => setAuthMode(authMode === 'login' ? 'register' : 'login');
  $('#authDlg').addEventListener('cancel', (e) => e.preventDefault());
  $('#authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#authSubmit');
    btn.disabled = true;
    $('#authErr').textContent = '';
    try {
      const r = await api('POST', '/api/auth/' + authMode, {
        email: $('#authEmail').value.trim(),
        password: $('#authPass').value,
      });
      $('#authPass').value = '';
      $('#authDlg').close();
      await onLogin(r.user);
    } catch (err) {
      $('#authErr').textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  const shareDlg = $('#shareDlg');
  $('#shareBtn').onclick = async () => {
    const d = cur();
    if (!d) return;
    $('#shareUrl').value = '';
    $('#shareMsg').textContent = 'Creating link...';
    shareDlg.showModal();
    try {
      await flush();
      const r = await api('POST', '/api/docs/' + d.id + '/share');
      d.shared = true;
      d.shareToken = r.token;
      persist();
      $('#shareUrl').value = location.origin + '/s/' + r.token;
      $('#shareMsg').textContent =
        'Anyone with this link can see the visual. Your source text stays private.';
    } catch (err) {
      $('#shareMsg').textContent = err.message;
    }
  };
  $('#shareCopy').onclick = async () => {
    const el = $('#shareUrl');
    el.select();
    try {
      await navigator.clipboard.writeText(el.value);
      toast('Link copied');
    } catch (e) {
      toast('Press Ctrl+C to copy the selected link');
    }
  };
  $('#shareStop').onclick = async () => {
    const d = cur();
    try {
      await api('DELETE', '/api/docs/' + d.id + '/share');
      d.shared = false;
      d.shareToken = null;
      persist();
      shareDlg.close();
      toast('Link turned off');
    } catch (err) {
      $('#shareMsg').textContent = err.message;
    }
  };
  document
    .querySelectorAll('[data-close]')
    .forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

  const setDlg = $('#setDlg');
  function drawUsage() {
    const counts = {};
    let shared = 0;
    state.docs.forEach((d) => {
      const t = d.spec && d.spec.type;
      if (t) counts[t] = (counts[t] || 0) + 1;
      if (d.shared) shared++;
    });
    const max = Math.max(1, ...Object.values(counts));
    $('#usage').innerHTML =
      Object.keys(counts)
        .sort((a, b) => counts[b] - counts[a])
        .map(
          (t) =>
            '<div class="ubar"><span>' +
            esc(TYPES[t]) +
            '</span><i style="width:' +
            (counts[t] / max) * 100 +
            '%"></i><b>' +
            counts[t] +
            '</b></div>',
        )
        .join('') || '<div class="hint">No documents yet.</div>';
    $('#usageSum').textContent = state.docs.length + ' documents, ' + shared + ' shared';
  }
  $('#userBtn').onclick = () => {
    if (!user) return;
    $('#setEmail').textContent = user.email;
    let t = 'system';
    try {
      t = localStorage.getItem('inkline.theme') || 'system';
    } catch (e) {
      /* ignore */
    }
    $('#themeSel').value = t;
    $('#delPass').value = '';
    $('#delErr').textContent = '';
    drawUsage();
    setDlg.showModal();
  };
  $('#themeSel').onchange = (e) => applyTheme(e.target.value);
  $('#logoutBtn').onclick = async () => {
    setDlg.close();
    try {
      await flush();
      await api('POST', '/api/auth/logout', {});
    } catch (e) {
      /* sign out anyway */
    }
    endSession();
    showAuth();
    setAuthMode('login');
  };
  $('#delAccount').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('DELETE', '/api/auth/me', { password: $('#delPass').value });
      setDlg.close();
      endSession();
      setAuthMode('register');
      showAuth('Your account and documents were deleted.');
    } catch (err) {
      $('#delErr').textContent = err.message;
    }
  });

  window.addEventListener('online', () => sync());
  window.addEventListener('offline', () => user && setSync('offline'));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) sync();
  });

  /* ---------- boot ---------- */
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  try {
    applyTheme(localStorage.getItem('inkline.theme') || 'system');
  } catch (e) {
    /* ignore */
  }
  if (document.fonts && document.fonts.ready)
    document.fonts.ready.then(() => {
      if (user) {
        drawCanvas();
        drawVariants();
      }
    });
  (async () => {
    setAuthMode('login');
    try {
      claudeOn = (await api('GET', '/api/generate/status')).claude;
    } catch (e) {
      /* offline */
    }
    $('#genClaude').title = claudeOn
      ? 'Use Claude to choose the best layouts (Ctrl+Enter)'
      : 'Claude is not set up on this server';
    $('#status').textContent = claudeOn
      ? ''
      : 'Claude is not set up on this server. Quick layout still works.';
    try {
      const me = await api('GET', '/api/auth/session');
      if (!me.user) return showAuth();
      await onLogin(me.user);
    } catch (e) {
      if (e.offline) {
        let last = null;
        try {
          last = JSON.parse(localStorage.getItem('inkline.lastUser'));
        } catch (x) {
          /* ignore */
        }
        if (last) {
          user = last;
          loadCache();
          $('#userBtn').textContent = last.email;
          if (state.docs.length) {
            setSync('offline');
            loadDoc();
            return;
          }
          user = null;
        }
      }
      showAuth();
    }
  })();
})();
