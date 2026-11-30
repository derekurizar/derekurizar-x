// Evento «sacudircasas» (ficha: sacudircasas.json; reglas: scripts/maqueta_tipos/sacudircasas.py): la sacudida sobre una
// `casaconfinada`, sin mover la cámara (se mueve el suelo, como en `terremoto`):
// - LAS CASAS SE ENCUENTRAN por lo que la pieza dibujó en pie alrededor de los lugares que publica (adobe…, confinada…):
//   los vértices de sus mallas más cerca de cada casa que de otra; su planta (eje, caja y alto) sale de esos vértices.
// - EL ADOBE: grietas oscuras que nacen en lo alto de cada esquina y bajan en diagonal (y una vertical en la esquina), los
//   muros se separan en las esquinas y se abren hacia afuera (vuelcan más los largos, los que cargan el techo); el techo de
//   teja se parte por trozos y cae adentro, tejas que saltan, un montón de escombro y el polvo que sube y queda como bruma.
//   Las otras casas de adobe del alrededor (si la pieza las publica) se agrietan y, según `danos`, también caen.
// - LA CONFINADA: se mece (más arriba que abajo) y queda en pie; su refuerzo (mochetas en las esquinas, soleras al pie, a
//   media altura y en el remate) se enciende en el acento y se mece con ella.
// - LA GENTE: los albañiles de la obra se apartan de la casa hacia la calle (los de la pieza se retiran con ctx.ocultar) y
//   los vecinos salen de las casas a la calle y se quedan mirando. Nadie queda bajo nada.
// - PUBLICA ctx.cuadro.sismo[pieza] = {k, dx, dz, avance, danos} (lo mismo que terremoto) para la pieza que quiera leerlo.
// Seek puro: cada cuadro reescribe los vértices desde la copia del armado; el azar es ctx.hash. Sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI, SOBRE = 0.12;
  const SRGB = "c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));";
  const s3 = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); };
  const cae2 = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v; };          // gravedad: empieza lento, termina rápido

  // las mallas en pie (de cualquier pieza): ni cielo, ni cintas, ni lo instanciado (gente, vehículos), ni puntos
  function candidatas(ctx) {
    const { scene } = ctx, out = [];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.userData.cielo || o.userData.terremoto || o.userData.sacudircasas || o.userData.firme) return;
      const m = o.material, g = o.geometry;
      if (!g || !g.attributes || !g.attributes.position || g.attributes.position.isInterleavedBufferAttribute) return;
      if (Array.isArray(m) || (m && m.uniforms && (m.uniforms.uAncho || m.uniforms.uS))) return;
      out.push(o);
    });
    return out;
  }
  const pct = (arr, p) => { if (!arr.length) return 0; const a = Float64Array.from(arr).sort(); return a[Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1))))]; };

  MAQ.EVENTOS.sacudircasas = {
    orden: 63,
    armar(ctx, lista) {
      const { THREE, scene, hash, tonos, lin, COL, ES, CFG, clamp, malla, sombra } = ctx;
      const U = ctx.metros ? ctx.metros(1) : 1 / (ctx.unidad_m || 1), noche = !!ES.noche;
      const suelo = (x, y) => ctx.altura(x, y);           // con el piso del lote (relieve de la pieza)
      const mallas = candidatas(ctx);
      const base = scene.position.clone();
      const cAc = lin(COL.acento), cAcL = cAc.clone().lerp(tonos.muro, 0.2);
      const cMuro = tonos.muro.clone(), cTecho = tonos.techo.clone(), cSuelo = (tonos.suelo || tonos.muro).clone();
      const cPolvo = cMuro.clone().lerp(cSuelo, 0.4);
      const cGrieta = cMuro.clone().lerp(cSuelo, 0.3).multiplyScalar(noche ? 0.12 : 0.2);
      const V3 = new THREE.Vector3();

      const evs = lista.map((e, ne) => {
        const D = Math.max(3, e.dur || 8), sem = (e.semilla | 0) * 31 + ne * 7;
        const casas = [
          ...(e.adobes || []).map((a, i) => ({ tipo: "a", i, x: a.x, y: a.y, r: a.r, cae: !!a.cae, principal: i === 0 })),
          ...(e.confinadas || []).map((c, i) => ({ tipo: "c", i, x: c.x, y: c.y, r: c.r })),
        ];
        // ---------- los vértices de cada casa (el más cercano de los lugares, dentro de su radio) ----------
        const grupos = [];
        for (const c of casas) { c.px = []; c.py = []; c.ph = []; }
        for (const o of mallas) {
          const P = o.geometry.attributes.position, A = P.array, n = P.count, Mw = o.matrixWorld;
          const ident = Mw.equals(new THREE.Matrix4());
          const idx = [], ca = [], wx = [], wy = [], wz = [];
          for (let j = 0; j < n; j++) {
            if (ident) V3.set(A[j * 3], A[j * 3 + 1], A[j * 3 + 2]); else V3.set(A[j * 3], A[j * 3 + 1], A[j * 3 + 2]).applyMatrix4(Mw);
            const x = V3.x, y = -V3.z;
            let best = -1, bd = Infinity;
            for (let q = 0; q < casas.length; q++) { const d = Math.hypot(x - casas[q].x, y - casas[q].y); if (d < bd) { bd = d; best = q; } }
            if (best < 0 || bd > casas[best].r) continue;
            const h = V3.y - suelo(x, y);
            if (!(h > SOBRE * U) || h > 25 * U) continue;
            idx.push(j); ca.push(best); wx.push(x); wy.push(y); wz.push(V3.y);
            const c = casas[best]; c.px.push(x); c.py.push(y); c.ph.push(h);
          }
          if (!idx.length) continue;
          const C = o.geometry.attributes.color;
          const oc = C && C.itemSize === 3 ? Float32Array.from(idx.flatMap((j) => [C.array[j * 3], C.array[j * 3 + 1], C.array[j * 3 + 2]])) : null;
          grupos.push({ o, P, C: oc ? C : null, ident, inv: ident ? null : Mw.clone().invert(), idx: Int32Array.from(idx), ca: Int16Array.from(ca),
            wx: Float32Array.from(wx), wy: Float32Array.from(wy), wz: Float32Array.from(wz),
            ox: Float32Array.from(idx.map((j) => A[j * 3])), oy: Float32Array.from(idx.map((j) => A[j * 3 + 1])), oz: Float32Array.from(idx.map((j) => A[j * 3 + 2])), oc });
        }
        // ---------- la planta de cada casa: eje (PCA de los muros), caja (percentiles) y alto ----------
        for (const c of casas) {
          const hmax = Math.max(2.2 * U, pct(c.ph, 0.985));
          let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, n = 0;
          for (let q = 0; q < c.px.length; q++) { if (c.ph[q] > 0.6 * hmax) continue; sx += c.px[q]; sy += c.py[q]; n++; }
          const mx = n ? sx / n : c.x, my = n ? sy / n : c.y;
          for (let q = 0; q < c.px.length; q++) { if (c.ph[q] > 0.6 * hmax) continue; const dx = c.px[q] - mx, dy = c.py[q] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
          let th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
          // los muros son ortogonales: el eje más cercano a una cuadrícula del rumbo de la pieza, si está a menos de 12°
          const rb = (e.rumbo || 0) * Math.PI / 180, dq = ((th - rb) % (Math.PI / 2) + Math.PI * 2.5) % (Math.PI / 2) - Math.PI / 4;
          if (Math.abs(dq) < 0.21 || !n) th = th - dq;
          const co = Math.cos(th), si = Math.sin(th), us = [], vs = [];
          for (let q = 0; q < c.px.length; q++) {
            if (c.ph[q] < 0.25 * hmax || c.ph[q] > 0.6 * hmax) continue;
            const dx = c.px[q] - mx, dy = c.py[q] - my; us.push(dx * co + dy * si); vs.push(-dx * si + dy * co);
          }
          let u0 = pct(us, 0.02), u1 = pct(us, 0.98), v0 = pct(vs, 0.02), v1 = pct(vs, 0.98);
          if (!(u1 - u0 > 1.5 * U)) { u0 = -3 * U; u1 = 3 * U; }
          if (!(v1 - v0 > 1.5 * U)) { v0 = -2.5 * U; v1 = 2.5 * U; }
          const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
          Object.assign(c, { co, si, cx: mx + um * co - vm * si, cy: my + um * si + vm * co, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2, hmax,
            hw: c.tipo === "a" ? clamp(0.64 * hmax, 2.0 * U, 3.4 * U) : Math.max(2.2 * U, pct(c.ph, 0.95)) });
          // las paredes largas cargan el techo: vuelcan más
          const largoU = c.hu >= c.hv;
          const hh = (k) => hash(c.i * 131 + (c.tipo === "a" ? 7 : 3), 40 + k + sem);
          if (c.tipo === "a") {
            const fuerte = c.cae ? e.danos : 0.12 * e.danos;
            c.ang = [0, 1, 2, 3].map((f) => {
              const larga = (f < 2) === largoU;   // caras 0-1: v = ±hv (corren a lo largo de u)
              return fuerte * (larga ? 1.05 + 0.35 * hh(f) : 0.28 + 0.2 * hh(f + 4)) * (hh(f + 8) < 0.2 && !c.principal ? 0.3 : 1);
            });
            c.tC = (0.1 + 0.08 * hh(12)) * D;  c.dC = 0.3 * D;            // las grietas
            c.tW = (0.34 + 0.06 * hh(13)) * D; c.dW = (0.22 + 0.06 * hh(14)) * D;   // los muros se abren
            c.tR = (0.4 + 0.06 * hh(15)) * D;  c.dR = 0.17 * D;            // el techo cae
            c.cayendo = c.cae;
          }
          c.L = (u, v) => [c.cx + u * c.co - v * c.si, c.cy + u * c.si + v * c.co];
          c.uv = (x, y) => { const dx = x - c.cx, dy = y - c.cy; return [dx * c.co + dy * c.si, -dx * c.si + dy * c.co]; };
        }
        // solo la casa y su alero (1.2 m alrededor de su caja): un árbol o una carretilla vecinos no se deforman con ella
        for (let gi = grupos.length - 1; gi >= 0; gi--) {
          const g = grupos[gi], keep = [];
          for (let q = 0; q < g.idx.length; q++) {
            const c = casas[g.ca[q]], [u, v] = c.uv(g.wx[q], g.wy[q]);
            if (Math.abs(u) <= c.hu + 1.2 * U && Math.abs(v) <= c.hv + 1.2 * U) keep.push(q);
          }
          if (!keep.length) { grupos.splice(gi, 1); continue; }
          if (keep.length === g.idx.length) continue;
          const F = (a, C) => C.from(keep.map((q) => a[q]));
          g.oc = g.oc ? Float32Array.from(keep.flatMap((q) => [g.oc[q * 3], g.oc[q * 3 + 1], g.oc[q * 3 + 2]])) : null;
          for (const [k, C] of [["idx", Int32Array], ["ca", Int16Array], ["wx", Float32Array], ["wy", Float32Array], ["wz", Float32Array], ["ox", Float32Array], ["oy", Float32Array], ["oz", Float32Array]]) g[k] = F(g[k], C);
        }
        // el temblor: tres senos por eje, fase por semilla (como terremoto)
        const ondas = [0, 1, 2].map((k) => ({ f: [2.4, 3.8, 6.4][k] * (0.9 + 0.2 * hash(k, 50 + sem)), px: TAU * hash(k, 51 + sem), pz: TAU * hash(k, 52 + sem), w: [0.55, 0.32, 0.18][k] }));
        return { e, D, casas, grupos, ondas, sem };
      });

      // ---------- deformar un punto de una casa de adobe (mundo: x, y, h sobre el suelo) en el instante tr ----------
      // devuelve [x, y, h, polvo 0–1]
      const deforma = (c, x, y, h, tr, qh) => {
        if (c.tipo !== "a") return [x, y, h, 0];
        const [u, v] = c.uv(x, y);
        const eC = s3((tr - c.tC) / c.dC), eW = cae2((tr - c.tW - 0.1 * c.dW * qh) / c.dW), eR = c.cayendo ? cae2((tr - c.tR - 0.35 * c.dR * qh) / c.dR) : 0;
        if (eC <= 0) return [x, y, h, 0];
        let uu = u, vv = v, hh = h;
        if (h > c.hw && c.cayendo) {
          // el techo: baja por trozos hasta el montón (adentro), se junta un poco hacia el centro y se ladea
          const dentro = Math.abs(u) < c.hu && Math.abs(v) < c.hv;
          const piso = (dentro ? 0.35 + 0.55 * qh : 0.12 + 0.2 * qh) * U;
          hh = h + (piso - h) * eR * (0.85 + 0.15 * qh);
          uu = u * (1 - 0.14 * eR); vv = v * (1 - 0.2 * eR);
          return [...c.L(uu, vv), hh, eR];
        }
        // un muro: la cara más cercana; se separa en la esquina (eC) y se abre hacia afuera girando sobre su pie (eW)
        const d = [c.hv + v, c.hv - v, c.hu + u, c.hu - u];
        let f = 0; for (let k = 1; k < 4; k++) if (d[k] < d[f]) f = k;
        const nOut = -d[f];                                   // distancia hacia afuera de la cara (adentro: negativa)
        const a = eW * c.ang[f] + eC * 0.025 * (c.cae ? 1 : 0.5), ca = Math.cos(a), sa = Math.sin(a);
        const hm = Math.min(h, c.hw * 1.6);
        let n2 = nOut * ca + hm * sa, h2 = -nOut * sa + hm * ca + (h - hm);
        n2 += eC * 0.05 * U * (h / c.hw);                     // la junta de la esquina se abre
        if (c.cae) h2 *= 1 - 0.32 * eW * Math.pow(Math.min(1, h / c.hw), 2);   // lo alto del muro se desmorona
        h2 = Math.max(0.03 * U, h2);
        const dn = n2 - nOut;
        if (f === 0) vv = v - dn; else if (f === 1) vv = v + dn; else if (f === 2) uu = u - dn; else uu = u + dn;
        return [...c.L(uu, vv), h2, 0.6 * eW * (c.cae ? 1 : 0.4)];
      };

      // ---------- las grietas: cintas oscuras pegadas a la cara (fuera 6 cm), que crecen y giran con su muro ----------
      const grietas = [];
      for (const V of evs) for (const c of V.casas) {
        if (c.tipo !== "a") continue;
        const n = c.principal ? 4 : 2 + Math.round(2 * hash(c.i, 70 + V.sem));
        const caras = [[0, -1], [0, 1], [1, -1], [1, 1]];          // [eje de la cara: 0 v=±hv · 1 u=±hu, signo]
        for (let k = 0; k < 4 && k < n + (c.principal ? 0 : 0); k++) {
          const esqU = k & 1 ? 1 : -1, esqV = k & 2 ? 1 : -1;
          // dos diagonales (una por cada cara de la esquina) y una vertical
          for (const [ej, sg] of caras) {
            if (ej === 0 && sg !== esqV) continue;
            if (ej === 1 && sg !== esqU) continue;
            const largo = ej === 0 ? c.hu : c.hv, sEsq = (ej === 0 ? esqU : esqV) * largo, dir = -Math.sign(sEsq);
            const h = (q) => hash(c.i * 97 + k * 13 + ej * 5, 80 + q + V.sem);
            const pts = [], N = 7;
            let s = sEsq + dir * 0.18 * U, z = c.hw * (0.95 - 0.04 * h(0));
            for (let j = 0; j <= N; j++) {
              pts.push([s, z]);
              s += dir * (0.18 + 0.16 * h(j + 1)) * c.hw * (0.75 + 0.15 * h(20)); z -= c.hw * (0.085 + 0.025 * h(j + 9)) * (j % 2 ? 0.7 : 1.2);
            }
            grietas.push({ V, c, ej, sg, pts, ancho: (c.principal ? 0.16 : 0.12) * U, t0: c.tC + 0.06 * c.dC * h(30), dt: c.dC * (0.75 + 0.2 * h(31)) });
          }
          {
            const h = (q) => hash(c.i * 97 + k * 13, 120 + q + V.sem), pts = [];
            const ej = h(0) < 0.5 ? 0 : 1, sg = ej === 0 ? esqV : esqU, largo = ej === 0 ? c.hu : c.hv, sEsq = (ej === 0 ? esqU : esqV) * largo;
            const dir = -Math.sign(sEsq);
            for (let j = 0; j <= 5; j++) pts.push([sEsq + dir * (0.09 + 0.07 * h(j + 1)) * U, c.hw * (0.97 - 0.12 * j)]);
            grietas.push({ V, c, ej, sg, pts, ancho: 0.13 * U, t0: c.tC, dt: c.dC * 0.6 });
          }
        }
      }
      let mG = null, gG = null;
      if (grietas.length) {
        const acc = malla.nueva();
        for (const g of grietas) {
          g.b = acc.pos.length / 3;
          for (let j = 0; j < g.pts.length; j++) {
            for (let s = 0; s < 2; s++) { acc.pos.push(0, 0, 0); acc.col.push(cGrieta.r, cGrieta.g, cGrieta.b); }
            if (j) { const q = g.b + 2 * j; acc.idx.push(q - 2, q - 1, q, q - 1, q + 1, q); }
          }
        }
        gG = malla.geometria(acc);
        mG = new THREE.Mesh(gG, malla.material({ desfase: 4 }));
        mG.frustumCulled = false; mG.renderOrder = 4; mG.userData.sacudircasas = true; scene.add(mG);
      }

      // ---------- el refuerzo de la confinada en el acento: mochetas en las esquinas y soleras al pie, media altura y remate ----------
      const refuerzos = [];
      for (const V of evs) for (const c of V.casas) {
        if (c.tipo !== "c" || !V.e.acento) continue;
        const acc = malla.nueva(), loc = [], m = 0.05 * U, w = 0.22 * U;
        const caja = (ua, ub, va, vb, ha, hb) => {
          const P = (u, v, h) => { loc.push([u, v, h]); acc.pos.push(0, 0, 0); };
          const cara = (Q, nx, ny, nz, col) => { const k = 0.6 + 0.4 * sombra(nx, ny, nz), q = acc.pos.length / 3;
            for (const p of Q) { P(...p); acc.col.push(col.r * k, col.g * k, col.b * k); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); };
          cara([[ua, va, hb], [ub, va, hb], [ub, vb, hb], [ua, vb, hb]], 0, 1, 0, cAcL);
          cara([[ua, va, ha], [ub, va, ha], [ub, va, hb], [ua, va, hb]], 0, 0, 1, cAc);
          cara([[ua, vb, ha], [ub, vb, ha], [ub, vb, hb], [ua, vb, hb]], 0, 0, -1, cAc);
          cara([[ua, va, ha], [ua, vb, ha], [ua, vb, hb], [ua, va, hb]], -1, 0, 0, cAc);
          cara([[ub, va, ha], [ub, vb, ha], [ub, vb, hb], [ub, va, hb]], 1, 0, 0, cAc);
        };
        const HU = c.hu + m, HV = c.hv + m, H = c.hw;
        for (const su of [-1, 1]) for (const sv of [-1, 1]) caja(su * HU - w / 2, su * HU + w / 2, sv * HV - w / 2, sv * HV + w / 2, 0.02 * U, H);
        for (const [ha, hb] of [[0.02 * U, 0.24 * U], [0.5 * H - 0.1 * U, 0.5 * H + 0.1 * U], [H - 0.22 * U, H + 0.01 * U]]) {
          caja(-HU, HU, -HV - w / 4, -HV + w / 4, ha, hb); caja(-HU, HU, HV - w / 4, HV + w / 4, ha, hb);
          caja(-HU - w / 4, -HU + w / 4, -HV, HV, ha, hb); caja(HU - w / 4, HU + w / 4, -HV, HV, ha, hb);
        }
        const mat = malla.material({ alfa: 0.92, desfase: 5 });
        if (mat.uniforms.uBrillo) mat.uniforms.uBrillo.value = noche ? 1.5 : 1.12;
        const mesh = new THREE.Mesh(malla.geometria(acc), mat);
        mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.visible = false; mesh.userData.sacudircasas = true; scene.add(mesh);
        refuerzos.push({ V, c, mesh, loc });
      }

      // ---------- lo que cae: tejas y trozos de adobe (instanciado, con la luz del estilo) y el montón ----------
      const az = (CFG.luz && CFG.luz.azimut || 135) * Math.PI / 180, el = (CFG.luz && CFG.luz.elevacion || 45) * Math.PI / 180;
      const uLuz = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
      const matT = new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uLuz: { value: uLuz }, uModo: { value: ES.modo || 0 } },
        vertexShader: `attribute vec3 color; uniform vec3 uLuz; uniform float uModo; varying vec3 vCol, vPos;
          void main(){ mat4 im = mat4(1.0);
          #ifdef USE_INSTANCING
            im = instanceMatrix;
          #endif
            vec4 w = modelMatrix * im * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix * im) * normal); float lam = max(0.0, dot(n, uLuz));
            float s = (uModo > 1.5 && uModo < 2.5) ? (lam < 0.22 ? 0.62 : (lam < 0.62 ? 0.82 : 1.0)) : 0.5 + 0.62 * lam;
            vec3 c = color;
          #ifdef USE_INSTANCING_COLOR
            c *= instanceColor;
          #endif
            vCol = c * s; vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: ctx.GLSL_COMUN + "varying vec3 vCol, vPos; void main(){ gl_FragColor = vec4(salida(niebla(vCol, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      const blanca = (geo) => { const g = geo.toNonIndexed(); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
      const trozos = [], montones = [];
      for (const V of evs) for (const c of V.casas) {
        if (c.tipo !== "a" || !c.cayendo) continue;
        const N = c.principal ? 90 : 36;
        for (let j = 0; j < N; j++) {
          const h = (q) => hash(c.i * 1013 + j * 7 + V.sem, 200 + q);
          const teja = h(0) < 0.62;
          const u = (h(1) * 2 - 1) * (c.hu + 0.5 * U), v = (h(2) * 2 - 1) * (c.hv + 0.5 * U);
          const [x0, y0] = c.L(u, v), z0 = suelo(x0, y0) + c.hw + (c.hmax - c.hw) * (1 - Math.max(Math.abs(u) / (c.hu + 0.5 * U), Math.abs(v) / (c.hv + 0.5 * U))) * 0.9;
          const borde = Math.max(Math.abs(u) / c.hu, Math.abs(v) / c.hv) > 0.8;
          const an = Math.atan2(c.L(u, v)[1] - c.cy, c.L(u, v)[0] - c.cx) + (h(3) - 0.5) * 1.4;
          const vo = (borde ? 1.2 + 2.2 * h(4) : 0.2 + 0.6 * h(4)) * U, vz0 = (0.3 + 1.2 * h(5)) * U, gr = 9.8 * U;
          const ts = V.e.t + c.tR + 0.6 * c.dR * h(6);
          let tl = (vz0 + Math.sqrt(vz0 * vz0 + 2 * gr * Math.max(0.2 * U, z0 - suelo(x0, y0)))) / gr;
          const xl = x0 + Math.cos(an) * vo * tl, yl = y0 + Math.sin(an) * vo * tl;
          const [ul, vl] = c.uv(xl, yl), dentro = Math.abs(ul) < c.hu && Math.abs(vl) < c.hv;
          const sx = (teja ? 0.48 : 0.3 + 0.25 * h(7)) * U, sy = (teja ? 0.07 : 0.18 + 0.12 * h(8)) * U, sz = (teja ? 0.24 : 0.2 + 0.15 * h(9)) * U;
          const zl = suelo(xl, yl) + (dentro ? (0.35 + 0.3 * h(10)) * U : 0) + sy * 0.5;
          tl = (vz0 + Math.sqrt(vz0 * vz0 + 2 * gr * Math.max(0.05 * U, z0 - zl))) / gr;
          const col = (teja ? cTecho.clone() : cMuro.clone()).multiplyScalar(0.75 + 0.35 * h(11)).lerp(cPolvo, 0.12 + 0.2 * h(12));
          trozos.push({ x0, y0, z0, vx: Math.cos(an) * vo, vy: Math.sin(an) * vo, vz0, gr, ts, tl, zl, sx, sy, sz, col,
            ax: new THREE.Vector3(h(13) - 0.5, h(14) - 0.5, h(15) - 0.5).normalize(), w: (3 + 6 * h(16)) * (h(17) < 0.5 ? 1 : -1), yaw: TAU * h(18) });
        }
        const g0 = suelo(c.cx, c.cy);
        for (let j = 0; j < (c.principal ? 5 : 2); j++) {
          const h = (q) => hash(c.i * 41 + j * 3 + V.sem, 260 + q);
          const [mx, my] = c.L((h(0) - 0.5) * c.hu * 1.1, (h(1) - 0.5) * c.hv * 1.1);
          montones.push({ V, c, x: mx, y: my, g: g0, R: (0.55 + 0.25 * h(2)) * Math.min(c.hu, c.hv) * 1.1, H: (0.5 + 0.35 * h(3)) * U, yaw: TAU * h(4), d: 0.3 * h(5),
            col: (j % 2 ? cTecho.clone().lerp(cMuro, 0.5) : cMuro.clone()).multiplyScalar(0.7 + 0.15 * h(6)).lerp(cPolvo, 0.3) });
        }
      }
      const cero = new THREE.Matrix4().makeScale(0, 0, 0);
      const mkIM = (geo, n, orden) => { const m = new THREE.InstancedMesh(blanca(geo), matT, Math.max(1, n)); m.frustumCulled = false; m.renderOrder = orden; m.userData.sacudircasas = true; scene.add(m);
        for (let i = 0; i < m.count; i++) m.setMatrixAt(i, cero); return m; };
      const imT = mkIM(new THREE.BoxGeometry(1, 1, 1), trozos.length, 3);
      trozos.forEach((q, i) => imT.setColorAt(i, q.col));
      const imM = mkIM(new THREE.IcosahedronGeometry(1, 1), montones.length, 2);
      montones.forEach((m, i) => imM.setColorAt(i, m.col));
      for (const m of [imT, imM]) if (m.instanceColor) m.instanceColor.needsUpdate = true;

      // ---------- el polvo: bocanadas de las esquinas al agrietarse y del techo al caer (posición y tamaño en el shader) ----------
      const puf = [];
      for (const V of evs) {
        if (!V.e.polvo) continue;
        for (const c of V.casas) {
          if (c.tipo !== "a") continue;
          for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) {      // las esquinas que se abren
            const h = (q) => hash(c.i * 59 + k * 11 + j * 3 + V.sem, 300 + q), [x, y] = c.L((k & 1 ? 1 : -1) * c.hu, (k & 2 ? 1 : -1) * c.hv), an = TAU * h(0);
            puf.push([x, suelo(x, y) + c.hw * (0.3 + 0.6 * h(1)), y, V.e.t + c.tC + c.dC * (0.3 + 0.6 * h(2)), 0.6 * U, h(3), 0.3 * h(4), Math.cos(an), Math.sin(an)]);
          }
          if (!c.cayendo) continue;
          const N = c.principal ? 46 : 18;
          for (let j = 0; j < N; j++) {
            const h = (q) => hash(c.i * 71 + j * 5 + V.sem, 340 + q), an = TAU * h(0);
            const [x, y] = c.L((h(1) * 2 - 1) * c.hu * 1.15, (h(2) * 2 - 1) * c.hv * 1.15);
            puf.push([x, suelo(x, y), y, V.e.t + c.tR + c.dR * (0.3 + 1.1 * h(3)), c.hmax * (0.8 + 0.5 * h(4)), h(5), h(6), Math.cos(an), Math.sin(an)]);
          }
        }
      }
      const uTs = { value: 0 }, uPx = { value: 1 };
      let polvo = null;
      if (puf.length) {
        const g = new THREE.BufferGeometry(), P = new Float32Array(puf.length * 3), A = new Float32Array(puf.length * 4), Dd = new Float32Array(puf.length * 2);
        puf.forEach((q, i) => { P.set([q[0], q[1], -q[2]], i * 3); A.set([q[3], q[4], q[5], q[6]], i * 4); Dd.set([q[7], -q[8]], i * 2); });
        g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aP", new THREE.BufferAttribute(A, 4)); g.setAttribute("aD", new THREE.BufferAttribute(Dd, 2));
        const vi = TAU * hash(lista.length, 370);
        const cP = cPolvo.clone().lerp(cSuelo, 0.2).multiplyScalar(noche ? 0.45 : 1.1), cP2 = cP.clone().multiplyScalar(noche ? 0.75 : 0.8);
        polvo = new THREE.ShaderMaterial({ uniforms: { uTs, uPx, uU: { value: U }, uV: { value: new THREE.Vector2(Math.cos(vi), -Math.sin(vi)) }, cA: { value: cP }, cB: { value: cP2 }, uK: { value: noche ? 0.7 : 0.92 } },
          transparent: true, depthWrite: false, depthTest: true,
          vertexShader: `uniform float uTs, uPx, uU; uniform vec2 uV; attribute vec4 aP; attribute vec2 aD; varying float vA, vS;
            void main(){ float a = uTs - aP.x; vS = aP.z;
              if (a < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
              float hm = aP.y, e1 = 1.0 - exp(-a / 1.4), e2 = 1.0 - exp(-a / 1.2);
              float sube = e1 * hm * (0.5 + 0.6 * aP.z) + a * 0.25 * uU;
              float abre = e2 * (1.2 + 3.5 * aP.w) * uU;
              vec3 p = position + vec3(aD.x * abre + uV.x * a * 0.4 * uU, sube, aD.y * abre + uV.y * a * 0.4 * uU);
              vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
              float tam = (1.6 + 5.5 * (1.0 - exp(-a / 1.7))) * uU * (0.65 + 0.6 * aP.z) * sqrt(clamp(hm / (3.0 * uU), 0.35, 2.0));
              gl_PointSize = clamp(tam * uPx / max(1e-3, -mv.z), 1.0, 520.0);
              vA = smoothstep(0.0, 0.25, a) * (0.7 * exp(-a / 3.6) + 0.14 * exp(-a / 16.0)); }`,
          fragmentShader: `uniform vec3 cA, cB; uniform float uK; varying float vA, vS;
            void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0; if (r > 1.0) discard;
              float a = uK * vA * exp(-r * r * 2.6) * (0.85 + 0.15 * sin(vS * 40.0 + d.x * 9.0 + d.y * 7.0)); if (a < 0.004) discard;
              vec3 c = mix(cB, cA, clamp(0.5 - d.y * 1.2, 0.0, 1.0)); ${SRGB} gl_FragColor = vec4(c, a); }` });
        const m = new THREE.Points(g, polvo); m.frustumCulled = false; m.renderOrder = 9; m.userData.sacudircasas = true; scene.add(m);
      }

      // ---------- la gente: albañiles que se apartan de la obra y vecinos que salen a la calle ----------
      const gente = [];
      for (const V of evs) {
        const e = V.e, cl = e.calle, prin = V.casas.find((c) => c.tipo === "a") || V.casas[0];
        const salida = (c) => {      // la cara de la casa que da a la calle
          const [u, v] = c.uv(cl.x, cl.y), f = Math.abs(u) / (c.hu || 1) > Math.abs(v) / (c.hv || 1);
          return f ? c.L(Math.sign(u) * (c.hu + 0.9 * U), 0) : c.L(0, Math.sign(v) * (c.hv + 0.9 * U));
        };
        // la calle corre de lado a lado frente al lote: a lo largo del eje de la casa principal más paralelo a la cara
        const [pu, pv] = prin.uv(cl.x, cl.y), calleU = Math.abs(pv) / (prin.hv || 1) >= Math.abs(pu) / (prin.hu || 1);
        const dcx = calleU ? prin.co : -prin.si, dcy = calleU ? prin.si : prin.co;
        const conf = V.casas.filter((c) => c.tipo === "c");
        const nA = Math.min(6, e.albaniles | 0);
        for (let i = 0; i < nA && conf.length; i++) {
          const c = conf[i % conf.length], h = (q) => hash(i * 37 + V.sem, 400 + q);
          const [sx, sy] = salida(c), lado = (i % 2 ? 1 : -1) * (0.6 + 0.9 * h(0)) * Math.max(c.hu, c.hv);
          const x0 = sx + dcx * lado * 0.6, y0 = sy + dcy * lado * 0.6;
          const x1 = cl.x + dcx * (lado * 1.4 + (h(1) - 0.5) * 3 * U) + (h(2) - 0.5) * 1.5 * U, y1 = cl.y + dcy * (lado * 1.4 + (h(1) - 0.5) * 3 * U) + (h(3) - 0.5) * 1.5 * U;
          gente.push({ V, x0, y0, x1, y1, tc: e.t + 0.12 * V.D + 0.12 * V.D * h(4), vc: (2.4 + 1.2 * h(5)) * U, aparece: e.t - 999, mira: prin, zona: c });
        }
        // los vecinos salen de las casas del otro lado de la calle y de las de los lados (nunca de la de adobe que cae)
        const nl = Math.hypot(cl.x - prin.cx, cl.y - prin.cy) || 1, nx = (cl.x - prin.cx) / nl, ny = (cl.y - prin.cy) / nl;
        for (let i = 0; i < Math.min(20, e.personas | 0); i++) {
          const h = (q) => hash(i * 53 + V.sem, 450 + q);
          const reparto = ((i + 0.5) / Math.max(1, e.personas) - 0.5) * 22 * U;
          const fondo = (5 + 3 * h(0)) * U, along0 = reparto * 1.35 + (h(5) - 0.5) * 3 * U;
          const x0 = cl.x + dcx * along0 + nx * fondo, y0 = cl.y + dcy * along0 + ny * fondo;
          const x1 = cl.x + dcx * reparto + nx * (h(1) - 0.3) * 2.4 * U, y1 = cl.y + dcy * reparto + ny * (h(2) - 0.3) * 2.4 * U;
          const tc = e.t + (0.22 + 0.4 * h(3)) * V.D;
          gente.push({ V, x0, y0, x1, y1, tc, vc: (2.2 + 1.4 * h(4)) * U, aparece: tc - 0.25, mira: prin });
        }
      }
      const flP = gente.length ? ctx.flota("persona", gente.length, { tamano: 1, orden: 6, semilla: 23 }) : null;
      const uPxV = () => ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
      return { scene, base, evs, deforma, grietas, mG, gG, refuerzos, trozos, imT, montones, imM, polvo, uTs, uPx, uPxV, gente, flP, cero, activos: [], sucio: new Set(), cPolvo, suelo, U };
    },

    inicio(t, st) {
      if (!st) return;
      st.scene.position.copy(st.base);
      st.activos.length = 0;
    },

    aplicar(t, e, ctx, st) {
      if (!st) return;
      const V = st.evs.find((v) => v.e === e) || st.evs.find((v) => v.e.t === e.t && v.e.pieza === e.pieza);
      if (!V || t < e.t) return;
      const { suave, clamp } = ctx, tr = t - e.t, D = V.D, U = st.U;
      // la envolvente: sube, se sostiene y se apaga hacia el final de `dur`
      const env = clamp(e.intensidad, 0, 1) * suave(0, Math.max(0.3, 0.07 * D), tr) * (1 - suave(0.62 * D, 0.95 * D, tr));
      const dist = (ctx.cuadro && ctx.cuadro.dist) || 60 * U, amp = env * clamp(0.0035 * dist, 0.035 * U, 0.6 * U);
      let sx = 0, sz = 0, sy = 0;
      for (const o of V.ondas) { sx += o.w * Math.sin(TAU * o.f * tr + o.px); sz += o.w * Math.sin(TAU * o.f * 1.07 * tr + o.pz); sy += o.w * Math.sin(TAU * o.f * 1.3 * tr + o.px + o.pz); }
      const dx = amp * sx, dz = amp * sz;
      ctx.scene.position.x += dx; ctx.scene.position.z += dz; ctx.scene.position.y += 0.2 * amp * sy;
      st.activos.push({ V, tr, env, dx, dz });
      // los albañiles de la pieza se retiran de la obra (los de este evento salen de ahí mismo)
      for (const p of st.gente) if (p.V === V && p.zona) ctx.ocultar(e.pieza, { x: p.zona.cx, y: p.zona.cy, r: Math.max(p.zona.hu, p.zona.hv) + 3 * U }, 1);
      ctx.cuadro.sismo = ctx.cuadro.sismo || {};
      ctx.cuadro.sismo[e.pieza] = { k: env, dx, dz: -dz, avance: clamp(tr / D, 0, 1), danos: e.danos };
    },

    en(t, st, ctx) {
      if (!st) return;
      const { THREE, clamp } = ctx, U = st.U;
      const M4 = st.M4 || (st.M4 = new THREE.Matrix4()), Q = st.Q || (st.Q = new THREE.Quaternion()), Q2 = st.Q2 || (st.Q2 = new THREE.Quaternion()),
        P = st.P || (st.P = new THREE.Vector3()), S = st.S || (st.S = new THREE.Vector3()), Yv = st.Yv || (st.Yv = new THREE.Vector3(0, 1, 0));
      const hq = (x, z) => ctx.hash(Math.round(x / (0.9 * U)) * 7919 + Math.round(z / (0.9 * U)) * 104729, 31);
      for (const V of st.evs) {
        const A = st.activos.find((a) => a.V === V), tr = A ? A.tr : -1;
        // ---------- las casas: desde la copia ----------
        for (const g of V.grupos) {
          if (!A && !st.sucio.has(g)) continue;
          const PA = g.P.array, CA = g.C ? g.C.array : null;
          for (let q = 0; q < g.idx.length; q++) {
            const j = g.idx[q];
            if (!A) {
              PA[j * 3] = g.ox[q]; PA[j * 3 + 1] = g.oy[q]; PA[j * 3 + 2] = g.oz[q];
              if (CA) { CA[j * 3] = g.oc[q * 3]; CA[j * 3 + 1] = g.oc[q * 3 + 1]; CA[j * 3 + 2] = g.oc[q * 3 + 2]; }
              continue;
            }
            const c = V.casas[g.ca[q]], x = g.wx[q], y = g.wy[q], s0 = st.suelo(x, y), h = g.wz[q] - s0;
            let [x2, y2, h2, k] = st.deforma(c, x, y, h, tr, hq(x, g.wz[q] + 0.37 * y));
            // se mece: lo alto contra el suelo que se mueve (la confinada se mece entera y queda)
            const f = Math.pow(clamp(h2 / c.hmax, 0, 1), 1.3) * (c.tipo === "c" ? 1.1 : 0.8);
            x2 -= A.dx * f; const zw = -y2 + A.dz * f;
            let X = x2, Y = st.suelo(x2, y2) + h2, Z = zw;
            if (!g.ident) { P.set(X, Y, Z).applyMatrix4(g.inv); X = P.x; Y = P.y; Z = P.z; }
            PA[j * 3] = X; PA[j * 3 + 1] = Y; PA[j * 3 + 2] = Z;
            if (CA) { const cp = st.cPolvo, kk = 0.45 * k; CA[j * 3] = g.oc[q * 3] + (cp.r - g.oc[q * 3]) * kk; CA[j * 3 + 1] = g.oc[q * 3 + 1] + (cp.g - g.oc[q * 3 + 1]) * kk; CA[j * 3 + 2] = g.oc[q * 3 + 2] + (cp.b - g.oc[q * 3 + 2]) * kk; }
          }
          g.P.needsUpdate = true; if (g.C) g.C.needsUpdate = true;
          if (A) st.sucio.add(g); else st.sucio.delete(g);
        }
        // ---------- el refuerzo en el acento ----------
        for (const R of st.refuerzos) {
          if (R.V !== V) continue;
          const k = A ? ctx.suave(0.06 * V.D, 0.2 * V.D, tr) : 0;
          R.mesh.visible = k > 0.01;
          if (!R.mesh.visible) continue;
          R.mesh.material.uniforms.uAlfa.value = 0.92 * k;
          const PA = R.mesh.geometry.attributes.position.array, c = R.c;
          R.loc.forEach((p, i) => {
            const [x, y] = c.L(p[0], p[1]), f = Math.pow(clamp(p[2] / c.hmax, 0, 1), 1.3) * 1.1;
            PA[i * 3] = x - A.dx * f; PA[i * 3 + 1] = st.suelo(x, y) + p[2]; PA[i * 3 + 2] = -y + A.dz * f;
          });
          R.mesh.geometry.attributes.position.needsUpdate = true;
        }
      }
      // ---------- las grietas: crecen desde lo alto de la esquina y siguen a su muro ----------
      if (st.mG) {
        const PA = st.gG.attributes.position.array;
        for (const G of st.grietas) {
          const A = st.activos.find((a) => a.V === G.V), c = G.c, N = G.pts.length;
          const pr = A ? clamp((A.tr - G.t0) / G.dt, 0, 1) : 0, lim = pr * (N - 1);
          for (let j = 0; j < N; j++) {
            let s, z;
            const jj = Math.min(j, lim), j0 = Math.floor(jj), fr = jj - j0, a = G.pts[j0], b = G.pts[Math.min(N - 1, j0 + 1)];
            s = a[0] + (b[0] - a[0]) * fr; z = a[1] + (b[1] - a[1]) * fr;
            const pa = G.pts[Math.max(0, j - 1)], pb = G.pts[Math.min(N - 1, j + 1)], ls = pb[0] - pa[0], lz = pb[1] - pa[1], L = Math.hypot(ls, lz) || 1;
            const w = pr > 0 ? G.ancho * (1 - 0.6 * j / (N - 1)) * 0.5 : 0, ns = -lz / L * w, nz = ls / L * w;
            for (let sd = 0; sd < 2; sd++) {
              const ss = s + (sd ? ns : -ns), zz = z + (sd ? nz : -nz), o = 0.07 * U;
              const u = G.ej === 0 ? ss : G.sg * (c.hu + o), v = G.ej === 0 ? G.sg * (c.hv + o) : ss;
              const [x, y] = c.L(u, v);
              let X = x, Y = y, H = zz;
              if (A) { const d = st.deforma(c, x, y, Math.min(zz, c.hw * 0.999), A.tr, 0.5); X = d[0]; Y = d[1]; H = d[2]; const f = Math.pow(clamp(H / c.hmax, 0, 1), 1.3) * 0.8; X -= A.dx * f; Y -= A.dz * f; }
              const i = G.b + 2 * j + sd;
              PA[i * 3] = X; PA[i * 3 + 1] = st.suelo(X, Y) + H; PA[i * 3 + 2] = -Y;
            }
          }
        }
        st.gG.attributes.position.needsUpdate = true;
      }
      // ---------- las tejas y los trozos: caen con gravedad y se quedan ----------
      st.trozos.forEach((q, i) => {
        const a = t - q.ts;
        if (a < 0) { st.imT.setMatrixAt(i, st.cero); return; }
        const tau = Math.min(a, q.tl), cae = a < q.tl;
        P.set(q.x0 + q.vx * tau, cae ? q.z0 + q.vz0 * tau - 0.5 * q.gr * tau * tau : q.zl, -(q.y0 + q.vy * tau));
        Q.setFromAxisAngle(Yv, q.yaw);
        if (cae) { Q2.setFromAxisAngle(q.ax, q.w * tau); Q.multiply(Q2); }
        S.set(q.sx, q.sy, q.sz); M4.compose(P, Q, S); st.imT.setMatrixAt(i, M4);
      });
      st.imT.instanceMatrix.needsUpdate = true;
      // ---------- el montón de escombro: crece con la caída del techo ----------
      st.montones.forEach((m, i) => {
        const e = s3((t - m.V.e.t - m.c.tR - m.d * m.c.dR) / (m.c.dR * 1.4));
        if (e <= 0) { st.imM.setMatrixAt(i, st.cero); return; }
        P.set(m.x, m.g - 0.1 * m.H, -m.y); Q.setFromAxisAngle(Yv, m.yaw); S.set(m.R * (0.6 + 0.4 * e), m.H * e, m.R * (0.6 + 0.4 * e) * 0.8);
        M4.compose(P, Q, S); st.imM.setMatrixAt(i, M4);
      });
      st.imM.instanceMatrix.needsUpdate = true;
      if (st.polvo) { st.uTs.value = t; st.uPx.value = st.uPxV(); }
      // ---------- la gente ----------
      if (st.flP) {
        st.gente.forEach((p, i) => {
          let x = p.x0, y = p.y0, dx, dy, vel = 0, k = 1;
          const L = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) || 1e-6, T = L / p.vc;
          if (t < p.aparece) k = 0;
          else if (t < p.tc) { k = s3((t - p.aparece) / 0.25); dx = (p.x1 - p.x0) / L; dy = (p.y1 - p.y0) / L; }
          else {
            const u = Math.min(1, (t - p.tc) / T);
            x = p.x0 + (p.x1 - p.x0) * u; y = p.y0 + (p.y1 - p.y0) * u;
            if (u < 1) { dx = (p.x1 - p.x0) / L; dy = (p.y1 - p.y0) / L; vel = p.vc / U; }
            else { const mx = p.mira.cx - x, my = p.mira.cy - y, ml = Math.hypot(mx, my) || 1; dx = mx / ml; dy = my / ml; }
          }
          if (dx === undefined) { dx = 1; dy = 0; }
          if (p.zona && t < p.tc) {   // el albañil sigue en su sitio hasta que el temblor arranca (antes del evento: no se ve; la pieza tiene los suyos)
            k = t >= p.V.e.t ? 1 : 0;
          }
          st.flP.poner(i, x, y, dx, dy, k, 0, vel);
        });
        st.flP.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
