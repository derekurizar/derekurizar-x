// Objeto «bloqueardiente» (ficha: bloqueardiente.json): un puñado de BLOQUES DE ROCA INCANDESCENTE que un cráter lanza en
// parábola, caen en la ladera, ruedan cuesta abajo por el barranco levantando polvo y se apagan (naranja → brasa roja →
// gris oscuro); el ciclo se repite. Sin flujo de lava ni piroclastos: solo bloques y su avalancha. Va como ACTOR quieto
// sobre el cráter (`lugar`: «corte.activo-crater», «fuego.crater»), con `rumbo` = hacia qué barranco caen (x adelante).
// OBJETO ARTICULADO (maqueta3d.md, «Objetos articulados»): cada bloque son tres cáscaras anidadas (naranja, brasa, gris: al
// enfriarse se encogen las de fuera y aparece la de dentro), dos chispas de estela en el vuelo y tres bocanadas de polvo
// donde rebota. Todo sale de pose(t) (seek puro; el azar fijo es ctx.hash).
// PARÁMETROS por `pose_param` del actor (números): alto (m, techo de la parábola sobre el cráter; 50–300, defecto 300),
// alcance (m, hasta dónde ruedan; 100–1500, defecto 700), pila (cuántos bloques, 3–30, defecto 12), periodo (s, 2–15,
// defecto 6), fase (0–1: otra semilla), trecho (m: radio de base del cono, defecto 1100) y mesa (m: alto del cono sobre su
// base, defecto 560). trecho y mesa dan la pendiente que siguen al rodar (cono cóncavo (1 − r/R)^1.3, el de cumbreactiva);
// en el corte de volcanescorte: trecho 450, mesa 560.
// Escala de esquema: los bloques van exagerados (4–10 m de radio) para leerse de 300 a 3000 m; maqueta, no a escala.
// Sin colores escritos (ctx.tonos, ctx.COL); sin texto.
(function (MAQ) {
  const NB = 30, NE = 2, NP = 3;                         // bloques como máximo, chispas de estela, bocanadas de polvo
  const cl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const S = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
  const grupos = {};
  for (let k = 0; k < NB; k++) {
    for (const c of ["n", "r", "g"]) grupos["b" + k + c] = { pivote: [0, 0, 0] };
    for (let j = 0; j < NE; j++) grupos["e" + k + "_" + j] = { pivote: [0, 0, 0] };
    for (let j = 0; j < NP; j++) grupos["p" + k + "_" + j] = { pivote: [0, 0, 0] };
  }
  const num = (o, k, d, a, b) => { const v = o && typeof o[k] === "number" ? o[k] : d; return Math.min(b, Math.max(a, v)); };

  MAQ.OBJETOS.bloqueardiente = {
    medidas: { largo_m: 8, ancho_m: 8, alto_m: 300 },
    grupos,
    poses: ["lanzar"],
    pose(t, i, ctx, est) {
      const o = (est && est.pose && typeof est.pose === "object") ? est.pose : {};
      const H = num(o, "alto", 300, 50, 300), AL = num(o, "alcance", 700, 100, 1500), N = Math.round(num(o, "pila", 12, 3, 30));
      const PER = num(o, "periodo", 6, 2, 15), FA = num(o, "fase", 0, 0, 1);
      const R = num(o, "trecho", 1100, 200, 4000), HC = num(o, "mesa", 560, 50, 3000);
      const h = (k, n) => ctx.hash(k + 37 * Math.floor(FA * 997) + 1, n + 11 * (i % 97));
      // el suelo bajo el bloque a la distancia d del cráter (relativo al fondo del cráter): el cono cóncavo, su labio y el barranco
      const suelo = (d) => -HC * (1 - Math.pow(1 - Math.min(d, R * 0.999) / R, 1.3)) + 22 * S(40, 90, d) - 8 * S(60, 300, d);
      const P = {}, cero = [0, 0, 0, 0, 0, 0, 0];
      for (let k = 0; k < NB; k++) {
        const off = () => { for (const c of ["n", "r", "g"]) P["b" + k + c] = cero; for (let j = 0; j < NE; j++) P["e" + k + "_" + j] = cero;
          for (let j = 0; j < NP; j++) P["p" + k + "_" + j] = cero; };
        if (k >= N) { off(); continue; }
        // el ciclo de este bloque: sale en una ráfaga (u0), vuela (F), rueda (RR), se enfría quieto y se apaga
        const u = ((((t / PER) + FA) % 1) + 1) % 1;
        const u0 = 0.14 * h(k, 2), F = 0.2 + 0.06 * h(k, 3), RR = 0.24 + 0.14 * h(k, 4);
        const r = 4 + 6 * h(k, 5);                                    // radio (m, exagerado: escala de esquema)
        const a0 = (h(k, 6) - 0.5) * 0.8;                             // abre en abanico y converge al barranco al rodar
        const dl = AL * (0.1 + 0.2 * h(k, 7)), de = AL * (0.55 + 0.45 * h(k, 8));
        const Hk = H * (0.55 + 0.45 * h(k, 9));
        const lado = (d) => a0 * (1 - 0.8 * S(0, 1, d / AL));
        const pos = (d) => { const a = lado(d); return [d * Math.cos(a), d * Math.sin(a)]; };
        if (u < u0 || u > 0.97) { off(); continue; }
        let d, y, rz, heat, esc = 1;
        const gl = suelo(dl) + r;
        // parábola por (0, 0) y (1, gl) con techo Hk
        const A = 2 * Hk + 2 * Math.sqrt(Hk * Hk - Hk * gl), B = A - gl;
        const vuelo = (s) => A * s - B * s * s;
        if (u < u0 + F) {                                             // en el aire
          const s = (u - u0) / F;
          d = dl * s; y = vuelo(s); rz = -s * 6 * (h(k, 10) + 0.5); heat = 1;
          for (let j = 0; j < NE; j++) {
            const s2 = Math.max(0, s - 0.05 * (j + 1)), [ex, ez] = pos(dl * s2);
            const k2 = (0.75 - 0.22 * j) * S(0.0, 0.08, s);
            P["e" + k + "_" + j] = [0, 0, 0, ex, vuelo(s2), ez, r * k2];
          }
        } else {
          for (let j = 0; j < NE; j++) P["e" + k + "_" + j] = cero;
          const s2 = cl((u - u0 - F) / RR), q = 1 - (1 - s2) * (1 - s2);
          d = dl + (de - dl) * q;
          const hop = r * 2.2 * (1 - s2) * Math.abs(Math.sin(Math.PI * 3.5 * s2));
          y = suelo(d) + r + hop; rz = -6 * (h(k, 10) + 0.5) - (d - dl) / r;
          heat = 1 - S(u0 + F + RR * 0.6, 0.9, u);
          esc = 1 - S(0.92, 0.97, u);
        }
        const [x, z] = pos(d);
        const ry = h(k, 12) * 6.28;
        P["b" + k + "n"] = [0, ry, rz, x, y, z, r * 1.12 * S(0.55, 0.8, heat) * esc];
        P["b" + k + "r"] = [0, ry, rz, x, y, z, r * 1.06 * S(0.2, 0.45, heat) * esc];
        P["b" + k + "g"] = [0, ry, rz, x, y, z, r * esc];
        // polvo: al caer y en dos rebotes; crece, sube un poco y se deshace
        for (let j = 0; j < NP; j++) {
          const sj = [0, 0.28, 0.55][j], ub = u0 + F + RR * sj, vida = 0.2;
          const w = (u - ub) / vida;
          if (w < 0 || w > 1) { P["p" + k + "_" + j] = cero; continue; }
          const dj = dl + (de - dl) * (1 - (1 - sj) * (1 - sj)), [px, pz] = pos(dj);
          const tam = r * (j === 0 ? 3.2 : 2.2) * (0.5 + 0.8 * Math.sqrt(w)) * (1 - S(0.6, 1, w));
          P["p" + k + "_" + j] = [0, h(k, 20 + j) * 6.28, 0, px, suelo(dj) + r * 0.6 + w * r * 1.8, pz, tam];
        }
      }
      return P;
    },
    variantes(ctx) { return [ctx.tonos.asfalto.clone()]; },
    partes(ctx) {
      const { THREE: T, tonos, lin, COL, ES } = ctx, noche = !!ES.noche;
      const P = [];
      const fuego = lin(COL.luces).lerp(tonos.mal, 0.62);                 // naranja encendido
      const brasa = tonos.mal.clone().lerp(lin(COL.luces), 0.15).multiplyScalar(noche ? 1.0 : 0.85);
      const gris = tonos.asfalto.clone().lerp(tonos.linea, 0.35).multiplyScalar(noche ? 1.1 : 0.55);
      const chispa = lin(COL.luces).lerp(tonos.mal, 0.25);
      const polvo = tonos.arena.clone().lerp(tonos.muro, 0.3).lerp(tonos.asfalto, 0.45).multiplyScalar(noche ? 0.6 : 0.85);
      // la piedra: un icosaedro deformado (cada bloque con su forma), radio 1: la pose le da el tamaño
      const roca = (k, f) => {
        const g = new T.IcosahedronGeometry(f, 1), p = g.attributes.position;
        for (let v = 0; v < p.count; v++) {
          const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
          const m = 0.82 + 0.3 * ctx.hash(k * 13 + Math.round((x + 2) * 7) * 3 + Math.round((y + 2) * 7) * 17 + Math.round((z + 2) * 7) * 31, 4);
          p.setXYZ(v, x * m * 1.15, y * m * 0.85, z * m);
        }
        return g.toNonIndexed();
      };
      for (let k = 0; k < NB; k++) {
        P.push({ geo: roca(k, 1.0), color: fuego, grupo: "b" + k + "n", luz: noche ? 1 : 0.75 });
        P.push({ geo: roca(k, 1.0), color: brasa, grupo: "b" + k + "r", luz: noche ? 0.75 : 0.35 });
        P.push({ geo: roca(k, 1.0), color: gris, grupo: "b" + k + "g" });
        for (let j = 0; j < NE; j++) P.push({ geo: new T.IcosahedronGeometry(1, 0), color: chispa, grupo: "e" + k + "_" + j, luz: noche ? 1 : 0.8 });
        for (let j = 0; j < NP; j++) {
          const g = new T.IcosahedronGeometry(1, 1); g.scale(1.2, 0.55, 1.0);
          P.push({ geo: g, color: polvo, grupo: "p" + k + "_" + j });
        }
      }
      // en reposo (sin grupo): unas piedras sueltas en el labio del cráter, de donde salen
      for (let k = 0; k < 5; k++) {
        const a = k * 1.256 + 0.4, g = roca(90 + k, 1.6);
        g.translate(Math.cos(a) * 6, 0.8, Math.sin(a) * 6);
        P.push({ geo: g, color: gris });
      }
      return P;
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
