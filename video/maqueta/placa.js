// MODO PLACA de la maqueta 3D (/video-3d): el motor de los estilos de Blender (arquitecto, diorama, papel).
// El mundo no se dibuja aquí: llega ya renderizado por scripts/maqueta_blender.py como #placa, que es
//   · un <video> (assets/placa.mp4) en el render: HyperFrames lo lleva cuadro a cuadro, como cualquier clip de video, o
//   · fotos apiladas (.placa-foto, una por cuadro pedido) en los cuadros sueltos de `maqueta3d.py cuadro`.
// Este archivo solo mueve la capa 2D (capa.js) como función pura de t, igual que motor.js: window.__capa(t, proyectar).
// Las marcas no se proyectan aquí con una cámara: scripts/maqueta3d.py ya calculó dónde cae cada una en cada cuadro de su
// ventana (MAQUETA.anclas: [{n0, p: [[px, py] | null, …]}], con la misma cámara que Blender, comprobada al píxel).
(function () {
  const M = window.MAQUETA, FPS = M.fps, A = M.anclas || [];
  const fotos = [...document.querySelectorAll('.placa-foto')].map((el) => ({ el, n: +el.dataset.n }));
  let cuadro = 0;
  // ANOTACIONES sobre la placa (pulso, medida, etiqueta, reloj): capa.js las dibuja con sus módulos si recibe un «mundo».
  // Aquí no hay motor 3D: MAQUETA.placa_mundo (scripts/maqueta3d.py → mundo_placa) trae la cámara de cada cuadro y la
  // altura del suelo bajo las anclas; `camara` repite `proyector` de maqueta3d.py (la misma cuenta que usa Blender).
  const PM = M.placa_mundo || null, Z = M.zona, RAD = Math.PI / 180;
  function camara(c) {
    const [dist, az, el, fov, x, y, alt, cer] = c, a = az * RAD, e = el * RAD, hd = dist * Math.cos(e);
    const ex = x + Math.sin(a) * hd, ey = y - Math.cos(a) * hd, ez = alt + dist * Math.sin(e);
    let fx = x - ex, fy = y - ey, fz = alt - ez, n = Math.hypot(fx, fy, fz); fx /= n; fy /= n; fz /= n;
    let rx = fy, ry = -fx; n = Math.hypot(rx, ry) || 1e-9; rx /= n; ry /= n;
    const ux = ry * fz, uy = -rx * fz, uz = rx * fy - ry * fx;   // r × f, con rz = 0
    const foco = 1 / Math.tan(fov * RAD / 2), cerca = Math.max(cer, dist * 0.02), W = Z.W, H = Z.H, sube = H / 2 - Z.centro_y;
    return (X, Y, Zm) => { const dx = X - ex, dy = Y - ey, dz = Zm - ez, zc = dx * fx + dy * fy + dz * fz;
      if (zc <= cerca) return null;
      return [((dx * rx + dy * ry) * foco / (W / H * zc) + 1) / 2 * W, (1 - (dx * ux + dy * uy + dz * uz) * foco / zc) / 2 * H - sube]; };
  }
  let camN = -1, camP = null;
  const libre = (x, y, z) => { if (!PM) return null;
    if (camN !== cuadro) { camP = camara(PM.cam[Math.max(0, Math.min(PM.cam.length - 1, cuadro))]); camN = cuadro; }
    return camP(x, y, z); };
  const G = PM && PM.suelo;
  const MUNDO = PM ? {
    ancla(an) { if (an.movil !== undefined) throw new Error("modo placa: un ancla que se mueve no existe en un mundo de Blender");
      return { x: an.x, y: an.y, dx: 1, dy: 0, v: 0, vis: true, lev: an.lev || 0 }; },
    altura(x, y) { if (!G) return 0;
      const fi = Math.max(0, Math.min(G.nx - 1.001, (x - G.x0) / G.dx)), fj = Math.max(0, Math.min(G.ny - 1.001, (y - G.y0) / G.dy));
      const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, k = j * G.nx + i, z = G.z;
      return (z[k] * (1 - u) + z[k + 1] * u) * (1 - v) + (z[k + G.nx] * (1 - u) + z[k + G.nx + 1] * u) * v; },
    metros: (v) => v / PM.unidad_m,
  } : undefined;
  // el cuadro n de la placa está en t = n / fps: la marca i cae en A[i].p[n − n0]; un punto suelto (sin i), con la cámara del cuadro
  const proyectar = (x, y, z, i) => { if (i === undefined) return libre(x, y, z); const a = A[i]; if (!a) return null; const p = a.p[cuadro - a.n0]; return p || null; };
  function renderAt(t) {
    cuadro = Math.round(t * FPS);
    if (fotos.length) {   // cuadros sueltos: se ve la foto del cuadro más cercano
      let mejor = fotos[0];
      for (const f of fotos) if (Math.abs(f.n - cuadro) < Math.abs(mejor.n - cuadro)) mejor = f;
      for (const f of fotos) f.el.style.visibility = f === mejor ? 'visible' : 'hidden';
      cuadro = mejor.n;
    }
    if (window.__capa) window.__capa(t, proyectar, MUNDO);
  }
  // contrato HyperFrames (el mismo que motor.js): listo cuando cargaron las fuentes y las fotos
  window.__hf = window.__hf || {};
  window.__hf.buildReady = window.__hf.buildReady || {};
  window.__hf.buildReady['maqueta'] = (async () => {
    await Promise.all([...(window.__capaFuentes || []).map((f) => document.fonts.load(f)), ...fotos.map((f) => f.el.decode().catch(() => {}))]);
    await document.fonts.ready;
    renderAt(0);
    window.__maquetaLista = true;
  })();
  window.addEventListener('hf-seek', (e) => { if (window.__maquetaLista) renderAt(e.detail.time); });
  window.__renderAt = renderAt;
})();
