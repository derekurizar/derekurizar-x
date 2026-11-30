// Pieza «fosavalle» (ficha: fosavalle.json; reglas: scripts/maqueta_tipos/fosavalle.py): un valle cortado en vertical a
// lo largo de una línea. La CARA DEL CORTE es una malla propia que cuelga del suelo que se ve (su borde de arriba sigue el
// relieve) hasta un fondo plano `hondo` unidades más abajo; se dibuja como una ventana (sin prueba de profundidad: el
// terreno de delante no la tapa) y se ABRE de la superficie hacia abajo con un filo que brilla. Todo lo de adentro sale
// del fragment shader, de (s, profundidad):
//   · dos FALLAS normales que bajan hacia el centro: entre ellas la FOSA (graben); afuera, los dos HORST levantados;
//   · en la fosa, el RELLENO de pómez (capas, granos claros) con su franja saturada bajo el NIVEL del agua (el acuífero
//     superior, en el acento, con gotas que se mueven despacio y un nivel que ondula); en los horst, solo una cubierta;
//   · la CENIZA que encierra (laminada, oscura) y la ROCA volcánica fracturada (el acuífero inferior: el agua brilla en
//     las fracturas y late despacio); el corrimiento de las capas en cada falla.
// Encima, de noche, las luces de una ciudad genérica sobre la fosa (puntos con su titileo). `resaltar` con `elemento`
// aviva una capa (superior, inferior, ceniza, horst-oeste, horst-este, nivel, fosa) y atenúa lo demás.
// EL FRENTE (m472; `frente`): «hundido» (por defecto, donde el mundo dibuja cortes animados: ctx.corteRelieve()) → la
// cara es OPACA y con profundidad, y el terreno de delante BAJA en cuña con la fase «abrir» de la pieza (que ella misma
// escribe en su `inicio`; el campo lo publica fosavalle.py y lo dibuja mundos/pais.js); con la fase «recarga» (la escribe
// `recargar`) el nivel del agua sube. «ventana» (o un mundo que no dibuja el corte: voxel): el dibujo de antes, sin
// prueba de profundidad. La pieza publica MAQ.FOSAVALLE.piezas[id] = {modo, L, H, fosa, relleno, rw(), sDe(x, y),
// cara(s, r, lev)} para quien dibuja SOBRE la cara (s: 0–1 a lo largo; r: fracción del hondo hacia abajo; lev: km delante).
// Seek puro: la apertura, el nivel, las gotas y el titileo salen de t y de los parámetros; el azar fijo es ctx.hash.
(function (MAQ) {
  MAQ.FOSAVALLE = { piezas: {} };
  const ELEMENTOS = 7, DELANTE = 0.02;                     // km: la cara va un poco delante de la orilla del corte (su falda no la tapa)
  const CUB = 0.05;                                        // cubierta de relleno sobre un horst (la misma de fosavalle.py)
  const VERT = `attribute float aS, aZs, aZb; varying float vS, vZs, vZb; varying vec3 vPos;
    void main(){ vS = aS; vZs = aZs; vZb = aZb; vPos = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const FRAG = `uniform float uOpen, uH, uF, uC, uF0, uF1, uTilt, uNivel, uL, uNoche, uBrillo, uSem, uEl[${ELEMENTOS}];
    uniform vec3 cRelleno, cCeniza, cRoca, cAgua, cLinea, cLuz, cSuelo;
    varying float vS, vZs, vZb; varying vec3 vPos;
    float banda(float x, float c, float w) { return 1.0 - smoothstep(w * 0.5, w, abs(x - c)); }
    void main(){
      if (uOpen <= 0.0) discard;
      float r = (vZs - vPos.y) / uH;                       // 0 en la superficie, crece hacia abajo
      float rTot = (vZs - vZb) / uH;
      float rOpen = uOpen * rTot;
      if (r > rOpen || r < -0.002) discard;
      float x = vS * uL;                                   // km a lo largo del corte
      float sW = uF0 + uTilt * r, sE = uF1 - uTilt * r;     // las fallas bajan hacia el centro
      float g = smoothstep(sW - 0.002, sW + 0.002, vS) * (1.0 - smoothstep(sE - 0.002, sE + 0.002, vS));
      float F = mix(${CUB.toFixed(3)}, uF, g), C = mix(uC * 0.6, uC, g);
      float rw = uF * (1.0 - 0.8 * uNivel) + 0.006 * sin(x * 5.0 - uT * 1.3);
      float relleno = step(r, F), ceniza = step(F, r) * step(r, F + C), roca = step(F + C, r);
      float sup = g * relleno * smoothstep(rw - 0.004, rw + 0.004, r);
      float vRoca = roca * max(g, smoothstep(0.32, 0.6, r));
      // fracturas de la roca: dos familias de vetas con ruido
      float f1 = 1.0 - smoothstep(0.0, 0.05, abs(ruido2(vec2(x * 1.3 + uSem, r * 7.0)) - 0.5));
      float f2 = 1.0 - smoothstep(0.0, 0.04, abs(ruido2(vec2(x * 2.6 - r * 9.0, r * 13.0 + x * 0.7) + 17.0) - 0.5));
      float frac = max(f1, f2 * 0.8);
      vec3 c;
      // el relleno de pómez: capas onduladas y granos claros
      float capa = 0.93 + 0.07 * sin(r * 95.0 + 2.5 * sin(x * 1.7 + uSem));
      float grano = step(0.9, ruido(vec2(x * 38.0, r * 160.0))) * 0.22;
      vec3 cR = cRelleno * capa * (0.9 + 0.2 * ruido2(vec2(x * 6.0, r * 30.0))) + cLuz * grano * 0.35;
      vec3 cC = cCeniza * (0.9 + 0.1 * sin(r * 420.0)) * (0.92 + 0.12 * ruido2(vec2(x * 9.0, r * 60.0)));
      vec3 cK = cRoca * (0.85 + 0.25 * ruido2(vec2(x * 3.0, r * 14.0) + 5.0)) * (1.0 - 0.45 * frac);
      c = cR * relleno + cC * ceniza + cK * roca;
      // el acuífero superior: el relleno saturado y sus gotas, que se corren despacio hacia el centro de la fosa
      float dirx = sign(0.5 * (uF0 + uF1) - vS);
      vec2 q = vec2(x * 14.0 - dirx * uT * 0.9, r * 70.0 + uT * 0.25);
      float gota = step(0.94, ruido(floor(q))) * (1.0 - smoothstep(0.18, 0.42, length(fract(q) - 0.5)));
      c = mix(c, cAgua * (0.75 + 0.15 * capa), sup * 0.62);
      c += cLuz * gota * sup * 0.45;
      // el nivel del agua: una línea viva
      float nivel = g * banda(r, rw, 0.012);
      c = mix(c, mix(cAgua, cLuz, 0.45), nivel * 0.9);
      // el acuífero inferior: el agua en las fracturas, que late despacio
      float late = 0.6 + 0.4 * sin(uT * 1.1 + x * 2.0 + r * 18.0);
      c = mix(c, cAgua * (0.7 + 0.5 * late), vRoca * frac * 0.85);
      // los bordes de las capas y las fallas
      float borde = max(banda(r, F, 0.006), banda(r, F + C, 0.006)) * (1.0 - nivel);
      float falla = max(banda(vS, sW, 0.0035), banda(vS, sE, 0.0035)) * step(0.02, r);
      c = mix(c, cLinea * 0.35, max(borde * 0.6, falla * 0.85));
      c = mix(c, cSuelo, banda(r, 0.0, 0.03) * 0.8);                         // la piel del suelo cortada
      c *= 1.0 - 0.2 * clamp(r, 0.0, 1.2);
      // lo que se resalta: la capa en el acento claro, lo demás se atenúa
      float mOeste = (1.0 - g) * step(vS, 0.5) * step(CUB_R, r), mEste = (1.0 - g) * step(0.5, vS) * step(CUB_R, r);
      float m0 = uEl[0] * sup, m1 = uEl[1] * vRoca, m2 = uEl[2] * ceniza, m3 = uEl[3] * mOeste, m4 = uEl[4] * mEste;
      float m5 = uEl[5] * g * banda(r, rw, 0.03), m6 = uEl[6] * g * relleno;
      float mk = max(max(max(m0, m1), max(m2, m3)), max(max(m4, m5), m6));
      float hay = max(max(max(uEl[0], uEl[1]), max(uEl[2], uEl[3])), max(max(uEl[4], uEl[5]), uEl[6]));
      c = mix(c, mix(c, cAgua, 0.3) * 1.35 + cLuz * 0.08, mk);
      c *= 1.0 - 0.42 * hay * (1.0 - mk);
      // el filo de la apertura y el marco
      float filo = (1.0 - step(1.0, uOpen)) * exp(-pow((rOpen - r) / 0.025, 2.0));
      c = mix(c, cLuz, clamp(filo, 0.0, 1.0) * 0.7);
      float marco = max(max(1.0 - smoothstep(0.0, 0.004, vS), smoothstep(0.996, 1.0, vS)), banda(r, rTot, 0.02));
      c = mix(c, cLinea * 0.3, marco * 0.8);
      c *= uBrillo;
      vec3 o = niebla(c, vPos, gl_FragCoord.xy);
      o += cAgua * (sup * 0.18 + nivel * 0.4 + vRoca * frac * late * 0.16) * uNoche;     // de noche el agua se lee
      gl_FragColor = vec4(salida(o, gl_FragCoord.xy), 1.0);
    }`.replace(/CUB_R/g, (CUB + 0.01).toFixed(3));
  const VERT_LUZ = `attribute float aF; uniform float uTam, uK; varying float vF;
    void main(){ vF = aF; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = uK > 0.0 ? uTam * (0.7 + 0.6 * fract(aF * 7.31)) : 0.0; }`;
  const FRAG_LUZ = `uniform vec3 cLuces; uniform float uK, uT2; varying float vF;
    void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
      float a = (exp(-r * r * 9.0) + 0.5 * exp(-r * r * 60.0)) * uK * (0.78 + 0.22 * sin(uT2 * (1.0 + 2.0 * fract(vF * 3.7)) + vF * 40.0));
      if (a < 0.003) discard; vec3 c = cLuces; c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); }`;

  function densa(cad, paso) {
    const out = [];
    for (let i = 0; i < cad.length - 1; i++) {
      const a = cad[i], b = cad[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / paso));
      for (let j = 0; j < k; j++) { const u = j / k; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]); }
    }
    const z = cad[cad.length - 1]; out.push([z[0], z[1], z[2]]);
    return out;
  }

  MAQ.PIEZAS.fosavalle = {
    orden: 9,
    armar(ctx, piezas) {
      const { THREE, COL, ES, lin, clamp, scene } = ctx;
      MAQ.FOSAVALLE.piezas = {};
      const S = ctx.superficieVista(ctx.altura);
      const noche = ES.noche ? 1 : 0;
      const cRelleno = lin(COL.costa).lerp(lin(COL.luz), 0.15);
      const cCeniza = lin(COL.tierra_media).lerp(lin(COL.fondo), 0.7);
      const cRoca = lin(COL.tierra_alta).lerp(lin(COL.fondo), 0.55);
      const cSuelo = lin(COL.tierra_media).lerp(lin(COL.costa), 0.4);
      return piezas.map((p, i) => {
        const L = p.largo_km, H = p.hondo;
        const D = densa(p.cadena, clamp(L / 260, 0.02, 0.2)), n = D.length;
        const tops = D.map((q) => S(q[0], q[1]) + 0.01);
        const zb = Math.min(...tops) - H;
        // el frente hundido: la cara va DELANTE (hacia quien mira: el sur de la línea) de la orilla del corte
        const hund = p.frente === "hundido" && typeof ctx.corteRelieve === "function" && ctx.corteRelieve();
        const e0 = D[0], e1 = D[n - 1], el = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]) || 1;
        let fx = (e1[1] - e0[1]) / el, fy = -(e1[0] - e0[0]) / el;
        if (fy > 0) { fx = -fx; fy = -fy; }
        const ox = hund ? fx * DELANTE : 0, oy = hund ? fy * DELANTE : 0;
        const pos = [], aS = [], aZs = [], aZb = [], idx = [];
        for (let k = 0; k < n; k++) {
          const [x0, y0, s] = D[k], x = x0 + ox, y = y0 + oy;
          pos.push(x, tops[k], -y, x, zb, -y);
          aS.push(s / L, s / L); aZs.push(tops[k], tops[k]); aZb.push(zb, zb);
          if (k) { const a = 2 * (k - 1), b = 2 * k; idx.push(a, a + 1, b, a + 1, b + 1, b); }
        }
        const geo = new THREE.BufferGeometry(), F = (arr, kk) => new THREE.BufferAttribute(new Float32Array(arr), kk);
        geo.setAttribute("position", F(pos, 3)); geo.setAttribute("aS", F(aS, 1)); geo.setAttribute("aZs", F(aZs, 1)); geo.setAttribute("aZb", F(aZb, 1));
        geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
        // la falla baja ≈ 70° en el dibujo: lo que se corre en s por cada unidad de r
        const tilt = 0.36 * H / Math.max(L, 1e-6);
        const mat = new THREE.ShaderMaterial({
          uniforms: { ...ctx.uComun(), uOpen: { value: 1 }, uH: { value: H }, uF: { value: p.relleno }, uC: { value: p.ceniza },
            uF0: { value: p.fosa[0] }, uF1: { value: p.fosa[1] }, uTilt: { value: tilt }, uNivel: { value: p.nivel }, uL: { value: L },
            uNoche: { value: noche }, uBrillo: { value: 1 }, uSem: { value: (p.semilla % 97) * 1.37 },
            uEl: { value: new Array(ELEMENTOS).fill(0) },
            cRelleno: { value: cRelleno }, cCeniza: { value: cCeniza }, cRoca: { value: cRoca }, cAgua: { value: lin(COL.acento) },
            cLinea: { value: lin(COL.linea) }, cLuz: { value: lin(COL.luz) }, cSuelo: { value: cSuelo } },
          vertexShader: VERT, fragmentShader: ctx.GLSL_COMUN + FRAG, transparent: !hund, depthTest: hund, depthWrite: hund,
          side: THREE.DoubleSide });
        const malla = new THREE.Mesh(geo, mat); malla.frustumCulled = false; malla.renderOrder = 9; scene.add(malla);
        // las luces de la ciudad sobre la fosa (genéricas): de noche
        let luz = null;
        if (p.luces) {
          const N = Math.round(clamp(L * 18, 60, 320)), lp = [], lf = [];
          const a0 = D[0], a1 = D[n - 1], ll = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) || 1;
          let nx = (a1[1] - a0[1]) / ll, ny = -(a1[0] - a0[0]) / ll;           // normal; las luces van del lado norte
          if (ny < 0) { nx = -nx; ny = -ny; }
          for (let j = 0; j < N; j++) {
            const u = p.fosa[0] + 0.02 + (p.fosa[1] - p.fosa[0] - 0.04) * ctx.hash(i * 7 + 1, j);
            const s = u * L;
            let k = 0; while (k < n - 1 && D[k + 1][2] < s) k++;
            const d = 0.15 + 3.2 * Math.pow(ctx.hash(i * 7 + 2, j), 1.4), lat = (ctx.hash(i * 7 + 3, j) - 0.5) * 0.3;
            const x = D[k][0] + nx * d + lat, y = D[k][1] + ny * d;
            lp.push(x, S(x, y) + 0.04, -y); lf.push(ctx.hash(i * 7 + 4, j));
          }
          const gl = new THREE.BufferGeometry();
          gl.setAttribute("position", F(lp, 3)); gl.setAttribute("aF", F(lf, 1));
          const ml = new THREE.ShaderMaterial({ uniforms: { cLuces: { value: lin(COL.luces) }, uK: { value: noche }, uTam: { value: 5 }, uT2: { value: 0 } },
            vertexShader: VERT_LUZ, fragmentShader: FRAG_LUZ, transparent: true, depthWrite: false,
            blending: ES.aditivo ? THREE.AdditiveBlending : THREE.NormalBlending });
          luz = new THREE.Points(gl, ml); luz.frustumCulled = false; luz.renderOrder = 8; scene.add(luz);
        }
        // lo que la pieza publica para quien dibuja sobre su cara (m472)
        const enS = (u) => { const s = clamp(u, 0, 1) * L; let k = 0; while (k < n - 2 && D[k + 1][2] < s) k++;
          const a = D[k], b = D[k + 1], w = clamp((s - a[2]) / ((b[2] - a[2]) || 1e-9)); return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, tops[k] + (tops[k + 1] - tops[k]) * w]; };
        const st = { p, mat, luz, hund };
        MAQ.FOSAVALLE.piezas[p.id] = { id: p.id, modo: hund ? "hundido" : "ventana", L, H, fosa: p.fosa, relleno: p.relleno, ceniza: p.ceniza,
          rw: () => p.relleno * (1 - 0.8 * mat.uniforms.uNivel.value),            // la profundidad (fracción del hondo) del nivel del agua, hoy
          sDe: (x, y) => { let m = Infinity, sm = 0; for (const q of D) { const d = Math.hypot(q[0] - x, q[1] - y); if (d < m) { m = d; sm = q[2]; } } return sm / L; },
          cara: (u, r, lev = 0) => { const q = enS(u); return { x: q[0] + ox + fx * lev, y: q[1] + oy + fy * lev, z: Math.max(zb, q[2] - r * H) }; } };
        return st;
      });
    },
    // el frente hundido: la pieza escribe su fase «abrir» (el mundo baja la cuña con ella) antes que los eventos
    inicio(t, lista, ctx) {
      for (const o of lista) if (o.hund) { const p = o.p;
        ctx.fase(p.id, "abrir", p.abre_desde === null || p.abre_desde === undefined ? 1 : ctx.suave(p.abre_desde, p.abre_desde + p.abre_dur, t)); }
    },
    en(t, lista, ctx) {
      const { suave } = ctx;
      for (const o of lista) {
        const p = o.p, U = o.mat.uniforms;
        U.uOpen.value = p.abre_desde === null || p.abre_desde === undefined ? 1 : suave(p.abre_desde, p.abre_desde + p.abre_dur, t);
        U.uNivel.value = p.baja_desde === null || p.baja_desde === undefined ? p.nivel
          : p.nivel + (p.nivel_final - p.nivel) * suave(p.baja_desde, p.baja_desde + p.baja_dur, t);
        if (o.hund) U.uNivel.value += (1 - U.uNivel.value) * 0.3 * ctx.fase(p.id, "recarga");   // la recarga sube el nivel (solo en el frente hundido)
        const b = ctx.cuadro.brillo[p.id] || 1;
        U.uBrillo.value = b > 1 ? 1 + 0.18 * (b - 1) : 1;
        const el = U.uEl.value; el.fill(0);
        for (const e of ctx.cuadro.elementos[p.id] || []) if (e.i >= 0 && e.i < ELEMENTOS) el[e.i] = Math.max(el[e.i], e.k);
        if (o.luz) o.luz.material.uniforms.uT2.value = t;
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
