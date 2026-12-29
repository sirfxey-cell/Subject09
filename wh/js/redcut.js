/* The red one. Once in a long while the whole view is taken by it, with its sound, for a few seconds, then it is gone.
   Rare on purpose: dark, tense, by yourself, at most about once a quarter hour, and not even every time. */
'use strict';
(() => {
  let vid = null, wired = 0, on = 0;
  const make = () => {
    if (vid) return vid;
    const v = document.createElement('video');
    v.src = 'wh/vid/red.mp4?v=1'; v.loop = true; v.preload = 'auto'; v.muted = false;
    v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    v.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:2px;height:2px;pointer-events:none';
    (document.body || document.documentElement).appendChild(v);
    try { v.load(); } catch (e) {}
    vid = v; return v;
  };
  const wire = v => { if (wired || typeof AU === 'undefined' || !AU.ctx) return; wired = 1; try { const s = AU.ctx.createMediaElementSource(v); const g = AU.ctx.createGain(); g.gain.value = 1; s.connect(g); g.connect(AU.ctx.destination); } catch (e) {} };
  FX.redcut = secs => {
    if (on) return; on = 1; secs = secs || 3.2;
    const v = make(); wire(v);
    try { AU.duck && AU.duck(.12, .12); } catch (e) {}
    let cleaned = 0, mesh = null, el = null;
    const clean = () => {
      if (cleaned) return; cleaned = 1;
      try { v.pause(); v.currentTime = 0; } catch (e) {}
      try { if (el) el.remove(); } catch (e) {}
      try { if (mesh) { N.scene.remove(mesh); mesh.material.map && mesh.material.map.dispose(); mesh.material.dispose(); mesh.geometry.dispose(); } } catch (e) {}
      try { AU.duck && AU.duck(1, .5); } catch (e) {}
      on = 0;
    };
    try {
      if (N.vr) {
        const t = new THREE.VideoTexture(v); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(.64, .69), new THREE.MeshBasicMaterial({ map: t, depthTest: false, depthWrite: false, fog: false }));
        mesh.renderOrder = 996; mesh.frustumCulled = false; N.scene.add(mesh);
        task(secs, () => { if (Me.hq) { mesh.position.copy(V3(0, 0, -.82).applyQuaternion(Me.hq).add(Me.pos)); mesh.quaternion.copy(Me.hq); } return false; }, clean);
      } else {
        el = document.createElement('div');
        el.style.cssText = 'position:fixed;inset:0;z-index:96;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden';
        v.style.cssText = 'width:100%;height:100%;object-fit:cover;image-rendering:pixelated;background:#000';
        el.appendChild(v); (document.body || document.documentElement).appendChild(el);
        setTimeout(clean, secs * 1000);
      }
      const p = v.play(); if (p && p.catch) p.catch(() => { try { v.muted = true; v.play().catch(() => {}); } catch (e) {} });
    } catch (e) { clean(); }
  };
  ev('fx.redone', 'figure', 3, 6, 900, 'one', c => S.go && c.alone && c.T > .28 && N.lightAt(c.p) < .5, c => (Math.random() < .4 ? ['redcut', +rnd(2.8, 3.8).toFixed(2)] : null));
})();
