/* The child, the hatchling, the camera and the controls. */
(function (root) {
  'use strict';
  var H = root.H, W = H.W, THREE = root.THREE, clamp = H.clamp, lerp = H.lerp, flat = H.flatMat;
  var EAST = Math.max.apply(null, root.H.W.ISLES.map(function (I) { return I.cx; })), WEST = Math.min.apply(null, root.H.W.ISLES.map(function (I) { return I.cx; }));      // the middles of the isles furthest east and west

  var RUN = 6.6, CLIMB = 2.5, GRAV = 24, JUMP = 8.2;
  var GLIDE_FALL = 1.8, GLIDE_FWD = 7.2;          // gliding: 4 m forward for every 1 m down
  var CLIMB_COST = 13, GLIDE_COST = 6, REST_GAIN = 40;
  var STEEP = 0.9;                                 // slope (rise over run) that needs climbing

  /* ---------- controls ---------- */
  var inp = H.input = {
    keys: {}, moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, actPressed: false,
    camDX: 0, camDY: 0, zoom: 0, stickX: 0, stickY: 0, touchJump: false
  };

  function typing() {
    var a = document.activeElement;
    return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  }

  H.initInput = function (canvas) {
    root.addEventListener('keydown', function (e) {
      if (typing() || e.metaKey || e.ctrlKey || e.altKey) return;
      var k = e.code;
      if (!inp.keys[k]) {
        if (k === 'Space') inp.jumpPressed = true;
        if (k === 'KeyE') inp.actPressed = true;
        if (H.onKey) H.onKey(k);
      }
      inp.keys[k] = true;
      if (k === 'Space' || k.indexOf('Arrow') === 0) e.preventDefault();
    });
    root.addEventListener('keyup', function (e) { inp.keys[e.code] = false; });
    root.addEventListener('blur', function () { inp.keys = {}; inp.touchJump = false; inp.stickX = inp.stickY = 0; });

    /* Dragging the view turns the camera. A press that barely moves is a tap. */
    var ptrs = {};
    canvas.addEventListener('pointerdown', function (e) {
      if (document.activeElement && document.activeElement.blur && document.activeElement !== document.body) document.activeElement.blur();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* not fatal */ }
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, moved: 0 };
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = ptrs[e.pointerId];
      if (!p) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
      inp.camDX += dx; inp.camDY += dy;
    });
    function up(e) {
      var p = ptrs[e.pointerId];
      delete ptrs[e.pointerId];
      if (p && p.moved < 9 && e.type === 'pointerup' && H.onTap) H.onTap(e.clientX, e.clientY);
    }
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) { inp.zoom += e.deltaY; e.preventDefault(); }, { passive: false });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    /* Touch: a thumb stick, a jump button to hold for gliding, and a use button. */
    var stick = document.getElementById('stick'), knob = document.getElementById('stick-knob'), sid = null;
    function stickMove(e) {
      var r = stick.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      var m = Math.hypot(dx, dy), lim = 44;
      if (m > lim) { dx *= lim / m; dy *= lim / m; }
      inp.stickX = dx / lim; inp.stickY = -dy / lim;
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    function stickEnd(e) {
      if (e.pointerId !== sid) return;
      sid = null; inp.stickX = inp.stickY = 0; knob.style.transform = '';
    }
    stick.addEventListener('pointerdown', function (e) { sid = e.pointerId; try { stick.setPointerCapture(sid); } catch (err) { /* fine */ } stickMove(e); e.preventDefault(); });
    stick.addEventListener('pointermove', function (e) { if (e.pointerId === sid) stickMove(e); });
    stick.addEventListener('pointerup', stickEnd);
    stick.addEventListener('pointercancel', stickEnd);
    var tj = document.getElementById('t-jump'), ta = document.getElementById('t-act');
    tj.addEventListener('pointerdown', function (e) { inp.touchJump = true; inp.jumpPressed = true; e.preventDefault(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { tj.addEventListener(n, function () { inp.touchJump = false; }); });
    ta.addEventListener('pointerdown', function (e) { inp.actPressed = true; e.preventDefault(); });
  };

  H.readInput = function () {
    var k = inp.keys, x = inp.stickX, y = inp.stickY;
    if (k.KeyW) y += 1;
    if (k.KeyS) y -= 1;
    if (k.KeyD) x += 1;
    if (k.KeyA) x -= 1;
    var m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    inp.moveX = x; inp.moveY = y;
    inp.jumpHeld = !!k.Space || inp.touchJump;
  };

  H.endInput = function () {
    inp.jumpPressed = false; inp.actPressed = false;
    inp.camDX = inp.camDY = 0; inp.zoom = 0;
  };

  /* ---------- models (both face local +z) ---------- */
  function buildPlayer() {
    var g = new THREE.Group(), body = new THREE.Group();
    g.add(body);
    var tunic = flat(0x2c5f8a), tunicDark = flat(0x1f4566), cloak = flat(0xd9a235, { side: THREE.DoubleSide }), cloakDark = flat(0xa87722);
    var skin = flat(0xf0c8a2), hair = flat(0x7a4a2e), boot = flat(0x4a3024), belt = flat(0x5a3a26), gold = flat(0xe2c27a), pack = flat(0x7a5236);
    function add(mesh, x, y, z) { mesh.position.set(x, y, z); mesh.castShadow = true; body.add(mesh); return mesh; }
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, 0.5, 10), tunic), 0, 0.68, 0);              // chest
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.31, 0.18, 10), tunicDark), 0, 0.37, 0);          // skirt of the tunic
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.262, 0.07, 10), belt), 0, 0.47, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.03), gold), 0, 0.47, 0.262);                    // buckle
    add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), skin), 0, 1.1, 0);                            // head
    var cap = add(new THREE.Mesh(new THREE.SphereGeometry(0.218, 12, 7, 0, H.TAU, 0, Math.PI * 0.52), hair), 0, 1.13, -0.01);
    cap.rotation.x = -0.24;
    add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 5), hair), -0.09, 1.215, 0.14);                  // fringe
    add(new THREE.Mesh(new THREE.SphereGeometry(0.08, 7, 5), hair), 0.02, 1.235, 0.15);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 5), hair), 0.11, 1.205, 0.13);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 7, 5), hair), 0, 1.07, -0.2);                         // a tuft at the back
    var eyeMat = new THREE.MeshBasicMaterial({ color: 0x23232b });
    add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), eyeMat), 0.078, 1.11, 0.185);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), eyeMat), -0.078, 1.11, 0.185);
    var collar = add(new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.075, 6, 12), cloak), 0, 0.93, 0);     // the hood, pushed back
    collar.rotation.x = Math.PI / 2;
    add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), cloakDark), 0, 0.96, -0.2).scale.set(1.2, 0.8, 0.8);
    /* A short cloak that swings out behind when running or gliding. */
    var capeGeo = new THREE.BufferGeometry();
    capeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      -0.19, 0, 0, 0.19, 0, 0, -0.26, -0.32, -0.07,
      0.19, 0, 0, 0.26, -0.32, -0.07, -0.26, -0.32, -0.07,
      -0.26, -0.32, -0.07, 0.26, -0.32, -0.07, -0.3, -0.66, -0.04,
      0.26, -0.32, -0.07, 0.3, -0.66, -0.04, -0.3, -0.66, -0.04
    ]), 3));
    capeGeo.computeVertexNormals();
    var cape = new THREE.Group();
    cape.position.set(0, 0.9, -0.17);
    var capeMesh = new THREE.Mesh(capeGeo, cloak);
    capeMesh.castShadow = true;
    cape.add(capeMesh); body.add(cape);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.2, 0.1), pack), -0.27, 0.5, 0.02);                    // satchel
    /* A limb hangs from its pivot; its end is a boot or a hand. */
    function limb(w, h, d, mat, x, y, endMat, end) {
      var pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.y = -h / 2; m.castShadow = true;
      var tip = new THREE.Mesh(new THREE.BoxGeometry(end[0], end[1], end[2]), endMat);
      tip.position.set(0, -h - end[1] / 2 + 0.02, end[3]); tip.castShadow = true;
      pivot.add(m); pivot.add(tip); body.add(pivot);
      return pivot;
    }
    var legL = limb(0.115, 0.22, 0.13, tunicDark, -0.1, 0.4, boot, [0.13, 0.18, 0.2, 0.03]);
    var legR = limb(0.115, 0.22, 0.13, tunicDark, 0.1, 0.4, boot, [0.13, 0.18, 0.2, 0.03]);
    var armL = limb(0.085, 0.3, 0.1, tunic, -0.27, 0.88, skin, [0.085, 0.085, 0.09, 0]);
    var armR = limb(0.085, 0.3, 0.1, tunic, 0.27, 0.88, skin, [0.085, 0.085, 0.09, 0]);
    /* The sail-leaf: held overhead to glide. */
    var leaf = new THREE.Group();
    var blade = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 2), flat(0x64b848, { side: THREE.DoubleSide }));
    blade.scale.set(1.3, 0.05, 0.85); blade.castShadow = true;
    var rib = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.05, 0.07), flat(0x3a8032));
    rib.position.y = 0.04;
    var vein = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.5), flat(0x3a8032));
    vein.position.y = 0.04;
    leaf.add(blade); leaf.add(rib); leaf.add(vein); leaf.position.y = 1.8; leaf.visible = false;
    body.add(leaf);
    var hat = new THREE.Group();                 // where a hat sits: the middle of the head
    hat.position.set(0, 1.1, 0);
    body.add(hat);
    return { group: g, body: body, legL: legL, legR: legR, armL: armL, armR: armR, leaf: leaf, cape: cape, hat: hat, mats: { cloak: cloak, cloakDark: cloakDark } };
  }

  function buildDragon() {
    var g = new THREE.Group(), inner = new THREE.Group();
    g.add(inner);
    var skin = flat(0xf2703f), skinDark = flat(0xc9502c), bellyM = flat(0xffd9a0), hornM = flat(0xfff3d6);
    var wingM = flat(0x2bb6a6, { side: THREE.DoubleSide }), wingDark = flat(0x1f8f8a, { side: THREE.DoubleSide });
    var white = new THREE.MeshBasicMaterial({ color: 0xffffff }), black = new THREE.MeshBasicMaterial({ color: 0x1a1a22 });
    function add(parent, mesh, x, y, z) { mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh; }
    add(inner, new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), skin), 0, 0, 0).scale.set(0.9, 0.85, 1.2);
    add(inner, new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 7), bellyM), 0, -0.09, 0.05).scale.set(0.85, 0.7, 1.15);
    add(inner, new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), skin), 0, 0.12, 0.27);                 // neck
    var head = new THREE.Group();
    head.position.set(0, 0.24, 0.42);
    inner.add(head);
    add(head, new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), skin), 0, 0, 0);
    add(head, new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.24), skin), 0, -0.04, 0.26);               // snout
    add(head, new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.2), bellyM), 0, -0.125, 0.24);            // jaw
    [-1, 1].forEach(function (s) {
      add(head, new THREE.Mesh(new THREE.SphereGeometry(0.078, 8, 6), white), s * 0.125, 0.07, 0.17);
      add(head, new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), black), s * 0.14, 0.07, 0.235);
      add(head, new THREE.Mesh(new THREE.SphereGeometry(0.016, 5, 4), white), s * 0.15, 0.095, 0.27);      // a glint in the eye
      add(head, new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 5), hornM), s * 0.11, 0.24, -0.08).rotation.x = -0.55;
      add(head, new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 4), hornM), s * 0.2, 0.02, -0.02).rotation.z = -s * 1.2;
      add(head, new THREE.Mesh(new THREE.SphereGeometry(0.014, 4, 3), black), s * 0.05, 0, 0.385);         // nostril
      add(inner, new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 5), skinDark), s * 0.16, -0.24, 0.14);  // feet
      add(inner, new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 5), skinDark), s * 0.16, -0.24, -0.14);
    });
    /* Each wing is three panels of membrane between its fingers. */
    function wing(s) {
      var pivot = new THREE.Group();
      pivot.position.set(s * 0.2, 0.17, 0.02);
      function panel(pts, mat) {
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
        geo.computeVertexNormals();
        var m = new THREE.Mesh(geo, mat);
        m.castShadow = true;
        pivot.add(m);
      }
      panel([0, 0, 0, s * 0.72, 0.24, 0.02, s * 0.68, 0.04, -0.36], wingM);
      panel([0, 0, 0, s * 0.68, 0.04, -0.36, s * 0.44, -0.03, -0.6], wingDark);
      panel([0, 0, 0, s * 0.44, -0.03, -0.6, s * 0.08, 0, -0.44], wingM);
      inner.add(pivot);
      return pivot;
    }
    var wingL = wing(-1), wingR = wing(1);
    var tail = new THREE.Group();
    tail.position.set(0, -0.02, -0.3);
    inner.add(tail);
    add(tail, new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 7), skin), 0, 0, -0.17).rotation.x = -Math.PI / 2;
    add(tail, new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.34, 6), skin), 0, 0.02, -0.5).rotation.x = -Math.PI / 2;
    add(tail, new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), wingM), 0, 0.03, -0.72).scale.set(1.2, 0.35, 1.5);   // spade tip
    /* Back plates: one per den. The five down the middle are Meadow Isle's and take the colour of each scale earned.
       Cinder Isle's grow in beside them, a pair for each scale, once it is earned. */
    var plates = [], i, p, side;
    for (i = 0; i < 5; i++) {
      p = add(inner, new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.1), flat(0xb5623f)), 0, 0.27 - i * 0.016, 0.17 - i * 0.105);
      p.rotation.y = Math.PI / 4;
      plates.push({ mat: p.material, parts: null });
    }
    for (i = 0; i < 5; i++) {
      side = { mat: flat(0xb5623f), parts: [] };
      [-1, 1].forEach(function (sx) {
        p = add(inner, new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.07), side.mat), sx * 0.09, 0.228 - i * 0.012, 0.17 - i * 0.105);
        p.rotation.y = Math.PI / 4; p.visible = false;
        side.parts.push(p);
      });
      plates.push(side);
    }
    /* Lantern Wood's scales are a row of small lights down the tail, one for each scale earned. */
    for (i = 0; i < 5; i++) {
      side = { mat: flat(0xb5623f), parts: [] };
      p = add(tail, new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), side.mat), 0, 0.085 - i * 0.012, -0.06 - i * 0.11);
      p.visible = false;
      side.parts.push(p);
      plates.push(side);
    }
    /* The scales of Saffron Sands are golden studs along the front edge of each wing, a pair for each scale earned. */
    for (i = 0; i < 5; i++) {
      side = { mat: flat(0xb5623f), parts: [] };
      [[wingL, -1], [wingR, 1]].forEach(function (w) {
        var f = 0.3 + i * 0.14;
        p = add(w[0], new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), side.mat), w[1] * 0.72 * f, 0.24 * f + 0.02, 0.02 * f + 0.015);
        p.visible = false;
        side.parts.push(p);
      });
      plates.push(side);
    }
    /* Jade Jungle's scales are a crest of small spines down the back of its head, one for each scale earned. */
    for (i = 0; i < 5; i++) {
      side = { mat: flat(0xb5623f), parts: [] };
      p = add(head, new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.13 - i * 0.012, 4), side.mat), 0, 0.245 - i * 0.03, 0.06 - i * 0.075);
      p.rotation.x = -0.35 - i * 0.22; p.visible = false;
      side.parts.push(p);
      plates.push(side);
    }
    /* Frostfell's scales are small crystals of ice in a second row down each flank, a pair for each scale earned. */
    for (i = 0; i < 5; i++) {
      side = { mat: flat(0xb5623f), parts: [] };
      [-1, 1].forEach(function (sx) {
        p = add(inner, new THREE.Mesh(new THREE.OctahedronGeometry(0.04, 0), side.mat), sx * 0.155, 0.17 - i * 0.012, 0.17 - i * 0.105);
        p.scale.set(0.8, 1.5, 0.8); p.visible = false;
        side.parts.push(p);
      });
      plates.push(side);
    }
    /* Longstrand's scales are pearls along the middle finger of each wing, a pair for each scale earned. */
    for (i = 0; i < 5; i++) {
      side = { mat: flat(0xb5623f), parts: [] };
      [[wingL, -1], [wingR, 1]].forEach(function (w) {
        var f = 0.32 + i * 0.14;
        p = add(w[0], new THREE.Mesh(new THREE.SphereGeometry(0.034, 6, 5), side.mat), w[1] * 0.68 * f, 0.04 * f + 0.022, -0.36 * f);
        p.visible = false;
        side.parts.push(p);
      });
      plates.push(side);
    }
    /* The scales of Patchwork Downs are small leaves in pairs down the sides of its tail, a pair for each scale earned. */
    for (i = 0; i < 5; i++) {
      side = { mat: flat(0xb5623f), parts: [] };
      [-1, 1].forEach(function (sx) {
        p = add(tail, new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 4), side.mat), sx * (0.075 - i * 0.008), 0.03 - i * 0.008, -0.11 - i * 0.11);
        p.rotation.z = -sx * 1.25; p.visible = false;
        side.parts.push(p);
      });
      plates.push(side);
    }
    /* The scales of Cairn Moor are flat stones stacked in a little cairn on the spade of its tail, one for each scale earned. */
    for (i = 0; i < 5; i++) {
      side = { mat: flat(0xb5623f), parts: [], pile: true };
      p = add(tail, new THREE.Mesh(new THREE.CylinderGeometry(0.05 - i * 0.005, 0.056 - i * 0.005, 0.024, 6), side.mat), 0, 0.064 + i * 0.027, -0.72);
      p.rotation.y = i * 0.9; p.visible = false;
      side.parts.push(p);
      plates.push(side);
    }
    /* The ember in its chest, which lights the ground around it at dusk. */
    var ember = H.halo(0xff8a3d, 2.4, 0.5, true);
    ember.position.set(0, 0, 0.12);
    inner.add(ember);
    return { group: g, inner: inner, head: head, wingL: wingL, wingR: wingR, tail: tail, plates: plates, ember: ember, wingMats: [wingM, wingDark] };
  }

  /* When a tree or a cliff hides the child or the hatchling, a dark shape shows through, so nobody gets lost.
     Each visible part marks the stencil; the dark copy draws only where it is behind something and unmarked. */
  var ghostMat = null;
  function addGhost(group) {
    if (!H.renderer.capabilities.isWebGL2) return;
    ghostMat = ghostMat || new THREE.MeshBasicMaterial({
      color: 0x101826, transparent: true, opacity: 0.62, depthFunc: THREE.GreaterDepth, depthWrite: false,
      stencilWrite: true, stencilFunc: THREE.NotEqualStencilFunc, stencilRef: 1
    });
    var meshes = [];
    group.traverse(function (o) { if (o.isMesh) meshes.push(o); });
    meshes.forEach(function (m) {
      m.material.stencilWrite = true; m.material.stencilRef = 1;
      m.material.stencilFunc = THREE.AlwaysStencilFunc; m.material.stencilZPass = THREE.ReplaceStencilOp;
      m.geometry.computeBoundingSphere();
      if (m.geometry.boundingSphere.radius * Math.max(m.scale.x, m.scale.y, m.scale.z) < 0.09) return;      // too small to be missed from a dark shape: plates, studs and eyes
      var g = new THREE.Mesh(m.geometry, ghostMat);
      g.renderOrder = 30;
      m.add(g);
    });
  }

  var MEDAL_HEX = { bronze: 0xcf8a4f, silver: 0xe1e8ee, gold: 0xffd24a };

  H.initActors = function () {
    var pm = buildPlayer(), dm = buildDragon();
    H.scene.add(pm.group); H.scene.add(dm.group);
    addGhost(pm.group); addGhost(dm.group);
    pm.blob = new THREE.Mesh(H.blobGeo, H.blobMat); dm.blob = new THREE.Mesh(H.blobGeo, H.blobMat);
    pm.blob.renderOrder = dm.blob.renderOrder = 1;
    H.scene.add(pm.blob); H.scene.add(dm.blob);
    var sx = W.START.x, sz = W.START.z;
    H.player = {
      x: sx, y: W.groundAt(sx, sz), z: sz, vx: 0, vy: 0, vz: 0, facing: Math.PI,
      onGround: true, gliding: false, climbing: false, sliding: false, frozen: true, dunk: false,
      stamina: 100, staminaMax: 100, rest: 1, airT: 0, speed: 0, phase: 0, bridge: null,
      safe: { x: sx, z: sz }, safeT: 0, parts: pm
    };
    var d = H.dragon = {
      pos: new THREE.Vector3(sx + 0.8, W.groundAt(sx, sz) + 1.6, sz), target: new THREE.Vector3(), look: null,
      yaw: Math.PI, mode: 'follow', parts: dm, group: dm.group, size: 0.9,
      resting: false, rest: 0,                                                       // sitting still with folded wings (on its perch at the nest), and how far into that pose it is
      fire: { halo: 0xff8a3d, light: 0xff9a4a, trail: 0xff9a4a, glow: 0.5 },       // the colour of its fire: the traders sell others
      puff: 2,                                                                       // seconds until it next snorts a little flame
      script: function (target, look) { d.mode = 'script'; d.resting = false; d.target.copy(target); d.look = look ? look.clone() : null; },
      follow: function () { d.mode = 'follow'; d.resting = false; d.look = null; },
      show: function (on) { dm.group.visible = on; },
      setSize: function (s) { d.size = s; dm.group.scale.setScalar(s); },
      /* After the Gathering its wings are gold: it is a hatchling no longer. */
      setGrown: function (on) { dm.wingMats[0].color.setHex(on ? 0xffc93d : 0x2bb6a6); dm.wingMats[1].color.setHex(on ? 0xe0902a : 0x1f8f8a); },
      setPlates: function (medals) {
        dm.plates.forEach(function (p, i) {
          p.mat.color.setHex(MEDAL_HEX[medals[i]] || 0xb5623f);
          if (p.parts) p.parts.forEach(function (m) { m.visible = !!medals[i]; });
        });
        var stacked = 0;                                            // the stones of the cairn on its tail lie on each other, whichever were earned first
        dm.plates.forEach(function (p) { if (p.pile && p.parts[0].visible) p.parts[0].position.y = 0.064 + 0.027 * stacked++; });
      }
    };
    d.setSize(0.9);
    var c = H.cam = {
      yaw: 0, pitch: 0.36, dist: 9.5, idle: 9, k: 1, tw: null,
      target: new THREE.Vector3(sx, H.player.y + 1.45, sz), ovPos: new THREE.Vector3(0, 74, 168), ovLook: new THREE.Vector3(0, 6, 0),
      shakeAmt: 0, shakeT: 0, shakeDur: 1,
      /* Move the camera to a fixed shot (a den, a cutscene), or hand it back to the player. */
      setOverride: function (pos, look, dur) {
        var p0 = c.k > 0.01 ? c.ovPos.clone() : null, l0 = p0 ? c.ovLook.clone() : null, k0 = c.k, p1 = pos.clone(), l1 = look.clone();
        if (!p0) { c.ovPos.copy(p1); c.ovLook.copy(l1); }
        if (c.tw) c.tw.dead = true;
        c.tw = H.tween(dur, function (e) {
          c.k = lerp(k0, 1, e);
          if (p0) { c.ovPos.lerpVectors(p0, p1, e); c.ovLook.lerpVectors(l0, l1, e); }
        });
      },
      clearOverride: function (dur) {
        var k0 = c.k;
        if (c.tw) c.tw.dead = true;
        c.tw = H.tween(dur, function (e) { c.k = lerp(k0, 0, e); });
      }
    };
  };

  /* ---------- the child ---------- */
  var gOut = { y: 0, plat: false, bridge: null };
  function ground(x, z, y) {
    var gy = W.groundAt(x, z), pl = H.platformAt(x, z, y);
    if (pl && pl.y >= gy) { gOut.y = pl.y; gOut.plat = true; gOut.bridge = pl.bridge; }
    else { gOut.y = gy; gOut.plat = false; gOut.bridge = null; }
    return gOut;
  }

  /* How high a small creature stands at this spot: on the ground, on a bridge, or on top of the water or the lava. */
  H.groundY = function (x, z, y) {
    var gy = ground(x, z, y).y, level = W.lavaAt(x, z) ? W.LAVA_Y : 0;
    return gy < level ? level : gy;
  };

  var cOut = { x: 0, z: 0 };
  function collide(p, nx, nz) {
    H.eachColliderNear(nx, nz, function (c) {
      if (p.y > c.top) return;
      var dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), R = c.r + 0.32;
      if (d < R && d > 1e-5) { nx = c.x + dx / d * R; nz = c.z + dz / d * R; }
    });
    /* A sleeping Elder fills the middle of each spire. */
    if (p.y > W.RIM_H - 2) {
      var I = W.ISLES[W.isleOf(nx)], ex = nx - I.cx, ez = nz - I.cz, de = Math.hypot(ex, ez);
      if (de < H.elderRadius && de > 1e-5) { nx = I.cx + ex * H.elderRadius / de; nz = I.cz + ez * H.elderRadius / de; }
    }
    /* Low kerbs keep walkers on a bridge deck or on the black road (they can still drop through a hole). */
    if (p.onGround && p.bridge) {
      var b = p.bridge, kerb = b.halfW - 0.34, bx = nx - b.A.x, bz = nz - b.A.z, u = bx * b.dir.x + bz * b.dir.z, v = bz * b.dir.x - bx * b.dir.z;
      if (u > 0.5 && u < b.L - 0.5 && Math.abs(v) > kerb) {
        v = clamp(v, -kerb, kerb);
        nx = b.A.x + b.dir.x * u - b.dir.z * v; nz = b.A.z + b.dir.z * u + b.dir.x * v;
      }
    }
    /* The world ends 158 m from the line that joins the isles, from Jade Jungle in the west to Cinder Isle in the east. */
    var mx = clamp(nx, WEST, EAST), r = Math.hypot(nx - mx, nz);
    if (r > 158) { nx = mx + (nx - mx) * 158 / r; nz *= 158 / r; }
    cOut.x = nx; cOut.z = nz;
    return cOut;
  }

  /* Fell in the water, or in the lava: a quick fade, then back to the last safe ground. */
  H.dunk = function (lava) {
    var p = H.player;
    if (p.dunk) return;
    p.dunk = true; p.frozen = true;
    H.fx.splash(p.x, p.z); H.sfx.play(lava ? 'sizzle' : 'splash'); H.ui.fade(true);
    H.wait(0.45, function () {
      p.x = p.safe.x; p.z = p.safe.z; p.y = W.groundAt(p.x, p.z);
      p.vx = p.vy = p.vz = 0; p.onGround = true; p.gliding = false; p.bridge = null;
      H.cam.target.set(p.x, p.y + 1.45, p.z);
      H.dragon.pos.set(p.x, p.y + 1.7, p.z);
      H.ui.fade(false);
      p.dunk = false;
      if (H.mode === 'play') p.frozen = false;
      var st = H.state, key = lava ? 'singed' : 'dunked';
      if (!st[key]) {
        st[key] = true;
        H.ui.say(st.name, lava ? 'Too hot! ' + st.name + ' snatched you off the lava and set you back on cool rock.' : 'Splash! ' + st.name + ' fished you out and set you back on dry land.', 5);
      }
    });
  };

  H.placePlayer = function (x, z, facing) {
    var p = H.player;
    p.x = x; p.z = z; p.y = ground(x, z, 999).y;
    p.vx = p.vy = p.vz = 0; p.onGround = true; p.gliding = false; p.bridge = null;
    if (facing != null) p.facing = facing;
    p.safe.x = x; p.safe.z = z;
    H.cam.target.set(p.x, p.y + 1.45, p.z);
  };

  H.updatePlayer = function (dt) {
    var p = H.player, c = H.cam, parts = p.parts;
    var mx = 0, mz = 0, want = 0, jump = false, hold = false;
    if (!p.frozen) {
      mx = -Math.sin(c.yaw) * inp.moveY + Math.cos(c.yaw) * inp.moveX;
      mz = -Math.cos(c.yaw) * inp.moveY - Math.sin(c.yaw) * inp.moveX;
      want = Math.hypot(mx, mz);
      if (want > 1) { mx /= want; mz /= want; want = 1; }
      jump = inp.jumpPressed; hold = inp.jumpHeld;
    }
    var g0 = ground(p.x, p.z, p.y + 0.3), g0y = g0.y, g0plat = g0.plat;
    var grad = W.gradAt(p.x, p.z), gmag = grad.mag, ggx = grad.gx, ggz = grad.gz;
    var steep = !g0plat && gmag > STEEP, sp = 0, q, g1;
    p.climbing = false;

    if (p.onGround) {
      p.gliding = false; p.airT = 0;
      var dx = 0, dz = 0, slide = false;
      if (want > 0.05) { dx = mx / want; dz = mz / want; }
      sp = RUN * want;
      if (!g0plat && g0y < 0.05) sp *= 0.6;                       // wading
      if (want > 0.05) {
        var rise = (ground(p.x + dx * 0.5, p.z + dz * 0.5, p.y + 0.8).y - g0y) / 0.5;
        if (rise > STEEP) {
          if (p.stamina > 0) { p.climbing = true; sp = CLIMB / Math.sqrt(1 + rise * rise) * want; p.stamina -= CLIMB_COST * dt; p.rest = 0; }
          else slide = true;
        }
      }
      if (steep && p.stamina <= 0) slide = true;
      if (slide) {                                                 // out of breath on a wall: slip back down
        if (gmag > 0.3) { dx = -ggx / gmag; dz = -ggz / gmag; sp = 7.5; } else sp = 0;
      }
      p.sliding = slide;
      q = collide(p, p.x + dx * sp * dt, p.z + dz * sp * dt);
      var nx = q.x, nz = q.z, hz = Math.hypot(nx - p.x, nz - p.z);
      g1 = ground(nx, nz, p.y + 0.8);
      var drop = g0y - g1.y;
      if (drop > 0.02 && hz > 1e-5 && drop / hz > 1.3) {           // stepped off an edge
        p.onGround = false; p.vy = 0; p.vx = dx * sp; p.vz = dz * sp; p.bridge = null;
        p.x = nx; p.z = nz;
      } else {
        p.x = nx; p.z = nz; p.y = g1.y; p.bridge = g1.bridge; p.vx = dx * sp; p.vz = dz * sp;
      }
      if (want > 0.05 || slide) p.facing += H.angDiff(p.facing, Math.atan2(dx, dz)) * Math.min(1, dt * 12);
      if (jump && p.onGround && !steep && !slide) { p.onGround = false; p.vy = JUMP; p.bridge = null; H.sfx.play('jump'); }
      if (!p.climbing && !steep) { p.rest += dt; if (p.rest > 0.6) p.stamina = Math.min(p.staminaMax, p.stamina + REST_GAIN * dt); }
      if (p.stamina < 0) p.stamina = 0;
    } else {
      p.airT += dt;
      if (hold && p.vy < -0.5 && p.stamina > 0 && p.airT > 0.22) {
        if (!p.gliding) { p.gliding = true; H.sfx.play('whoosh'); }
        if (want > 0.05) p.facing += clamp(H.angDiff(p.facing, Math.atan2(mx, mz)), -2.6 * dt, 2.6 * dt);
        p.vx = Math.sin(p.facing) * GLIDE_FWD; p.vz = Math.cos(p.facing) * GLIDE_FWD;
        p.vy += (-GLIDE_FALL - p.vy) * Math.min(1, dt * 7);
        p.stamina = Math.max(0, p.stamina - GLIDE_COST * dt); p.rest = 0;
      } else {
        p.gliding = false;
        if (want > 0.05) {
          var kk = Math.min(1, dt * 3.2);
          p.vx += (mx * RUN - p.vx) * kk; p.vz += (mz * RUN - p.vz) * kk;
          p.facing += H.angDiff(p.facing, Math.atan2(mx, mz)) * Math.min(1, dt * 8);
        }
        p.vy = Math.max(-32, p.vy - GRAV * dt);
      }
      q = collide(p, p.x + p.vx * dt, p.z + p.vz * dt);
      var ax = q.x, az = q.z, ay = p.y + p.vy * dt;
      g1 = ground(ax, az, Math.max(ay, p.y) + 0.1);
      if (ay <= g1.y) {
        p.x = ax; p.z = az; p.y = g1.y; p.vy = 0; p.onGround = true; p.gliding = false; p.bridge = g1.bridge;
        if (p.airT > 0.5) H.sfx.play('land');
      } else { p.x = ax; p.z = az; p.y = ay; }
      sp = Math.hypot(p.vx, p.vz);
    }
    p.speed = sp;

    var th = W.groundAt(p.x, p.z), lava = W.lavaAt(p.x, p.z);
    if (!p.frozen && (lava ? (p.y < W.LAVA_Y + 0.2 && th < W.LAVA_Y) : (p.y < 0.12 && th < -0.9))) H.dunk(lava);

    p.safeT += dt;
    if (p.onGround && !p.bridge && !steep && !p.sliding && th > 1.0 && gmag < 0.5 && p.safeT > 0.4 && W.isleDist(p.x, p.z) < 108) {
      p.safeT = 0; p.safe.x = p.x; p.safe.z = p.z;
    }

    /* pose */
    parts.group.position.set(p.x, p.y, p.z);
    parts.group.rotation.y = p.facing;
    var sw = 0, lean = 0, armUp = 0;
    if (H.showLeaf) armUp = 2.9;                 // at a trader's stall, holding up a glider leaf to look at it
    else if (p.climbing) { p.phase += dt * 9; armUp = 2.5; sw = Math.sin(p.phase) * 0.5; lean = 0.3; }
    else if (p.gliding) { armUp = 2.9; lean = 0.45; }
    else if (!p.onGround) { armUp = 0.9; sw = 0.35; }
    else if (sp > 0.3) { p.phase += dt * (4 + sp * 1.5); sw = Math.sin(p.phase) * Math.min(1, sp / RUN) * 0.9; lean = 0.08 * Math.min(1, sp / RUN); }
    parts.legL.rotation.x = sw; parts.legR.rotation.x = -sw;
    parts.armL.rotation.x = -sw * 0.8 - armUp; parts.armR.rotation.x = sw * 0.8 - armUp;
    parts.body.rotation.x += (lean - parts.body.rotation.x) * Math.min(1, dt * 10);
    parts.leaf.visible = p.gliding || !!H.showLeaf;
    parts.leaf.rotation.x = H.showLeaf ? 0.95 : 0;                  // tipped forward at a stall, so its top can be seen
    placeBlob(parts.blob, p.x, p.z, p.y, 0.46);
    var swing = p.gliding ? 1.25 : (p.climbing ? 0.2 : 0.12 + Math.min(1, sp / RUN) * 0.75);
    parts.cape.rotation.x += (swing + Math.sin(p.phase * 2) * 0.07 * Math.min(1, sp / RUN) - parts.cape.rotation.x) * Math.min(1, dt * 8);
  };

  /* Lay a blob shadow on whatever is under (x, z). It shrinks as its owner rises. */
  function placeBlob(blob, x, z, y, r) {
    var gy = ground(x, z, y + 0.3).y, plat = gOut.plat, k = clamp(1 - (y - gy) / 14, 0.35, 1) * r, g;
    blob.position.set(x, gy + 0.05, z);
    blob.scale.set(k, 1, k);
    if (plat) blob.rotation.set(0, 0, 0);
    else { g = W.gradAt(x, z); blob.rotation.set(Math.atan(g.gz), 0, -Math.atan(g.gx)); }
    blob.visible = gy > -0.4;
  }

  /* ---------- the hatchling ---------- */
  var puffAt = new THREE.Vector3();
  H.updateDragon = function (dt, t) {
    var d = H.dragon, p = H.player, tx, ty, tz, lx, lz;
    if (!d.group.visible) return;
    if (d.mode === 'script') { tx = d.target.x; ty = d.target.y; tz = d.target.z; }
    else {
      var fx = Math.sin(p.facing), fz = Math.cos(p.facing);      // right of the child is (-fz, fx)
      var off = Math.max(0.75, 0.3 + 0.5 * d.size);                 // a bigger dragon flies further off, and higher
      tx = p.x - fz * off - fx * 0.3; tz = p.z + fx * off - fz * 0.3; ty = p.y + 1.55 + d.size * 0.15 + Math.max(0, d.size - 1.2) * 0.4;
    }
    var k = 1 - Math.exp(-dt * (d.mode === 'script' ? 5 : 7));
    d.pos.x += (tx - d.pos.x) * k; d.pos.y += (ty - d.pos.y) * k; d.pos.z += (tz - d.pos.z) * k;
    var floor = W.groundAt(d.pos.x, d.pos.z) + 0.5;
    if (d.pos.y < floor) d.pos.y = floor;
    var rest = d.rest += ((d.resting ? 1 : 0) - d.rest) * Math.min(1, dt * 5), air = 1 - rest;      // at rest it neither bobs nor beats its wings
    d.group.position.set(d.pos.x, d.pos.y + Math.sin(t * 3.1) * 0.07 * air, d.pos.z);
    if (d.mode === 'script' && d.look) { lx = d.look.x - d.pos.x; lz = d.look.z - d.pos.z; }
    else if (p.speed > 0.5 || !H.guideTarget || d.mode === 'script') { lx = Math.sin(p.facing); lz = Math.cos(p.facing); }
    else { lx = H.guideTarget.x - d.pos.x; lz = H.guideTarget.z - d.pos.z; }   // when you stand still it points the way
    d.yaw += H.angDiff(d.yaw, Math.atan2(lx, lz)) * Math.min(1, dt * 6);
    d.group.rotation.y = d.yaw;
    var flap = Math.sin(t * 16) * 0.55;
    d.parts.wingL.rotation.z = (-0.25 - flap) * air + 0.5 * rest; d.parts.wingR.rotation.z = (0.25 + flap) * air - 0.5 * rest;
    d.parts.wingL.rotation.y = -0.95 * rest; d.parts.wingR.rotation.y = 0.95 * rest;                 // folded back along its sides
    d.parts.tail.rotation.y = Math.sin(t * 2.2) * 0.4;
    d.parts.inner.rotation.x = Math.sin(t * 1.7) * 0.06;
    d.parts.ember.material.opacity = d.fire.glow - 0.06 + Math.sin(t * 9) * 0.08;
    /* Every few seconds it snorts a puff of flame, in whatever colour its fire is. */
    d.puff -= dt;
    if (d.puff <= 0 && H.mode !== 'title') {
      d.puff = 2.6 + Math.random() * 3.4;
      var nose = d.parts.head.localToWorld(puffAt.set(0, -0.05, 0.42)), sy = Math.sin(d.yaw), cy = Math.cos(d.yaw), n;
      for (n = 0; n < 9; n++) {
        H.fx.emit(nose.x, nose.y, nose.z, sy * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.5, 0.2 + Math.random() * 0.7,
          cy * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.5, n % 3 ? d.fire.trail : 0xfff3d6, 0.35 + Math.random() * 0.3, -0.6);
      }
    }
    placeBlob(d.parts.blob, d.pos.x, d.pos.z, d.pos.y - 0.3, 0.3 * d.size);
    if (Math.hypot(tx - d.pos.x, tz - d.pos.z) > 0.45 && Math.random() < dt * 22) {
      H.fx.emit(d.pos.x, d.pos.y, d.pos.z, (Math.random() - 0.5) * 0.6, 0.3 + Math.random() * 0.5, (Math.random() - 0.5) * 0.6, d.fire.trail, 0.7, -0.4);
    }
  };

  /* ---------- the camera: behind the child, free to look around ---------- */
  var cPos = new THREE.Vector3(), cLook = new THREE.Vector3(), cTgt = new THREE.Vector3();
  H.updateCamera = function (dt, t) {
    var c = H.cam, p = H.player, k = inp.keys;
    if (H.mode === 'play') {
      if (inp.camDX || inp.camDY) c.idle = 0; else c.idle += dt;
      c.yaw -= inp.camDX * 0.0052;
      c.pitch = clamp(c.pitch + inp.camDY * 0.004, -0.15, 1.25);
      if (k.ArrowLeft) { c.yaw += 1.9 * dt; c.idle = 0; }
      if (k.ArrowRight) { c.yaw -= 1.9 * dt; c.idle = 0; }
      if (k.ArrowUp) c.pitch = clamp(c.pitch - 1.0 * dt, -0.15, 1.25);
      if (k.ArrowDown) c.pitch = clamp(c.pitch + 1.0 * dt, -0.15, 1.25);
      c.dist = clamp(c.dist + inp.zoom * 0.01, 4.5, 18);
      /* Left alone, the camera drifts round behind whichever way the child is heading. */
      if (c.idle > 1.2 && p.speed > 1 && inp.moveY > -0.3) {
        var d = H.angDiff(c.yaw, p.facing + Math.PI);
        if (Math.abs(d) < 2.5) c.yaw += d * Math.min(1, dt * (p.gliding ? 1.6 : 0.55));
      }
    } else if (H.mode === 'title') {
      var a = t * 0.045 + 0.7;
      c.ovPos.set(Math.sin(a) * 172, 76, Math.cos(a) * 172); c.ovLook.set(0, 5, 0); c.k = 1;
    }
    c.target.lerp(cTgt.set(p.x, p.y + 1.45, p.z), 1 - Math.exp(-dt * 10));
    var cp = Math.cos(c.pitch);
    cPos.set(c.target.x + Math.sin(c.yaw) * cp * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * cp * c.dist);
    var floor = Math.max(W.lavaAt(cPos.x, cPos.z) ? 1.2 : 0.5, W.groundAt(cPos.x, cPos.z) + 0.7);
    if (cPos.y < floor) cPos.y = floor;
    cLook.copy(c.target);
    if (c.k > 0) { cPos.lerp(c.ovPos, c.k); cLook.lerp(c.ovLook, c.k); }
    if (c.shakeT > 0) {
      c.shakeT -= dt;
      var s = c.shakeAmt * Math.max(0, c.shakeT / c.shakeDur) * (H.reducedMotion ? 0.2 : 1);
      cPos.x += (Math.random() - 0.5) * s; cPos.y += (Math.random() - 0.5) * s; cPos.z += (Math.random() - 0.5) * s;
    }
    H.camera.position.copy(cPos);
    H.camera.lookAt(cLook);
  };
})(window);
