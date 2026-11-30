// Pieza «socavon» (ficha: socavon.json; reglas: scripts/maqueta_tipos/socavon.py): una cuadra de ciudad GENÉRICA en corte
// lateral sobre un colector hondo (esquema: sin escala ni profundidades reales, sin lugar real). Centrada en `lugar` y
// orientada por `rumbo` (u: a lo largo de la calle; v: a su izquierda; la CARA DEL CORTE es v = 0, por el eje de la calle y
// del colector, del lado −v). METROS × `tamano`; z = altura sobre la calzada; el bloque baja D = H + 5 y se apoya en el suelo.
// - ARRIBA: media calzada con su raya, bordillo, acera con tragantes (uno con basura atorada), árboles y postes genéricos
//   con sus cables y luminarias; casas genéricas de 1 o 2 plantas (block, zócalo, puertas, ventanas con barrotes, losa con
//   pretil y tinaco o lámina), muros de patio; vecinos y carros.
// - EN EL CORTE: capas genéricas (carpeta, base, relleno, tierra) y, abajo, el COLECTOR de concreto genérico partido a la
//   mitad con su agua que corre.
// - LAS ETAPAS (avance f: 0 intacta · 0.95 caverna · 2 cráter; `etapa` → `hasta` desde `socava_desde` en `socava_s`, o la
//   fase «socavar» 0–1 de un evento): una GRIETA en el colector; la tierra se va con el agua por la grieta y abre una
//   CAVERNA que sube bajo la calle intacta; la calle se parte desde el centro, sus losas caen y queda un CRÁTER de paredes
//   empinadas con escombro al fondo, la carpeta partida colgando del borde y las casas al borde. Con `casas_caen`, el cráter
//   se alarga bajo la casa del centro (tres plantas, sin gente) y esta se ladea y cae.
// - CON VIDA (seek puro): agua y tierra que corren, polvo al caer, vecinos que caminan y se alejan del borde, carros que
//   pasan y se detienen; de noche, ventanas, luminarias con su charco y faros.
// - LA BOCA (`etapa` o `hasta` = "boca"; 2026-11-29): otra lectura, SIN CORTE. La calle entera (dos carriles, aceras y
//   casas a los dos lados, espejo por la raya del centro v = VM), a ras del suelo del mundo, que sigue por todos los lados;
//   en la calzada, una abertura irregular (su silueta sale de la semilla) con el asfalto roto en el borde, grietas y
//   oscuridad adentro: no se ve fondo, ni escombro, ni colector, ni se mide. Un tapón de profundidad (escribe la
//   profundidad lejana dentro de la abertura) deja ver el interior oscuro bajo el suelo del mundo. Con etapa intacta y
//   hasta boca, la abertura se abre en `socava_s` (con polvo). Vecinos lejos del borde, carros detenidos antes.
// Sin colores escritos (ctx.tonos, ctx.COL, ctx.lin); sin texto ni números. La misma geometría vive en socavon.py.
(function (MAQ) {
  const TAU = 2 * Math.PI, PI = Math.PI;
  const VC = 0, VAB = 7.5, VFA = 10, VB = 24, R = 6.5, RO = 1.7, RI = 1.35, W_LOTE = 7, LOBULO = 1.6;
  const V_ACERA = (VAB + VFA) / 2, VCAR = [1.8, 5.4], S0 = 0.18, SL = 0.22;
  const ETAPAS = { intacta: 0, caverna: 0.95, crater: 2 };
  // la BOCA: la raya del centro (eje del espejo), el centro de la abertura, su radio medio y la oscuridad que se ve
  const VM = 3.6, VH = 3.6, RB = 2.5, HB = 7, VN = 2 * VM - VB, EXT = 70;
  const rbF = (th, ph) => RB * (1 + 0.18 * Math.cos(2 * th)) * (1 + 0.1 * Math.sin(3 * th + ph) + 0.07 * Math.sin(5 * th + 2 * ph) + 0.05 * Math.sin(9 * th + 3 * ph));
  const liso = (a, b, x) => { const v = Math.min(1, Math.max(0, (x - a) / (b - a))); return v * v * (3 - 2 * v); };
  const geo = (casas, prop) => {
    const n = Math.max(4, Math.min(14, casas | 0)), iC = Math.floor(n / 2), cu = [];
    for (let i = 0; i < n; i++) cu.push((i - iC) * W_LOTE);
    const L = Math.max(26, (Math.max(iC, n - 1 - iC) + 0.5) * W_LOTE + 3);
    const H = Math.max(0.5, Math.min(3, prop)) * 2 * R, D = H + 5, zc = -(H - RO);
    return { n, iC, cu, L, H, D, zc };
  };
  MAQ.SOCAVON = { geo, VC, VAB, VFA, VB, R, RO, ETAPAS, VM, VH, RB };
  const sRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";
  const pasos = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)), o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };

  // el perfil del hueco en el avance f: P = {on, abierto, zb, zt, Rc, g, Rw, kl, caen, ph}; rad(P, s, th): su radio en planta
  // a la altura relativa s (0 piso · 1 techo) y el ángulo th (0 = +u, PI/2 = +v, PI = −u)
  const perfil = (f, G, caen, ph) => {
    const zb = G.zc + RO * 0.55, a = Math.min(1, Math.max(0, (f - 0.03) / 0.92));
    const Rc = 1.0 + a * (0.85 * R - 1.0), ztD = zb + 0.6 + a * (-2.2 - zb - 0.6);
    const ab = liso(1.0, 1.05, f), zt = ztD + (0 - ztD) * ab;
    return { on: f > 0.03, abierto: f >= 1.0, zb, zt, Rc, g: liso(1.0, 1.22, f), Rw: R * (0.85 + 0.15 * liso(1.2, 1.8, f)),
      kl: caen ? liso(1.5, 1.85, f) : 0, ph };
  };
  const rad = (P, s, th) => {
    const dome = P.Rc * Math.sqrt(Math.max(0, 1 - s * s)), crat = P.Rw * (0.9 + 0.1 * s);
    const irr = 1 + 0.06 * Math.sin(3 * th + 5 * s + P.ph) + 0.04 * Math.sin(8 * th - 9 * s + 2 * P.ph) + 0.03 * Math.sin(17 * s + 3 * P.ph);
    const sn = Math.sin(th), lob = 1 + LOBULO * Math.pow(Math.max(0, sn), 16) * P.kl * (0.35 + 0.65 * s);
    return (dome * (1 - P.g) + crat * P.g) * irr * lob;
  };
  // lo que la pieza publica a sus eventos, además de `geo` y sus constantes (m522: `contornear` ya no copia el perfil ni el
  // radio del hueco): perfil(f, G, caen, ph) y rad(P, s, th), y los niveles de la acera y de los lotes (S0, SL)
  Object.assign(MAQ.SOCAVON, { perfil, rad, LOBULO, S0, SL });

  // ---- LA BOCA en cada cuadro (seek puro): cuánto está abierta (a), el suelo con su abertura, lo oscuro, el tapón,
  // el polvo si se abre, la gente lejos del borde y los carros detenidos
  const enBoca = (t, s, ctx) => {
    const { clamp } = ctx, E = s.E, PH = s.PH;
    const fz = typeof ctx.fase === "function" ? ctx.fase(s.id, "socavar") : 0;
    let a;
    if (fz > 0) a = clamp(2 * fz, 0, 1);
    else if (s.etapa !== "intacta") a = 1;
    else a = s.desde === null ? 0 : clamp((t - s.desde) / Math.max(0.1, s.dur), 0, 1);
    const ab = a > 0.002, ka = liso(0, 1, a);
    const rA = (th) => (ab ? rbF(th, PH) * (0.12 + 0.88 * ka) : 0);
    const zR = (v) => { const vv = v < VM ? 2 * VM - v : v; return vv < VAB ? 0 : vv < VFA ? S0 : SL; };
    // el suelo de la cuadra
    { const pos = s.vTopB.pos, col = s.vTopB.col, NJ = s.NJb, l = s.lB;
      for (let i = 0; i <= s.NTb; i++) { const th = TAU * i / s.NTb, c = Math.cos(th), sn = Math.sin(th), rt = rA(th), rm = s.rmB[i];
        for (let j = 0; j <= NJ; j++) { const fr = Math.pow(j / NJ, 1.6), rr = rt + (rm - rt) * fr, u = rr * c, v = VH + rr * sn, q = i * (NJ + 1) + j;
          const vv = v < VM ? 2 * VM - v : v, z = zR(v);
          pos.set(E(u, v, z), q * 3);
          const base = vv < VAB ? s.cAsf : vv < VFA ? s.cAcera : s.cLote, g = (0.9 + 0.12 * s.ruido(u, v, 1.3, 31)) * l;
          col[q * 3] = base.r * g; col[q * 3 + 1] = base.g * g; col[q * 3 + 2] = base.b * g; } }
      s.vTopB.g.attributes.position.needsUpdate = true; s.vTopB.g.attributes.color.needsUpdate = true; }
    // lo oscuro de adentro y el tapón
    s.vBoca.m.visible = ab; s.mTapa.visible = ab;
    if (ab) { const pos = s.vBoca.pos, NS = s.NSb, nW = (s.NTb + 1) * (NS + 1), tp = s.mTapa.geometry.attributes.position.array;
      for (let i = 0; i <= s.NTb; i++) { const th = TAU * i / s.NTb, c = Math.cos(th), sn = Math.sin(th), r0 = rA(th);
        for (let j = 0; j <= NS; j++) { const q = j / NS, rr = r0 * (1 + 0.3 * q), z = -HB * q * q; pos.set(E(rr * c, VH + rr * sn, z), (i * (NS + 1) + j) * 3); }
        pos.set(E(r0 * 1.3 * c, VH + r0 * 1.3 * sn, -HB), (nW + i) * 3);
        if (i < s.NTb + 1) tp.set(E(r0 * c, VH + r0 * sn, 0.06), i * 3); }
      pos.set(E(0, VH, -HB), (nW + s.NTb + 1) * 3); tp.set(E(0, VH, 0.06), (s.NTb + 1) * 3);
      s.vBoca.g.attributes.position.needsUpdate = true; s.mTapa.geometry.attributes.position.needsUpdate = true; }
    const lleno = a > 0.9;
    for (const q of [s.rRotoB, s.rAnilloB]) if (q) q[0].visible = lleno;
    if (s.rGrietB) s.rGrietB[0].visible = a > 0.15;
    if (s.rCC) s.rCC[0].visible = a < 0.3;
    if (s.rCL) s.rCL[0].visible = true;
    // el polvo, solo mientras se abre
    { const Pp = s.gPo.attributes.position.array, Sp = s.gPo.attributes.aS.array, Ap = s.gPo.attributes.aA.array, abre = s.etapa === "intacta" && fz <= 0;
      s.PO.forEach((c, i) => { const q = abre ? clamp((a - 0.2 - c.d) / 0.7, 0, 1) : 0, th = TAU * c.th / PI, rr = c.r * RB * 1.1 * (1 + 0.6 * q);
        Pp.set(E(rr * Math.cos(th), VH + rr * Math.sin(th), 0.3 + 4 * Math.sqrt(q)), i * 3); Sp[i] = c.s * s.M; Ap[i] = (s.noche ? 0.4 : 0.55) * Math.sin(PI * q); });
      s.gPo.attributes.position.needsUpdate = true; s.gPo.attributes.aA.needsUpdate = true; s.gPo.attributes.aS.needsUpdate = true; }
    // la gente: camina por las aceras; con la boca abierta, se aparta del borde y mira desde lejos
    const dirW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
    const fc = liso(0.3, 0.9, a);
    if (s.flP) {
      s.GENTE.forEach((gp, i) => {
        if (gp.fijo) { const [x, y] = s.W2(gp.fijo[0], gp.fijo[1]), [dx, dy] = dirW(gp.dir[0], gp.dir[1]); s.flP.poner(i, x, y, dx, dy, 1, 0, 0, { z: s.Z(S0) }); return; }
        const Lg = gp.u1 - gp.u0, T = 2 * Lg / gp.vel, q = ((t / T + gp.f0) % 1 + 1) % 1, ida = q < 0.5;
        const ub = ida ? gp.u0 + Lg * q * 2 : gp.u1 - Lg * (q - 0.5) * 2;
        const sg = ub !== 0 ? Math.sign(ub) : (i % 2 ? 1 : -1), cerca = Math.abs(ub) < gp.m;
        const u = cerca ? ub + (sg * gp.m - ub) * fc : ub, lv = gp.v < VM ? 1 : -1;
        const quieto = cerca && fc > 0.5, [x, y] = s.W2(u, gp.v);
        const [dx, dy] = quieto ? dirW(-sg, 0.3 * lv) : (cerca && fc > 0.02 ? dirW(sg, 0) : dirW(ida ? 1 : -1, 0));
        s.flP.poner(i, x, y, dx, dy, 1, 0, quieto ? 0 : gp.vel, { z: s.Z(S0) });
      });
      s.flP.listo();
    }
    // los carros: pasan mientras la calle está entera; abierta la boca, quedan detenidos antes de ella
    s.MOV.forEach((c, i) => {
      let u, vel, kk = 1;
      if (a < 0.5) { const sp = 2 * s.L, q = ((c.f0 + t * c.vel / sp) % 1 + 1) % 1; u = c.s > 0 ? -s.L + sp * q : s.L - sp * q; vel = c.vel; kk = clamp((s.L - 2 - Math.abs(u)) / 4, 0, 1); }
      else { u = c.stop; vel = 0; }
      const [x, y] = s.W2(u, c.v), [dx, dy] = dirW(c.s, 0);
      s.flC.poner(i, x, y, dx, dy, kk, 0, vel, { z: s.Z(0) });
    });
    s.PARK.forEach(([u, v, d], k) => { const [x, y] = s.W2(u, v), [dx, dy] = dirW(d, 0); s.flC.poner(s.MOV.length + k, x, y, dx, dy, 1, 0, 0, { z: s.Z(0) }); });
    s.flC.listo();
  };

  MAQ.PIEZAS.socavon = {
    orden: 7,
    armar(ctx, piezas) {
      const { THREE, malla, tonos, sombra, hash, ES, scene, lin, COL, metros, clamp } = ctx;
      const noche = !!ES.noche, oscuro = ES.modo === 1;
      const C = (a, b) => lin(COL[a] || COL[b] || COL.secundario);
      const ico = new THREE.IcosahedronGeometry(1, 0).toNonIndexed().attributes.position.array;
      // ---- los tonos (todos del estilo)
      const cAsf = tonos.asfalto.clone().lerp(tonos.calle, 0.35).multiplyScalar(oscuro ? 1.1 : 0.88), cAsfC = tonos.asfalto.clone().multiplyScalar(0.7);
      const cRaya = tonos.linea.clone().lerp(tonos.muro, 0.5), cAcera = tonos.pavimento.clone().lerp(tonos.muro, 0.3);
      const cBord = tonos.pavimento.clone().lerp(tonos.muro, 0.6).multiplyScalar(1.05), cLote = tonos.pavimento.clone().lerp(tonos.arena, 0.35).multiplyScalar(0.92);
      const cPatio = tonos.verde.clone().lerp(tonos.campo2, 0.4).multiplyScalar(oscuro ? 0.9 : 0.8);
      const cMuros = [tonos.muro.clone(), tonos.muro.clone().lerp(C("tierra_alta"), 0.25), tonos.muro.clone().lerp(C("costa"), 0.25),
        tonos.muro.clone().lerp(tonos.pavimento, 0.4), tonos.muro.clone().lerp(tonos.secundario, 0.18), tonos.muro.clone().lerp(tonos.verde, 0.18)];
      const cZoc = tonos.muro.clone().lerp(tonos.asfalto, 0.45), cLosa = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(0.88);
      const cLamina = tonos.techo.clone().lerp(tonos.linea, 0.25), cVidrio = tonos.agua.clone().lerp(tonos.linea, 0.45).multiplyScalar(oscuro ? 0.6 : 0.55);
      const cLuz = C("luces", "acento"), cAcento = C("acento");
      const cPuerta = C("tierra_alta").lerp(tonos.asfalto, 0.35).multiplyScalar(0.75), cHueco = tonos.linea.clone().lerp(tonos.asfalto, 0.5).multiplyScalar(0.45);
      const cMetal = tonos.linea.clone().lerp(tonos.pavimento, 0.35), cTanque = tonos.muro.clone().lerp(tonos.linea, 0.3).lerp(C("costa"), 0.12);
      const cConcreto = tonos.pavimento.clone().lerp(tonos.muro, 0.35), cConcO = cConcreto.clone().multiplyScalar(0.72);
      const cPoste = tonos.pavimento.clone().lerp(tonos.muro, 0.5).multiplyScalar(oscuro ? 1.1 : 0.95);
      const cCable = tonos.linea.clone().lerp(tonos.asfalto, 0.55).multiplyScalar(oscuro ? 0.9 : 0.45);
      const cAisl = tonos.muro.clone().lerp(C("costa"), 0.2).multiplyScalar(1.1);
      const cGrava = tonos.pavimento.clone().lerp(tonos.arena, 0.45).multiplyScalar(0.8);
      const cRelleno = C("tierra_media").lerp(tonos.muro, 0.3).multiplyScalar(0.82), cTierra = C("tierra_alta").lerp(C("tierra_media"), 0.5).multiplyScalar(0.78);
      const cTierra2 = C("tierra_media").lerp(tonos.asfalto, 0.25).multiplyScalar(0.72);
      const cHumedo = cTierra.clone().lerp(tonos.agua, 0.35).multiplyScalar(0.6);
      const cAguaC = tonos.agua.clone().lerp(C("costa"), 0.45).multiplyScalar(oscuro ? 1.6 : 1.1).lerp(tonos.agua.clone().lerp(C("tierra_media"), 0.6), 0.55);
      const cEspuma = tonos.muro.clone().lerp(tonos.agua, 0.3).multiplyScalar(oscuro ? 1.2 : 1.0);
      const cGrano = C("tierra_alta").lerp(tonos.arena, 0.3).multiplyScalar(oscuro ? 1.2 : 0.95);
      const cPolvo = tonos.arena.clone().lerp(tonos.muro, 0.4).lerp(C("tierra_alta"), 0.25).multiplyScalar(noche ? 0.32 : 1);
      const cCopa = tonos.verde.clone().lerp(tonos.campo2, 0.15).multiplyScalar(oscuro ? 1.2 : 0.82);
      const cTronco = oscuro ? tonos.linea.clone().lerp(tonos.muro, 0.6) : tonos.linea.clone().lerp(tonos.techo, 0.4);
      const cCarton = C("tierra_alta").lerp(tonos.arena, 0.4), cPlast = [C("costa").lerp(tonos.muro, 0.2), tonos.bien.clone().lerp(tonos.muro, 0.3), tonos.mal.clone().lerp(tonos.muro, 0.3)];
      const cLlanta = tonos.asfalto.clone().multiplyScalar(0.55);
      let cGrieta = cHueco, cChorro = cEspuma.clone();
      // PLANO (modo 4): la tierra del estilo es el mismo azul del fondo y todo el corte salía negro. Aquí cada cosa del corte
      // toma un VALOR propio entre el fondo y la línea: el hueco, lo más oscuro; la tierra, medio; el concreto, más claro;
      // el agua, clara; la grieta y el borde del hueco, en el acento; y todo lo del mecanismo lleva su línea clara.
      const PL = ES.modo === 4, cLin = lin(COL.linea), cFon = tonos.suelo.clone();
      const cVacio = PL ? lin(COL.mar_hondo || COL.fondo).lerp(cLin, 0.03) : null;
      if (PL) {
        const F = (k) => cFon.clone().lerp(cLin, k);
        cAsfC.copy(F(0.55)); cGrava.copy(F(0.44)); cRelleno.copy(F(0.36)); cTierra.copy(F(0.3)); cTierra2.copy(F(0.25));
        cHumedo.copy(F(0.2).lerp(cAcento, 0.12));
        cConcreto.copy(F(0.55)); cConcO.copy(F(0.4));
        cAguaC.copy(F(0.72)); cEspuma.copy(cLin);
        cGrano.copy(cAcento.clone().lerp(cLin, 0.45)); cPolvo.copy(F(0.45));
        cGrieta = cAcento.clone(); cChorro = cLin.clone();
      }

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K;
        const r = p.rumbo * PI / 180, ux = Math.cos(r), uy = Math.sin(r);
        const sem = p.semilla * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const BOCA = p.etapa === "boca" || p.hasta === "boca";
        const G = geo(p.casas, p.proporcion_hondo_ancho), L = G.L, H = G.H, D = BOCA ? 0.03 : G.D, ZC = G.zc, CU = G.cu, iC = G.iC;
        const CAEN = !!p.casas_caen && !BOCA, PH = TAU * hz(1, 1);
        const y0 = ctx.suelo(p.x, p.y);
        // ESP: en la boca, la acera de enfrente se arma con el mismo código en espejo por la raya del centro
        let ESP = 0;
        const mv = (v) => (ESP ? 2 * VM - v : v);
        const W2 = (u, v0) => { const v = mv(v0); return [p.x + (u * ux - v * uy) * M, p.y + (u * uy + v * ux) * M]; };
        const E = (u, v, z) => { const [x, y] = W2(u, v); return [x, y0 + (D + z) * M, -y]; };
        const Z = (z) => y0 + (D + z) * M;
        const wd = (du, dv0, dz) => { const dv = ESP ? -dv0 : dv0; return [du * ux - dv * uy, dz, -(du * uy + dv * ux)]; };
        const ruido = (x, y, cel, k) => {
          const fx = x / cel, fy = y / cel, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
          const q = (a, b) => hz((a & 4095) * 4099 + (b & 4095), k), sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
          return (q(ix, iy) * (1 - sx) + q(ix + 1, iy) * sx) * (1 - sy) + (q(ix, iy + 1) * (1 - sx) + q(ix + 1, iy + 1) * sx) * sy;
        };
        const nueva = () => malla.nueva();
        const solido = nueva(), equipo = nueva(), vidrio = nueva(), focos = nueva(), veg = nueva(), cabos = nueva();
        const cercaC = nueva(), cercaL = nueva();
        const EL = [nueva(), nueva(), nueva(), nueva()];     // 0 colector · 1 grieta · 2 hueco · 3 casas
        const casaC = { s: nueva(), v: nueva() };           // la casa del centro que cae (casas_caen)
        // ---- primitivas (luz horneada)
        const cara = (acc, P, col, ref) => {
          const [A, B, , Dd] = P, e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [Dd[0] - A[0], Dd[1] - A[1], Dd[2] - A[2]];
          let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
          const n = Math.hypot(nx, ny, nz) || 1; nx /= n; ny /= n; nz /= n;
          if (ref ? nx * ref[0] + ny * ref[1] + nz * ref[2] < 0 : ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
          const l = sombra(nx, ny, nz), q = acc.pos.length / 3;
          for (const v of P) { acc.pos.push(v[0], v[1], v[2]); acc.col.push(col.r * l, col.g * l, col.b * l); }
          if (ESP) acc.idx.push(q, q + 2, q + 1, q, q + 3, q + 2); else acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);    // el espejo invierte el giro
        };
        const caja = (acc, u0, u1, v0, v1, z0, z1, col, op = {}) => {
          const P = E;
          if (!op.sinTope) cara(acc, [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], op.tope || col, [0, 1, 0]);
          cara(acc, [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], op.frente || col, wd(0, -1, 0));
          cara(acc, [P(u1, v1, z0), P(u0, v1, z0), P(u0, v1, z1), P(u1, v1, z1)], col, wd(0, 1, 0));
          cara(acc, [P(u0, v1, z0), P(u0, v0, z0), P(u0, v0, z1), P(u0, v1, z1)], col, wd(-1, 0, 0));
          cara(acc, [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], col, wd(1, 0, 0));
        };
        const cilZ = (acc, u, v, z0, z1, R0, n, col, tapa, R1) => {
          const Rb = R1 === undefined ? R0 : R1;
          for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n, am = (a0 + a1) / 2;
            cara(acc, [E(u + R0 * Math.cos(a0), v + R0 * Math.sin(a0), z0), E(u + R0 * Math.cos(a1), v + R0 * Math.sin(a1), z0),
              E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1)], col, wd(Math.cos(am), Math.sin(am), 0)); }
          if (tapa) { const Cc = E(u, v, z1);
            for (let i = 0; i < n; i++) { const a0 = TAU * i / n, a1 = TAU * (i + 1) / n;
              cara(acc, [Cc, E(u + Rb * Math.cos(a0), v + Rb * Math.sin(a0), z1), E(u + Rb * Math.cos(a1), v + Rb * Math.sin(a1), z1), Cc], tapa, [0, 1, 0]); } }
        };
        const barra = (acc, a, b, R0, col, n = 6) => {
          const A = E(...a), B = E(...b), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d) || 1, ax = d.map((x) => x / l);
          let p1 = Math.abs(ax[1]) < 0.9 ? [ax[2], 0, -ax[0]] : [1, 0, 0]; const pl = Math.hypot(...p1) || 1; p1 = p1.map((x) => x / pl);
          const p2 = [ax[1] * p1[2] - ax[2] * p1[1], ax[2] * p1[0] - ax[0] * p1[2], ax[0] * p1[1] - ax[1] * p1[0]], rr = R0 * M;
          const o = (t) => [0, 1, 2].map((j) => (Math.cos(t) * p1[j] + Math.sin(t) * p2[j]) * rr), S = (P, v) => [P[0] + v[0], P[1] + v[1], P[2] + v[2]];
          for (let i = 0; i < n; i++) { const t0 = TAU * i / n, t1 = TAU * (i + 1) / n; cara(acc, [S(A, o(t0)), S(A, o(t1)), S(B, o(t1)), S(B, o(t0))], col, o((t0 + t1) / 2)); }
        };
        const poli = (acc, pts, R0, col, n = 5) => { for (let i = 0; i + 1 < pts.length; i++) barra(acc, pts[i], pts[i + 1], R0, col, n); };
        const colgar = (A, B, sag, n) => { const out = []; for (let i = 0; i <= n; i++) { const f = i / n; out.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f - sag * 4 * f * (1 - f)]); } return out; };
        const solid = (acc, arr, P, rx, ry, rz, rot, col) => {
          const cr = Math.cos(rot), sr = Math.sin(rot), c = new THREE.Color();
          for (let i = 0; i < arr.length; i += 9) {
            const w = [];
            for (let j = 0; j < 9; j += 3) { const x = arr[i + j] * rx, y = arr[i + j + 1] * ry, z = arr[i + j + 2] * rz; w.push([P[0] + (x * cr - z * sr) * M, P[1] + y * M, P[2] + (x * sr + z * cr) * M]); }
            const e1 = [w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]], e2 = [w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]];
            let nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
            const n = Math.hypot(nx, ny, nz) || 1; c.copy(col).multiplyScalar(sombra(nx / n, Math.abs(ny / n), nz / n));
            const q = acc.pos.length / 3;
            for (const x of w) { acc.pos.push(x[0], x[1], x[2]); acc.col.push(c.r, c.g, c.b); }
            if (ESP) acc.idx.push(q, q + 2, q + 1); else acc.idx.push(q, q + 1, q + 2);
          }
        };
        // ¿cae dentro del hueco final? (para quitar con el cráter lo que pisa: rayas, bordillo, detalles de acera)
        const Pfin = perfil(2, G, CAEN, PH);
        const dentroB = (u, v0, m) => { const dv = mv(v0) - VH; return Math.hypot(u, dv) < rbF(Math.atan2(dv, u), PH) + 0.25 + 0.3 * m; };
        const dentro = BOCA ? (u, v, m = 0.8) => dentroB(u, v, m)
          : (u, v, m = 0.8) => { const th = Math.atan2(v - VC, u), d = Math.hypot(u, v - VC); return v >= VC - 0.01 && d < rad(Pfin, 1, th) + m; };
        const dentroCalle = BOCA ? dentro : (u, v, m = 0.8) => Math.hypot(u, v - VC) < R * 1.15 + m;
        const accDe = (u, v, base) => (dentro(u, v) ? (dentroCalle(u, v) ? cercaC : cercaL) : base);

        // ================= la tierra en capas (genérica: el orden y los hondos no se afirman)
        const tonoTierra = (a, z, k) => {
          const b = 0.25 * (ruido(a, z, 3, k) - 0.5), g = 0.86 + 0.14 * ruido(a, z, 0.6, k + 1);
          let c;
          if (z > -0.32 + b * 0.2) c = cAsfC.clone();
          else if (z > -1.1 + b) c = cGrava.clone().multiplyScalar(0.9 + 0.2 * ruido(a, z, 0.25, k + 2));
          else if (z > -4.6 + 2 * b) c = cRelleno.clone().lerp(cTierra, liso(-3.6, -4.8, z));
          else c = cTierra.clone().lerp(cTierra2, liso(-0.45 * D, -0.7 * D, z + 2 * b)).multiplyScalar(0.9 + 0.1 * Math.sin(z * 2.1 + a * 0.05));
          return c.multiplyScalar(g);
        };
        const zTop = (v) => (v < VAB ? 0 : v < VFA ? S0 : SL);
        const zTopR = (v) => zTop(BOCA && v < VM ? 2 * VM - v : v);      // en coordenadas reales (la boca tiene dos lados)

        // ================= la CARA DEL CORTE (viva: se abre con el hueco) — dos rejillas, a la izquierda y a la derecha de u = 0
        const ZF1 = pasos(-D, ZC - RO, 0.45), ZF2 = pasos(ZC + RO, 0, 0.3), ZF = ZF1.concat(ZF2), gap = ZF1.length - 1;
        const COLS = [pasos(-L, 0, 0.5), pasos(0, L, 0.5)];
        const nF = (COLS[0].length + COLS[1].length) * ZF.length;
        const fU = new Float32Array(nF), fZ = new Float32Array(nF), fJ = new Int32Array(nF), fS = new Int8Array(nF), fBase = new Float32Array(nF * 3), fWet = new Float32Array(nF * 3);
        const fIdx = [];
        { let q = 0; const lf = sombra(...wd(0, -1, 0));
          COLS.forEach((US, side) => { const q0 = q, nu = US.length;
            ZF.forEach((z, j) => US.forEach((u) => {
              fU[q] = u; fZ[q] = z; fJ[q] = j; fS[q] = side;
              const c = tonoTierra(u, z, 3).multiplyScalar(lf), w = cHumedo.clone().multiplyScalar(lf * (0.9 + 0.2 * ruido(u, z, 0.8, 9)));
              fBase.set([c.r, c.g, c.b], q * 3); fWet.set([w.r, w.g, w.b], q * 3); q++; }));
            for (let j = 0; j < ZF.length - 1; j++) { if (j === gap) continue;
              for (let i = 0; i < nu - 1; i++) { const a = q0 + j * nu + i, b = a + 1, c = a + nu, d = c + 1; fIdx.push(a, b, c, b, d, c); } } }); }
        const viva = (nv, idx, orden, op) => {
          const g = new THREE.BufferGeometry(), pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3);
          g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx);
          const mat = malla.material(op || {}); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m);
          return { g, pos, col, mat, m };
        };
        const vFace = viva(nF, fIdx, 2, { desfase: 0 });

        // ================= la SUPERFICIE de arriba (viva: rejilla polar desde el centro del hueco, que se abre con el cráter)
        const NTt = 150, NJt = 64;
        const thT = [], rmT = [];
        for (let i = 0; i <= NTt; i++) { const th = PI * i / NTt, c = Math.cos(th), s = Math.sin(th);
          let rm = 1e9; if (Math.abs(c) > 1e-6) rm = Math.min(rm, L / Math.abs(c)); if (s > 1e-6) rm = Math.min(rm, VB / s);
          thT.push(th); rmT.push(rm); }
        const tIdx = [];
        for (let i = 0; i < NTt; i++) for (let j = 0; j < NJt; j++) { const a = i * (NJt + 1) + j, b = a + 1, c = a + NJt + 1, d = c + 1; tIdx.push(a, c, b, b, c, d); }
        const vTop = viva((NTt + 1) * (NJt + 1), tIdx, 2, { desfase: 1, textura: 0.4, sombra: 0.8 });
        const lTop = sombra(0, 1, 0);

        // ================= el HUECO: la pared por dentro (media vuelta detrás de la cara) y su piso
        const NTw = 48, NSw = 40, NRf = 5;
        const wIdx = [];
        for (let i = 0; i < NTw; i++) for (let j = 0; j < NSw; j++) { const a = i * (NSw + 1) + j, b = a + 1, c = a + NSw + 1, d = c + 1; wIdx.push(a, b, c, b, d, c); }
        const nW = (NTw + 1) * (NSw + 1), pIdx = [], pB = nW;
        for (let i = 0; i < NTw; i++) for (let j = 0; j < NRf; j++) { const a = pB + i * (NRf + 1) + j, b = a + 1, c = a + NRf + 1, d = c + 1; pIdx.push(a, b, c, b, d, c); }
        const vHueco = viva(nW + (NTw + 1) * (NRf + 1), wIdx.concat(pIdx), 3, { desfase: 1 });
        vHueco.mat.uniforms.cTinte.value.copy(cAcento);
        const lW = []; for (let i = 0; i <= NTw; i++) { const th = PI * i / NTw; lW.push(sombra(...wd(-Math.cos(th), -Math.sin(th), 0.15))); }
        { const lf = sombra(0, 1, 0);       // el piso: tierra mojada (los colores no cambian)
          for (let i = 0; i <= NTw; i++) for (let j = 0; j <= NRf; j++) { const c = cHumedo.clone().lerp(cTierra2, 0.4 * hz(i * 7 + j, 60)).multiplyScalar(lf * 0.8);
            vHueco.col.set([c.r, c.g, c.b], (pB + i * (NRf + 1) + j) * 3); } }

        // ================= los cabos (u = ±L) y el fondo (v = VB): la tierra con el hueco del colector
        for (const su of [-1, 1]) {
          const u = su * L, VS = pasos(VC, VB, 0.4), ZS = pasos(-D, 0, 0.4), q0 = cabos.pos.length / 3, nv = VS.length, l = sombra(...wd(su, 0, 0));
          ZS.forEach((z) => VS.forEach((v) => { const c = tonoTierra(v + 50 * su, z, 5); const P = E(u, v, z >= -0.001 ? zTop(v) : z); cabos.pos.push(...P); cabos.col.push(c.r * l, c.g * l, c.b * l); }));
          for (let j = 0; j < ZS.length - 1; j++) for (let i = 0; i < nv - 1; i++) {
            const vm = (VS[i] + VS[i + 1]) / 2, zm = (ZS[j] + ZS[j + 1]) / 2;
            if (Math.hypot(vm - VC, zm - ZC) < RO - 0.05) continue;
            const a = q0 + j * nv + i, b = a + 1, c = a + nv, d = c + 1; cabos.idx.push(a, b, c, b, d, c); }
          for (let i = 0; i < 16; i++) { const a0 = PI * i / 16, a1 = PI * (i + 1) / 16;
            cara(EL[0], [E(u, VC + RI * Math.sin(a0), ZC + RI * Math.cos(a0)), E(u, VC + RO * Math.sin(a0), ZC + RO * Math.cos(a0)),
              E(u, VC + RO * Math.sin(a1), ZC + RO * Math.cos(a1)), E(u, VC + RI * Math.sin(a1), ZC + RI * Math.cos(a1))], cConcO, wd(su, 0, 0)); }
        }
        cara(cabos, [E(-L, VB, -D), E(L, VB, -D), E(L, VB, SL), E(-L, VB, SL)], cTierra, wd(0, 1, 0));

        // ================= el colector: media caña de concreto genérico (sin forma ni medidas afirmadas), juntas y agua
        const NTc = 18, ZL = ZC - RI + RI * 0.55, CUER = Math.sqrt(Math.max(0.01, RI * RI - (ZL - ZC) * (ZL - ZC)));
        const UG = 0.55;            // medio hueco del tramo que se rompe (en el cráter)
        const colMed = nueva(), colRoto = nueva();
        const media = (acc, u0, u1, desc) => {     // un tramo de media caña de u0 a u1 (desc: cuánto baja su punta derecha)
          const zz = (u) => ZC - (desc || 0) * (u - u0) / Math.max(0.01, u1 - u0);
          for (let i = 0; i < NTc; i++) { const a0 = PI * i / NTc, a1 = PI * (i + 1) / NTc, am = (a0 + a1) / 2;
            const ci = cConcreto.clone().multiplyScalar(0.62 + 0.25 * Math.sin(am)), co = cConcreto.clone().multiplyScalar(0.8);
            cara(acc, [E(u0, VC + RI * Math.sin(a0), zz(u0) + RI * Math.cos(a0)), E(u1, VC + RI * Math.sin(a0), zz(u1) + RI * Math.cos(a0)),
              E(u1, VC + RI * Math.sin(a1), zz(u1) + RI * Math.cos(a1)), E(u0, VC + RI * Math.sin(a1), zz(u0) + RI * Math.cos(a1))], ci, wd(0, -Math.sin(am), -Math.cos(am)));
            cara(acc, [E(u0, VC + RO * Math.sin(a0), zz(u0) + RO * Math.cos(a0)), E(u1, VC + RO * Math.sin(a0), zz(u1) + RO * Math.cos(a0)),
              E(u1, VC + RO * Math.sin(a1), zz(u1) + RO * Math.cos(a1)), E(u0, VC + RO * Math.sin(a1), zz(u0) + RO * Math.cos(a1))], co, wd(0, Math.sin(am), Math.cos(am))); }
          for (const sg of [1, -1]) cara(acc, [E(u0, VC - 0.01, zz(u0) + sg * RI), E(u1, VC - 0.01, zz(u1) + sg * RI), E(u1, VC - 0.01, zz(u1) + sg * RO), E(u0, VC - 0.01, zz(u0) + sg * RO)], cConcreto, wd(0, -1, 0));
          for (const uu of [u0, u1]) for (let i = 0; i < NTc; i++) { const a0 = PI * i / NTc, a1 = PI * (i + 1) / NTc;
            cara(acc, [E(uu, VC + RI * Math.sin(a0), zz(uu) + RI * Math.cos(a0)), E(uu, VC + RO * Math.sin(a0), zz(uu) + RO * Math.cos(a0)),
              E(uu, VC + RO * Math.sin(a1), zz(uu) + RO * Math.cos(a1)), E(uu, VC + RI * Math.sin(a1), zz(uu) + RI * Math.cos(a1))], cConcO, wd(uu === u0 ? -1 : 1, 0, 0)); }
          const zw = (u) => zz(u) - ZC + ZL;
          cara(acc, [E(u0, VC - 0.005, zw(u0)), E(u1, VC - 0.005, zw(u1)), E(u1, VC + CUER, zw(u1)), E(u0, VC + CUER, zw(u0))], cAguaC, [0, 1, 0]);
          cara(acc, [E(u0, VC - 0.03, zz(u0) - RI), E(u1, VC - 0.03, zz(u1) - RI), E(u1, VC - 0.03, zw(u1)), E(u0, VC - 0.03, zw(u0))], cAguaC.clone().multiplyScalar(0.7), wd(0, -1, 0));
        };
        media(EL[0], -L, -1.6); media(EL[0], 1.6, L); media(colMed, -1.6, 1.6);
        media(colRoto, -1.6, -UG, 0.35); media(colRoto, UG + 0.1, 1.6, -0.3);
        for (let u = -L + 2.4; u < L - 1; u += 2.4) { if (Math.abs(u) < 1.7) continue;
          for (let i = 0; i < NTc; i++) { const a0 = PI * i / NTc, a1 = PI * (i + 1) / NTc, R2 = RI - 0.05, am = (a0 + a1) / 2;
            cara(EL[0], [E(u - 0.07, VC + R2 * Math.sin(a0), ZC + R2 * Math.cos(a0)), E(u + 0.07, VC + R2 * Math.sin(a0), ZC + R2 * Math.cos(a0)),
              E(u + 0.07, VC + R2 * Math.sin(a1), ZC + R2 * Math.cos(a1)), E(u - 0.07, VC + R2 * Math.sin(a1), ZC + R2 * Math.cos(a1))], cConcO, wd(0, -Math.sin(am), -Math.cos(am))); }
          caja(EL[0], u - 0.08, u + 0.08, VC - 0.02, VC + 0.01, ZC + RI, ZC + RO, cConcO, { sinTope: true });
          caja(EL[0], u - 0.08, u + 0.08, VC - 0.02, VC + 0.01, ZC - RO, ZC - RI, cConcO, { sinTope: true }); }
        // la GRIETA: una raja en zigzag que da la vuelta por la corona del colector
        { const NG = 22;
          for (let k = 0; k < NG; k++) { const p0 = 1.45 * k / NG, p1 = 1.45 * (k + 1) / NG, R2 = RO + 0.02;
            const uA = 0.18 * Math.sin(p0 * 9 + 1), uB = 0.18 * Math.sin(p1 * 9 + 1), w0 = 0.07 + 0.05 * Math.sin(p0 * 5), w1 = 0.07 + 0.05 * Math.sin(p1 * 5);
            cara(EL[1], [E(uA - w0, VC + R2 * Math.sin(p0), ZC + R2 * Math.cos(p0)), E(uA + w0, VC + R2 * Math.sin(p0), ZC + R2 * Math.cos(p0)),
              E(uB + w1, VC + R2 * Math.sin(p1), ZC + R2 * Math.cos(p1)), E(uB - w1, VC + R2 * Math.sin(p1), ZC + R2 * Math.cos(p1))], cGrieta, wd(0, Math.sin(p0), Math.cos(p0))); }
          cara(EL[1], [E(-0.15, VC - 0.02, ZC + RI), E(0.2, VC - 0.02, ZC + RI), E(0.12, VC - 0.02, ZC + RO), E(-0.05, VC - 0.02, ZC + RO)], cGrieta, wd(0, -1, 0)); }

        // ================= LA LÍNEA del corte (en plano: el estilo no trae tinta): trazos planos de ancho en metros, pegados
        // delante de la cara (v = VC − 0.06) o sobre la calle. Fijos: el colector (sus bordes, el agua, las juntas) y la grieta.
        const VL = VC - 0.06;
        const trazo = (acc, pts, w, c, suelo) => {
          for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], du = b[0] - a[0], dv = b[1] - a[1], dz = b[2] - a[2];
            let o, t; if (suelo) { const l = Math.hypot(du, dv) || 1; o = [-dv / l * w / 2, du / l * w / 2, 0]; t = [du / l * w / 2, dv / l * w / 2, 0]; }
            else { const l = Math.hypot(du, dz) || 1; o = [-dz / l * w / 2, 0, du / l * w / 2]; t = [du / l * w / 2, 0, dz / l * w / 2]; }
            const q = acc.pos.length / 3;
            for (const [p0, sa, sb] of [[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, 1]]) { acc.pos.push(...E(p0[0] + sa * t[0] + sb * o[0], p0[1] + sa * t[1] + sb * o[1], p0[2] + sa * t[2] + sb * o[2])); acc.col.push(c.r, c.g, c.b); }
            acc.idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
        };
        const linCol = nueva(), linColMed = nueva(), WL = 0.14;
        if (PL) {
          const ZLc = ZC - RI + RI * 0.55;
          for (const [a, b, acc] of [[-L, -1.6, linCol], [1.6, L, linCol], [-1.6, 1.6, linColMed]]) {
            for (const z of [ZC + RO, ZC + RI, ZC - RI, ZC - RO]) trazo(acc, [[a, VL, z], [b, VL, z]], WL, cLin);
            trazo(acc, [[a, VL, ZLc], [b, VL, ZLc]], WL * 0.8, cLin); }
          for (let u = -L + 2.4; u < L - 1; u += 2.4) { if (Math.abs(u) < 1.7) continue;
            trazo(linCol, [[u, VL, ZC + RI], [u, VL, ZC + RO]], WL * 0.7, cLin); trazo(linCol, [[u, VL, ZC - RO], [u, VL, ZC - RI]], WL * 0.7, cLin); }
          for (const su of [-1, 1]) trazo(linCol, [[su * L, VL, -G.D], [su * L, VL, SL]], WL, cLin);
          // la grieta: su raja en zigzag cruza la pared del colector, con borde claro
          const gz = [[-0.15, ZC + RI], [0.2, ZC + RI], [0.12, ZC + RO], [-0.05, ZC + RO], [-0.15, ZC + RI]];
          trazo(linColMed, gz.map(([u, z]) => [u, VL - 0.01, z]), WL * 0.8, cLin);
        }


        // ================= arriba: bordillo, raya, tragantes, árboles (en la boca, dos veces: la acera de enfrente en espejo)
        const luminarias = [];
        for (const lado of BOCA ? [0, 1] : [0]) { ESP = lado; const SO = lado ? 7777 : 0;
        for (let u = -L; u < L - 0.01; u += 1) caja(accDe(u + 0.5, VAB, equipo), u, u + 1, VAB - 0.12, VAB + 0.12, 0, S0 + 0.03, cBord, {});
        if (!lado) for (let u = -L + 1; u < L - 3; u += 6) {
          if (!BOCA) { caja(accDe(u + 1.5, 3.6, equipo), u, u + 3, 3.52, 3.68, 0, 0.03, cRaya, {}); continue; }
          for (let w = u; w < u + 2.99; w += 0.5) caja(accDe(w + 0.25, 3.6, equipo), w, w + 0.5, 3.52, 3.68, 0, 0.03, cRaya, {}); }
        for (let u = -L; u < L - 0.01; u += 2) caja(accDe(u + 1, VAB - 0.5, equipo), u, u + 2, VAB - 0.56, VAB - 0.44, 0, 0.025, cRaya.clone().multiplyScalar(0.8), {});
        const TRU = (lado ? [-(R + 15), R + 4] : [-(R + 6), R + 14]).filter((u) => Math.abs(u) < L - 2);
        TRU.forEach((u, k) => {        // tragante en la cuneta: rejilla, boca en el bordillo; el primero con basura atorada
          caja(equipo, u - 0.55, u + 0.55, VAB - 0.92, VAB - 0.08, -0.05, 0.03, cHueco);
          for (let b = -0.45; b <= 0.46; b += 0.15) caja(equipo, u + b - 0.03, u + b + 0.03, VAB - 0.88, VAB - 0.12, 0.0, 0.05, cMetal);
          caja(equipo, u - 0.55, u + 0.55, VAB + 0.1, VAB + 0.14, 0.05, 0.14, cHueco);
          if (k === 0 && !lado) {
            for (let j = 0; j < 7; j++) { const du = -0.5 + hz(j, 90), dv = -0.2 - 0.6 * hz(j, 91), c = j < 3 ? cCarton : cPlast[j % 3];
              const s = 0.12 + 0.12 * hz(j, 92), rot = TAU * hz(j, 93);
              solid(equipo, ico, E(u + du, VAB + dv, 0.06 + s * 0.4), s * 1.4, s * 0.5, s, rot, c); }
            for (let i = 0; i < 14; i++) { const a0 = TAU * i / 14, a1 = TAU * (i + 1) / 14, uu = u + 0.95, vv = VAB - 0.55;
              cara(equipo, [E(uu + 0.38 * Math.cos(a0), vv + 0.38 * Math.sin(a0), 0.02), E(uu + 0.38 * Math.cos(a1), vv + 0.38 * Math.sin(a1), 0.02),
                E(uu + 0.38 * Math.cos(a1), vv + 0.38 * Math.sin(a1), 0.24), E(uu + 0.38 * Math.cos(a0), vv + 0.38 * Math.sin(a0), 0.24)], cLlanta, wd(Math.cos(a0), Math.sin(a0), 0));
              cara(equipo, [E(uu + 0.38 * Math.cos(a0), vv + 0.38 * Math.sin(a0), 0.24), E(uu + 0.38 * Math.cos(a1), vv + 0.38 * Math.sin(a1), 0.24),
                E(uu + 0.2 * Math.cos(a1), vv + 0.2 * Math.sin(a1), 0.24), E(uu + 0.2 * Math.cos(a0), vv + 0.2 * Math.sin(a0), 0.24)], cLlanta.clone().multiplyScalar(1.2), [0, 1, 0]); }
          }
        });
        const ARB = (lado ? [-(R + 17), R + 17] : [-(R + 10), R + 10, -(R + 24), R + 24]).filter((u) => Math.abs(u) < L - 2);
        ARB.forEach((u, k0) => { const k = k0 + SO, v = VAB + 1.1, acc = dentro(u, v, 1.5) ? cercaL : veg;
          caja(acc === veg ? equipo : cercaL, u - 0.6, u + 0.6, v - 0.6, v + 0.6, S0, S0 + 0.06, cPatio, {});
          const al = 5 + 2 * hz(k, 50), rc = 1.6 + 0.5 * hz(k, 51);
          cilZ(acc, u, v, S0, S0 + al * 0.5, 0.14, 8, cTronco, null);
          solid(acc, ico, E(u, v, S0 + al * 0.68), rc, al * 0.3, rc * 0.95, TAU * hz(k, 52), cCopa.clone().multiplyScalar(0.85 + 0.25 * hz(k, 53))); });

        // ================= los postes genéricos (sin afirmar cuántos cables), con su luminaria
        const VP = VAB + 0.45, PU = [];
        for (const sg of [-1, 1]) for (let u = R + 3 + (lado ? 7 : 0); u < L - 2; u += 14) PU.push(sg * u);
        PU.sort((a, b) => a - b);
        PU.forEach((u, j) => {
          cilZ(equipo, u, VP, S0, 9, 0.17, 10, cPoste, cPoste, 0.11);
          caja(equipo, u - 0.08, u + 0.08, VP - 0.9, VP + 0.9, 8.1, 8.25, cPoste.clone().multiplyScalar(0.85));
          for (const dv of [-0.75, 0, 0.75]) cilZ(equipo, u, VP + dv, 8.25, 8.5, 0.06, 6, cAisl, cAisl);
          poli(equipo, [[u, VP, 7.2], [u, VP - 1.2, 7.5], [u, VP - 2.0, 7.4]], 0.05, cMetal, 6);
          caja(equipo, u - 0.22, u + 0.22, VP - 2.3, VP - 1.8, 7.22, 7.4, cMetal.clone().multiplyScalar(0.8));
          luminarias.push([u, mv(VP - 2.05), 7.18]);
        });
        for (let j = 0; j + 1 < PU.length; j++) for (const dv of [-0.75, 0, 0.75]) {
          poli(equipo, colgar([PU[j], VP + dv, 8.5], [PU[j + 1], VP + dv, 8.5], 0.6 + 0.2 * hz(j + SO, 70), 10), 0.025, cCable, 4); }
        if (PU.length) for (const dv of [-0.45, 0.35]) {        // dos líneas de baja que siguen al último poste de cada lado
          poli(equipo, colgar([-L + 1, VP + dv, 6.8], [PU[0], VP + dv, 6.8], 0.4, 6), 0.025, cCable, 4);
          poli(equipo, colgar([PU[PU.length - 1], VP + dv, 6.8], [L - 1, VP + dv, 6.8], 0.4, 6), 0.025, cCable, 4); }

        // ================= las casas (fachada en v = VFA; fondo hacia +v)
        const ventana = (accS, accV, accF, u0, u1, z0, z1, k0, prender) => {
          const k = k0 + SO, v = VFA - 0.04, on = prender && noche && hz(k, 40) < 0.65;
          caja(accS, u0 - 0.1, u1 + 0.1, VFA - 0.12, VFA, z0 - 0.1, z1 + 0.1, cMuros[0].clone().multiplyScalar(1.12), {});
          cara(on ? accF : accV, [E(u0, v - 0.1, z0), E(u1, v - 0.1, z0), E(u1, v - 0.1, z1), E(u0, v - 0.1, z1)], on ? cLuz.clone().multiplyScalar(0.8 + 0.3 * hz(k, 41)) : cVidrio, wd(0, -1, 0));
          for (let b = 1; b < 4; b++) { const ub = u0 + (u1 - u0) * b / 4; barra(accS, [ub, v - 0.16, z0], [ub, v - 0.16, z1], 0.025, cMetal, 4); }
          caja(accS, u0 - 0.15, u1 + 0.15, VFA - 0.25, VFA, z0 - 0.16, z0 - 0.06, cZoc, {});
        };
        const casa = (i0, accS, accV, accF, pisos, prender) => {
          const i = i0 + SO, uc = CU[i0], hw = (W_LOTE - 1.0) * (0.88 + 0.12 * hz(i, 1)), u0 = uc - hw / 2, u1 = uc + hw / 2, hd = 8 + 2.5 * hz(i, 2);
          const Hc = 3.1 * pisos, col = cMuros[Math.floor(hz(i, 4) * cMuros.length) % cMuros.length].clone().multiplyScalar(0.92 + 0.14 * hz(i, 5));
          caja(accS, u0, u1, VFA, VFA + hd, SL, 0.7, cZoc, {});
          caja(accS, u0 + 0.05, u1 - 0.05, VFA + 0.05, VFA + hd, 0.7, Hc, col, { tope: cLosa });
          for (let f = 1; f < pisos; f++) caja(accS, u0 - 0.05, u1 + 0.05, VFA - 0.08, VFA + hd, 3.1 * f - 0.12, 3.1 * f + 0.1, col.clone().multiplyScalar(0.85), {});
          if (hz(i, 6) < 0.35 && pisos < 3) {       // lámina a dos aguas con alero
            const hc = Hc + 1.3;
            cara(accS, [E(u0 - 0.4, VFA - 0.6, Hc), E(u1 + 0.4, VFA - 0.6, Hc), E(u1 + 0.4, VFA + hd / 2, hc), E(u0 - 0.4, VFA + hd / 2, hc)], cLamina, wd(0, -1, 2));
            cara(accS, [E(u0 - 0.4, VFA + hd + 0.4, Hc), E(u1 + 0.4, VFA + hd + 0.4, Hc), E(u1 + 0.4, VFA + hd / 2, hc), E(u0 - 0.4, VFA + hd / 2, hc)], cLamina.clone().multiplyScalar(0.9), wd(0, 1, 2));
            for (const uu of [u0, u1]) cara(accS, [E(uu, VFA, Hc), E(uu, VFA + hd, Hc), E(uu, VFA + hd / 2, Hc + 1.3), E(uu, VFA + hd / 2, Hc + 1.3)], col, wd(uu === u0 ? -1 : 1, 0, 0));
          } else {                                   // losa con pretil y tinaco
            caja(accS, u0, u1, VFA, VFA + 0.25, Hc, Hc + 0.8, col, {}); caja(accS, u0, u1, VFA + hd - 0.25, VFA + hd, Hc, Hc + 0.8, col, {});
            caja(accS, u0, u0 + 0.25, VFA, VFA + hd, Hc, Hc + 0.8, col, {}); caja(accS, u1 - 0.25, u1, VFA, VFA + hd, Hc, Hc + 0.8, col, {});
            cilZ(accS, u0 + 1.4 + (hw - 2.8) * hz(i, 7), VFA + hd - 1.6, Hc, Hc + 1.4, 0.6, 14, cTanque, cTanque.clone().multiplyScalar(0.9));
          }
          const ud = u0 + 1.0 + (hw - 3.2) * hz(i, 9);
          caja(accS, ud - 0.1, ud + 1.1, VFA - 0.1, VFA, SL, 2.35, cZoc, {});
          cara(accS, [E(ud, VFA - 0.12, SL + 0.03), E(ud + 1.0, VFA - 0.12, SL + 0.03), E(ud + 1.0, VFA - 0.12, 2.2), E(ud, VFA - 0.12, 2.2)], cPuerta, wd(0, -1, 0));
          for (const [a, b] of [[u0 + 0.7, ud - 0.4], [ud + 1.5, u1 - 0.7]]) if (b - a > 1.3) { const m = (a + b) / 2, ww = Math.min(2.0, b - a - 0.3); ventana(accS, accV, accF, m - ww / 2, m + ww / 2, 1.1, 2.2, i0 * 10 + (a < ud ? 3 : 4), prender); }
          for (let f = 1; f < pisos; f++) for (let q = 0; q < 2; q++) { const m = u0 + hw * (q + 0.5) / 2; ventana(accS, accV, accF, m - 0.9, m + 0.9, 3.1 * f + 1.0, 3.1 * f + 2.2, i0 * 10 + 5 + f * 2 + q, prender); }
          return { u0, u1, hd, Hc };
        };
        const CASAS = [];
        CU.forEach((uc, i) => {
          if (CAEN && i === iC) { CASAS.push(casa(i, casaC.s, casaC.v, casaC.v, 3, false)); return; }
          CASAS.push(casa(i, EL[3], vidrio, focos, !lado && hz(i + SO, 3) < 0.45 ? 2 : 1, true));     // enfrente, de una planta: el picado ve la calle
        });
        // muros de patio entre lotes y el muro del fondo
        for (let i = 0; i <= CU.length; i++) { const ub = (i < CU.length ? CU[i] : CU[CU.length - 1] + W_LOTE) - W_LOTE / 2;
          if (Math.abs(ub) > L - 0.3) continue;
          const acc = CAEN && (i === iC || i === iC + 1) ? casaC.s : solido;
          caja(acc, ub - 0.12, ub + 0.12, VFA + 7.5, VB - 0.1, SL, 2.2, cZoc.clone().lerp(cMuros[0], 0.5), {}); }
        caja(solido, -L, L, VB - 0.3, VB, SL, 2.2, cZoc.clone().lerp(cMuros[0], 0.5), {});
        // patios con algo de verde detrás de cada casa
        CU.forEach((uc, i) => { if (CAEN && i === iC) return; const c = CASAS[i], v0 = VFA + c.hd + 0.4;
          if (VB - 0.6 - v0 > 1) caja(veg, uc - 2.2, uc + 1.4, v0 + 0.3, Math.min(VB - 0.6, v0 + 3), SL, SL + 0.04, cPatio, {}); });
        }
        ESP = 0;

        // en la boca no hay corte: nada de la cara, los cabos, el colector ni la grieta (quedan vacías y no se ponen)
        if (BOCA) for (const a of [cabos, EL[0], EL[1], colMed, colRoto, linCol, linColMed]) { a.pos.length = 0; a.col.length = 0; a.idx.length = 0; }
        // ================= LA BOCA: la calle sigue más allá de la cuadra, el borde roto, las grietas y lo oscuro de adentro
        const extB = nueva(), rotoB = nueva(), grietB = nueva(), anilloB = nueva();
        let vTopB = null, vBoca = null, mTapa = null, NTb = 0, NJb = 0, NSb = 0, rmB = null, lB = null;
        if (BOCA) {
          const lT = sombra(0, 1, 0);
          const plano = (acc, u0, u1, v0, v1, z, col) => cara(acc, [E(u0, v0, z), E(u1, v0, z), E(u1, v1, z), E(u0, v1, z)], col.clone().multiplyScalar(lT), [0, 1, 0]);
          // la calle sigue a los dos lados de la cuadra (sin casas): calzada, rayas, bordillos, aceras y un borde de tierra
          for (const su of [-1, 1]) { const a0 = su > 0 ? L : -L - EXT, a1 = su > 0 ? L + EXT : -L;
            plano(extB, a0, a1, 2 * VM - VAB, VAB, 0, cAsf);
            plano(extB, a0, a1, VAB, VFA, S0, cAcera); plano(extB, a0, a1, 2 * VM - VFA, 2 * VM - VAB, S0, cAcera);
            plano(extB, a0, a1, VFA, VFA + 6, SL, cLote); plano(extB, a0, a1, 2 * VM - VFA - 6, 2 * VM - VFA, SL, cLote);
            for (let u = a0; u < a1 - 0.01; u += 2) for (const vb of [VAB, 2 * VM - VAB]) caja(extB, u, u + 2, vb - 0.12, vb + 0.12, 0, S0 + 0.03, cBord, {});
            for (let u = a0 + 1; u < a1 - 3; u += 6) caja(extB, u, u + 3, 3.52, 3.68, 0, 0.03, cRaya, {});
            for (const vr of [VAB - 0.5, 2 * VM - VAB + 0.5]) caja(extB, a0, a1, vr - 0.06, vr + 0.06, 0, 0.025, cRaya.clone().multiplyScalar(0.8), {}); }
          // el asfalto roto del borde: losas de carpeta que se inclinan hacia adentro y asoman sobre lo oscuro
          const losaB = (acc, th, rho, hr, ht, psi, zt) => {
            const dc = Math.cos(th), ds = Math.sin(th), cs = Math.cos(psi), sp = Math.sin(psi), hzz = 0.13;
            const ar = [dc * cs, ds * cs, -sp], at = [-ds, dc, 0], az = [dc * sp, ds * sp, cs], c0 = [rho * dc, VH + rho * ds, zt];
            const V = (a, b, c) => E(c0[0] + ar[0] * a * hr + at[0] * b * ht + az[0] * c * hzz, c0[1] + ar[1] * a * hr + at[1] * b * ht + az[1] * c * hzz, c0[2] + ar[2] * a * hr + az[2] * c * hzz);
            const top = cAsf.clone().multiplyScalar(0.9 + 0.15 * hz(Math.round(th * 100), 210)), lado = cGrava.clone();
            const F = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], az, top], [[-1, 1, -1], [1, 1, -1], [1, -1, -1], [-1, -1, -1], az.map((x) => -x), cAsfC],
              [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], ar, lado], [[-1, 1, -1], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], ar.map((x) => -x), lado],
              [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], at, lado], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], at.map((x) => -x), lado]];
            for (const f of F) { const n = f[4]; cara(acc, [V(...f[0]), V(...f[1]), V(...f[2]), V(...f[3])], f[5], wd(n[0], n[1], n[2])); } };
          const NLB = 15;
          for (let k = 0; k < NLB; k++) { const th = TAU * (k + 0.2 + 0.6 * hz(k, 200)) / NLB, rb = rbF(th, PH);
            const ht = Math.min(0.75, rb * PI / NLB * (0.7 + 0.3 * hz(k, 201))), hr = 0.35 + 0.3 * hz(k, 202), psi = -(0.18 + 0.4 * hz(k, 203));
            losaB(rotoB, th, rb + hr * 0.55, hr, ht, psi, -0.08 - 0.12 * hz(k, 204)); }
          // la carpeta levantada en el canto (un labio irregular) y el corte del asfalto y la base que se asoma por dentro
          { const NL = 90;
            for (let i = 0; i < NL; i++) { const a0 = TAU * i / NL, a1 = TAU * (i + 1) / NL, r0 = rbF(a0, PH), r1 = rbF(a1, PH);
              const e0 = 0.25 + 0.2 * hz(i, 205), e1 = 0.25 + 0.2 * hz((i + 1) % NL, 205);
              const P = (a, r, z) => E(r * Math.cos(a), VH + r * Math.sin(a), z);
              cara(rotoB, [P(a0, r0, 0.03), P(a1, r1, 0.03), P(a1, r1 + e1, 0.012), P(a0, r0 + e0, 0.012)], cAsf.clone().multiplyScalar(0.8 * lT), [0, 1, 0]);
              cara(rotoB, [P(a0, r0, 0.03), P(a1, r1, 0.03), P(a1, r1, -0.3), P(a0, r0, -0.3)], cAsfC, wd(-Math.cos(a0), -Math.sin(a0), 0));
              cara(rotoB, [P(a0, r0, -0.3), P(a1, r1, -0.3), P(a1, r1 * 1.02, -1.0), P(a0, r0 * 1.02, -1.0)], cGrava.clone().multiplyScalar(0.8), wd(-Math.cos(a0), -Math.sin(a0), 0)); } }
          // migajas de asfalto y grava sobre la calle, cerca del borde
          for (let k = 0; k < 34; k++) { const th = TAU * hz(k, 220), rr = rbF(th, PH) + 0.4 + 1.6 * hz(k, 221) * hz(k, 222), sz = 0.08 + 0.16 * hz(k, 223);
            solid(rotoB, ico, E(rr * Math.cos(th), VH + rr * Math.sin(th), 0.03 + sz * 0.3), sz * 1.4, sz * 0.5, sz, TAU * hz(k, 224), k % 3 ? cAsfC : cGrava); }
          // las grietas que salen del borde por el asfalto (raja oscura que se afina)
          for (let k = 0; k < 11; k++) { let th = TAU * (k + hz(k, 230)) / 11, r = rbF(th, PH) + 0.15, w = 0.13 + 0.06 * hz(k, 231);
            const largo = 1.2 + 2.8 * hz(k, 232), n = 6 + Math.round(4 * hz(k, 233)), paso = largo / n;
            let u = r * Math.cos(th), v = VH + r * Math.sin(th), dir = th;
            for (let j = 0; j < n; j++) { dir += 0.7 * (hz(k * 20 + j, 234) - 0.5); const u2 = u + paso * Math.cos(dir), v2 = v + paso * Math.sin(dir);
              if (Math.abs(v2 - VM) > VAB - VM - 0.4) break;
              const w2 = w * (1 - (j + 1) / (n + 1)), nx = -Math.sin(dir), ny = Math.cos(dir);
              cara(grietB, [E(u + nx * w / 2, v + ny * w / 2, 0.02), E(u2 + nx * w2 / 2, v2 + ny * w2 / 2, 0.02), E(u2 - nx * w2 / 2, v2 - ny * w2 / 2, 0.02), E(u - nx * w / 2, v - ny * w / 2, 0.02)], cHueco, [0, 1, 0]);
              u = u2; v = v2; w = w2; } }
          // en plano: el borde de la abertura en el acento (lo protagonista), un trazo claro por fuera
          if (PL) { const NL = 120;
            for (let i = 0; i < NL; i++) { const a0 = TAU * i / NL, a1 = TAU * (i + 1) / NL, r0 = rbF(a0, PH) + 0.05, r1 = rbF(a1, PH) + 0.05;
              const P = (a, r) => E(r * Math.cos(a), VH + r * Math.sin(a), 0.045);
              cara(anilloB, [P(a0, r0), P(a1, r1), P(a1, r1 + 0.22), P(a0, r0 + 0.22)], cAcento.clone().lerp(cLin, 0.15), [0, 1, 0]); } }
          // el SUELO de la cuadra (vivo: rejilla polar alrededor de la abertura, que se abre con ella)
          NTb = 240; NJb = 60; rmB = []; lB = lT;
          for (let i = 0; i <= NTb; i++) { const th = TAU * i / NTb, c = Math.cos(th), sn = Math.sin(th); let rm = 1e9;
            if (Math.abs(c) > 1e-6) rm = Math.min(rm, L / Math.abs(c)); if (sn > 1e-6) rm = Math.min(rm, (VB - VH) / sn); if (sn < -1e-6) rm = Math.min(rm, (VH - VN) / -sn); rmB.push(rm); }
          const bIdx = [];
          for (let i = 0; i < NTb; i++) for (let j = 0; j < NJb; j++) { const a = i * (NJb + 1) + j, b = a + 1, c = a + NJb + 1, d = c + 1; bIdx.push(a, c, b, b, c, d); }
          vTopB = viva((NTb + 1) * (NJb + 1), bIdx, 2, { desfase: 1, textura: 0.4, sombra: 0.8 });
          // LO OSCURO de adentro: la pared (se ensancha hacia abajo y se pierde en lo oscuro) y un piso negro que no se ve
          NSb = 14;
          const iIdx = [];
          for (let i = 0; i < NTb; i++) for (let j = 0; j < NSb; j++) { const a = i * (NSb + 1) + j, b = a + 1, c = a + NSb + 1, d = c + 1; iIdx.push(a, b, c, b, d, c); }
          const nWb = (NTb + 1) * (NSb + 1);
          for (let i = 0; i < NTb; i++) iIdx.push(nWb + NTb + 1, nWb + i, nWb + i + 1);
          vBoca = viva(nWb + NTb + 2, iIdx, 3, { desfase: 0 });
          const cOsc = PL ? cVacio.clone() : cHueco.clone().multiplyScalar(noche ? 0.12 : 0.18);
          for (let i = 0; i <= NTb; i++) { const th = TAU * i / NTb, l = sombra(...wd(-Math.cos(th), -Math.sin(th), 0.2));
            for (let j = 0; j <= NSb; j++) { const q = j / NSb, z = -HB * q * q, k = i * (NSb + 1) + j;
              const c = tonoTierra(th * 12, Math.max(z, -1.6) - 1.1, 7).multiplyScalar(l * 0.75).lerp(cOsc, liso(0.0, 0.42, q));
              vBoca.col.set([c.r, c.g, c.b], k * 3); }
            vBoca.col.set([cOsc.r, cOsc.g, cOsc.b], (nWb + i) * 3); }
          vBoca.col.set([cOsc.r, cOsc.g, cOsc.b], (nWb + NTb + 1) * 3);
          // el TAPÓN: dentro de la abertura escribe la profundidad más lejana (sin color), después del suelo del mundo y
          // antes de lo oscuro de adentro: así lo de adentro se ve bajo el suelo del mundo sin abrirle un hueco (la prueba de
          // profundidad usa la que escribe el shader: 1.0 no pasaría contra el suelo; por eso AlwaysDepth)
          { const g = new THREE.BufferGeometry();
            g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((NTb + 2) * 3), 3));
            const ti = []; for (let i = 0; i < NTb; i++) ti.push(NTb + 1, i, i + 1); g.setIndex(ti);
            const mat = new THREE.ShaderMaterial({ colorWrite: false, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide,
              vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
              fragmentShader: "void main(){ gl_FragColor = vec4(0.0); gl_FragDepth = 1.0; }" });
            mTapa = new THREE.Mesh(g, mat); mTapa.frustumCulled = false; mTapa.renderOrder = 1; mTapa.castShadow = false; mTapa.receiveShadow = false; scene.add(mTapa); }
        }

        // ================= las mallas estáticas
        const mats = [], matEL = [];
        const poner = (acc, op, orden) => { if (!acc.idx.length) return null; const mat = malla.material(op || {}); mats.push(mat); return [malla.poner(acc, mat, orden), mat]; };
        poner(cabos, { desfase: 0 }, 2);
        poner(solido, { desfase: 1, lejos: 0.4 }, 3);
        poner(equipo, { desfase: 2 }, 4);
        poner(vidrio, { desfase: 3 }, 4);
        poner(veg, {}, 3);
        const rFoc = poner(focos, { desfase: 3 }, 4); if (rFoc) rFoc[1].uniforms.uBrillo.value = 1.7;
        const rCC = poner(cercaC, { desfase: 2 }, 4), rCL = poner(cercaL, { desfase: 2 }, 4);
        EL.forEach((acc, i) => { const q = poner(acc, { desfase: i === 3 ? 1 : 2 }, i === 3 ? 3 : 4); const m = q ? q[1] : null; matEL.push(m); if (m) m.uniforms.cTinte.value.copy(cAcento); });
        const rMed = poner(colMed, { desfase: 2 }, 4), rRoto = poner(colRoto, { desfase: 2 }, 4);
        poner(linCol, { desfase: 4, sombra: 0 }, 5);
        poner(extB, { desfase: 1, textura: 0.4, sombra: 0.8 }, 2);
        const rRotoB = poner(rotoB, { desfase: 2 }, 4), rGrietB = poner(grietB, { desfase: 3, sombra: 0.5 }, 4), rAnilloB = poner(anilloB, { desfase: 4, sombra: 0 }, 5);
        for (const q of [rRotoB, rAnilloB]) if (q) q[1].uniforms.cTinte.value.copy(cAcento);
        const rLinMed = poner(linColMed, { desfase: 4, sombra: 0 }, 5);
        // la línea VIVA (plano): el borde del hueco en la cara (acento), dos contornos de antes más tenues (se lee que crece)
        // y, con el cráter, su borde sobre la calle. Cuadriláteros fijos en número; los que sobran se pliegan a un punto.
        const NQ = 36, NRIM = 56, NSEG = PL ? 6 * NQ + NRIM : 0;
        let vLin = null;
        if (NSEG) { const li = []; for (let k = 0; k < NSEG; k++) { const q = k * 4; li.push(q, q + 1, q + 2, q, q + 2, q + 3); }
          vLin = viva(NSEG * 4, li, 6, { desfase: 4, sombra: 0 }); }
        const cBorde = cAcento.clone().lerp(cLin, 0.15), cAntes = [cAcento.clone().lerp(cVacio || cAcento, 0.45), cAcento.clone().lerp(cVacio || cAcento, 0.65)];
        [rMed, rRoto].forEach((q) => { if (q) q[1].uniforms.cTinte.value.copy(cAcento); });
        // la casa del centro que cae: sus mallas giran sobre el canto de su fachada
        const piv = E(CU[iC], VFA, SL), mCasa = [];
        if (CAEN) for (const [acc, op] of [[casaC.s, { desfase: 1 }], [casaC.v, { desfase: 3 }]]) { if (!acc.idx.length) continue;
          for (let i = 0; i < acc.pos.length; i += 3) { acc.pos[i] -= piv[0]; acc.pos[i + 1] -= piv[1]; acc.pos[i + 2] -= piv[2]; }
          const mat = malla.material(op); mat.uniforms.cTinte.value.copy(cAcento); mats.push(mat); const m = malla.poner(acc, mat, 3); m.position.set(piv[0], piv[1], piv[2]); mCasa.push([m, mat]); }
        const ejeCasa = new THREE.Vector3(ux, 0, -uy);

        // ================= el escombro del fondo (sube cuando la calle cae)
        const escombro = nueva();
        { const zb = Pfin.zb;
          for (let k = 0; k < 46; k++) { const th = PI * (0.05 + 0.9 * hz(k, 80)), rr = 0.78 * R * Math.sqrt(hz(k, 81)), s = 0.35 + 0.7 * hz(k, 82);
            const c = k % 5 === 0 ? cAsfC.clone() : k % 5 === 1 ? cConcreto.clone().multiplyScalar(0.8) : cTierra.clone().lerp(cGrava, hz(k, 83));
            solid(escombro, ico, E(rr * Math.cos(th), VC + rr * Math.sin(th), zb + s * 0.35 + 0.3 * (1 - rr / R)), s * 1.3, s * 0.6, s, TAU * hz(k, 84), c); } }
        if (BOCA) { escombro.pos.length = 0; escombro.col.length = 0; escombro.idx.length = 0; }
        let mEsc = null; if (escombro.idx.length) { const mat = malla.material({ desfase: 1 }); mats.push(mat); mEsc = malla.poner(escombro, mat, 3); }

        // ================= las losas que caen y la carpeta partida que cuelga del borde (cajas vivas)
        const LOSAS = [];
        [[1.4, 2], [3.4, 4], [5.2, 5]].forEach(([rho, n], a) => { for (let k = 0; k < n; k++) { const th = PI * (k + 0.5) / n + 0.12 * (hz(a * 10 + k, 85) - 0.5);
          LOSAS.push({ th, rho, hr: a === 0 ? 1.4 : 1.0, ht: Math.max(0.8, rho * PI / n / 2 - 0.1), f0: 1.0 + 0.16 * rho / R + 0.03 * hz(k, 86),
            psi: (0.6 + 0.9 * hz(a * 10 + k, 87)) * (hz(a * 10 + k, 88) < 0.5 ? 1 : -1), zf: Pfin.zb + 0.9 + 0.9 * hz(a * 10 + k, 89), cae: true }); } });
        for (let k = 0; k < 9; k++) { const th = PI * (k + 0.5) / 9 + 0.15 * (hz(k, 95) - 0.5);
          if (CAEN && Math.pow(Math.sin(th), 16) > 0.15) continue;
          LOSAS.push({ th, hr: 0.75, ht: 0.9 + 0.5 * hz(k, 96), psi: 0.35 + 0.45 * hz(k, 97), cae: false }); }
        const NLz = LOSAS.length, lzIdx = [];
        for (let b = 0; b < NLz; b++) for (let f = 0; f < 6; f++) { const q = b * 24 + f * 4; lzIdx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
        const vLosa = viva(NLz * 24, lzIdx, 4, { desfase: 1 });

        // ================= los puntos vivos: agua del colector, tierra que se lleva el agua, polvo, luces
        const uPx = { value: 1 };
        const mkPts = (n, aditivo, color, orden) => {
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
          g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(n), 1)); g.setAttribute("aA", new THREE.BufferAttribute(new Float32Array(n), 1));
          const mat = new THREE.ShaderMaterial({ uniforms: { uPx, cA: { value: color.clone() } }, transparent: true, depthWrite: false,
            blending: aditivo ? THREE.AdditiveBlending : THREE.NormalBlending,
            vertexShader: "uniform float uPx; attribute float aS, aA; varying float vA; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aS * uPx / max(1e-3, -mv.z), 1.5, 60.0) : 0.0; vA = aA; }",
            fragmentShader: sRGB + (aditivo
              ? "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = 0.7 * vA * exp(-r * r * 4.0); gl_FragColor = vec4(srgb(cA) * a, a); }"
              : "uniform vec3 cA; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.55, 1.0, r)); if (a < 0.01) discard; gl_FragColor = vec4(srgb(cA), a); }") });
          const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = orden; scene.add(m); return g;
        };
        const NFL = Math.round(70 * L / 30), NGR = 130, NPO = 150, NCH = 90;
        const gFl = mkPts(NFL, false, PL ? cEspuma.clone() : cEspuma.clone().lerp(cAguaC, 0.4), 9), gGr = mkPts(NGR, false, cGrano, 9), gPo = mkPts(NPO, false, cPolvo, 10);
        const gCh = mkPts(NCH, false, cChorro, 9);
        const CH = []; for (let i = 0; i < NCH; i++) CH.push({ f0: hz(i, 160), T: 0.9 + 0.7 * hz(i, 161), sx: (hz(i, 162) < 0.5 ? -1 : 1) * (0.15 + 0.85 * hz(i, 163)), h: 0.55 + 0.45 * hz(i, 164), s: 1.4 + 1.2 * hz(i, 165), dv: 0.2 + 0.5 * hz(i, 166) });
        const FL = []; for (let i = 0; i < NFL; i++) FL.push({ f0: hz(i, 110), vel: 0.8 + 0.6 * hz(i, 111), v: 0.15 + (CUER - 0.3) * hz(i, 112), s: 1.6 + 1.6 * hz(i, 113) });
        const GR = []; for (let i = 0; i < NGR; i++) GR.push({ th: PI * hz(i, 120), s: 0.1 + 0.8 * hz(i, 121), f0: hz(i, 122), T: 1.8 + 1.2 * hz(i, 123) });
        const PO = []; for (let i = 0; i < NPO; i++) PO.push({ th: PI * hz(i, 130), r: Math.sqrt(hz(i, 131)), d: 0.25 * hz(i, 132), s: 1.2 + 1.6 * hz(i, 133) });
        let gLuz = null;
        if (noche && luminarias.length) { gLuz = mkPts(luminarias.length, true, cLuz, 10); luminarias.forEach((q, i) => { gLuz.attributes.position.array.set(E(...q), i * 3); gLuz.attributes.aS.array[i] = 1.4 * M * 3; gLuz.attributes.aA.array[i] = 1; }); }
        if (noche) { const ch = nueva();
          luminarias.forEach(([u, v]) => { const q = ch.pos.length / 3, Rr = 5.5, n = 18, c0 = cLuz.clone().multiplyScalar(0.14), C0 = E(u, v, 0.05); ch.pos.push(...C0); ch.col.push(c0.r, c0.g, c0.b);
            for (let k = 0; k < n; k++) { const vv = BOCA ? v + Rr * Math.sin(TAU * k / n) : Math.max(VC + 0.2, v + Rr * Math.sin(TAU * k / n)); const Q = E(u + Rr * Math.cos(TAU * k / n), vv, zTopR(vv) + (zTopR(vv) ? 0.03 : 0.05)); ch.pos.push(...Q); ch.col.push(0, 0, 0); }
            for (let k = 0; k < n; k++) ch.idx.push(q, q + 1 + k, q + 1 + ((k + 1) % n)); });
          if (ch.idx.length) { const m = new THREE.Mesh(malla.geometria(ch), malla.material({ aditivo: true, desfase: 5 })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); } }

        // ================= la gente y los carros
        const NP = clamp(p.personas | 0, 0, 12);
        const camisas = [tonos.secundario.clone(), tonos.medio.clone(), tonos.bien.clone(), lin(COL.costa).multiplyScalar(0.85), tonos.mal.clone(), tonos.muro.clone().lerp(tonos.secundario, 0.5)];
        const GENTE = [];
        if (NP >= 2) { const uh = -(R + 12); GENTE.push({ fijo: [uh - 0.5, VFA - 1.1], dir: [0.6, -0.8], pose: "hablar" }); GENTE.push({ fijo: [uh + 0.5, VFA - 1.5], dir: [-0.6, 0.7], pose: "hablar" }); }
        while (GENTE.length < NP) { const q = GENTE.length;
          const va = V_ACERA + (q % 2 ? 0.5 : -0.4), enfrente = BOCA && q % 3 === 1;
          GENTE.push({ v: enfrente ? 2 * VM - va : va, u0: -L + 3, u1: L - 3, f0: hz(q, 140), vel: 0.9 + 0.4 * hz(q, 141), pose: "caminar", m: R + 5 + 1.3 * (q % 4) + (CAEN ? 3 : 0) }); }
        const flP = GENTE.length ? ctx.flota("persona", GENTE.length, { tamano: K * 1.2, lev: 0, orden: 6, semilla: p.semilla % 991,
          color: (q) => camisas[(q + p.semilla) % camisas.length], pose: (q) => GENTE[q].pose }) : null;
        const MOV = [{ v: VCAR[0], s: 1, f0: hz(1, 150), vel: 7 + 3 * hz(1, 151), stop: -(R + 5) }, { v: VCAR[1], s: -1, f0: hz(2, 150), vel: 6 + 3 * hz(2, 151), stop: R + 5 }];
        const PARK = [[-L + 5, VAB - 1.15, 1], [L - 9, VAB - 1.15, -1]].concat(BOCA ? [[-L + 13, 2 * VM - VAB + 1.15, 1], [L - 4, 2 * VM - VAB + 1.15, 1]] : []);
        const flC = ctx.flota("carro", MOV.length + PARK.length, { tamano: K, lev: 0, orden: 5, semilla: p.semilla % 997, luces: noche });

        return { id: p.id, K, M, L, G, E, W2, Z, ux, uy, wd, mats, matEL, rFoc, uPx, vFace, vTop, vHueco, vLosa, LOSAS, NLz, lW, lTop, thT, rmT, NTt, NJt, NTw, NSw, NRf, pB,
          PL, cVacio, vLin, NQ, NRIM, NSEG, cBorde, cAntes, rLinMed, gCh, CH, NCH,
          fU, fZ, fJ, fS, fBase, fWet, ZF, nF, rCC, rCL, rMed, rRoto, mCasa, piv, ejeCasa, mEsc, gFl, gGr, gPo, FL, GR, PO, NFL, gLuz, flP, GENTE, flC, MOV, PARK,
          CAEN, PH, CUER, UG, noche, tonoTierra, BOCA, vTopB, vBoca, mTapa, NTb, NJb, NSb, rmB, lB, rRotoB, rGrietB, rAnilloB, cAsf, cAcera, cLote, cAsfC, cGrava, ruido,
          etapa: p.etapa || "intacta", hasta: p.hasta || "crater", desde: p.socava_desde === null || p.socava_desde === undefined ? null : p.socava_desde, dur: p.socava_s || 8 };
      });
    },
    en(t, lista, ctx) {
      const { clamp } = ctx;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? clamp((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m && m.uniforms && m.uniforms.uBrillo && (!s.rFoc || m !== s.rFoc[1])) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        const kE = [0, 0, 0, 0];
        for (const e of ctx.cuadro.elementos[s.id] || []) if (e.i >= 0 && e.i < 4) kE[e.i] = Math.max(kE[e.i], clamp(e.k, 0, 1));
        s.matEL.forEach((m, i) => { if (!m) return; m.uniforms.uTinte.value = 0.7 * kE[i]; m.uniforms.uBrillo.value = (1 + 0.3 * kb) * (1 + 0.25 * kE[i]); });
        for (const q of [s.rMed, s.rRoto]) if (q) q[1].uniforms.uTinte.value = 0.7 * kE[0];
        s.vHueco.mat.uniforms.uTinte.value = 0.6 * kE[2];
        for (const [, mat] of s.mCasa) mat.uniforms.uTinte.value = 0.7 * kE[3];
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        if (s.BOCA) { enBoca(t, s, ctx); continue; }
        // ---- el avance (seek puro: de t, o de la fase «socavar» que escriba un evento)
        const fz = typeof ctx.fase === "function" ? ctx.fase(s.id, "socavar") : 0;
        let f;
        if (fz > 0) f = 2 * clamp(fz, 0, 1);
        else { const f0 = ETAPAS[s.etapa] || 0, f1 = ETAPAS[s.hasta] === undefined ? 2 : ETAPAS[s.hasta];
          f = s.desde === null ? f0 : f0 + (f1 - f0) * clamp((t - s.desde) / Math.max(0.1, s.dur), 0, 1); }
        const G = s.G, P = perfil(f, G, s.CAEN, s.PH), E = s.E, L = s.L;
        const span = P.zt - P.zb;
        // ---- la cara del corte
        { const pos = s.vFace.pos, col = s.vFace.col, wR = [], wL = [];
          for (let j = 0; j < s.ZF.length; j++) { const z = s.ZF[j], q = (z - P.zb) / span;
            if (P.on && q >= 0 && q <= 1.0001) { wR.push(rad(P, Math.min(1, q), 0)); wL.push(rad(P, Math.min(1, q), PI)); } else { wR.push(0); wL.push(0); } }
          const aw = liso(0.02, 0.5, f) * (1 - 0.5 * liso(1.2, 2, f)), rw = 2.2 + 4.5 * Math.min(1, f);
          for (let q = 0; q < s.nF; q++) { const u0 = s.fU[q], z = s.fZ[q], j = s.fJ[q];
            const u = s.fS[q] ? Math.max(u0, wR[j]) : Math.min(u0, -wL[j]);
            pos.set(E(u, VC, z), q * 3);
            const dq = Math.hypot(u0 / rw, (z - G.zc - RO) / (rw * 1.2)), k = aw * (1 - liso(0.55, 1.1, dq));
            col[q * 3] = s.fBase[q * 3] + (s.fWet[q * 3] - s.fBase[q * 3]) * k;
            col[q * 3 + 1] = s.fBase[q * 3 + 1] + (s.fWet[q * 3 + 1] - s.fBase[q * 3 + 1]) * k;
            col[q * 3 + 2] = s.fBase[q * 3 + 2] + (s.fWet[q * 3 + 2] - s.fBase[q * 3 + 2]) * k; }
          s.vFace.g.attributes.position.needsUpdate = true; s.vFace.g.attributes.color.needsUpdate = true; }
        // ---- la superficie de arriba (se abre con el cráter)
        { const pos = s.vTop.pos, col = s.vTop.col, NJ = s.NJt, l = s.lTop;
          for (let i = 0; i <= s.NTt; i++) { const th = s.thT[i], c = Math.cos(th), sn = Math.sin(th), rt = P.abierto ? rad(P, 1, th) : 0, rm = s.rmT[i];
            for (let j = 0; j <= NJ; j++) { const fr = Math.pow(j / NJ, 1.7), rr = rt + (rm - rt) * fr, u = rr * c, v = Math.max(VC, rr * sn), q = i * (NJ + 1) + j;
              const z = v < VAB ? 0 : v < VFA ? S0 : SL;
              pos.set(E(u, v, z), q * 3);
              const base = v < VAB ? s.cAsf : v < VFA ? s.cAcera : s.cLote, g = (0.9 + 0.12 * s.ruido(u, v, 1.3, 31)) * l;
              col[q * 3] = base.r * g; col[q * 3 + 1] = base.g * g; col[q * 3 + 2] = base.b * g; } }
          s.vTop.g.attributes.position.needsUpdate = true; s.vTop.g.attributes.color.needsUpdate = true; }
        // ---- el hueco: pared y piso
        s.vHueco.m.visible = P.on;
        if (P.on) { const pos = s.vHueco.pos, col = s.vHueco.col, NS = s.NSw, NR = s.NRf;
          for (let i = 0; i <= s.NTw; i++) { const th = PI * i / s.NTw, c = Math.cos(th), sn = Math.sin(th), l = s.lW[i];
            for (let j = 0; j <= NS; j++) { const q = j / NS, rr = rad(P, q, th), z = P.zb + span * q, k = i * (NS + 1) + j;
              pos.set(E(rr * c, VC + rr * sn, z), k * 3);
              const cc = s.tonoTierra(th * 15, z, 7), g = l * (0.62 + 0.25 * q);
              if (s.PL) { cc.multiplyScalar(g).lerp(s.cVacio, 0.92 * (1 - P.g)); col[k * 3] = cc.r; col[k * 3 + 1] = cc.g; col[k * 3 + 2] = cc.b; }
              else { col[k * 3] = cc.r * g; col[k * 3 + 1] = cc.g * g; col[k * 3 + 2] = cc.b * g; } }
            const r0 = rad(P, 0, th);
            for (let j = 0; j <= NR; j++) { const fr = 1 - j / NR, rr = r0 * fr; pos.set(E(rr * c, VC + rr * sn, P.zb + 0.15 * (1 - fr)), (s.pB + i * (NR + 1) + j) * 3); } }
          s.vHueco.g.attributes.position.needsUpdate = true; s.vHueco.g.attributes.color.needsUpdate = true; }
        // ---- lo que el cráter se lleva de arriba, el colector roto, el escombro
        const g = P.g;
        if (s.rCC) s.rCC[0].visible = g < 0.35;
        if (s.rCL) s.rCL[0].visible = P.kl < 0.3;
        if (s.rMed) s.rMed[0].visible = f < 1.05;
        if (s.rRoto) s.rRoto[0].visible = f >= 1.05;
        if (s.rLinMed) s.rLinMed[0].visible = f < 1.05;
        // ---- la línea viva (plano): el borde del hueco en la cara, sus contornos de antes y el borde del cráter en la calle
        if (s.vLin) { const pos = s.vLin.pos, col = s.vLin.col, VL = VC - 0.07; let k = 0;
          const quad = (a, b, w, c, suelo) => { if (k >= s.NSEG) return;
            const du = b[0] - a[0], dv = b[1] - a[1], dz = b[2] - a[2]; let o, tt;
            if (suelo) { const l = Math.hypot(du, dv) || 1; o = [-dv / l * w / 2, du / l * w / 2, 0]; tt = [du / l * w / 2, dv / l * w / 2, 0]; }
            else { const l = Math.hypot(du, dz) || 1; o = [-dz / l * w / 2, 0, du / l * w / 2]; tt = [du / l * w / 2, 0, dz / l * w / 2]; }
            [[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, 1]].forEach(([p0, sa, sb], m) => { const i3 = (k * 4 + m) * 3;
              pos.set(E(p0[0] + sa * tt[0] + sb * o[0], p0[1] + sa * tt[1] + sb * o[1], p0[2] + sa * tt[2] + sb * o[2]), i3); col.set([c.r, c.g, c.b], i3); });
            k++; };
          const contorno = (PP, w, c, vl) => { if (!PP.on) return; const sp = PP.zt - PP.zb, pts = [];
            for (let j = 0; j <= s.NQ; j++) { const q = j / s.NQ; pts.push([-rad(PP, q, PI), vl, PP.zb + sp * q]); }
            for (let j = s.NQ; j >= 0; j--) { const q = j / s.NQ; pts.push([rad(PP, q, 0), vl, PP.zb + sp * q]); }
            for (let j = 0; j + 1 < pts.length; j++) { if (PP.abierto && j === s.NQ) continue; quad(pts[j], pts[j + 1], w, c, false); } };
          if (f < 1.0) [0.3, 0.6].forEach((d, n) => { if (f - d > 0.08) contorno(perfil(f - d, G, s.CAEN, s.PH), 0.1, s.cAntes[n], VL + 0.01); });
          contorno(P, 0.24, s.cBorde, VL - 0.01);
          if (P.abierto) { let prev = null;
            for (let j = 0; j <= s.NRIM; j++) { const th = PI * j / s.NRIM, rr = rad(P, 1, th) + 0.12, v = Math.max(VC - 0.07, VC + rr * Math.sin(th));
              const cur = [rr * Math.cos(th), v, (v < VAB ? 0 : v < VFA ? S0 : SL) + 0.04]; if (prev) quad(prev, cur, 0.26, s.cBorde, true); prev = cur; } }
          const Z0 = E(0, VC, -2 * G.D);
          for (; k < s.NSEG; k++) for (let m = 0; m < 4; m++) pos.set(Z0, (k * 4 + m) * 3);
          s.vLin.g.attributes.position.needsUpdate = true; s.vLin.g.attributes.color.needsUpdate = true; }
        if (s.mEsc) { const k = liso(1.08, 1.5, f); s.mEsc.visible = k > 0.001; s.mEsc.position.y = -(1 - k) * 1.6 * s.M; }
        // ---- la casa del centro que cae (casas_caen)
        if (s.mCasa.length) { const q = liso(1.55, 1.95, f), al = q * 0.95, dz = q * q * 0.5 * G.H, sl = q * 3.0;
          for (const [m] of s.mCasa) { m.quaternion.setFromAxisAngle(s.ejeCasa, al);
            const vx = -(-s.uy) * sl, vz = -(-s.ux) * sl;     // corre hacia −v
            m.position.set(s.piv[0] + vx, s.piv[1] - dz * s.M, s.piv[2] + vz); } }
        // ---- las losas que caen y la carpeta partida del borde
        { const pos = s.vLosa.pos, col = s.vLosa.col;
          const cTop = s.cAsf, cLado = s.cGrava;
          s.LOSAS.forEach((Lz, bI) => {
            let vis, rho, z, psi;
            if (Lz.cae) { const q = clamp((f - Lz.f0) / 0.38, 0, 1); vis = f >= 1.0;
              rho = Lz.rho * (1 - 0.25 * q); z = -0.3 + (Lz.zf + 0.3) * q * q; psi = Lz.psi * q; }
            else { vis = f >= 1.2; rho = (P.abierto ? rad(P, 1, Lz.th) : 0) - 0.35; z = -0.22; psi = Lz.psi * liso(1.2, 1.5, f); }
            const o = bI * 24;
            if (!vis) { for (let k = 0; k < 24; k++) pos.set(E(0, VC, -1), (o + k) * 3); return; }
            const dc = Math.cos(Lz.th), ds = Math.sin(Lz.th), cs = Math.cos(psi), sp = Math.sin(psi);
            const ar = [dc * cs, ds * cs, sp], at = [-ds, dc, 0], az = [-dc * sp, -ds * sp, cs];
            const c0 = [rho * dc, VC + rho * ds, z], hr = Lz.hr, ht = Lz.ht, hzz = 0.2;
            const V = (a, bb, cc) => E(c0[0] + ar[0] * a * hr + at[0] * bb * ht + az[0] * cc * hzz, Math.max(VC + 0.02, c0[1] + ar[1] * a * hr + at[1] * bb * ht + az[1] * cc * hzz), c0[2] + ar[2] * a * hr + az[2] * cc * hzz);
            const caras = [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], az, cTop], [[-1, 1, -1], [1, 1, -1], [1, -1, -1], [-1, -1, -1], [-az[0], -az[1], -az[2]], cLado],
              [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1], ar, cLado], [[-1, 1, -1], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-ar[0], -ar[1], -ar[2]], cLado],
              [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1], at, cLado], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-at[0], -at[1], -at[2]], cLado]];
            caras.forEach((cf, fI) => { const nn = cf[4], l = ctx.sombra(...s.wd(nn[0], nn[1], nn[2])), cc = cf[5];
              for (let k = 0; k < 4; k++) { pos.set(V(...cf[k]), (o + fI * 4 + k) * 3); col.set([cc.r * l, cc.g * l, cc.b * l], (o + fI * 4 + k) * 3); } });
          });
          s.vLosa.g.attributes.position.needsUpdate = true; s.vLosa.g.attributes.color.needsUpdate = true; }
        // ---- el agua del colector (espuma y basura chica que corre)
        { const Pf = s.gFl.attributes.position.array, Sf = s.gFl.attributes.aS.array, Af = s.gFl.attributes.aA.array, zl = G.zc - RI + RI * 0.55;
          s.FL.forEach((c, i) => { const q = ((c.f0 + t * c.vel / (2 * L)) % 1 + 1) % 1, u = -L + 2 * L * q;
            const roto = f >= 1.05 && Math.abs(u) < 1.7;
            Pf.set(E(u, VC + c.v, zl + 0.04), i * 3); Sf[i] = c.s * 0.1 * s.M; Af[i] = roto ? 0 : 0.9 * liso(0, 0.03, q) * (1 - liso(0.97, 1, q)); });
          s.gFl.attributes.position.needsUpdate = true; s.gFl.attributes.aA.needsUpdate = true; s.gFl.attributes.aS.needsUpdate = true; }
        // ---- la tierra que se lleva el agua: de la pared de la caverna a la grieta y colector abajo
        { const Pg = s.gGr.attributes.position.array, Sg = s.gGr.attributes.aS.array, Ag = s.gGr.attributes.aA.array;
          const ag = liso(0.03, 0.15, f) * (1 - liso(0.95, 1.05, f)), zcr = G.zc + RO, zl = G.zc - RI + RI * 0.55;
          s.GR.forEach((c, i) => { const q = ((c.f0 + t / c.T) % 1 + 1) % 1; let u, v, z;
            if (q < 0.6) { const k = q / 0.6, rr = rad(P, c.s, c.th) * 0.92, z0 = P.zb + span * c.s;
              u = rr * Math.cos(c.th) * (1 - k); v = VC + 0.3 + (rr * Math.sin(c.th) - 0.3) * (1 - k); z = z0 + (zcr - z0) * k * k; }
            else { const k = (q - 0.6) / 0.4; u = 7 * k; v = VC + 0.4; z = zcr + (zl - zcr) * Math.min(1, k * 4); }
            Pg.set(E(u, v, z), i * 3); Sg[i] = (0.2 + 0.12 * ((i * 7) % 5) / 4) * s.M; Ag[i] = ag * 0.95 * liso(0, 0.05, q) * (1 - liso(0.92, 1, q)); });
          s.gGr.attributes.position.needsUpdate = true; s.gGr.attributes.aA.needsUpdate = true; s.gGr.attributes.aS.needsUpdate = true; }
        // ---- el chorro: el agua que sale por la grieta y se lleva la tierra (sube en abanico dentro del hueco y cae)
        { const Pc = s.gCh.attributes.position.array, Sc = s.gCh.attributes.aS.array, Ac = s.gCh.attributes.aA.array;
          const ac = liso(0.0, 0.08, f) * (1 - liso(0.95, 1.05, f)), z0 = G.zc + RO, hmax = Math.max(0.5, 0.8 * (P.zt - z0)), ancho = Math.max(0.6, P.Rc * 0.8);
          s.CH.forEach((c, i) => { const q = ((c.f0 + t / c.T) % 1 + 1) % 1, u = c.sx * ancho * q, z = z0 + 4 * hmax * c.h * q * (1 - q);
            Pc.set(E(0.03 + u, VC + c.dv, z), i * 3); Sc[i] = c.s * 0.12 * s.M; Ac[i] = ac * 0.95 * liso(0, 0.06, q) * (1 - liso(0.85, 1, q)); });
          s.gCh.attributes.position.needsUpdate = true; s.gCh.attributes.aA.needsUpdate = true; s.gCh.attributes.aS.needsUpdate = true; }
        // ---- el polvo cuando cae la calle
        { const Pp = s.gPo.attributes.position.array, Sp = s.gPo.attributes.aS.array, Ap = s.gPo.attributes.aA.array;
          s.PO.forEach((c, i) => { const q = clamp((f - 1.0 - c.d) / 0.6, 0, 1), rr = c.r * R * 0.85 * (1 + 0.5 * q);
            const z = P.zb + 2 + (0 - P.zb - 2) * Math.sqrt(q) + 5 * q * q;
            Pp.set(E(rr * Math.cos(c.th), VC + 0.2 + rr * Math.sin(c.th), z), i * 3); Sp[i] = c.s * s.M; Ap[i] = (s.noche ? 0.4 : 0.55) * Math.sin(PI * q); });
          s.gPo.attributes.position.needsUpdate = true; s.gPo.attributes.aA.needsUpdate = true; s.gPo.attributes.aS.needsUpdate = true; }
        // ---- la gente: camina por la acera; con el cráter, se aleja del borde y mira
        const dirW = (du, dv) => [du * s.ux - dv * s.uy, du * s.uy + dv * s.ux];
        const fc = liso(1.02, 1.6, f);
        if (s.flP) {
          s.GENTE.forEach((gp, i) => {
            if (gp.fijo) { const [x, y] = s.W2(gp.fijo[0], gp.fijo[1]), [dx, dy] = dirW(gp.dir[0], gp.dir[1]); s.flP.poner(i, x, y, dx, dy, 1, 0, 0, { z: s.Z(S0) }); return; }
            const Lg = gp.u1 - gp.u0, T = 2 * Lg / gp.vel, q = ((t / T + gp.f0) % 1 + 1) % 1, ida = q < 0.5;
            const ub = ida ? gp.u0 + Lg * q * 2 : gp.u1 - Lg * (q - 0.5) * 2;
            const sg = ub !== 0 ? Math.sign(ub) : (i % 2 ? 1 : -1), cerca = Math.abs(ub) < gp.m;
            const u = cerca ? ub + (sg * gp.m - ub) * fc : ub;
            const quieto = cerca && fc > 0.5, [x, y] = s.W2(u, gp.v);
            const [dx, dy] = quieto ? dirW(-sg, -0.3) : (cerca && fc > 0.02 ? dirW(sg, 0) : dirW(ida ? 1 : -1, 0));
            s.flP.poner(i, x, y, dx, dy, 1, 0, quieto ? 0 : gp.vel, { z: s.Z(S0) });
          });
          s.flP.listo();
        }
        // ---- los carros: pasan; con el cráter, se detienen antes del hueco
        s.MOV.forEach((c, i) => {
          let u, vel, kk = 1;
          if (f < 1.0) { const sp = 2 * L, q = ((c.f0 + t * c.vel / sp) % 1 + 1) % 1; u = c.s > 0 ? -L + sp * q : L - sp * q; vel = c.vel; kk = clamp((L - 2 - Math.abs(u)) / 4, 0, 1); }
          else { u = c.stop; vel = 0; }
          const [x, y] = s.W2(u, c.v), [dx, dy] = dirW(c.s, 0);
          s.flC.poner(i, x, y, dx, dy, kk, 0, vel, { z: s.Z(0) });
        });
        s.PARK.forEach(([u, v, d], k) => { const [x, y] = s.W2(u, v), [dx, dy] = dirW(d, 0); s.flC.poner(s.MOV.length + k, x, y, dx, dy, 1, 0, 0, { z: s.Z(0) }); });
        s.flC.listo();
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
