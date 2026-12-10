// Pieza «zonabaja» (ficha: zonabaja.json; reglas: scripts/maqueta_tipos/zonabaja.py): un escenario completo de una zona
// baja de cerca (`tamano` × `tamano` m, ≈ 200 × 200), centrado en `lugar` y orientado por `rumbo` (u: hacia donde sube la
// ladera; v: a lo largo). Genérico salvo lo que la referencia verificó:
// - LA LADERA EMPINADA Y ROCOSA con su BARRANCO (desnivel ilustrativo, `desnivel_m`), cubierta por un PARCHE DE BOSQUE
//   DENSO y bien conservado (nunca degradado): árboles de copa ancha, rocas que asoman, la roca en lo más empinado.
// - EL ÁRBOL DE LA RAMA: al pie del parche, de copa ancha, con una rama despejada a 6.5 m que apunta a los campos
//   (lugar «rama», con su `lev`: ahí se posa un ave con `pose_param {tronco: 0}`).
// - PARCELAS genéricas en mosaico con SETOS (cultivo en hileras, tierra arada o pasto; ningún cultivo con nombre).
// - LA FINCA DE HELECHO (`helecho`): hileras bajas de follaje verde y unos árboles ralos de sombra (sin mallas ni surcos).
// - UN CAMINO genérico (firme neutro, sin pintura ni guardavía) con pocos vehículos (`vehiculos`) y CASAS genéricas
//   (`casas`) a sus lados: zócalo, paredes, techo de dos aguas, puerta y ventanas que de noche se encienden.
// Lo que se mueve: las copas, los setos y el helecho se mecen con el viento; los vehículos van y vienen por el camino
// (posición = función de t; de noche con faros). Sin colores escritos, sin texto. Seek puro: todo se arma una vez.
// Publica (zonabaja.py): sus lugares rama, parche, camino y finca-helecho; su camino «<id>.camino»; su relieve.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  const H_RAMA = 6.5, L_RAMA = 4.6, SUBE_RAMA = 0.4, F_RAMA = 0.72, R_RAMA = 0.13;     // los mismos de zonabaja.py
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  // la disposición y el relieve en metros locales (u, v): la MISMA cuenta de zonabaja.py
  const plano = (T, D, semilla) => {
    const half = T / 2, ph = ((semilla * 0.6180339887) % 1) * TAU, U0 = 0.06 * T, U1 = 0.47 * T;
    const uc = (v) => -0.30 * T + 0.035 * T * Math.sin(v / (0.22 * T) + ph);              // el eje del camino
    const vb = (u) => 0.14 * T + 4 * Math.sin(u / 15 + ph);                                  // el fondo del barranco
    const alto = (u, v) => {
      let h = 0.6 * Math.sin(u / 23 + ph) * Math.sin(v / 31 + 2 * ph) + 0.35 * Math.sin(u / 9.7 + v / 13.1 + ph);
      h *= liso(4, 10, Math.abs(u - uc(v)));
      h += D * liso(U0, U1, u);
      h += (1.6 * Math.sin(v / 7.3 + u / 11 + ph) + 1.1 * Math.sin(v / 3.1 - u / 5.3 + 2 * ph)) * liso(U0, U0 + 12, u) * (1 - 0.5 * liso(U1 - 6, U1, u));
      const w = Math.max(0, 1 - Math.abs(v - vb(u)) / 14);
      h -= 10 * liso(U0, U0 + 30, u) * Math.pow(w, 1.6);
      return h;
    };
    const AR = [U0 + 4, -0.05 * T], rn = Math.hypot(0.92, 0.38), RD = [-0.92 / rn, -0.38 / rn];
    return { half, ph, U0, U1, uc, vb, alto, AR, RD };
  };
  MAQ.ZONABAJA = { plano, H_RAMA, L_RAMA, SUBE_RAMA, F_RAMA, R_RAMA, piezas: {} };

  MAQ.PIEZAS.zonabaja = {
    orden: 6,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp, uComun, GLSL_COMUN } = ctx;
      const noche = !!ES.noche, oscura = ES.modo === 1, dia = !!ES.dia, M = metros(1);
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      // ---- la vegetación: color por vértice que se mece con el viento según aMece (0 en la base)
      const VMECE = " vec4 w = modelMatrix * vec4(P, 1.0); float f = aMece * uMece;" +
        " w.x += f * (sin(uT * 0.7 + w.x * 0.08 + w.z * 0.05) + 0.4 * sin(uT * 1.9 + w.z * 0.21));" +
        " w.z += f * 0.6 * sin(uT * 0.95 + w.x * 0.06 + 1.3); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
      const matVeg = (mece) => new THREE.ShaderMaterial({
        uniforms: { ...uComun(), uBrillo: { value: 1 }, uMece: { value: mece } }, side: THREE.DoubleSide,
        vertexShader: "attribute vec3 color; attribute float aMece; uniform float uT, uMece; varying vec3 vCol, vPos;" +
          "void main(){ vCol = color; vec3 P = position;" + VMECE,
        fragmentShader: GLSL_COMUN + "uniform float uBrillo; varying vec3 vCol, vPos;" +
          "void main(){ vec3 c = vCol * uBrillo; gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }" });
      const nuevo = () => ({ pos: [], col: [], mec: [], idx: [] });
      const ponerVeg = (a, mat, orden) => {
        if (!a.idx.length) return null;
        const g = new THREE.BufferGeometry(), n = a.pos.length / 3;
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(a.pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(a.col), 3));
        g.setAttribute("aMece", new THREE.BufferAttribute(new Float32Array(a.mec), 1));
        g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(a.idx), 1) : new THREE.BufferAttribute(new Uint16Array(a.idx), 1));
        const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return m;
      };
      const c = new THREE.Color();
      const vert = (a, x, y, z, col, m) => { a.pos.push(x, y, z); a.col.push(col.r, col.g, col.b); a.mec.push(m || 0); return a.pos.length / 3 - 1; };
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      const vIco = [], uni = [];
      for (let i = 0; i < ico.length; i += 3) {
        let u = uni.findIndex((q) => Math.abs(q[0] - ico[i]) + Math.abs(q[1] - ico[i + 1]) + Math.abs(q[2] - ico[i + 2]) < 1e-4);
        if (u < 0) { u = uni.length; uni.push([ico[i], ico[i + 1], ico[i + 2]]); } vIco.push(u);
      }
      // un grumo de caras planas (copa, seto, roca): icosaedro deformado por semilla, cada cara con su luz y su tono
      const grumo = (a, cx, cy, cz, sx, sy, sz, rot, col, sem, m0, m1, aclara) => {
        const cr = Math.cos(rot), sr = Math.sin(rot), v = [];
        for (let i = 0, k = 0; i < ico.length; i += 3, k++) {
          const f = 0.8 + 0.4 * hash(sem, 200 + vIco[k]), x = ico[i] * sx * f, y = ico[i + 1] * sy * f, z = ico[i + 2] * sz * f;
          v.push(cx + x * cr - z * sr, cy + y, cz + x * sr + z * cr, ico[i + 1]);
        }
        for (let i = 0, k = 0; i < v.length; i += 12, k++) {
          const e1 = [v[i + 4] - v[i], v[i + 5] - v[i + 1], v[i + 6] - v[i + 2]], e2 = [v[i + 8] - v[i], v[i + 9] - v[i + 1], v[i + 10] - v[i + 2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          c.copy(col).multiplyScalar(sombra(nx, ny, nz) * (0.82 + 0.36 * hash(sem, 300 + k)) * (1 + (aclara || 0) * Math.max(0, ny)));
          const q = a.pos.length / 3;
          for (let j = 0; j < 12; j += 4) vert(a, v[i + j], v[i + j + 1], v[i + j + 2], c, m0 + (m1 - m0) * (v[i + j + 3] * 0.5 + 0.5));
          a.idx.push(q, q + 1, q + 2);
        }
      };
      // un cilindro de P0 a P1 (tronco, rama): radios r0 → r1, color col0 → col1, mecerse m0 → m1
      const tronco = (a, x0, y0, z0, x1, y1, z1, r0, r1, col0, col1, lados, m0, m1) => {
        const d = [x1 - x0, y1 - y0, z1 - z0], l = Math.hypot(...d) || 1, ax = [d[0] / l, d[1] / l, d[2] / l];
        let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1); p1 = p1.map((x) => x / pl);
        const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]];
        const o = (t, r) => [(Math.cos(t) * p1[0] + Math.sin(t) * p2[0]) * r, (Math.cos(t) * p1[1] + Math.sin(t) * p2[1]) * r, (Math.cos(t) * p1[2] + Math.sin(t) * p2[2]) * r];
        for (let i = 0; i < lados; i++) {
          const t0 = TAU * i / lados, t1 = TAU * (i + 1) / lados, nm = o((t0 + t1) / 2, 1), sb = sombra(nm[0], nm[1], nm[2]), q = a.pos.length / 3;
          const va = o(t0, r0), vb = o(t1, r0), vc = o(t1, r1), vd = o(t0, r1);
          c.copy(col0).multiplyScalar(sb); vert(a, x0 + va[0], y0 + va[1], z0 + va[2], c, m0); vert(a, x0 + vb[0], y0 + vb[1], z0 + vb[2], c, m0);
          c.copy(col1).multiplyScalar(sb); vert(a, x1 + vc[0], y1 + vc[1], z1 + vc[2], c, m1); vert(a, x1 + vd[0], y1 + vd[1], z1 + vd[2], c, m1);
          a.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
      };
      // una fronda (helecho) de (x, y, z) hacia az (ángulo three), larga L, ancha w, que sube con a0 y cae con `cae`
      const fronda = (a, x, y, z, az, L, w, a0, cae, col, m0, m1, nseg) => {
        const ca = Math.cos(az), sa = Math.sin(az), px = -sa, pz = ca;
        let prev = null;
        for (let s = 0; s <= nseg; s++) {
          const t = s / nseg, d = L * t * (1 - 0.25 * t * cae), h = L * (Math.sin(a0) * t - cae * 0.5 * t * t);
          const ww = w * Math.pow(Math.max(0, 1 - t), 0.55) * Math.min(1, 0.3 + t * 3);
          const cx = x + ca * d, cy = y + h, cz = z + sa * d, mm = m0 + (m1 - m0) * t;
          c.copy(col).multiplyScalar(0.8 + 0.3 * t);
          const iL = vert(a, cx + px * ww, cy - ww * 0.18, cz + pz * ww, c, mm), iM = vert(a, cx, cy + ww * 0.12, cz, c.multiplyScalar(1.08), mm);
          c.copy(col).multiplyScalar(0.72 + 0.25 * t);
          const iR = vert(a, cx - px * ww, cy - ww * 0.18, cz - pz * ww, c, mm);
          if (prev) a.idx.push(prev[0], iL, iM, prev[0], iM, prev[1], prev[1], iM, iR, prev[1], iR, prev[2]);
          prev = [iL, iM, iR];
        }
      };
      // ---- los tonos (todos del estilo)
      const verdes = [
        tonos.verde.clone().multiplyScalar(oscura ? 1.25 : 0.74),
        tonos.verde.clone().lerp(tonos.bien, 0.3).multiplyScalar(oscura ? 1.05 : 0.64),
        tonos.campo2.clone().lerp(tonos.verde, 0.6).multiplyScalar(oscura ? 1.3 : 0.78),
        tonos.verde.clone().lerp(tonos.linea, 0.2).multiplyScalar(oscura ? 1.4 : 0.82),
      ];
      const cCorteza = tonos.linea.clone().lerp(C("tierra_media", "secundario"), 0.5);
      const cHumus = tonos.verde.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscura ? 1.0 : 0.6);
      const cHojarasca = C("tierra_media", "secundario").lerp(tonos.linea, 0.4).multiplyScalar(oscura ? 0.6 : 0.78);
      const cRoca = C("tierra_media", "secundario").lerp(tonos.muro, 0.4).multiplyScalar(oscura ? 0.95 : 0.8);
      const cRoca2 = tonos.muro.clone().lerp(tonos.asfalto, 0.45).multiplyScalar(oscura ? 1.0 : 0.82);
      const cTierra = C("tierra_media", "secundario").lerp(tonos.arena, 0.3).multiplyScalar(oscura ? 0.8 : 0.88);
      const cTierra2 = C("tierra_alta", "secundario").lerp(C("tierra_media", "secundario"), 0.5).multiplyScalar(oscura ? 0.6 : 0.8);
      const cPasto = [tonos.campo.clone(), tonos.campo2.clone().multiplyScalar(0.95), tonos.campo.clone().lerp(tonos.bien, 0.12)];
      const cArado = C("tierra_media", "secundario").lerp(tonos.arena, 0.2).multiplyScalar(oscura ? 0.75 : 0.82);
      const cCultivo = [tonos.verde.clone().lerp(tonos.bien, 0.35).multiplyScalar(oscura ? 1.3 : 0.92),
        tonos.campo.clone().lerp(tonos.bien, 0.3).multiplyScalar(oscura ? 1.2 : 0.95), tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(oscura ? 1.3 : 0.9)];
      const cSeto = tonos.verde.clone().lerp(tonos.campo2, 0.3).multiplyScalar(oscura ? 1.2 : 0.7);
      const cMatorral = tonos.campo2.clone().lerp(tonos.verde, 0.4).multiplyScalar(oscura ? 1.1 : 0.85);
      const cHelecho = tonos.bien.clone().lerp(tonos.campo, 0.45).multiplyScalar(oscura ? 1.0 : 0.82);
      const cHelecho2 = cHelecho.clone().lerp(tonos.verde, 0.4).multiplyScalar(0.85);
      const cCamino = tonos.calle.clone().lerp(tonos.pavimento, 0.3).multiplyScalar(oscura ? 1.0 : 0.95);
      const cHuella = cCamino.clone().multiplyScalar(0.82), cOrilla = tonos.campo.clone().lerp(cCamino, 0.5);
      const cAdobe = tonos.muro.clone().lerp(C("tierra_media", "secundario"), 0.25).lerp(tonos.arena, 0.15);
      const cZocalo = cAdobe.clone().lerp(tonos.linea, 0.35);
      const cTeja = tonos.techo.clone().multiplyScalar(oscura ? 1.0 : 0.92);
      const cLamina = tonos.pavimento.clone().lerp(tonos.muro, 0.4).multiplyScalar(oscura ? 1.0 : 0.88);
      const cHueco = tonos.suelo.clone().lerp(tonos.asfalto, 0.4).multiplyScalar(0.3);
      const cMadera = cCorteza.clone().lerp(C("tierra_alta", "secundario"), 0.3);
      const cLuz = C("luces", "acento");

      return piezas.map((p, np) => {
        const T = p.tamano, D = p.desnivel_m, G = plano(T, D, p.semilla), { half, ph, U0, U1, uc, vb, alto, AR, RD } = G;
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const r = p.rumbo * Math.PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const W = (u, v) => [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M];
        const P3 = (u, v, h) => { const [x, y] = W(u, v); return [x, ctx.suelo(x, y) + (alto(u, v) + h) * M, -y]; };
        const nW = (nu, nv) => [nu * ux - nv * uy, 0, -(nu * uy + nv * ux)];                  // normal horizontal local → three
        const azT = (du, dv) => { const dx = du * ux - dv * uy, dy = du * uy + dv * ux; return Math.atan2(-dy, dx); };
        // ---- las zonas
        const VF0 = (u) => -0.38 * T + 6 * Math.sin(u / 14 + ph);
        const enBosque = (u, v) => u > U0 - 3 + 2.5 * Math.sin(v / 9 + ph) && v > VF0(u);
        const enFinca = (u, v) => !!p.helecho && u > uc(v) + 7 && u < U0 - 6 + 2 * Math.sin(v / 8 + ph) && v > -half + 4 && v < -0.08 * T + 3 * Math.sin(u / 9 + ph);
        const enCamino = (u, v, m) => Math.abs(u - uc(v)) < m;
        const CU = 17, CV = 23;
        const celda = (u, v) => {
          const a = (u + 3 * Math.sin(v / 17 + ph)) / CU, b = (v + 4 * Math.sin(u / 23 + ph)) / CV, ia = Math.floor(a), ib = Math.floor(b);
          const rr = hz(ia * 131 + ib + 5000, 4), cult = rr < p.parcelas * 0.9;
          return { ia, ib, fa: a - ia, fb: b - ib, kind: cult ? (hz(ia * 131 + ib + 5000, 5) < 0.55 ? 1 : 2) : 0, dir: hz(ia * 131 + ib + 5000, 6) < 0.5 ? 0 : 1, tono: hz(ia * 131 + ib + 5000, 8) };
        };
        const dentro = (u, v, m) => Math.abs(u) < half - m && Math.abs(v) < half - m;
        // ---- las casas (primero: lo demás les deja sitio)
        const casas = [];
        for (let i = 0; i < 400 && casas.length < p.casas; i++) {
          const v = -half + 12 + (T - 24) * hz(i, 70), lado = hz(i, 71) < 0.55 ? -1 : 1, u = uc(v) + lado * (9 + 4 * hz(i, 72));
          if (!dentro(u, v, 8) || enFinca(u, v) || enFinca(u + 6, v) || enBosque(u + 5, v) || u > U0 - 6) continue;
          if (casas.some((q) => Math.hypot(q.u - u, q.v - v) < 15)) continue;
          casas.push({ u, v, lado, la: 8 + 3 * hz(i, 74), an: 6 + 1.5 * hz(i, 75), ang: -lado * Math.PI / 2 + (hz(i, 73) - 0.5) * 0.2, i });
        }
        const cercaCasa = (u, v, m) => casas.some((q) => Math.hypot(q.u - u, q.v - v) < Math.max(q.la, q.an) * 0.5 + m);
        // ---- el árbol de la rama (local)
        const enRama = (u, v, m) => Math.hypot(u - AR[0], v - AR[1]) < m;
        const SUELO = malla.nueva(), FIJO = malla.nueva(), VIA = malla.nueva(), VEG = nuevo(), BAJO = nuevo();

        // ================= el suelo: cada celda con su tono y su luz
        const NG = Math.min(110, Math.max(60, Math.round(T / 2.2))), g = T / NG;
        const grad = (u, v) => { const e = 0.8; return [(alto(u + e, v) - alto(u - e, v)) / (2 * e), (alto(u, v + e) - alto(u, v - e)) / (2 * e)]; };
        const colSuelo = (u, v) => {
          const n1 = 0.5 + 0.25 * Math.sin(u / 6.1 + v / 4.3 + ph) + 0.25 * Math.sin(u / 2.3 - v / 3.7), [gu, gv] = grad(u, v), pend = Math.hypot(gu, gv);
          const roca = liso(0.75, 1.35, pend + 0.25 * (n1 - 0.5)) * liso(U0 - 2, U0 + 6, u);
          let col;
          if (enCamino(u, v, 3.4)) col = cCamino.clone();
          else if (enCamino(u, v, 4.6)) col = cOrilla.clone();
          else if (enBosque(u, v)) col = cHumus.clone().lerp(cHojarasca, 0.45 * n1);
          else if (u > U0 - 1) col = cMatorral.clone().lerp(cPasto[1], 0.4 * n1);
          else if (enFinca(u, v)) col = cTierra2.clone().lerp(cHumus, 0.5);
          else if (cercaCasa(u, v, 2.5)) col = cTierra.clone().lerp(cPasto[0], 0.25 * n1);
          else {
            const k = celda(u, v);
            col = k.kind === 1 ? cTierra.clone().lerp(cCultivo[0], 0.35) : k.kind === 2 ? cArado.clone() : cPasto[Math.floor(k.tono * 3) % 3].clone();
            col.multiplyScalar(0.92 + 0.12 * k.tono);
            const bd = Math.min(k.fa, 1 - k.fa, k.fb, 1 - k.fb);
            col.multiplyScalar(1 - 0.2 * (1 - liso(0, 0.07, bd)));
          }
          col.lerp(n1 > 0.5 ? cRoca : cRoca2, 0.85 * roca);
          const nl = Math.hypot(gu, gv, 1), nx = -gu / nl, nv = -gv / nl, ny = 1 / nl;
          const N3 = [nx * ux - nv * uy, ny, -(nx * uy + nv * ux)];
          return col.multiplyScalar(sombra(N3[0], N3[1], N3[2]) * (0.9 + 0.16 * n1));
        };
        for (let a = 0; a < NG; a++) for (let b = 0; b < NG; b++) {
          const u0 = -half + a * g, v0 = -half + b * g, col = colSuelo(u0 + g / 2, v0 + g / 2), q = SUELO.pos.length / 3;
          for (const [du, dv] of [[0, 0], [g, 0], [g, g], [0, g]]) { const P = P3(u0 + du, v0 + dv, 0); SUELO.pos.push(P[0], P[1], P[2]); SUELO.col.push(col.r, col.g, col.b); }
          SUELO.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
        }
        // las caras del bloque: del borde al suelo del mundo, en capas (humus, tierra, roca)
        const NB = Math.max(30, Math.round(T / 2.5));
        for (const [eu, ev, du, dv] of [[-half, -half, 1, 0], [half, -half, 0, 1], [half, half, -1, 0], [-half, half, 0, -1]]) {
          const nn = nW(dv, -du), sb = sombra(nn[0], 0, nn[2]);
          for (let i = 0; i < NB; i++) {
            const ua = eu + du * T * i / NB, va = ev + dv * T * i / NB, ub = eu + du * T * (i + 1) / NB, vb2 = ev + dv * T * (i + 1) / NB;
            const A = P3(ua, va, 0), B = P3(ub, vb2, 0), ba = A[1] - (alto(ua, va) + 0.8) * M, bb = B[1] - (alto(ub, vb2) + 0.8) * M;
            for (let k = 0; k < 3; k++) {
              const f0 = [0, 0.15, 0.5][k], f1 = [0.15, 0.5, 1][k], q = FIJO.pos.length / 3;
              const col = (k === 0 ? cHumus : k === 1 ? cTierra2 : cRoca2).clone().multiplyScalar(sb * (0.85 + 0.25 * hz(i * 31 + k, 140)));
              for (const [P, bs, f] of [[A, ba, f0], [B, bb, f0], [B, bb, f1], [A, ba, f1]]) { FIJO.pos.push(P[0], P[1] + (bs - P[1]) * f, P[2]); FIJO.col.push(col.r, col.g, col.b); }
              FIJO.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
            }
          }
        }

        // ================= el camino: una cinta de firme neutro con sus huellas y su orilla, posada en el relieve
        const offs = [-4.4, -3.4, -2.3, -1.5, -0.9, 0.9, 1.5, 2.3, 3.4, 4.4];
        const cols = [cOrilla, cCamino, cCamino, cHuella, cCamino, cCamino, cHuella, cCamino, cCamino, cOrilla];
        const nv = Math.ceil(T / 1.6), sbV = sombra(0, 1, 0);
        for (let k = 0; k < nv; k++) {
          const va = -half + T * k / nv, vb2 = -half + T * (k + 1) / nv;
          for (let j = 0; j + 1 < offs.length; j++) {
            const col = cols[j].clone().lerp(cols[j + 1], 0.5).multiplyScalar(sbV * (0.94 + 0.1 * hz(k * 13 + j, 150))), q = VIA.pos.length / 3;
            for (const [vv, o] of [[va, offs[j]], [vb2, offs[j]], [vb2, offs[j + 1]], [va, offs[j + 1]]]) { const P = P3(uc(vv) + o, vv, 0.05); VIA.pos.push(P[0], P[1], P[2]); VIA.col.push(col.r, col.g, col.b); }
            VIA.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        }

        // ================= las parcelas: hileras de cultivo o surcos arados en las celdas cultivadas
        const loma = (acc, a, b, w, hh, col, m) => {            // un lomo (tienda) entre dos puntos locales
          const du = b[0] - a[0], dv = b[1] - a[1], l = Math.hypot(du, dv) || 1, pu = -dv / l * w, pv = du / l * w;
          const A0 = P3(a[0] + pu, a[1] + pv, 0.02), B0 = P3(b[0] + pu, b[1] + pv, 0.02), A1 = P3(a[0], a[1], hh), B1 = P3(b[0], b[1], hh);
          const A2 = P3(a[0] - pu, a[1] - pv, 0.02), B2 = P3(b[0] - pu, b[1] - pv, 0.02), n1 = nW(pu / w, pv / w), n2 = nW(-pu / w, -pv / w);
          for (const [Q, n, k] of [[[A0, B0, B1, A1], n1, 1], [[A1, B1, B2, A2], n2, 0.85]]) {
            const l2 = sombra(n[0] * 0.6, 0.8, n[2] * 0.6) * k, q = acc.pos.length / 3;
            Q.forEach((P, j) => { const cc = col.clone().multiplyScalar(l2 * (j === 2 || j === 3 ? 1.05 : 1)); acc.pos.push(P[0], P[1], P[2]); acc.col.push(cc.r, cc.g, cc.b); if (acc.mec) acc.mec.push(m && (P === A1 || P === B1) ? m : 0); });
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          }
        };
        const campoLibre = (u, v) => dentro(u, v, 1.5) && !enBosque(u, v) && !enFinca(u, v) && !enCamino(u, v, 6) && u < U0 - 2 && !cercaCasa(u, v, 3) && !enRama(u, v, 7);
        for (const dir of [0, 1]) {
          for (let c0 = -half - 6; c0 < half + 6; c0 += 1.8) {
            let prev = null;
            for (let s = -half; s <= half; s += 2.0) {
              const u = dir === 0 ? c0 - 3 * Math.sin(s / 17 + ph) : s, v = dir === 0 ? s : c0 - 4 * Math.sin(s / 23 + ph);
              const k = celda(u, v), ok = campoLibre(u, v) && k.kind > 0 && k.dir === dir && k.fa > 0.07 && k.fa < 0.93 && k.fb > 0.06 && k.fb < 0.94;
              if (ok && prev && prev.k.ia === k.ia && prev.k.ib === k.ib) {
                const cult = k.kind === 1, col = cult ? cCultivo[Math.floor(k.tono * 3) % 3] : cArado;
                loma(cult ? BAJO : FIJO, [prev.u, prev.v], [u, v], cult ? 0.42 : 0.45, cult ? 0.55 + 0.15 * k.tono : 0.22, col.clone().multiplyScalar(0.95 + 0.1 * hz(Math.round(c0 * 10), 160)), cult ? 0.25 : 0);
              }
              prev = ok ? { u, v, k } : null;
            }
          }
        }
        // los setos en los bordes de las parcelas (con algún árbol suelto)
        const arbolito = (u, v, H, R, col, q, ralo) => {
          const [bx, by, bz] = P3(u, v, -0.2), rt = 0.12 + 0.1 * hz(q, 1) + (ralo ? 0 : 0.08);
          tronco(VEG, bx, by, bz, bx, by + H * 0.6, bz, rt * 1.3, rt, cCorteza, cCorteza, 7, 0, 0.08);
          const n = ralo ? 2 : 3;
          for (let k = 0; k < n; k++) {
            const az = hz(q, 2 + k) * TAU + k * 2.1, d = R * (ralo ? 0.7 : 0.45), hh = H * (0.68 + 0.2 * hz(q, 6 + k));
            if (ralo) tronco(VEG, bx, by + H * 0.5, bz, bx + Math.cos(az) * d, by + hh, bz + Math.sin(az) * d, rt * 0.5, rt * 0.25, cCorteza, cCorteza, 5, 0.08, 0.4);
            grumo(VEG, bx + Math.cos(az) * d, by + hh, bz + Math.sin(az) * d, R * (ralo ? 0.45 : 0.75), R * (ralo ? 0.3 : 0.5), R * (ralo ? 0.45 : 0.75), az, col.clone().multiplyScalar(0.9 + 0.2 * hz(q, 9 + k)), q * 7 + k, 0.4, 1, dia ? 0.12 : 0.05);
          }
          if (!ralo) grumo(VEG, bx, by + H * 0.92, bz, R * 0.7, R * 0.45, R * 0.7, hz(q, 12) * TAU, col, q * 7 + 5, 0.5, 1, dia ? 0.12 : 0.05);
        };
        const mata = (u, v, s, col, q) => { const [x, y, z] = P3(u, v, s * 0.35); grumo(VEG, x, y, z, s * (0.75 + 0.3 * hz(q, 1)), s * (0.55 + 0.3 * hz(q, 2)), s * (0.75 + 0.3 * hz(q, 3)), hz(q, 4) * TAU, col.clone().multiplyScalar(0.88 + 0.24 * hz(q, 5)), q, 0, 0.45, 0.08); };
        for (let ia = Math.floor(-half / CU) - 1; ia <= Math.ceil(half / CU) + 1; ia++) {
          for (let s = -half; s <= half; s += 2.4) {
            const u = ia * CU - 3 * Math.sin(s / 17 + ph), v = s, ib = Math.floor((v + 4 * Math.sin(u / 23 + ph)) / CV), q = ia * 977 + ib + 7000;
            if (hz(q, 7) > 0.68 || !campoLibre(u, v)) continue;
            const qq = q * 53 + Math.round(s * 3);
            if (hz(qq, 20) < 0.05) arbolito(u, v, 7 + 4 * hz(qq, 21), 3 + hz(qq, 22), cSeto, qq, false); else mata(u, v, 1.0 + 0.5 * hz(qq, 23), cSeto, qq);
          }
        }
        for (let ib = Math.floor(-half / CV) - 1; ib <= Math.ceil(half / CV) + 1; ib++) {
          for (let s = -half; s <= half; s += 2.4) {
            const u = s, v = ib * CV - 4 * Math.sin(s / 23 + ph), ia = Math.floor((u + 3 * Math.sin(v / 17 + ph)) / CU), q = ia * 577 + ib + 9000;
            if (hz(q, 8) > 0.6 || !campoLibre(u, v)) continue;
            const qq = q * 59 + Math.round(s * 3);
            if (hz(qq, 20) < 0.05) arbolito(u, v, 7 + 4 * hz(qq, 21), 3 + hz(qq, 22), cSeto, qq, false); else mata(u, v, 1.0 + 0.5 * hz(qq, 23), cSeto, qq);
          }
        }
        // árboles sueltos a la orilla del camino
        for (let k = 0; k < 10; k++) {
          const q = 20000 + k * 17, v = -half + 6 + (T - 12) * hz(q, 1), u = uc(v) + (hz(q, 2) < 0.5 ? -1 : 1) * (6.5 + 1.5 * hz(q, 3));
          if (!dentro(u, v, 4) || cercaCasa(u, v, 3) || enFinca(u, v) || enBosque(u, v)) continue;
          arbolito(u, v, 8 + 5 * hz(q, 4), 3.2 + 1.4 * hz(q, 5), verdes[k % 4], q, false);
        }

        // ================= la finca de helecho: hileras bajas de follaje verde y unos árboles ralos
        if (p.helecho) {
          for (let c0 = -half; c0 < U0; c0 += 2.0) {
            let prev = null, n = 0;
            for (let v = -half + 1; v <= half; v += 2.0) {
              const u = c0 + 0.8 * Math.sin(v / 11 + ph), ok = enFinca(u, v) && enFinca(u - 1, v) && enFinca(u + 1, v) && dentro(u, v, 1.5);
              if (ok && prev) {
                const col = (n % 2 ? cHelecho : cHelecho2).clone().multiplyScalar(0.9 + 0.16 * hz(Math.round(c0 * 7) * 31 + n, 60));
                loma(BAJO, [prev.u, prev.v], [u, v], 0.6, 0.6, col, 0.15);
                if (n % 2 === 0) {
                  const [x, y, z] = P3(u, v, 0.35), q = 30000 + Math.round(c0 * 7) * 211 + n;
                  for (let j = 0; j < 4; j++) fronda(BAJO, x, y, z, j * TAU / 4 + hz(q, 1) * TAU, 0.9 + 0.4 * hz(q, 2 + j), 0.22, 0.8, 1.2, col.clone().lerp(tonos.bien, 0.15), 0.05, 0.35, 2);
                }
                n++;
              }
              prev = ok ? { u, v } : null;
            }
          }
          for (let k = 0, m = 0; k < 40 && m < 7; k++) {
            const q = 31000 + k * 13, u = uc(0) + 10 + (U0 - uc(0) - 16) * hz(q, 1), v = -half + 6 + 0.3 * T * hz(q, 2);
            if (!enFinca(u, v)) continue;
            arbolito(u, v, 9 + 4 * hz(q, 3), 3 + 1.2 * hz(q, 4), verdes[2].clone().lerp(cMatorral, 0.4), q, true); m++;
          }
        }

        // ================= el parche de bosque: denso, copas anchas, sobre la ladera rocosa y su barranco
        const arbol = (u, v, H, rt, q, col, op) => {
          const [bx, by0, bz] = P3(u, v, -0.4), by = by0 + 0.4 * M, lados = op && op.lados || 7, hT = H * 0.5;
          tronco(VEG, bx, by - 0.5, bz, bx, by + hT * 0.5, bz, rt * 1.35, rt, cCorteza, cCorteza.clone().multiplyScalar(1.05), lados, 0, 0.03);
          tronco(VEG, bx, by + hT * 0.5, bz, bx, by + hT, bz, rt, rt * 0.7, cCorteza, cCorteza, lados, 0.03, 0.12);
          const nb = op && op.ramas || 3, R = op && op.copa || (4.2 + 1.8 * hz(q, 1));
          for (let k = 0; k < nb; k++) {
            const az = hz(q, 2 + k) * TAU + k * TAU / nb, d = R * (0.55 + 0.2 * hz(q, 6 + k)), hh = H * (0.62 + 0.12 * hz(q, 10 + k));
            const tx = bx + Math.cos(az) * d, tz = bz + Math.sin(az) * d;
            tronco(VEG, bx, by + hT * 0.85, bz, tx, by + hh, tz, rt * 0.5, rt * 0.22, cCorteza, cCorteza, 5, 0.1, 0.5);
            grumo(VEG, tx, by + hh + R * 0.2, tz, R * (0.75 + 0.2 * hz(q, 14 + k)), R * 0.5, R * (0.7 + 0.2 * hz(q, 18 + k)), az, col.clone().multiplyScalar(0.88 + 0.24 * hz(q, 22 + k)), q * 11 + k, 0.5, 1, dia ? 0.14 : 0.05);
          }
          grumo(VEG, bx, by + H * 0.8, bz, R * 0.9, R * 0.55, R * 0.9, hz(q, 30) * TAU, col, q * 11 + 9, 0.55, 1, dia ? 0.14 : 0.05);
          return { bx, by, bz };
        };
        const sp = 7.2, nt = Math.ceil(T / sp) + 1;
        for (let a = 0; a < nt; a++) for (let b = 0; b < nt; b++) {
          const q = a * 2003 + b + 40000, u = -half + (a + 0.15 + 0.7 * hz(q, 90)) * sp, v = -half + (b + 0.15 + 0.7 * hz(q, 91)) * sp;
          if (!dentro(u, v, 2.5) || !enBosque(u, v) || hz(q, 92) > 0.88 || Math.abs(v - vb(u)) < 2.5) continue;
          if (enRama(u, v, 9) || (u < AR[0] + 3 && Math.abs(v - AR[1]) < 13)) continue;              // la rama queda despejada
          arbol(u, v, 13 + 8 * hz(q, 93), 0.3 + 0.18 * hz(q, 94), q, verdes[Math.floor(hz(q, 95) * 4) % 4].clone().multiplyScalar(0.9 + 0.2 * hz(q, 96)));
        }
        // el sotobosque del borde: matas bajas al pie del parche
        for (let k = 0; k < 60; k++) {
          const q = 50000 + k * 7, v = VF0(U0) + (half - VF0(U0)) * hz(q, 1), u = U0 - 2 + 2.5 * Math.sin(v / 9 + ph) + 3 * hz(q, 2);
          if (!dentro(u, v, 1.5) || enRama(u, v, 3.5) || !enBosque(u + 0.5, v)) continue;
          mata(u, v, 0.9 + 0.7 * hz(q, 3), verdes[k % 4].clone().lerp(cMatorral, 0.3), q);
        }
        // matorral ralo en la ladera fuera del parche
        for (let k = 0; k < 40; k++) {
          const q = 52000 + k * 11, u = U0 + 4 + (half - U0 - 7) * hz(q, 1), v = -half + 3 + (VF0(u) + half - 6) * hz(q, 2);
          if (!dentro(u, v, 1.5) || enBosque(u, v)) continue;
          mata(u, v, 0.7 + 0.6 * hz(q, 3), cMatorral, q);
        }
        // las rocas: asoman en lo empinado y en las paredes del barranco
        for (let k = 0, m = 0; k < 260 && m < 90; k++) {
          const q = 60000 + k * 19, u = U0 + 2 + (half - U0 - 4) * hz(q, 1);
          let v = -half + 2 + (T - 4) * hz(q, 2);
          if (k % 3 === 0) v = vb(u) + (hz(q, 3) - 0.5) * 22;
          if (!dentro(u, v, 1.5) || enRama(u, v, 4)) continue;
          const [gu, gv] = grad(u, v), pe = Math.hypot(gu, gv);
          if (pe < 0.5 && k % 3 !== 0) continue;
          const s = 0.8 + 1.8 * hz(q, 4), [x, y, z] = P3(u, v, s * 0.15);
          grumo(VEG, x, y, z, s * (1 + 0.5 * hz(q, 5)), s * (0.5 + 0.3 * hz(q, 6)), s * (0.8 + 0.4 * hz(q, 7)), hz(q, 8) * TAU, (hz(q, 9) < 0.5 ? cRoca : cRoca2).clone().multiplyScalar(0.9 + 0.2 * hz(q, 10)), q, 0, 0, 0.1);
          m++;
        }
        // el árbol de la rama: copa ancha, y su rama despejada a H_RAMA que apunta a los campos
        {
          const q = 990001, col = verdes[0].clone().multiplyScalar(1.0);
          const A = arbol(AR[0], AR[1], 18, 0.5, q, col, { lados: 12, ramas: 5, copa: 5.2 });
          const [ex, , ez] = P3(AR[0] + RD[0] * L_RAMA, AR[1] + RD[1] * L_RAMA, 0), y0 = A.by + H_RAMA;
          tronco(VEG, A.bx, y0, A.bz, ex, y0 + SUBE_RAMA, ez, R_RAMA * 1.6, R_RAMA * 0.7, cCorteza, cCorteza.clone().multiplyScalar(1.1), 12, 0.0, 0.06);
          // un ramito corto con hojas en la punta, para que la rama no termine en seco (pasado el punto donde se posa)
          const fx = A.bx + (ex - A.bx) * 1.08, fz = A.bz + (ez - A.bz) * 1.08;
          tronco(VEG, ex, y0 + SUBE_RAMA, ez, fx, y0 + SUBE_RAMA + 0.6, fz, R_RAMA * 0.7, R_RAMA * 0.35, cCorteza, cCorteza, 6, 0.06, 0.1);
          grumo(VEG, fx, y0 + SUBE_RAMA + 0.9, fz, 0.9, 0.5, 0.8, 0.4, verdes[1], q + 3, 0.1, 0.2, 0.1);
          // contrafuertes cortos al pie
          for (let k = 0; k < 3; k++) {
            const az = k * TAU / 3 + 0.5, dx = Math.cos(az) * 1.2, dz = Math.sin(az) * 1.2;
            tronco(VEG, A.bx + dx, A.by - 0.3, A.bz + dz, A.bx + dx * 0.2, A.by + 1.6, A.bz + dz * 0.2, 0.2, 0.12, cCorteza, cCorteza, 6, 0, 0);
          }
        }

        // ================= las casas: zócalo, paredes, techo de dos aguas, puerta y ventanas (de noche, encendidas)
        const casasPub = [];
        const quad = (acc, Q, col, n, luz) => {
          const l = luz ? 1 : sombra(n[0], n[1], n[2]), q = acc.pos.length / 3;
          for (const P of Q) { acc.pos.push(P[0], P[1], P[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          if (luz) malla.marcarLuz(acc, q, 1);
        };
        for (const h of casas) {
          const ca = Math.cos(h.ang), sa = Math.sin(h.ang), la = h.la, an = h.an, hp = 2.8, hr = 1.7, i = h.i;
          const loc = (x, y) => [h.u + x * ca - y * sa, h.v + x * sa + y * ca];
          let z0 = Infinity;
          for (const [x, y] of [[-la / 2, -an / 2], [la / 2, -an / 2], [la / 2, an / 2], [-la / 2, an / 2]]) { const [u, v] = loc(x, y); z0 = Math.min(z0, alto(u, v)); }
          const [cx, cy] = W(h.u, h.v), s0 = ctx.suelo(cx, cy);
          const Pt = (x, y, zz) => { const [u, v] = loc(x, y), [X, Y] = W(u, v); return [X, s0 + (z0 + zz) * M, -Y]; };
          const nn = (x, y) => nW(x * ca - y * sa, x * sa + y * ca);
          const x0 = -la / 2, x1 = la / 2, y0 = -an / 2, y1 = an / 2, col = cAdobe.clone().multiplyScalar(0.9 + 0.18 * hz(i, 76));
          // la plataforma y el zócalo
          quad(FIJO, [Pt(x0 - 0.4, y0 - 1.2, -0.6), Pt(x1 + 0.4, y0 - 1.2, -0.6), Pt(x1 + 0.4, y0 - 1.2, 0.15), Pt(x0 - 0.4, y0 - 1.2, 0.15)], cZocalo, nn(0, -1));
          quad(FIJO, [Pt(x0 - 0.4, y0 - 1.2, 0.15), Pt(x1 + 0.4, y0 - 1.2, 0.15), Pt(x1 + 0.4, y1 + 0.4, 0.15), Pt(x0 - 0.4, y1 + 0.4, 0.15)], cZocalo.clone().lerp(cTierra, 0.4), [0, 1, 0]);
          for (const [Q, n] of [[[Pt(x0, y0, 0.15), Pt(x1, y0, 0.15), Pt(x1, y0, hp), Pt(x0, y0, hp)], nn(0, -1)], [[Pt(x1, y1, 0.15), Pt(x0, y1, 0.15), Pt(x0, y1, hp), Pt(x1, y1, hp)], nn(0, 1)],
            [[Pt(x0, y1, 0.15), Pt(x0, y0, 0.15), Pt(x0, y0, hp), Pt(x0, y1, hp)], nn(-1, 0)], [[Pt(x1, y0, 0.15), Pt(x1, y1, 0.15), Pt(x1, y1, hp), Pt(x1, y0, hp)], nn(1, 0)]]) quad(FIJO, Q, col, n);
          // la franja baja de las paredes (zócalo pintado)
          quad(FIJO, [Pt(x0, y0 - 0.03, 0.15), Pt(x1, y0 - 0.03, 0.15), Pt(x1, y0 - 0.03, 0.75), Pt(x0, y0 - 0.03, 0.75)], cZocalo, nn(0, -1));
          // los hastiales
          for (const xx of [x0, x1]) { const q = FIJO.pos.length / 3, n = nn(Math.sign(xx), 0), l = sombra(n[0], n[1], n[2]);
            for (const V of [Pt(xx, y0, hp), Pt(xx, y1, hp), Pt(xx, 0, hp + hr)]) { FIJO.pos.push(...V); FIJO.col.push(col.r * l, col.g * l, col.b * l); }
            FIJO.idx.push(q, q + 1, q + 2); }
          // el techo con alero (y su canto)
          const ct = (hz(i, 77) < 0.55 ? cTeja : cLamina).clone().multiplyScalar(0.9 + 0.15 * hz(i, 78)), ov = 0.55;
          const nr0 = nn(0, -1), nr1 = nn(0, 1);
          quad(FIJO, [Pt(x0 - ov, y0 - ov, hp - 0.35), Pt(x1 + ov, y0 - ov, hp - 0.35), Pt(x1 + ov, 0, hp + hr), Pt(x0 - ov, 0, hp + hr)], ct, [0.45 * nr0[0], 1, 0.45 * nr0[2]]);
          quad(FIJO, [Pt(x1 + ov, y1 + ov, hp - 0.35), Pt(x0 - ov, y1 + ov, hp - 0.35), Pt(x0 - ov, 0, hp + hr), Pt(x1 + ov, 0, hp + hr)], ct, [0.45 * nr1[0], 1, 0.45 * nr1[2]]);
          quad(FIJO, [Pt(x0 - ov, y0 - ov, hp - 0.5), Pt(x1 + ov, y0 - ov, hp - 0.5), Pt(x1 + ov, y0 - ov, hp - 0.35), Pt(x0 - ov, y0 - ov, hp - 0.35)], ct.clone().multiplyScalar(0.6), nr0);
          quad(FIJO, [Pt(x0 - ov, -0.12, hp + hr + 0.02), Pt(x1 + ov, -0.12, hp + hr + 0.02), Pt(x1 + ov, 0.12, hp + hr + 0.02), Pt(x0 - ov, 0.12, hp + hr + 0.02)], ct.clone().multiplyScalar(0.75), [0, 1, 0]);
          // la puerta con su marco y las ventanas (de noche, una o dos encendidas)
          const xp = x0 + la * (0.3 + 0.15 * hz(i, 80));
          quad(FIJO, [Pt(xp - 0.62, y0 - 0.04, 0.15), Pt(xp + 0.62, y0 - 0.04, 0.15), Pt(xp + 0.62, y0 - 0.04, 2.25), Pt(xp - 0.62, y0 - 0.04, 2.25)], cMadera.clone().multiplyScalar(0.8), nr0);
          quad(FIJO, [Pt(xp - 0.48, y0 - 0.06, 0.15), Pt(xp + 0.48, y0 - 0.06, 0.15), Pt(xp + 0.48, y0 - 0.06, 2.1), Pt(xp - 0.48, y0 - 0.06, 2.1)], cMadera, nr0);
          const vents = [[x1 - la * 0.22, y0 - 0.05, nr0, 0], [x0 + la * 0.12, y0 - 0.05, nr0, 1], [x1 + 0.05, 0, nn(1, 0), 2]];
          for (const [vx, vy, n, j] of vents) {
            const on = noche && hz(i, 81 + j) < 0.7, lado = j === 2;
            const A = (dx, z) => lado ? Pt(vx, vy + dx, z) : Pt(vx + dx, vy, z);
            quad(FIJO, [A(-0.62, 1.0), A(0.62, 1.0), A(0.62, 2.05), A(-0.62, 2.05)], cMadera.clone().multiplyScalar(0.9), n);
            const B = (dx, z) => lado ? Pt(vx + 0.02, vy + dx, z) : Pt(vx + dx, vy - 0.02, z);
            quad(FIJO, [B(-0.48, 1.12), B(0.48, 1.12), B(0.48, 1.93), B(-0.48, 1.93)], on ? cLuz.clone().multiplyScalar(0.8 + 0.2 * hz(i, 84 + j)) : cHueco, n, on);
          }
          casasPub.push({ x: cx, y: cy, la: la * M, lb: an * M, rumbo: r + h.ang, alto: (hp + hr) * M });
        }
        if (ctx.publicarCasas && casasPub.length) ctx.publicarCasas(p.id, casasPub);

        // ================= las mallas
        const mats = [];
        if (FIJO.luz) malla.marcarLuz(FIJO, FIJO.pos.length / 3, 0);
        const mS = malla.material({ textura: 0.45 }); malla.poner(SUELO, mS, 2); mats.push(mS);
        const mV = malla.material({ desfase: 2, textura: 0.5 }); malla.poner(VIA, mV, 3); mats.push(mV);
        const mF = malla.material({ luz: !!FIJO.luz }); malla.poner(FIJO, mF, 3); mats.push(mF);
        const mVeg = matVeg(M * 0.32), mBajo = matVeg(M * 0.18);
        ponerVeg(VEG, mVeg, 3); ponerVeg(BAJO, mBajo, 3); mats.push(mVeg, mBajo);

        // ================= los vehículos del camino (pocos, genéricos; de noche con faros)
        const NVh = clamp(p.vehiculos | 0, 0, 4), VE = [];
        let flota = null;
        if (NVh && MAQ.OBJETOS && MAQ.OBJETOS.carro) {
          flota = ctx.flota("carro", NVh, { tamano: 1, lev: 0.05, orden: 5, luces: noche, semilla: p.semilla % 991 });
          for (let i = 0; i < NVh; i++) VE.push({ f0: hz(i, 110), sg: i % 2 ? -1 : 1, vel: 7 + 4 * hz(i, 111) });
        }
        const est = { id: p.id, p, G, W, M, mats, flota, VE, half, ux, uy };
        MAQ.ZONABAJA.piezas[p.id] = { plano: G, W };
        return est;
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        if (!s.flota) continue;
        const { uc } = s.G, half = s.half, Lr = 2 * half - 4, SPAN = Lr + 40;
        s.VE.forEach((c, i) => {
          const q = ((c.f0 * SPAN + c.vel * t) % SPAN + SPAN) % SPAN;
          if (q > Lr) { s.flota.poner(i, 0, 0, 1, 0, 0, 0, 0); return; }
          const v = c.sg > 0 ? -half + 2 + q : half - 2 - q, lado = -c.sg * 1.35;
          const u = uc(v) + lado, u2 = uc(v + c.sg) + lado;
          const [x, y] = s.W(u, v), [x2, y2] = s.W(u2, v + c.sg), dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy) || 1;
          const k = Math.min(1, Math.min(q, Lr - q) / 3);
          s.flota.poner(i, x, y, dx / l, dy / l, k > 0.05 ? 1 : 0, 0, c.vel);
        });
        s.flota.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
