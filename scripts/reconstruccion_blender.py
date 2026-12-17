#!/usr/bin/env python3
"""Motor Blender de /reconstruccion: la PLACA (el suceso sin texto) de un tomas.json.

Corre DENTRO de Blender sin ventana; lo lanza `python3 scripts/reconstruccion.py render TRABAJO`. A mano:

  Blender -b --factory-startup --python scripts/reconstruccion_blender.py -- \\
      --tomas TRABAJO/tomas.json --salida DIR [--prueba] [--solo t1,t3] [--escala 50] [--blend escena.blend]

Sale DIR/f_NNNN.png (todos los cuadros, desde 1) o, con --prueba, DIR/p_<toma>.png (un cuadro por toma, a 2/3 de ella).

Qué hace: arma cada set del guion en su origen (100 m entre sets: scripts/reconstruccion_motor/sets.py), crea el elenco
una vez (MakeHuman con MPFB, elenco.py) y, por toma, pone a cada actor a hacer su acción del maniquí UAL entre `de` y
`a` y la pasa a su esqueleto (retarget.py); la cámara de cada toma sale de reconstruccion.encuadre (la misma cuenta
que revisa el gate) y un marcador la activa en su primer cuadro: corte seco. EEVEE, AgX, desenfoque de movimiento y
profundidad de campo. Salida: 0 ok · 1 fallo · 2 uso incorrecto.
"""
import argparse, os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)


def leer_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser(prog="reconstruccion_blender.py", description="Placa de /reconstruccion en Blender.",
                                 epilog="Lo normal: python3 scripts/reconstruccion.py render TRABAJO [--prueba]")
    ap.add_argument("--tomas", required=True)
    ap.add_argument("--salida", required=True)
    ap.add_argument("--prueba", action="store_true", help="un cuadro por toma")
    ap.add_argument("--solo", help="ids de toma (con --prueba)")
    ap.add_argument("--escala", type=int, default=100)
    ap.add_argument("--blend", help="guarda la escena")
    return ap.parse_args(argv)


