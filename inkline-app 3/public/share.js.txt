(async function () {
  const token = location.pathname.split('/').pop();
  const box = document.getElementById('canvas');
  try {
    const res = await fetch('/api/public/' + encodeURIComponent(token));
    const json = await res.json();
    if (!res.ok) throw new Error(json.message || 'This link is no longer shared');
    const v = json.visual;
    const spec = Inkline.cleanSpec(v.spec);
    if (!spec) throw new Error('This visual is empty');
    const style = Inkline.makeStyle(v.themeId, v.paletteId, Number(v.scale) || 1);
    document.getElementById('shareName').textContent = json.title;
    document.title = json.title + ' | Inkline';
    box.innerHTML = Inkline.renderSpec(spec, style, {
      title: v.showTitle !== false,
      uid: 'share',
    }).svg;
  } catch (e) {
    box.innerHTML =
      '<div class="hint" style="padding:40px;text-align:center;background:var(--panel)"></div>';
    box.firstChild.textContent = e.message;
  }
})();
