// Pieza «hojaroya» (ficha: hojaroya.json; reglas: scripts/maqueta_tipos/hojaroya.py): UNA HOJA DE CAFETO AGRANDADA
// (esquema, no a escala) puesta por el ENVÉS sobre una platina, con su pecíolo y un trozo de rama: el ciclo de la roya
// visto de cerca. Nervadura central y secundarias en relieve (en el envés sobresalen), superficie áspera (sin lustre) y
// estomas agrandados repartidos entre las venas. Opcional (`sana`), al lado: una hoja sana por el haz, verde, con su
// rama y un brote de hojas tiernas verdes.
//
// Marco local (metros × `tamano`): a a lo largo de la hoja (de la base, a = −6, a la punta, a = +6, hacia `rumbo`),
// b a su izquierda, h sobre el suelo. La platina mide HP de alto; la hoja se apoya en ella.
// FASES (las mueve el evento `fase`; LA FASE MANDA: si un evento la escribió en el cuadro, vale lo escrito; sin evento,
// el parámetro):
//   mojar      cae una gota sobre el estoma y se asienta (se abre y se achata), con su salpicadura; brotan gotitas por
//              la hoja (agua libre) y la espora cae dentro de la gota
//   germinar   de la espora sale un tubo que avanza por la superficie hasta el estoma
//   entrar     el tubo se mete por el estoma y dentro de la hoja se ramifica un filamento genérico (se ve a trasluz)
//   manchar    el agua se seca; salen manchas pálidas (la primera donde entró) que crecen y se juntan
//   esporular  las manchas se cubren de polvo naranja (granos en relieve) y el polvo se suelta en tandas
//   secar      (opcional) el centro de la mancha vieja se seca y oscurece; el polvo queda en el margen
// RAMA (`rama`, defecto true; brief b7 de video3d-roya-cafe-2012): la hoja deja la platina y CUELGA de su bandola (la rama
// de cafeto, a lo largo de b, con sus nudos), a ZR sobre un suelo de tierra con hojarasca y la sombra de las hojas; en los
// nudos, `vecinas` hojas en pares cruzados (por el haz, verde oscuro; la primera, por el envés, con roya vieja: manchas
// secas en el centro, polvo naranja en el margen que se suelta en tandas, cuánto según `roya_vecina`), un racimo de cerezas
// verdes en la axila de un nudo (`cerezas`) y esporas sueltas (`esporas_aire`, ilustrativas) que salen de la vecina,
// flotan y se posan sobre la hoja central. Con `sana`, la hoja sana es la vecina de la punta y la bandola acaba en un brote.
// Ningún número en el 3D: ni cuántas esporas, ni medidas, ni horas. Seek puro (todo sale de t y de las fases; el azar
// fijo es ctx.hash); sin colores escritos.
(function (MAQ) {
  const TAU = 2 * Math.PI, PI = Math.PI;
  const L = 12, WH = 2.4, HP = 0.3;                         // largo y medio ancho de la hoja, alto de la platina (m)
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ss = (a, b, x) => { const v = cl((x - a) / ((b - a) || 1e-9)); return v * v * (3 - 2 * v); };
  // el medio ancho de la hoja en u (0 = base, 1 = punta): elíptica, base en cuña, punta acuminada
  function ancho(u) { u = cl(u); return WH * Math.pow(Math.sin(PI * u), 0.75) * (1 - 0.3 * ss(0.72, 1, u)); }
  // la altura (sin la platina) y cuánto hay de vena en (u, v); `haz`: las venas se hunden en vez de sobresalir
  function forma(u, v, haz) {
    const w = ancho(u), b = v * w, av = Math.abs(v);
    let h = 0.1 + 0.55 * Math.pow(Math.sin(PI * cl(u)), 0.7) * (1 - 0.75 * v * v) + 0.05 * Math.sin(u * 41 + v * 3) * av * av * av;
    const vena = Math.exp(-Math.pow(b / 0.13, 2)) * (1 - 0.45 * u) * ss(0, 0.04, u);
    let sec = 0;
    for (let k = 0; k < 9; k++) {
      const uk = 0.1 + 0.085 * k, d = (u - (uk + 0.2 * Math.pow(av, 1.15))) * L;
      sec = Math.max(sec, Math.exp(-Math.pow(d / 0.09, 2)) * (1 - ss(0.72, 0.97, av)) * ss(0.03, 0.1, av));
    }
    h += (haz ? -0.4 : 1) * (0.15 * vena + 0.06 * sec);
    return { h, vena: Math.max(vena, 0.8 * sec) };
  }
  const uvDe = (a, b) => { const u = a / L + 0.5; return [u, b / Math.max(1e-3, ancho(u))]; };
  const alto = (a, b) => { const [u, v] = uvDe(a, b); return HP + forma(u, cl(v, -1, 1), false).h; };
  // las manchas: [a, b, radio máximo] (la primera, donde entró la espora); el estoma y la espora
  const MANCHAS = [[-1.2, 0.88, 0.95], [-0.1, 1.15, 0.75], [-1.95, 1.45, 0.6], [-0.6, -0.45, 0.72], [1.4, 0.45, 0.65],
    [2.6, -1.0, 0.55], [-2.8, -0.9, 0.6], [0.9, -1.35, 0.5], [3.6, 0.55, 0.42], [-3.7, 0.65, 0.45]];
  const ESTOMA = [-1.2, 0.88], ESPORA = [-0.72, 1.2], SANA = [-0.3, 5.3, 0.6, 0.2];   // la sana: a, b, escala, giro
  // la bandola y las vecinas (la misma cuenta que maqueta_tipos/hojaroya.py): [b del nudo, ángulo desde +a hacia +b (°),
  // escala, envés arriba, caída, giro]; la primera es la de roya vieja
  const ZR = 1.4, HB = HP + 0.2, NUDO_CEREZAS = -2.8, B0 = -16, B1 = 10.5;
  const VEC = [[-2.8, -24, 0.72, 1, 0.05, 0.12], [2.8, 26, 0.64, 0, 0.09, -0.1], [0.0, 180, 0.7, 0, 0.07, 0.08], [-2.8, -152, 0.68, 0, 0.08, -0.1]];
  const bandA = (b) => -7.15 + 0.12 * Math.sin(0.35 * b), bandH = (b) => HB - 0.014 * b;
  MAQ.HOJAROYA = { L, WH, HP, ancho, forma, alto, MANCHAS, ESTOMA, ESPORA, SANA, ZR, HB, VEC, bandA, bandH, piezas: {} };

  const SRGB = "vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(0.41666)) - 0.055, step(0.0031308, c)); }";

  MAQ.PIEZAS.hojaroya = {
    orden: 14,
    armar(ctx, piezas) {
      const { THREE, tonos, COL, CFG, ES, lin, hash, metros, scene } = ctx;
      const noche = !!ES.noche;
      const C = (k, o) => lin(COL[k] || COL[o] || COL.secundario);
      // ---- colores (del estilo)
      const cEnv = tonos.bien.clone().lerp(tonos.campo, 0.35).lerp(tonos.arena, 0.22).multiplyScalar(noche ? 0.75 : 0.88);
      const cVena = cEnv.clone().lerp(tonos.arena, 0.4).multiplyScalar(1.1);
      const cHaz = tonos.bien.clone().lerp(tonos.campo, 0.5).multiplyScalar(noche ? 0.6 : 0.66);
      const cHazV = cHaz.clone().lerp(tonos.arena, 0.18);
      const cTierna = tonos.bien.clone().lerp(C("luces", "luz"), 0.22).multiplyScalar(noche ? 0.8 : 0.95);
      const cPal = tonos.medio.clone().lerp(tonos.arena, 0.45).lerp(tonos.bien, 0.12);
      const cHalo = cEnv.clone().lerp(cPal, 0.55);
      const cPolvo = tonos.acento.clone();
      const cPolvo2 = tonos.acento.clone().lerp(tonos.medio, 0.3);
      const cSeca = tonos.techo.clone().lerp(tonos.linea, 0.6).multiplyScalar(0.8);
      const cHilo = C("luces", "luz").lerp(tonos.arena, 0.4);
      const cEspora = tonos.acento.clone().lerp(C("luces", "luz"), 0.42);
      const cGuarda = cEnv.clone().lerp(tonos.arena, 0.3).multiplyScalar(1.06);
      const cPoro = tonos.linea.clone().lerp(cEnv, 0.25).multiplyScalar(0.7);
      const cRama = tonos.techo.clone().lerp(tonos.bien, 0.3).lerp(tonos.linea, 0.35);
      const cCorte = tonos.arena.clone().lerp(tonos.bien, 0.15);
      const cPlat = tonos.asfalto.clone().lerp(tonos.muro, 0.35);
      const cPlatL = cPlat.clone().lerp(tonos.muro, 0.25).multiplyScalar(1.05), cPlatB = cPlat.clone().multiplyScalar(0.7);
      const cAgua = C("costa", "mar").lerp(C("mar", "costa"), 0.3), cBri = C("luces", "luz").lerp(C("costa", "mar"), 0.3);
      const az = (CFG.luz && CFG.luz.azimut || 135) * PI / 180, el = (CFG.luz && CFG.luz.elevacion || 45) * PI / 180;
      const uSol = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
      const modo = ES.modo || 0;

      // ---- el sombreado de lo sólido (instanciado o no): color por vértice × instancia, aLuz = lo que emite de noche
      const VS = `attribute vec3 color; attribute float aLuz; uniform vec3 uSol; uniform float uModo; varying vec3 vCol, vPos; varying float vLuz;
        void main(){ mat4 im = mat4(1.0);
        #ifdef USE_INSTANCING
          im = instanceMatrix;
        #endif
          vec4 w = modelMatrix * im * vec4(position, 1.0); vec3 n = normalize(mat3(modelMatrix * im) * normal); float lam = max(0.0, dot(n, uSol));
          float s = (uModo > 1.5 && uModo < 2.5) ? (lam < 0.22 ? 0.62 : (lam < 0.62 ? 0.82 : 1.0)) : 0.5 + 0.62 * lam;
          vec3 c = color;
        #ifdef USE_INSTANCING_COLOR
          c *= instanceColor;
        #endif
          vLuz = aLuz; vCol = c * mix(s, 0.4 + 0.7 * s, clamp(aLuz, 0.0, 1.0)); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
      const FS = ctx.GLSL_COMUN + `uniform float uBrillo; varying vec3 vCol, vPos; varying float vLuz;
        void main(){ vec3 c = vCol * uBrillo; c *= mix(vec3(1.0), vec3(1.0) / max(uHora, vec3(0.05)), clamp(vLuz, 0.0, 1.0));
          gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0); }`;
      const matSolido = () => new THREE.ShaderMaterial({ uniforms: { ...ctx.uComun(), uSol: { value: uSol }, uModo: { value: modo }, uBrillo: { value: 1 } }, vertexShader: VS, fragmentShader: FS });
      const conColor = (g, col, luz = 0) => {
        const n = g.attributes.position.count, a = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { a[3 * i] = col.r; a[3 * i + 1] = col.g; a[3 * i + 2] = col.b; }
        g.setAttribute("color", new THREE.BufferAttribute(a, 3));
        if (!g.attributes.aLuz) g.setAttribute("aLuz", new THREE.BufferAttribute(new Float32Array(n).fill(luz), 1));
        return g;
      };

      // ---- la hoja: malla fina con su relieve; el sombreado de las manchas, el polvo y el filamento va en su shader
      const VSH = `attribute vec3 color; attribute vec2 aP; varying vec3 vCol, vPos, vN; varying vec2 vP;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vCol = color; vP = aP; vPos = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w; }`;
      const FSH = ctx.GLSL_COMUN + `uniform vec3 uSol; uniform float uModo, uBrillo, uN, uHiloK, uHiloW; uniform vec4 uL[10]; uniform float uS[10];
        uniform vec3 cPal, cHalo, cPolvo, cPolvo2, cSeca, cHilo, uHilo; varying vec3 vCol, vPos, vN; varying vec2 vP;
        float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
        void main(){
          vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
          float lam = max(0.0, dot(n, uSol));
          float s = (uModo > 1.5 && uModo < 2.5) ? (lam < 0.22 ? 0.62 : (lam < 0.62 ? 0.82 : 1.0)) : 0.5 + 0.62 * lam;
          vec3 c = vCol * (0.92 + 0.1 * ruido2(vP * 9.0) + 0.05 * ruido2(vP * 33.0));          // áspera, sin lustre
          float d = 1e3, dr = 1e3, seco = 0.0, rr = 1.0, esp = 0.0;
          for (int i = 0; i < 10; i++) {
            if (float(i) >= uN) break;
            vec4 q = uL[i]; if (q.z <= 0.002) continue;
            float e = length(vP - q.xy) - q.z * (1.0 + 0.24 * (ruido2(vP * 2.4 + float(i) * 7.3) - 0.5));
            if (e < dr) { dr = e; seco = q.w; rr = q.z; esp = uS[i]; }
            d = smin(d, e, 0.32);
          }
          float dentro = 1.0 - smoothstep(-0.05, 0.05, d);
          c = mix(c, cHalo, 0.5 * (1.0 - smoothstep(0.0, 0.45, d)) * (1.0 - dentro));   // el borde clorótico
          c = mix(c, cPal, dentro);
          float centro = (1.0 - smoothstep(-0.62 * rr, -0.3 * rr, dr)) * seco;            // el centro viejo, seco
          c = mix(c, cSeca, centro * dentro);
          // el polvo: granos que cubren la mancha de afuera hacia adentro; en la vieja, solo el margen
          float zona = (1.0 - smoothstep(-0.22, 0.03, d)) * (1.0 - 0.9 * centro);
          float g = ruido2(vP * 24.0) * 0.6 + ruido(vP * 70.0) * 0.4;
          float pol = esp * zona;
          float gr = smoothstep(1.0 - pol * 1.1, 1.08 - pol * 1.1, g);
          c = mix(c, mix(cPolvo2, cPolvo, ruido(vP * 45.0)), clamp(gr * 0.95 + pol * 0.35, 0.0, 1.0));
          // el filamento dentro de la hoja (genérico), a trasluz bajo la epidermis: hebras finas y casi transparentes
          // que se ramifican planas desde el estoma (sin cuerpo ni patas: pocas ramas, irregulares, que se afinan)
          if (uHilo.z > 0.001 && uHiloK > 0.001) {
            vec2 q = vP - uHilo.xy; float hl = 0.0, ha = 0.0;
            for (int j = 0; j < 4; j++) {
              float fj = float(j), r1 = fract(sin(fj * 12.9898 + 1.7) * 43758.5), r2 = fract(sin(fj * 78.233 + 0.3) * 43758.5);
              float th = 0.6 + fj * 1.57 + 0.9 * (r1 - 0.5);
              float lj = (0.8 + 0.8 * r2) * uHilo.z;
              vec2 dir = vec2(cos(th), sin(th)), pp = vec2(-dir.y, dir.x);
              float t1 = clamp(dot(q, dir), 0.0, lj), ond = 0.05 * sin(t1 * 5.5 + fj * 2.1) * t1;
              float w = uHiloW * (1.0 - 0.6 * t1 / max(lj, 0.01));
              float dd = length(vec2(dot(q, dir) - t1, dot(q, pp) - ond));
              hl = max(hl, (1.0 - smoothstep(w * 0.35, w, dd)) * (0.55 + 0.45 * smoothstep(0.0, 0.3, t1)));
              ha = max(ha, 1.0 - smoothstep(w, w * 6.0, dd));
              for (int k = 0; k < 3; k++) {
                float fk = float(k), r3 = fract(sin((fj * 3.0 + fk) * 45.164) * 43758.5);
                float s0 = (0.22 + 0.24 * fk + 0.08 * r3) * lj, lk = (lj - s0) * (0.4 + 0.35 * r3);
                if (lk <= 0.02) continue;
                float sg = (mod(fk + fj, 2.0) < 0.5) ? 1.0 : -1.0, thk = th + sg * (0.55 + 0.45 * r3);
                vec2 o = dir * s0 + pp * (0.05 * sin(s0 * 5.5 + fj * 2.1) * s0);
                vec2 dk = vec2(cos(thk), sin(thk)), pk = vec2(-dk.y, dk.x), rq = q - o;
                float t2 = clamp(dot(rq, dk), 0.0, lk), w2 = w * 0.65 * (1.0 - 0.5 * t2 / lk);
                float dd2 = length(vec2(dot(rq, dk) - t2, dot(rq, pk) - 0.04 * sin(t2 * 8.0 + fk) * t2));
                hl = max(hl, 0.8 * (1.0 - smoothstep(w2 * 0.35, w2, dd2)));
                ha = max(ha, 0.7 * (1.0 - smoothstep(w2, w2 * 6.0, dd2)));
              }
            }
            c = mix(c, cHilo, uHiloK * (0.62 * hl + 0.16 * ha));
          }
          c *= s * uBrillo;
          gl_FragColor = vec4(salida(niebla(c, vPos, gl_FragCoord.xy), gl_FragCoord.xy), 1.0);
        }`;
      const matHoja = (cb) => {
        const U = { ...ctx.uComun(), uSol: { value: uSol }, uModo: { value: modo }, uBrillo: { value: 1 }, uN: { value: 0 }, uHiloK: { value: 0 }, uHiloW: { value: 0.02 },
          uL: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uS: { value: new Array(10).fill(0) },
          cPal: { value: cPal }, cHalo: { value: cHalo }, cPolvo: { value: cPolvo }, cPolvo2: { value: cPolvo2 }, cSeca: { value: cSeca }, cHilo: { value: cHilo },
          uHilo: { value: new THREE.Vector3() } };
        const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VSH, fragmentShader: FSH, side: THREE.DoubleSide, extensions: { derivatives: true } });
        if (cb) cb(m);
        return m;
      };
      // la malla de una hoja (en su marco local; three: x = a, y = h, z = −b)
      function hojaGeo(haz, cB, cV, NU = 150, NV = 60) {
        const pos = [], col = [], aP = [], idx = [];
        for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
          const u = i / NU, v = -1 + 2 * j / NV, w = ancho(u), a = (u - 0.5) * L, b = v * w, f = forma(u, v, haz);
          pos.push(a, HP + f.h, -b);
          const k = cl(f.vena * (haz ? 0.55 : 0.75));
          col.push(cB.r + (cV.r - cB.r) * k, cB.g + (cV.g - cB.g) * k, cB.b + (cV.b - cB.b) * k);
          aP.push(a, b);
        }
        for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
          const p0 = i * (NV + 1) + j, p1 = p0 + 1, p2 = p0 + NV + 1, p3 = p2 + 1;
          idx.push(p0, p2, p1, p1, p2, p3);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
        g.setAttribute("aP", new THREE.BufferAttribute(new Float32Array(aP), 2));
        g.setIndex(idx); g.computeVertexNormals();
        return g;
      }
      // un palo (cilindro) entre dos puntos locales [a, h, b]
      const ARR = new THREE.Vector3(0, 1, 0);
      function palo(grupo, p0, p1, r0, r1, col, mat, seg = 14) {
        const A = new THREE.Vector3(p0[0], p0[1], -p0[2]), B = new THREE.Vector3(p1[0], p1[1], -p1[2]), D = B.clone().sub(A), len = D.length();
        const g = conColor(new THREE.CylinderGeometry(r1, r0, len, seg, 1, false), col);
        const m = new THREE.Mesh(g, mat); m.position.copy(A).addScaledVector(D, 0.5);
        m.quaternion.setFromUnitVectors(ARR, D.normalize()); m.frustumCulled = false; grupo.add(m); return m;
      }
      // la rama cortada con el pecíolo de una hoja (en el marco de esa hoja)
      function rama(grupo, mat, conBrote, hz) {
        const h0 = HP + 0.12, ht = HP + 0.2;
        palo(grupo, [-6.0, h0, 0], [-6.9, ht, 0.05], 0.09, 0.07, cRama.clone().lerp(cHaz, 0.4), mat);
        palo(grupo, [-7.15, ht, -1.6], [-7.15, ht, 1.7], 0.2, 0.18, cRama, mat, 16);
        palo(grupo, [-7.15, ht, -1.62], [-7.15, ht, -1.6], 0.19, 0.19, cCorte, mat, 16);           // el corte claro
        palo(grupo, [-7.15, ht, 1.7], [-7.15, ht, 1.72], 0.17, 0.17, cCorte, mat, 16);
        palo(grupo, [-7.2, ht, 0.0], [-7.2, ht, 0.12], 0.26, 0.26, cRama.clone().multiplyScalar(0.85), mat, 16);   // el nudo
        for (let i = 0; i < 3; i++) { const bb = -1.2 + 1.1 * i + 0.3 * hz(i, 5);                           // las cicatrices de otras hojas
          palo(grupo, [-7.15, ht + 0.12, bb], [-7.15, ht + 0.22, bb + 0.02], 0.06, 0.05, cRama.clone().multiplyScalar(0.8), mat, 10); }
        if (!conBrote) return;
        // el brote: un tallito tierno y dos hojas nuevas, verdes (no bronce)
        palo(grupo, [-7.15, ht + 0.15, 1.3], [-6.8, ht + 1.1, 1.55], 0.07, 0.05, cTierna.clone().multiplyScalar(0.85), mat, 10);
        for (const s of [-1, 1]) {
          const hm = new THREE.Mesh(geoTierna, matSana); hm.frustumCulled = false;
          hm.scale.setScalar(0.17); hm.position.set(-6.85 + 0.15 * s, ht + 0.95 - 6 * 0.17 * 0.05, -(1.5 + 0.12 * s));
          hm.rotation.set(0, (s > 0 ? 0.9 : -2.2), 0.55 + 0.1 * s, "YXZ");
          grupo.add(hm);
        }
      }

      const geoEnv = hojaGeo(false, cEnv, cVena), geoHaz = hojaGeo(true, cHaz, cHazV, 110, 44), geoTierna = hojaGeo(true, cTierna, cTierna.clone().lerp(tonos.arena, 0.2), 40, 16);
      const matSana = matHoja();

      // ================= RAMA: la bandola con sus nudos, las vecinas en pares cruzados, el racimo de cerezas verdes, el suelo
      // de tierra con hojarasca (y la sombra de las hojas) y las esporas que flotan. Todo en el marco de la hoja central
      // (que sube z0 sobre el suelo); lo que se mueve lo calcula `en` de t.
      const cSuelo = tonos.techo.clone().lerp(tonos.suelo || tonos.campo, 0.45).multiplyScalar(noche ? 0.62 : 0.7);
      const cSeco = tonos.techo.clone().lerp(cSuelo, 0.45).lerp(tonos.medio, 0.1).multiplyScalar(0.8);
      const cCereza = tonos.bien.clone().lerp(C("luces", "luz"), 0.3).lerp(tonos.arena, 0.12);
      const cCaliz = tonos.techo.clone().lerp(tonos.linea, 0.5).multiplyScalar(0.7);
      const geoSeca = hojaGeo(true, cSeco, cSeco.clone().lerp(tonos.linea, 0.3), 40, 16);
      function geoRinon(k) {
        const g = new THREE.SphereGeometry(1, 24, 16), P = g.attributes.position;
        for (let i = 0; i < P.count; i++) {
          let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
          const rug = z < -0.05 ? 1 + 0.09 * Math.pow(Math.max(0, Math.sin(x * 23) * Math.sin(y * 19 + z * 7)), 2) : 1;
          x *= 0.21 * rug * k; y *= 0.11 * rug * k; z *= 0.13 * rug * k; z += 1.7 * x * x / k - 0.02 * k;
          P.setXYZ(i, x, y, z);
        }
        g.computeVertexNormals(); return conColor(g, cEspora, noche ? 0.35 : 0);
      }
      function bandola(grupo, mSol, mats, p, hz, z0) {
        const V3 = (a, h, b) => new THREE.Vector3(a, h, -b);
        const out = { fuentes: [], esporas: null };
        // ---- la bandola: palos encadenados que se adelgazan hacia la punta (+b); nudos engrosados
        const NB = 30;
        for (let i = 0; i < NB; i++) {
          const b0 = B0 + (B1 - B0) * i / NB, b1 = B0 + (B1 - B0) * (i + 1) / NB;
          const r0 = 0.32 - 0.17 * (b0 - B0) / (B1 - B0), r1 = 0.32 - 0.17 * (b1 - B0) / (B1 - B0);
          palo(grupo, [bandA(b0), bandH(b0), b0], [bandA(b1), bandH(b1), b1], r0, r1, cRama.clone().multiplyScalar(0.92 + 0.12 * hz(i, 61)), mSol, 16);
        }
        const nudos = [-12, -7.4, NUDO_CEREZAS, 0, 2.8, 6.8];
        nudos.forEach((bn, i) => {
          const r = 0.32 - 0.17 * (bn - B0) / (B1 - B0);
          palo(grupo, [bandA(bn - 0.16), bandH(bn - 0.16), bn - 0.16], [bandA(bn + 0.16), bandH(bn + 0.16), bn + 0.16], r * 1.3, r * 1.3, cRama.clone().multiplyScalar(0.8), mSol, 16);
          if (bn < -6) for (const sg of [-1, 1])                                    // las cicatrices de las hojas de antes
            palo(grupo, [bandA(bn) + sg * r, bandH(bn), bn], [bandA(bn) + sg * (r + 0.12), bandH(bn) + 0.02, bn + 0.03], 0.07, 0.06, cRama.clone().multiplyScalar(0.72), mSol, 10);
        });
        palo(grupo, [bandA(B0), bandH(B0), B0 - 0.02], [bandA(B0), bandH(B0), B0], 0.32, 0.32, cCorte, mSol, 16);
        // el pecíolo de la hoja central, al nudo
        palo(grupo, [-6.0, HP + 0.12, 0], [bandA(0) + 0.2, bandH(0), 0.02], 0.09, 0.08, cRama.clone().lerp(cHaz, 0.4), mSol, 14);
        // ---- las vecinas
        const nv = Math.max(0, Math.min(4, p.vecinas == null ? 3 : p.vecinas | 0));
        const usar = VEC.map((_, i) => i < nv || (i === 1 && p.sana));
        let enferma = null;
        VEC.forEach((q, i) => {
          if (!usar[i]) return;
          const [bn, fi, sc, env, caida, giro] = q, an = bandA(bn), hn = bandH(bn), F = fi * PI / 180, pet = 0.9 * sc;
          const vg = new THREE.Group(); vg.position.set(an, hn, -bn); vg.rotation.y = F; grupo.add(vg);
          palo(vg, [0, 0, 0], [pet, -0.06, 0], 0.085 * sc + 0.02, 0.07 * sc + 0.02, cRama.clone().lerp(cHaz, 0.4), mSol, 12);
          const pg = new THREE.Group(); pg.position.set(pet, -0.06, 0); pg.rotation.set(giro, 0, -caida); vg.add(pg);
          let mat = matSana;
          if (env) {                                     // la de roya vieja: manchas secas al centro, polvo en el margen
            mat = matHoja(); mats.push(mat);
            const U = mat.uniforms, k = cl(p.roya_vecina == null ? 0.8 : p.roya_vecina);
            U.uN.value = 7;
            for (let j = 0; j < 7; j++) { const m = MANCHAS[j]; U.uL.value[j].set(m[0], m[1], m[2] * (1.05 + 0.25 * hz(j, 62)) * (0.6 + 0.4 * k), j < 3 ? 0.85 : 0.3); U.uS.value[j] = k; }
          }
          const hm = new THREE.Mesh(env ? geoEnv : geoHaz, mat); hm.frustumCulled = false; hm.scale.setScalar(sc); hm.position.set(6 * sc, -sc * (HP + 0.1), 0); pg.add(hm);
          if (env) enferma = { hm, k: cl(p.roya_vecina == null ? 0.8 : p.roya_vecina) };
        });
        // ---- el racimo de cerezas verdes en la axila del nudo (alrededor de la bandola, sin variedad)
        if (p.cerezas !== false) {
          const an = bandA(NUDO_CEREZAS), hn = bandH(NUDO_CEREZAS), rN = 0.32 - 0.17 * (NUDO_CEREZAS - B0) / (B1 - B0);
          const gC = conColor(new THREE.SphereGeometry(1, 22, 16), cCereza), gK = conColor(new THREE.CylinderGeometry(1, 0.7, 1, 12), cCaliz);
          const NCZ = 11, imC = new THREE.InstancedMesh(gC, mSol, NCZ), imK = new THREE.InstancedMesh(gK, mSol, NCZ);
          const Qc = new THREE.Quaternion(), Mc = new THREE.Matrix4(), Vc = new THREE.Vector3(), Sc = new THREE.Vector3(), Dc = new THREE.Vector3(), tcc = new THREE.Color();
          for (let i = 0; i < NCZ; i++) {
            // alrededor del eje de la bandola, sin tapar los pecíolos (que salen a los lados, en a)
            const lado = i % 2 ? 1 : -1, psi = (0.55 + 1.9 * (Math.floor(i / 2) / 5) + 0.15 * hz(i, 63)) * lado;
            const rr = rN + 0.36 + 0.1 * hz(i, 64), db = (hz(i, 65) - 0.5) * 0.7;
            const ca = an + Math.cos(psi) * rr, ch = hn + Math.sin(psi) * rr - 0.05, cb2 = NUDO_CEREZAS + db;
            Dc.set(Math.cos(psi), Math.sin(psi), -db * 0.4).normalize(); Qc.setFromUnitVectors(ARR, Dc);
            const sz = 0.33 + 0.07 * hz(i, 66);
            Vc.set(ca, ch, -cb2); Sc.set(sz, sz * 1.18, sz); Mc.compose(Vc, Qc, Sc); imC.setMatrixAt(i, Mc);
            imC.setColorAt(i, tcc.setRGB(1, 1, 1).multiplyScalar(0.88 + 0.2 * hz(i, 67)));
            Vc.addScaledVector(Dc, sz * 1.12); Sc.set(0.07, 0.05, 0.07); Mc.compose(Vc, Qc, Sc); imK.setMatrixAt(i, Mc);
          }
          for (const im of [imC, imK]) { im.frustumCulled = false; grupo.add(im); }
        }
        // ---- el brote en la punta de la bandola (con `sana`): tallito tierno y dos hojas nuevas, verdes (no bronce)
        if (p.sana) {
          const a0 = bandA(B1), h0 = bandH(B1);
          palo(grupo, [a0, h0, B1 - 0.05], [a0 + 0.15, h0 + 0.55, B1 + 0.5], 0.07, 0.05, cTierna.clone().multiplyScalar(0.85), mSol, 10);
          for (const sg of [-1, 1]) {
            const hm = new THREE.Mesh(geoTierna, matSana); hm.frustumCulled = false;
            hm.scale.setScalar(0.2); hm.position.set(a0 + 0.15 + 0.12 * sg, h0 + 0.45 - 0.2 * HP, -(B1 + 0.45));
            hm.rotation.set(0, sg > 0 ? 0.6 : 2.5, 0.45, "YXZ"); grupo.add(hm);
          }
        }
        // ---- el suelo: tierra con la sombra de las hojas y hojarasca (genérico)
        const top = new THREE.RingGeometry(0.0001, 1, 96, 26); top.rotateX(-PI / 2);
        { const P = top.attributes.position, col = new Float32Array(P.count * 3), SA = 34, SB = 30, ca0 = -4, cb0 = -2;
          const enHoja = (a, b, sc, an, bn, F) => {       // ¿(a, b) cae bajo una hoja de escala sc puesta desde (an, bn) hacia F?
            const dA = a - an, dB = b - bn, la = dA * Math.cos(F) + dB * Math.sin(F), lb = -dA * Math.sin(F) + dB * Math.cos(F);
            const [u, v] = uvDe((la - 0.9 * sc) / sc - 6, lb / sc); return u > 0 && u < 1 ? 1 - ss(0.6, 1.25, Math.abs(v)) : 0; };
          for (let i = 0; i < P.count; i++) {
            const rr = Math.hypot(P.getX(i), P.getZ(i));
            const a = P.getX(i) * SA + ca0, b = -P.getZ(i) * SB + cb0; P.setXYZ(i, a, -z0 + 0.02 + 0.03 * hz(i, 70), -b);
            const as = a + 0.9 * z0, bs = b + 0.5 * z0;           // la sombra, corrida por la luz
            let somb = 0;
            { const [u, v] = uvDe(as, bs); if (u > 0 && u < 1) somb = Math.max(somb, 1 - ss(0.7, 1.3, Math.abs(v))); }
            VEC.forEach((q, j) => { if (usar[j]) somb = Math.max(somb, enHoja(as, bs, q[2], bandA(q[0]), q[0], q[1] * PI / 180)); });
            somb = Math.max(somb, Math.exp(-Math.pow((as - bandA(bs)) / 0.5, 2)) * (bs > B0 && bs < B1 ? 0.8 : 0));
            const c = cSuelo.clone().multiplyScalar((0.86 + 0.24 * hz(i, 71)) * (1 - 0.38 * somb) * (1 - 0.15 * ss(0.7, 1, rr)));
            col.set([c.r, c.g, c.b], 3 * i);
          }
          top.setAttribute("color", new THREE.BufferAttribute(col, 3)); top.setAttribute("aLuz", new THREE.BufferAttribute(new Float32Array(P.count), 1)); top.computeVertexNormals();
        }
        const mS = new THREE.Mesh(top, mSol); mS.frustumCulled = false; grupo.add(mS);
        for (let i = 0; i < 12; i++) {                    // hojarasca seca en el suelo
          const a = -17 + 28 * hz(i, 72), b = -15 + 28 * hz(i, 73), sc = 0.17 + 0.13 * hz(i, 74);
          const hm = new THREE.Mesh(geoSeca, matSana); hm.frustumCulled = false; hm.scale.set(sc, sc * 0.5, sc);
          hm.position.set(a, -z0 + 0.05 - sc * 0.5 * HP, -b); hm.rotation.set(0, TAU * hz(i, 75), 0); grupo.add(hm);
        }
        for (let i = 0; i < 26; i++) {                    // terrones y piedritas
          const g = conColor(new THREE.IcosahedronGeometry(1, 0), cSuelo.clone().lerp(tonos.arena, 0.25 * hz(i, 76)).multiplyScalar(0.9 + 0.3 * hz(i, 77)));
          const m = new THREE.Mesh(g, mSol), sz = 0.1 + 0.22 * hz(i, 78); m.frustumCulled = false;
          m.scale.set(sz, sz * 0.55, sz * (0.7 + 0.5 * hz(i, 79))); m.position.set(-18 + 30 * hz(i, 80), -z0 + 0.04, -(-16 + 30 * hz(i, 81))); m.rotation.y = TAU * hz(i, 82); grupo.add(m);
        }
        grupo.updateMatrixWorld(true);
        // ---- lo que suelta la vecina enferma: sus manchas (en el marco de la hoja central) para las tandas y las esporas
        const aLocal = (mesh, a, b, dh) => grupo.worldToLocal(mesh.localToWorld(new THREE.Vector3(a, alto(a, b) + dh, -b)));
        if (enferma) for (let j = 0; j < 4; j++) { const m = MANCHAS[j]; out.fuentes.push({ c: aLocal(enferma.hm, m[0], m[1], 0.05), r: m[2] * VEC[0][2] * 0.8, k: enferma.k }); }
        // las tandas de la vecina (puntos que suben y se van con el aire)
        if (out.fuentes.length) {
          const NPV = out.fuentes.length * 22, g = new THREE.BufferGeometry();
          out.posV = new Float32Array(NPV * 3); out.aV = new Float32Array(NPV); out.tV = new Float32Array(NPV); out.PTV = 22;
          g.setAttribute("position", new THREE.BufferAttribute(out.posV, 3)); g.setAttribute("aA", new THREE.BufferAttribute(out.aV, 1)); g.setAttribute("aT", new THREE.BufferAttribute(out.tV, 1));
          out.uPx = { value: 1 };
          const mt = new THREE.ShaderMaterial({ uniforms: { uPx: out.uPx, uM: { value: metros(1) * p.tamano }, cA: { value: cPolvo.clone() }, cB: { value: cPolvo2.clone() } }, transparent: true, depthWrite: false,
            vertexShader: "uniform float uPx, uM; attribute float aA, aT; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aT * uM * uPx / max(1e-3, -mv.z), 1.5, 90.0) : 0.0; }",
            fragmentShader: SRGB + "uniform vec3 cA, cB; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.35, 1.0, r)); if (a < 0.004) discard; gl_FragColor = vec4(srgb(mix(cA, cB, r)), a); }" });
          out.gV = g; const pts = new THREE.Points(g, mt); pts.frustumCulled = false; pts.renderOrder = 9; grupo.add(pts);
        }
        // ---- las esporas que flotan (ilustrativas): de la vecina (o de fuera del cuadro) a la hoja central, donde se posan
        const NE = Math.round(30 * cl(p.esporas_aire == null ? 0.5 : p.esporas_aire));
        if (NE > 0) {
          const im = new THREE.InstancedMesh(geoRinon(0.9), mSol, NE); im.frustumCulled = false; grupo.add(im);
          const lista = [];
          for (let i = 0; i < NE; i++) {
            let S;
            if (out.fuentes.length) { const f = out.fuentes[i % out.fuentes.length], th = TAU * hz(i, 83), rr = f.r * Math.sqrt(hz(i, 84)) * 0.8;
              S = f.c.clone().add(new THREE.Vector3(Math.cos(th) * rr, 0.05, Math.sin(th) * rr)); }
            else S = V3(-3 + 7 * hz(i, 83), 4.5 + 2 * hz(i, 84), -13);
            const u = 0.2 + 0.62 * hz(i, 85), v = (hz(i, 86) * 2 - 1) * 0.72, a = (u - 0.5) * L, b = v * ancho(u);
            const E = V3(a, alto(a, b) + 0.07, b);
            const sube = 1.8 + 2.2 * hz(i, 87);
            lista.push({ S, E, C1: S.clone().add(new THREE.Vector3(0.6, sube, 0.4)), C2: E.clone().add(new THREE.Vector3(-0.5, sube * 0.9, 0.3)),
              per: 7 + 5 * hz(i, 88), off: hz(i, 89), gi: TAU * hz(i, 90), ond: 0.25 + 0.35 * hz(i, 91) });
          }
          out.esporas = { im, lista, P: new THREE.Vector3(), Q: new THREE.Quaternion(), E: new THREE.Euler(), S: new THREE.Vector3(), Mx: new THREE.Matrix4() };
        }
        return out;
      }

      return piezas.map((p, np) => {
        const K = p.tamano, M = metros(1) * K, r = p.rumbo * PI / 180;
        const sem = (p.semilla || 1) * 7919 + np * 104729, hz = (i, k) => hash(i + sem, k);
        const g0 = ctx.suelo(p.x, p.y), conRama = p.rama !== false, z0 = conRama ? ZR : 0;
        const grupo = new THREE.Group(); grupo.position.set(p.x, g0 + z0 * M, -p.y); grupo.rotation.y = r; grupo.scale.setScalar(M);
        scene.add(grupo);
        const W = (a, b) => [p.x + (a * Math.cos(r) - b * Math.sin(r)) * M, p.y + (a * Math.sin(r) + b * Math.cos(r)) * M];
        const mSol = matSolido(), mats = [mSol];

        // ================= la platina: elíptica, con su canto y un zócalo; bajo la hoja, su sombra suave
        const sana = !!p.sana, cb = sana && !conRama ? 2.3 : 0, SA = 7.9, SB = sana && !conRama ? 5.2 : 3.6;
        if (!conRama) {
        const top = new THREE.RingGeometry(0.0001, 1, 96, 24); top.rotateX(-PI / 2);
        { const P = top.attributes.position, col = new Float32Array(P.count * 3);
          for (let i = 0; i < P.count; i++) {
            const a = P.getX(i) * SA, b = -P.getZ(i) * SB + cb; P.setXYZ(i, a, HP, -b);
            const [u, v] = uvDe(a, b), dh = Math.abs(v) < 1.15 && u > -0.03 && u < 1.03 ? 1 - ss(0.85, 1.2, Math.abs(v)) * 1 : 0;
            let k = 1 - 0.3 * dh * (1 - ss(0.92, 1.06, u)) * ss(-0.04, 0.05, u);
            if (sana) { const ca = Math.cos(-SANA[3]), sa = Math.sin(-SANA[3]), qa = (a - SANA[0]) / SANA[2], qb = (b - SANA[1]) / SANA[2];
              const [u2, v2] = uvDe(qa * ca - qb * sa, qa * sa + qb * ca); if (u2 > -0.03 && u2 < 1.03) k -= 0.26 * (1 - ss(0.85, 1.2, Math.abs(v2))); }
            const rr = Math.hypot(P.getX(i), P.getZ(i)), c = cPlat.clone().lerp(cPlatL, ss(0.86, 0.98, rr)).multiplyScalar(k * (0.96 + 0.06 * hz(i, 2)));
            col.set([c.r, c.g, c.b], 3 * i);
          }
          top.setAttribute("color", new THREE.BufferAttribute(col, 3)); top.setAttribute("aLuz", new THREE.BufferAttribute(new Float32Array(P.count), 1)); top.computeVertexNormals(); }
        const mTop = new THREE.Mesh(top, mSol); mTop.frustumCulled = false; grupo.add(mTop);
        const canto = conColor(new THREE.CylinderGeometry(1, 1.012, HP - 0.06, 96, 1, true), cPlatL.clone().multiplyScalar(0.82));
        canto.scale(SA, 1, SB); canto.translate(0, (HP - 0.06) / 2 + 0.06, -cb);
        const mC = new THREE.Mesh(canto, mSol); mC.frustumCulled = false; grupo.add(mC);
        const zoc = conColor(new THREE.CylinderGeometry(1.03, 1.05, 0.08, 96, 1, false), cPlatB);
        zoc.scale(SA, 1, SB); zoc.translate(0, 0.04, -cb);
        const mZ = new THREE.Mesh(zoc, mSol); mZ.frustumCulled = false; grupo.add(mZ);
        }

        // ================= la hoja por el envés, con su rama
        const mH = matHoja(); mats.push(mH);
        mH.uniforms.uN.value = Math.max(1, Math.min(10, p.manchas | 0));
        mH.uniforms.uHilo.value.set(ESTOMA[0], ESTOMA[1], 0);
        const hoja = new THREE.Mesh(geoEnv, mH); hoja.frustumCulled = false; hoja.renderOrder = 2; grupo.add(hoja);
        if (!conRama) rama(grupo, mSol, false, hz);
        const R = conRama ? bandola(grupo, mSol, mats, p, hz, z0) : null;

        // ================= la hoja sana (por el haz) con su rama y el brote
        if (sana && !conRama) {
          const gS = new THREE.Group(); gS.position.set(SANA[0], 0, -SANA[1]); gS.scale.setScalar(SANA[2]); gS.rotation.y = SANA[3];
          const hs = new THREE.Mesh(geoHaz, matSana); hs.frustumCulled = false; gS.add(hs);
          gS.position.y = HP * (1 - SANA[2]);                                         // la platina queda bajo su escala
          rama(gS, mSol, true, (i, k) => hz(i + 50, k));
          grupo.add(gS); mats.push(matSana);
        }

        // ================= los estomas agrandados (labios de las células oclusivas y su poro), entre las venas
        const geoLab = conColor(new THREE.TorusGeometry(1, 0.42, 8, 22), cGuarda); geoLab.rotateX(-PI / 2);
        const geoPoro = conColor(new THREE.CylinderGeometry(1, 1, 1, 16), cPoro);
        const est = [];
        for (let i = 0; est.length < 380 && i < 3000; i++) {
          const u = 0.06 + 0.88 * hz(i, 11), v = (hz(i, 12) * 2 - 1) * 0.92, f = forma(u, v, false);
          if (f.vena > 0.22) continue;
          const a = (u - 0.5) * L, b = v * ancho(u);
          if (Math.hypot(a - ESTOMA[0], b - ESTOMA[1]) < 0.55 || Math.hypot(a - ESPORA[0], b - ESPORA[1]) < 0.35) continue;
          est.push({ a, b, h: HP + f.h + 0.012, giro: (hz(i, 13) - 0.5) * 1.2 + 0.4 * v, s: 0.85 + 0.3 * hz(i, 14) });
        }
        const imL = new THREE.InstancedMesh(geoLab, mSol, est.length), imP = new THREE.InstancedMesh(geoPoro, mSol, est.length);
        const Q = new THREE.Quaternion(), E = new THREE.Euler(), Vp = new THREE.Vector3(), Vs = new THREE.Vector3(), Mx = new THREE.Matrix4(), tc = new THREE.Color();
        est.forEach((q, i) => {
          E.set(0, q.giro, 0); Q.setFromEuler(E);
          Vp.set(q.a, q.h, -q.b); Vs.set(0.085 * q.s, 0.05, 0.05 * q.s); Mx.compose(Vp, Q, Vs); imL.setMatrixAt(i, Mx);
          Vs.set(0.075 * q.s, 0.02, 0.022 * q.s); Vp.y = q.h + 0.005; Mx.compose(Vp, Q, Vs); imP.setMatrixAt(i, Mx);
          imL.setColorAt(i, tc.setRGB(1, 1, 1).multiplyScalar(0.92 + 0.14 * hz(i, 15)));
        });
        for (const im of [imL, imP]) { im.frustumCulled = false; grupo.add(im); }
        // el estoma por donde entra (más grande: la espora es de su tamaño); su eje, hacia la espora
        const ejeE = Math.atan2(ESPORA[1] - ESTOMA[1], ESPORA[0] - ESTOMA[0]), hE = alto(ESTOMA[0], ESTOMA[1]);
        const labE = new THREE.Mesh(geoLab, mSol); labE.position.set(ESTOMA[0], hE + 0.03, -ESTOMA[1]); labE.rotation.y = ejeE; labE.scale.set(0.3, 0.07, 0.17);
        const poroE = new THREE.Mesh(geoPoro, mSol); poroE.position.set(ESTOMA[0], hE + 0.03, -ESTOMA[1]); poroE.rotation.y = ejeE; poroE.scale.set(0.24, 0.04, 0.06);
        for (const m of [labE, poroE]) { m.frustumCulled = false; grupo.add(m); }

        // ================= la espora (riñón: lisa por la cara cóncava, rugosa por la otra) y su tubo germinativo
        const geoE = new THREE.SphereGeometry(1, 36, 24);
        { const P = geoE.attributes.position;
          for (let i = 0; i < P.count; i++) {
            let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
            const rugosa = z < -0.05 ? 1 + 0.09 * Math.pow(Math.max(0, Math.sin(x * 23) * Math.sin(y * 19 + z * 7)), 2) : 1;
            x *= 0.21 * rugosa; y *= 0.11 * rugosa; z *= 0.13 * rugosa;
            z += 1.7 * x * x - 0.02;                                                  // el doblez del riñón
            P.setXYZ(i, x, y, z);
          }
          geoE.computeVertexNormals(); conColor(geoE, cEspora, noche ? 0.3 : 0); }
        const espora = new THREE.Mesh(geoE, mSol); espora.frustumCulled = false; grupo.add(espora);
        const hS = alto(ESPORA[0], ESPORA[1]);
        // el tubo: de la espora al estoma por la superficie, y al final se mete
        const NS = 30, ptsT = [];
        const dA = ESTOMA[0] - ESPORA[0], dB = ESTOMA[1] - ESPORA[1], dl = Math.hypot(dA, dB);
        for (let i = 0; i <= NS; i++) {
          const s = 0.38 / dl + (1 - 0.38 / dl - 0.08 / dl) * (i / NS), w = 0.16 * Math.sin(PI * s) * Math.sin(s * 9);
          const a = ESPORA[0] + dA * s - dB / dl * w, b = ESPORA[1] + dB * s + dA / dl * w;
          ptsT.push(new THREE.Vector3(a, alto(a, b) + 0.045, -b));
        }
        ptsT.push(new THREE.Vector3(ESTOMA[0], hE + 0.03, -ESTOMA[1]), new THREE.Vector3(ESTOMA[0], hE - 0.12, -ESTOMA[1]), new THREE.Vector3(ESTOMA[0] - 0.05, hE - 0.3, -ESTOMA[1]));
        const TS = 72, TR = 10, geoT = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsT), TS, 0.04, TR, false);
        conColor(geoT, cEspora.clone().lerp(cHilo, 0.45), noche ? 0.25 : 0);
        const tubo = new THREE.Mesh(geoT, mSol); tubo.frustumCulled = false; grupo.add(tubo);
        const TSUP = Math.round(TS * NS / (NS + 3.4));                                // los segmentos sobre la superficie

        // ================= el agua: la gota sobre el estoma y gotitas por la hoja (lentes de agua, transparentes)
        const VSA = `varying vec3 vN, vPos; void main(){ mat4 im = mat4(1.0);
          #ifdef USE_INSTANCING
            im = instanceMatrix;
          #endif
          vec4 w = modelMatrix * im * vec4(position, 1.0); vN = normalize(mat3(modelMatrix * im) * normal); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
        const FSA = SRGB + `uniform vec3 cAgua, cBri, uSol; uniform float uK, uT; varying vec3 vN, vPos;
          void main(){ vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vPos); float fr = pow(1.0 - max(0.0, dot(n, V)), 2.4);
            vec3 H = normalize(uSol + V); float sp = pow(max(0.0, dot(n, H)), 70.0) + 0.35 * pow(max(0.0, dot(n, normalize(vec3(-0.4, 0.8, 0.3) + V))), 40.0);
            float a = uK * (0.16 + 0.62 * fr + 0.9 * sp); vec3 c = mix(cAgua, cBri, 0.35 * fr + 0.08 * sin(uT * 1.7 + vPos.x * 3.0)) + cBri * sp;
            gl_FragColor = vec4(srgb(c), clamp(a, 0.0, 0.92)); }`;
        const matA = new THREE.ShaderMaterial({ uniforms: { cAgua: { value: cAgua }, cBri: { value: cBri }, uSol: { value: uSol }, uK: { value: noche ? 0.75 : 1 }, uT: { value: 0 } },
          vertexShader: VSA, fragmentShader: FSA, transparent: true, depthWrite: false });
        const geoG = new THREE.SphereGeometry(1, 40, 20, 0, TAU, 0, PI / 2);
        const gota = new THREE.Mesh(geoG, matA); gota.frustumCulled = false; gota.renderOrder = 6; grupo.add(gota);
        const gotitas = [];
        for (let i = 0; gotitas.length < 16 && i < 400; i++) {
          const u = 0.12 + 0.76 * hz(i, 21), v = (hz(i, 22) * 2 - 1) * 0.78, a = (u - 0.5) * L, b = v * ancho(u);
          if (Math.hypot(a - ESTOMA[0], b - ESTOMA[1]) < 1.4) continue;
          gotitas.push({ a, b, h: alto(a, b), r: 0.16 + 0.3 * hz(i, 23), d: 0.25 + 0.55 * hz(i, 24) });
        }
        const imG = new THREE.InstancedMesh(geoG, matA, gotitas.length); imG.frustumCulled = false; imG.renderOrder = 6; grupo.add(imG);
        const salpica = MAQ.PARTICULAS ? MAQ.PARTICULAS.nube(ctx, 40, "salpica") : null;

        // ================= el polvo en relieve: granos sobre las manchas (el acento: lo protagonista)
        const NM = Math.max(1, Math.min(10, p.manchas | 0)), POR = 80, granos = [];
        const man = MANCHAS.slice(0, NM).map((m, i) => {
          const ja = i ? (hz(i, 31) - 0.5) * 0.3 : 0, jb = i ? (hz(i, 32) - 0.5) * 0.3 : 0;
          return { a: m[0] + ja, b: m[1] + jb, R: m[2] * (i ? 0.9 + 0.2 * hz(i, 33) : 1), s0: i ? 0.06 + 0.34 * hz(i, 34) : 0 };
        });
        man.forEach((m, i) => { for (let j = 0; j < POR; j++) {
          const rho = Math.sqrt(hz(i * 131 + j, 41)) * 0.95, th = TAU * hz(i * 131 + j, 42), a = m.a + Math.cos(th) * rho * m.R, b = m.b + Math.sin(th) * rho * m.R;
          const [u, v] = uvDe(a, b); if (u < 0.03 || u > 0.97 || Math.abs(v) > 0.95) continue;
          granos.push({ i, rho, a, b, h: alto(a, b) + 0.015, u: hz(i * 131 + j, 43), s: 0.035 + 0.04 * hz(i * 131 + j, 44), col: hz(i * 131 + j, 45) });
        } });
        const geoGr = conColor(new THREE.IcosahedronGeometry(1, 1), new THREE.Color(1, 1, 1), noche ? 0.3 : 0);
        const imGr = new THREE.InstancedMesh(geoGr, mSol, Math.max(1, granos.length)); imGr.frustumCulled = false; grupo.add(imGr);
        granos.forEach((q, i) => imGr.setColorAt(i, tc.copy(cPolvo).lerp(cPolvo2, q.col * 0.7)));

        // ================= las tandas: el polvo naranja que se suelta y se va con el aire
        const NT = 6, PT = 26, NP = NT * PT;
        const gP = new THREE.BufferGeometry(), posP = new Float32Array(NP * 3), aA = new Float32Array(NP), aT = new Float32Array(NP);
        gP.setAttribute("position", new THREE.BufferAttribute(posP, 3)); gP.setAttribute("aA", new THREE.BufferAttribute(aA, 1)); gP.setAttribute("aT", new THREE.BufferAttribute(aT, 1));
        const uPx = { value: 1 }, uM = { value: M };
        const matP = new THREE.ShaderMaterial({ uniforms: { uPx, uM, cA: { value: cPolvo.clone() }, cB: { value: cPolvo2.clone() } }, transparent: true, depthWrite: false,
          vertexShader: "uniform float uPx, uM; attribute float aA, aT; varying float vA; void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aA > 0.003 ? clamp(aT * uM * uPx / max(1e-3, -mv.z), 1.5, 90.0) : 0.0; }",
          fragmentShader: SRGB + "uniform vec3 cA, cB; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = vA * (1.0 - smoothstep(0.35, 1.0, r)); if (a < 0.004) discard; gl_FragColor = vec4(srgb(mix(cA, cB, r)), a); }" });
        const nubeP = new THREE.Points(gP, matP); nubeP.frustumCulled = false; nubeP.renderOrder = 9; grupo.add(nubeP);

        const st = { id: p.id, p, M, K, W, grupo, R, z0, mats, mH, man, granos, imGr, gota, imG, gotitas, salpica, espora, hS, tubo, TS, TR, TSUP, labE, poroE, hE, ejeE,
          matA, posP, aA, aT, gP, uPx, NT, PT, hz, noche, tc, Q, E, Vp, Vs, Mx, cero: new THREE.Matrix4().makeScale(0, 0, 0) };
        st.estado = () => {
          const lee = (nom) => cl(ctx.cuadro && ctx.faseEscrita(p.id, nom) ? ctx.fase(p.id, nom) : (p[nom] || 0));
          return { mojar: lee("mojar"), germinar: lee("germinar"), entrar: lee("entrar"), manchar: lee("manchar"), esporular: lee("esporular"), secar: lee("secar") };
        };
        // el radio de cada mancha y cuánto polvo lleva (0–1), con un estado dado (para la capa o un evento)
        st.manchas = (S0) => man.map((m, i) => ({ a: m.a, b: m.b, r: m.R * ss(m.s0, Math.min(1, m.s0 + 0.6), S0.manchar),
          polvo: ss(0.08 + 0.45 * m.s0, 0.55 + 0.45 * m.s0, S0.esporular) * (S0.manchar > m.s0 ? 1 : 0), seco: i === 0 ? S0.secar : i < 3 ? 0.6 * ss(0.4, 1, S0.secar) : 0 }));
        MAQ.HOJAROYA.piezas[p.id] = st;
        return st;
      });
    },
    en(t, lista, ctx) {
      // la rama: las tandas de la vecina enferma y las esporas que flotan y se posan (todo de t)
      function ramaEn(t, s, R, ctx) {
        if (R.gV) {
          R.uPx.value = s.uPx.value; R.aV.fill(0);
          let n = 0;
          R.fuentes.forEach((f, i) => {
            const per = 2.6 + 0.7 * s.hz(i, 92), fase = t / per + s.hz(i, 93), tanda = Math.floor(fase), u = (fase - tanda) * per / 1.9;
            for (let j = 0; j < R.PTV; j++, n++) {
              if (f.k <= 0 || u >= 1) continue;
              const h1 = s.hz(tanda * 89 + i * 17 + j, 94), h2 = s.hz(tanda * 89 + i * 17 + j, 95), h3 = s.hz(tanda * 89 + i * 17 + j, 96);
              const ui = cl((u - 0.25 * h3) / 0.75); if (ui <= 0) continue;
              const rho = Math.sqrt(h1) * f.r, th = TAU * h2;
              const sube = (0.3 + 2.1 * (0.5 + 0.5 * h3)) * Math.pow(ui, 0.7);
              R.posV.set([f.c.x + Math.cos(th) * rho + 1.5 * ui * ui, f.c.y + 0.05 + sube, f.c.z + Math.sin(th) * rho - 0.9 * ui * ui * (0.4 + h1)], 3 * n);
              R.aV[n] = f.k * 0.85 * Math.min(1, ui * 10) * Math.pow(1 - ui, 1.3); R.tV[n] = (0.07 + 0.07 * h1) * (1 + 1.2 * ui);
            }
          });
          R.gV.attributes.position.needsUpdate = true; R.gV.attributes.aA.needsUpdate = true; R.gV.attributes.aT.needsUpdate = true;
        }
        const E = R.esporas;
        if (E) {
          E.lista.forEach((q, i) => {
            const f = t / q.per + q.off, uc = f - Math.floor(f);
            const x = cl(uc / 0.7), u = 1 - Math.pow(1 - x, 1.6), w = 1 - u;
            // la curva (Bézier): sale de la mancha, sube con el aire y baja a posarse
            E.P.set(0, 0, 0).addScaledVector(q.S, w * w * w).addScaledVector(q.C1, 3 * w * w * u).addScaledVector(q.C2, 3 * w * u * u).addScaledVector(q.E, u * u * u);
            const vuela = x < 1 ? 1 : 0, ond = q.ond * Math.sin(PI * u) * vuela;
            E.P.x += ond * Math.sin(t * 1.3 + q.gi); E.P.z += ond * Math.cos(t * 1.1 + q.gi * 1.7);
            const k = ss(0, 0.05, uc) * (1 - ss(0.93, 1, uc));
            const gir = q.gi + 7 * u;                      // gira mientras vuela; posada, queda quieta
            E.E.set(0.6 * Math.sin(gir) * w, gir, 0.4 * Math.cos(gir * 0.7) * w); E.Q.setFromEuler(E.E);
            E.S.setScalar(Math.max(1e-4, k)); E.Mx.compose(E.P, E.Q, E.S); E.im.setMatrixAt(i, E.Mx);
          });
          E.im.instanceMatrix.needsUpdate = true;
        }
      }
      const A = MAQ.ANIMAR;
      for (const s of lista) {
        const b = ctx.cuadro.brillo[s.id], kb = b ? cl((b - 1) / 0.9, 0, 1.2) : 0;
        for (const m of s.mats) if (m.uniforms && m.uniforms.uBrillo) m.uniforms.uBrillo.value = 1 + 0.3 * kb;
        s.uPx.value = ctx.H / (2 * Math.tan(ctx.camera.fov * Math.PI / 360));
        const S0 = s.estado(), U = s.mH.uniforms;
        const evap = ss(0.04, 0.4, S0.manchar);
        // ---- las manchas, el polvo y el filamento (en el shader de la hoja)
        const MS = s.manchas(S0);
        MS.forEach((m, i) => { U.uL.value[i].set(m.a, m.b, m.r, m.seco); U.uS.value[i] = m.polvo; });
        // las hebras: crecen con `entrar` y se apagan cuando salen las manchas
        const hG = cl(s.p.hifas_grosor == null ? 0.35 : +s.p.hifas_grosor), hO = cl(s.p.hifas_opacidad == null ? 0.55 : +s.p.hifas_opacidad);
        U.uHilo.value.z = S0.entrar * (1 + 0.25 * S0.manchar);
        U.uHiloW.value = 0.008 + 0.03 * hG;
        U.uHiloK.value = hO * (1 - ss(0.12, 0.55, S0.manchar)) * (A ? A.latir(t, 3.1, 0.06) : 1);
        // ---- la gota: cae, se asienta (se abre y se achata) y, semanas después, ya no está
        const m = S0.mojar;
        if (m > 0 && evap < 1) {
          const e = A ? A.entrar(cl(m / 0.45) * 0.75, { dur: 1, peso: "ligero", modo: "caer", alto: 4 }) : { dy: 4 * (1 - cl(m / 0.45)) };
          const asi = A ? A.sobrepaso(cl((m - 0.42) / 0.5), 1.3) : cl((m - 0.42) / 0.5);
          const rx = (0.42 + 0.58 * asi) * 1.05 * (1 - 0.6 * evap), ry = (1.15 - 0.75 * asi) * 0.4 * (1 - evap) * (A ? A.latir(t, 2.3, 0.025) : 1);
          s.gota.visible = true; s.gota.position.set(MAQ.HOJAROYA.ESTOMA[0], s.hE - 0.02 + e.dy, -MAQ.HOJAROYA.ESTOMA[1]); s.gota.scale.set(rx, Math.max(0.01, ry), rx);
        } else s.gota.visible = false;
        s.gotitas.forEach((q, i) => {
          const k = (A ? A.sobrepaso(cl((m - q.d) / 0.25), 1.2) : cl((m - q.d) / 0.25)) * (1 - evap);
          if (k <= 0.001) { s.imG.setMatrixAt(i, s.cero); return; }
          s.Vp.set(q.a, q.h - 0.01, -q.b); s.Q.identity(); s.Vs.set(q.r * k, q.r * 0.55 * k, q.r * k); s.Mx.compose(s.Vp, s.Q, s.Vs); s.imG.setMatrixAt(i, s.Mx);
        });
        s.imG.instanceMatrix.needsUpdate = true;
        s.matA.uniforms.uT.value = t;
        if (s.salpica) {
          s.salpica.limpiar();
          const [x, y] = s.W(MAQ.HOJAROYA.ESTOMA[0], MAQ.HOJAROYA.ESTOMA[1]);
          s.salpica.rafaga((m - 0.44) / 0.5 * 1.1, { x, y, lev: (s.hE + s.z0) * s.K, radio_m: 0.9 * s.K, alto_m: 0.8 * s.K, dur: 0.7, cuantas: 26, semilla: 3, k: 0.9 });
          s.salpica.listo();
        }
        // ---- la espora: cae dentro de la gota, germina (late), se vacía al entrar y la tapa la mancha
        const ce = cl((m - 0.5) / 0.4), fuera = ss(0.15, 0.5, S0.manchar);
        if (ce > 0 && fuera < 1) {
          const e = A ? A.entrar(ce * 0.75, { dur: 1, peso: "ligero", modo: "caer", alto: 2.2 }) : { dy: 2.2 * (1 - ce) };
          const giro = (1 - ce) * 2.4, late = S0.germinar > 0 && S0.germinar < 1 ? (A ? A.latir(t, 1.9, 0.05) : 1) : 1;
          const k = (1 - 0.22 * S0.entrar) * (1 - fuera) * late;
          s.espora.visible = true; s.espora.position.set(MAQ.HOJAROYA.ESPORA[0], s.hS + 0.11 * k + e.dy, -MAQ.HOJAROYA.ESPORA[1]);
          s.espora.rotation.set(0.3 * giro, s.ejeE + PI / 2 + giro, 0.2 * giro); s.espora.scale.setScalar(Math.max(0.01, k));
        } else s.espora.visible = false;
        // ---- el tubo germinativo: crece por la superficie y se mete por el estoma
        const seg = Math.round(S0.germinar * s.TSUP + S0.entrar * (s.TS - s.TSUP));
        s.tubo.visible = seg > 0 && fuera < 1; s.tubo.geometry.setDrawRange(0, seg * s.TR * 6);
        // ---- el estoma: el poro respira; cuando el tubo entra, se abre un poco
        s.poroE.scale.set(0.24, 0.04, 0.06 * (1 + 0.35 * S0.entrar) * (A ? A.latir(t, 2.8, 0.06) : 1));
        // ---- los granos de polvo
        s.granos.forEach((q, i) => {
          const mm = MS[q.i], dentro = q.rho * s.man[q.i].R < mm.r * 0.92, seco = mm.seco > 0 && q.rho < 0.58 * Math.min(1, mm.seco * 1.2);
          const k = dentro && !seco ? cl((mm.polvo * 1.05 - q.u) * 6) : 0;
          if (k <= 0.001) { s.imGr.setMatrixAt(i, s.cero); return; }
          const sz = q.s * (A ? A.sobrepaso(k, 1.1) : k);
          s.Vp.set(q.a, q.h, -q.b); s.Q.identity(); s.Vs.set(sz, sz * 0.7, sz); s.Mx.compose(s.Vp, s.Q, s.Vs); s.imGr.setMatrixAt(i, s.Mx);
        });
        s.imGr.instanceMatrix.needsUpdate = true;
        // ---- las tandas: cada mancha con polvo suelta una bocanada cada tanto (la posición sale de t, no se acumula)
        s.aA.fill(0);
        let n = 0;
        for (let i = 0; i < Math.min(s.NT, MS.length); i++) {
          const kE = ss(0.45, 0.9, MS[i].polvo) * cl(MS[i].r / 0.3);
          const per = 2.3 + 0.5 * s.hz(i, 51), fase = t / per + s.hz(i, 52), tanda = Math.floor(fase), u = (fase - tanda) * per / 1.7;
          for (let j = 0; j < s.PT; j++, n++) {
            if (kE <= 0 || u >= 1) continue;
            const h1 = s.hz(tanda * 97 + i * 13 + j, 53), h2 = s.hz(tanda * 97 + i * 13 + j, 54), h3 = s.hz(tanda * 97 + i * 13 + j, 55);
            const ui = cl((u - 0.25 * h3) / 0.75); if (ui <= 0) continue;
            const rho = Math.sqrt(h1) * MS[i].r * 0.85, th = TAU * h2, a0 = MS[i].a + Math.cos(th) * rho, b0 = MS[i].b + Math.sin(th) * rho;
            const sube = (0.25 + 1.9 * (0.5 + 0.5 * h3)) * Math.pow(ui, 0.7), va = 1.6 * ui * ui * (0.6 + 0.4 * h1), vb = 0.9 * ui * ui * (h2 - 0.3);
            const a = a0 + va, b = b0 + vb;
            s.posP.set([a, MAQ.HOJAROYA.alto(a0, b0) + 0.05 + sube, -b], 3 * n);
            s.aA[n] = kE * 0.85 * Math.min(1, ui * 10) * Math.pow(1 - ui, 1.3); s.aT[n] = (0.07 + 0.07 * h1) * (1 + 1.2 * ui);
          }
        }
        s.gP.attributes.position.needsUpdate = true; s.gP.attributes.aA.needsUpdate = true; s.gP.attributes.aT.needsUpdate = true;
        if (s.R) ramaEn(t, s, s.R, ctx);
      }
    },
  };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
