// Objeto del teatrino: «cohete», un lanzador de dos etapas de pie, con una cápsula en la punta (1 unidad = 1/6 de su
// alto). Solo dibuja los rasgos de su ficha (cohete.json → rasgos): cada uno se respalda en el TRABAJO que lo use (TT4).
// No lleva letras, emblemas ni banderas. Es de maqueta: los colores, y el cuerpo algo más grueso que el real.
// Acción propia `despegar`: suben sus mallas (el grupo no se mueve), con la llama y el humo; todo es función de u.
// Contrato de un objeto: arma(T, kit, opciones) → { grupo, reposo?, acciones? }  (ver objetos/cubesat.js).
export default {
  id: "cohete",
  arma(T, kit, opciones) {
    const sin = new Set((opciones && opciones.sin) || []);
    const grupo = new T.Group(), nave = new T.Group();
    grupo.add(nave);
    const mat = (n, o) => new T.MeshStandardMaterial(Object.assign({ color: kit.color(n), roughness: 0.55, metalness: 0.05 }, o));
    const claro = mat("--obj-cuerpo"), franja = mat("--obj-franja", { roughness: 0.7 }), junta = mat("--obj-junta", { roughness: 0.8 });
    const metal = mat("--obj-motor", { metalness: 0.65, roughness: 0.38 });
    const pon = (geo, m, x, y, z, padre) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); (padre || nave).add(q); return q; };
    const tubo = (r0, r1, y0, y1, m) => pon(new T.CylinderGeometry(r1, r0, y1 - y0, 64), m, 0, (y0 + y1) / 2, 0);
    const torno = (puntos, m) => pon(new T.LatheGeometry(puntos.map((p) => new T.Vector2(p[0], p[1])), 64), m, 0, 0, 0);
    const R = 0.33;

    // las dos etapas y la franja oscura que las une, con sus juntas de soldadura
    tubo(R, R, -2.8, 0.95, claro);
    tubo(R + 0.004, R + 0.004, 0.95, 1.42, franja);
    tubo(R, R, 1.42, 2.2, claro);
    tubo(R + 0.012, R + 0.012, -2.84, -2.62, franja);
    for (const y of [-1.9, -1.15, -0.4, 0.35, 1.8]) tubo(R + 0.003, R + 0.003, y - 0.006, y + 0.006, junta);
    for (const y of [0.95, 1.42, 2.2]) tubo(R + 0.012, R + 0.012, y - 0.014, y + 0.014, metal);

    const perno = new T.InstancedMesh(new T.SphereGeometry(0.0055, 10, 8), metal, 96), sitio = new T.Matrix4();
    for (let i = 0; i < 96; i++) {                           // los pernos de la unión: solo se ven con la cámara pegada
      const a = (i % 48) * Math.PI / 24;
      perno.setMatrixAt(i, sitio.makeTranslation(Math.cos(a) * (R + 0.002), i < 48 ? 0.915 : 1.455, Math.sin(a) * (R + 0.002)));
    }
    perno.frustumCulled = false;
    nave.add(perno);

    // las toberas: una al centro y ocho alrededor
    const campana = new T.LatheGeometry([[0.098, -0.17], [0.094, -0.14], [0.078, -0.08], [0.05, -0.03], [0.035, 0]].map((p) => new T.Vector2(p[0], p[1])), 28);
    const hueco = mat("--obj-franja", { side: T.BackSide, roughness: 0.9 });
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI / 4, d = i < 8 ? 0.222 : 0;
      for (const m of [metal, hueco]) pon(campana, m, Math.cos(a) * d, -2.83, Math.sin(a) * d);
    }

    if (sin.has("capsula")) {                                // sin cápsula: una ojiva lisa
      const p = [];
      for (let i = 0; i <= 24; i++) { const k = i / 24; p.push([R * Math.sqrt(1 - Math.pow(k, 1.8)), 2.2 + 0.8 * k]); }
      torno(p, claro);
    } else {                                                 // la cápsula: un tramo recto y un cono romo de punta redonda
      tubo(R, 0.365, 2.2, 2.27, claro);
      tubo(0.365, 0.365, 2.27, 2.5, claro);
      tubo(0.372, 0.372, 2.485, 2.515, franja);
      const p = [[0.375, 2.515], [0.372, 2.55]];
      for (let i = 0; i <= 16; i++) { const a = (18 + 72 * i / 16) * Math.PI / 180; p.push([i === 16 ? 0 : 0.222 * Math.cos(a), 2.778 + 0.222 * Math.sin(a)]); }
      torno(p, claro);
    }

    if (!sin.has("patas")) {                                 // cuatro patas plegadas contra la base
      const f = new T.Shape();
      f.moveTo(-0.13, 0); f.lineTo(0.13, 0); f.lineTo(0.105, 0.55); f.lineTo(0.035, 1.3); f.lineTo(-0.035, 1.3); f.lineTo(-0.105, 0.55); f.closePath();
      const geo = new T.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
      for (let i = 0; i < 4; i++) {
        const eje = new T.Group(); eje.rotation.y = (i + 0.5) * Math.PI / 2; nave.add(eje);
        pon(geo, franja, 0, -2.76, R - 0.012, eje);
      }
    }

    // ── el despegue ────────────────────────────────────────────────────────────────────────────────────────────────
    const SUBE = 17, PISO = -3, LARGO = 2.5;
    const suave = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
    const gota = new T.LatheGeometry(Array.from({ length: 33 }, (_, i) => { const k = i / 32; return new T.Vector2(1.16 * Math.pow(k, 0.8) * Math.sqrt(1 - Math.pow(k, 7) * 0.45), k - 1); }), 40);
    const lengua = (n, orden) => { const m = new T.Mesh(gota, new T.MeshBasicMaterial({ color: kit.color(n), depthWrite: false })); m.position.y = -2.98; m.renderOrder = orden; nave.add(m); return m; };
    const llama = lengua("--obj-llama", 1), nucleo = lengua("--obj-llama-luz", 2)   /* la luz se pinta sobre la llama */;
    const humo = mat("--obj-humo", { roughness: 1, metalness: 0 }), bola = new T.IcosahedronGeometry(1, 5), r = kit.azar(63);
    const bocanadas = (n, hace) => Array.from({ length: n }, (_, i) => { const m = new T.Mesh(bola, humo); grupo.add(m); return Object.assign({ m }, hace(i, i / (n - 1))); });
    const estela = bocanadas(34, (i, k) => ({ k, x: (r() - 0.5) * (0.2 + 0.95 * k), z: (r() - 0.5) * (0.2 + 0.95 * k), r: 0.15 + 0.26 * k + 0.12 * r() }));
    const nube = bocanadas(30, (i) => ({ a: i * 2.39996 + r() * 0.5, lejos: 0.5 + 2.3 * Math.sqrt(r()), r: 0.32 + 0.4 * r(), alto: r() }));

    function vuelo(u, sube, suelo) {
      const y = SUBE * Math.pow(u, 1.9) * sube, prende = suave(u / 0.14);
      nave.position.y = y;
      llama.visible = nucleo.visible = u > 0;
      const late = 1 + 0.05 * Math.sin(u * 95), pleno = LARGO * prende * late;
      const largo = suelo ? Math.min(pleno, y + 0.12) : pleno;   // en tierra, la llama no atraviesa el piso
      llama.scale.set(0.34 * prende + 0.001, largo + 0.001, 0.34 * prende + 0.001);
      nucleo.scale.set(0.2 * prende + 0.001, largo * 0.6 + 0.001, 0.2 * prende + 0.001);
      for (const b of estela) {                              // la estela cuelga de la llama; si hay suelo, no lo atraviesa
        const talla = b.r * suave((u - 0.05 - 0.12 * b.k) / 0.25), cae = y + PISO - LARGO * 0.72 - 3.6 * b.k;
        b.m.visible = talla > 0.001;
        b.m.position.set(b.x, suelo ? Math.max(cae, PISO + talla * 0.6) : cae, b.z);
        b.m.scale.setScalar(Math.max(0.001, talla));
      }
      const crece = suave(u / 0.42), queda = 1 - suave((u - 0.55) / 0.43);
      for (const b of nube) {                                // la nube del suelo se abre hacia los lados y se deshace al final
        const talla = b.r * crece * queda * suelo;
        b.m.visible = talla > 0.001;
        const d = 0.25 + b.lejos * (crece + 0.25 * suave((u - 0.4) / 0.6));
        b.m.position.set(Math.cos(b.a) * d, PISO + talla * (0.5 + 0.9 * b.alto * (1 - b.lejos / 3.4)), Math.sin(b.a) * d);
        b.m.scale.setScalar(Math.max(0.001, talla));
      }
    }
    vuelo(0, 1, 1);

    return {
      grupo,
      reposo() { vuelo(0, 1, 1); },
      acciones: {
        despegar(u, d) {
          const de = d.de == null ? 0 : d.de, a = d.a == null ? 1 : d.a;
          vuelo(de + (a - de) * u, d.sube == null ? 1 : d.sube, d.suelo == null ? 1 : d.suelo);
        },
      },
    };
  },
};
