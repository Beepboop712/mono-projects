/* The world you can see: sky and sea, the isles and what grows on them, the lava, the bridges, the
   lantern rings, the tile courts, the balances, the piers, the walled fields and the rows of cairns, the den stones, the sleeping Elders, the black roads, the sparks to collect, the lights and glows of sunset,
   and the way the finished picture is drawn.
   The look is that of a 64-bit console: smooth vertex lighting, soft textures, distance fog, blob shadows. */
(function (root) {
  'use strict';
  var H = root.H, W = H.W, THREE = root.THREE;
  var clamp = H.clamp, lerp = H.lerp;

  /* The one material used for nearly everything: lit at the vertices and blended across each face. */
  function flat(hex, extra) {
    var o = { color: hex }, k;
    if (extra) for (k in extra) o[k] = extra[k];
    return new THREE.MeshLambertMaterial(o);
  }
  H.flatMat = flat;
  function shade(hex, dl) { return new THREE.Color(hex).offsetHSL(0, 0, dl).getHex(); }

  /* Each cut size has its own colour, like counting rods: pieces that match can fuse. */
  var SIZE_COLORS = { 1: 0xb98a5b, 2: 0xe2a35f, 3: 0xd8c056, 4: 0x8fc96a, 5: 0x5cc6a4, 6: 0x62a8e0, 8: 0x9a8ae6, 10: 0xcf86d8, 12: 0xe98aa6 };
  H.sizeColor = function (d) {
    if (SIZE_COLORS[d]) return SIZE_COLORS[d];
    return new THREE.Color().setHSL((d * 0.137) % 1, 0.55, 0.62).getHex();
  };
  /* Ice cut into parts of one size takes a pale tint of that size's colour. */
  H.iceColor = function (d) { return new THREE.Color(H.sizeColor(d)).lerp(new THREE.Color(0xdff4ff), 0.6).getHex(); };

  var BOX, PILLAR_GEO;

  /* ---------- colliders (trees, rocks, stones) on a coarse grid ---------- */
  var CG = 8, grid = {};
  H.addCollider = function (x, z, r, top) {
    var k = Math.floor(x / CG) + ',' + Math.floor(z / CG), c = { x: x, z: z, r: r, top: top };
    (grid[k] = grid[k] || []).push(c);
    return c;
  };
  H.eachColliderNear = function (x, z, fn) {
    var cx = Math.floor(x / CG), cz = Math.floor(z / CG), i, j, a, n;
    for (i = -1; i <= 1; i++) for (j = -1; j <= 1; j++) {
      a = grid[(cx + i) + ',' + (cz + j)];
      if (a) for (n = 0; n < a.length; n++) fn(a[n]);
    }
  };

  function inChannel(x, z, margin) { return W.inChannel(x, z, margin); }
  /* Where nothing that grew on the older isles may stand now: the two strips of Meadow Isle that the spurs to the
     black roads run along, each isle's village green, and the lane to it. */
  function eastStrip(x, z) {
    if (Math.abs(x) > 67 && Math.abs(x) < 106 && Math.abs(z) < 3.4) return true;
    if (W.onGreen(x, z, 0.5)) return true;
    var i = W.isleOf(x), l = W.toLocal(i, x, z);
    if (i === 2 && farStrip(i, x, z)) return true;      // Lantern Wood's far spur, down to the third road
    if (i === 1 && damStrip(l.x, l.z)) return true;     // Cinder Isle's far spur, down to the dam and the fifth road
    return l.x < 0 && l.x > W.GREEN.x && Math.abs(l.z - 83) < 3;
  }
  /* The strip that Cinder Isle's far spur runs down, and the beach it follows to the dam. In the isle's own frame. */
  function damStrip(lx, lz) {
    if (lz < -62.5 && lz > -98.6 && Math.abs(lx - W.DAM_X) < 3.4) return true;
    return lx > -3 && lx < W.DAM_X + 3.4 && Math.abs(lz - lerp(-101.6, -96.4, clamp(lx / W.DAM_X, 0, 1))) < 3.2;
  }
  /* Paving down Cinder Isle's far spur and along the beach to the dam, from a run of random numbers of its own. */
  function damStones(paving, tones) {
    var rnd = H.rng(331), lz, lx, n, p, h;
    function lay(x, z) {
      p = W.toWorld(1, x, z); h = W.groundAt(p.x, p.z);
      paving.push({ x: p.x, y: h + 0.02, z: p.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: tones[(rnd() * tones.length) | 0], rot: rnd() * 6.28 });
    }
    for (lz = -71.6; lz > -96.6; lz -= 0.56) for (n = -1; n <= 1; n++) lay(W.DAM_X + n * 0.8 - Math.sin(lz * 0.3) * 0.5 + (rnd() - 0.5) * 0.4, lz + (rnd() - 0.5) * 0.2);
    for (lx = W.DAM_X - 0.6; lx > 0.4; lx -= 0.56) for (n = -1; n <= 1; n++) lay(lx + (rnd() - 0.5) * 0.2, lerp(-101.6, -96.4, lx / W.DAM_X) + n * 0.8 + (rnd() - 0.5) * 0.4);
  }
  /* The strip that an isle's far spur runs down, from its ring path to the beach where the next road begins. */
  function farStrip(isle, x, z) {
    var l = W.toLocal(isle, x, z);
    return Math.abs(l.x) < 3.4 && l.z < -78 && l.z > -106;
  }
  /* Paving that was laid on the old ground near a green is set down on the ground as it is now. */
  function reseat(paving) {
    paving.forEach(function (t) { if (W.onGreen(t.x, t.z, 3)) t.y = W.groundAt(t.x, t.z) + 0.02; });
  }
  /* Paving stones along the lane from an isle's beach path to its green, from a run of random numbers of their own. */
  function laneStones(isle, paving, tones) {
    var rnd = H.rng(300 + isle), lx, n, p, h;
    for (lx = -1.6; lx > W.GREEN.x + W.GREEN.r0 - 1.5; lx -= 0.56) for (n = -1; n <= 1; n++) {
      p = W.toWorld(isle, lx + (rnd() - 0.5) * 0.2, 83 - Math.sin(lx * 0.4) * 0.5 + n * 0.8 + (rnd() - 0.5) * 0.4);
      h = W.groundAt(p.x, p.z);
      paving.push({ x: p.x, y: h + 0.02, z: p.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: tones[(rnd() * tones.length) | 0], rot: rnd() * 6.28 });
    }
  }

  /* Paving down an isle's far spur, which was laid when the next isle was found. Each has a run of random numbers of its own. */
  function spurStones(isle, paving, tones) {
    var rnd = H.rng(isle === 2 ? 313 : 311 + isle), lz, n, p, h;
    for (lz = -78.9; lz > -100.6; lz -= 0.56) for (n = -1; n <= 1; n++) {
      p = W.toWorld(isle, n * 0.8 - Math.sin(lz * 0.3) * 0.5 + (rnd() - 0.5) * 0.4, lz + (rnd() - 0.5) * 0.2);
      h = W.groundAt(p.x, p.z);
      paving.push({ x: p.x, y: h + 0.02, z: p.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: tones[(rnd() * tones.length) | 0], rot: rnd() * 6.28 });
    }
  }
  /* Many small things of different colours, baked into one shape, so that they cost one draw. parts: [geometry, colour, Matrix4].
     mat: a material for the whole shape, where it is all one colour that changes later. */
  function bake(parts, mat) {
    var pos = [], nor = [], col = [], c = new THREE.Color(), n3 = new THREE.Matrix3(), v = new THREE.Vector3(), geo = new THREE.BufferGeometry();
    parts.forEach(function (part) {
      var src = part[0].index ? part[0].toNonIndexed() : part[0], p = src.attributes.position, nn = src.attributes.normal, i;
      c.setHex(part[1]); n3.getNormalMatrix(part[2]);
      for (i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(part[2]); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nn, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      }
    });
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return new THREE.Mesh(geo, mat || new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  }

  /* Separate shapes that never move against each other cost one draw each. This gathers those under `root` into as few
     as their materials allow: every plainly painted one into a single shape coloured at its corners, and those that
     share one material (a texture, or a glow whose colour changes) into one shape for that material.
     Left alone: anything marked live (userData.live, on itself or on a group above it), anything with children of its
     own, anything hidden, and anything drawn out of turn. Returns the new shapes, so that whoever rebuilds can dispose of them. */
  var mergeIds = 0;
  H.mergeStatic = function (root) {
    var inv = new THREE.Matrix4(), m4 = new THREE.Matrix4(), n3 = new THREE.Matrix3(), v = new THREE.Vector3(), made = [];
    var plain = [], shared = {}, keys = [];
    root.updateMatrixWorld(true);
    inv.copy(root.matrixWorld).invert();
    (function walk(o) {
      o.children.slice().forEach(function (k) {
        var mat = k.material, key;
        if (k.userData.live || !k.visible) return;
        if (k.isMesh && !k.isInstancedMesh) {
          if (k.children.length || k.renderOrder !== 0 || !k.geometry.attributes.normal) return;
          if (!Array.isArray(mat) && mat.isMeshLambertMaterial && !mat.map && !mat.transparent && !mat.vertexColors && mat.emissive.getHex() === 0) { plain.push(k); return; }
          key = Array.isArray(mat) ? 'set' + (mat.mergeId || (mat.mergeId = ++mergeIds)) : mat.uuid;
          if (!shared[key]) { shared[key] = []; keys.push(key); }
          shared[key].push(k);
        } else if (k.type === 'Group') walk(k);
      });
    })(root);
    /* Copy one shape's corners into the lists, moved to where it stands under root. from, count: which of its corners. */
    function copy(k, geo, from, count, pos, nor, uv, col) {
      var p = geo.attributes.position, nn = geo.attributes.normal, uu = geo.attributes.uv, c = k.material.color, i;
      m4.multiplyMatrices(inv, k.matrixWorld); n3.getNormalMatrix(m4);
      for (i = from; i < from + count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z);
        v.fromBufferAttribute(nn, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z);
        if (uv) uv.push(uu.getX(i), uu.getY(i));
        if (col) col.push(c.r, c.g, c.b);
      }
    }
    function finish(pos, nor, uv, col) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (col) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return geo;
    }
    function flatGeo(k) { return k.geometry.index ? k.geometry.toNonIndexed() : k.geometry; }
    if (plain.length > 1) {
      var pos = [], nor = [], col = [], both = false, mesh;
      plain.forEach(function (k) { var g = flatGeo(k); copy(k, g, 0, g.attributes.position.count, pos, nor, null, col); if (k.material.side === THREE.DoubleSide) both = true; k.parent.remove(k); });
      mesh = new THREE.Mesh(finish(pos, nor, null, col), new THREE.MeshLambertMaterial({ vertexColors: true, side: both ? THREE.DoubleSide : THREE.FrontSide }));
      root.add(mesh); made.push(mesh);
    }
    keys.forEach(function (key) {
      var list = shared[key], mats = [], parts = [], pos = [], nor = [], uv = [], hasUv, geo, mesh, at = 0;
      if (list.length < 2) return;
      hasUv = list.every(function (k) { return !!k.geometry.attributes.uv; });
      if (!hasUv && list.some(function (k) { return [].concat(k.material).some(function (m) { return !!m.map; }); })) return;      // a texture needs every shape to say where it lies
      /* Sort every face by the material it is drawn with, so that each material is drawn once. */
      list.forEach(function (k) {
        var g = flatGeo(k), many = Array.isArray(k.material), groups = many && g.groups.length ? g.groups : [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
        groups.forEach(function (gr) {
          var mat = many ? k.material[gr.materialIndex] : k.material, n = mats.indexOf(mat);
          if (n < 0) { n = mats.length; mats.push(mat); parts.push([]); }
          parts[n].push([k, g, gr.start, gr.count]);
        });
      });
      parts.forEach(function (list2) { list2.forEach(function (q) { copy(q[0], q[1], q[2], q[3], pos, nor, hasUv ? uv : null, null); }); });
      geo = finish(pos, nor, hasUv ? uv : null, null);
      if (mats.length > 1) parts.forEach(function (list2, n) { var count = list2.reduce(function (t, q) { return t + q[3]; }, 0); geo.addGroup(at, count, n); at += count; });
      list.forEach(function (k) { k.parent.remove(k); });
      mesh = new THREE.Mesh(geo, mats.length > 1 ? mats : mats[0]);
      root.add(mesh); made.push(mesh);
    });
    return made;
  };

  /* Each isle keeps its trees and rocks in one group and its small things (paving, tufts, flowers) in another,
     so the small things can be dropped when the isle is far away. */
  var isleGroups = [];
  function buildGroups() {
    W.ISLES.forEach(function () {
      var far = new THREE.Group(), near = new THREE.Group();
      H.scene.add(far); H.scene.add(near);
      isleGroups.push({ far: far, near: near });
    });
  }

  /* Shapes that are drawn many times over. */
  var GEO = {};
  function buildShapes() {
    GEO.trunk = new THREE.CylinderGeometry(0.17, 0.29, 1, 6); GEO.trunk.translate(0, 0.5, 0);
    GEO.round = new THREE.IcosahedronGeometry(1, 1);
    GEO.pine = new THREE.ConeGeometry(1, 1, 8); GEO.pine.translate(0, 0.5, 0);
    GEO.rock = new THREE.IcosahedronGeometry(1, 0);
    GEO.pave = new THREE.CylinderGeometry(1, 1.08, 0.07, 6);
    GEO.tuft = new THREE.ConeGeometry(0.16, 0.36, 4); GEO.tuft.translate(0, 0.18, 0);
    GEO.petal = new THREE.CylinderGeometry(0.22, 0.05, 0.22, 6); GEO.petal.translate(0, 0.17, 0);
    GEO.column = new THREE.CylinderGeometry(0.62, 0.68, 1, 6).toNonIndexed();        // six flat sides; its top is at y = 0
    GEO.column.translate(0, -0.5, 0); GEO.column.computeVertexNormals();
    GEO.shard = new THREE.OctahedronGeometry(1, 0); GEO.shard.scale(0.26, 1, 0.26); GEO.shard.computeVertexNormals();
  }

  /* Many copies of one shape, drawn in one go. where = an isle's number, or a sphere that holds every copy:
     with that, the whole batch is skipped when it is out of view. */
  var iM, iQ, iE, iT, iV, iS, iC;
  function instanced(where, parent, geo, mat, list, place) {
    if (!list.length) return null;
    if (!iM) {
      iM = new THREE.Matrix4(); iQ = new THREE.Quaternion(); iE = new THREE.Euler(); iT = new THREE.Euler(0, 0, 0, 'YXZ');
      iV = new THREE.Vector3(); iS = new THREE.Vector3(); iC = new THREE.Color();
    }
    var g = geo.clone(), im = new THREE.InstancedMesh(g, mat, list.length), n;
    g.boundingSphere = typeof where === 'number' ? new THREE.Sphere(new THREE.Vector3(W.ISLES[where].cx, 12, W.ISLES[where].cz), 132) : where;
    for (n = 0; n < list.length; n++) {
      place(list[n], iV, iQ, iS, iE); iM.compose(iV, iQ, iS); im.setMatrixAt(n, iM);
      if (list[n].c != null) im.setColorAt(n, iC.setHex(list[n].c));
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    parent.add(im);
    return im;
  }
  function placeBlobby(t, v, q, sc, e) { v.set(t.x, t.y, t.z); q.setFromEuler(e.set(t.rot * 0.2, t.rot, 0)); sc.set(t.sx, t.sy, t.sz); }
  function placeUpright(t, v, q, sc, e) { v.set(t.x, t.y, t.z); q.setFromEuler(e.set(0, t.rot, 0)); sc.set(t.s, t.s, t.s); }
  function placeTrunk(t, v, q, sc) { v.set(t.x, t.y - 0.15, t.z); q.identity(); sc.set(t.w, t.h + 0.3, t.w); }
  function placeCone(t, v, q, sc, e) { v.set(t.x, t.y, t.z); q.setFromEuler(e.set(0, t.rot, 0)); sc.set(t.r, t.h, t.r); }
  function placePave(t, v, q, sc, e) { v.set(t.x, t.y, t.z); q.setFromEuler(e.set(0, t.rot, 0)); sc.set(t.sx, 1, t.sz); }
  /* Leaning things: tilted first, then turned about the upright. */
  function placeTilted(t, v, q, sc) { v.set(t.x, t.y, t.z); q.setFromEuler(iT.set(t.tilt, t.rot, 0)); sc.set(t.sx, t.sy, t.sz); }

  /* ---------- small painted textures ---------- */
  function paint(w, h, draw) {
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'));
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  function buildTextures() {
    var rnd = H.rng(5);
    /* Ground: soft mottling with little blades and flecks. It tints grass, sand and rock alike. */
    H.groundTex = paint(64, 64, function (ctx) {
      var g = [], i, x, y, img = ctx.createImageData(64, 64);
      for (i = 0; i < 256; i++) g.push(rnd());
      for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) {
        var fx = x / 4, fy = y / 4, x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, x1 = (x0 + 1) & 15, y1 = (y0 + 1) & 15;
        var v = (g[y0 * 16 + x0] * (1 - tx) + g[y0 * 16 + x1] * tx) * (1 - ty) + (g[y1 * 16 + x0] * (1 - tx) + g[y1 * 16 + x1] * tx) * ty;
        v = Math.round(255 * (0.8 + 0.2 * v));
        i = (y * 64 + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      for (i = 0; i < 90; i++) ctx.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 1, 2 + ((rnd() * 2) | 0));
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      for (i = 0; i < 60; i++) ctx.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 1, 1);
    }, true);
    /* Stone: courses of worn blocks. */
    H.stoneTex = paint(64, 64, function (ctx) {
      var i, x, y;
      ctx.fillStyle = '#e9e9e9'; ctx.fillRect(0, 0, 64, 64);
      for (i = 0; i < 260; i++) {
        ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.12)';
        ctx.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, 1 + ((rnd() * 3) | 0), 1 + ((rnd() * 2) | 0));
      }
      ctx.fillStyle = '#a4a4a4';
      for (y = 0; y < 64; y += 16) {
        ctx.fillRect(0, y, 64, 1);
        for (x = (y / 16) % 2 ? 16 : 0; x < 64; x += 32) ctx.fillRect(x, y, 1, 16);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (y = 1; y < 64; y += 16) ctx.fillRect(0, y, 64, 1);
    }, true);
    /* Wood: grain running along the plank. */
    H.woodTex = paint(64, 16, function (ctx) {
      ctx.fillStyle = '#f2f2f2'; ctx.fillRect(0, 0, 64, 16);
      for (var i = 0; i < 26; i++) {
        ctx.fillStyle = 'rgba(0,0,0,' + (0.06 + rnd() * 0.12).toFixed(2) + ')';
        ctx.fillRect((rnd() * 64) | 0, (rnd() * 16) | 0, 6 + ((rnd() * 22) | 0), 1);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, 0, 64, 1); ctx.fillRect(0, 15, 64, 1);
    }, true);
    /* A soft round glow, used for every halo and for the mist. */
    H.glowTex = paint(64, 64, function (ctx) {
      var gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)');
      gr.addColorStop(0.6, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64);
    });
    H.glowTex.wrapS = H.glowTex.wrapT = THREE.ClampToEdgeWrapping;
    /* Light playing on the sea: pale wavy patches that tile and drift. */
    H.waterTex = paint(64, 64, function (ctx) {
      var img = ctx.createImageData(64, 64), x, y, i, k = Math.PI * 2 / 64, u, v, h;
      for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) {
        u = x * k; v = y * k;
        h = 0.5 * Math.sin(2 * u + v) + 0.35 * Math.sin(3 * v - u + 1.3) + 0.25 * Math.sin(5 * u + 2 * v + 0.7);
        h = Math.round(255 * (0.74 + 0.26 * H.smooth(0.25, 0.95, h)));
        i = (y * 64 + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = h; img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    });
    /* One cut gem. A crystal row repeats it once for every gem, so the gems can be counted. */
    H.gemTex = paint(32, 32, function (ctx) {
      ctx.fillStyle = '#5c5c5c'; ctx.fillRect(0, 0, 32, 32);                    // the seam between two gems
      ctx.fillStyle = '#e4e4e4'; ctx.fillRect(3, 0, 26, 32);
      ctx.fillStyle = '#c4c4c4'; ctx.fillRect(3, 0, 26, 4); ctx.fillRect(3, 28, 26, 4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(16, 5); ctx.lineTo(26, 16); ctx.lineTo(16, 27); ctx.lineTo(6, 16); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(26, 16); ctx.lineTo(16, 27); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.07)';
      ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(6, 16); ctx.lineTo(16, 27); ctx.closePath(); ctx.fill();
    });
    /* Lava: a dark crust, split by glowing cracks. It tiles and drifts. */
    H.lavaTex = paint(64, 64, function (ctx) {
      var img = ctx.createImageData(64, 64), x, y, i, k = Math.PI * 2 / 64, u, v, f, t, a, b;
      var ramp = [[58, 16, 10], [176, 36, 12], [255, 122, 30], [255, 226, 124]];
      for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) {
        u = x * k; v = y * k;
        f = Math.sin(2 * u + Math.sin(v) * 1.6) * Math.cos(3 * v + Math.sin(2 * u) * 1.3) + 0.4 * Math.sin(5 * u - 4 * v + 1.0);
        t = (1 - H.smooth(0.03, 0.34, Math.abs(f))) * 2.999;       // 3 in the middle of a crack, 0 on the crust
        a = ramp[t | 0]; b = ramp[(t | 0) + 1]; t -= t | 0;
        i = (y * 64 + x) * 4;
        img.data[i] = a[0] + (b[0] - a[0]) * t; img.data[i + 1] = a[1] + (b[1] - a[1]) * t; img.data[i + 2] = a[2] + (b[2] - a[2]) * t; img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    });
    /* Lake ice: pale, with a web of thin dark cracks. It repeats without a seam. */
    H.iceTex = paint(64, 64, function (ctx) {
      var img = ctx.createImageData(64, 64), x, y, i, k = Math.PI * 2 / 64, u, v, f, t, g;
      for (y = 0; y < 64; y++) for (x = 0; x < 64; x++) {
        u = x * k; v = y * k;
        f = Math.sin(3 * u + Math.sin(2 * v) * 1.4) * Math.cos(2 * v + Math.sin(3 * u) * 1.2) + 0.35 * Math.sin(4 * u + 5 * v + 0.7);
        t = 1 - H.smooth(0.02, 0.16, Math.abs(f));                  // 1 in the middle of a crack
        g = 0.5 + 0.5 * Math.sin(u + 2 * v);                         // broad, faint bands
        i = (y * 64 + x) * 4;
        img.data[i] = 196 + 26 * g - 70 * t; img.data[i + 1] = 226 + 14 * g - 58 * t; img.data[i + 2] = 240 + 8 * g - 40 * t; img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
    });
  }

  /* The six faces of one crystal row of d gems: cut gems on top and along both sides, plain ends.
     own = a set of its own, whose glow can be changed. */
  var gemTexes = {}, gemSets = {};
  H.gemMats = function (d, own) {
    if (!own && gemSets[d]) return gemSets[d];
    if (!gemTexes[d]) { gemTexes[d] = H.gemTex.clone(); gemTexes[d].needsUpdate = true; gemTexes[d].repeat.set(d, 1); }
    var hex = H.sizeColor(d), em = new THREE.Color(hex).multiplyScalar(0.2);
    var plain = new THREE.MeshLambertMaterial({ color: shade(hex, -0.1), emissive: em }), gem = new THREE.MeshLambertMaterial({ color: hex, map: gemTexes[d], emissive: em });
    var set = [plain, plain, gem, plain, gem, gem];
    if (!own) gemSets[d] = set;
    return set;
  };

  /* A soft glow that always faces the camera. own = its own material, so its colour can change later. */
  var haloMats = {};
  H.halo = function (hex, size, opacity, own) {
    var key = hex + ':' + opacity, m = own ? null : haloMats[key];
    if (!m) {
      m = new THREE.SpriteMaterial({ map: H.glowTex, color: hex, transparent: true, opacity: opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      if (!own) haloMats[key] = m;
    }
    var s = new THREE.Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  };

  /* ---------- sky and sea ---------- */
  function buildSky() {
    var geo = new THREE.SphereGeometry(900, 24, 14), n = geo.attributes.position.count, col = new Float32Array(n * 3);
    var top = new THREE.Color(0x232c6b), mid = new THREE.Color(0x7a4f9a), low = new THREE.Color(0xc98a86), c = new THREE.Color(), i, y;
    for (i = 0; i < n; i++) {
      y = geo.attributes.position.getY(i) / 900;
      if (y > 0.2) c.copy(mid).lerp(top, H.smooth(0.2, 0.8, y)); else c.copy(low).lerp(mid, H.smooth(0.0, 0.2, y));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    H.sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    H.sky.renderOrder = -10;
    H.scene.add(H.sky);
    /* The low sun, where the light comes from. */
    var glow = H.halo(0xff9a50, 560, 0.8), core = H.halo(0xfff0c0, 150, 1);
    glow.position.set(647, 291, 324); core.position.set(647, 291, 324);
    H.sky.add(glow); H.sky.add(core);
    /* A few long clouds catching the last light. */
    var rnd = H.rng(11), puff = new THREE.SphereGeometry(1, 10, 6), k, a, r, m;
    var tones = [new THREE.MeshBasicMaterial({ color: 0xe9a8a0, fog: false }), new THREE.MeshBasicMaterial({ color: 0x9a6fa8, fog: false })];
    for (k = 0; k < 12; k++) {
      a = rnd() * H.TAU; r = 480 + rnd() * 260;
      m = new THREE.Mesh(puff, tones[k % 2]);
      m.position.set(Math.cos(a) * r, 110 + rnd() * 160, Math.sin(a) * r);
      m.scale.set(70 + rnd() * 70, 9 + rnd() * 8, 30 + rnd() * 30); m.rotation.y = -a;
      H.sky.add(m);
    }
  }

  function buildSea() {
    /* One round sea, wide enough to reach well past both ends of the row of isles. (It was once 900 m round Meadow
       Isle, which left the far side of Jade Jungle standing on a dry sea bed.) Its ripples are 9 m across, as they always were. */
    var row = W.ROW, seaX = (row[0].cx + row[row.length - 1].cx) / 2, seaR = (row[row.length - 1].cx - row[0].cx) / 2 + 420;
    H.waterTex.repeat.set(seaR / 4.5, seaR / 4.5);
    H.sea = new THREE.Mesh(new THREE.CircleGeometry(seaR, 64),
      new THREE.MeshLambertMaterial({ color: 0x2f86b8, map: H.waterTex, transparent: true, opacity: 0.8, depthWrite: false }));
    H.sea.rotation.x = -Math.PI / 2; H.sea.position.x = seaX;
    H.sea.renderOrder = -1;
    H.scene.add(H.sea);
    var floor = new THREE.Mesh(new THREE.CircleGeometry(seaR, 64), new THREE.MeshBasicMaterial({ color: 0x10314f }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(seaX, -5.02, 0);
    H.scene.add(floor);
    /* Cinder Isle's lagoon and channels hold lava: one glowing disc, hidden by the land everywhere else. */
    H.lavaTex.repeat.set(26, 26);
    W.ISLES.forEach(function (I) {
      if (!I.lava) return;
      H.lava = new THREE.Mesh(new THREE.CircleGeometry(W.LAVA_R, 40), new THREE.MeshBasicMaterial({ map: H.lavaTex }));
      H.lava.rotation.x = -Math.PI / 2; H.lava.position.set(I.cx, W.LAVA_Y, I.cz);
      H.scene.add(H.lava);
    });
    /* Frostfell's lagoon and channels are frozen over: one sheet of ice, hidden by the land everywhere else.
       It is too thin to stand on, so whoever steps onto it goes through, as into water. */
    H.iceTex.repeat.set(22, 22);
    W.ISLES.forEach(function (I) {
      if (!I.frost) return;
      H.ice = new THREE.Mesh(new THREE.CircleGeometry(98, 40), new THREE.MeshLambertMaterial({ color: 0xffffff, map: H.iceTex, transparent: true, opacity: 0.9 }));
      H.ice.rotation.x = -Math.PI / 2; H.ice.position.set(I.cx, 0.14, I.cz);
      H.scene.add(H.ice);
    });
  }

  /* ---------- blob shadows: a soft dark disc under anything that stands on the ground ---------- */
  var blobs = [];
  H.addBlob = function (x, z, r) { blobs.push({ x: x, z: z, r: r }); };
  function buildBlobs() {
    var im = new THREE.InstancedMesh(H.blobGeo, H.blobMat, blobs.length);
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nrm = new THREE.Vector3(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    blobs.forEach(function (b, i) {
      var g = W.gradAt(b.x, b.z);
      nrm.set(-g.gx, 1, -g.gz).normalize(); q.setFromUnitVectors(up, nrm);     // lie flat on the slope
      v.set(b.x, W.groundAt(b.x, b.z) + 0.06, b.z); sc.set(b.r, 1, b.r);
      m4.compose(v, q, sc); im.setMatrixAt(i, m4);
    });
    im.frustumCulled = false; im.renderOrder = 1;
    im.instanceMatrix.needsUpdate = true;
    H.scene.add(im);
  }

  /* ---------- trees, bushes, rocks, flowers, glowing mushrooms, ruins ---------- */
  function buildPlants() {
    var rnd = H.rng(2026), scene = H.scene, i;
    var trunks = [], rounds = [], cones = [], rocks = [], flowers = [], bushes = [], taken = [];
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    function spot(sector, rMin, rMax, gap) {
      for (var t = 0; t < 30; t++) {
        var p = W.polar(54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin));
        if (W.keepClear(p.x, p.z)) continue;
        var h = W.groundAt0(p.x, p.z);
        if (h < 2.4 || W.gradAt0(p.x, p.z).mag > 0.42 || !free(p.x, p.z, gap)) continue;
        taken.push([p.x, p.z]);
        return { x: p.x, y: h, z: p.z };
      }
      return null;
    }

    /* Old stones in the autumn grove. Placed first so trees keep off them. */
    var ruinTex = H.stoneTex.clone(); ruinTex.needsUpdate = true; ruinTex.repeat.set(2, 2);
    var stoneMat = flat(0xb9b1a4, { map: ruinTex }), rc = W.polar(40, 87);
    for (i = 0; i < 7; i++) {
      var a = i / 7 * H.TAU, cx = rc.x + Math.cos(a) * 6, cz = rc.z + Math.sin(a) * 6, ch = 1.2 + ((i * 37) % 5) * 0.75;
      var colm = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, ch, 8), stoneMat);
      colm.position.set(cx, W.groundAt0(cx, cz) + ch / 2 - 0.1, cz); colm.castShadow = true; scene.add(colm);
      H.addCollider(cx, cz, 0.62, W.groundAt0(cx, cz) + ch);
      taken.push([cx, cz]);
    }
    taken.push([rc.x, rc.z]);

    var PAL = {
      meadow: [0x5fa64c, 0x73b857, 0x4b9447], forest: [0x2c7046, 0x37804c, 0x245f3d], high: [0x6a9153, 0x7f9f5a],
      blossom: [0xf0a0be, 0xf6c0d2, 0xffdfe8, 0x90cc68], autumn: [0xe5803a, 0xd4502e, 0xecb33b, 0xc27229]
    };
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    /* A broadleaf: a crown, a smaller cap, and a low dark skirt of leaves. */
    function addRound(p, pal) {
      var th = 1.5 + rnd() * 1.1, fr = 1.25 + rnd() * 0.8, c = pick(pal), rot = rnd() * 6.28;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th, w: 0.9 + rnd() * 0.4 });
      rounds.push({ x: p.x, y: p.y + th + fr * 0.55, z: p.z, sx: fr, sy: fr * (0.85 + rnd() * 0.25), sz: fr, c: c, rot: rot });
      rounds.push({ x: p.x + (rnd() - 0.5) * fr, y: p.y + th + fr * (1.0 + rnd() * 0.3), z: p.z + (rnd() - 0.5) * fr, sx: fr * 0.62, sy: fr * 0.6, sz: fr * 0.62, c: shade(c, 0.05), rot: rot + 1 });
      rounds.push({ x: p.x + (rnd() - 0.5) * fr, y: p.y + th + fr * 0.2, z: p.z + (rnd() - 0.5) * fr, sx: fr * 0.75, sy: fr * 0.5, sz: fr * 0.75, c: shade(c, -0.07), rot: rot + 2 });
      for (var k = 1; k <= 3; k++) { rounds[rounds.length - k].ox = p.x; rounds[rounds.length - k].oz = p.z; }
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 0.42, p.y + th + fr * 1.7);
      H.addBlob(p.x, p.z, fr * 1.05);
    }
    /* A pine: three tiers, each smaller and a little lighter. */
    function addPine(p, pal) {
      var fr = 1.25 + rnd() * 0.7, fh = 3.8 + rnd() * 2.2, c = pick(pal), rot = rnd() * 6.28;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: 1.3, w: 0.9 });
      cones.push({ x: p.x, y: p.y + 0.9, z: p.z, r: fr, h: fh * 0.5, c: shade(c, -0.05), rot: rot });
      cones.push({ x: p.x, y: p.y + 0.9 + fh * 0.3, z: p.z, r: fr * 0.76, h: fh * 0.45, c: c, rot: rot + 0.6 });
      cones.push({ x: p.x, y: p.y + 0.9 + fh * 0.58, z: p.z, r: fr * 0.5, h: fh * 0.42, c: shade(c, 0.06), rot: rot + 1.2 });
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 0.45, p.y + fh + 1);
      H.addBlob(p.x, p.z, fr * 0.95);
    }
    [[0, 26, 0, PAL.meadow], [1, 84, 1, PAL.forest], [1, 10, 0, PAL.meadow], [2, 14, 1, PAL.high], [3, 46, 0, PAL.blossom], [4, 44, 0, PAL.autumn]]
      .forEach(function (pl) {
        for (var n = 0; n < pl[1]; n++) {
          var p = spot(pl[0], 41, 101, pl[2] ? 2.6 : 3.4);
          if (!p) continue;
          if (pl[2]) addPine(p, pl[3]); else addRound(p, pl[3]);
        }
      });

    var greys = [0x958c8e, 0x837c82, 0xa39a98, 0x77717a];
    [8, 6, 46, 6, 10].forEach(function (count, sector) {
      for (var n = 0; n < count; n++) {
        var p = spot(sector, 41, 103, 1.6);
        if (!p) continue;
        var size = 0.45 + rnd() * (sector === 2 ? 2.0 : 1.2);
        rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: size * (0.8 + rnd() * 0.5), sy: size * (0.55 + rnd() * 0.4), sz: size * (0.8 + rnd() * 0.5), c: pick(greys), rot: rnd() * 6.28 });
        if (size > 0.9 && !eastStrip(p.x, p.z)) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.1); H.addBlob(p.x, p.z, size); }
      }
    });
    for (i = 0; i < 18; i++) {     // beach rocks
      var bp = W.polar(rnd() * 360, 97 + rnd() * 9);
      if (inChannel(bp.x, bp.z, 10) || Math.hypot(bp.x - W.START.x, bp.z - W.START.z) < 8) continue;
      var bs = 0.3 + rnd() * 0.7;
      rocks.push({ x: bp.x, y: W.groundAt0(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(greys), rot: rnd() * 6.28 });
    }

    /* Undergrowth: low bushes you can walk through. */
    var bushPal = [PAL.meadow, PAL.forest, PAL.high, PAL.meadow, PAL.autumn];
    [30, 44, 18, 30, 28].forEach(function (count, sector) {
      for (var n = 0; n < count; n++) {
        var p = spot(sector, 41, 101, 1.5);
        if (!p) continue;
        var s = 0.4 + rnd() * 0.45;
        bushes.push({ x: p.x, y: p.y + s * 0.45, z: p.z, sx: s * 1.25, sy: s, sz: s * 1.25, c: shade(pick(bushPal[sector]), -0.04), rot: rnd() * 6.28 });
      }
    });

    var petals = [0xff7fa8, 0xffd84d, 0xffffff, 0xb48cff, 0xff9d5c];
    [130, 0, 40, 420, 60].forEach(function (count, sector) {
      for (var n = 0; n < count; n++) {
        var p = W.polar(54 + sector * 72 + 2 + rnd() * 68, 41 + rnd() * 59), h = W.groundAt0(p.x, p.z);
        if (h < 2.4 || W.onPath0(p.x, p.z) || inChannel(p.x, p.z, 8) || W.gradAt0(p.x, p.z).mag > 0.5) continue;
        flowers.push({ x: p.x, y: h, z: p.z, s: 0.7 + rnd() * 0.8, c: pick(petals), rot: rnd() * 6.28 });
      }
    });

    /* Paving stones along the ring path and the spur from the beach. */
    var paving = [], stoneTones = [0x9a8f8a, 0x877e7c, 0xa79c94, 0x7a7272];
    function pave(x, z) {
      if (!W.onPath0(x, z) || inChannel(x, z, 7.6)) return;
      var h = W.groundAt0(x, z);
      if (h < 2 || W.gradAt0(x, z).mag > 0.5) return;
      paving.push({ x: x, y: h + 0.02, z: z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polar(pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 100; i++) [-0.8, 0, 0.8].forEach(function (off) { pave(off + (rnd() - 0.5) * 0.4, 41 + i * 0.56 + (rnd() - 0.5) * 0.2); });

    /* Tufts of grass. */
    var tufts = [], tuftPal = [[0x86c867, 0x5fa64c, 0x9bd574], [0x4b9454, 0x37804c, 0x60a862], [0x9fae66, 0x7f9052, 0xb4c078], [0x92d06c, 0x6cb455, 0xa9e07f], [0xc9b25c, 0xa68f44, 0xdcc873]];
    [420, 300, 180, 420, 300].forEach(function (count, sector) {
      for (var n = 0; n < count; n++) {
        var p = W.polar(54 + sector * 72 + 1 + rnd() * 70, 38.5 + rnd() * 61), h = W.groundAt0(p.x, p.z);
        if (h < 2.5 || W.onPath0(p.x, p.z) || inChannel(p.x, p.z, 7.6) || W.gradAt0(p.x, p.z).mag > 0.6) continue;
        tufts.push({ x: p.x, y: h, z: p.z, s: 0.7 + rnd() * 0.9, c: pick(tuftPal[sector]), rot: rnd() * 6.28 });
      }
    });

    /* Mushrooms that glow in the forest and the blossom grove. */
    var capGeo = new THREE.SphereGeometry(0.13, 7, 5), capMats = [new THREE.MeshBasicMaterial({ color: 0x9ff3ea }), new THREE.MeshBasicMaterial({ color: 0xc9a8ff })];
    [[1, 30], [3, 14]].forEach(function (pl) {
      for (var n = 0; n < pl[1]; n++) {
        var p = spot(pl[0], 41, 101, 1.3);
        if (!p) continue;
        var k = (rnd() * 2) | 0, cap = new THREE.Mesh(capGeo, capMats[k]);
        cap.scale.y = 0.7; cap.position.set(p.x, p.y + 0.16, p.z);
        cap.add(H.halo(k ? 0xa87cff : 0x5fe6da, 1.5, 0.42));
        isleGroups[0].near.add(cap);          // with the isle's other small things, so that it is not drawn from far away
      }
    });

    /* The spur to the black road gets paving stones from its own run of random numbers,
       so that everything else on the isle stays exactly where it has always been. */
    var rnd2 = H.rng(77);
    for (i = 0; i < 52; i++) [-0.8, 0, 0.8].forEach(function (side) {
      var x = 71.6 + i * 0.56 + (rnd2() - 0.5) * 0.2, z = side + (rnd2() - 0.5) * 0.4 - Math.sin(x * 0.3) * 0.5, h = W.groundAt0(x, z);
      if (h < 2 || W.gradAt0(x, z).mag > 0.5) return;
      paving.push({ x: x, y: h + 0.02, z: z, sx: 0.36 + rnd2() * 0.3, sz: 0.3 + rnd2() * 0.22, c: stoneTones[(rnd2() * 4) | 0], rot: rnd2() * 6.28 });
    });
    /* And the spur to the west road, added with Lantern Wood, from a run of its own again. */
    var rnd3 = H.rng(78);
    for (i = 0; i < 52; i++) [-0.8, 0, 0.8].forEach(function (side) {
      var x = -71.6 - i * 0.56 + (rnd3() - 0.5) * 0.2, z = side + (rnd3() - 0.5) * 0.4 - Math.sin(x * 0.3) * 0.5, h = W.groundAt0(x, z);
      if (h < 2 || W.gradAt0(x, z).mag > 0.5) return;
      paving.push({ x: x, y: h + 0.02, z: z, sx: 0.36 + rnd3() * 0.3, sz: 0.3 + rnd3() * 0.22, c: stoneTones[(rnd3() * 4) | 0], rot: rnd3() * 6.28 });
    });
    function clear(list) { return list.filter(function (t) { return !eastStrip(t.ox != null ? t.ox : t.x, t.oz != null ? t.oz : t.z); }); }
    reseat(paving);
    laneStones(0, paving, stoneTones);

    var G = isleGroups[0];
    instanced(0, G.far, GEO.trunk, flat(0x6a4630), clear(trunks), placeTrunk);
    instanced(0, G.far, GEO.round, flat(0xffffff), clear(rounds), placeBlobby);
    instanced(0, G.far, GEO.pine, flat(0xffffff), clear(cones), placeCone);
    instanced(0, G.far, GEO.rock, flat(0xffffff), clear(rocks), placeBlobby);
    instanced(0, G.near, GEO.rock, flat(0xffffff), clear(bushes), placeBlobby);
    instanced(0, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(0, G.near, GEO.tuft, flat(0xffffff), clear(tufts), placeUpright);
    instanced(0, G.near, GEO.petal, flat(0xffffff), clear(flowers), placeUpright);
  }

  /* ---------- Cinder Isle: burnt trees, ember trees, basalt columns, crystals, steam ---------- */
  function buildPlants1() {
    /* Everything here is set out against the paths Cinder Isle had before its far spur was laid (W.onPathCinder0),
       so that nothing which grew before has moved. What stood on the spur is cleared afterwards. */
    var rnd = H.rng(4107), G = isleGroups[1], i;
    var trunks = [], limbs = [], rounds = [], cones = [], rocks = [], columns = [], spikes = [], gems = [], bushes = [], tufts = [], flowers = [], paving = [], taken = [];
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    function spot(sector, rMin, rMax, gap) {
      for (var t = 0; t < 30; t++) {
        var p = W.polarOn(1, 54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin));
        if (W.keepClear(p.x, p.z)) continue;
        var h = W.groundAt0(p.x, p.z);
        if (h < 2.4 || W.gradAt0(p.x, p.z).mag > 0.42 || !free(p.x, p.z, gap)) continue;
        taken.push([p.x, p.z]);
        return { x: p.x, y: h, z: p.z };
      }
      return null;
    }
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    function times(n, fn) { for (var k = 0; k < n; k++) fn(k); }
    var CHAR = [0x2f2a30, 0x3a3438, 0x463c40], PALE = [0xb9ad98, 0xa39884, 0xcfc4ae], EMBER = [0xd9541e, 0xf08a2a, 0xb83a1a, 0xf2b23a];
    var DARK = [0x4a444e, 0x5a525c, 0x3c3640, 0x6a5a58], BASALT = [0x3f3a46, 0x4b4552, 0x35303c], GLASS = [0x1e1a26, 0x2a2434, 0x3a2f4a];

    /* A burnt tree: a bare trunk with a few stubs of branch. */
    function addBurnt(p, pal) {
      var th = 2.2 + rnd() * 1.8, c = pick(pal);
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th, w: 0.75 + rnd() * 0.3, c: c });
      times(2 + ((rnd() * 2) | 0), function () {
        limbs.push({ x: p.x, y: p.y + th * (0.45 + rnd() * 0.45), z: p.z, sx: 0.45, sy: 0.7 + rnd() * 0.7, sz: 0.45, rot: rnd() * 6.28, tilt: 0.7 + rnd() * 0.5, c: c });
      });
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 0.4, p.y + th + 0.3);
      H.addBlob(p.x, p.z, 0.75);
    }
    /* An ember tree: a black trunk under a crown the colour of coals. */
    function addEmber(p) {
      var th = 1.5 + rnd() * 1.1, fr = 1.2 + rnd() * 0.75, c = pick(EMBER), rot = rnd() * 6.28;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th, w: 0.9 + rnd() * 0.4, c: 0x2f2a30 });
      rounds.push({ x: p.x, y: p.y + th + fr * 0.55, z: p.z, sx: fr, sy: fr * (0.85 + rnd() * 0.25), sz: fr, c: c, rot: rot });
      rounds.push({ x: p.x + (rnd() - 0.5) * fr, y: p.y + th + fr * (1.0 + rnd() * 0.3), z: p.z + (rnd() - 0.5) * fr, sx: fr * 0.62, sy: fr * 0.6, sz: fr * 0.62, c: shade(c, 0.07), rot: rot + 1 });
      rounds.push({ x: p.x + (rnd() - 0.5) * fr, y: p.y + th + fr * 0.2, z: p.z + (rnd() - 0.5) * fr, sx: fr * 0.75, sy: fr * 0.5, sz: fr * 0.75, c: shade(c, -0.1), rot: rot + 2 });
      for (var k = 1; k <= 3; k++) { rounds[rounds.length - k].ox = p.x; rounds[rounds.length - k].oz = p.z; }
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 0.42, p.y + th + fr * 1.7);
      H.addBlob(p.x, p.z, fr * 1.05);
    }
    /* A charred pine. */
    function addPine(p) {
      var fr = 1.1 + rnd() * 0.6, fh = 3.6 + rnd() * 2.4, c = pick(CHAR), rot = rnd() * 6.28;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: 1.3, w: 0.9, c: 0x2a2428 });
      cones.push({ x: p.x, y: p.y + 0.9, z: p.z, r: fr, h: fh * 0.5, c: shade(c, -0.03), rot: rot });
      cones.push({ x: p.x, y: p.y + 0.9 + fh * 0.3, z: p.z, r: fr * 0.72, h: fh * 0.45, c: c, rot: rot + 0.6 });
      cones.push({ x: p.x, y: p.y + 0.9 + fh * 0.58, z: p.z, r: fr * 0.46, h: fh * 0.42, c: shade(c, 0.05), rot: rot + 1.2 });
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 0.45, p.y + fh + 1);
      H.addBlob(p.x, p.z, fr * 0.95);
    }
    /* A stand of six-sided basalt columns. */
    function addColumns(p) {
      var top = 0;
      times(5 + ((rnd() * 5) | 0), function (k) {
        var a = rnd() * 6.28, r = k === 0 ? 0 : 0.7 + rnd() * 1.0, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, hgt = 0.7 + rnd() * 2.6;
        columns.push({ x: x, y: W.groundAt0(x, z) + hgt, z: z, h: hgt + 0.6, w: 0.85 + rnd() * 0.45, c: pick(BASALT), rot: rnd() * 6.28 });
        top = Math.max(top, hgt);
      });
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 1.9, p.y + top);
      H.addBlob(p.x, p.z, 2.5);
    }
    /* Crystals: what the Forge breath works on. They glow. */
    function addCrystals(p, hex, lit) {
      times(3 + ((rnd() * 3) | 0), function (k) {
        var a = rnd() * 6.28, r = k === 0 ? 0 : 0.3 + rnd() * 0.35, s = k === 0 ? 1 : 0.45 + rnd() * 0.4;
        gems.push({ x: p.x + Math.cos(a) * r, y: p.y + 0.6 * s, z: p.z + Math.sin(a) * r, sx: s, sy: s, sz: s, rot: a, tilt: k === 0 ? 0 : 0.3 + rnd() * 0.4, c: hex });
      });
      if (eastStrip(p.x, p.z)) return;
      var halo = H.halo(hex, 4.6, 0.36);
      halo.position.set(p.x, p.y + 0.9, p.z); G.far.add(halo);
      H.addCollider(p.x, p.z, 0.5, p.y + 1.4);
      if (lit) H.glowSources.push({ x: p.x, y: p.y + 1.1, z: p.z, color: hex, power: 0.75, reach: 8 });
    }

    /* What grows where. Sector 0 is the ash plain that the black road arrives on. */
    times(16, function () { var p = spot(0, 41, 101, 3.2); if (p) addBurnt(p, CHAR); });
    times(34, function () { var p = spot(1, 41, 101, 3.2); if (p) addEmber(p); });
    times(10, function () { var p = spot(1, 41, 101, 3.0); if (p) addBurnt(p, CHAR); });
    times(13, function () { var p = spot(2, 41, 101, 5.5); if (p) addColumns(p); });
    times(22, function () { var p = spot(3, 41, 101, 3.2); if (p) addBurnt(p, PALE); });
    times(64, function () { var p = spot(4, 41, 101, 2.6); if (p) addPine(p); });
    times(12, function () { var p = spot(4, 41, 101, 3.0); if (p) addBurnt(p, CHAR); });
    [[0x62e8ff, 7], [0xff9a5a, 5], [0xb48cff, 9], [0xe9f06a, 7], [0xff7ad8, 5]].forEach(function (pl, sector) {
      times(pl[1], function (k) { var p = spot(sector, 41, 101, 2.2); if (p) addCrystals(p, pl[0], k % 2 === 0); });
    });

    [10, 22, 26, 8, 10].forEach(function (count, sector) {
      times(count, function () {
        var p = spot(sector, 41, 103, 1.6);
        if (!p) return;
        var size = 0.45 + rnd() * (sector === 2 ? 1.9 : 1.2), glass = sector === 2 && rnd() < 0.5;
        rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: size * (0.8 + rnd() * 0.5), sy: size * (0.55 + rnd() * 0.4), sz: size * (0.8 + rnd() * 0.5), c: pick(glass ? GLASS : DARK), rot: rnd() * 6.28 });
        if (size > 0.9 && !eastStrip(p.x, p.z)) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.1); H.addBlob(p.x, p.z, size); }
      });
    });
    times(16, function () {     // beach rocks
      var bp = W.polarOn(1, rnd() * 360, 97 + rnd() * 8), bs = 0.3 + rnd() * 0.7, lp = W.toLocal(1, bp.x, bp.z);
      if (inChannel(bp.x, bp.z, 11) || Math.hypot(lp.x - W.START.x, lp.z - W.START.z) < 9) return;
      rocks.push({ x: bp.x, y: W.groundAt0(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(DARK), rot: rnd() * 6.28 });
    });
    /* Spikes of black glass on the obsidian flats. */
    times(26, function () {
      var p = spot(2, 41, 101, 1.6);
      if (!p) return;
      var s = 0.7 + rnd() * 1.5;
      spikes.push({ x: p.x, y: p.y + s * 0.55, z: p.z, sx: s * (0.9 + rnd() * 0.6), sy: s, sz: s * (0.9 + rnd() * 0.6), rot: rnd() * 6.28, tilt: (rnd() - 0.5) * 0.5, c: pick(GLASS) });
      if (s > 1.2) H.addCollider(p.x, p.z, 0.4, p.y + s * 1.4);
    });

    var bushPal = [DARK, EMBER, GLASS, PALE, CHAR];
    [10, 26, 6, 14, 22].forEach(function (count, sector) {
      times(count, function () {
        var p = spot(sector, 41, 101, 1.5);
        if (!p) return;
        var s = 0.4 + rnd() * 0.45;
        bushes.push({ x: p.x, y: p.y + s * 0.45, z: p.z, sx: s * 1.25, sy: s, sz: s * 1.25, c: shade(pick(bushPal[sector]), -0.04), rot: rnd() * 6.28 });
      });
    });
    /* Fire lilies. */
    var lily = [null, [0xff8a2a, 0xffc23a, 0xff5a2a], null, [0xfff06a, 0xfff8c8, 0xe9d34a], [0xff8a2a, 0xffc23a]];
    [0, 110, 0, 80, 30].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(1, 54 + sector * 72 + 2 + rnd() * 68, 41 + rnd() * 59), h = W.groundAt0(p.x, p.z);
        if (h < 2.4 || W.onPathCinder0(p.x, p.z) || inChannel(p.x, p.z, 8) || W.gradAt0(p.x, p.z).mag > 0.5) return;
        flowers.push({ x: p.x, y: h, z: p.z, s: 0.7 + rnd() * 0.8, c: pick(lily[sector]), rot: rnd() * 6.28 });
      });
    });
    var tuftPal = [[0x8a8490, 0x6f6a76, 0x9c96a2], [0x9a6a58, 0x7c5244, 0xb27c64], [0x5c5470, 0x4a4360, 0x6c6484], [0xb4aa62, 0x968c4c, 0xc8be78], [0x6c6764, 0x58534f, 0x7e7974]];
    [220, 260, 120, 240, 200].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(1, 54 + sector * 72 + 1 + rnd() * 70, 38.5 + rnd() * 61), h = W.groundAt0(p.x, p.z);
        if (h < 2.5 || W.onPathCinder0(p.x, p.z) || inChannel(p.x, p.z, 7.6) || W.gradAt0(p.x, p.z).mag > 0.6) return;
        tufts.push({ x: p.x, y: h, z: p.z, s: 0.7 + rnd() * 0.9, c: pick(tuftPal[sector]), rot: rnd() * 6.28 });
      });
    });

    /* Paving stones along the ring path and the spur from the black road. */
    var stoneTones = [0x9d9498, 0x8a8286, 0xaaa0a2, 0x7c7478];
    function pave(x, z) {
      if (!W.onPathCinder0(x, z) || inChannel(x, z, 7.6)) return;
      var h = W.groundAt0(x, z);
      if (h < 2 || W.gradAt0(x, z).mag > 0.5) return;
      paving.push({ x: x, y: h + 0.02, z: z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polarOn(1, pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 100; i++) [-0.8, 0, 0.8].forEach(function (off) { var pp = W.toWorld(1, off + (rnd() - 0.5) * 0.4, 41 + i * 0.56 + (rnd() - 0.5) * 0.2); pave(pp.x, pp.z); });

    /* Steam vents on the sulphur terraces: a ring of pale stones round each. */
    H.vents = [];
    times(5, function () {
      var p = spot(3, 46, 96, 6);
      if (!p) return;
      times(7, function (k) {
        var a = k / 7 * H.TAU, x = p.x + Math.cos(a) * 0.9, z = p.z + Math.sin(a) * 0.9;
        rocks.push({ x: x, y: W.groundAt0(x, z) + 0.08, z: z, sx: 0.34, sy: 0.24, sz: 0.3, c: pick(PALE), rot: a });
      });
      H.vents.push({ x: p.x, y: p.y + 0.2, z: p.z });
    });

    /* Whatever stood where the village green now lies is cleared, and the paving round it is laid on the ground as it now is. */
    function clear(list) { return list.filter(function (t) { return !eastStrip(t.ox != null ? t.ox : t.x, t.oz != null ? t.oz : t.z); }); }
    trunks = clear(trunks); limbs = clear(limbs); rounds = clear(rounds); cones = clear(cones); rocks = clear(rocks); columns = clear(columns);
    spikes = clear(spikes); gems = clear(gems); bushes = clear(bushes); tufts = clear(tufts); flowers = clear(flowers);
    reseat(paving);
    laneStones(1, paving, stoneTones);
    damStones(paving, stoneTones);
    instanced(1, G.far, GEO.trunk, flat(0xffffff), trunks, placeTrunk);
    instanced(1, G.far, GEO.trunk, flat(0xffffff), limbs, placeTilted);
    instanced(1, G.far, GEO.round, flat(0xffffff), rounds, placeBlobby);
    instanced(1, G.far, GEO.pine, flat(0xffffff), cones, placeCone);
    instanced(1, G.far, GEO.rock, flat(0xffffff), rocks, placeBlobby);
    instanced(1, G.far, GEO.column, flat(0xffffff), columns, function (t, v, q, sc, e) { v.set(t.x, t.y, t.z); q.setFromEuler(e.set(0, t.rot, 0)); sc.set(t.w, t.h, t.w); });
    instanced(1, G.far, GEO.shard, flat(0xffffff), spikes, placeTilted);
    instanced(1, G.far, GEO.shard, new THREE.MeshBasicMaterial({ color: 0xffffff }), gems, placeTilted);
    instanced(1, G.near, GEO.rock, flat(0xffffff), bushes, placeBlobby);
    instanced(1, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(1, G.near, GEO.tuft, flat(0xffffff), tufts, placeUpright);
    instanced(1, G.near, GEO.petal, flat(0xffffff), flowers, placeUpright);
  }

  /* ---------- Lantern Wood: great old trees, dark pines, pale birches, ferns and glowing mushrooms ---------- */
  function buildPlants2() {
    var rnd = H.rng(5150), G = isleGroups[2], i;
    var trunks = [], logs = [], rounds = [], cones = [], rocks = [], bushes = [], ferns = [], flowers = [], paving = [], caps = [], taken = [];
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    function spot(sector, rMin, rMax, gap) {
      for (var t = 0; t < 30; t++) {
        var p = W.polarOn(2, 54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin));
        if (W.keepClear(p.x, p.z)) continue;
        var h = W.groundAt0(p.x, p.z);
        if (h < 2.4 || W.gradAt0(p.x, p.z).mag > 0.7 || !free(p.x, p.z, gap)) continue;
        taken.push([p.x, p.z]);
        return { x: p.x, y: h, z: p.z };
      }
      return null;
    }
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    function times(n, fn) { for (var k = 0; k < n; k++) fn(k); }
    var OAK = [0x2f6b3f, 0x2a5f44, 0x3a7a45, 0x23533a], PINE = [0x1f4a3c, 0x245541, 0x1a4034], BIRCH = [0x9fc45a, 0xb7d06a, 0x86b24e];
    var TEAL = [0x2f6f66, 0x3a8072, 0x275c58], FERN = [0x3f8a4a, 0x4c9a52, 0x357a44], BARK = [0x4a3a2c, 0x54422f, 0x3f3327], MOSS = [0x5f6f58, 0x6f7d62, 0x4f5f4c, 0x7a8468];

    /* A great tree: a thick trunk that goes up a long way, and a wide crown far overhead. The child walks under it. */
    function addGreat(p, pal) {
      var th = 6.5 + rnd() * 3.5, w = 2.6 + rnd() * 1.5, fr = 3.3 + rnd() * 1.5, c = pick(pal), rot = rnd() * 6.28;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th + fr * 0.4, w: w, c: pick(BARK) });
      rounds.push({ x: p.x, y: p.y + th + fr * 0.5, z: p.z, sx: fr, sy: fr * (0.62 + rnd() * 0.2), sz: fr, c: c, rot: rot });
      times(3, function (k) {
        var a = rot + k * 2.1 + rnd() * 0.5, r = fr * (0.55 + rnd() * 0.25), s = fr * (0.5 + rnd() * 0.2);
        rounds.push({ x: p.x + Math.cos(a) * r, y: p.y + th + fr * (0.25 + rnd() * 0.55), z: p.z + Math.sin(a) * r, sx: s, sy: s * 0.7, sz: s, c: shade(c, k === 0 ? 0.05 : -0.06), rot: a, ox: p.x, oz: p.z });
      });
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 0.25 * w, p.y + th + fr * 2);
      H.addBlob(p.x, p.z, fr * 1.2);
    }
    /* A tall dark pine. */
    function addPine(p) {
      var fr = 1.9 + rnd() * 0.9, fh = 9 + rnd() * 5, c = pick(PINE), rot = rnd() * 6.28;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: 3.2, w: 1.5, c: pick(BARK) });
      [[0, 1, 0.42, -0.05], [0.22, 0.8, 0.4, 0], [0.44, 0.6, 0.36, 0.04], [0.64, 0.4, 0.38, 0.08]].forEach(function (tier, k) {
        cones.push({ x: p.x, y: p.y + 2.4 + fh * tier[0], z: p.z, r: fr * tier[1], h: fh * tier[2], c: shade(c, tier[3]), rot: rot + k * 0.6 });
      });
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 0.45, p.y + fh + 2);
      H.addBlob(p.x, p.z, fr * 1.05);
    }
    /* A birch: a slim pale trunk and a small bright crown. */
    function addBirch(p) {
      var th = 4.2 + rnd() * 2.2, fr = 1.4 + rnd() * 0.7, c = pick(BIRCH), rot = rnd() * 6.28;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th, w: 0.8 + rnd() * 0.25, c: 0xe6e1d2 });
      rounds.push({ x: p.x, y: p.y + th + fr * 0.4, z: p.z, sx: fr, sy: fr * 1.05, sz: fr, c: c, rot: rot });
      rounds.push({ x: p.x + (rnd() - 0.5) * fr, y: p.y + th - fr * 0.1, z: p.z + (rnd() - 0.5) * fr, sx: fr * 0.7, sy: fr * 0.6, sz: fr * 0.7, c: shade(c, -0.06), rot: rot + 1, ox: p.x, oz: p.z });
      if (eastStrip(p.x, p.z)) return;
      H.addCollider(p.x, p.z, 0.26, p.y + th + fr * 1.6);
      H.addBlob(p.x, p.z, fr * 0.9);
    }
    /* A fallen trunk, lying where it fell. */
    function addLog(p) {
      var len = 3 + rnd() * 3.5, w = 1.6 + rnd() * 1.2;
      logs.push({ x: p.x, y: p.y + 0.2 * w, z: p.z, sx: w, sy: len, sz: w, tilt: Math.PI / 2, rot: rnd() * 6.28, c: pick(BARK) });
      if (!eastStrip(p.x, p.z)) H.addBlob(p.x, p.z, 1.4);
    }
    /* A mushroom that glows. Some carry a halo. */
    function addCap(p, hex, big) {
      var s = big ? 0.2 + rnd() * 0.12 : 0.11 + rnd() * 0.06;
      caps.push({ x: p.x, y: p.y + 0.1 + s * 0.4, z: p.z, sx: s, sy: s * 0.7, sz: s, rot: 0, c: hex });
      if (big && !eastStrip(p.x, p.z)) { var halo = H.halo(hex, 2.4, 0.4); halo.position.set(p.x, p.y + 0.3, p.z); G.near.add(halo); }
    }

    /* What grows where. Sector 0 is the birch grove that the black road arrives in. */
    times(46, function () { var p = spot(0, 15, 101, 3.2); if (p) addBirch(p); });
    times(10, function () { var p = spot(0, 15, 101, 7); if (p) addGreat(p, OAK); });
    times(34, function () { var p = spot(1, 15, 101, 6.5); if (p) addGreat(p, OAK); });
    times(18, function () { var p = spot(1, 15, 101, 3.6); if (p) addPine(p); });
    times(70, function () { var p = spot(2, 15, 101, 3.6); if (p) addPine(p); });
    times(8, function () { var p = spot(2, 15, 101, 7); if (p) addGreat(p, TEAL); });
    times(26, function () { var p = spot(3, 15, 101, 6.5); if (p) addGreat(p, TEAL); });
    times(20, function () { var p = spot(3, 15, 101, 3.2); if (p) addBirch(p); });
    times(30, function () { var p = spot(4, 15, 101, 6.5); if (p) addGreat(p, OAK); });
    times(26, function () { var p = spot(4, 15, 101, 3.6); if (p) addPine(p); });
    [3, 4, 3, 2, 4].forEach(function (count, sector) { times(count, function () { var p = spot(sector, 20, 99, 3); if (p) addLog(p); }); });

    [10, 14, 22, 10, 12].forEach(function (count, sector) {
      times(count, function () {
        var p = spot(sector, 15, 103, 1.6);
        if (!p) return;
        var size = 0.45 + rnd() * 1.3;
        rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: size * (0.8 + rnd() * 0.5), sy: size * (0.55 + rnd() * 0.4), sz: size * (0.8 + rnd() * 0.5), c: pick(MOSS), rot: rnd() * 6.28 });
        if (size > 0.9 && !eastStrip(p.x, p.z)) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.1); H.addBlob(p.x, p.z, size); }
      });
    });
    times(14, function () {     // beach rocks
      var bp = W.polarOn(2, rnd() * 360, 97 + rnd() * 8), bs = 0.3 + rnd() * 0.7, lp = W.toLocal(2, bp.x, bp.z);
      if (Math.hypot(lp.x - W.START.x, lp.z - W.START.z) < 9) return;
      rocks.push({ x: bp.x, y: W.groundAt0(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(MOSS), rot: rnd() * 6.28 });
    });

    var bushPal = [BIRCH, OAK, PINE, TEAL, FERN];
    [30, 40, 20, 36, 44].forEach(function (count, sector) {
      times(count, function () {
        var p = spot(sector, 15, 101, 1.5);
        if (!p) return;
        var s = 0.45 + rnd() * 0.5;
        bushes.push({ x: p.x, y: p.y + s * 0.45, z: p.z, sx: s * 1.25, sy: s, sz: s * 1.25, c: shade(pick(bushPal[sector]), -0.03), rot: rnd() * 6.28 });
      });
    });
    /* Ferns everywhere, thickest in the hollow. */
    var fernPal = [[0x6fae58, 0x86c067, 0x5a9a4c], [0x3f8a4a, 0x357a44, 0x4c9a52], [0x2f6a4e, 0x275c48, 0x3a7a5a], [0x3a8072, 0x2f6f66, 0x4a9080], [0x4c9a52, 0x62b060, 0x3f8a4a]];
    [240, 300, 200, 280, 420].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(2, 54 + sector * 72 + 1 + rnd() * 70, 14 + rnd() * 86), h = W.groundAt0(p.x, p.z), lp = W.toLocal(2, p.x, p.z);
        if (h < 2.5 || W.onPathWood0(p.x, p.z) || W.gradAt0(p.x, p.z).mag > 0.75 || onRing(lp.x, lp.z)) return;
        ferns.push({ x: p.x, y: h - 0.06, z: p.z, s: 1.9 + rnd() * 1.7, c: pick(fernPal[sector]), rot: rnd() * 6.28 });
      });
    });
    /* Bluebells and wood anemones where the light gets in. */
    var bells = [[0x8fb0ff, 0xf4f7ff, 0xb9c8ff], null, null, [0xc9a8ff, 0xf0e8ff], [0x8fb0ff, 0xf4f7ff]];
    [170, 0, 0, 70, 130].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(2, 54 + sector * 72 + 2 + rnd() * 68, 16 + rnd() * 84), h = W.groundAt0(p.x, p.z), lp = W.toLocal(2, p.x, p.z);
        if (h < 2.4 || W.onPathWood0(p.x, p.z) || W.gradAt0(p.x, p.z).mag > 0.6 || onRing(lp.x, lp.z)) return;
        flowers.push({ x: p.x, y: h, z: p.z, s: 0.7 + rnd() * 0.7, c: pick(bells[sector]), rot: rnd() * 6.28 });
      });
    });
    /* Glowing mushrooms, most of them in the dell. */
    [[0, 8, 0x9ff3ea], [1, 16, 0x9ff3ea], [2, 12, 0xc9a8ff], [3, 50, 0x9ff3ea], [3, 22, 0xffc87a], [4, 14, 0xc9a8ff]].forEach(function (pl) {
      times(pl[1], function (k) { var p = spot(pl[0], 15, 101, 1.2); if (p) addCap(p, pl[2], k % 3 === 0); });
    });

    /* Mossy paving along the ring path and the spur, but not across the stone floors of the rings. */
    function onRing(lx, lz) {
      if (Math.hypot(lx - W.GREAT.x, lz - W.GREAT.z) < H.RING.R + 0.5) return true;
      for (var n = 0; n < W.CH.length; n++) if (Math.hypot(lx - W.CH[n].cx * W.DECK_R, lz - W.CH[n].cz * W.DECK_R) < H.RING.R + 0.5) return true;
      return false;
    }
    var stoneTones = [0x7f8a78, 0x6f7a6a, 0x8d9684, 0x626c5e];
    function pave(lx, lz) {
      var q = W.toWorld(2, lx, lz), h;
      if (!W.onPathWood0(q.x, q.z) || onRing(lx, lz)) return;
      h = W.groundAt0(q.x, q.z);
      if (h < 2 || W.gradAt0(q.x, q.z).mag > 0.85) return;
      paving.push({ x: q.x, y: h + 0.02, z: q.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polar(pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 152; i++) [-0.8, 0, 0.8].forEach(function (off) { pave(off + (rnd() - 0.5) * 0.4, 12 + i * 0.56 + (rnd() - 0.5) * 0.2); });
    /* Whatever grew where the village green now lies is cleared, and the paving round it is laid on the ground as it now is. */
    function clear(list) { return list.filter(function (t) { return !eastStrip(t.ox != null ? t.ox : t.x, t.oz != null ? t.oz : t.z); }); }
    trunks = clear(trunks); logs = clear(logs); rounds = clear(rounds); cones = clear(cones); rocks = clear(rocks);
    bushes = clear(bushes); ferns = clear(ferns); flowers = clear(flowers); caps = clear(caps);
    reseat(paving);
    laneStones(2, paving, stoneTones);
    spurStones(2, paving, stoneTones);

    instanced(2, G.far, GEO.trunk, flat(0xffffff), trunks, placeTrunk);
    instanced(2, G.far, GEO.trunk, flat(0xffffff), logs, placeTilted);
    instanced(2, G.far, GEO.round, flat(0xffffff), rounds, placeBlobby);
    instanced(2, G.far, GEO.pine, flat(0xffffff), cones, placeCone);
    instanced(2, G.far, GEO.rock, flat(0xffffff), rocks, placeBlobby);
    instanced(2, G.near, GEO.rock, flat(0xffffff), bushes, placeBlobby);
    instanced(2, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(2, G.near, GEO.petal, flat(0xffffff), ferns, placeUpright);        // a fern is a wide green shuttlecock
    instanced(2, G.near, GEO.petal, flat(0xffffff), flowers, placeUpright);
    instanced(2, G.near, GEO.round, new THREE.MeshBasicMaterial({ color: 0xffffff }), caps, placeBlobby);
  }

  /* ---------- Saffron Sands: palms where there is water, tall cactus, red boulders, dry grass, and the pillars of courts long gone ---------- */
  function buildPlants3() {
    var rnd = H.rng(5160), G = isleGroups[3], i;
    var trunks = [], fronds = [], rounds = [], rocks = [], tufts = [], flowers = [], paving = [], columns = [], taken = [];
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    function fit(p, gap, steep) {
      if (W.keepClear(p.x, p.z) || W.onPathSand0(p.x, p.z)) return null;
      var h = W.groundAt(p.x, p.z);
      if (h < 2.4 || W.gradAt(p.x, p.z).mag > (steep || 0.5) || !free(p.x, p.z, gap)) return null;
      taken.push([p.x, p.z]);
      return { x: p.x, y: h, z: p.z };
    }
    function spot(sector, rMin, rMax, gap, steep) {
      for (var t = 0; t < 30; t++) {
        var q = fit(W.polarOn(3, 54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin)), gap, steep);
        if (q) return q;
      }
      return null;
    }
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    function times(n, fn) { for (var k = 0; k < n; k++) fn(k); }
    var PALM = [0x5fa04e, 0x4f8f48, 0x73b05a], CACTUS = [0x5f8a5a, 0x6f9a62, 0x55804f], ROCK = [0xb5694a, 0xc27a52, 0x9c5a44, 0xcf8f6a];
    var STRAW = [0xd9c27a, 0xc9ae66, 0xe6d08a, 0xbfa35a], HUSK = [0x8a6a48, 0x7a5c3e], BLOOM = [0xff8fb0, 0xfff0cf, 0xffb060];

    /* A palm: a slim trunk and a crown of long leaves that droop. */
    function addPalm(p, tall) {
      var th = (tall ? 4.6 : 3.4) + rnd() * 1.6, c = pick(PALM), rot = rnd() * 6.28, n = 7, k;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th, w: 1.25, c: pick(HUSK) });
      for (k = 0; k < n; k++) {
        fronds.push({ x: p.x, y: p.y + th - 0.1, z: p.z, sx: 0.5 + rnd() * 0.15, sy: 2.3 + rnd() * 0.7, sz: 0.12, tilt: 1.75 + rnd() * 0.35, rot: rot + k * H.TAU / n + (rnd() - 0.5) * 0.3, c: shade(c, k % 2 ? -0.05 : 0.03) });
      }
      rounds.push({ x: p.x, y: p.y + th, z: p.z, sx: 0.34, sy: 0.3, sz: 0.34, c: shade(c, -0.1), rot: rot });
      H.addCollider(p.x, p.z, 0.3, p.y + th + 1);
      H.addBlob(p.x, p.z, 1.9);
    }
    /* A tall cactus: a thick stem with a rounded top, and sometimes an arm or two. */
    function addCactus(p) {
      var h = 2.2 + rnd() * 2.2, c = pick(CACTUS), w = 2.1 + rnd() * 0.7, rot = rnd() * 6.28, arms = (rnd() * 3) | 0, k;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: h, w: w, c: c });
      rounds.push({ x: p.x, y: p.y + h + 0.1, z: p.z, sx: 0.19 * w, sy: 0.3, sz: 0.19 * w, c: c, rot: 0 });
      for (k = 0; k < arms; k++) {
        var a = rot + k * 2.4 + rnd() * 0.6, ay = p.y + h * (0.35 + rnd() * 0.25), ah = h * (0.3 + rnd() * 0.25), ox = Math.cos(a) * 0.62, oz = Math.sin(a) * 0.62;
        rounds.push({ x: p.x + ox * 0.55, y: ay, z: p.z + oz * 0.55, sx: 0.34, sy: 0.22, sz: 0.34, c: c, rot: a });
        trunks.push({ x: p.x + ox, y: ay, z: p.z + oz, h: ah, w: w * 0.62, c: c });
        rounds.push({ x: p.x + ox, y: ay + ah + 0.08, z: p.z + oz, sx: 0.115 * w, sy: 0.2, sz: 0.115 * w, c: c, rot: 0 });
      }
      H.addCollider(p.x, p.z, 0.5, p.y + h + 0.6);
      H.addBlob(p.x, p.z, 1.0);
    }
    function addRock(p, big) {
      var size = big ? 1.0 + rnd() * 1.5 : 0.4 + rnd() * 0.7;
      rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: size * (0.8 + rnd() * 0.5), sy: size * (0.6 + rnd() * 0.5), sz: size * (0.8 + rnd() * 0.5), c: pick(ROCK), rot: rnd() * 6.28 });
      if (size > 0.9) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.2); H.addBlob(p.x, p.z, size); }
    }

    /* Palms stand in a ring round the hollow where the village is: there is water under it. */
    [62, 84, 108, 132, 158, 184, 210, 236, 300, 330].forEach(function (deg) {
      var a = deg * Math.PI / 180, r = 21 + rnd() * 2.5, q = fit(W.toWorld(3, W.GREEN.x + Math.cos(a) * r, W.GREEN.z + Math.sin(a) * r), 3, 0.7);
      if (q) addPalm(q, true);
    });
    /* What grows where. Sector 0 is where the road arrives. */
    times(7, function () { var p = spot(0, 48, 100, 6); if (p) addPalm(p); });
    times(8, function () { var p = spot(0, 46, 100, 5); if (p) addCactus(p); });
    times(26, function () { var p = spot(1, 46, 100, 5); if (p) addCactus(p); });
    times(10, function () { var p = spot(1, 46, 100, 4, 0.6); if (p) addRock(p, true); });
    times(30, function () { var p = spot(2, 44, 101, 4, 0.7); if (p) addRock(p, true); });
    times(10, function () { var p = spot(2, 46, 100, 5); if (p) addCactus(p); });
    times(12, function () { var p = spot(3, 46, 100, 5); if (p) addCactus(p); });
    times(12, function () { var p = spot(3, 44, 101, 4, 0.7); if (p) addRock(p, true); });
    times(14, function () { var p = spot(4, 46, 100, 5); if (p) addCactus(p); });
    times(14, function () { var p = spot(4, 44, 101, 4, 0.7); if (p) addRock(p, true); });
    times(4, function () { var p = spot(4, 80, 100, 6); if (p) addPalm(p); });
    [14, 16, 18, 14, 16].forEach(function (count, sector) { times(count, function () { var p = spot(sector, 16, 102, 1.6, 0.8); if (p) addRock(p); }); });
    times(14, function () {     // beach rocks
      var bp = W.polarOn(3, rnd() * 360, 97 + rnd() * 8), bs = 0.3 + rnd() * 0.7, lp = W.toLocal(3, bp.x, bp.z);
      if (Math.hypot(lp.x - W.START.x, lp.z - W.START.z) < 9 || Math.abs(lp.x) < 5 && lp.z > 90) return;
      rocks.push({ x: bp.x, y: W.groundAt(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(ROCK), rot: rnd() * 6.28 });
    });
    /* The pillars of a court long gone, in a line beside the far shore. Some still stand tall. */
    for (i = 0; i < 9; i++) {
      var cp = W.polarOn(3, 272 + i * 2.1, 91 + Math.sin(i * 1.3) * 0.6), ch = [3.4, 1.2, 2.8, 3.6, 0.7, 2.2, 3.1, 1.6, 0.9][i], cy = W.groundAt(cp.x, cp.z);
      if (W.keepClear(cp.x, cp.z)) continue;
      columns.push({ x: cp.x, top: cy + ch, z: cp.z, h: ch + 0.5, w: 0.82, c: pick([0xe0cba4, 0xd4bc94, 0xc9b08a]), rot: rnd() * 6.28 });
      H.addCollider(cp.x, cp.z, 0.6, cy + ch);
      H.addBlob(cp.x, cp.z, 0.9);
      taken.push([cp.x, cp.z]);
    }
    /* Dry grass on the gentler sand, and a few flowers where the ground is low. */
    [240, 300, 260, 240, 280].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(3, 54 + sector * 72 + 1 + rnd() * 70, 14 + rnd() * 87), h = W.groundAt(p.x, p.z);
        if (h < 2.5 || W.onPathSand0(p.x, p.z) || W.gradAt(p.x, p.z).mag > 0.6 || W.keepClear(p.x, p.z) && Math.hypot(p.x - W.GREENS[3].x, p.z - W.GREENS[3].z) < W.GREEN.r1) return;
        var lp = W.toLocal(3, p.x, p.z), on = false, n;
        for (n = 0; n < W.CH.length; n++) if (Math.hypot(lp.x - W.CH[n].cx * W.DECK_R, lp.z - W.CH[n].cz * W.DECK_R) < H.RING.R + 0.6) on = true;
        if (on || Math.hypot(lp.x - W.GREAT.x, lp.z - W.GREAT.z) < H.RING.R + 0.6) return;
        tufts.push({ x: p.x, y: h - 0.03, z: p.z, s: 0.8 + rnd() * 1.3, c: pick(STRAW), rot: rnd() * 6.28 });
        if (h < 4.6 && rnd() < 0.16) flowers.push({ x: p.x + 0.4, y: h, z: p.z + 0.3, s: 0.6 + rnd() * 0.5, c: pick(BLOOM), rot: rnd() * 6.28 });
      });
    });

    /* Pale flagstones along the ring path and the spur, but not across the floors of the courts. */
    function onFloor(lx, lz) {
      if (Math.hypot(lx - W.GREAT.x, lz - W.GREAT.z) < H.RING.R + 0.5) return true;
      for (var n = 0; n < W.CH.length; n++) if (Math.hypot(lx - W.CH[n].cx * W.DECK_R, lz - W.CH[n].cz * W.DECK_R) < H.RING.R + 0.5) return true;
      return false;
    }
    var stoneTones = [0xe0d0b0, 0xd2bf9c, 0xeadcc0, 0xc4b08c];
    function pave(lx, lz) {
      var q = W.toWorld(3, lx, lz), h;
      if (!W.onPathSand0(q.x, q.z) || onFloor(lx, lz)) return;
      h = W.groundAt(q.x, q.z);
      if (h < 2 || W.gradAt(q.x, q.z).mag > 0.85) return;
      paving.push({ x: q.x, y: h + 0.02, z: q.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polar(pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 152; i++) [-0.8, 0, 0.8].forEach(function (off) { pave(off + (rnd() - 0.5) * 0.4, 12 + i * 0.56 + (rnd() - 0.5) * 0.2); });
    laneStones(3, paving, stoneTones);
    /* Whatever grew where the far spur now runs is cleared, and the spur is paved from a run of random numbers of its own,
       so that everything else in the sands stays exactly where it has always been. */
    function clear(list) { return list.filter(function (t) { return !farStrip(3, t.x, t.z); }); }
    rocks = clear(rocks); tufts = clear(tufts); flowers = clear(flowers);
    spurStones(3, paving, stoneTones);

    instanced(3, G.far, GEO.trunk, flat(0xffffff), trunks, placeTrunk);
    instanced(3, G.far, GEO.pine, flat(0xffffff, { side: THREE.DoubleSide }), fronds, placeTilted);
    instanced(3, G.far, GEO.round, flat(0xffffff), rounds, placeBlobby);
    instanced(3, G.far, GEO.rock, flat(0xffffff), rocks, placeBlobby);
    instanced(3, G.far, GEO.column, flat(0xffffff), columns, function (t, v, q, sc, e) { v.set(t.x, t.top, t.z); q.setFromEuler(e.set(0, t.rot, 0)); sc.set(t.w, t.h, t.w); });
    instanced(3, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(3, G.near, GEO.tuft, flat(0xffffff), tufts, placeUpright);
    instanced(3, G.near, GEO.petal, flat(0xffffff), flowers, placeUpright);
  }

  /* ---------- Jade Jungle: great trees with their crowns far overhead, palms, bamboo, broad leaves, bright flowers,
     fruit that glows, and water falling from Parrot Rock ---------- */
  function buildPlants4() {
    /* Everything here is set out against the paths Jade Jungle had before its far spur was laid (W.onPathFirst),
       so that nothing which grew before has moved. What stood on the spur is cleared afterwards. */
    var rnd = H.rng(5170), G = isleGroups[4], i;
    var trunks = [], roots = [], fronds = [], rounds = [], rocks = [], bushes = [], ferns = [], flowers = [], paving = [], fruit = [], taken = [];
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    function wet(x, z) { return Math.hypot(x - W.POOL.x, z - W.POOL.z) < 8.5; }       // the pool and its banks
    function fit(p, gap, steep) {
      if (W.keepClear(p.x, p.z) || W.onPathFirst(4, p.x, p.z) || wet(p.x, p.z)) return null;
      var h = W.groundAt(p.x, p.z);
      if (h < 2.4 || W.gradAt(p.x, p.z).mag > (steep || 0.6) || !free(p.x, p.z, gap)) return null;
      taken.push([p.x, p.z]);
      return { x: p.x, y: h, z: p.z };
    }
    function spot(sector, rMin, rMax, gap, steep) {
      for (var t = 0; t < 30; t++) {
        var q = fit(W.polarOn(4, 54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin)), gap, steep);
        if (q) return q;
      }
      return null;
    }
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    function times(n, fn) { for (var k = 0; k < n; k++) fn(k); }
    var CANOPY = [0x2f8a4a, 0x3a9a4f, 0x278050, 0x45a845], DEEP = [0x1f6a48, 0x267a52, 0x1a5c44], PALM = [0x4fa04e, 0x5fb05a, 0x3f9048];
    var BAMBOO = [0x9ab85a, 0x86a84e, 0xb0c868], BARK = [0x5a4632, 0x6a523a, 0x4a3a2c], MOSS = [0x5f7a5a, 0x6f8a62, 0x4f6a52, 0x7a8f6a];
    var LEAF = [0x3fa055, 0x55b860, 0x2f9050, 0x6ac85f], BLOOM = [0xff6fa8, 0xffd84d, 0xff8a3a, 0xf4f0ff, 0xc878f0], GLOW = [0xffc85a, 0x8af0d0, 0xffa0d8];

    /* A great tree: roots like walls at its foot, a trunk that goes up a long way, a wide crown, and vines hanging from it. */
    function addGreat(p, pal) {
      var th = 8 + rnd() * 4.5, w = 3.0 + rnd() * 1.6, fr = 4.0 + rnd() * 1.8, c = pick(pal), rot = rnd() * 6.28, bark = pick(BARK);
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th + fr * 0.4, w: w, c: bark });
      times(3, function (k) {
        var a = rot + k * 2.09 + rnd() * 0.4;
        roots.push({ x: p.x + Math.sin(a) * 1.7, y: p.y - 0.25, z: p.z + Math.cos(a) * 1.7, sx: 0.7, sy: 2.9 + rnd() * 0.5, sz: 2.2, tilt: 0.62, rot: a + Math.PI, c: bark });      // it leans in to meet the trunk
      });
      rounds.push({ x: p.x, y: p.y + th + fr * 0.5, z: p.z, sx: fr, sy: fr * (0.55 + rnd() * 0.2), sz: fr, c: c, rot: rot });
      times(4, function (k) {
        var a = rot + k * 1.57 + rnd() * 0.5, r = fr * (0.55 + rnd() * 0.3), s = fr * (0.5 + rnd() * 0.2);
        rounds.push({ x: p.x + Math.cos(a) * r, y: p.y + th + fr * (0.2 + rnd() * 0.5), z: p.z + Math.sin(a) * r, sx: s, sy: s * 0.65, sz: s, c: shade(c, k % 2 ? 0.05 : -0.06), rot: a });
        if (k < 3) {
          var len = 3 + rnd() * 3.5;
          trunks.push({ x: p.x + Math.cos(a) * r * 0.9, y: p.y + th + fr * 0.2 - len, z: p.z + Math.sin(a) * r * 0.9, h: len, w: 0.26, c: 0x4f8a4a });
        }
      });
      H.addCollider(p.x, p.z, 0.27 * w, p.y + th + fr * 2);
      H.addBlob(p.x, p.z, fr * 1.2);
    }
    /* A palm: a slim trunk and a crown of long leaves that droop. */
    function addPalm(p) {
      var th = 4.2 + rnd() * 2.4, c = pick(PALM), rot = rnd() * 6.28, n = 7, k;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th, w: 1.25, c: pick(BARK) });
      for (k = 0; k < n; k++) {
        fronds.push({ x: p.x, y: p.y + th - 0.1, z: p.z, sx: 0.5 + rnd() * 0.15, sy: 2.4 + rnd() * 0.8, sz: 0.12, tilt: 1.75 + rnd() * 0.35, rot: rot + k * H.TAU / n + (rnd() - 0.5) * 0.3, c: shade(c, k % 2 ? -0.05 : 0.03) });
      }
      rounds.push({ x: p.x, y: p.y + th, z: p.z, sx: 0.34, sy: 0.3, sz: 0.34, c: shade(c, -0.1), rot: rot });
      H.addCollider(p.x, p.z, 0.3, p.y + th + 1);
      H.addBlob(p.x, p.z, 1.9);
    }
    /* A clump of bamboo: tall thin canes, each with a tuft of leaves at its top. Now and then a fruit hangs in it and glows. */
    function addBamboo(p, lit) {
      var n = 5 + ((rnd() * 4) | 0), top = 0;
      times(n, function (k) {
        var a = rnd() * 6.28, r = k === 0 ? 0 : 0.25 + rnd() * 0.6, h = 5 + rnd() * 3.5, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, c = pick(BAMBOO);
        trunks.push({ x: x, y: p.y, z: z, h: h, w: 0.42 + rnd() * 0.16, c: c });
        rounds.push({ x: x, y: p.y + h, z: z, sx: 0.5, sy: 0.8, sz: 0.5, c: shade(c, -0.08), rot: a });
        top = Math.max(top, h);
      });
      H.addCollider(p.x, p.z, 0.75, p.y + top);
      H.addBlob(p.x, p.z, 1.5);
      if (lit) addFruit(p.x + 0.85, p.y + 1.5 + rnd() * 0.6, p.z + 0.3, pick(GLOW), true);
    }
    /* A plant with a few very big leaves that stand up and lean out. */
    function addBroad(p) {
      var th = 0.9 + rnd() * 0.8, c = pick(LEAF), rot = rnd() * 6.28, n = 5 + ((rnd() * 2) | 0), k;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th, w: 1.0, c: 0x6a8a4a });
      for (k = 0; k < n; k++) {
        fronds.push({ x: p.x, y: p.y + th - 0.1, z: p.z, sx: 0.85 + rnd() * 0.25, sy: 1.9 + rnd() * 0.8, sz: 0.1, tilt: 0.75 + rnd() * 0.5, rot: rot + k * H.TAU / n + (rnd() - 0.5) * 0.4, c: shade(c, k % 2 ? -0.05 : 0.04) });
      }
      H.addCollider(p.x, p.z, 0.22, p.y + th + 0.8);
      H.addBlob(p.x, p.z, 1.3);
    }
    function addRock(p, big) {
      var size = big ? 1.0 + rnd() * 1.4 : 0.4 + rnd() * 0.7;
      rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: size * (0.8 + rnd() * 0.5), sy: size * (0.55 + rnd() * 0.45), sz: size * (0.8 + rnd() * 0.5), c: pick(MOSS), rot: rnd() * 6.28 });
      if (size > 0.9) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.2); H.addBlob(p.x, p.z, size); }
    }
    /* A fruit that glows. Some carry a halo. */
    function addFruit(x, y, z, hex, halo) {
      var s = 0.13 + rnd() * 0.05;
      fruit.push({ x: x, y: y, z: z, sx: s, sy: s * 1.25, sz: s, rot: 0, c: hex });
      if (halo) { var h = H.halo(hex, 2.6, 0.42); h.position.set(x, y, z); G.near.add(h); }
    }
    /* The far spur was laid when Longstrand was found. A tree or a rock that would stand on it is still set out, so that
       every draw of random numbers falls as it always did, and is then taken away again whole: trunk, crown, shadow and all. */
    function spared(fn) {
      return function (p, arg) {
        if (!farStrip(4, p.x, p.z)) { fn(p, arg); return; }
        var lists = [trunks, roots, fronds, rounds, rocks, fruit], lens = lists.map(function (l) { return l.length; }), nb = blobs.length, nh = G.near.children.length, keep = H.addCollider;
        H.addCollider = function (x, z, r, top) { return { x: x, z: z, r: r, top: -999 }; };      // it stops nobody
        fn(p, arg);
        H.addCollider = keep;
        lists.forEach(function (l, n) { l.length = lens[n]; });
        blobs.length = nb;
        while (G.near.children.length > nh) G.near.remove(G.near.children[G.near.children.length - 1]);
      };
    }
    addGreat = spared(addGreat); addPalm = spared(addPalm); addBamboo = spared(addBamboo); addBroad = spared(addBroad); addRock = spared(addRock);

    /* What grows where. Sector 0 is where the road arrives: palms and broad leaves, and the light gets in. */
    times(16, function () { var p = spot(0, 15, 100, 5); if (p) addPalm(p); });
    times(22, function () { var p = spot(0, 15, 100, 3.4); if (p) addBroad(p); });
    times(6, function () { var p = spot(0, 15, 100, 8); if (p) addGreat(p, CANOPY); });
    times(26, function (k) { var p = spot(1, 15, 100, 4.2); if (p) addBamboo(p, k % 4 === 0); });
    times(14, function () { var p = spot(1, 15, 100, 8); if (p) addGreat(p, CANOPY); });
    times(30, function () { var p = spot(2, 15, 100, 7.5); if (p) addGreat(p, DEEP); });
    times(12, function () { var p = spot(2, 15, 100, 3.4); if (p) addBroad(p); });
    times(22, function () { var p = spot(3, 15, 100, 7.5); if (p) addGreat(p, DEEP); });
    times(12, function () { var p = spot(3, 15, 100, 5); if (p) addPalm(p); });
    times(10, function (k) { var p = spot(3, 15, 100, 4.2); if (p) addBamboo(p, k % 3 === 0); });
    times(18, function () { var p = spot(4, 15, 100, 8); if (p) addGreat(p, CANOPY); });
    times(20, function () { var p = spot(4, 15, 100, 3.4); if (p) addBroad(p); });
    times(10, function () { var p = spot(4, 15, 100, 5); if (p) addPalm(p); });
    [10, 12, 20, 14, 10].forEach(function (count, sector) { times(count, function (k) { var p = spot(sector, 15, 102, 1.6, 0.8); if (p) addRock(p, k % 3 === 0); }); });
    times(14, function () {     // beach rocks
      var bp = W.polarOn(4, rnd() * 360, 97 + rnd() * 8), bs = 0.3 + rnd() * 0.7, lp = W.toLocal(4, bp.x, bp.z);
      if (Math.hypot(lp.x - W.START.x, lp.z - W.START.z) < 9 || Math.abs(lp.x) < 5 && lp.z > 90) return;
      rocks.push({ x: bp.x, y: W.groundAt(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(MOSS), rot: rnd() * 6.28 });
    });
    /* Low bushes you can walk through, and glowing fruit on some of them. */
    var bushPal = [LEAF, BAMBOO, DEEP, CANOPY, LEAF];
    [36, 30, 40, 36, 40].forEach(function (count, sector) {
      times(count, function (k) {
        var p = spot(sector, 15, 101, 1.5, 0.75);
        if (!p) return;
        var s = 0.5 + rnd() * 0.55;
        bushes.push({ x: p.x, y: p.y + s * 0.45, z: p.z, sx: s * 1.25, sy: s, sz: s * 1.25, c: shade(pick(bushPal[sector]), -0.03), rot: rnd() * 6.28 });
        if (k % 9 === 0) addFruit(p.x, p.y + s * 1.05, p.z, pick(GLOW), k % 18 === 0);
      });
    });
    /* Ferns and flowers everywhere the ground is not too steep, but not across the floors of the balances. */
    function onFloor(lx, lz) {
      if (Math.hypot(lx - W.GREAT.x, lz - W.GREAT.z) < H.RING.R + 0.6) return true;
      for (var n = 0; n < W.CH.length; n++) if (Math.hypot(lx - W.CH[n].cx * W.DECK_R, lz - W.CH[n].cz * W.DECK_R) < H.RING.R + 0.6) return true;
      return false;
    }
    var fernPal = [[0x6fc060, 0x86d06f, 0x5aae54], [0x8fb858, 0x7aa84c, 0xa2c868], [0x2f7a52, 0x276a4c, 0x3a8a5c], [0x3f9060, 0x348052, 0x4aa06a], [0x55b860, 0x6ac86a, 0x45a854]];
    [300, 260, 320, 300, 320].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(4, 54 + sector * 72 + 1 + rnd() * 70, 14 + rnd() * 87), h = W.groundAt(p.x, p.z), lp = W.toLocal(4, p.x, p.z);
        if (h < 2.5 || W.onPathFirst(4, p.x, p.z) || W.onLane(p.x, p.z) || W.gradAt(p.x, p.z).mag > 0.75 || onFloor(lp.x, lp.z) || W.onGreen(p.x, p.z, -2) || Math.hypot(p.x - W.POOL.x, p.z - W.POOL.z) < 4.6) return;
        ferns.push({ x: p.x, y: h - 0.06, z: p.z, s: 1.9 + rnd() * 2.0, c: pick(fernPal[sector]), rot: rnd() * 6.28 });
        if (rnd() < 0.2) flowers.push({ x: p.x + 0.5, y: h, z: p.z + 0.4, s: 0.8 + rnd() * 0.7, c: pick(BLOOM), rot: rnd() * 6.28 });
      });
    });

    /* Mossy flagstones along the ring path and the spur, but not across the floors of the balances. */
    var stoneTones = [0x8f957e, 0x7c836e, 0xa0a58c, 0x6e7562];
    function pave(lx, lz) {
      var q = W.toWorld(4, lx, lz), h;
      if (!W.onPathFirst(4, q.x, q.z) || onFloor(lx, lz)) return;
      h = W.groundAt(q.x, q.z);
      if (h < 2 || W.gradAt(q.x, q.z).mag > 0.85) return;
      paving.push({ x: q.x, y: h + 0.02, z: q.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polar(pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 152; i++) [-0.8, 0, 0.8].forEach(function (off) { pave(off + (rnd() - 0.5) * 0.4, 12 + i * 0.56 + (rnd() - 0.5) * 0.2); });
    laneStones(4, paving, stoneTones);
    /* The small things that grew where the far spur now runs are cleared, and the spur is paved from a run of random
       numbers of its own, so that everything else in the jungle stays exactly where it has always been. */
    function offSpur(t) { return !farStrip(4, t.x, t.z); }
    rocks = rocks.filter(offSpur); bushes = bushes.filter(offSpur); ferns = ferns.filter(offSpur); flowers = flowers.filter(offSpur); fruit = fruit.filter(offSpur);
    G.near.children.slice().forEach(function (h) { if (h.isSprite && !offSpur(h.position)) G.near.remove(h); });
    spurStones(4, paving, stoneTones);

    instanced(4, G.far, GEO.trunk, flat(0xffffff), trunks, placeTrunk);
    instanced(4, G.far, GEO.trunk, flat(0xffffff), roots, placeTilted);
    instanced(4, G.far, GEO.pine, flat(0xffffff, { side: THREE.DoubleSide }), fronds, placeTilted);
    instanced(4, G.far, GEO.round, flat(0xffffff), rounds, placeBlobby);
    instanced(4, G.far, GEO.rock, flat(0xffffff), rocks, placeBlobby);
    instanced(4, G.near, GEO.rock, flat(0xffffff), bushes, placeBlobby);
    instanced(4, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(4, G.near, GEO.petal, flat(0xffffff), ferns, placeUpright);
    instanced(4, G.near, GEO.petal, flat(0xffffff), flowers, placeUpright);
    instanced(4, G.near, GEO.round, new THREE.MeshBasicMaterial({ color: 0xffffff }), fruit, placeBlobby);

    /* The falls: a ribbon of water down the face of Parrot Rock, and the pool it lands in. */
    var dx = W.POOL.x - W.PARROT.x, dz = W.POOL.z - W.PARROT.z, dl = Math.hypot(dx, dz), sx = -dz / dl, sz = dx / dl, pos = [], uv = [], idx = [], n, steps = 22;
    dx /= dl; dz /= dl;
    for (n = 0; n <= steps; n++) {
      var r = 4.4 + (dl - W.POOL.r + 0.9 - 4.4) * n / steps, cx = W.PARROT.x + dx * r, cz = W.PARROT.z + dz * r, cy = Math.max(W.POOL.h + 0.12, W.groundAt(cx, cz) + 0.32), half = 1.0 + 0.25 * n / steps;
      pos.push(cx - sx * half + dx * 0.3, cy, cz - sz * half + dz * 0.3, cx + sx * half + dx * 0.3, cy, cz + sz * half + dz * 0.3);
      uv.push(0, n * 0.7, 1, n * 0.7);
      if (n) idx.push(n * 2 - 2, n * 2 - 1, n * 2, n * 2 - 1, n * 2 + 1, n * 2);
    }
    var fallGeo = new THREE.BufferGeometry();
    fallGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    fallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    fallGeo.setIndex(idx);
    H.fallTex = H.waterTex.clone(); H.fallTex.needsUpdate = true; H.fallTex.repeat.set(1, 1);
    var fall = new THREE.Mesh(fallGeo, new THREE.MeshBasicMaterial({ color: 0xd8f6ff, map: H.fallTex, transparent: true, opacity: 0.86, side: THREE.DoubleSide, depthWrite: false }));
    fall.renderOrder = 2; G.far.add(fall);
    var pool = new THREE.Mesh(new THREE.CircleGeometry(W.POOL.r, 20), new THREE.MeshBasicMaterial({ color: 0x4fb8c8, map: H.waterTex, transparent: true, opacity: 0.82, depthWrite: false }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(W.POOL.x, W.POOL.h + 0.1, W.POOL.z); pool.renderOrder = 1; G.far.add(pool);
    var rim = [], rimRnd = H.rng(88);
    for (n = 0; n < 16; n++) {
      var ra = n / 16 * H.TAU, rr = W.POOL.r + 0.25, rs = 0.34 + rimRnd() * 0.3;
      rim.push({ x: W.POOL.x + Math.cos(ra) * rr, y: W.POOL.h + 0.08, z: W.POOL.z + Math.sin(ra) * rr, sx: rs * 1.2, sy: rs * 0.6, sz: rs, c: MOSS[n % 4], rot: ra });
    }
    instanced(4, G.far, GEO.rock, flat(0xffffff), rim, placeBlobby);
    H.falls = { foot: new THREE.Vector3(W.POOL.x - dx * (W.POOL.r - 0.9), W.POOL.h + 0.25, W.POOL.z - dz * (W.POOL.r - 0.9)), top: new THREE.Vector3(W.PARROT.x + dx * 4.6, W.groundAt(W.PARROT.x + dx * 4.6, W.PARROT.z + dz * 4.6) + 0.4, W.PARROT.z + dz * 4.6) };
    H.glowSources.push({ x: W.POOL.x, y: W.POOL.h + 1.2, z: W.POOL.z, color: 0x9fe8ff, power: 0.5, reach: 10 });

    /* The parrots that give the rock its name: three of them, on its top. */
    var birds = [], bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), be = new THREE.Euler(0, 0, 0, 'YXZ'), ball = new THREE.SphereGeometry(1, 8, 6), cone = new THREE.ConeGeometry(1, 1, 5);
    function part(geo, hex, x, y, z, sx2, sy2, sz2, tilt, rot) {
      bq.setFromEuler(be.set(tilt || 0, rot || 0, 0));
      birds.push([geo, hex, bm.clone().compose(new THREE.Vector3(x, y, z), bq, new THREE.Vector3(sx2, sy2, sz2))]);
    }
    [[2.6, 1.4, 0xd9382e, 0x2f6fd0], [-1.9, 2.4, 0x2f9ad0, 0xffd24a], [0.6, -2.9, 0x45b84f, 0xd9382e]].forEach(function (b, k) {
      var x = W.PARROT.x + b[0], z = W.PARROT.z + b[1], y = W.groundAt(x, z), rot = k * 2.2 + 0.6, fxb = Math.sin(rot), fzb = Math.cos(rot);
      part(ball, b[2], x, y + 0.34, z, 0.15, 0.22, 0.15, 0.25, rot);                                     // body
      part(ball, b[2], x + fxb * 0.05, y + 0.6, z + fzb * 0.05, 0.11, 0.11, 0.11, 0, rot);               // head
      part(cone, 0xffd24a, x + fxb * 0.16, y + 0.58, z + fzb * 0.16, 0.05, 0.12, 0.05, 1.9, rot);        // beak
      part(ball, b[3], x - fxb * 0.06, y + 0.36, z - fzb * 0.06, 0.17, 0.16, 0.08, 0.5, rot);            // folded wings
      part(cone, b[3], x - fxb * 0.24, y + 0.16, z - fzb * 0.24, 0.07, 0.5, 0.03, -2.2, rot);            // tail
    });
    G.far.add(bake(birds));
  }

  /* ---------- Frostfell: pines under snow, bare silver birches, drifts, boulders, and spires of blue ice ---------- */
  function buildPlants5() {
    var rnd = H.rng(5209), G = isleGroups[5], i;
    var trunks = [], limbs = [], cones = [], rocks = [], drifts = [], shards = [], tufts = [], paving = [], taken = [];
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    function spot(sector, rMin, rMax, gap) {
      for (var t = 0; t < 30; t++) {
        var p = W.polarOn(5, 54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin));
        if (W.keepClear(p.x, p.z)) continue;
        var h = W.groundAt(p.x, p.z);
        if (h < 2.4 || W.gradAt(p.x, p.z).mag > 0.42 || !free(p.x, p.z, gap)) continue;
        taken.push([p.x, p.z]);
        return { x: p.x, y: h, z: p.z };
      }
      return null;
    }
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    function times(n, fn) { for (var k = 0; k < n; k++) fn(k); }
    var PINE = [0x2f5f58, 0x3a6f66, 0x285048], SNOW = [0xf4f8fb, 0xe6eef4, 0xdde8f0], BARK = [0xcfd6dc, 0xbcc6ce, 0xdfe5ea];
    var STONE = [0x8a98a6, 0x77869a, 0x9aa7b4, 0x6c7a8c], ICE = [0x9fdcf5, 0x7cc8ee, 0xbfeaff, 0x8fd0f0];

    /* A pine with snow on every bough: three green tiers, each under a white cap. */
    function addPine(p) {
      var fr = 1.2 + rnd() * 0.7, fh = 4.0 + rnd() * 2.8, c = pick(PINE), rot = rnd() * 6.28;
      trunks.push({ x: p.x, y: p.y, z: p.z, h: 1.3, w: 0.9, c: 0x4a3a34 });
      [[0, 1, 0.5], [0.3, 0.72, 0.45], [0.58, 0.46, 0.42]].forEach(function (tier, k) {
        cones.push({ x: p.x, y: p.y + 0.9 + fh * tier[0], z: p.z, r: fr * tier[1], h: fh * tier[2], c: shade(c, k * 0.04 - 0.03), rot: rot + k * 0.6 });
        cones.push({ x: p.x, y: p.y + 0.9 + fh * (tier[0] + tier[2] * 0.44), z: p.z, r: fr * tier[1] * 0.64, h: fh * tier[2] * 0.6, c: pick(SNOW), rot: rot + k * 0.6 + 0.3 });
      });
      H.addCollider(p.x, p.z, 0.45, p.y + fh + 1);
      H.addBlob(p.x, p.z, fr * 0.95);
    }
    /* A silver birch in winter: a pale trunk and a few bare limbs. */
    function addBirch(p) {
      var th = 3.0 + rnd() * 2.2, c = pick(BARK);
      trunks.push({ x: p.x, y: p.y, z: p.z, h: th, w: 0.6 + rnd() * 0.25, c: c });
      times(3 + ((rnd() * 3) | 0), function () {
        limbs.push({ x: p.x, y: p.y + th * (0.5 + rnd() * 0.45), z: p.z, sx: 0.32, sy: 0.8 + rnd() * 0.9, sz: 0.32, rot: rnd() * 6.28, tilt: 0.6 + rnd() * 0.5, c: c });
      });
      H.addCollider(p.x, p.z, 0.35, p.y + th + 0.3);
      H.addBlob(p.x, p.z, 0.7);
    }
    /* Spires of blue ice, standing in a cluster. Some of them hold a little light. */
    function addIce(p, lit) {
      var top = 0;
      times(3 + ((rnd() * 4) | 0), function (k) {
        var a = rnd() * 6.28, r = k === 0 ? 0 : 0.5 + rnd() * 0.9, s = k === 0 ? 1.6 + rnd() * 1.6 : 0.6 + rnd() * 1.1, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        shards.push({ x: x, y: W.groundAt(x, z) + s * 0.6, z: z, sx: s * (0.9 + rnd() * 0.5), sy: s, sz: s * (0.9 + rnd() * 0.5), rot: rnd() * 6.28, tilt: k === 0 ? 0 : (rnd() - 0.5) * 0.6, c: pick(ICE) });
        top = Math.max(top, s * 1.5);
      });
      H.addCollider(p.x, p.z, 1.1, p.y + top);
      H.addBlob(p.x, p.z, 1.6);
      if (!lit) return;
      var halo = H.halo(0x9fdcff, 5.5, 0.3);
      halo.position.set(p.x, p.y + 1.6, p.z); G.far.add(halo);
      H.glowSources.push({ x: p.x, y: p.y + 1.6, z: p.z, color: 0x9fdcff, power: 0.6, reach: 8 });
    }

    /* What grows where. Sector 0 is the open snowfield that the fifth road arrives on. */
    times(18, function () { var p = spot(0, 41, 101, 3.4); if (p) addPine(p); });
    times(60, function () { var p = spot(1, 41, 101, 2.7); if (p) addPine(p); });
    times(40, function () { var p = spot(2, 41, 101, 3.0); if (p) addBirch(p); });
    times(14, function () { var p = spot(2, 41, 101, 3.0); if (p) addPine(p); });
    times(16, function (k) { var p = spot(3, 41, 101, 5.0); if (p) addIce(p, k % 3 === 0); });
    times(12, function () { var p = spot(3, 41, 101, 3.2); if (p) addBirch(p); });
    times(36, function () { var p = spot(4, 41, 101, 2.9); if (p) addPine(p); });
    times(8, function (k) { var p = spot(4, 41, 101, 5.0); if (p) addIce(p, k % 2 === 0); });
    [3, 3, 4].forEach(function (count, sector) { times(count, function (k) { var p = spot(sector, 41, 101, 5.0); if (p) addIce(p, k === 0); }); });

    /* Boulders, each with snow lying on it. */
    [10, 12, 14, 24, 12].forEach(function (count, sector) {
      times(count, function () {
        var p = spot(sector, 41, 103, 1.6);
        if (!p) return;
        var size = 0.45 + rnd() * (sector === 3 ? 1.8 : 1.2), sx = size * (0.8 + rnd() * 0.5), sz = size * (0.8 + rnd() * 0.5), sy = size * (0.55 + rnd() * 0.4), rot = rnd() * 6.28;
        rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: sx, sy: sy, sz: sz, c: pick(STONE), rot: rot });
        drifts.push({ x: p.x, y: p.y + size * 0.2 + sy * 0.62, z: p.z, sx: sx * 0.86, sy: sy * 0.5, sz: sz * 0.86, c: pick(SNOW), rot: rot });
        if (size > 0.9) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.1); H.addBlob(p.x, p.z, size); }
      });
    });
    times(16, function () {     // beach rocks
      var bp = W.polarOn(5, rnd() * 360, 97 + rnd() * 8), bs = 0.3 + rnd() * 0.7, lp = W.toLocal(5, bp.x, bp.z);
      if (inChannel(bp.x, bp.z, 11) || Math.hypot(lp.x - W.START.x, lp.z - W.START.z) < 9) return;
      rocks.push({ x: bp.x, y: W.groundAt(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(STONE), rot: rnd() * 6.28 });
    });
    /* Drifts: low mounds of snow that anybody can walk over. */
    [30, 20, 26, 14, 30].forEach(function (count, sector) {
      times(count, function () {
        var p = spot(sector, 41, 103, 2.0);
        if (!p) return;
        drifts.push({ x: p.x, y: p.y + 0.04, z: p.z, sx: 1.2 + rnd() * 1.6, sy: 0.3 + rnd() * 0.3, sz: 1.0 + rnd() * 1.4, c: pick(SNOW), rot: rnd() * 6.28 });
      });
    });
    /* Dry grass that stands up through the snow. */
    var tuftPal = [[0xc9c0a0, 0xb3ab8c, 0xd8d0b4], [0x9fb0a4, 0x8a9c92, 0xb4c2b8], [0xc4bca8, 0xaea692, 0xd6cfbd], [0xa8bccc, 0x93a8ba, 0xbccddb], [0xcfc6a6, 0xb9b190, 0xded6ba]];
    [160, 200, 180, 90, 180].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(5, 54 + sector * 72 + 1 + rnd() * 70, 38.5 + rnd() * 61), h = W.groundAt(p.x, p.z);
        if (h < 2.5 || W.onPath(p.x, p.z) || W.onLane(p.x, p.z) || W.onGreen(p.x, p.z, 0.5) || inChannel(p.x, p.z, 7.6) || W.gradAt(p.x, p.z).mag > 0.6) return;
        tufts.push({ x: p.x, y: h, z: p.z, s: 0.7 + rnd() * 0.9, c: pick(tuftPal[sector]), rot: rnd() * 6.28 });
      });
    });

    /* Paving stones along the ring path and the spur from the fifth road. */
    var stoneTones = [0xaab6c0, 0x97a4b0, 0xbcc7cf, 0x8896a4];
    function pave(x, z) {
      if (!W.onPath(x, z) || inChannel(x, z, 7.6)) return;
      var h = W.groundAt(x, z);
      if (h < 2 || W.gradAt(x, z).mag > 0.5) return;
      paving.push({ x: x, y: h + 0.02, z: z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polarOn(5, pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 100; i++) [-0.8, 0, 0.8].forEach(function (off) { var pp = W.toWorld(5, off + (rnd() - 0.5) * 0.4, 41 + i * 0.56 + (rnd() - 0.5) * 0.2); pave(pp.x, pp.z); });
    laneStones(5, paving, stoneTones);

    instanced(5, G.far, GEO.trunk, flat(0xffffff), trunks, placeTrunk);
    instanced(5, G.far, GEO.trunk, flat(0xffffff), limbs, placeTilted);
    instanced(5, G.far, GEO.pine, flat(0xffffff), cones, placeCone);
    instanced(5, G.far, GEO.rock, flat(0xffffff), rocks, placeBlobby);
    instanced(5, G.far, GEO.round, flat(0xffffff), drifts, placeBlobby);
    instanced(5, G.far, GEO.shard, flat(0xffffff, { emissive: new THREE.Color(0x163442) }), shards, placeTilted);
    instanced(5, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(5, G.near, GEO.tuft, flat(0xffffff), tufts, placeUpright);
  }

  /* ---------- Longstrand: marram grass on the dunes, thorn trees bent by the wind, driftwood, sea pinks, grey
     boulders, shells on the strand, and a rock the gulls keep ---------- */
  function buildPlants6() {
    /* Everything here is set out against the paths Longstrand had to begin with (W.onPathFirst), and nothing is set
       out down the middle of its far shore, where a road to an isle beyond may one day begin. */
    var rnd = H.rng(5230), G = isleGroups[6], i;
    var trunks = [], leans = [], rounds = [], rocks = [], blades = [], tufts = [], flowers = [], paving = [], taken = [];
    var WIND = 1.35;                           // the way everything leans: the wind blows from the open sea in the west
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    function fit(p, gap, steep) {
      if (W.keepClear(p.x, p.z) || W.onPathFirst(6, p.x, p.z) || farStrip(6, p.x, p.z)) return null;
      var h = W.groundAt(p.x, p.z);
      if (h < 2.4 || W.gradAt(p.x, p.z).mag > (steep || 0.5) || !free(p.x, p.z, gap)) return null;
      taken.push([p.x, p.z]);
      return { x: p.x, y: h, z: p.z };
    }
    function spot(sector, rMin, rMax, gap, steep) {
      for (var t = 0; t < 30; t++) {
        var q = fit(W.polarOn(6, 54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin)), gap, steep);
        if (q) return q;
      }
      return null;
    }
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    function times(n, fn) { for (var k = 0; k < n; k++) fn(k); }
    var THORN = [0x5f7a4a, 0x6c8654, 0x52704a], BARK = [0x6a5a4a, 0x7a6a58, 0x5c4e42], STONE = [0x9c968a, 0x8a857c, 0xaaa59a, 0x7d7a72];
    var DRIFT = [0xcfc6b4, 0xbdb4a2, 0xdcd4c4], MARRAM = [[0xc9cf8a, 0xb7c27a, 0xd6d898], [0xa9bd7c, 0x98ae70, 0xbcc98a], [0x9fb878, 0x8fa86c, 0xb0c486], [0xc2c688, 0xb0b878, 0xd2d29a], [0xb4c282, 0xa2b474, 0xc6d092]];
    var STRAW = [0xd9cf9a, 0xc9be88, 0xe6dcac, 0xbfb47c], PINK = [0xff8fb0, 0xf2a0c4, 0xfff0f4, 0xe070a0], SHELL = [0xfff4e6, 0xf6d9c8, 0xe9c6d2, 0xfbe9b8];

    /* A thorn tree that the wind has bent: a leaning trunk, and a crown combed out to one side. */
    function addThorn(p) {
      var th = 2.2 + rnd() * 1.6, tilt = 0.45 + rnd() * 0.3, rot = WIND + (rnd() - 0.5) * 0.5, c = pick(THORN), w = 1.2 + rnd() * 0.6;
      var lx = Math.sin(rot), lz = Math.cos(rot), topX = p.x + lx * Math.sin(tilt) * th, topZ = p.z + lz * Math.sin(tilt) * th, topY = p.y + Math.cos(tilt) * th;
      leans.push({ x: p.x, y: p.y - 0.15, z: p.z, sx: w, sy: th + 0.2, sz: w, tilt: tilt, rot: rot, c: pick(BARK) });
      times(3, function (k) {
        var s = 1.5 - k * 0.32 + rnd() * 0.3, d = 0.3 + k * 1.05;
        rounds.push({ x: topX + lx * d, y: topY + 0.15 - k * 0.16, z: topZ + lz * d, sx: s * 0.8, sy: s * 0.42, sz: s * 1.15, c: shade(c, k % 2 ? 0.04 : -0.04), rot: rot });
      });
      H.addCollider(p.x, p.z, 0.32, p.y + 1.6);
      H.addBlob(topX + lx * 0.8, topZ + lz * 0.8, 1.7);
    }
    function addRock(p, big) {
      var size = big ? 1.0 + rnd() * 1.3 : 0.4 + rnd() * 0.7;
      rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: size * (0.8 + rnd() * 0.5), sy: size * (0.5 + rnd() * 0.4), sz: size * (0.8 + rnd() * 0.5), c: pick(STONE), rot: rnd() * 6.28 });
      if (size > 0.9) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.1); H.addBlob(p.x, p.z, size); }
    }
    /* A bleached log lying where the sea left it, sometimes with a broken branch standing up from it. */
    function addDrift(x, z) {
      var y = W.groundAt(x, z), len = 1.8 + rnd() * 2.6, rot = rnd() * 6.28, c = pick(DRIFT), w = 0.7 + rnd() * 0.5;
      leans.push({ x: x - Math.sin(rot) * len / 2, y: y + 0.12, z: z - Math.cos(rot) * len / 2, sx: w, sy: len, sz: w, tilt: 1.5, rot: rot, c: c });
      if (rnd() < 0.5) leans.push({ x: x, y: y + 0.1, z: z, sx: w * 0.5, sy: 0.5 + rnd() * 0.7, sz: w * 0.5, tilt: 0.5 + rnd() * 0.5, rot: rot + 1.3, c: c });
    }

    /* What grows where. Sector 0 is the open dune the sixth road arrives on. Gull Rock stands in sector 1. */
    times(5, function () { var p = spot(0, 46, 100, 7); if (p) addThorn(p); });
    times(14, function () { var p = spot(1, 18, 100, 5); if (p) addThorn(p); });
    times(26, function () { var p = spot(2, 18, 100, 4.2); if (p) addThorn(p); });
    times(9, function () { var p = spot(3, 18, 100, 6); if (p) addThorn(p); });
    times(16, function () { var p = spot(4, 18, 100, 5); if (p) addThorn(p); });
    [10, 22, 12, 18, 12].forEach(function (count, sector) { times(count, function (k) { var p = spot(sector, 16, 102, 1.6, 0.8); if (p) addRock(p, k % 3 === 0); }); });
    times(16, function () {     // beach rocks
      var bp = W.polarOn(6, rnd() * 360, 97 + rnd() * 8), bs = 0.3 + rnd() * 0.7, lp = W.toLocal(6, bp.x, bp.z);
      if (Math.hypot(lp.x - W.START.x, lp.z - W.START.z) < 9 || Math.abs(lp.x) < 5 && Math.abs(lp.z) > 90) return;
      rocks.push({ x: bp.x, y: W.groundAt(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(STONE), rot: rnd() * 6.28 });
    });
    times(40, function () {     // driftwood along the strand
      var dp = W.polarOn(6, rnd() * 360, 90 + rnd() * 13), lp = W.toLocal(6, dp.x, dp.z);
      if (Math.abs(lp.x) < 6 && Math.abs(lp.z) > 86 || W.onGreen(dp.x, dp.z, 2) || W.gradAt(dp.x, dp.z).mag > 0.5 || W.groundAt(dp.x, dp.z) < 1.4) return;
      addDrift(dp.x, dp.z);
    });

    /* Is this spot in one of the pools, or on the stone round it? In the isle's own frame. */
    function onPool(lx, lz) {
      var P = PIER, n, c, u, v;
      if (Math.abs(lx - W.GREAT.x) < P.POOL + 0.9 && Math.abs(W.GREAT.z - lz - P.MID) < P.BANK + 0.9) return true;
      for (n = 0; n < W.CH.length; n++) {
        c = W.CH[n]; u = (lx - c.cx * W.DECK_R) * c.cz - (lz - c.cz * W.DECK_R) * c.cx; v = -(lx - c.cx * W.DECK_R) * c.cx - (lz - c.cz * W.DECK_R) * c.cz;
        if (Math.abs(u) < P.POOL + 0.9 && Math.abs(v - P.MID) < P.BANK + 0.9) return true;
      }
      return false;
    }
    function open(p, h, steep) {
      var lp = W.toLocal(6, p.x, p.z);
      return !(h < 2.5 || W.onPathFirst(6, p.x, p.z) || W.onLane(p.x, p.z) || W.onGreen(p.x, p.z, 0.5) || farStrip(6, p.x, p.z) || W.gradAt(p.x, p.z).mag > steep || onPool(lp.x, lp.z));
    }
    /* Marram grass: clumps of long blades, all combed the same way by the wind. */
    [150, 110, 130, 120, 150].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(6, 54 + sector * 72 + 1 + rnd() * 70, 14 + rnd() * 87), h = W.groundAt(p.x, p.z), n = 4 + ((rnd() * 2) | 0), k;
        if (!open(p, h, 0.7)) return;
        for (k = 0; k < n; k++) {
          blades.push({ x: p.x + (rnd() - 0.5) * 0.5, y: h - 0.05, z: p.z + (rnd() - 0.5) * 0.5, sx: 0.07 + rnd() * 0.05, sy: 0.8 + rnd() * 0.8, sz: 0.07 + rnd() * 0.05,
            tilt: 0.2 + rnd() * 0.45, rot: WIND + (rnd() - 0.5) * 1.6, c: pick(MARRAM[sector]) });
        }
      });
    });
    /* Dry tufts everywhere, and sea pinks where the ground is low. */
    [200, 160, 180, 170, 200].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(6, 54 + sector * 72 + 1 + rnd() * 70, 14 + rnd() * 87), h = W.groundAt(p.x, p.z);
        if (!open(p, h, 0.6)) return;
        tufts.push({ x: p.x, y: h - 0.03, z: p.z, s: 0.8 + rnd() * 1.2, c: pick(STRAW), rot: rnd() * 6.28 });
        if (h < 5.2 && rnd() < 0.3) flowers.push({ x: p.x + 0.4, y: h, z: p.z + 0.3, s: 0.6 + rnd() * 0.5, c: pick(PINK), rot: rnd() * 6.28 });
      });
    });
    /* Shells, left in a line along the top of the beach. */
    times(110, function () {
      var p = W.polarOn(6, rnd() * 360, 96.5 + rnd() * 5.5), h = W.groundAt(p.x, p.z), lp = W.toLocal(6, p.x, p.z);
      if (h < 1.2 || Math.abs(lp.x) < 3 && Math.abs(lp.z) > 90) return;
      flowers.push({ x: p.x, y: h - 0.1, z: p.z, s: 0.5 + rnd() * 0.4, c: pick(SHELL), rot: rnd() * 6.28 });
    });

    /* Pale flagstones along the ring path and the spur, and round the pool on the terrace, where the way up the dune parts. */
    var stoneTones = [0xeadfca, 0xdccdb6, 0xf3eadb, 0xcfbfa8];
    function pave(lx, lz, any) {
      var q = W.toWorld(6, lx, lz), h;
      if (!any && !W.onPathFirst(6, q.x, q.z) || onPool(lx, lz)) return;
      h = W.groundAt(q.x, q.z);
      if (h < 2 || W.gradAt(q.x, q.z).mag > 0.85) return;
      paving.push({ x: q.x, y: h + 0.02, z: q.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polar(pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 152; i++) [-0.8, 0, 0.8].forEach(function (off) { pave(off + (rnd() - 0.5) * 0.4, 12 + i * 0.56 + (rnd() - 0.5) * 0.2); });
    W.poolWalk.forEach(function (q) { [-0.45, 0.45].forEach(function (off) { pave(q[0] + q[2] * off + (rnd() - 0.5) * 0.3, q[1] + q[3] * off + (rnd() - 0.5) * 0.3, true); }); });
    laneStones(6, paving, stoneTones);
    spurStones(6, paving, stoneTones);          // down its far spur, which was laid when Patchwork Downs was found

    instanced(6, G.far, GEO.trunk, flat(0xffffff), trunks, placeTrunk);
    instanced(6, G.far, GEO.trunk, flat(0xffffff), leans, placeTilted);
    instanced(6, G.far, GEO.round, flat(0xffffff), rounds, placeBlobby);
    instanced(6, G.far, GEO.rock, flat(0xffffff), rocks, placeBlobby);
    instanced(6, G.near, GEO.pine, flat(0xffffff), blades, placeTilted);
    instanced(6, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(6, G.near, GEO.tuft, flat(0xffffff), tufts, placeUpright);
    instanced(6, G.near, GEO.petal, flat(0xffffff), flowers, placeUpright);

    /* The gulls that give the rock its name: three of them, on its top. */
    var birds = [], bm = new THREE.Matrix4(), bq = new THREE.Quaternion(), be = new THREE.Euler(0, 0, 0, 'YXZ'), ball = new THREE.SphereGeometry(1, 8, 6), cone = new THREE.ConeGeometry(1, 1, 5);
    function part(geo, hex, x, y, z, sx2, sy2, sz2, tilt, rot) {
      bq.setFromEuler(be.set(tilt || 0, rot || 0, 0));
      birds.push([geo, hex, bm.clone().compose(new THREE.Vector3(x, y, z), bq, new THREE.Vector3(sx2, sy2, sz2))]);
    }
    [[2.4, 1.2], [-1.8, 2.2], [0.5, -2.7]].forEach(function (b, k) {
      var x = W.GULL.x + b[0], z = W.GULL.z + b[1], y = W.groundAt(x, z), rot = k * 2.2 + 0.6, fxb = Math.sin(rot), fzb = Math.cos(rot);
      part(ball, 0xf6f6f2, x, y + 0.3, z, 0.15, 0.17, 0.24, 0.15, rot);                                  // body
      part(ball, 0xf6f6f2, x + fxb * 0.2, y + 0.5, z + fzb * 0.2, 0.1, 0.1, 0.1, 0, rot);                // head
      part(cone, 0xf2b233, x + fxb * 0.33, y + 0.48, z + fzb * 0.33, 0.035, 0.14, 0.035, 1.7, rot);      // beak
      part(ball, 0xa9b2bc, x - fxb * 0.05, y + 0.36, z - fzb * 0.05, 0.17, 0.09, 0.22, 0.12, rot);       // folded wings
      part(cone, 0x3a3f48, x - fxb * 0.34, y + 0.3, z - fzb * 0.34, 0.06, 0.26, 0.03, -1.75, rot);       // wing tips, crossed over the tail
    });
    G.far.add(bake(birds));
  }

  function buildPlants7() {
    /* Patchwork Downs. Everything here is set out against the paths the Downs had to begin with (W.onPathFirst), and
       nothing is set out down the middle of its far shore, where a road to an isle beyond may one day begin. */
    var rnd = H.rng(5310), G = isleGroups[7], F = W.FIELD, i;
    var trunks = [], rounds = [], fleeces = [], rocks = [], bales = [], tufts = [], flowers = [], paving = [], taken = [];
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    /* Is this spot in one of the walled fields, or on the walk round the Great Field? In the isle's own frame. */
    function onField(lx, lz) {
      var half = F.SIDE / 2 + F.WALL, n, c, u, v;
      if (Math.abs(lx - W.GREAT.x) < half + 2.7 && Math.abs(W.GREAT.z - lz - F.NEAR - F.SIDE / 2) < half + 2.7) return true;
      for (n = 0; n < W.CH.length; n++) {
        c = W.CH[n]; u = (lx - c.cx * W.DECK_R) * c.cz - (lz - c.cz * W.DECK_R) * c.cx; v = -(lx - c.cx * W.DECK_R) * c.cx - (lz - c.cz * W.DECK_R) * c.cz;
        if (Math.abs(u) < half + 1 && Math.abs(v - F.NEAR - F.SIDE / 2) < half + 1) return true;
      }
      return false;
    }
    function fit(p, gap, steep) {
      var lp = W.toLocal(7, p.x, p.z);
      if (W.keepClear(p.x, p.z) || W.onPathFirst(7, p.x, p.z) || farStrip(7, p.x, p.z) || onField(lp.x, lp.z)) return null;
      var h = W.groundAt(p.x, p.z);
      if (h < 2.4 || W.gradAt(p.x, p.z).mag > (steep || 0.5) || !free(p.x, p.z, gap)) return null;
      taken.push([p.x, p.z]);
      return { x: p.x, y: h, z: p.z, patch: W.patchOf(lp.x, lp.z) };
    }
    function spot(sector, rMin, rMax, gap, steep) {
      for (var t = 0; t < 30; t++) {
        var q = fit(W.polarOn(7, 54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin)), gap, steep);
        if (q) return q;
      }
      return null;
    }
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    function times(n, fn) { for (var k = 0; k < n; k++) fn(k); }
    var LEAF = [0x4f8f48, 0x5a9a4c, 0x477f44, 0x68a654], BARK = [0x6a5240, 0x7a6048, 0x5c4838], CHALK = [0xf2efe6, 0xe4e0d4, 0xd6d2c4, 0xfaf8f2], STRAW = [0xe2cf74, 0xd6c064, 0xeedb88];
    /* What stands in each kind of field: the colours of its crop, how tall it grows, and the flower that is mixed in with it. */
    var CROP = [
      { c: [0x8fc868, 0x7fba5c, 0x9ed474], tall: 0.6, bloom: [0xfff6e0, 0xffe07a], often: 0.12 },      // pasture, with daisies
      { c: [0xe6d070, 0xd8c060, 0xf0dc84], tall: 1.15, bloom: null, often: 0 },                      // barley
      { c: [0x9c82cc, 0xb096dc, 0x8a72be], tall: 1.0, bloom: [0xc4b0f0], often: 0.3 },               // lavender
      { c: [0x6fae5c, 0x7fba66], tall: 0.55, bloom: [0xe07f96, 0xf09aae, 0xffd2dc], often: 0.55 },   // clover
      { c: [0x4f9a54, 0x5fa862, 0x6cb46c], tall: 1.0, bloom: [0xfff6e0], often: 0.1 },               // beans
      { c: [0x6f9a78, 0x7fa886], tall: 0.8, bloom: [0x6f9cf0, 0x8ab4ff], often: 0.6 },               // flax
      { c: [0x9a7652, 0xa8845e], tall: 0.4, bloom: null, often: 0 }                                  // earth turned over, with a few clods
    ];

    /* A tree with a round head, such as grows alone in the corner of a field. */
    function addTree(p) {
      var th = 2.4 + rnd() * 1.4, c = pick(LEAF), s = 1.7 + rnd() * 0.9;
      trunks.push({ x: p.x, y: p.y, z: p.z, w: 1.5 + rnd() * 0.5, h: th, c: pick(BARK) });
      rounds.push({ x: p.x, y: p.y + th + s * 0.45, z: p.z, sx: s, sy: s * 0.8, sz: s, c: c, rot: rnd() * 6.28 });
      times(2, function (k) {
        var a = rnd() * 6.28, d = s * 0.55, s2 = s * (0.55 + rnd() * 0.2);
        rounds.push({ x: p.x + Math.cos(a) * d, y: p.y + th + s * 0.2 + k * 0.3, z: p.z + Math.sin(a) * d, sx: s2, sy: s2 * 0.8, sz: s2, c: shade(c, k ? 0.04 : -0.04), rot: rnd() * 6.28 });
      });
      H.addCollider(p.x, p.z, 0.36, p.y + th + 0.6);
      H.addBlob(p.x, p.z, s * 1.05);
    }
    function addRock(p, big) {
      var size = big ? 0.9 + rnd() * 1.1 : 0.35 + rnd() * 0.6;
      rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: size * (0.8 + rnd() * 0.5), sy: size * (0.5 + rnd() * 0.4), sz: size * (0.8 + rnd() * 0.5), c: pick(CHALK), rot: rnd() * 6.28 });
      if (size > 0.9) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.1); H.addBlob(p.x, p.z, size); }
    }
    /* A sheep, grazing: a round fleece, a dark head held low, and no hurry at all. */
    function addSheep(p) {
      var rot = rnd() * 6.28, s = 0.85 + rnd() * 0.3, hx = Math.sin(rot), hz = Math.cos(rot);
      fleeces.push({ x: p.x, y: p.y + 0.5 * s, z: p.z, sx: 0.42 * s, sy: 0.36 * s, sz: 0.6 * s, tilt: 0, c: pick([0xf6f2e6, 0xeee8d8, 0xfbf8f0]), rot: rot });
      fleeces.push({ x: p.x + hx * 0.62 * s, y: p.y + 0.42 * s, z: p.z + hz * 0.62 * s, sx: 0.15 * s, sy: 0.16 * s, sz: 0.2 * s, tilt: 0.3, c: 0x3a3436, rot: rot });
      [[-0.2, -0.3], [0.2, -0.3], [-0.2, 0.3], [0.2, 0.3]].forEach(function (o) {
        trunks.push({ x: p.x + (hz * o[0] + hx * o[1]) * s, y: p.y + 0.12, z: p.z + (-hx * o[0] + hz * o[1]) * s, w: 0.3, h: 0.1 * s, c: 0x3a3436 });
      });
      H.addCollider(p.x, p.z, 0.5 * s, p.y + 1.0);
      H.addBlob(p.x, p.z, 0.7 * s);
    }
    /* A round bale of straw, lying where the field was cut. */
    function addBale(p) {
      var rot = rnd() * 6.28, rad = 0.62 + rnd() * 0.12;
      bales.push({ x: p.x, y: p.y + rad * 0.93, z: p.z, sx: rad, sy: 17 + rnd() * 2, sz: rad, tilt: Math.PI / 2, rot: rot, c: pick(STRAW) });
      H.addCollider(p.x, p.z, 0.75, p.y + 1.4);
      H.addBlob(p.x, p.z, 1.0);
    }

    /* What stands where. Sector 0 is the pasture the seventh road arrives on. Chalk Tor stands in sector 4. */
    [7, 9, 8, 9, 6].forEach(function (count, sector) { times(count, function () { var p = spot(sector, 18, 100, 8); if (p) addTree(p); }); });
    [8, 9, 9, 9, 12].forEach(function (count, sector) { times(count, function (k) { var p = spot(sector, 16, 102, 1.8, 0.8); if (p) addRock(p, k % 3 === 0); }); });
    times(150, function () { var p = spot((rnd() * 5) | 0, 16, 100, 2.6, 0.4); if (p && p.patch === 0) addSheep(p); });      // sheep keep to the pasture
    times(90, function () { var p = spot((rnd() * 5) | 0, 16, 100, 4, 0.35); if (p && p.patch === 1) addBale(p); });       // and bales to the barley
    times(14, function () {     // chalk on the beach
      var bp = W.polarOn(7, rnd() * 360, 97 + rnd() * 8), bs = 0.3 + rnd() * 0.7, lp = W.toLocal(7, bp.x, bp.z);
      if (Math.hypot(lp.x - W.START.x, lp.z - W.START.z) < 9 || Math.abs(lp.x) < 5 && Math.abs(lp.z) > 90) return;
      rocks.push({ x: bp.x, y: W.groundAt(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(CHALK), rot: rnd() * 6.28 });
    });

    function open(p, h, steep) {
      var lp = W.toLocal(7, p.x, p.z);
      return !(h < 2.5 || W.onPathFirst(7, p.x, p.z) || W.onLane(p.x, p.z) || W.onGreen(p.x, p.z, 0.5) || farStrip(7, p.x, p.z) || W.gradAt(p.x, p.z).mag > steep || onField(lp.x, lp.z) || Math.hypot(lp.x, lp.z) < 9);
    }
    /* Every field grows its own crop. Along the margins between fields there are bushes, poppies, cornflowers and daisies. */
    [900, 820, 860, 820, 780].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(7, 54 + sector * 72 + 1 + rnd() * 70, 12 + rnd() * 89), h = W.groundAt(p.x, p.z), lp = W.toLocal(7, p.x, p.z), patch = W.patchOf(lp.x, lp.z), C, s;
        if (!open(p, h, 0.65)) return;
        if (patch < 0) {
          if (rnd() < 0.3) { s = 0.5 + rnd() * 0.45; rounds.push({ x: p.x, y: h + s * 0.5, z: p.z, sx: s, sy: s * 0.75, sz: s, c: pick(LEAF), rot: rnd() * 6.28 }); }
          else {
            tufts.push({ x: p.x, y: h - 0.03, z: p.z, s: 1.1 + rnd() * 0.9, c: pick(LEAF), rot: rnd() * 6.28 });
            flowers.push({ x: p.x + 0.25, y: h + 0.12, z: p.z + 0.2, s: 0.7 + rnd() * 0.5, c: pick([0xe23a2e, 0xe23a2e, 0x6f9cf0, 0xfff6e0]), rot: rnd() * 6.28 });
          }
          return;
        }
        C = CROP[patch]; s = 0.8 + rnd() * 0.7;
        tufts.push({ x: p.x, y: h - 0.03, z: p.z, s: s * C.tall, c: pick(C.c), rot: rnd() * 6.28 });
        if (C.bloom && rnd() < C.often) flowers.push({ x: p.x + 0.3, y: h + 0.2 * C.tall, z: p.z + 0.2, s: 0.6 + rnd() * 0.4, c: pick(C.bloom), rot: rnd() * 6.28 });
      });
    });

    /* White flagstones of chalk along the ring path and the spur, and round the Great Field, where the way up the hill parts. */
    var stoneTones = [0xf4f0e4, 0xe6e1d2, 0xfbf9f2, 0xd8d3c2];
    function pave(lx, lz, any) {
      var q = W.toWorld(7, lx, lz), h;
      if (!any && !W.onPathFirst(7, q.x, q.z) || Math.abs(lx - W.GREAT.x) < F.SIDE / 2 + F.WALL + 0.3 && Math.abs(W.GREAT.z - lz - F.NEAR - F.SIDE / 2) < F.SIDE / 2 + F.WALL + 0.3) return;
      h = W.groundAt(q.x, q.z);
      if (h < 2 || W.gradAt(q.x, q.z).mag > 0.85) return;
      paving.push({ x: q.x, y: h + 0.02, z: q.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polar(pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 152; i++) [-0.8, 0, 0.8].forEach(function (off) { pave(off + (rnd() - 0.5) * 0.4, 12 + i * 0.56 + (rnd() - 0.5) * 0.2); });
    W.fieldWalk.forEach(function (q) { [-0.45, 0.45].forEach(function (off) { pave(q[0] + q[2] * off + (rnd() - 0.5) * 0.3, q[1] + q[3] * off + (rnd() - 0.5) * 0.3, true); }); });
    laneStones(7, paving, stoneTones);
    spurStones(7, paving, stoneTones);          // down its far spur, which was laid when Cairn Moor was found

    instanced(7, G.far, GEO.trunk, flat(0xffffff), trunks, placeTrunk);
    instanced(7, G.far, GEO.round, flat(0xffffff), rounds, placeBlobby);
    instanced(7, G.far, GEO.round, flat(0xffffff), fleeces, placeTilted);
    instanced(7, G.far, GEO.rock, flat(0xffffff), rocks, placeBlobby);
    instanced(7, G.far, GEO.pave, flat(0xffffff), bales, placeTilted);
    instanced(7, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(7, G.near, GEO.tuft, flat(0xffffff), tufts, placeUpright);
    instanced(7, G.near, GEO.petal, flat(0xffffff), flowers, placeUpright);
  }

  /* ---------- Cairn Moor: heather in drifts, moor grass, bracken, bog cotton in the peat, gorse, a few thorn trees bent
     by the wind, boulders and old standing stones of grey granite, and a small waymark cairn at every tenth of the ring path ---------- */
  function buildPlants8() {
    /* Everything here is set out against the paths the moor had to begin with (W.onPathFirst), and nothing is set out
       down the middle of its far shore, where a road to an isle beyond may one day begin. */
    var rnd = H.rng(6420), G = isleGroups[8], C = W.CAIRNROW, i;
    var leans = [], rounds = [], rocks = [], menhirs = [], tufts = [], flowers = [], paving = [], marks = [], taken = [];
    var WIND = 1.2;                            // the way the thorn trees lean: the wind comes over the moor from the open sea in the west
    function free(x, z, gap) {
      for (var n = 0; n < taken.length; n++) { var dx = taken[n][0] - x, dz = taken[n][1] - z; if (dx * dx + dz * dz < gap * gap) return false; }
      return true;
    }
    /* Is this spot on the floor of a row of cairns, or close in front of it, where the child stands to see the row?
       In the isle's own frame. The Great Cairns stand in a row along the hill path, a little to one side of it. */
    function onFloor(lx, lz) {
      var n, c, u, v;
      function near(u, v) { return Math.abs(u) < 8 && v > -2.5 && v < C.MID + C.BOARD + 1.6; }
      if (near(W.GREAT.z - lz, W.GREAT.x - C.SIDE - lx)) return true;
      for (n = 0; n < W.CH.length; n++) {
        c = W.CH[n]; u = (lx - c.cx * W.DECK_R) * c.cz - (lz - c.cz * W.DECK_R) * c.cx; v = -(lx - c.cx * W.DECK_R) * c.cx - (lz - c.cz * W.DECK_R) * c.cz;
        if (near(u, v)) return true;
      }
      return false;
    }
    function fit(p, gap, steep) {
      var lp = W.toLocal(8, p.x, p.z);
      if (W.keepClear(p.x, p.z) || W.onPathFirst(8, p.x, p.z) || farStrip(8, p.x, p.z) || onFloor(lp.x, lp.z)) return null;
      var h = W.groundAt(p.x, p.z);
      if (h < 2.4 || W.gradAt(p.x, p.z).mag > (steep || 0.5) || !free(p.x, p.z, gap)) return null;
      taken.push([p.x, p.z]);
      return { x: p.x, y: h, z: p.z, heath: W.heathOf(lp.x, lp.z) };
    }
    function spot(sector, rMin, rMax, gap, steep) {
      for (var t = 0; t < 30; t++) {
        var q = fit(W.polarOn(8, 54 + sector * 72 + 3 + rnd() * 66, rMin + rnd() * (rMax - rMin)), gap, steep);
        if (q) return q;
      }
      return null;
    }
    function pick(pal) { return pal[(rnd() * pal.length) | 0]; }
    function times(n, fn) { for (var k = 0; k < n; k++) fn(k); }
    var HEATHER = [0x9a62a8, 0x8a5298, 0xa874b4, 0x7c4a8c], BELLS = [0xc79ad6, 0xd8b0e2, 0xb888cc], GRASS = [0xc4b46c, 0xb2a45e, 0xd2c27e, 0xa89a58];
    var BRACKEN = [0xb8743c, 0xa8642f, 0xc4844a, 0x8f7a3c], MOSS = [0x5f8c4c, 0x6c9a56, 0x527c44], GORSE = [0x4f6f3c, 0x5a7c44, 0x466438];
    var GRANITE = [0x9a9ca4, 0x8a8c94, 0xa8aab0, 0x7c7e88], THORN = [0x5a7048, 0x66804f, 0x4e6642], BARK = [0x5e5248, 0x6c6054, 0x52463e];

    /* A thorn tree that the wind has bent: a leaning trunk, and a crown combed out to one side. */
    function addThorn(p) {
      var th = 2.0 + rnd() * 1.4, tilt = 0.4 + rnd() * 0.3, rot = WIND + (rnd() - 0.5) * 0.5, c = pick(THORN), w = 1.1 + rnd() * 0.5;
      var lx = Math.sin(rot), lz = Math.cos(rot), topX = p.x + lx * Math.sin(tilt) * th, topZ = p.z + lz * Math.sin(tilt) * th, topY = p.y + Math.cos(tilt) * th;
      leans.push({ x: p.x, y: p.y - 0.15, z: p.z, sx: w, sy: th + 0.2, sz: w, tilt: tilt, rot: rot, c: pick(BARK) });
      times(3, function (k) {
        var s = 1.3 - k * 0.28 + rnd() * 0.3, d = 0.3 + k * 0.95;
        rounds.push({ x: topX + lx * d, y: topY + 0.15 - k * 0.14, z: topZ + lz * d, sx: s * 0.8, sy: s * 0.42, sz: s * 1.1, c: shade(c, k % 2 ? 0.04 : -0.04), rot: rot });
      });
      H.addCollider(p.x, p.z, 0.32, p.y + 1.6);
      H.addBlob(topX + lx * 0.8, topZ + lz * 0.8, 1.5);
    }
    function addRock(p, big) {
      var size = big ? 1.0 + rnd() * 1.4 : 0.4 + rnd() * 0.7;
      rocks.push({ x: p.x, y: p.y + size * 0.2, z: p.z, sx: size * (0.8 + rnd() * 0.5), sy: size * (0.5 + rnd() * 0.4), sz: size * (0.8 + rnd() * 0.5), c: pick(GRANITE), rot: rnd() * 6.28 });
      if (size > 0.9) { H.addCollider(p.x, p.z, size * 0.8, p.y + size * 1.1); H.addBlob(p.x, p.z, size); }
    }
    /* A standing stone: a tall slab set on end long ago, leaning a little now. */
    function addMenhir(p) {
      var tall = 1.1 + rnd() * 0.7, wide = 0.42 + rnd() * 0.2;
      menhirs.push({ x: p.x, y: p.y + tall * 0.78, z: p.z, sx: wide, sy: tall, sz: wide * 0.6, tilt: (rnd() - 0.5) * 0.22, rot: rnd() * 6.28, c: pick(GRANITE) });
      H.addCollider(p.x, p.z, wide * 0.9, p.y + tall * 1.7);
      H.addBlob(p.x, p.z, wide * 1.5);
    }
    /* A gorse bush: dark, round and prickly, with yellow flowers all over it. */
    function addGorse(p) {
      var s = 0.8 + rnd() * 0.6;
      rounds.push({ x: p.x, y: p.y + s * 0.5, z: p.z, sx: s, sy: s * 0.7, sz: s, c: pick(GORSE), rot: rnd() * 6.28 });
      times(6, function () {
        var a = rnd() * 6.28, up = 0.35 + rnd() * 0.5;
        flowers.push({ x: p.x + Math.cos(a) * s * 0.7, y: p.y + s * up, z: p.z + Math.sin(a) * s * 0.7, s: 0.55 + rnd() * 0.3, c: pick([0xf2d23a, 0xffe066, 0xe6c22a]), rot: rnd() * 6.28 });
      });
      H.addCollider(p.x, p.z, s * 0.7, p.y + s * 1.2);
      H.addBlob(p.x, p.z, s);
    }

    /* What stands where. Sector 0 is the heath the eighth road arrives on. The Outlier stands in sector 3. */
    [3, 4, 3, 2, 5].forEach(function (count, sector) { times(count, function () { var p = spot(sector, 18, 100, 9); if (p) addThorn(p); }); });
    [14, 16, 14, 18, 16].forEach(function (count, sector) { times(count, function (k) { var p = spot(sector, 16, 102, 1.8, 0.8); if (p) addRock(p, k % 3 === 0); }); });
    [2, 3, 2, 3, 2].forEach(function (count, sector) { times(count, function () { var p = spot(sector, 20, 98, 6, 0.4); if (p) addMenhir(p); }); });
    [5, 6, 5, 6, 5].forEach(function (count, sector) { times(count, function () { var p = spot(sector, 16, 100, 3.2, 0.5); if (p && p.heath !== 3) addGorse(p); }); });
    times(14, function () {     // granite on the beach
      var bp = W.polarOn(8, rnd() * 360, 97 + rnd() * 8), bs = 0.3 + rnd() * 0.7, lp = W.toLocal(8, bp.x, bp.z);
      if (Math.hypot(lp.x - W.START.x, lp.z - W.START.z) < 9 || Math.abs(lp.x) < 5 && Math.abs(lp.z) > 90) return;
      rocks.push({ x: bp.x, y: W.groundAt(bp.x, bp.z) + bs * 0.2, z: bp.z, sx: bs * 1.2, sy: bs * 0.7, sz: bs, c: pick(GRANITE), rot: rnd() * 6.28 });
    });

    function open(p, h, steep) {
      var lp = W.toLocal(8, p.x, p.z);
      return !(h < 2.5 || W.onPathFirst(8, p.x, p.z) || W.onLane(p.x, p.z) || W.onGreen(p.x, p.z, 0.5) || farStrip(8, p.x, p.z) || W.gradAt(p.x, p.z).mag > steep || onFloor(lp.x, lp.z) || Math.hypot(lp.x, lp.z) < 9);
    }
    /* The small things grow in the same drifts the ground is painted in: heather where it is purple, long grass where it
       is gold, bracken where it is rust, bog cotton on the bare peat, and moss with bilberries in the green hollows. */
    [840, 800, 820, 800, 780].forEach(function (count, sector) {
      times(count, function () {
        var p = W.polarOn(8, 54 + sector * 72 + 1 + rnd() * 70, 12 + rnd() * 89), h = W.groundAt(p.x, p.z), lp = W.toLocal(8, p.x, p.z), heath = W.heathOf(lp.x, lp.z), s;
        if (!open(p, h, 0.7)) return;
        if (heath === 0) {                       // heather: low cushions and stiff sprigs, with pale bells on some
          if (rnd() < 0.3) { s = 0.45 + rnd() * 0.4; rounds.push({ x: p.x, y: h + s * 0.32, z: p.z, sx: s, sy: s * 0.55, sz: s, c: pick(HEATHER), rot: rnd() * 6.28 }); }
          else tufts.push({ x: p.x, y: h - 0.03, z: p.z, s: 1.0 + rnd() * 0.7, c: pick(HEATHER), rot: rnd() * 6.28 });
          if (rnd() < 0.35) flowers.push({ x: p.x + 0.2, y: h + 0.18, z: p.z + 0.15, s: 0.5 + rnd() * 0.35, c: pick(BELLS), rot: rnd() * 6.28 });
        } else if (heath === 1) tufts.push({ x: p.x, y: h - 0.03, z: p.z, s: 1.2 + rnd() * 0.9, c: pick(GRASS), rot: rnd() * 6.28 });
        else if (heath === 2) {                  // bracken: tall fronds, and now and then a whole clump gone over
          tufts.push({ x: p.x, y: h - 0.03, z: p.z, s: 1.6 + rnd() * 0.9, c: pick(BRACKEN), rot: rnd() * 6.28 });
          if (rnd() < 0.18) { s = 0.5 + rnd() * 0.3; rounds.push({ x: p.x + 0.3, y: h + s * 0.3, z: p.z - 0.2, sx: s, sy: s * 0.5, sz: s, c: pick(BRACKEN), rot: rnd() * 6.28 }); }
        } else if (heath === 3) {                // bare peat, with bog cotton: a thin stem and a white tuft
          if (rnd() < 0.4) {
            s = 0.7 + rnd() * 0.4;
            tufts.push({ x: p.x, y: h - 0.02, z: p.z, s: s, c: 0x7a8a5a, rot: rnd() * 6.28 });
            flowers.push({ x: p.x, y: h + 0.2 * s, z: p.z, s: 0.55 + rnd() * 0.25, c: 0xfbf8f0, rot: rnd() * 6.28 });
          }
        } else {                                 // moss, and bilberries in it
          s = 0.4 + rnd() * 0.35;
          rounds.push({ x: p.x, y: h + s * 0.12, z: p.z, sx: s, sy: s * 0.3, sz: s, c: pick(MOSS), rot: rnd() * 6.28 });
          if (rnd() < 0.5) flowers.push({ x: p.x + 0.1, y: h + 0.02, z: p.z - 0.1, s: 0.4, c: pick([0x3a4a8c, 0x4a3a7c]), rot: rnd() * 6.28 });
        }
      });
    });

    /* Grey flagstones along the ring path and the spur. */
    var stoneTones = [0xb9b6ac, 0xa9a69c, 0xc8c5bb, 0x9c998f];
    function pave(lx, lz) {
      var q = W.toWorld(8, lx, lz), h;
      if (!W.onPathFirst(8, q.x, q.z)) return;
      h = W.groundAt(q.x, q.z);
      if (h < 2 || W.gradAt(q.x, q.z).mag > 0.85) return;
      paving.push({ x: q.x, y: h + 0.02, z: q.z, sx: 0.36 + rnd() * 0.3, sz: 0.3 + rnd() * 0.22, c: pick(stoneTones), rot: rnd() * 6.28 });
    }
    for (i = 0; i < 800; i++) {
      var pa = i / 800 * 360;
      [-0.85, 0, 0.85].forEach(function (off) { var pp = W.polar(pa + rnd() * 0.3, W.DECK_R + off + (rnd() - 0.5) * 0.4); pave(pp.x, pp.z); });
    }
    for (i = 0; i < 152; i++) [-0.8, 0, 0.8].forEach(function (off) { pave(off + (rnd() - 0.5) * 0.4, 12 + i * 0.56 + (rnd() - 0.5) * 0.2); });
    laneStones(8, paving, stoneTones);

    /* The waymarks: a little cairn at every tenth of the ring path, on its seaward side. Going left from where the path
       from the road comes in, the first has 1 stone and the ninth has 9, so that the way can be read off them. */
    W.WAYMARKS.forEach(function (m) {
      var q = W.toWorld(8, m.x, m.z), y = W.groundAt(q.x, q.z), k, r;
      for (k = 0; k < m.n; k++) {
        r = (0.38 - k * 0.014) * (k % 2 ? 0.88 : 1);           // pale and dark by turns, broad and narrow by turns, so that they can be counted
        marks.push({ x: q.x + (rnd() - 0.5) * 0.04, y: y + 0.08 + k * 0.16, z: q.z + (rnd() - 0.5) * 0.04, sx: r, sy: 0.148 / 0.07, sz: r, tilt: 0, rot: rnd() * 6.28, c: k % 2 ? 0x7b7e89 : 0xb6b8be });
      }
      H.addCollider(q.x, q.z, 0.45, y + m.n * 0.16 + 0.1);
      H.addBlob(q.x, q.z, 0.6);
    });

    instanced(8, G.far, GEO.trunk, flat(0xffffff), leans, placeTilted);
    instanced(8, G.far, GEO.round, flat(0xffffff), rounds, placeBlobby);
    instanced(8, G.far, GEO.rock, flat(0xffffff), rocks, placeBlobby);
    instanced(8, G.far, GEO.rock, flat(0xffffff), menhirs, placeTilted);
    instanced(8, G.far, GEO.pave, flat(0xffffff), marks, placeTilted);
    instanced(8, G.near, GEO.pave, flat(0xffffff), paving, placePave);
    instanced(8, G.near, GEO.tuft, flat(0xffffff), tufts, placeUpright);
    instanced(8, G.near, GEO.petal, flat(0xffffff), flowers, placeUpright);
  }

  /* ---------- the nest on the beach where the game begins ---------- */
  function buildCamp() {
    var x = 1.7, z = 98.3, y = W.groundAt(x, z), scene = H.scene, i;
    var rockMat = flat(0x8d8488), shellMat = flat(0xfff0cf, { side: THREE.DoubleSide }), speck = flat(0x2bb6a6);
    for (i = 0; i < 9; i++) {
      var a = i / 9 * H.TAU, r = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), rockMat);
      r.position.set(x + Math.cos(a) * 0.95, W.groundAt(x + Math.cos(a) * 0.95, z + Math.sin(a) * 0.95) + 0.08, z + Math.sin(a) * 0.95);
      r.castShadow = true; scene.add(r);
    }
    var whole = new THREE.Group();
    var egg = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), shellMat); egg.scale.y = 1.3; egg.castShadow = true; whole.add(egg);
    [[0.3, 0.2, 0.25], [-0.25, 0.3, 0.3], [0.1, -0.2, 0.4], [-0.3, -0.1, -0.28], [0.25, 0.35, -0.2]].forEach(function (p) {
      var d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), speck); d.position.set(p[0], p[1], p[2]); whole.add(d);
    });
    whole.add(H.halo(0xffc070, 2.4, 0.35));
    whole.position.set(x, y + 0.5, z);
    var shell = new THREE.Group();
    var cup = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 6, 0, H.TAU, Math.PI * 0.5, Math.PI * 0.5), shellMat); cup.scale.y = 1.2; cup.position.y = 0.5; cup.castShadow = true;
    var lid = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 5, 0, H.TAU, 0, Math.PI * 0.42), shellMat); lid.position.set(0.75, 0.05, 0.3); lid.rotation.set(2.5, 0, 0.4); lid.castShadow = true;
    shell.add(cup); shell.add(lid); shell.position.set(x, y, z); shell.visible = false;
    scene.add(whole); scene.add(shell);
    H.egg = { x: x, y: y, z: z, whole: whole, shell: shell };
    /* A lantern left burning by the nest. */
    var post = new THREE.Mesh(BOX, flat(0x6a4630)); post.scale.set(0.12, 1.3, 0.12); post.position.set(x - 2.2, y + 0.65, z - 0.6); post.castShadow = true; scene.add(post);
    var lamp = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); lamp.scale.set(0.24, 0.26, 0.24); lamp.position.set(x - 2.2, y + 1.42, z - 0.6);
    lamp.add(H.halo(0xffb060, 14, 0.5)); scene.add(lamp);
    H.glowSources.push({ x: x - 2.2, y: y + 1.5, z: z - 0.6, color: 0xffb060, power: 0.9, reach: 9 });
  }

  /* ---------- bridges ---------- */
  var SEP = 1.3;   // deck left standing between two holes of the same beat

  function makeBridge(den, ax, az, bx, bz, deckY) {
    var L = Math.hypot(bx - ax, bz - az), dir = { x: (bx - ax) / L, z: (bz - az) / L };
    /* The group's local x runs along the bridge (u), local z across it (v), y up. */
    var group = new THREE.Group();
    group.position.set(ax, deckY, az);
    group.rotation.y = Math.atan2(-dir.z, dir.x);
    H.scene.add(group);
    var deck = new THREE.Group(), fills = new THREE.Group(), owned = [];
    group.add(deck); group.add(fills);
    var pillarTex = H.stoneTex.clone(); pillarTex.needsUpdate = true; pillarTex.repeat.set(2, 6);
    var cinder = den.isle === 1, forge = den.power === 'forge', frost = den.power === 'frost', sep = den.sep || SEP;      // frost: a bridge of pale stone, mended with ice
    var pillarMat = flat(cinder ? 0x5c5660 : (frost ? 0x9fb0c0 : 0x8a8288), { map: pillarTex }), lampMat = new THREE.MeshBasicMaterial({ color: cinder || frost ? 0xc8f6ff : 0xffe0a0 });
    var b = { den: den, A: { x: ax, z: az }, B: { x: bx, z: bz }, dir: dir, L: L, deckY: deckY, halfW: 0.8, gaps: [], level: 1, group: group };

    var joined = [];                              // the shapes that the deck's posts, pillars and lamps were gathered into
    function rebuildDeck() {
      while (deck.children.length) deck.remove(deck.children[0]);
      owned.forEach(function (m) { m.map.dispose(); m.dispose(); });
      joined.forEach(function (m) { m.geometry.dispose(); });
      owned = [];
      var cuts = [0], i, pillarH = deckY + 3.6;
      for (i = 0; i < b.gaps.length; i++) { cuts.push(b.gaps[i].u0); cuts.push(b.gaps[i].u1); }
      cuts.push(L);
      for (i = 0; i < cuts.length; i += 2) {
        var u0 = cuts[i], u1 = cuts[i + 1], len = u1 - u0;
        if (len < 0.02) continue;
        var tex = H.stoneTex.clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, Math.round(len / 1.5)), 1);
        var mat = flat(cinder ? 0x7b7480 : (frost ? 0xbfcdd8 : 0x9d9596), { map: tex }); owned.push(mat);
        var slab = new THREE.Mesh(BOX, mat);
        slab.scale.set(len, 0.42, 1.6); slab.position.set((u0 + u1) / 2, -0.21, 0);
        slab.castShadow = slab.receiveShadow = true; deck.add(slab);
        (len > 2 ? [u0 + 0.5, u1 - 0.5] : [(u0 + u1) / 2]).forEach(function (pu) {
          if (pu < 2.6 || pu > L - 2.6) return;      // over the bank: no pillar needed
          var p = new THREE.Mesh(PILLAR_GEO, pillarMat);
          p.scale.set(1, pillarH, 1); p.position.set(pu, -0.42 - pillarH / 2, 0); p.castShadow = true; deck.add(p);
        });
      }
      /* A lantern post at each corner of the bridge. */
      [[0.25, 1], [0.25, -1], [L - 0.25, 1], [L - 0.25, -1]].forEach(function (e) {
        var post = new THREE.Mesh(BOX, pillarMat);
        post.scale.set(0.36, 1.5, 0.36); post.position.set(e[0], 0.75, e[1]); post.castShadow = true; deck.add(post);
        var lamp = new THREE.Mesh(BOX, lampMat), halo = H.halo(cinder || frost ? 0x6fdcff : 0xffb860, 11, 0.42);
        lamp.scale.set(0.26, 0.28, 0.26); lamp.position.set(e[0], 1.64, e[1]);
        halo.position.copy(lamp.position);
        deck.add(lamp); deck.add(halo);
      });
      joined = H.mergeStatic(deck);
    }

    /* Lay out the holes for one difficulty level. Every beat's holes sit together, beats are spread evenly. */
    b.setLevel = function (level) {
      b.gaps.forEach(function (g) { if (g.filled) b.unfill(g); });
      while (fills.children.length) fills.remove(fills.children[0]);
      var total = 0, clusters = den.beats.map(function (beat, bi) {
        var v = beat.variants[level], unit = v.unit || den.unit, lens = v.gaps.map(function (g) { return (forge ? g[0] : g[0] / g[1]) * unit; });
        total += lens.reduce(function (s, x) { return s + x; }, 0) + sep * (lens.length - 1);
        return { bi: bi, v: v, lens: lens };
      });
      var space = (L - total) / (clusters.length + 1), u = space;
      b.gaps = []; b.level = level;
      clusters.forEach(function (c) {
        c.lens.forEach(function (len, gi) {
          var gap = c.v.gaps[gi];
          /* a over b is the hole's length in logs. A crystal hole is a gems long, and opt holds what it asks of its filling. */
          b.gaps.push({ u0: u, u1: u + len, a: gap[0], b: forge ? 1 : gap[1], opt: forge ? (gap[1] || {}) : (gap[2] || {}), beat: c.bi, gi: gi, filled: false, fill: null, meshes: [] });      // an ice hole's third item says how it is named
          u += len + (gi < c.lens.length - 1 ? sep : 0);
        });
        u += space;
      });
      rebuildDeck();
    };

    b.solidAt = function (u) {
      if (u < 0 || u > L) return false;
      for (var i = 0; i < b.gaps.length; i++) { var g = b.gaps[i]; if (!g.filled && u > g.u0 && u < g.u1) return false; }
      return true;
    };

    /* Seat a plank of n parts (each 1/d of a log), or a chain of n crystal rows (each of d gems), in a hole. The seams stay visible.
       A piece of ice may come with the runs of equal parts it was joined from (segs, each [n, d]): then every run is
       drawn in the tint of its own size, so 0.3 joined to 0.07 still shows three tenths and seven hundredths. */
    b.fill = function (g, n, d, segs) {
      b.unfill(g);
      /* Runs that lie side by side and are cut the same size are one run: seven tenths joined one by one is [7, 10]. */
      var runs = (frost && segs && segs.length ? segs : [[n, d]]).reduce(function (out, r) {
        var last = out[out.length - 1];
        if (last && last[1] === r[1]) last[0] += r[0]; else out.push([r[0], r[1]]);
        return out;
      }, []);
      g.filled = true; g.fill = runs.length > 1 ? [n, d, runs] : [n, d];
      var whole = new THREE.Group(), u = g.u0, per = (g.u1 - g.u0) * d / n;      // per: the length of one whole log or floe
      runs.forEach(function (run) {
        var seg = frost ? per / run[1] : (g.u1 - g.u0) / n, mat = forge ? H.gemMats(d) : (frost ? flat(H.iceColor(run[1]), { map: H.iceTex }) : flat(H.sizeColor(d), { map: H.woodTex }));
        for (var j = 0; j < run[0]; j++) {
          var m = new THREE.Mesh(BOX, mat);
          m.scale.set(Math.max(0.03, seg - Math.min(0.04, seg * 0.3)), 0.26, 1.44); m.position.set(u + seg / 2, -0.13, 0);
          u += seg;
          whole.add(m);
        }
      });
      fills.add(whole);
      whole.userData.joined = H.mergeStatic(whole);       // however many parts or rows it has, a filling is drawn as one shape
      g.meshes.push(whole);
    };
    b.unfill = function (g) {
      g.meshes.forEach(function (m) { fills.remove(m); (m.userData.joined || []).forEach(function (x) { x.geometry.dispose(); }); });
      g.meshes = []; g.filled = false; g.fill = null;
    };

    b.setLevel(1);
    return b;
  }

  /* Is there bridge deck, or the black road, to stand on here? y is the height of whoever is asking. */
  var platOut = { y: 0, bridge: null };
  H.platformAt = function (x, z, y) {
    for (var i = 0; i < H.platforms.length; i++) {
      var b = H.platforms[i], dx = x - b.A.x, dz = z - b.A.z, u = dx * b.dir.x + dz * b.dir.z;
      if (u < 0 || u > b.L) continue;
      var v = dz * b.dir.x - dx * b.dir.z;
      if (v > b.halfW || v < -b.halfW) continue;
      if (y < b.deckY - 0.7 || !b.solidAt(u)) continue;
      platOut.y = b.deckY; platOut.bridge = b;
      return platOut;
    }
    return null;
  };

  /* ---------- lantern rings: a round stone floor with a perch at its centre for the hatchling, a sun stone to face,
     and lanterns that the Beam breath lights. Where things stand comes from ring.js. ---------- */
  var RAD = Math.PI / 180;
  function makeRing(den, x, z, toward) {
    var R = H.RING.R, y = W.groundAt(x, z) + 0.04, g = new THREE.Group();
    var fx = toward.x - x, fz = toward.z - z, n = Math.hypot(fx, fz);
    fx /= n; fz /= n;
    g.position.set(x, y, z);
    H.scene.add(g);
    var ring = {
      den: den, x: x, y: y, z: z, fx: fx, fz: fz, group: g, level: -1, lanterns: [], mirror: null,
      /* A place in the ring, [bearing, metres], as a point in the world. up: its height above the floor. */
      at: function (p, up, out) {
        var a = p[0] * RAD, c = Math.cos(a) * p[1], s = Math.sin(a) * p[1];
        return (out || new THREE.Vector3()).set(x + fx * c - fz * s, y + (up || 0), z + fz * c + fx * s);
      },
      /* The way a bearing points, as an angle for rotation.y. */
      yaw: function (bearing) { var a = bearing * RAD, c = Math.cos(a), s = Math.sin(a); return Math.atan2(fx * c - fz * s, fz * c + fx * s); }
    };
    function put(m, p, up) { var w = ring.at(p, up); m.position.set(w.x - x, w.y - y, w.z - z); g.add(m); return m; }
    var floorTex = H.stoneTex.clone(); floorTex.needsUpdate = true; floorTex.repeat.set(5, 5);
    var dark = flat(0x5d6a5a), stoneMat = flat(0x7d887a), postMat = flat(0x4a4038);
    var floor = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.4, 0.7, 48), flat(0x97a090, { map: floorTex }));
    floor.position.y = -0.35; floor.receiveShadow = true; g.add(floor);
    var kerb = new THREE.Mesh(new THREE.TorusGeometry(R - 0.12, 0.2, 6, 48), dark);
    kerb.rotation.x = Math.PI / 2; kerb.position.y = 0.03; g.add(kerb);
    var perch = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.66, 0.5, 10), stoneMat);
    perch.position.y = 0.25; perch.castShadow = true; g.add(perch);
    H.addCollider(x, z, 0.62, y + 0.7);
    /* The sun stone: where the hatchling faces when a beat begins, and where every bearing is counted from. */
    var sun = put(new THREE.Mesh(BOX, stoneMat), [0, R - 0.5], 0.8);
    sun.scale.set(0.7, 1.6, 0.36); sun.rotation.y = ring.yaw(0); sun.castShadow = true;
    var disc = put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12), new THREE.MeshBasicMaterial({ color: 0xffd24a })), [0, R - 0.71], 1.2);
    disc.rotation.set(Math.PI / 2, 0, 0); disc.rotation.order = 'YXZ'; disc.rotation.y = ring.yaw(0);
    put(H.halo(0xffc24a, 3.4, 0.4), [0, R - 0.75], 1.2);
    var sw = ring.at([0, R - 0.5]);
    H.addCollider(sw.x, sw.z, 0.5, y + 1.7);
    H.addBlob(x, z, 1.1);

    function lamp() {
      var lg = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x3a444c });
      var post = new THREE.Mesh(BOX, postMat); post.scale.set(0.16, 1.3, 0.16); post.position.y = 0.65; post.castShadow = true;
      /* The lamp is open to the sky, so that it can be seen to be alight from above as well as from the path. */
      var cage = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), mat); cage.scale.set(1, 1.3, 1); cage.position.y = 1.62;
      var collar = new THREE.Mesh(BOX, postMat); collar.scale.set(0.34, 0.08, 0.34); collar.position.y = 1.3;
      var halo = H.halo(0xffd98a, 8, 0, true); halo.position.y = 1.62;
      lg.add(post); lg.add(cage); lg.add(collar); lg.add(halo); g.add(lg);
      var src = { x: 0, y: 0, z: 0, color: 0xffc070, power: 0, reach: 9 };
      H.glowSources.push(src);
      return { group: lg, mat: mat, halo: halo, src: src, beat: 0, i: 0, p: null, lit: false, on: false };
    }
    ring.light = function (L, on) {
      L.lit = on;
      L.mat.color.setHex(on ? 0xfff0bc : 0x46525c);
      L.halo.material.opacity = on ? 0.7 : 0;
      L.src.power = on ? 0.85 : 0;
    };
    /* Stand the lanterns where one math level wants them. All of them start dark. */
    ring.setLevel = function (level) {
      var k = 0;
      ring.level = level;
      den.beats.forEach(function (beat, bi) {
        H.ringLayout(beat.variants[level]).lanterns.forEach(function (p, li) {
          var L = ring.lanterns[k] || (ring.lanterns[k] = lamp()), w = ring.at(p);
          k++;
          L.beat = bi; L.i = li; L.p = p; L.on = true;
          L.group.position.set(w.x - x, 0, w.z - z); L.group.visible = true;
          L.src.x = w.x; L.src.y = y + 1.6; L.src.z = w.z;
          ring.light(L, false);
        });
      });
      for (; k < ring.lanterns.length; k++) { ring.lanterns[k].on = false; ring.lanterns[k].group.visible = false; ring.light(ring.lanterns[k], false); }
      if (ring.mirror) ring.mirror.set(0);
    };
    /* Light the lanterns of every beat already finished, and show them all. */
    ring.setDone = function (beats) {
      ring.lanterns.forEach(function (L) { if (L.on) { L.group.visible = true; ring.light(L, L.beat < beats); } });
    };
    ring.of = function (beat) { return ring.lanterns.filter(function (L) { return L.on && L.beat === beat; }); };

    /* A mirror stone, in the ring that has one. It faces the hatchling until it is turned. */
    var mv = null;
    den.beats.forEach(function (beat) { beat.variants.forEach(function (v) { if (v.mirror) mv = v.mirror; }); });
    if (mv) {
      var mg = new THREE.Group(), place = [0, mv.d], mw = ring.at(place);
      mg.position.set(mw.x - x, 0, mw.z - z); g.add(mg);
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.3, 10), stoneMat); base.position.y = 0.15; mg.add(base);
      var slab = new THREE.Mesh(BOX, dark); slab.scale.set(1.5, 1.5, 0.16); slab.position.y = 1.05; slab.castShadow = true; mg.add(slab);
      var glass = new THREE.Mesh(BOX, new THREE.MeshBasicMaterial({ color: 0xcfeaff })); glass.scale.set(1.3, 1.3, 0.04); glass.position.set(0, 1.05, 0.09); mg.add(glass);
      var shine = H.halo(0xbfe6ff, 3.2, 0.3); shine.position.set(0, 1.05, 0.2); mg.add(shine);
      H.addCollider(mw.x, mw.z, 0.75, y + 2);
      ring.mirror = {
        group: mg, place: place, turn: 0,
        /* turn: degrees clockwise from facing the hatchling. */
        set: function (turn) { ring.mirror.turn = turn; mg.rotation.y = ring.yaw(180 + turn); }
      };
      ring.mirror.set(0);
    }

    var sp = ring.at([158, R + 1.7]);
    den.stones = [makeStone(den, 0, sp.x, sp.z, { x: x, z: z })];
    den.ring = ring; den.at = { x: x, z: z };
    H.rings.push(ring);
    ring.setLevel(1);
    return ring;
  }

  /* ---------- tile courts: a round stone floor with a slab for a pattern of tiles, and a bed to lay them in.
     Tiles lie in rows of ten and are read like a page. The rules are in ratio.js. ---------- */
  var TILE = H.TILE = { SKY: 0x4fb8d6, SUN: 0xf2b233, PITCH: 0.44, SIZE: 0.38, SLAB: -2.75, BED: 2.75, MID: 0.55 };
  /* The colours of a run of tiles. Each copy of the smallest pattern is a shade lighter or darker than the one before, so the copies can be told apart. */
  H.tileHexes = function (cells) { return cells.map(function (c) { return shade(c.c ? TILE.SUN : TILE.SKY, c.k % 2 ? -0.07 : 0.02); }); };
  var palmTrunk, palmLeaf;
  function makeCourt(den, x, z, toward) {
    var R = H.RING.R, y = W.groundAt(x, z) + 0.04, g = new THREE.Group();
    var fx = toward.x - x, fz = toward.z - z, n = Math.hypot(fx, fz);
    fx /= n; fz /= n;
    var rx = -fz, rz = fx;                       // to the right, for someone who faces the middle of the isle
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(fx, fz);           // the group's own +z points at the middle of the isle, and its -x to the right
    H.scene.add(g);
    var court = {
      den: den, x: x, y: y, z: z, group: g, level: 1, beats: 0, flowing: false,
      /* A place on the floor as a point in the world: u metres to the right, v metres towards the middle of the isle. */
      at: function (u, v, up, out) { return (out || new THREE.Vector3()).set(x + rx * u + fx * v, y + (up || 0), z + rz * u + fz * v); },
      /* Where tile number i lies, on the slab or in the court. */
      cell: function (inCourt, i, up, out) {
        return court.at((inCourt ? TILE.BED : TILE.SLAB) + (i % 10 - 4.5) * TILE.PITCH, TILE.MID + (4.5 - ((i / 10) | 0)) * TILE.PITCH, up, out);
      }
    };
    function put(m, u, v, up) { m.position.set(-u, up || 0, v); g.add(m); return m; }
    /* The stonework that never changes is baked into one shape, and the court's coloured edge into another. */
    var fixed = [], edge = [], STONE = 0xcfae8c, DARK = 0x8f6f58, BED = 0x54463f;
    function solid(list, geo, hex, u, v, up, sx, sy, sz, tip) {
      var q = new THREE.Quaternion();
      if (tip) q.setFromEuler(new THREE.Euler(tip, 0, 0));
      list.push([geo, hex, new THREE.Matrix4().compose(new THREE.Vector3(-u, up || 0, v), q, new THREE.Vector3(sx || 1, sy || 1, sz || 1))]);
    }
    var floorTex = H.stoneTex.clone(); floorTex.needsUpdate = true; floorTex.repeat.set(5, 5);
    var floor = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.4, 0.7, 48), flat(0xdcc6a2, { map: floorTex }));
    floor.position.y = -0.35; g.add(floor);
    solid(fixed, new THREE.TorusGeometry(R - 0.12, 0.2, 6, 48), DARK, 0, 0, 0.03, 1, 1, 1, Math.PI / 2);
    /* Two beds of dark stone, so that the tiles show: the slab on the left, the court on the right. */
    var side = 10 * TILE.PITCH + 0.2;
    [TILE.SLAB, TILE.BED].forEach(function (u) { solid(fixed, BOX, BED, u, TILE.MID, 0.012, side, 0.03, side); });
    court.rim = new THREE.MeshBasicMaterial({ color: 0xe9dfc4 });       // the court's edge takes the colour of what it counts
    [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) {
      solid(edge, BOX, 0, TILE.BED + d[0] * (side / 2 + 0.07), TILE.MID + d[1] * (side / 2 + 0.07), 0.05, d[0] ? 0.14 : side + 0.28, 0.1, d[0] ? side + 0.28 : 0.14);
      solid(fixed, BOX, DARK, TILE.SLAB + d[0] * (side / 2 + 0.07), TILE.MID + d[1] * (side / 2 + 0.07), 0.04, d[0] ? 0.14 : side + 0.28, 0.08, d[0] ? side + 0.28 : 0.14);
    });
    /* A perch for the hatchling, between the beds and nearer the sea. */
    solid(fixed, new THREE.CylinderGeometry(0.5, 0.66, 0.5, 10), STONE, 0, -3.5, 0.25);
    var pw = court.at(0, -3.5);
    H.addCollider(pw.x, pw.z, 0.62, y + 0.7);
    H.addBlob(pw.x, pw.z, 1.1);
    /* A fountain at the far side. It runs once the court is whole. */
    solid(fixed, new THREE.CylinderGeometry(1.25, 1.0, 0.6, 14), STONE, 0, 5.6, 0.3);
    solid(fixed, new THREE.CylinderGeometry(0.2, 0.3, 1.2, 8), DARK, 0, 5.6, 0.9);
    var water = put(new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.08, 0.06, 14), new THREE.MeshBasicMaterial({ color: 0x7fd6e6, transparent: true, opacity: 0.85 })), 0, 5.6, 0.58);
    var jet = put(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.8, 6), new THREE.MeshBasicMaterial({ color: 0xcff4ff, transparent: true, opacity: 0.8 })), 0, 5.6, 1.9);
    var fw = court.at(0, 5.6), src = { x: fw.x, y: y + 1.7, z: fw.z, color: 0x9fe8ff, power: 0, reach: 9 };
    H.addCollider(fw.x, fw.z, 1.3, y + 1.6);
    H.glowSources.push(src);
    court.spout = court.at(0, 5.6, 2.35);
    /* Old pillars round the rim: tall at the back, stumps at the front, where the court is looked at from. */
    [[-5.55, 5.5, 2.9], [5.55, 5.5, 2.3], [-5.6, -5.5, 0.8], [5.6, -5.5, 1.1]].forEach(function (c) {
      solid(fixed, PILLAR_GEO, STONE, c[0], c[1], c[2] / 2, 1.25, c[2], 1.25);
      if (c[2] > 2) solid(fixed, BOX, DARK, c[0], c[1], c[2] + 0.07, 0.98, 0.14, 0.98);
      var w = court.at(c[0], c[1]);
      H.addCollider(w.x, w.z, 0.6, y + c[2] + 0.2);
    });
    g.add(bake(fixed));
    g.add(bake(edge, court.rim));

    /* A bed of tiles: up to a hundred, drawn in one go. */
    var m4 = new THREE.Matrix4(), mq = new THREE.Quaternion(), mv = new THREE.Vector3(), ms = new THREE.Vector3(), mc = new THREE.Color();
    function grid(u0, mat, thick, lift) {
      var geo = new THREE.BoxGeometry(TILE.SIZE, thick, TILE.SIZE), im = new THREE.InstancedMesh(geo, mat, H.RATIO.CAP);
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(-u0, 0, TILE.MID), 3.6);
      im.instanceColor = new THREE.BufferAttribute(new Float32Array(H.RATIO.CAP * 3), 3);      // room for every tile's colour from the start: it is not made bigger later
      im.count = 0; g.add(im);
      return {
        mesh: im, n: 0,
        /* Draw tiles of these colours. Those from number `from` on are drawn at k of their full size, so that they can be seen to grow. */
        draw: function (hexes, from, k) {
          var i, sz;
          im.count = this.n = hexes.length;
          im.visible = hexes.length > 0;
          for (i = 0; i < hexes.length; i++) {
            sz = k == null || i < (from || 0) ? 1 : Math.max(0.001, k);
            mv.set(-(u0 + (i % 10 - 4.5) * TILE.PITCH), lift, TILE.MID + (4.5 - ((i / 10) | 0)) * TILE.PITCH); ms.set(sz, sz, sz);
            m4.compose(mv, mq, ms); im.setMatrixAt(i, m4);
            im.setColorAt(i, mc.setHex(hexes[i]));
          }
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
        }
      };
    }
    court.slab = grid(TILE.SLAB, new THREE.MeshLambertMaterial({ color: 0xffffff }), 0.08, 0.07);
    court.bed = grid(TILE.BED, new THREE.MeshLambertMaterial({ color: 0xffffff }), 0.08, 0.07);
    court.sockets = grid(TILE.BED, new THREE.MeshLambertMaterial({ color: 0xffffff }), 0.02, 0.036);      // where the tiles will go, in a court that counts them all
    court.ghost = grid(TILE.BED, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42, depthWrite: false }), 0.05, 0.085);   // what dragon sight shows
    /* Show what the court has room for: a socket for every tile where it counts them all, or an edge in the colour it counts. */
    court.showGoal = function (goal) {
      var gg = H.ratioGoal(goal), list = [], i;
      court.rim.color.setHex(gg.what === 'sky' ? TILE.SKY : (gg.what === 'sun' ? TILE.SUN : 0xe9dfc4));
      if (gg.what === 'all') for (i = 0; i < gg.need; i++) list.push(0x85746a);
      court.sockets.draw(list);
    };

    /* When the court is whole its fountain runs, and green things spring up round it. They are baked into one shape. */
    var rnd = H.rng(7100 + H.DENS.indexOf(den)), parts = [], guards = [], mm = new THREE.Matrix4(), me = new THREE.Euler(0, 0, 0, 'YXZ'), mq2 = new THREE.Quaternion();
    if (!palmTrunk) {
      palmTrunk = new THREE.CylinderGeometry(0.15, 0.24, 1, 6); palmTrunk.translate(0, 0.5, 0);
      palmLeaf = new THREE.ConeGeometry(1, 1, 4); palmLeaf.translate(0, 0.5, 0);
    }
    function piece(geo, hex, u, v, up, sx, sy, sz, tilt, rot) {
      mq2.setFromEuler(me.set(tilt || 0, rot || 0, 0));
      parts.push([geo, hex, mm.clone().compose(new THREE.Vector3(-u, up, v), mq2, new THREE.Vector3(sx, sy, sz))]);
    }
    /* At the Great Court the path to the hilltop runs straight through, so nothing springs up along that line.
       The random numbers are still drawn, so that every other court grows exactly as it always has. */
    var great = den.kind === 'elder';
    [[-9.6, 6.4], [-5.4, 10.6], [0.9, 11.9], [6.1, 10.3], [9.9, 5.9], [-11.6, -3.8], [11.8, -4.4]].forEach(function (c) {
      var w = court.at(c[0], c[1]), up = W.groundAt(w.x, w.z) - y, th = 3.4 + rnd() * 1.8, rot = rnd() * 6.28, skip = great && Math.abs(c[0]) < 2.5, k, a1, a2, a3;
      if (!skip) piece(palmTrunk, 0x8a6a48, c[0], c[1], up - 0.15, 1, th + 0.15, 1);
      for (k = 0; k < 7; k++) {
        a1 = 0.5 + rnd() * 0.12; a2 = 2.2 + rnd() * 0.7; a3 = 1.75 + rnd() * 0.35;
        if (!skip) piece(palmLeaf, k % 2 ? 0x4f8f48 : 0x62a652, c[0], c[1], up + th - 0.1, a1, a2, 0.1, a3, rot + k * H.TAU / 7);
      }
      if (!skip) guards.push(H.addCollider(w.x, w.z, 0.3, -99));
    });
    for (n = 0; n < 46; n++) {
      var ba = rnd() * H.TAU, br = 9.2 + rnd() * 4.6, bu = Math.cos(ba) * br, bv = Math.sin(ba) * br, bw = court.at(bu, bv), bup = W.groundAt(bw.x, bw.z) - y, onSpur = great && Math.abs(bu) < 2.2, b1, b2;
      if (Math.abs(bv) < 2.6 || bv < -6 && Math.abs(bu) < 9) continue;         // not on the ring path, and not where the court is looked at from
      if (n % 3) { b1 = 1.3 + rnd() * 0.8; b2 = rnd() * 6.28; if (!onSpur) piece(GEO.tuft, [0x6fb05a, 0x86c067, 0x5a9a4c][n % 3], bu, bv, bup - 0.02, 1.6, b1, 1.6, 0, b2); }
      else { b1 = [0xff8fb0, 0xfff0cf, 0xffb060, 0xb9c8ff][(rnd() * 4) | 0]; b2 = rnd() * 6.28; if (!onSpur) piece(GEO.petal, b1, bu, bv, bup, 0.9, 0.9, 0.9, 0, b2); }
    }
    var bloom = bake(parts);
    g.add(bloom);
    court.flow = function (on) {
      court.flowing = on;
      water.visible = jet.visible = bloom.visible = on;
      src.power = on ? 0.6 : 0;
      guards.forEach(function (c) { c.top = on ? y + 5 : -99; });
    };
    /* Set the court out as the saved game has it: the floor that comes next, or the last one laid and the fountain running. */
    court.setLevel = function (level) { court.level = level; court.setDone(court.beats); };
    court.setDone = function (beats) {
      var total = den.beats.length, done = beats >= total, v = den.beats[Math.min(beats, total - 1)].variants[court.level], a = v.pat[0], b = v.pat[1];
      court.beats = beats;
      court.ghost.draw([]);
      if (done) {
        (H.ratioSolve(v) || []).forEach(function (op) { var k = Math.abs(op); if (op > 0) { a *= k; b *= k; } else { a /= k; b /= k; } });
        court.slab.draw([]); court.sockets.draw([]);
        court.bed.draw(H.tileHexes(H.ratioCells(a, b, v.sort)));
        court.rim.color.setHex(0xe9dfc4);
      } else {
        court.slab.draw(H.tileHexes(H.ratioCells(a, b, v.sort)));
        court.bed.draw([]);
        court.showGoal(v.goal);
      }
      court.flow(done);
    };

    var sp = court.at(3.63, -9.0);
    den.stones = [makeStone(den, 0, sp.x, sp.z, { x: x, z: z })];
    den.court = court; den.at = { x: x, z: z };
    H.courts.push(court);
    court.setDone(0);
    return court;
  }

  /* ---------- balances: a round stone floor with a great bough laid across a stone, and a pan at each end.
     Pods and stones lie on the pans. The rules are in balance.js. ---------- */
  var SEESAW = H.SEESAW = { ARM: 2.45, MID: 0.9, PIVOT: 0.68, TOP: 0.24, TILT: 0.1 };      // how far each pan's middle is from the stone, where the stone lies, and how high things sit
  var POD_HEX = H.POD_HEX = 0x52d06c, PEBBLE_HEX = H.PEBBLE_HEX = 0xdfe3ea;
  var podGeo, pebbleGeo, matGeo, leafGeo;
  function makeBalance(den, x, z, toward) {
    var R = H.RING.R, y = W.groundAt(x, z) + 0.04, g = new THREE.Group(), PAN = H.PAN, BAL = H.BAL, S = SEESAW;
    var fx = toward.x - x, fz = toward.z - z, n = Math.hypot(fx, fz);
    fx /= n; fz /= n;
    var rx = -fz, rz = fx;                       // to the right, for someone who faces the middle of the isle
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(fx, fz);           // the group's own +z points at the middle of the isle, and its -x to the right
    H.scene.add(g);
    var bal = {
      den: den, x: x, y: y, z: z, group: g, level: 1, beats: 0, flowing: false,
      /* A place on the floor as a point in the world: u metres to the right, v metres towards the middle of the isle. */
      at: function (u, v, up, out) { return (out || new THREE.Vector3()).set(x + rx * u + fx * v, y + (up || 0), z + rz * u + fz * v); }
    };
    var fixed = [], moving = [], STONE = 0x9aa58c, DARK = 0x5f6f5a, WOOD = 0x7a5a3c, WEAVE = 0x8a6c44, RIM = 0x54391f;
    function solid(list, geo, hex, u, v, up, sx, sy, sz, tip) {
      var q = new THREE.Quaternion();
      if (tip) q.setFromEuler(new THREE.Euler(tip, 0, 0));
      list.push([geo, hex, new THREE.Matrix4().compose(new THREE.Vector3(-u, up || 0, v), q, new THREE.Vector3(sx || 1, sy || 1, sz || 1))]);
    }
    var floorTex = H.stoneTex.clone(); floorTex.needsUpdate = true; floorTex.repeat.set(5, 5);
    var floor = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 0.4, 0.7, 48), flat(0xa9b49a, { map: floorTex }));
    floor.position.y = -0.35; g.add(floor);
    solid(fixed, new THREE.TorusGeometry(R - 0.12, 0.2, 6, 48), DARK, 0, 0, 0.03, 1, 1, 1, Math.PI / 2);
    /* The stone the bough rests on: a round one lying on its side, so the bough can rock. */
    solid(fixed, new THREE.CylinderGeometry(0.34, 0.34, 2.2, 10), DARK, 0, S.MID, 0.34, 1, 1, 1, Math.PI / 2);
    [-1, 1].forEach(function (s) { solid(fixed, BOX, STONE, 0, S.MID + s * 1.25, 0.2, 1.0, 0.4, 0.34); });
    /* A perch for the hatchling on the far side of the bough, where even a full-grown dragon hides nothing on the pans. */
    solid(fixed, new THREE.CylinderGeometry(0.5, 0.66, 0.5, 10), STONE, 0, 4.9, 0.25);
    var pw = bal.at(0, 4.9);
    H.addCollider(pw.x, pw.z, 0.62, y + 0.7);
    H.addBlob(pw.x, pw.z, 1.1);
    /* Carved posts round the rim: tall at the back, with a fruit on each that glows once the pods have opened, and stumps at the front. */
    var lampMat = new THREE.MeshBasicMaterial({ color: 0x3a5a48 }), lamps = [];
    [[-5.55, 5.5, 2.9], [5.55, 5.5, 2.5], [-5.6, -5.5, 0.8], [5.6, -5.5, 1.1]].forEach(function (c) {
      solid(fixed, PILLAR_GEO, WOOD, c[0], c[1], c[2] / 2, 1.2, c[2], 1.2);
      solid(fixed, BOX, RIM, c[0], c[1], c[2] * 0.62, 0.6, 0.12, 0.6);
      var w = bal.at(c[0], c[1]);
      H.addCollider(w.x, w.z, 0.6, y + c[2] + 0.2);
      if (c[2] < 2) return;
      var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), lampMat), halo = H.halo(0x9affc8, 7, 0, true), src = { x: w.x, y: y + c[2] + 0.4, z: w.z, color: 0xb0ffd0, power: 0, reach: 9 };
      lamp.scale.y = 1.25; lamp.position.set(-c[0], c[2] + 0.36, c[1]); halo.position.copy(lamp.position);
      g.add(lamp); g.add(halo);
      H.glowSources.push(src);
      lamps.push({ halo: halo, src: src });
    });
    g.add(bake(fixed));

    /* What rocks: the bough, the two pans, and whatever lies on them. */
    var seesaw = new THREE.Group();
    seesaw.position.set(0, S.PIVOT, S.MID);
    g.add(seesaw);
    solid(moving, BOX, WOOD, 0, 0, 0.08, 2 * S.ARM + PAN.W - 0.5, 0.16, 1.3);
    [-1, 1].forEach(function (s) {
      solid(moving, BOX, WEAVE, s * S.ARM, 0, 0.2, PAN.W, 0.08, PAN.D);
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d) {
        solid(moving, BOX, RIM, s * S.ARM + d[0] * (PAN.W / 2 - 0.04), d[1] * (PAN.D / 2 - 0.04), 0.27, d[0] ? 0.08 : PAN.W, 0.1, d[0] ? PAN.D : 0.08);
      });
    });
    seesaw.add(bake(moving));
    /* Nobody walks through the bough or its pans: the way round is over the open floor on either side. */
    [-3.7, -2.45, -1.2, 0, 1.2, 2.45, 3.7].forEach(function (u) { var w = bal.at(u, S.MID); H.addCollider(w.x, w.z, u ? 1.3 : 0.8, y + 3); });
    /* A golden needle on the bough stands straight up while the pans are level, and leans a long way when they are not. */
    var needle = new THREE.Group(), gold = new THREE.MeshBasicMaterial({ color: 0xffd24a });
    var shaft = new THREE.Mesh(BOX, gold); shaft.scale.set(0.07, 1.3, 0.07); shaft.position.y = 0.65;
    var tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), gold); tip.position.y = 1.42;
    needle.add(shaft); needle.add(tip); needle.position.set(0, 0.16, 0); seesaw.add(needle);

    if (!podGeo) {
      podGeo = new THREE.SphereGeometry(1, 8, 6); podGeo.scale(0.21, 0.34, 0.21); podGeo.translate(0, 0.34, 0);
      pebbleGeo = new THREE.IcosahedronGeometry(1, 1); pebbleGeo.scale(0.165, 0.12, 0.165); pebbleGeo.translate(0, 0.11, 0);
      matGeo = new THREE.BoxGeometry(1, 0.04, 1); matGeo.translate(0, 0.02, 0);
      leafGeo = new THREE.ConeGeometry(1, 1, 4); leafGeo.translate(0, 0.5, 0);
    }
    var m4 = new THREE.Matrix4(), mq = new THREE.Quaternion(), mv = new THREE.Vector3(), ms = new THREE.Vector3(), mc = new THREE.Color();
    /* One pan's pods, stones and basket mats. side: -1 for the left pan, 1 for the right. */
    function pan(side) {
      var c = -side * S.ARM;                     // the pan's middle, in the bough's own x
      function many(geo, cap, mat) {
        var gg = geo.clone(), im = new THREE.InstancedMesh(gg, mat, cap);
        gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(c, 0.3, 0), 3.2);
        im.instanceColor = new THREE.BufferAttribute(new Float32Array(cap * 3), 3);      // room for every colour from the start: it is not made bigger later
        im.count = 0; im.visible = false; seesaw.add(im);
        return im;
      }
      var pods = many(podGeo, BAL.PODS, new THREE.MeshLambertMaterial({ color: 0xffffff })), stones = many(pebbleGeo, BAL.STONES, new THREE.MeshLambertMaterial({ color: 0xffffff }));
      var mats = side < 0 ? many(matGeo, 5, new THREE.MeshLambertMaterial({ color: 0xffffff })) : null;
      function fill(im, list, hexes, plain, from, k, sx, sz) {
        var i, s2;
        im.count = list.length; im.visible = list.length > 0;
        for (i = 0; i < list.length; i++) {
          s2 = k == null || i < from ? 1 : Math.max(0.001, k);
          mv.set(c - list[i][0], S.TOP, list[i][1]); ms.set(s2 * (sx ? list[i][2] : 1), s2, s2 * (sz ? list[i][3] : 1));
          m4.compose(mv, mq, ms); im.setMatrixAt(i, m4);
          im.setColorAt(i, mc.setHex(hexes && hexes[i] != null ? hexes[i] : plain(i)));
        }
        im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      }
      return {
        /* Draw what lies on the pan. tint: { pods: [colours], stones: [colours] }, for those that glow.
           grow: { k, pods, stones }: pods and stones numbered from those on are drawn at k of their full size. */
        draw: function (np, ns, bags, tint, grow) {
          var lay = H.balanceLayout(np, ns, bags), k = grow ? grow.k : null;
          fill(pods, lay.pods, tint && tint.pods, function () { return POD_HEX; }, grow ? grow.pods : 0, k);
          fill(stones, lay.stones, tint && tint.stones, function (i) { return shade(PEBBLE_HEX, bags > 1 || ((i / BAL.COLS) | 0) % 2 === 0 ? 0 : -0.1); }, grow ? grow.stones : 0, k);
          if (mats) fill(mats, lay.mats, null, function (i) { return i % 2 ? 0xc9a868 : 0xb8975a; }, 0, grow && grow.all ? k : null, true, true);
        }
      };
    }
    var left = pan(-1), right = pan(1);
    /* Draw both pans. L and R are [pods, stones]. tint and grow are { L: ..., R: ... }, as for one pan. */
    bal.draw = function (L, R, bags, tint, grow) {
      left.draw(L[0], L[1], bags || 0, tint && tint.L, grow && grow.L);
      right.draw(R[0], R[1], 0, tint && tint.R, grow && grow.R);
    };
    /* k = 0: level. k = 1: the left pan is down as far as it goes. k = -1: the right pan. */
    bal.tip = function (k) { seesaw.rotation.z = -k * S.TILT; needle.rotation.z = -k * 0.45; };

    /* When the pods have opened, the fruit on the posts glows and green things spring up round the floor. They are baked into one shape. */
    var rnd = H.rng(7300 + H.DENS.indexOf(den)), parts = [], guards = [], mm = new THREE.Matrix4(), me = new THREE.Euler(0, 0, 0, 'YXZ'), mq2 = new THREE.Quaternion();
    function piece(geo, hex, u, v, up, sx, sy, sz, tilt, rot) {
      mq2.setFromEuler(me.set(tilt || 0, rot || 0, 0));
      parts.push([geo, hex, mm.clone().compose(new THREE.Vector3(-u, up, v), mq2, new THREE.Vector3(sx, sy, sz))]);
    }
    var great = den.kind === 'elder';            // the path to the hilltop runs straight through the Great Balance: nothing springs up along it
    [[-9.6, 6.4], [-5.4, 10.6], [0.9, 11.9], [6.1, 10.3], [9.9, 5.9], [-11.6, -3.8], [11.8, -4.4]].forEach(function (c) {
      var w = bal.at(c[0], c[1]), up = W.groundAt(w.x, w.z) - y, th = 1.0 + rnd() * 0.8, rot = rnd() * 6.28, k;
      if (great && Math.abs(c[0]) < 2.5) return;
      piece(GEO.trunk, 0x6a8a4a, c[0], c[1], up - 0.15, 1.1, th + 0.15, 1.1);
      for (k = 0; k < 6; k++) piece(leafGeo, k % 2 ? 0x3fa055 : 0x58bc62, c[0], c[1], up + th - 0.1, 0.85 + rnd() * 0.2, 2.0 + rnd() * 0.8, 0.1, 0.75 + rnd() * 0.45, rot + k * H.TAU / 6);
      piece(GEO.petal, [0xff6fa8, 0xffd84d, 0xff8a3a][(rnd() * 3) | 0], c[0], c[1], up + th + 0.1, 1.6, 2.4, 1.6, 0, rot);
      guards.push(H.addCollider(w.x, w.z, 0.3, -99));
    });
    for (n = 0; n < 46; n++) {
      var ba = rnd() * H.TAU, br = 9.2 + rnd() * 4.6, bu = Math.cos(ba) * br, bv = Math.sin(ba) * br, bw = bal.at(bu, bv), bup = W.groundAt(bw.x, bw.z) - y;
      if (Math.abs(bv) < 2.6 || bv < -6 && Math.abs(bu) < 9 || great && Math.abs(bu) < 2.2) continue;         // not on the ring path, not where the balance is looked at from, and not on the path up the hill
      if (n % 3) piece(GEO.petal, [0x55b860, 0x6ac86a, 0x45a854][n % 3], bu, bv, bup - 0.05, 2.2, 2.0 + rnd() * 1.0, 2.2, 0, rnd() * 6.28);
      else piece(GEO.petal, [0xff6fa8, 0xffd84d, 0xff8a3a, 0xc878f0][(rnd() * 4) | 0], bu, bv, bup, 1.0, 1.0, 1.0, 0, rnd() * 6.28);
    }
    var bloom = bake(parts);
    g.add(bloom);
    bal.flow = function (on) {
      bal.flowing = on;
      bloom.visible = on;
      lampMat.color.setHex(on ? 0xc8ffdc : 0x3a5a48);
      lamps.forEach(function (l) { l.halo.material.opacity = on ? 0.5 : 0; l.src.power = on ? 0.7 : 0; });
      guards.forEach(function (c) { c.top = on ? y + 3 : -99; });
    };
    /* Set the balance out as the saved game has it: the weighing that comes next, or the last pod open beside the stones it weighs. */
    bal.setLevel = function (level) { bal.level = level; bal.setDone(bal.beats); };
    bal.setDone = function (beats) {
      var total = den.beats.length, done = beats >= total, v = den.beats[Math.min(beats, total - 1)].variants[bal.level];
      bal.beats = beats;
      bal.tip(0);
      if (done) bal.draw([1, 0], [0, v.x], 0, { L: { pods: [0xffd24a] } });
      else bal.draw(v.L, v.R, v.bags || 0);
      bal.flow(done);
    };

    var sp = bal.at(3.63, -9.0);
    den.stones = [makeStone(den, 0, sp.x, sp.z, { x: x, z: z })];
    den.balance = bal; den.at = { x: x, z: z };
    H.balances.push(bal);
    bal.setDone(0);
    return bal;
  }

  /* ---------- piers: a long pool with a pier across it, planked like a number line. A plank lies at every mark, a post
     stands at every round number, and a lantern hangs over each mark the hatchling must leap to. The pier is always the
     same length, so its planks are broad where the marks are few and narrow where they are many; every fifth plank is
     a little longer and every tenth longer still, as on a ruler, so that narrow ones can still be counted.
     The rules are in line.js. ---------- */
  var PIER = H.PIER = W.PIER, PIER_POSTS = 14, mistMat = null;
  function makePier(den, x, z, toward) {
    var P = PIER, y = W.groundAt(x, z) + 0.04, g = new THREE.Group(), k, a, b;
    var fx = toward.x - x, fz = toward.z - z, n = Math.hypot(fx, fz);
    fx /= n; fz /= n;
    var rx = -fz, rz = fx;                       // to the right, for someone who faces the middle of the isle
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(fx, fz);           // the group's own +z points at the middle of the isle, and its -x to the right
    H.scene.add(g);
    var pier = {
      den: den, x: x, y: y, z: z, group: g, level: 1, beats: 0, v: null, glowing: false,
      /* A place beside the pier as a point in the world: u metres to the right, v metres towards the middle of the isle. */
      at: function (u, v, up, out) { return (out || new THREE.Vector3()).set(x + rx * u + fx * v, y + (up || 0), z + rz * u + fz * v); },
      /* How far to the right a number lies on the pier as it is set out now: small numbers on the left, as on any number line. */
      u: function (num) { return (2 * H.lineX(pier.v, num) - 1) * P.HALF; },
      /* The middle of the plank at a number, as a point in the world. up: how high above the planks. */
      on: function (num, up, out) { return pier.at(pier.u(num), P.MID, P.DECK + (up || 0), out); }
    };
    var fixed = [], rnd = H.rng(7600 + H.DENS.indexOf(den)), KERB = [0xd8d0bd, 0xc9c0ac, 0xe2dbc9, 0xbcb39f], PILE = 0x6a5a48, BEAM = 0x5c4c3c;
    function solid(geo, hex, u, v, up, sx, sy, sz, turn) {
      var q = new THREE.Quaternion();
      if (turn) q.setFromEuler(new THREE.Euler(0, turn, 0));
      fixed.push([geo, hex, new THREE.Matrix4().compose(new THREE.Vector3(-u, up || 0, v), q, new THREE.Vector3(sx || 1, sy || 1, sz || 1))]);
    }
    /* The pool: a bed of dark stone under the water, and a kerb of pale slabs all round it. */
    solid(BOX, 0x2b6f7e, 0, P.MID, 0.03, 2 * P.POOL, 0.06, 2 * P.BANK);
    for (a = -P.POOL - 0.1; a < P.POOL + 0.2; a += 0.66) [-1, 1].forEach(function (s) {
      solid(BOX, KERB[(rnd() * 4) | 0], a + 0.1, P.MID + s * (P.BANK + 0.2), 0.1, 0.6 + rnd() * 0.05, 0.2 + rnd() * 0.06, 0.44, (rnd() - 0.5) * 0.12);
    });
    for (b = -P.BANK + 0.1; b < P.BANK; b += 0.66) [-1, 1].forEach(function (s) {
      solid(BOX, KERB[(rnd() * 4) | 0], s * (P.POOL + 0.2), P.MID + b + 0.23, 0.1, 0.44, 0.2 + rnd() * 0.06, 0.6 + rnd() * 0.05, (rnd() - 0.5) * 0.12);
    });
    /* The pier: piles standing in the pool, two beams along them, and room for the planks across. */
    for (k = -4; k <= 4; k++) [-1, 1].forEach(function (s) { solid(PILLAR_GEO, PILE, k * P.HALF / 4, P.MID + s * 0.52, (P.DECK - 0.06) / 2, 0.42, P.DECK - 0.06, 0.42); });
    [-1, 1].forEach(function (s) { solid(BOX, BEAM, 0, P.MID + s * 0.52, P.DECK - 0.14, 2 * P.HALF + 0.9, 0.12, 0.16); });
    g.add(bake(fixed));
    if (!H.poolTex) { H.poolTex = H.waterTex.clone(); H.poolTex.needsUpdate = true; H.poolTex.repeat.set(6, 1); }
    var water = new THREE.Mesh(new THREE.PlaneGeometry(2 * P.POOL, 2 * P.BANK), new THREE.MeshBasicMaterial({ color: 0x9fe6ee, map: H.poolTex, transparent: true, opacity: 0.55, depthWrite: false }));
    water.rotation.x = -Math.PI / 2; water.position.set(0, 0.11, P.MID); water.renderOrder = 1; g.add(water);
    /* Nobody walks through the pool: the ring path passes along its near side, and the way up the dune goes round its ends. */
    for (a = -P.POOL + 0.75; a < P.POOL; a += 1.6) { var cw = pier.at(a, P.MID); H.addCollider(cw.x, cw.z, P.BANK + 0.2, y + 3); }

    /* Planks, posts, the board on each post and the small lamp at its top: as many of each as a pier can ever need,
       set out afresh for every problem. */
    function many(geo, cap, mat) {
      var gg = geo.clone(), im = new THREE.InstancedMesh(gg, mat, cap), i;
      gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, P.MID), P.POOL + 3);
      im.instanceColor = new THREE.BufferAttribute(new Float32Array(cap * 3), 3);      // room for every colour from the start: it is not made bigger later
      for (i = 0; i < cap * 3; i++) im.instanceColor.array[i] = 1;
      im.count = 0; g.add(im);
      return im;
    }
    var planks = many(BOX, H.LINE.MARKS, new THREE.MeshLambertMaterial({ color: 0xffffff, map: H.woodTex }));
    var posts = many(PILLAR_GEO, PIER_POSTS, new THREE.MeshLambertMaterial({ color: 0xffffff }));
    var boards = many(BOX, PIER_POSTS, new THREE.MeshLambertMaterial({ color: 0xffffff }));
    var capMat = new THREE.MeshBasicMaterial({ color: 0x4a5660 }), caps = many(new THREE.OctahedronGeometry(0.17, 0), PIER_POSTS, capMat);
    var m4 = new THREE.Matrix4(), mq = new THREE.Quaternion(), mv = new THREE.Vector3(), ms = new THREE.Vector3(), mc = new THREE.Color();
    var FAR = P.MID + P.WIDE / 2 + 0.34;          // where the posts stand: along the far edge of the planks

    /* A lantern on a crook: a pole on the far side, an arm out over the planks, and the lamp hanging from it. */
    function lantern() {
      var lg = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0x5a6b7c }), wood = flat(0x4a4038), top = P.DECK + 2.5;
      var pole = new THREE.Mesh(BOX, wood); pole.scale.set(0.12, top, 0.12); pole.position.set(0, top / 2, P.WIDE / 2 + 0.62);
      var arm = new THREE.Mesh(BOX, wood); arm.scale.set(0.09, 0.09, P.WIDE / 2 + 0.74); arm.position.set(0, top - 0.08, (P.WIDE / 2 + 0.62) / 2 - 0.06);
      var chain = new THREE.Mesh(BOX, wood); chain.scale.set(0.03, 0.36, 0.03); chain.position.set(0, top - 0.3, 0);
      var cage = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mat); cage.scale.set(1, 1.3, 1); cage.position.set(0, P.DECK + 1.78, 0);
      var halo = H.halo(0xffd98a, 8, 0, true); halo.position.set(0, P.DECK + 1.78, 0);
      lg.add(pole); lg.add(arm); lg.add(chain); lg.add(cage); lg.add(halo);
      H.mergeStatic(lg);
      lg.position.z = P.MID; lg.visible = false; g.add(lg);
      var src = { x: x, y: y + P.DECK + 1.8, z: z, color: 0xffc070, power: 0, reach: 9 };
      H.glowSources.push(src);
      return { group: lg, mat: mat, halo: halo, src: src, lit: false };
    }
    var lamps = pier.lamps = [lantern(), lantern()];
    pier.light = function (i, on) {
      var L = lamps[i];
      L.lit = on;
      L.mat.color.setHex(on ? 0xfff0bc : 0x5a6b7c);
      L.halo.material.opacity = on ? 0.7 : 0; L.halo.visible = on;       // a glow that is out is not drawn at all
      L.src.power = on ? 0.85 : 0;
    };
    /* Sea mist, for the piers whose posts say nothing: it lies along the far side, over the boards. */
    mistMat = mistMat || new THREE.SpriteMaterial({ map: H.glowTex, color: 0xf4f7f8, transparent: true, opacity: 0.42, depthWrite: false });
    var mist = new THREE.Group(), puff;
    for (k = 0; k < 8; k++) {
      puff = new THREE.Sprite(mistMat);
      puff.scale.set(5.4 + rnd() * 1.8, 2.6 + rnd() * 0.8, 1);
      puff.position.set(-P.HALF + k * P.HALF * 2 / 7 + (rnd() - 0.5) * 0.8, P.DECK + 1.0 + rnd() * 0.4, FAR + 0.3 + rnd() * 0.5);
      mist.add(puff);
    }
    mist.visible = false; g.add(mist);
    /* When every lantern of the pier has been lit, the little lamps on its posts come alight, and light lies on the water. */
    var shine = [-0.6, 0, 0.6].map(function (f) {
      var h = H.halo(0xffd98a, 6.5, 0, true), w = pier.at(f * P.HALF, P.MID);
      h.position.set(-f * P.HALF, 0.5, P.MID - 0.4); g.add(h);
      var src = { x: w.x, y: y + 1.4, z: w.z, color: 0xffc070, power: 0, reach: 10 };
      H.glowSources.push(src);
      return { halo: h, src: src };
    });
    pier.glow = function (on) {
      pier.glowing = on;
      capMat.color.setHex(on ? 0xfff0bc : 0x4a5660);
      shine.forEach(function (s) { s.halo.material.opacity = on ? 0.38 : 0; s.halo.visible = on; s.src.power = on ? 0.6 : 0; });
    };

    /* Set the pier out for one problem: its planks and posts, and a dark lantern over each mark that has one. */
    pier.set = function (v) {
      var marks = H.lineMarks(v), gap = 2 * P.HALF / (marks.length - 1), wide = Math.min(gap * 0.86, 0.62), step = v.step || 1, np = 0;
      pier.v = v; pier.wide = wide;
      planks.count = marks.length;
      marks.forEach(function (mk, i) {
        /* Every tenth plank is long and pale, every fifth a little less so: but not where the nearest of two lanterns is
           asked for, because there the fifth plank would be the mark halfway between them, which is dragon sight's to show. */
        var c = Math.round(mk.n / step), ten = c % 10 === 0, five = c % 5 === 0 && !v.near, u = (2 * mk.x - 1) * P.HALF;
        mv.set(-u, P.DECK - 0.04, P.MID); ms.set(wide, 0.08, P.WIDE + (ten ? 0.36 : (five ? 0.16 : 0)));
        m4.compose(mv, mq, ms); planks.setMatrixAt(i, m4);
        planks.setColorAt(i, mc.setHex(ten ? 0xf2e6cc : (five ? 0xd9c49a : (i % 2 ? 0xb08e64 : 0x9c7c56))));
        if (!mk.post || np >= PIER_POSTS) return;
        mv.set(-u, (P.DECK + 1.3) / 2, FAR); ms.set(0.36, P.DECK + 1.3, 0.36);
        m4.compose(mv, mq, ms); posts.setMatrixAt(np, m4); posts.setColorAt(np, mc.setHex(np % 2 ? 0x6a5a48 : 0x75644f));
        mv.set(-u, P.DECK + 0.98, FAR - 0.2); ms.set(0.62, 0.4, 0.07);
        m4.compose(mv, mq, ms); boards.setMatrixAt(np, m4); boards.setColorAt(np, mc.setHex(0xe8dcc0));
        mv.set(-u, P.DECK + 1.48, FAR); ms.set(1, 1.3, 1);
        m4.compose(mv, mq, ms); caps.setMatrixAt(np, m4);
        np++;
      });
      posts.count = boards.count = caps.count = np;
      [planks, posts, boards, caps].forEach(function (im) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; });
      lamps.forEach(function (L, i) {
        var on = i < v.lamps.length, w;
        L.group.visible = on;
        pier.light(i, false);
        if (!on) return;
        L.group.position.x = -pier.u(v.lamps[i]);
        w = pier.on(v.lamps[i]);
        L.src.x = w.x; L.src.z = w.z;
      });
      mist.visible = !!v.blank;
    };
    /* Set the pier out as the saved game has it: the problem that comes next, or the last one with its lanterns alight. */
    pier.setLevel = function (level) { pier.level = level; pier.setDone(pier.beats); };
    pier.setDone = function (beats) {
      var total = den.beats.length, done = beats >= total, v = den.beats[Math.min(beats, total - 1)].variants[pier.level], want = H.lineWanted(v);
      pier.beats = beats;
      pier.set(v);
      if (done) want.forEach(function (w, i) { if (w) pier.light(i, true); });
      pier.glow(done);
    };

    var sp = pier.at(3.63, -9.0);
    den.stones = [makeStone(den, 0, sp.x, sp.z, { x: x, z: z })];
    den.pier = pier; den.at = { x: x, z: z };
    H.piers.push(pier);
    pier.setDone(0);
    return pier;
  }

  /* ---------- fields: a walled patch of tilled earth on the Downs, so many square beds across and so many up. A post
     stands at the corner a plot is set out from, and the hatchling's breath sows what is set out. The wall is always
     the same length, so the beds are broad where a field has few of them and narrow where it has many.
     The rules are in plot.js. ---------- */
  var FIELD = H.FIELD = W.FIELD, SPROUT = 0.4;            // SPROUT: how far apart the green shoots of a sown plot stand
  /* What comes up in each field when it is sown, and the colour it flowers in when the field is finished: one crop for
     each of the five fields, in order round the ring, and one for the Great Field. */
  var CROPS = [[0x74c45e, 0xfff6e0], [0xdcc95e, 0xfff2a8], [0x9f86dc, 0xe0d2ff], [0xdd7688, 0xffd2da], [0x6fb4ee, 0xe2f2ff], [0xf0bd36, 0xffee9a]];
  function makeField(den, x, z, toward) {
    var F = FIELD, y = W.groundAt(x, z) + 0.04, g = new THREE.Group(), HALF = F.SIDE / 2, FARV = F.NEAR + F.SIDE, MIDV = F.NEAR + HALF, k, a;
    var fx = toward.x - x, fz = toward.z - z, n = Math.hypot(fx, fz);
    fx /= n; fz /= n;
    var rx = -fz, rz = fx;                       // to the right, for someone who faces the middle of the isle
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(fx, fz);           // the group's own +z points at the middle of the isle, and its -x to the right
    H.scene.add(g);
    var crop = CROPS[den.kind === 'elder' ? 5 : den.slot % 5];
    var field = {
      den: den, x: x, y: y, z: z, group: g, level: 1, beats: 0, v: null, bed: F.SIDE / 12, flowering: false,
      /* A place beside the field as a point in the world: u metres to the right, v metres towards the middle of the isle. */
      at: function (u, v, up, out) { return (out || new THREE.Vector3()).set(x + rx * u + fx * v, y + (up || 0), z + rz * u + fz * v); },
      /* A place in the field, so many beds across and up from its near left corner: as a point in the world, and in the
         field's own frame, for what is drawn on the field itself. */
      on: function (bx, by, up, out) { return field.at(-HALF + bx * field.bed, F.NEAR + by * field.bed, up, out); },
      loc: function (bx, by, up) { return new THREE.Vector3(HALF - bx * field.bed, up || 0, F.NEAR + by * field.bed); },
      /* Where the hatchling sits, and where the sign hangs. */
      perch: function (up) { return field.at(-HALF - 0.55, FARV + 0.55, 1.12 + (up || 0)); },
      sign: function () { return field.at(0, FARV + 0.75, 1.34); }
    };
    var fixed = [], rnd = H.rng(7700 + H.DENS.indexOf(den)), WALLS = [0xd9d5c8, 0xc8c4b6, 0xe6e2d6, 0xb9b5a7], SOIL = 0x6b4c38, TIMBER = 0x7a5c40;
    function solid(list, geo, hex, u, v, up, sx, sy, sz, turn, tilt) {
      var q = new THREE.Quaternion();
      if (turn || tilt) q.setFromEuler(new THREE.Euler(tilt || 0, turn || 0, 0, 'YXZ'));
      list.push([geo, hex, new THREE.Matrix4().compose(new THREE.Vector3(-u, up || 0, v), q, new THREE.Vector3(sx || 1, sy || 1, sz || 1))]);
    }
    /* The tilled earth, and a wall of chalk and flint round it: a block to every stride, a taller stone at each
       corner, and a gate of three bars in the middle of the near side. */
    solid(fixed, BOX, SOIL, 0, MIDV, 0.03, F.SIDE, 0.06, F.SIDE);
    function block(list, u, v, along) {
      var h = 0.5 + rnd() * 0.14, l = 0.76 + rnd() * 0.06;
      solid(list, BOX, WALLS[(rnd() * 4) | 0], u, v, h / 2, along ? l : F.WALL, h, along ? F.WALL : l, (rnd() - 0.5) * 0.08);
    }
    for (a = -HALF + 0.4; a < HALF; a += 0.8) {
      if (Math.abs(a) > 0.9) block(fixed, a, F.NEAR - F.WALL / 2, true);
      block(fixed, a, FARV + F.WALL / 2, true);
      block(fixed, -HALF - F.WALL / 2, F.NEAR + HALF + a, false);
      block(fixed, HALF + F.WALL / 2, F.NEAR + HALF + a, false);
    }
    [[-1, 0], [1, 0], [-1, 1], [1, 1]].forEach(function (c) {
      var far = c[1] === 1, tall = far ? (c[0] < 0 ? 1.1 : 0.82) : 0.6;    // the far left one is the hatchling's seat, and the near ones are low, so that the post can be seen over them
      solid(fixed, PILLAR_GEO, 0xcfcbbd, c[0] * (HALF + (far ? 0.55 : 0.2)), far ? FARV + 0.55 : F.NEAR - 0.2, tall / 2, far ? 1.25 : 1.05, tall, far ? 1.25 : 1.05);
      if (far) { var cw = field.at(c[0] * (HALF + 0.55), FARV + 0.55); H.addCollider(cw.x, cw.z, 0.5, y + tall + 0.1); }
    });
    [-0.86, 0.86].forEach(function (u) { solid(fixed, BOX, TIMBER, u, F.NEAR - F.WALL / 2, 0.45, 0.16, 0.9, 0.16); });
    [0.24, 0.45, 0.66].forEach(function (up) { solid(fixed, BOX, 0x9a7650, 0, F.NEAR - F.WALL / 2, up, 1.62, 0.07, 0.05); });
    /* A board on two posts behind the far wall, for what the problem asks. */
    [-0.62, 0.62].forEach(function (u) { solid(fixed, BOX, TIMBER, u, FARV + 0.75, 0.75, 0.11, 1.5, 0.11); });
    solid(fixed, BOX, 0xe2cfa2, 0, FARV + 0.72, 1.32, 1.7, 0.5, 0.07);
    g.add(bake(fixed));
    /* Nobody walks through the wall, but a child who wants to stand in a field can hop over it. */
    for (a = -HALF; a <= HALF + 0.01; a += 0.8) {
      [[a, F.NEAR - F.WALL / 2], [a, FARV + F.WALL / 2], [-HALF - F.WALL / 2, F.NEAR + HALF + a], [HALF + F.WALL / 2, F.NEAR + HALF + a]].forEach(function (c) {
        var w = field.at(c[0], c[1]); H.addCollider(w.x, w.z, 0.42, y + 0.78);
      });
    }

    /* What is drawn on the field for one problem: lines, the plot that is marked, a pond, a side that is laid out. */
    var given = new THREE.Group(), green = new THREE.Group();
    g.add(given); g.add(green);
    function empty(grp) {
      while (grp.children.length) {
        var c = grp.children[0];
        grp.remove(c);
        if (c.geometry && c.geometry !== BOX) c.geometry.dispose();
        if (c.material) c.material.dispose();
      }
    }
    /* A flat slab over some beds, a thin bar from one place in the field to another, and a slab with three corners. */
    field.slab = function (parent, bx, by, bw, bh, lift, mat) {
      var m = new THREE.Mesh(BOX, mat);
      m.scale.set(Math.max(bw * field.bed, 0.001), 0.02, Math.max(bh * field.bed, 0.001));
      m.position.set(HALF - (bx + bw / 2) * field.bed, lift, F.NEAR + (by + bh / 2) * field.bed);
      parent.add(m);
      return m;
    };
    field.bar = function (parent, p, q, thick, lift, mat) {
      var A = field.loc(p[0], p[1], lift), B = field.loc(q[0], q[1], lift), dx = B.x - A.x, dz = B.z - A.z, m = new THREE.Mesh(BOX, mat);
      m.scale.set(Math.hypot(dx, dz) + thick, thick * 0.6, thick);
      m.position.set((A.x + B.x) / 2, lift, (A.z + B.z) / 2);
      m.rotation.y = Math.atan2(-dz, dx);
      parent.add(m);
      return m;
    };
    field.wedge = function (parent, bx, by, bw, bh, lift, mat) {       // the half of a rectangle that keeps its near left corner
      var A = field.loc(bx, by, lift), B = field.loc(bx + bw, by, lift), C = field.loc(bx, by + bh, lift), geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([A.x, A.y, A.z, C.x, C.y, C.z, B.x, B.y, B.z]), 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
      var m = new THREE.Mesh(geo, mat);
      parent.add(m);
      return m;
    };
    /* Bed lines: one set for whole beds and a fainter one for half beds. They are drawn where the field's own problem
       has them, and everywhere once dragon sight is asked for. */
    function lineSet(opacity) {
      var l = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf6ecd2, transparent: true, opacity: opacity, depthWrite: false }));
      l.frustumCulled = false; l.visible = false; l.renderOrder = 2; g.add(l);
      return l;
    }
    var whole = lineSet(0.62), halves = lineSet(0.26);
    function rule(set, step, skip) {
      var v = field.v, pts = [], nx = v.field[0], ny = v.field[1], i, A, B;
      for (i = 0; i <= nx + 1e-9; i += step) { if (skip && Math.abs(i - Math.round(i)) < 1e-9) continue; A = field.loc(i, 0, 0.075); B = field.loc(i, ny, 0.075); pts.push(A.x, A.y, A.z, B.x, B.y, B.z); }
      for (i = 0; i <= ny + 1e-9; i += step) { if (skip && Math.abs(i - Math.round(i)) < 1e-9) continue; A = field.loc(0, i, 0.075); B = field.loc(nx, i, 0.075); pts.push(A.x, A.y, A.z, B.x, B.y, B.z); }
      set.geometry.dispose();
      set.geometry = new THREE.BufferGeometry();
      set.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
    }
    field.lines = function (on, half) { whole.visible = !!on; halves.visible = !!on && !!half; };
    /* A field that is not as tall as it is wide has a wall across it, and rough grass beyond. */
    var crossParts = [], cross, fallow = new THREE.Mesh(BOX, flat(0x7c9a5c));
    for (a = -HALF + 0.4; a < HALF; a += 0.8) block(crossParts, a, 0, true);
    cross = bake(crossParts); cross.visible = false; g.add(cross);
    fallow.visible = false; g.add(fallow);
    /* The post a plot is set out from: a tall stake with a golden top, so that it stands clear of the wall beside it. */
    var post = new THREE.Group(), cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 0), new THREE.MeshBasicMaterial({ color: 0xffd24a }));
    var stake = new THREE.Mesh(BOX, flat(0x7a5a3c)); stake.scale.set(0.12, 1.0, 0.12); stake.position.y = 0.5;
    cap.position.y = 1.16; post.add(stake); post.add(cap); g.add(post);
    field.post = function (bx, by) { post.visible = bx != null; if (bx != null) post.position.copy(field.loc(bx, by, 0.06)); };
    /* Green shoots, as many as the biggest plot can hold, and the flowers that open on them when the field is finished. */
    var CAP = Math.pow(Math.round(F.SIDE / SPROUT), 2), m4 = new THREE.Matrix4(), mq = new THREE.Quaternion(), mv = new THREE.Vector3(), ms = new THREE.Vector3(), mc = new THREE.Color(), me = new THREE.Euler();
    function many(geo) {
      var gg = geo.clone(), im = new THREE.InstancedMesh(gg, new THREE.MeshLambertMaterial({ color: 0xffffff }), CAP), i;
      gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, MIDV), F.SIDE);
      im.instanceColor = new THREE.BufferAttribute(new Float32Array(CAP * 3), 3);      // room for every colour from the start: it is not made bigger later
      for (i = 0; i < CAP * 3; i++) im.instanceColor.array[i] = 1;
      im.count = 0; g.add(im);
      return im;
    }
    var shoots = many(GEO.tuft), heads = many(GEO.petal);
    /* Draw what is sown: each rectangle { x, y, w, h, take } in beds, the last of them grown to k of its full height
       (1 if k is not given). One with take is the pond, bare again. tri: only the half by the post is sown. */
    field.sow = function (list, k) {
      var v = field.v, bed = field.bed, tri = !!(v && v.tri), cells = Math.round(F.SIDE / SPROUT), ns = 0, nh = 0, last = list.length - 1, i, j, r, cx, cy, ux, uy, hit, t, size, seed;
      empty(green);
      list.forEach(function (q) {
        if (q.take) field.slab(green, q.x, q.y, q.w, q.h, 0.092, new THREE.MeshBasicMaterial({ color: 0x5cc4e0 }));
        else if (tri) field.wedge(green, q.x, q.y, q.w, q.h, 0.08, flat(0x3f7a3a, { side: THREE.DoubleSide }));
        else field.slab(green, q.x, q.y, q.w, q.h, 0.072, flat(0x3f7a3a));
      });
      for (j = 0; j < cells; j++) for (i = 0; i < cells; i++) {
        cx = (i + 0.5) * SPROUT / bed; cy = (j + 0.5) * SPROUT / bed; hit = -1;
        for (r = 0; r < list.length; r++) {
          t = list[r]; ux = cx - t.x; uy = cy - t.y;
          if (ux < 0 || uy < 0 || ux > t.w || uy > t.h) continue;
          if (t.take) { hit = -1; break; }                                   // nothing grows in the pond
          if (tri && ux / t.w + uy / t.h > 1) continue;
          if (hit < 0) hit = r;
        }
        if (hit < 0) continue;
        seed = Math.sin((i * 12.9898 + j * 78.233) * 43758.5453); seed -= Math.floor(seed);
        size = (0.8 + seed * 0.5) * (hit === last && k != null ? Math.max(0.001, k) : 1);
        mv.set(HALF - (i + 0.5 + (seed - 0.5) * 0.3) * SPROUT, 0.07, F.NEAR + (j + 0.5 + (0.5 - seed) * 0.3) * SPROUT);
        mq.setFromEuler(me.set(0, seed * 6.28, 0)); ms.set(size, size * 1.25, size);
        m4.compose(mv, mq, ms); shoots.setMatrixAt(ns, m4); shoots.setColorAt(ns, mc.setHex(shade(crop[0], (seed - 0.5) * 0.12))); ns++;
        if (field.flowering && (i + j) % 2 === 0) {
          mv.y = 0.07 + 0.3 * size; ms.set(0.62, 0.62, 0.62);
          m4.compose(mv, mq, ms); heads.setMatrixAt(nh, m4); heads.setColorAt(nh, mc.setHex(shade(crop[1], (seed - 0.5) * 0.08))); nh++;
        }
      }
      shoots.count = ns; heads.count = nh;
      shoots.visible = ns > 0; heads.visible = nh > 0;
      [shoots, heads].forEach(function (im) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; });
    };

    /* Set the field out for one problem: its wall, its lines, the plot that is marked in it, a pond, a side that is
       laid out, and the post at the corner the problem begins from. Nothing is sown. */
    field.set = function (v) {
      var bed = field.bed = F.SIDE / v.field[0], low = v.field[1] < v.field[0], top = F.NEAR + v.field[1] * bed, first = new H.PlotModel(v).at;
      var half = v.tiles.indexOf(0.5) >= 0, STRING = 0xfff4d6, r, sides;
      field.v = v;
      empty(given);
      cross.visible = fallow.visible = low;
      if (low) {
        cross.position.z = top + F.WALL / 2;
        fallow.scale.set(F.SIDE, 0.04, FARV - top - F.WALL); fallow.position.set(0, 0.07, (top + F.WALL + FARV) / 2);
      }
      rule(whole, 1, false); rule(halves, 0.5, true);
      field.lines(!!v.grid, half);
      if (v.plot && !v.hide) {
        r = v.plot[0];
        if (v.tri) field.wedge(given, r[0], r[1], r[2], r[3], 0.064, flat(0x8f6d4e, { side: THREE.DoubleSide }));
        else v.plot.forEach(function (q) { field.slab(given, q[0], q[1], q[2], q[3], 0.056, flat(0x8f6d4e)); });
        sides = H.plotSides(v);
        sides.forEach(function (s) {
          field.bar(given, s.a, s.b, 0.075, 0.1, new THREE.MeshBasicMaterial({ color: STRING }));
          var peg = new THREE.Mesh(BOX, flat(0xd9b06a)); peg.scale.set(0.13, 0.24, 0.13); peg.position.copy(field.loc(s.a[0], s.a[1], 0.12)); given.add(peg);
        });
      }
      if (v.take) {
        r = v.take;
        field.slab(given, r[0], r[1], r[2], r[3], 0.066, new THREE.MeshBasicMaterial({ color: 0x4fb4d4 }));
        [[[r[0], r[1]], [r[0] + r[2], r[1]]], [[r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]]], [[r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]], [[r[0], r[1] + r[3]], [r[0], r[1]]]].forEach(function (e) {
          field.bar(given, e[0], e[1], 0.06, 0.104, new THREE.MeshBasicMaterial({ color: 0xd4f2ff }));
        });
      }
      if (v.set) {                               // a side that is laid out: a thick rope from the post, with a knot at its far end
        var end = v.set.w != null ? [first[0] + v.set.w, first[1]] : [first[0], first[1] + v.set.h];
        field.bar(given, first, end, 0.13, 0.11, new THREE.MeshBasicMaterial({ color: 0xe8a03c }));
        var knot = new THREE.Mesh(BOX, flat(0xb0722a)); knot.scale.set(0.2, 0.26, 0.2); knot.position.copy(field.loc(end[0], end[1], 0.13)); given.add(knot);
      }
      field.post(first[0], first[1]);
      field.sow([]);
    };

    /* When the field is finished its crop flowers, poppies and daisies open along the wall, and a scarecrow stands
       up on the far corner stone. They are baked into one shape. */
    var parts = [], sx = HALF + 0.55, sv = FARV + 0.55;
    function piece(geo, hex, u, v, up, px, py, pz, turn, tilt) { solid(parts, geo, hex, u, v, up, px, py, pz, turn, tilt); }
    piece(BOX, 0x6a5038, sx, sv, 1.75, 0.09, 1.9, 0.09);                                   // the pole, from the corner stone
    piece(BOX, 0x6a5038, sx, sv, 2.12, 1.35, 0.08, 0.08, 0.5);                             // its arms
    piece(BOX, [0xc8452e, 0x3f86c8, 0x8a5fb0, 0x4f8a4a, 0xd98a3a, 0x2f8f96][H.DENS.indexOf(den) % 6], sx, sv, 1.86, 0.5, 0.62, 0.2, 0.5);      // a coat
    piece(BOX, 0xe0b04a, sx + 0.1, sv + 0.09, 1.74, 0.16, 0.16, 0.03, 0.5);                // with a patch on it
    piece(GEO.round, 0xe6d3a0, sx, sv, 2.36, 0.19, 0.21, 0.19);                            // a head of sacking
    piece(GEO.pine, 0x8a6a3c, sx, sv, 2.5, 0.34, 0.3, 0.34);                               // and a hat
    piece(GEO.pave, 0x8a6a3c, sx, sv, 2.5, 0.42, 0.5, 0.42);
    [[-0.68, 0.37], [0.68, -0.37]].forEach(function (o) { piece(GEO.tuft, 0xe6cf6a, sx + o[0] * Math.cos(0.5), sv + o[1], 2.1, 1.1, 0.9, 1.1, 0, 1.6); });      // straw hands
    for (k = 0; k < 60; k++) {
      var side = k % 3, t = rnd() * 2 - 1, out = 0.12 + rnd() * 0.26, u = side === 0 ? -HALF - F.WALL - out : (side === 1 ? HALF + F.WALL + out : t * (HALF - 0.9));
      var vv = side === 2 ? FARV + F.WALL + out : F.NEAR + (t + 1) * HALF, bw = field.at(u, vv), bup = W.groundAt(bw.x, bw.z) - y, hex = [0xe23a2e, 0xfff6e0, 0xe23a2e, 0x6f9cf0][(rnd() * 4) | 0], s1 = 0.7 + rnd() * 0.5, rot = rnd() * 6.28;
      piece(GEO.tuft, 0x5f9a4c, u, vv, bup - 0.02, 1.2, 1.4 * s1, 1.2, rot);
      piece(GEO.petal, hex, u, vv, bup + 0.3 * s1, 0.7, 0.7, 0.7, rot);
    }
    var bloom = bake(parts);
    g.add(bloom);
    field.bloom = function (on) { field.flowering = on; bloom.visible = on; };

    /* Set the field out as the saved game has it: the problem that comes next, or the last one with its plot in flower. */
    field.setLevel = function (level) { field.level = level; field.setDone(field.beats); };
    field.setDone = function (beats) {
      var total = den.beats.length, done = beats >= total, v = den.beats[Math.min(beats, total - 1)].variants[field.level], m;
      field.beats = beats;
      field.bloom(done);
      field.set(v);
      if (!done) return;
      m = new H.PlotModel(v);
      (H.plotSolve(v) || []).forEach(function (s) { m.w = s.w; m.h = s.h; m.sow(); });
      field.post(null);
      field.sow(m.sown);
    };

    var sp = field.at(3.63, -9.0);
    den.stones = [makeStone(den, 0, sp.x, sp.z, { x: x, z: z })];
    den.field = field; den.at = { x: x, z: z };
    H.fields.push(field);
    field.setDone(0);
    return field;
  }

  /* ---------- rows of cairns: on Cairn Moor a den is a floor of flagstones with a row of up to six cairns on it. A cairn
     is a stack of flat stones with a name plate at its foot, so the row is a bar graph made of stone. A pile of spare
     stones lies on a sled at the left end, a slate board stands behind the row for the tally and for what one stone
     stands for, and the hatchling sits on a stone at the right end. Its breath lifts one stone at a time.
     The rules are in cairn.js. ---------- */
  var CAIRNROW = H.CAIRNROW = W.CAIRNROW;
  /* The stones of a cairn are pale and dark by turns, and broad and narrow by turns, so that they can be counted from a way off.
     Those of a cairn that is finished are mossy. */
  var CAIRN_GREY = [[0xb6b8be, 0xabadb5, 0xc0c2c7], [0x7b7e89, 0x858893, 0x727581]], CAIRN_MOSS = [[0x9cb082, 0x91a678, 0xa6b88c], [0x6b7e57, 0x75885e, 0x627450]];
  function makeCairns(den, x, z, toward) {
    var C = CAIRNROW, y = W.groundAt(x, z) + 0.04, g = new THREE.Group(), FLOOR = 0.1, FOOT = 0.2, ROWN = H.CAIRN.ROW, MAXN = H.CAIRN.MAX, PILE_N = 36, a, k;
    var fx = toward.x - x, fz = toward.z - z, n = Math.hypot(fx, fz);
    fx /= n; fz /= n;
    var rx = -fz, rz = fx;                       // to the right, for someone who faces the way the row is seen from
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(fx, fz);           // the group's own +z points away from whoever looks at the row, and its -x to the right
    H.scene.add(g);
    var row = {
      den: den, x: x, y: y, z: z, group: g, level: 1, beats: 0, v: null, n: 0, fixed: [], pile: false, crowned: false,
      /* A place beside the row as a point in the world: u metres to the right, v metres away from whoever looks at it. */
      at: function (u, v, up, out) { return (out || new THREE.Vector3()).set(x + rx * u + fx * v, y + (up || 0), z + rz * u + fz * v); },
      /* How far to the right the cairn in a place stands: the row is centred, however many cairns it has. */
      u: function (place) { return (place - (row.n - 1) / 2) * C.GAP; },
      /* The top of so many stones on the cairn in a place, its name plate, the spare pile, the foot of the tally
         board, and the stone the hatchling sits on: as points in the world. du: how far the cairn has been carried to one side. */
      top: function (place, stones, up, out, du) { return row.at(row.u(place) + (du || 0), C.MID, FOOT + stones * C.STONE + (up || 0), out); },
      foot: function (place, out, du, dv) { return row.at(row.u(place) + (du || 0), C.MID - 0.95 + (dv || 0), 0.3, out); },
      pileAt: function (up, out) { return row.at(C.PILE, C.MID - 1.0, up || 0.3, out); },
      pileTop: function (count, up, out) { return row.at(C.PILE, C.MID, FLOOR + Math.ceil(Math.max(count, 1) / 4) * C.STONE + (up || 0), out); },
      boardAt: function (out) { return row.at(0, C.MID + C.BOARD, C.BOARD_LO + 0.05, out); },
      perchU: function () { return row.u(row.n - 1) + 1.45; },
      perch: function (up) { return row.at(row.perchU(), C.MID + 0.1, 1.3 + (up || 0)); },
      /* How far to the left and to the right what is set out reaches. */
      span: function () { return [row.pile ? C.PILE - 0.95 : -Math.max(row.u(row.n - 1) + C.R + 0.3, C.BOARD_HALF + 0.25), Math.max(row.perchU() + 0.8, C.BOARD_HALF + 0.25)]; },
      /* The same places in the row's own frame, for what is drawn on the row itself. */
      topLoc: function (place, stones) { return new THREE.Vector3(-row.u(place), FOOT + (stones + 0.5) * C.STONE, C.MID); },
      pileLoc: function (count) { var j = count % 4; return new THREE.Vector3(-(C.PILE + (j % 2 ? 0.4 : -0.4)), FLOOR + (Math.floor(count / 4) + 0.5) * C.STONE, C.MID + (j < 2 ? -0.4 : 0.4)); }
    };
    var fixed = [], rnd = H.rng(8800 + H.DENS.indexOf(den)), FLAG = [0x8e9098, 0x82848e, 0x9a9ca2, 0x777a84], SLATE = 0x3d4350, TIMBER = 0x6a5240;
    function solid(list, geo, hex, u, v, up, sx, sy, sz, turn, tilt) {
      var q = new THREE.Quaternion();
      if (turn || tilt) q.setFromEuler(new THREE.Euler(tilt || 0, turn || 0, 0, 'YXZ'));
      list.push([geo, hex, new THREE.Matrix4().compose(new THREE.Vector3(-u, up || 0, v), q, new THREE.Vector3(sx || 1, sy || 1, sz || 1))]);
    }
    /* The floor: a long bed of grey stone, laid with flagstones. */
    solid(fixed, BOX, 0x6c6f7a, (C.LEFT + C.RIGHT) / 2, C.MID, FLOOR / 2 - 0.02, C.RIGHT - C.LEFT, FLOOR, 2.3);
    for (a = C.LEFT + 0.32; a < C.RIGHT - 0.2; a += 0.6) {
      [-0.84, -0.28, 0.28, 0.84].forEach(function (dv, j) {
        solid(fixed, GEO.pave, FLAG[(rnd() * 4) | 0], a + (j % 2 ? 0.3 : 0) + (rnd() - 0.5) * 0.06, C.MID + dv + (rnd() - 0.5) * 0.05, FLOOR - 0.01, 0.31 + rnd() * 0.04, 0.6, 0.29 + rnd() * 0.03, rnd() * 6.28);
      });
    }
    /* The tally board: a slate between two posts, behind the row and above it. */
    [-1, 1].forEach(function (sd) { solid(fixed, BOX, TIMBER, sd * C.BOARD_HALF, C.MID + C.BOARD, (C.BOARD_HI + 0.2) / 2, 0.16, C.BOARD_HI + 0.2, 0.16); });
    solid(fixed, BOX, SLATE, 0, C.MID + C.BOARD, (C.BOARD_LO + C.BOARD_HI) / 2, 2 * C.BOARD_HALF - 0.1, C.BOARD_HI - C.BOARD_LO, 0.07);
    solid(fixed, BOX, TIMBER, 0, C.MID + C.BOARD, C.BOARD_HI + 0.05, 2 * C.BOARD_HALF + 0.3, 0.1, 0.2);
    solid(fixed, BOX, TIMBER, 0, C.MID + C.BOARD, C.BOARD_LO - 0.05, 2 * C.BOARD_HALF + 0.16, 0.08, 0.14);
    g.add(bake(fixed));
    /* Nobody walks through the row, or under the board. */
    for (a = C.LEFT + 0.6; a <= C.RIGHT - 0.5; a += 0.9) { var cw = row.at(a, C.MID); H.addCollider(cw.x, cw.z, 1.1, y + 2.9); }
    [-1, 1].forEach(function (sd) { var cp = row.at(sd * C.BOARD_HALF, C.MID + C.BOARD); H.addCollider(cp.x, cp.z, 0.3, y + 3.2); });

    /* The sled the spare pile lies on, where a row has one. */
    var sledParts = [], sled;
    [-0.62, 0.62].forEach(function (dv) { solid(sledParts, BOX, TIMBER, C.PILE, C.MID + dv, FLOOR + 0.04, 1.75, 0.1, 0.13); });
    [-0.72, 0, 0.72].forEach(function (du) { solid(sledParts, BOX, 0x7a6048, C.PILE + du, C.MID, FLOOR + 0.02, 0.12, 0.06, 1.5); });
    sled = bake(sledParts); g.add(sled);
    /* The stone the hatchling sits on: it stands just past the last cairn, wherever that is. */
    var seat = new THREE.Mesh(GEO.rock, flat(0x868994)); seat.scale.set(0.36, 0.7, 0.32); g.add(seat);

    /* Everything that is stacked afresh for each problem: the stones, a plinth and a plaque for each cairn, a capstone
       for a cairn that is finished, and a ring of light round the place the next stone will be lifted from. */
    var m4 = new THREE.Matrix4(), mq = new THREE.Quaternion(), mv = new THREE.Vector3(), ms = new THREE.Vector3(), mc = new THREE.Color(), me = new THREE.Euler(0, 0, 0, 'YXZ');
    function many(geo, mat, cap) {
      var gg = geo.clone(), im = new THREE.InstancedMesh(gg, mat, cap), i;
      gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.2, C.MID), 8.5);
      im.instanceColor = new THREE.BufferAttribute(new Float32Array(cap * 3), 3);      // room for every colour from the start: it is not made bigger later
      for (i = 0; i < cap * 3; i++) im.instanceColor.array[i] = 1;
      im.count = 0; g.add(im);
      return im;
    }
    var stones = many(GEO.pave, flat(0xffffff), ROWN * MAXN + PILE_N), bases = many(GEO.pave, flat(0xffffff), ROWN), plaques = many(BOX, flat(0xffffff), ROWN);
    var caps = many(GEO.round, new THREE.MeshBasicMaterial({ color: 0xffffff }), ROWN);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.045, 6, 22), new THREE.MeshBasicMaterial({ color: 0xffd24a }));
    ring.rotation.x = Math.PI / 2; ring.visible = false; g.add(ring);
    function seed(a, b) { var s = Math.sin((a * 12.9898 + b * 78.233 + H.DENS.indexOf(den) * 3.7) * 43758.5453); return s - Math.floor(s); }
    function put(im, i, px, py, pz, turn, tilt, sx, sy, sz, hex) {
      mv.set(px, py, pz); mq.setFromEuler(me.set(tilt, turn, 0)); ms.set(sx, sy, sz);
      im.setMatrixAt(i, m4.compose(mv, mq, ms)); im.setColorAt(i, mc.setHex(hex));
    }
    /* Stack the stones as they stand. st: { h, who, spare }: the stones on the cairn in each place, which cairn stands
       there, and the stones on the pile. opt.less: how many of the top stones of each place are still in the air, and
       opt.pileLess how many of the pile's, so that they are not drawn before they land. opt.shift: for each place,
       how far its cairn has been carried to the right and away, on its way to change places with another: [du, dv]. */
    row.draw = function (st, opt) {
      var ns = 0, nc = 0, less = opt && opt.less, shift = opt && opt.shift, p, who, cnt, du, dv, ux, isFixed, pal, r, s1, s2, j;
      for (p = 0; p < row.n; p++) {
        who = st.who[p]; cnt = Math.max(0, st.h[p] - (less ? less[p] || 0 : 0));
        du = shift && shift[p] ? shift[p][0] : 0; dv = shift && shift[p] ? shift[p][1] : 0; ux = -(row.u(p) + du);
        isFixed = row.fixed.indexOf(who) >= 0; pal = isFixed ? CAIRN_MOSS : CAIRN_GREY;
        put(bases, p, ux, FLOOR + (FOOT - FLOOR) / 2, C.MID + dv, 0.5, 0, 0.58, (FOOT - FLOOR) / 0.07, 0.58, isFixed ? 0x4f5a44 : 0x50535e);
        put(plaques, p, ux, 0.3, C.MID - 0.95 + dv, 0, 0.5, 0.78, 0.36, 0.06, 0x4a4f5c);
        for (k = 0; k < cnt; k++) {
          s1 = seed(who + 1, k); s2 = seed(k, who + 7); r = C.R * (k % 2 ? 0.87 : 1) * (0.97 + s1 * 0.06);
          put(stones, ns++, ux + (s2 - 0.5) * 0.04, FOOT + (k + 0.5) * C.STONE, C.MID + dv + (s1 - 0.5) * 0.04, s2 * 6.28, 0, r, C.STONE * 0.92 / 0.07, r, pal[k % 2][Math.floor(s1 * 3)]);
        }
        if ((isFixed || row.crowned) && cnt > 0) put(caps, nc++, ux, FOOT + cnt * C.STONE + 0.07, C.MID + dv, 0, 0, 0.17, 0.1, 0.17, row.crowned ? 0xffd24a : 0xe9e9f0);
      }
      cnt = row.pile ? Math.max(0, Math.min(PILE_N, st.spare - (opt && opt.pileLess || 0))) : 0;
      for (k = 0; k < cnt; k++) {                // the spare pile: four stacks side by side, filled a layer at a time
        j = k % 4; s1 = seed(k, 40); r = C.R * (Math.floor(k / 4) % 2 ? 0.87 : 1) * (0.97 + s1 * 0.06);
        put(stones, ns++, -(C.PILE + (j % 2 ? 0.4 : -0.4)), FLOOR + (Math.floor(k / 4) + 0.5) * C.STONE, C.MID + (j < 2 ? -0.4 : 0.4), s1 * 6.28, 0, r, C.STONE * 0.92 / 0.07, r, CAIRN_GREY[Math.floor(k / 4) % 2][Math.floor(s1 * 3)]);
      }
      stones.count = ns; bases.count = plaques.count = row.n; caps.count = nc;
      stones.visible = ns > 0; caps.visible = nc > 0;
      [stones, bases, plaques, caps].forEach(function (im) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; });
    };
    /* Ring the place the next stone will come from: a cairn, the spare pile (-1), or nothing (null). */
    row.pick = function (place) {
      ring.visible = place != null;
      if (place == null) return;
      if (place < 0) { ring.position.set(-C.PILE, FLOOR + 0.04, C.MID); ring.scale.setScalar(1.95); }
      else { ring.position.set(-row.u(place), FOOT + 0.03, C.MID); ring.scale.setScalar(1); }
    };
    /* A stone in the air: a few of them are kept ready, so that several can be on their way at once. */
    var fliers = [];
    row.fly = function (slot, pos) {
      var f = fliers[slot];
      if (!f) { f = fliers[slot] = new THREE.Mesh(GEO.pave, flat(0xb6b8be)); f.scale.set(C.R, C.STONE * 0.92 / 0.07, C.R); g.add(f); }
      f.visible = true; f.position.copy(pos);
    };
    row.land = function (slot) { if (fliers[slot]) fliers[slot].visible = false; };
    row.grounded = function () { fliers.forEach(function (f) { if (f) f.visible = false; }); };

    /* Set the row out for one problem: so many cairns, as they begin, with the spare pile where the problem has one. */
    row.set = function (v) {
      row.v = v; row.n = v.h.length; row.fixed = v.fixed || []; row.pile = (v.moves || []).indexOf('pile') >= 0;
      sled.visible = row.pile;
      seat.position.set(-row.perchU(), 0.62, C.MID + 0.1);
      row.pick(null); row.grounded();
      row.draw({ h: v.h, who: v.h.map(function (q, i) { return i; }), spare: v.spare || 0 });
    };

    /* When the row is finished every cairn has a golden capstone, and heather comes into flower all round the floor.
       The flowers are baked into one shape. */
    var parts = [];
    for (k = 0; k < 70; k++) {
      var side = k % 4, t = rnd(), out = 0.1 + rnd() * 0.3, u = side < 2 ? C.LEFT + t * (C.RIGHT - C.LEFT) : (side === 2 ? C.LEFT - out : C.RIGHT + out);
      var vv = side === 0 ? C.MID - 1.15 - out : (side === 1 ? C.MID + 1.15 + out : C.MID - 1.15 + t * 2.3), bw = row.at(u, vv), bup = W.groundAt(bw.x, bw.z) - y, s1 = 0.8 + rnd() * 0.6, rot = rnd() * 6.28;
      solid(parts, GEO.tuft, [0x9a62a8, 0x8a5298, 0xa874b4][(rnd() * 3) | 0], u, vv, bup - 0.02, 1.5, 1.3 * s1, 1.5, rot);
      solid(parts, GEO.petal, [0xd8b0e2, 0xf0d0f4, 0xc79ad6][(rnd() * 3) | 0], u, vv, bup + 0.28 * s1, 0.7, 0.7, 0.7, rot);
    }
    var bloom = bake(parts);
    g.add(bloom);
    row.crown = function (on) { row.crowned = on; bloom.visible = on; };

    /* Set the row out as the saved game has it: the problem that comes next as it begins, or the last one as it stood
       when it was done (built, level, or in order), with every cairn capped. */
    row.setLevel = function (level) { row.level = level; row.setDone(row.beats); };
    row.setDone = function (beats) {
      var total = den.beats.length, done = beats >= total, v = den.beats[Math.min(beats, total - 1)].variants[row.level], e;
      row.beats = beats;
      row.crown(done);
      row.set(v);
      if (!done) return;
      e = H.cairnEnd(v);
      row.draw({ h: e.h, who: e.who, spare: e.spare });
    };

    var sp = row.at(3.63, -9.0);
    den.stones = [makeStone(den, 0, sp.x, sp.z, { x: x, z: z })];
    den.cairns = row; den.at = { x: x, z: z };
    H.cairnRows.push(row);
    row.setDone(0);
    return row;
  }

  /* ---------- den stones: a carved stone with a glowing rune ---------- */
  function makeStone(den, side, x, z, faceTo) {
    var y = W.groundAt(x, z), g = new THREE.Group(), i;
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(faceTo.x - x, faceTo.z - z);
    var tex = H.stoneTex.clone(); tex.needsUpdate = true; tex.repeat.set(2, 3);
    var dark = den.isle === 1;                 // Cinder Isle's stones are cut from basalt
    var step = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.18, 8), flat(dark ? 0x4f4852 : 0x7f787e)); step.position.y = 0.06;
    var base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.3, 8), flat(dark ? 0x5b545e : 0x8e878c)); base.position.y = 0.26;
    var body = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.62, 2.3, 5), flat(dark ? 0x736c78 : 0xa39c9c, { map: tex })); body.position.y = 1.5; body.rotation.y = Math.PI / 5;
    var crown = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.5, 5), flat(dark ? 0x5b545e : 0x8e878c)); crown.position.y = 2.88; crown.rotation.y = Math.PI / 5;
    step.castShadow = base.castShadow = body.castShadow = crown.castShadow = true;
    var glow = new THREE.MeshBasicMaterial({ color: 0x72f0e0 });
    var rune = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 5, 14, Math.PI * 1.5), glow); rune.position.set(0, 1.95, 0.44);
    var dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), glow); dot.position.set(0, 1.95, 0.46);
    g.add(step); g.add(base); g.add(body); g.add(crown); g.add(rune); g.add(dot);
    for (i = 0; i < den.claws; i++) {        // claw marks: how hard this den is
      var claw = new THREE.Mesh(BOX, glow);
      claw.scale.set(0.07, 0.36, 0.04); claw.position.set((i - (den.claws - 1) / 2) * 0.17, 1.22, 0.5); claw.rotation.z = 0.35;
      g.add(claw);
    }
    var halo = H.halo(0x72f0e0, 9, 0.5, true); halo.position.set(0, 1.9, 0.5); g.add(halo);
    /* A tall beam of light, seen from across the island even through the haze. */
    var beamMat = new THREE.MeshBasicMaterial({ color: 0x72f0e0, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.55, 90, 10, 1, true), beamMat); beam.position.y = 46;
    beam.userData.live = true;                   // it swells and shrinks, and comes and goes
    g.add(beam);
    H.mergeStatic(g);
    H.scene.add(g);
    H.addCollider(x, z, 0.85, y + 2.9);
    H.addBlob(x, z, 1.7);
    var src = { x: x, y: y + 2.0, z: z, color: 0x66f0e0, power: 0.9, reach: 9 };
    H.glowSources.push(src);
    return { den: den, side: side, x: x, y: y, z: z, group: g, glow: glow, beam: beam, beamMat: beamMat, halo: halo, src: src };
  }

  function buildDens() {
    H.bridges = []; H.rings = []; H.courts = []; H.balances = []; H.piers = []; H.fields = []; H.cairnRows = []; H.stones = [];
    H.DENS.forEach(function (den) {
      var i = den.isle, A, B, b;
      if (den.power === 'stack') {               // a row of cairns: one where each bridge would be, and the Great Cairns on the terrace below the hilltop, in a row along the path
        if (den.kind === 'den') { A = W.toWorld(i, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R); B = { x: W.ISLES[i].cx, z: W.ISLES[i].cz }; }
        else { A = W.toWorld(i, W.GREAT.x - CAIRNROW.SIDE, W.GREAT.z); B = W.toWorld(i, W.GREAT.x - CAIRNROW.SIDE - 30, W.GREAT.z); }
        makeCairns(den, A.x, A.z, B);
        den.stones.forEach(function (s) { H.stones.push(s); });
        return;
      }
      if (den.power === 'sow') {                 // a walled field: one where each bridge would be, and the Great Field below the hilltop
        A = den.kind === 'den' ? W.toWorld(i, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R) : W.toWorld(i, W.GREAT.x, W.GREAT.z);
        makeField(den, A.x, A.z, { x: W.ISLES[i].cx, z: W.ISLES[i].cz });
        den.stones.forEach(function (s) { H.stones.push(s); });
        return;
      }
      if (den.power === 'leap') {                // a pier: one where each bridge would be, and the Great Pier below the hilltop
        A = den.kind === 'den' ? W.toWorld(i, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R) : W.toWorld(i, W.GREAT.x, W.GREAT.z);
        makePier(den, A.x, A.z, { x: W.ISLES[i].cx, z: W.ISLES[i].cz });
        den.stones.forEach(function (s) { H.stones.push(s); });
        return;
      }
      if (den.power === 'balance') {             // a balance: one where each bridge would be, and the Great Balance below the hilltop
        A = den.kind === 'den' ? W.toWorld(i, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R) : W.toWorld(i, W.GREAT.x, W.GREAT.z);
        makeBalance(den, A.x, A.z, { x: W.ISLES[i].cx, z: W.ISLES[i].cz });
        den.stones.forEach(function (s) { H.stones.push(s); });
        return;
      }
      if (den.power === 'scale') {               // a tile court: one where each bridge would be, and the Great Court below the hilltop
        A = den.kind === 'den' ? W.toWorld(i, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R) : W.toWorld(i, W.GREAT.x, W.GREAT.z);
        makeCourt(den, A.x, A.z, { x: W.ISLES[i].cx, z: W.ISLES[i].cz });
        den.stones.forEach(function (s) { H.stones.push(s); });
        return;
      }
      if (den.power === 'beam') {                // a lantern ring: one where each bridge would be, and the Great Ring below the hilltop
        A = den.kind === 'den' ? W.toWorld(i, W.CH[den.slot].cx * W.DECK_R, W.CH[den.slot].cz * W.DECK_R) : W.toWorld(i, W.GREAT.x, W.GREAT.z);
        makeRing(den, A.x, A.z, { x: W.ISLES[i].cx, z: W.ISLES[i].cz });
        den.stones.forEach(function (s) { H.stones.push(s); });
        return;
      }
      if (den.kind === 'den') {
        var c = W.CH[den.slot], hl = W.BRIDGE_L / 2, lx = c.cx * W.DECK_R, lz = c.cz * W.DECK_R;
        A = W.toWorld(i, lx + c.cz * hl, lz - c.cx * hl); B = W.toWorld(i, lx - c.cz * hl, lz + c.cx * hl);
        b = makeBridge(den, A.x, A.z, B.x, B.z, W.DECK_H);
      } else {
        A = W.toWorld(i, 0, 38.5); B = W.toWorld(i, 0, 6.6);
        b = makeBridge(den, A.x, A.z, B.x, B.z, W.RIM_H);
      }
      den.bridge = b; H.bridges.push(b);
      den.at = den.kind === 'elder' ? { x: W.ISLES[i].cx, z: W.ISLES[i].cz } : { x: (b.A.x + b.B.x) / 2, z: (b.A.z + b.B.z) / 2 };
      var vx = -b.dir.z, vz = b.dir.x;
      den.stones = [makeStone(den, 0, b.A.x - b.dir.x * 3.2 + vx * 2.8, b.A.z - b.dir.z * 3.2 + vz * 2.8, b.A)];
      if (den.kind === 'den') den.stones.push(makeStone(den, 1, b.B.x + b.dir.x * 3.2 - vx * 2.8, b.B.z + b.dir.z * 3.2 - vz * 2.8, b.B));
      den.stones.forEach(function (s) { H.stones.push(s); });
      /* Lava lights a bridge from below. */
      if (W.ISLES[i].lava) H.glowSources.push({ x: (b.A.x + b.B.x) / 2, y: 2, z: (b.A.z + b.B.z) / 2, color: 0xff6a22, power: 0.85, reach: 16 });
    });
  }

  /* Colour the stones, their glow and their beams from the saved progress. */
  H.refreshDens = function () {
    var st = H.state;
    H.stones.forEach(function (s) {
      var done = !!st.dens[s.den.id].medal, n = H.scalesOn(s.den.isle), col, show, strong = true;
      if (s.den.kind === 'elder') { col = (done || n >= 4) ? 0xffd24a : 0x9a7fe0; show = !done; strong = n >= 4; }
      else { col = done ? 0xffd24a : 0x72f0e0; show = !done; }
      s.glow.color.setHex(col); s.beamMat.color.setHex(col); s.beam.visible = show;
      s.beamMat.opacity = strong ? 0.22 : 0.08;
      s.halo.material.color.setHex(col); s.halo.material.opacity = done ? 0.3 : (strong ? 0.5 : 0.25);
      s.src.color = col; s.src.power = done ? 0.55 : (strong ? 0.95 : 0.4);
    });
  };

  /* ---------- the Elder Dragons, each curled asleep on its isle's spire ---------- */
  var ELDER_LOOK = [
    { skin: 0x3b6f80, belly: 0x7fb4ae, dark: 0x27495a, horn: 0xe9dfc4, asleep: 0x2f7f86, awake: 0x8ffff0, aura: 0x72f0e0, puff: 0xcfeff0, light: 0xffd27a },
    { skin: 0x6a3340, belly: 0xe0935a, dark: 0x351d26, horn: 0xffe6bc, asleep: 0x8a3a1e, awake: 0xffc070, aura: 0xff8a3d, puff: 0xffd9a8, light: 0xff9a5a },
    { skin: 0x3f6b4a, belly: 0xb9c98a, dark: 0x24402f, horn: 0xe9e2c8, asleep: 0x3f8a5a, awake: 0xd8ff9a, aura: 0xa8f08a, puff: 0xdff3d0, light: 0xe8ffb0 },
    { skin: 0xb07a3c, belly: 0xf2d9a0, dark: 0x6f4a2a, horn: 0xfff0d0, asleep: 0x9a6a2a, awake: 0xffe08a, aura: 0xffc85a, puff: 0xf2e0b8, light: 0xffd27a },
    { skin: 0x7a4a9a, belly: 0xf0c86a, dark: 0x4a2a66, horn: 0xfff0d0, asleep: 0x7a3f9a, awake: 0xffb0f0, aura: 0xe08af0, puff: 0xf0d8f8, light: 0xf0b8ff },
    { skin: 0x8fb4d2, belly: 0xeaf5fb, dark: 0x4a6a8c, horn: 0xffffff, asleep: 0x5f9ad0, awake: 0xd6f6ff, aura: 0xa8e4ff, puff: 0xeefaff, light: 0xcfefff },
    { skin: 0x2f5fae, belly: 0xf2e2b8, dark: 0x1b3a70, horn: 0xfff6e0, asleep: 0x4a78c8, awake: 0xffe9a8, aura: 0x8fb8ff, puff: 0xe6f0ff, light: 0xbcd4ff },
    { skin: 0x86b23c, belly: 0xf4e6a0, dark: 0x4f7024, horn: 0xfff6d8, asleep: 0x7aa83a, awake: 0xf0ffa0, aura: 0xd0f070, puff: 0xf2f8d0, light: 0xeaffb0 },
    { skin: 0x70768a, belly: 0xd2d4dc, dark: 0x3f4352, horn: 0xf2efe6, asleep: 0x8a8fa4, awake: 0xf6f2ff, aura: 0xd8d0f6, puff: 0xe8e8f2, light: 0xe6e0ff }
  ];
  H.ELDER_LOOK = ELDER_LOOK;                    // the Gathering at the end of the game paints its flying Elders from these
  function buildElder(isle) {
    var I = W.ISLES[isle], look = ELDER_LOOK[isle], dx = -I.s, dz = I.c;      // the way to its causeway, or to its Great Ring
    var g = new THREE.Group();
    g.position.set(I.cx, W.RIM_H, I.cz);
    g.rotation.y = Math.atan2(-dz, dx);        // local +x points at the causeway
    H.scene.add(g);
    var skin = flat(look.skin), belly = flat(look.belly), dark = flat(look.dark, { side: THREE.DoubleSide }), horn = flat(look.horn), R = 3.3, i;
    var runeMat = new THREE.MeshBasicMaterial({ color: look.asleep });
    var eyeMat = new THREE.MeshBasicMaterial({ color: 0x1d3a42 });
    var arc = Math.PI * 1.62;
    var body = new THREE.Mesh(new THREE.TorusGeometry(R, 1.15, 9, 28, arc), skin);
    body.rotation.x = -Math.PI / 2; body.position.y = 1.05; body.userData.live = true; g.add(body);       // it breathes
    var under = new THREE.Mesh(new THREE.TorusGeometry(R + 0.55, 0.7, 6, 28, arc), belly);       // paler flank on the outer curve
    under.rotation.x = -Math.PI / 2; under.position.y = 0.75; g.add(under);
    /* A point at angle a along the curled body: (R cos a, y, -R sin a). */
    for (i = 0; i < 12; i++) {
      var a = 0.13 * Math.PI + i * 0.125 * Math.PI;
      var spike = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.1, 4), horn);
      spike.position.set(R * Math.cos(a), 2.5, -R * Math.sin(a)); g.add(spike);
      var mark = new THREE.Mesh(BOX, runeMat);
      mark.scale.set(0.5, 0.08, 0.16); mark.position.set((R + 0.78) * Math.cos(a + 0.19), 1.75, -(R + 0.78) * Math.sin(a + 0.19)); mark.rotation.y = a + 0.19;
      g.add(mark);
    }
    var tail = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.4, 7), skin);
    var tdir = new THREE.Vector3(-Math.sin(arc), 0, -Math.cos(arc));
    tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tdir);
    tail.position.set(R * Math.cos(arc) + tdir.x * 1.5, 1.0, -R * Math.sin(arc) + tdir.z * 1.5); g.add(tail);

    var wings = [0.55, 1.05].map(function (f) {
      var wa = f * Math.PI, pivot = new THREE.Group();
      pivot.position.set((R + 0.3) * Math.cos(wa), 1.9, -(R + 0.3) * Math.sin(wa));
      pivot.rotation.y = wa;
      var w = new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.2, 3), dark);
      w.scale.set(0.16, 1, 1); w.position.set(1.6, 0.4, 0); w.rotation.z = -Math.PI / 2;
      pivot.userData.live = true;
      pivot.add(w); g.add(pivot);
      return pivot;
    });

    var head = new THREE.Group();
    head.position.set(R, 1.0, 1.1);
    var skull = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 9), skin); skull.scale.set(1.0, 0.8, 1.35);
    var snout = new THREE.Mesh(BOX, skin); snout.scale.set(1.3, 0.7, 1.5); snout.position.set(0, -0.2, 1.5);
    var jaw = new THREE.Mesh(BOX, belly); jaw.scale.set(1.15, 0.28, 1.4); jaw.position.set(0, -0.66, 1.4);
    head.add(skull); head.add(snout); head.add(jaw);
    [-1, 1].forEach(function (s) {
      var h = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.7, 5), horn); h.position.set(s * 0.6, 0.9, -0.95); h.rotation.x = -0.9; head.add(h);
      var h2 = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.8, 5), horn); h2.position.set(s * 1.05, 0.2, -0.5); h2.rotation.set(-0.5, 0, -s * 0.9); head.add(h2);
      var n = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), eyeMat); n.position.set(s * 0.3, 0.05, 2.26); head.add(n);
    });
    var eyes = [-1, 1].map(function (s) {
      var e = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), eyeMat); e.position.set(s * 0.95, 0.3, 0.75); e.scale.y = 0.12; e.userData.live = true; head.add(e);
      return e;
    });
    var eyeGlow = [-1, 1].map(function (s) {
      var h = H.halo(0xffd24a, 2.6, 0, true); h.position.set(s * 1.0, 0.3, 0.8); head.add(h);
      return h;
    });
    head.userData.live = true;
    g.add(head);
    H.mergeStatic(head);                          // the head moves as one, and so does everything else that is not the head, the wings or the breathing body
    H.mergeStatic(g);
    var aura = H.halo(look.aura, 26, 0, true); aura.position.set(0, 2, 0); g.add(aura);
    var src = { x: I.cx + dx, y: W.RIM_H + 3, z: I.cz + dz, color: look.light, power: 0, reach: 18 };
    H.glowSources.push(src);
    g.updateMatrixWorld(true);
    var nose = g.localToWorld(new THREE.Vector3(R, 1.5, 3.2));      // where its sleeping breath puffs out

    var asleep = new THREE.Color(look.asleep), awake = new THREE.Color(look.awake), shut = new THREE.Color(0x1d3a42), lit = new THREE.Color(0xffd24a);
    var elder = {
      group: g, isle: isle, k: 0, zzz: 0,
      /* k = 0 fast asleep, k = 1 wide awake and looking at the causeway. */
      set: function (k) {
        this.k = k;
        head.position.y = lerp(1.0, 3.5, k);
        head.rotation.y = lerp(0, Math.PI * 0.45, k);
        head.rotation.x = lerp(0.05, -0.25, k);
        eyes.forEach(function (e) { e.scale.y = lerp(0.12, 1, k); });
        eyeGlow.forEach(function (h) { h.material.opacity = 0.75 * k; });
        aura.material.opacity = 0.3 * k;
        eyeMat.color.copy(shut).lerp(lit, k);
        runeMat.color.copy(asleep).lerp(awake, k);
        wings.forEach(function (w, n) { w.rotation.z = lerp(-0.25, 0.75, k) * (n ? 0.8 : 1); });
        src.power = 1.3 * k;
      },
      update: function (dt, t) {
        var breathe = 1 + Math.sin(t * (this.k > 0.5 ? 1.5 : 0.8)) * 0.02;
        body.scale.set(1, 1, breathe);
        if (this.k < 0.1) {
          this.zzz -= dt;
          if (this.zzz <= 0 && H.player && Math.hypot(H.player.x - I.cx, H.player.z - I.cz) < 70) {
            this.zzz = 2.4;
            H.fx.emit(nose.x, nose.y, nose.z, -0.15, 1.1, 0.1, look.puff, 2.6, -0.2);
          }
        }
      }
    };
    elder.set(0);
    return elder;
  }
  function buildElders() {
    H.elders = W.ISLES.map(function (I) { return buildElder(I.id); });
    H.elderRadius = 5.1;
  }

  /* ---------- the black roads: basalt columns that rise from the sea when the first Elder wakes.
     One runs east to Cinder Isle and another on from there to Frostfell. One runs west to Lantern Wood, and others go
     on from far shore to far shore: to Saffron Sands, to Jade Jungle, to Longstrand, to Patchwork Downs, to Cairn Moor. ---------- */
  function makeRoad(R, seed) {
    var L = R.bx - R.ax, group = new THREE.Group(), rnd = H.rng(seed), cols = [], srcs = [], guards = [], x, row;
    var tones = [0x3f3a46, 0x4b4552, 0x35303c, 0x454050];
    for (x = 0.3, row = 0; x < L; x += 1.16, row++) {
      [-3, -1.8, -0.6, 0.6, 1.8, 3].forEach(function (v) {
        var edge = Math.abs(v) > 2.5;        // the outer columns stand a little proud, as kerbs
        cols.push({
          x: R.ax + x + (row % 2 ? 0.58 : 0) + (rnd() - 0.5) * 0.12, z: R.az + v + (rnd() - 0.5) * 0.12,
          top: R.y + (edge ? 0.3 + rnd() * 0.34 : -rnd() * 0.07), w: 1.02 + rnd() * 0.1, c: tones[(rnd() * 4) | 0], rot: rnd() * 6.28
        });
      });
    }
    /* Crystal lamps on tall columns, on alternate sides. */
    var lampGeo = new THREE.OctahedronGeometry(0.34, 0), lampMat = new THREE.MeshBasicMaterial({ color: 0xc8f6ff });
    lampGeo.scale(1, 1.5, 1);
    for (x = 7, row = 0; x < L - 4; x += 12.2, row++) {
      var lx = R.ax + x, lz = R.az + (row % 2 ? 3.1 : -3.1);
      cols.push({ x: lx, z: lz, top: R.y + 1.5, w: 0.8, c: 0x35303c, rot: 0 });
      var lamp = new THREE.Mesh(lampGeo, lampMat), halo = H.halo(0x6fdcff, 9, 0.4);
      lamp.position.set(lx, R.y + 2.05, lz); halo.position.copy(lamp.position);
      group.add(lamp); group.add(halo);
      srcs.push({ x: lx, y: R.y + 2.2, z: lz, color: 0x6fdcff, power: 0, reach: 9 });
    }
    srcs.forEach(function (s) { H.glowSources.push(s); });
    instanced(new THREE.Sphere(new THREE.Vector3((R.ax + R.bx) / 2, 0, R.az), L / 2 + 10), group, GEO.column, flat(0xffffff), cols,
      function (t, v, q, sc, e) { v.set(t.x, t.top, t.z); q.setFromEuler(e.set(0, t.rot, 0)); sc.set(t.w, t.top + 5.6, t.w); });
    /* Unseen posts beside each end, so nobody wades in under the deck. They only stand while the road does. */
    [1.7, 3.2, 4.7, 6.2, 7.7, 9.2].forEach(function (d) {
      [-3.2, 3.2].forEach(function (side) {
        guards.push(H.addCollider(R.ax + d, R.az + side, 0.95, -99));
        guards.push(H.addCollider(R.bx - d, R.az + side, 0.95, -99));
      });
    });
    var road = {
      A: { x: R.ax, z: R.az }, B: { x: R.bx, z: R.bz }, dir: { x: 1, z: 0 }, L: L, deckY: R.y, halfW: R.halfW, isRoad: true, up: false, group: group, isle: R.isle,
      solidAt: function (u) { return road.up && u >= 0 && u <= L; },
      /* k = 0: sunk under the sea bed. k = 1: standing. */
      set: function (k) {
        group.visible = road.shown = k > 0;
        group.position.y = -8.4 * (1 - k);
        road.up = k >= 1;
        srcs.forEach(function (s) { s.power = road.up ? 0.8 : 0; });
        guards.forEach(function (c) { c.top = road.up ? R.y - 0.1 : -99; });
      }
    };
    H.scene.add(group);
    road.set(0);
    return road;
  }
  function buildRoads() {
    H.roads = W.ROADS.map(function (R, k) { return makeRoad(R, 909 + 2 * k); });
    H.road = H.roads[0];                         // the first one built, east to Cinder Isle
    H.platforms = H.bridges.concat(H.roads);
  }

  /* ---------- sparks to collect ---------- */
  function buildSparks() {
    var list = H.sparks = [], id = 0, a, p;
    var geo = new THREE.OctahedronGeometry(0.28, 0), mat = new THREE.MeshBasicMaterial({ color: 0xffd060 });
    function add(x, z, deck) {              // deck: the spark floats over the black road, and shows only once the road has risen
      var m = new THREE.Mesh(geo, mat);
      m.add(H.halo(0xffa63d, 2.4, 0.6));
      var y = (deck != null ? deck : W.groundAt(x, z)) + 1.05;
      m.position.set(x, y, z); H.scene.add(m);
      list.push({ id: id++, x: x, y: y, z: z, mesh: m, taken: false, road: deck != null });
    }
    [92, 86, 80, 75].forEach(function (z) { add(0, z); });                 // breadcrumbs from the beach
    for (a = 0; a < 360; a += 12) {                                        // round the ring path
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 8; })) continue;
      p = W.polar(a, W.DECK_R); add(p.x, p.z);
    }
    [[0, 0], [1.5, 1.3], [-1.5, 1.3]].forEach(function (o) { add(W.LOOKOUT.x + o[0], W.LOOKOUT.z + o[1]); });
    [[0, 0], [2, 0], [-1, 1.8], [-1, -1.8]].forEach(function (o) { add(W.STACK.x + o[0], W.STACK.z + o[1]); });
    [[0, 0], [1, 0.6], [-0.8, 0.7], [0.2, -1]].forEach(function (o) { add(W.CRAG.x + o[0], W.CRAG.z + o[1]); });
    add(6.4, 2.2); add(-6.4, 2.2);                                         // beside the Elder
    [20, 160, 250, 320].forEach(function (d) { p = W.polar(d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polar(d, 41.5); add(p.x, p.z); });

    /* Everything below was added with Cinder Isle. New sparks always go after the old ones,
       so the numbers in a saved game keep meaning the same sparks. */
    [76, 82, 88, 94].forEach(function (x) { add(x, -Math.sin(x * 0.3) * 0.5); });      // along the spur to the black road
    for (a = 112; a <= 189; a += 12.7) add(a, W.ROAD.az, W.ROAD.y);                    // along the road itself
    [92, 86, 80, 75].forEach(function (lz) { p = W.toWorld(1, 0, lz); add(p.x, p.z); });
    for (a = 0; a < 360; a += 12) {
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 8; })) continue;
      p = W.polarOn(1, a, W.DECK_R); add(p.x, p.z);
    }
    [[0, 0], [1, 0.6], [-0.8, 0.7], [0.2, -1]].forEach(function (o) { add(W.CHIMNEY.x + o[0], W.CHIMNEY.z + o[1]); });
    [[6.4, 2.2], [-6.4, 2.2]].forEach(function (o) { p = W.toWorld(1, o[0], o[1]); add(p.x, p.z); });      // beside the Forge Elder
    [20, 160, 250, 320].forEach(function (d) { p = W.polarOn(1, d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polarOn(1, d, 41.5); add(p.x, p.z); });

    /* Everything below was added with Lantern Wood. */
    [-76, -82, -88, -94].forEach(function (x) { add(x, -Math.sin(x * 0.3) * 0.5); });   // along the spur to the west road
    for (a = -112; a >= -189; a -= 12.7) add(a, W.ROAD2.az, W.ROAD2.y);                 // along that road
    [92, 86, 80, 75].forEach(function (lz) { p = W.toWorld(2, 0, lz); add(p.x, p.z); });
    for (a = 0; a < 360; a += 12) {                                                     // round the ring path, but not across the lantern rings
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 10; })) continue;
      p = W.polarOn(2, a, W.DECK_R); add(p.x, p.z);
    }
    [[6.4, 2.2], [-6.4, 2.2]].forEach(function (o) { p = W.toWorld(2, o[0], o[1]); add(p.x, p.z); });      // beside the Elder of the Wood
    [20, 160, 250, 320].forEach(function (d) { p = W.polarOn(2, d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polarOn(2, d, 41.5); add(p.x, p.z); });
    W.ISLES[2].hills.forEach(function (hill) { p = W.toWorld(2, hill.x, hill.z); add(p.x, p.z); });        // on top of each knoll

    /* Everything below was added with Saffron Sands. */
    [-81, -86.5, -92, -97.5].forEach(function (lz) { p = W.toWorld(2, -Math.sin(lz * 0.3) * 0.5, lz); add(p.x, p.z); });      // down Lantern Wood's far spur
    for (a = -412; a >= -489; a -= 12.7) add(a, W.ROAD3.az, W.ROAD3.y);                 // along the third road
    [92, 86, 80, 75].forEach(function (lz) { p = W.toWorld(3, 0, lz); add(p.x, p.z); });
    for (a = 0; a < 360; a += 12) {                                                     // round the ring path, but not across the courts
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 10; })) continue;
      p = W.polarOn(3, a, W.DECK_R); add(p.x, p.z);
    }
    [[6.4, 2.2], [-6.4, 2.2]].forEach(function (o) { p = W.toWorld(3, o[0], o[1]); add(p.x, p.z); });      // beside the Elder of the Sands
    [20, 160, 250, 320].forEach(function (d) { p = W.polarOn(3, d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polarOn(3, d, 41.5); add(p.x, p.z); });
    [[0, 0], [1, 0.6], [-0.8, 0.7], [0.2, -1]].forEach(function (o) { add(W.NEEDLE.x + o[0], W.NEEDLE.z + o[1]); });      // on top of Needle Rock
    W.ISLES[3].hills.slice(1).forEach(function (hill) { p = W.toWorld(3, hill.x, hill.z); add(p.x, p.z); });  // and on each of the lower rocks
    p = W.toWorld(3, 0, -99); add(p.x, p.z);                                            // the far beach, where the fourth road now begins

    /* Everything below was added with Jade Jungle. */
    [-81, -86.5, -92, -97.5].forEach(function (lz) { p = W.toWorld(3, -Math.sin(lz * 0.3) * 0.5, lz); add(p.x, p.z); });      // down the far spur of Saffron Sands
    for (a = -712; a >= -789; a -= 12.7) add(a, W.ROAD4.az, W.ROAD4.y);                 // along the fourth road
    [92, 86, 80, 75].forEach(function (lz) { p = W.toWorld(4, 0, lz); add(p.x, p.z); });
    for (a = 0; a < 360; a += 12) {                                                     // round the ring path, but not across the balances
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 10; })) continue;
      p = W.polarOn(4, a, W.DECK_R); add(p.x, p.z);
    }
    [[6.4, 2.2], [-6.4, 2.2]].forEach(function (o) { p = W.toWorld(4, o[0], o[1]); add(p.x, p.z); });      // beside the Elder of the Jungle
    [20, 160, 250, 320].forEach(function (d) { p = W.polarOn(4, d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polarOn(4, d, 41.5); add(p.x, p.z); });
    [[0, 0], [1, 0.6], [-0.8, 0.7], [0.2, -1]].forEach(function (o) { add(W.PARROT.x + o[0], W.PARROT.z + o[1]); });      // on top of Parrot Rock

    /* Everything below was added with Frostfell. */
    [-69, -76, -83, -90].forEach(function (lz) { p = W.toWorld(1, W.DAM_X - Math.sin(lz * 0.3) * 0.5, lz); add(p.x, p.z); });      // down Cinder Isle's far spur
    for (a = 412; a <= 489; a += 12.7) add(a, W.ROAD5.az, W.ROAD5.y);                   // along the fifth road
    [92, 86, 80, 75].forEach(function (lz) { p = W.toWorld(5, 0, lz); add(p.x, p.z); });
    for (a = 0; a < 360; a += 12) {                                                     // round the ring path
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 8; })) continue;
      p = W.polarOn(5, a, W.DECK_R); add(p.x, p.z);
    }
    [[0, 0], [1, 0.6], [-0.8, 0.7], [0.2, -1]].forEach(function (o) { add(W.ICEHORN.x + o[0], W.ICEHORN.z + o[1]); });     // on top of the Icehorn
    [[6.4, 2.2], [-6.4, 2.2]].forEach(function (o) { p = W.toWorld(5, o[0], o[1]); add(p.x, p.z); });      // beside the Elder of the Frost
    [20, 160, 250, 320].forEach(function (d) { p = W.polarOn(5, d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polarOn(5, d, 41.5); add(p.x, p.z); });

    /* Everything below was added with Longstrand. */
    [-81, -86.5, -92, -97.5].forEach(function (lz) { p = W.toWorld(4, -Math.sin(lz * 0.3) * 0.5, lz); add(p.x, p.z); });      // down Jade Jungle's far spur
    for (a = -1012; a >= -1089; a -= 12.7) add(a, W.ROAD6.az, W.ROAD6.y);               // along the sixth road
    [92, 86, 80, 75].forEach(function (lz) { p = W.toWorld(6, 0, lz); add(p.x, p.z); });
    for (a = 0; a < 360; a += 12) {                                                     // round the ring path, but not in front of the pools
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 10; })) continue;
      p = W.polarOn(6, a, W.DECK_R); add(p.x, p.z);
    }
    [[6.4, 2.2], [-6.4, 2.2]].forEach(function (o) { p = W.toWorld(6, o[0], o[1]); add(p.x, p.z); });      // beside the Elder of the Tides
    [20, 160, 250, 320].forEach(function (d) { p = W.polarOn(6, d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polarOn(6, d, 41.5); add(p.x, p.z); });
    [[0, 0], [1, 0.6], [-0.8, 0.7], [0.2, -1]].forEach(function (o) { add(W.GULL.x + o[0], W.GULL.z + o[1]); });      // on top of Gull Rock

    /* Everything below was added with Patchwork Downs. */
    [-81, -86.5, -92, -97.5].forEach(function (lz) { p = W.toWorld(6, -Math.sin(lz * 0.3) * 0.5, lz); add(p.x, p.z); });      // down Longstrand's far spur
    for (a = -1312; a >= -1389; a -= 12.7) add(a, W.ROAD7.az, W.ROAD7.y);               // along the seventh road
    [92, 86, 80, 75].forEach(function (lz) { p = W.toWorld(7, 0, lz); add(p.x, p.z); });
    for (a = 0; a < 360; a += 12) {                                                     // round the ring path, but not in front of the fields' gates
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 10; })) continue;
      p = W.polarOn(7, a, W.DECK_R); add(p.x, p.z);
    }
    [[6.4, 2.2], [-6.4, 2.2]].forEach(function (o) { p = W.toWorld(7, o[0], o[1]); add(p.x, p.z); });      // beside the Elder of the Fields
    [20, 160, 250, 320].forEach(function (d) { p = W.polarOn(7, d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polarOn(7, d, 41.5); add(p.x, p.z); });
    [[0, 0], [1, 0.6], [-0.8, 0.7], [0.2, -1]].forEach(function (o) { add(W.TOR.x + o[0], W.TOR.z + o[1]); });      // on top of Chalk Tor

    /* Everything below was added with Cairn Moor. */
    [-81, -86.5, -92, -97.5].forEach(function (lz) { p = W.toWorld(7, -Math.sin(lz * 0.3) * 0.5, lz); add(p.x, p.z); });      // down the far spur of Patchwork Downs
    for (a = -1612; a >= -1689; a -= 12.7) add(a, W.ROAD8.az, W.ROAD8.y);               // along the eighth road
    [92, 86, 80, 75].forEach(function (lz) { p = W.toWorld(8, 0, lz); add(p.x, p.z); });
    for (a = 0; a < 360; a += 12) {                                                     // round the ring path, but not in front of the rows of cairns
      if (W.CHANNEL_DEG.some(function (d) { return Math.abs(((a - d + 540) % 360) - 180) < 10; })) continue;
      p = W.polarOn(8, a, W.DECK_R); add(p.x, p.z);
    }
    [[6.4, 2.2], [-6.4, 2.2]].forEach(function (o) { p = W.toWorld(8, o[0], o[1]); add(p.x, p.z); });      // beside the Elder of the Stones
    [20, 160, 250, 320].forEach(function (d) { p = W.polarOn(8, d, 100); add(p.x, p.z); });
    [72, 108, 180, 252, 324].forEach(function (d) { p = W.polarOn(8, d, 41.5); add(p.x, p.z); });
    [[0, 0], [1, 0.6], [-0.8, 0.7], [0.2, -1]].forEach(function (o) { add(W.OUTLIER.x + o[0], W.OUTLIER.z + o[1]); });      // on top of the Outlier
  }

  /* ---------- signposts ---------- */
  function buildSigns() {
    H.signs = [];
    var wood = flat(0x6a4630), board = flat(0xd9c08f, { map: H.woodTex });
    function sign(x, z, text) {
      var y = W.groundAt(x, z), g = new THREE.Group();
      var post = new THREE.Mesh(BOX, wood); post.scale.set(0.14, 1.5, 0.14); post.position.y = 0.75;
      var face = new THREE.Mesh(BOX, board); face.scale.set(1.0, 0.6, 0.08); face.position.y = 1.35;
      post.castShadow = face.castShadow = true;
      var I = W.ISLES[W.isleOf(x)];
      g.add(post); g.add(face); g.position.set(x, y, z); g.rotation.y = Math.atan2(x - I.cx, z - I.cz);
      H.scene.add(g);
      H.addCollider(x, z, 0.25, y + 1.7);
      H.signs.push({ x: x, y: y, z: z, text: text, near: false });
    }
    sign(-2.7, 95.4, 'Blue lights mark the dragon dens. Your hatchling can smell the nearest one.');
    sign(W.LOOKOUT.x + 1.9, W.LOOKOUT.z - 0.7, 'Lookout Rock. The sea rock is 62 m away and 16 m below this ledge. You glide 4 m forward for every 1 m you drop. Is that enough to reach it?');
    var cb = W.polar(18, 68.2);
    sign(cb.x, cb.z, 'Windwatch Crag. A long, long climb. Every scale your hatchling earns lets you both climb for longer.');
    /* A sign's words can depend on what has happened so far. */
    sign(98.4, 3.6, function () {
      return H.state.road ? 'The Black Road. Follow it east to Cinder Isle, where crystals wait for a dragon\'s Forge breath.'
        : 'They say a black road sleeps under the sea here, and that it rises when the Elder wakes.';
    });
    var s1 = W.toWorld(1, -2.7, 95.4);
    sign(s1.x, s1.z, 'Cinder Isle. Blue lights mark the crystal dens. A Forge breath cracks a crystal row into equal rows, and forges equal rows into one chain.');
    var s2 = W.polarOn(1, 158.5, 72.4);
    sign(s2.x, s2.z, 'The Chimney. A long, hot climb. They say you can see every isle from the top.');
    sign(-98.4, 3.6, function () {
      return H.state.road ? 'The Black Road. Follow it west to Lantern Wood, where dark lanterns wait for a dragon\'s Beam breath.'
        : 'They say a second black road sleeps under the sea here, and that it rises when the Elder wakes.';
    });
    var s3 = W.toWorld(2, -2.7, 95.4);
    sign(s3.x, s3.z, 'Lantern Wood. Blue lights mark the lantern rings. A Beam breath lights the lantern it lands on, so turn it by just the right amount.');
    var s4 = W.toWorld(2, 3.4, 46);
    sign(s4.x, s4.z, 'Heart Hill. The Great Ring lies on the terrace above, and the Elder of the Wood sleeps at the top.');
    var s5 = W.toWorld(2, -3.2, -96.5);
    sign(s5.x, s5.z, 'The Far Road. Follow it west to Saffron Sands, where old tile courts wait for a dragon\'s Scale breath.');
    var s6 = W.toWorld(3, -2.7, 95.4);
    sign(s6.x, s6.z, 'Saffron Sands. Blue lights mark the tile courts. A Scale breath grows a pattern of tiles or shrinks it, and never changes its mix.');
    var s7 = W.toWorld(3, 3.4, 46);
    sign(s7.x, s7.z, 'The Sun Stair. The Great Court lies on the terrace above, and the Elder of the Sands sleeps at the top.');
    var s8 = W.polarOn(3, 306, 72.4);
    sign(s8.x, s8.z, 'Needle Rock. A long climb, straight up. They say the wood and the jungle can both be seen from the top.');
    var s9 = W.toWorld(3, -2.7, -95.5);
    sign(s9.x, s9.z, 'The Jungle Road. Follow it west to Jade Jungle, where sealed pods wait for a dragon\'s Balance breath.');
    var s10 = W.toWorld(4, -2.7, 95.4);
    sign(s10.x, s10.z, 'Jade Jungle. Blue lights mark the balances. A Balance breath does the same to both pans, so a level balance stays level.');
    var s11 = W.toWorld(4, 3.4, 46);
    sign(s11.x, s11.z, 'Canopy Hill. The Great Balance stands on the terrace above, and the Elder of the Jungle sleeps at the top.');
    var s12 = W.polarOn(4, 234, 72.4);
    sign(s12.x, s12.z, 'Parrot Rock. A long climb, straight up. Water falls from its top all day and all night, and the pool below never fills.');
    var s13 = W.toWorld(1, W.DAM_X + 3.4, -67.5);
    sign(s13.x, s13.z, 'The Frost Road. Follow this path down to the shore and along it to the dam. The road beyond runs east to Frostfell, where floes of ice wait for a dragon\'s Frost breath.');
    var s14 = W.toWorld(5, -2.7, 95.4);
    sign(s14.x, s14.z, 'Frostfell. Blue lights mark the ice dens. A Frost breath cuts a floe of ice into ten, and freezes pieces into one.');
    var s15 = W.polarOn(5, 18, 68.2);
    sign(s15.x, s15.z, 'The Icehorn. A long, cold climb. They say its ice has never once melted.');
    var s16 = W.toWorld(4, -2.7, -95.5);
    sign(s16.x, s16.z, 'The Strand Road. Follow it west to Longstrand, where dark lanterns hang over long piers and wait for a dragon\'s Leap breath.');
    var s17 = W.toWorld(6, -2.7, 95.4);
    sign(s17.x, s17.z, 'Longstrand. Blue lights mark the piers. A Leap breath carries a hatchling along a pier, forward or back, as far as its jump tiles add up to.');
    var s18 = W.toWorld(6, 3.4, 50);
    sign(s18.x, s18.z, 'The High Dune. The Great Pier stands on the terrace above, and the Elder of the Tides sleeps at the top. The way up goes round the pool.');
    var s19 = W.polarOn(6, 162, 72.4);
    sign(s19.x, s19.z, 'Gull Rock. A long climb, straight up. From the top the whole strand can be seen, curving away like a number line with no end.');
    var s20 = W.toWorld(6, -2.7, -95.5);
    sign(s20.x, s20.z, 'The Downs Road. Follow it west to Patchwork Downs, where walled fields wait for a dragon\'s Sow breath.');
    var s21 = W.toWorld(7, -2.7, 95.4);
    sign(s21.x, s21.z, 'Patchwork Downs. Blue lights mark the fields. A Sow breath turns a plot of earth green: so many beds across, and so many rows up.');
    var s22 = W.toWorld(7, 3.4, 50);
    sign(s22.x, s22.z, 'Furrow Hill. The Great Field lies on the terrace above, and the Elder of the Fields sleeps at the top. The way up goes round the wall.');
    var s23 = W.polarOn(7, 18, 72.4);
    sign(s23.x, s23.z, 'Chalk Tor. A long climb, straight up. From the top the Downs look like a quilt. Every patch is a field, and no two that touch are the same colour.');
    var s24 = W.toWorld(7, -2.7, -95.5);
    sign(s24.x, s24.z, 'The Moor Road. Follow it west to Cairn Moor, where rows of cairns wait for a dragon\'s Stack breath.');
    var s25 = W.toWorld(8, -2.7, 95.4);
    sign(s25.x, s25.z, 'Cairn Moor. Blue lights mark the rows of cairns. A Stack breath lifts one flat stone at a time, and the height of a cairn says how many.');
    var s26 = W.toWorld(8, 3.4, 50);
    sign(s26.x, s26.z, 'Beacon Hill. The Great Cairns stand on the terrace above, beside the path, and the Elder of the Stones sleeps at the top.');
    var s27 = W.polarOn(8, 306, 72.4);
    sign(s27.x, s27.z, 'The Outlier. A long climb, straight up. It stands so far above every other rock on the moor that it hardly seems to belong with them.');
    var s28 = W.toWorld(8, 3.2, 73.6);
    sign(s28.x, s28.z, 'Waymarks. A small cairn stands at every tenth of the ring path. Going left they have 1 stone, then 2, then 3, and so on up to 9. Count the stones, and you know how far round you are.');
  }

  /* ---------- particles: sparks, splashes, embers, fireflies ---------- */
  function buildParticles() {
    var MAX = 700, pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3);
    var vel = new Float32Array(MAX * 3), base = new Float32Array(MAX * 3), life = new Float32Array(MAX), span = new Float32Array(MAX), grav = new Float32Array(MAX);
    var next = 0, i, c = new THREE.Color();
    for (i = 0; i < MAX; i++) pos[i * 3 + 1] = -999;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 5, map: H.glowTex, sizeAttenuation: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, fog: false }));
    pts.frustumCulled = false; pts.renderOrder = 5;
    H.scene.add(pts);

    var fx = H.fx = {
      emit: function (x, y, z, vx, vy, vz, hex, secs, g) {
        var n = next; next = (next + 1) % MAX;
        pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
        vel[n * 3] = vx; vel[n * 3 + 1] = vy; vel[n * 3 + 2] = vz;
        c.setHex(hex); base[n * 3] = c.r; base[n * 3 + 1] = c.g; base[n * 3 + 2] = c.b;
        life[n] = span[n] = secs; grav[n] = g || 0;
      },
      burst: function (x, y, z, hex, count, speed, secs, g) {
        for (var n = 0; n < count; n++) {
          var a = Math.random() * H.TAU, e = Math.random() * 2 - 1, s = speed * (0.4 + Math.random() * 0.6), r = Math.sqrt(1 - e * e);
          fx.emit(x, y, z, Math.cos(a) * r * s, e * s + speed * 0.35, Math.sin(a) * r * s, hex, secs * (0.6 + Math.random() * 0.4), g);
        }
      },
      splash: function (x, z) {
        var lava = W.lavaAt(x, z);
        for (var n = 0; n < 26; n++) {
          var a = Math.random() * H.TAU, s = 1 + Math.random() * 2.5;
          fx.emit(x, lava ? W.LAVA_Y + 0.1 : 0.1, z, Math.cos(a) * s, 3 + Math.random() * 3.5, Math.sin(a) * s, lava ? (n % 3 ? 0xff8a2a : 0xffe08a) : 0xd8f6ff, 0.9, 12);
        }
      },
      shake: function (amount, secs) { if (H.cam) { H.cam.shakeAmt = amount; H.cam.shakeT = H.cam.shakeDur = secs; } },
      update: function (dt) {
        for (var n = 0; n < MAX; n++) {
          if (life[n] <= 0) continue;
          life[n] -= dt;
          if (life[n] <= 0) { pos[n * 3 + 1] = -999; continue; }
          vel[n * 3 + 1] -= grav[n] * dt;
          pos[n * 3] += vel[n * 3] * dt; pos[n * 3 + 1] += vel[n * 3 + 1] * dt; pos[n * 3 + 2] += vel[n * 3 + 2] * dt;
          var k = Math.sin(Math.PI * Math.min(1, life[n] / span[n] * 1.15));        // fade in, glow, fade out
          col[n * 3] = base[n * 3] * k; col[n * 3 + 1] = base[n * 3 + 1] * k; col[n * 3 + 2] = base[n * 3 + 2] * k;
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      }
    };
  }

  /* ---------- the light of dusk ---------- */
  function buildLights() {
    var scene = H.scene, i;
    H.hemi = new THREE.HemisphereLight(0xb4beff, 0x5a466e, 0.72);
    H.hemi.cool = new THREE.Color(0x5a466e); H.hemi.warm = new THREE.Color(0xa04e2e);       // light from below: dusk, or lava
    scene.add(H.hemi);
    /* A low amber sun. No cast shadows: on this kind of hardware, things stood on blob shadows instead. */
    var sun = H.sun = new THREE.DirectionalLight(0xffc48c, 0.85);
    scene.add(sun); scene.add(sun.target);
    /* A faint cool light from the far side, so the shaded faces are never flat black. */
    var moon = H.moon = new THREE.DirectionalLight(0x9db4ff, 0.22);
    scene.add(moon); scene.add(moon.target);
    /* A few warm and cool point lights, handed each frame to whatever glows nearest. */
    H.glowLights = [];
    for (i = 0; i < 4; i++) { var pl = new THREE.PointLight(0xff9a4a, 0, 10, 1.6); scene.add(pl); H.glowLights.push(pl); }
    H.glowSources = [];
    H.workLight = null;
  }

  /* ---------- how the finished picture is drawn ----------
     The world is drawn at about 380 lines. Each pixel is blended a little with its neighbours and kept
     to 15-bit colour, then the browser scales the picture up smoothly: the soft look of a 64-bit console. */
  var POST_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  var POST_FRAG = [
    'uniform sampler2D tColor; uniform vec2 texel;',
    'varying vec2 vUv;',
    'float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }',
    'float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }',
    'void main() {',
    '  vec3 c = texture2D(tColor, vUv).rgb * 0.5',
    '         + (texture2D(tColor, vUv + vec2(texel.x, 0.0)).rgb + texture2D(tColor, vUv - vec2(texel.x, 0.0)).rgb) * 0.25;',
    '  c = floor(clamp(c, 0.0, 1.0) * 31.0 + bayer4(gl_FragCoord.xy)) / 31.0;',
    '  gl_FragColor = vec4(c, 1.0);',
    '}'
  ].join('\n');

  function buildPicture() {
    /* The stencil is for the see-through silhouettes of the child and the hatchling. */
    var rt = new THREE.WebGLRenderTarget(8, 8, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: true });
    var mat = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: rt.texture }, texel: { value: new THREE.Vector2(1 / 8, 1 / 8) } },
      vertexShader: POST_VERT, fragmentShader: POST_FRAG, depthTest: false, depthWrite: false
    });
    var quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    var scene = new THREE.Scene();
    scene.add(quad);
    H.picture = { rt: rt, mat: mat, scene: scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }

  /* Size of the picture, in its own pixels. */
  H.setRenderSize = function (w, h) {
    H.renderer.setSize(w, h, false);
    H.picture.rt.setSize(w, h);
    H.picture.mat.uniforms.texel.value.set(1 / w, 1 / h);
    H.pixW = w; H.pixH = h;
  };

  H.render = function () {
    var r = H.renderer;
    r.setRenderTarget(H.picture.rt);
    r.render(H.scene, H.camera);
    r.setRenderTarget(null);
    r.render(H.picture.scene, H.picture.cam);
  };

  /* ---------- set-up and per-frame world animation ---------- */
  H.initWorld = function (canvas) {
    H.coarse = !!(root.matchMedia && root.matchMedia('(pointer: coarse)').matches);
    BOX = H.BOX = new THREE.BoxGeometry(1, 1, 1);
    PILLAR_GEO = new THREE.CylinderGeometry(0.34, 0.44, 1, 8);
    H.blobGeo = new THREE.CircleGeometry(1, 14);
    H.blobGeo.rotateX(-Math.PI / 2);
    H.blobMat = new THREE.MeshBasicMaterial({ color: 0x0a0a1e, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var renderer = H.renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false });
    renderer.setPixelRatio(1);
    var scene = H.scene = new THREE.Scene();
    scene.background = new THREE.Color(0xc98a86);
    scene.fog = new THREE.Fog(0xc98a86, 45, 300);          // the haze that swallows the far side of the island
    H.camera = new THREE.PerspectiveCamera(55, 1, 0.3, 1700);

    buildTextures();
    buildLights();
    buildPicture();
    buildParticles();
    buildSky();
    buildSea();
    H.terrain = W.buildMeshes(THREE, H.groundTex);
    H.terrain.forEach(function (m) { scene.add(m); });
    buildShapes(); buildGroups();
    buildPlants(); buildPlants1(); buildPlants2(); buildPlants3(); buildPlants4(); buildPlants5(); buildPlants6(); buildPlants7(); buildPlants8(); buildCamp(); buildDens(); buildElders(); buildRoads(); buildSparks(); buildSigns(); buildBlobs();
    H.fogDusk = new THREE.Color(0xc98a86); H.fogWood = new THREE.Color(0x6f8f86); H.hemi.wood = new THREE.Color(0x3f5a4a);
    H.fogSand = new THREE.Color(0xdba070); H.hemi.sand = new THREE.Color(0x9a6a48);
    H.fogJungle = new THREE.Color(0x5f9a84); H.hemi.jungle = new THREE.Color(0x2f5a44);
    H.fogFrost = new THREE.Color(0xb4c8dc); H.hemi.frost = new THREE.Color(0x8ea6c0);
    H.fogStrand = new THREE.Color(0xd8c2b0); H.hemi.strand = new THREE.Color(0x9a8c74);
    H.fogDowns = new THREE.Color(0xd6c79a); H.hemi.downs = new THREE.Color(0x7f9058);
    H.fogMoor = new THREE.Color(0xa9a0b8); H.hemi.moor = new THREE.Color(0x6c5e7c);
    H.chimneyTop = W.groundAt(W.CHIMNEY.x, W.CHIMNEY.z);
  };

  var frame = 0, fireT = 0, cullT = 0;
  H.worldUpdate = function (dt, t) {
    var p = H.player, d = H.dragon, title = H.mode === 'title';
    var fx = title ? 0 : p.x, fy = title ? 8 : p.y, fz = title ? 0 : p.z, i, j, s;
    var L = H.glowLights, src = H.glowSources, n = 1, best, bd, dd;
    H.sky.position.copy(H.camera.position);
    /* Under the trees of Lantern Wood the haze is nearer, and green. */
    var wood = W.ISLES[2], inWood = title ? 0 : 1 - H.smooth(86, 108, Math.hypot(fx - wood.cx, fz - wood.cz));
    H.scene.fog.near = title ? 170 : lerp(45, 30, inWood); H.scene.fog.far = title ? 900 : lerp(300, 215, inWood);
    /* Over Saffron Sands it is the colour of blown sand. */
    var sands = W.ISLES[3], inSand = title ? 0 : 1 - H.smooth(86, 112, Math.hypot(fx - sands.cx, fz - sands.cz));
    /* Under the canopy of Jade Jungle the haze is nearer still, and the green of wet leaves. */
    var jungle = W.ISLES[4], inJungle = title ? 0 : 1 - H.smooth(86, 110, Math.hypot(fx - jungle.cx, fz - jungle.cz));
    if (inJungle > 0) { H.scene.fog.near = lerp(H.scene.fog.near, 27, inJungle); H.scene.fog.far = lerp(H.scene.fog.far, 200, inJungle); }
    /* Over Frostfell it is pale and cold. */
    var frost = W.ISLES[5], inFrost = title ? 0 : 1 - H.smooth(86, 114, Math.hypot(fx - frost.cx, fz - frost.cz));
    /* Over Longstrand it is the pale gold of sea haze with the low sun in it, and a little further off: there is not much to hide behind. */
    var strand = W.ISLES[6], inStrand = title ? 0 : 1 - H.smooth(86, 114, Math.hypot(fx - strand.cx, fz - strand.cz));
    if (inStrand > 0) H.scene.fog.near = lerp(H.scene.fog.near, 58, inStrand);
    /* Over Patchwork Downs it is the warm gold of a harvest evening, and it begins further off: the hills are open, and the quilt of fields should be seen. */
    var downs = W.ISLES[7], inDowns = title ? 0 : 1 - H.smooth(86, 114, Math.hypot(fx - downs.cx, fz - downs.cz));
    if (inDowns > 0) H.scene.fog.near = lerp(H.scene.fog.near, 66, inDowns);
    /* Over Cairn Moor it is the grey of low cloud with a little heather in it, and it lies closer: there is always some mist on a moor. */
    var moor = W.ISLES[8], inMoor = title ? 0 : 1 - H.smooth(86, 114, Math.hypot(fx - moor.cx, fz - moor.cz));
    if (inMoor > 0) { H.scene.fog.near = lerp(H.scene.fog.near, 40, inMoor); H.scene.fog.far = lerp(H.scene.fog.far, 270, inMoor); }
    H.scene.fog.color.copy(H.fogDusk).lerp(H.fogWood, inWood * 0.7).lerp(H.fogSand, inSand * 0.55).lerp(H.fogJungle, inJungle * 0.72).lerp(H.fogFrost, inFrost * 0.62).lerp(H.fogStrand, inStrand * 0.6).lerp(H.fogDowns, inDowns * 0.55).lerp(H.fogMoor, inMoor * 0.6);
    H.scene.background.copy(H.scene.fog.color);
    H.sun.position.set(fx + 98, fy + 44, fz + 49);
    H.sun.target.position.set(fx, fy, fz);
    H.sun.target.updateMatrixWorld();
    H.moon.position.set(fx - 60, fy + 98, fz - 68);
    H.moon.target.position.set(fx, fy, fz);
    H.moon.target.updateMatrixWorld();
    H.waterTex.offset.set(t * 0.02, t * 0.03);
    if (H.poolTex) H.poolTex.offset.set(t * 0.012, t * 0.02);
    H.lavaTex.offset.set(t * 0.0045, t * 0.003);
    H.lava.material.color.setScalar(0.9 + Math.sin(t * 0.8) * 0.1);
    /* Near the lava, the light from below turns warm. */
    var hot = W.ISLES[1], cam = H.camera.position;
    H.hemi.groundColor.copy(H.hemi.cool).lerp(H.hemi.warm, 1 - H.smooth(110, 170, Math.hypot(fx - hot.cx, fz - hot.cz))).lerp(H.hemi.wood, inWood * 0.6).lerp(H.hemi.sand, inSand * 0.5).lerp(H.hemi.jungle, inJungle * 0.6).lerp(H.hemi.frost, inFrost * 0.55).lerp(H.hemi.strand, inStrand * 0.5).lerp(H.hemi.downs, inDowns * 0.5).lerp(H.hemi.moor, inMoor * 0.5);
    /* Nothing further off than the haze reaches is drawn. (The title screen has thinner haze, and shows everything.) */
    cullT -= dt;
    if (cullT <= 0) {
      cullT = 0.25;
      var reach = title ? 1e9 : 300, away;
      for (i = 0; i < isleGroups.length; i++) {
        away = Math.hypot(cam.x - W.ISLES[i].cx, cam.z - W.ISLES[i].cz);
        isleGroups[i].near.visible = away < 250;
        isleGroups[i].far.visible = H.terrain[i].visible = H.elders[i].group.visible = away < reach + 130;
        if (W.ISLES[i].lava) H.lava.visible = away < reach + 130;
        if (W.ISLES[i].frost) H.ice.visible = away < reach + 130;
      }
      for (i = 0; i < H.bridges.length; i++) { s = H.bridges[i]; s.group.visible = Math.hypot(cam.x - (s.A.x + s.B.x) / 2, cam.z - (s.A.z + s.B.z) / 2) < reach; }
      for (i = 0; i < H.rings.length; i++) { s = H.rings[i]; s.group.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < reach; }
      for (i = 0; i < H.courts.length; i++) { s = H.courts[i]; s.group.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < reach; }
      for (i = 0; i < H.balances.length; i++) { s = H.balances[i]; s.group.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < reach; }
      for (i = 0; i < H.piers.length; i++) { s = H.piers[i]; s.group.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < reach; }
      for (i = 0; i < H.fields.length; i++) { s = H.fields[i]; s.group.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < reach; }
      for (i = 0; i < H.cairnRows.length; i++) { s = H.cairnRows[i]; s.group.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < reach; }
      for (i = 0; i < H.roads.length; i++) { s = H.roads[i]; s.group.visible = !!s.shown && Math.abs(cam.x - (s.A.x + s.B.x) / 2) < reach + s.L / 2; }
      for (i = 0; i < H.stalls.length; i++) { s = H.stalls[i]; s.group.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < reach; }
      for (i = 0; i < H.stones.length; i++) { s = H.stones[i]; s.group.visible = Math.hypot(cam.x - s.x, cam.z - s.z) < reach; }
      for (i = 0; i < H.sparks.length; i++) {
        s = H.sparks[i];
        s.mesh.visible = !s.taken && (!s.road || H.road.up) && Math.hypot(cam.x - s.x, cam.z - s.z) < Math.min(reach, 140);
      }
    }

    for (i = 0; i < H.sparks.length; i++) {
      s = H.sparks[i];
      if (s.taken) continue;
      s.mesh.rotation.y = t * 1.6 + i;
      s.mesh.position.y = s.y + Math.sin(t * 2.2 + i * 1.7) * 0.14;
    }
    for (i = 0; i < H.stones.length; i++) H.stones[i].beam.scale.x = H.stones[i].beam.scale.z = 1 + Math.sin(t * 2 + i) * 0.12;
    for (i = 0; i < H.elders.length; i++) H.elders[i].update(dt, t);

    /* Point lights: the hatchling's ember first, a work light in a den, then whatever glows nearest. */
    frame++;
    if (!title && d && d.group.visible) {
      L[0].position.set(d.pos.x, d.pos.y + 0.3, d.pos.z); L[0].color.setHex(d.fire.light);
      L[0].intensity = 0.85 + Math.sin(t * 9) * 0.06; L[0].distance = 10;
    } else L[0].intensity = 0;
    if (H.workLight) {
      L[1].position.copy(H.workLight); L[1].color.setHex(0xffe6c4); L[1].intensity = 0.42; L[1].distance = 20;
      n = 2;
    }
    for (; n < L.length; n++) {
      best = -1; bd = 1e12;
      for (j = 0; j < src.length; j++) {
        if (src[j].power <= 0 || src[j].used === frame) continue;
        dd = (src[j].x - fx) * (src[j].x - fx) + (src[j].z - fz) * (src[j].z - fz);
        if (dd < bd) { bd = dd; best = j; }
      }
      if (best < 0) { L[n].intensity = 0; continue; }
      s = src[best]; s.used = frame;
      L[n].position.set(s.x, s.y, s.z); L[n].color.setHex(s.color); L[n].intensity = s.power; L[n].distance = s.reach;
    }

    /* Fireflies drift up around the child wherever there is grass. On Cinder Isle it is sparks off the lava, and warm ash. */
    fireT -= dt;
    if (H.mode === 'play' && fireT <= 0) {
      fireT = 0.12;
      var a = Math.random() * H.TAU, r = 2 + Math.random() * 10, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, gy = W.groundAt(x, z);
      if (W.isleOf(x) === 1) {
        if (W.lavaAt(x, z) && gy < W.LAVA_Y) H.fx.emit(x, W.LAVA_Y + 0.1, z, (Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 1.4, (Math.random() - 0.5) * 0.6, Math.random() < 0.5 ? 0xff7a2a : 0xffc24a, 1.2 + Math.random() * 1.2, -0.3);
        else if (gy > 2.2 && Math.random() < 0.5) H.fx.emit(x, gy + 0.3 + Math.random() * 1.6, z, (Math.random() - 0.5) * 0.4, 0.2 + Math.random() * 0.3, (Math.random() - 0.5) * 0.4, 0xff9a5a, 1.8 + Math.random() * 1.4, 0);
      } else if (gy > 2.2) {
        H.fx.emit(x, gy + 0.4 + Math.random() * 1.4, z, (Math.random() - 0.5) * 0.5, 0.12 + Math.random() * 0.2, (Math.random() - 0.5) * 0.5, 0xffe9a0, 2.2 + Math.random() * 1.6, 0);
        /* Lantern Wood is thick with fireflies, and some of them are green. */
        if (W.isleOf(x) === 2) { fireT = 0.06; if (Math.random() < 0.5) H.fx.emit(x + 1.5, gy + 0.5 + Math.random() * 2.6, z - 1.5, (Math.random() - 0.5) * 0.4, 0.1 + Math.random() * 0.2, (Math.random() - 0.5) * 0.4, 0xc8ff9a, 2.6 + Math.random() * 1.8, 0); }
        /* In Jade Jungle bright motes drift down from the canopy: petals, and wings catching the light. */
        if (W.isleOf(x) === 4) { fireT = 0.07; if (Math.random() < 0.6) H.fx.emit(x - 1.5, gy + 2.5 + Math.random() * 3, z + 1.5, (Math.random() - 0.5) * 0.5, -0.25 - Math.random() * 0.2, (Math.random() - 0.5) * 0.5, [0xff9ad0, 0x9af0ff, 0xfff08a][(Math.random() * 3) | 0], 2.8 + Math.random() * 1.6, 0); }
      }
    }
    /* The falls of Parrot Rock: the water runs down the rock, and spray leaps where it lands. */
    H.fallTex.offset.y = (t * 0.9) % 1;
    if (!title && W.isleOf(p.x) === 4 && Math.hypot(p.x - W.POOL.x, p.z - W.POOL.z) < 70) {
      s = H.falls;
      if (Math.random() < dt * 22) H.fx.emit(s.foot.x + (Math.random() - 0.5) * 1.6, s.foot.y, s.foot.z + (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.4, 1.2 + Math.random() * 1.4, (Math.random() - 0.5) * 1.4, 0xe4faff, 0.8, 6);
      if (Math.random() < dt * 6) H.fx.emit(s.top.x + (Math.random() - 0.5) * 0.8, s.top.y, s.top.z + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.5, 0.8 + Math.random() * 0.6, (Math.random() - 0.5) * 0.5, 0xe4faff, 0.7, 5);
    }
    /* Water leaps in the fountain of every court that is whole, while the child is near enough to see it. */
    if (!title && W.isleOf(p.x) === 3) {
      for (i = 0; i < H.courts.length; i++) {
        s = H.courts[i];
        if (s.flowing && Math.random() < dt * 16 && Math.hypot(p.x - s.x, p.z - s.z) < 45) {
          H.fx.emit(s.spout.x, s.spout.y, s.spout.z, (Math.random() - 0.5) * 1.1, 1.6 + Math.random() * 0.9, (Math.random() - 0.5) * 1.1, 0xcff4ff, 0.85, 7);
        }
      }
    }
    /* Steam from the vents and sparks from the Chimney, while the child is on Cinder Isle. */
    if (!title && W.isleOf(p.x) === 1) {
      for (i = 0; i < H.vents.length; i++) {
        s = H.vents[i];
        if (Math.random() < dt * 7) H.fx.emit(s.x + (Math.random() - 0.5) * 0.5, s.y, s.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3, 1.1 + Math.random() * 0.8, (Math.random() - 0.5) * 0.3, 0xcfc6b4, 2.4, -0.15);
      }
      if (Math.random() < dt * 9) H.fx.emit(W.CHIMNEY.x + (Math.random() - 0.5) * 2, H.chimneyTop + 0.3, W.CHIMNEY.z + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 0.8, 1.6 + Math.random() * 1.6, (Math.random() - 0.5) * 0.8, 0xff8a3a, 3, -0.1);
    }
  };
})(window);