def main():
    a = leer_args()
    import bpy, addon_utils
    import reconstruccion as R
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable("bl_ext.user_default.mpfb", default_set=True, persistent=True)
    from reconstruccion_motor import escenario as E, elenco as H, retarget as RT, sets as ST, vehiculos as V

    T = R.leer(a.tomas)
    S = R.fichas()
    fps = T.get("fps", R.FPS)
    tramos = R.cuadros(T)
    total = tramos[-1][2]
    E.render(fps=fps, escala=a.escala)
    esc = E.esc()
    esc.frame_start, esc.frame_end = 1, total
    E.cielo()

    # los sets, a 100 m uno del otro
    orig, mundo = {}, {}
    for k, (sid, s) in enumerate(T["sets"].items()):
        orig[sid] = k * 100.0
        mundo[sid] = ST.SETS[s["tipo"]](orig[sid], s.get("params") or {}, S[s["tipo"]])

    # el elenco: solo quien actúa
    usados = []
    for t in T["tomas"]:
        for ac in t.get("actores") or []:
            if ac["quien"] not in usados:
                usados.append(ac["quien"])
        for v in t.get("vehiculos") or []:
            for q in (v.get("ocupantes") or {}).values():
                if q not in usados:
                    usados.append(q)
    # los vehículos: uno por id, hechos en el motor
    carros, vis_v = {}, {}
    for t in T["tomas"]:
        for v in t.get("vehiculos") or []:
            q = v["quien"]
            if q not in carros:
                ve = T["vehiculos"][q]
                carros[q] = V.crear(q, ve.get("tipo", "camioneta"), tuple(ve.get("color") or (0.8, 0.8, 0.78)),
                                    luces=ve.get("luces", True))
                vis_v[q] = []
    gente = {}
    for q in usados:
        e = T["elenco"][q]
        cols = {k: tuple(v) for k, v in (e.get("colores") or {}).items()}
        gente[q] = H.crear(e["tipo"], genero=e.get("genero", 1.0), piel=e.get("piel", "young_caucasian_male"),
                           colores=cols, pelo=e.get("pelo"))
        if e.get("rotulo"):
            H.rotulo(gente[q][0], e["rotulo"])

    vis = {q: [] for q in gente}
    for t, (tid, f0, f1) in zip(T["tomas"], tramos):
        s = T["sets"][t["set"]]
        ficha, ox = S[s["tipo"]], orig[t["set"]]
        for ac in t.get("actores") or []:
            p0, p1, _ = R.recorrido(ficha, ac)
            ini = f0 + int(round(float(ac.get("desde", 0)) * fps))
            mira = R.punto(ficha, ac["mira"]) if ac.get("mira") is not None else None
            fuente = E.fuente(R.ACCIONES[ac["accion"]], ini, f1, (ox + p0[0], p0[1], 0), (ox + p1[0], p1[1], 0),
                              velocidad=ac.get("velocidad", 1.0), mira=(ox + mira[0], mira[1]) if mira else None)
            RT.hornear(fuente, gente[ac["quien"]][0], ini, f1)
            vis[ac["quien"]].append((ini, f1))
        for v in t.get("vehiculos") or []:
            car = carros[v["quien"]]
            p0, p1, _ = R.recorrido(ficha, v)
            ini = f0 + int(round(float(v.get("desde", 0)) * fps))
            fin = min(f1, f0 + int(round(float(v.get("hasta", (f1 - f0 + 1) / fps)) * fps)))
            # quieto en p0 desde el corte hasta que arranca, y en p1 desde que llega hasta el corte
            mira_v = R.punto(ficha, v["mira"]) if v.get("mira") is not None else p1
            if ini > f0:
                V.mover(car, f0, ini, (ox + p0[0], p0[1]), (ox + p0[0], p0[1]), mira=(ox + mira_v[0], mira_v[1]))
            V.mover(car, ini, fin, (ox + p0[0], p0[1]), (ox + p1[0], p1[1]), v.get("perfil", "constante"),
                    mira=(ox + mira_v[0], mira_v[1]))
            vis_v[v["quien"]].append((f0, f1))
            for asiento, q in (v.get("ocupantes") or {}).items():
                ax, ay, az = car["asientos"][asiento]
                accion = R.ACCIONES["manejar"] if asiento == "conductor" else R.ACCIONES["sentado"]
                fu = E.fuente(accion, f0, f1, (ax, ay, az - V.CADERA), (ax, ay, az - V.CADERA), mira=(ax, ay + 1))
                fu.parent = car["raiz"]
                RT.hornear(fu, gente[q][0], f0, f1)
                vis[q].append((f0, f1))
            imp = v.get("impactos")
            if imp:
                V.impactos(car, f0 + int(round(float(imp.get("en", 0)) * fps)), imp.get("lado", "izq"))
        m = mundo[t["set"]]
        for ev in t.get("eventos") or []:
            fn = m["eventos"].get(ev["prop"])
            if fn:
                fn(f0, f1, fps, ev)
        if m.get("hora") and (t.get("hora") or (s.get("params") or {}).get("hora")):
            m["hora"](f0, f1, fps, t.get("hora") or s["params"]["hora"])
        cam = t.get("camara") or {}
        suj = cam.get("sujeto")
        real = m["props"].get(suj) if suj and suj not in carros else None
        prop_pos = (real.x - ox, real.y, real.z) if real is not None else None
        c = R.encuadre(t, ficha, prop_pos=prop_pos)
        mueve = lambda v: (v[0] + ox, v[1], v[2])  # noqa: E731
        E.camara("cam_" + tid, f0, f1, mueve(c["de"]), mueve(c["a"]), mueve(c["mira_de"]), mueve(c["mira_a"]),
                 lente=c["lente"], apertura=c["f"])
    for q, car in carros.items():   # cada vehículo, solo en sus tomas (con sus faros y sus marcas)
        for o in car["raiz"].children_recursive:
            if o.type in ("MESH", "LIGHT", "FONT") and not o.get("marca") and not o.name.startswith("veh_%s_corte" % q):
                E.solo_en(o, vis_v[q])   # las marcas de impacto ya traen su visibilidad (desde su cuadro)
    for q, (rig, cuerpo, objs) in gente.items():
        for o in objs:
            E.solo_en(o, vis[q])
        for o in bpy.data.objects:
            if o.type == "FONT" and o.parent is rig:
                E.solo_en(o, vis[q])

    os.makedirs(a.salida, exist_ok=True)
    if a.prueba:
        solo = set(a.solo.split(",")) if a.solo else None
        for tid, f0, f1 in tramos:
            if solo and tid not in solo:
                continue
            esc.frame_set(f0 + int((f1 - f0) * 2 / 3))
            esc.camera = bpy.data.objects["cam_" + tid]
            esc.render.filepath = os.path.join(a.salida, "p_%s.png" % tid)
            bpy.ops.render.render(write_still=True)
    else:
        esc.camera = bpy.data.objects["cam_" + tramos[0][0]]
        esc.render.filepath = os.path.join(a.salida, "f_")
        bpy.ops.render.render(animation=True)
    if a.blend:
        bpy.ops.wm.save_as_mainfile(filepath=a.blend)
    print("LISTO", a.salida)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except SystemExit:
        raise
    except Exception:
        import traceback
        traceback.print_exc()
        sys.exit(1)
