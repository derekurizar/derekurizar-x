#!/usr/bin/env python3
"""Pruebas de scripts/comprados.py (videos 3D por encargo, videos-comprados/).

Cubre: el precio por tramo (5 min = Q3,500; 2 min 30 s = Q2,500; 10 min = Q5,500), el minuto adicional, el formato extra, los extras, la
urgencia, el 5 % aparte y el 50/30/20 que cuadra al centavo; los días hábiles; el ciclo completo de un proyecto en una
carpeta temporal (nuevo → cotizar → avanzar → cerrado) con los pasos negados (ronda de más sin --extra-cobrada,
propuesta sin anticipo, storyboard sin el 30 %, entrega sin el 20 %, pausa); el check de tarifas con negativos; el
fixture; y, sin RAPIDO=1, el PDF de la cotización con render_informe.js --check (P1–P5).

Uso: python3 scripts/pruebas/comprados.py [--sin-pdf]   (exit 0 ok · 1 falla)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import comprados as CO  # noqa: E402

FALLAS, N = [], 0


def ok(cond, que):
    global N
    N += 1
    if not cond:
        FALLAS.append(que)
        print("FALLA  " + que)


def correr(base, *args):
    r = subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "comprados.py"), "--dir", base, *args],
                       capture_output=True, text=True, cwd=RAIZ)
    return r.returncode, r.stdout + r.stderr


def main():
    sin_pdf = "--sin-pdf" in sys.argv or os.environ.get("RAPIDO") == "1"
    base_real = os.path.join(RAIZ, "videos-comprados")
    T = CO.cargar_tarifas(base_real)

    # --- precio
    D = CO.precio(T, 300, ["16:9"])
    ok(D["subtotal"] == 3500 and D["impuesto"] == 175 and D["total"] == 3675, "5 min = Q3,500 + Q175 = Q3,675")
    ok([p["monto"] for p in D["pagos"]] == [1750, 1050, 700], "50/30/20 de Q3,500 = 1,750 / 1,050 / 700")
    ok(round(sum(p["con_impuesto"] for p in D["pagos"]), 2) == D["total"], "los pagos con impuesto suman el total")
    ok(CO.precio(T, 60, ["9:16"])["subtotal"] == 1200, "60 s cae en el tramo de 1 min")
    ok(CO.precio(T, 61, ["9:16"])["subtotal"] == 1900, "61 s cae en el tramo de 2 min")
    ok(CO.precio(T, 480, ["16:9"])["subtotal"] == 4800 and CO.precio(T, 600, ["16:9"])["subtotal"] == 5500, "8 min = Q4,800 y 10 min = Q5,500")
    ok(CO.precio(T, 150, ["16:9"])["subtotal"] == 2500, "2 min 30 s = Q2,500")
    ok(CO.precio(T, 390, ["16:9"])["subtotal"] == 4800, "6 min 30 s cae en el tramo de 8 min")
    ok(CO.precio(T, 690, ["16:9"])["subtotal"] == 5500 + 2 * 500, "11 min 30 s = Q5,500 + 2 minutos adicionales")
    ok(CO.precio(T, 300, ["16:9", "9:16", "4:5"])["subtotal"] == 3500 + 600, "dos formatos de más = Q600")
    ok(CO.precio(T, 300, ["16:9"], [("subtitulos_idioma", 2)])["subtotal"] == 4100, "dos idiomas de subtítulos = Q600")
    ok(CO.precio(T, 300, ["16:9"], urgente=True)["subtotal"] == 4550, "urgencia +30 %")
    ok(CO.precio(T, 300, ["16:9"], descuento=500)["subtotal"] == 3000, "descuento")
    D2 = CO.precio(T, 100, ["16:9"], [("ronda_video", 1)], urgente=True)   # 2,300 × 1.3 = 2,990 → pagos con centavos
    ok(round(sum(p["monto"] for p in D2["pagos"]), 2) == D2["subtotal"], "los pagos cuadran al centavo")
    for malo in (("no_existe", 1), ("formato_extra", 1)):
        try:
            CO.precio(T, 300, ["16:9"], [malo])
            ok(False, f"el extra {malo[0]} debió rechazarse")
        except ValueError:
            ok(True, "")
    try:
        CO.precio(T, 60, ["16:9"], descuento=5000)
        ok(False, "un descuento mayor que el precio debió rechazarse")
    except ValueError:
        ok(True, "")

    # --- días hábiles y plazos
    ok(CO.dias_habiles("2026-12-11", "2026-12-14") == 1, "viernes → lunes = 1 día hábil")
    ok(CO.sumar_habiles("2026-12-11", 3) == "2026-12-16", "viernes + 3 hábiles = miércoles")
    ok(CO.plazo_fase(T, "guion", 300) == 3 and CO.plazo_fase(T, "storyboard", 300) == 3
       and CO.plazo_fase(T, "video", 60) == 3 and CO.plazo_fase(T, "video", 690) == 3, "plazos fijos: guion 3, storyboard 3, video 3 (cualquier duración)")
    ok([h[0] for h in CO.cronograma(T, 300)[1]] == [0, 5, 10, 15, 16] and CO.cronograma(T, 600)[2] == 16, "ejemplo con correcciones el mismo día: hitos 0/5/10/15/16 hábiles hasta la entrega")
    ok(not any("locutor" in str(v).lower() or "miniatura" in str(v).lower() for v in (T["extras"], T["incluye"], T["fases"], T["terminos"], T["fuera_alcance"])), "sin locutor ni miniatura")
    ok(CO.plazo_fase(T, "guion", 300, urgente=True) == 2, "urgente: el plazo a la mitad (hacia arriba)")

    # --- tarifas: check con negativos
    ok(CO.revisar_tarifas(T) == [], "tarifas.json pasa su check")
    for mutar, que in ((lambda t: t["pagos"][0].update(porcentaje=60), "pagos ≠ 100 %"),
                       (lambda t: t["tramos"].reverse(), "tramos fuera de orden"),
                       (lambda t: t["extras"].pop("ronda_guion"), "falta ronda_guion"),
                       (lambda t: t["terminos"].append({"titulo": "x", "texto": "{no_existe}"}), "variable inexistente")):
        t2 = json.loads(json.dumps(T))
        mutar(t2)
        ok(CO.revisar_tarifas(t2) != [], f"negativo de tarifas: {que}")

    # --- el fixture
    fx = json.load(open(os.path.join(base_real, "_fixture", "proyecto.json"), encoding="utf-8"))
    ok(CO.revisar_proyecto(T, fx) == [], "el fixture pasa su check")
    malo = json.loads(json.dumps(fx))
    malo["pagos"]["anticipo"] = None
    ok(CO.revisar_proyecto(T, malo) != [], "negativo: guion sin anticipo")

    # --- ciclo completo en una carpeta temporal
    tmp = tempfile.mkdtemp(prefix="comprados-")
    try:
        for x in ("tarifas.json", "emisor.ejemplo.json", "plantillas"):
            src = os.path.join(base_real, x)
            (shutil.copytree if os.path.isdir(src) else shutil.copy)(src, os.path.join(tmp, x))
        rc, out = correr(tmp, "nuevo", "Cliente Prueba", "demo", "--duracion", "300", "--formato", "16:9", "--tema", "Prueba", "--fecha", "2026-12-14")
        ok(rc == 0, "nuevo: " + out)
        rc, _ = correr(tmp, "nuevo", "Cliente Prueba", "Demo Malo", "--duracion", "300", "--formato", "16:9")
        ok(rc != 0, "nuevo niega un slug con mayúsculas o espacios")
        rc, _ = correr(tmp, "nuevo", "Otro", "otro", "--duracion", "300", "--formato", "21:9")
        ok(rc != 0, "nuevo niega un formato inválido")
        args = ["cotizar", "demo", "--fecha", "2026-12-14"] + (["--sin-pdf"] if sin_pdf else [])
        rc, out = correr(tmp, *args)
        ok(rc == 0 and "COT-2026-001" in out and "Q3,500.00" in out, "cotizar: " + out)
        car = os.path.join(tmp, "proyectos", "2026-12-14-cliente-prueba-demo")
        html = open(os.path.join(car, "01-propuesta", "cotizacion-con-empresa-v1.html"), encoding="utf-8").read()
        ok("BORRADOR" in html, "sin emisor.json la cotización sale como BORRADOR")
        ok("https://" not in html and "http://" not in html, "la cotización no pide nada externo")
        ok("Pequeño Contribuyente" in html and "Derek André Menéndez Urizar" in html, "la cotización lleva el 5 % y el nombre del emisor")
        if not sin_pdf:
            ok(os.path.isfile(os.path.join(car, "01-propuesta", "cotizacion-con-empresa-v1.pdf")), "el PDF existe (render_informe.js --check, P1–P5)")
        rc, out = correr(tmp, "general", "--fecha", "2026-12-14", *(["--sin-pdf"] if sin_pdf else []))
        gen = open(os.path.join(tmp, "propuesta-de-servicios", "propuesta-de-servicios.html"), encoding="utf-8").read()
        ok(rc == 0 and "Q5,500.00" in gen and "Compromisos con el cliente" in gen and "Diagrama de Gantt" in gen and "Por qué importa" in gen and "Próximos pasos" in gen and "Formatos de entrega" in gen and "Preguntas frecuentes" in gen
       and "Aprobación sin respuesta" in gen and "Versión con marca de agua" in gen and "locutor" not in gen.lower(), "la propuesta de servicios: " + out)
        ok("Cliente Prueba" not in gen and "Subtotal" not in gen, "la propuesta de servicios no va dirigida a nadie")
        ok("después de que usted lo haya publicado" in gen and "el video no se muestra en el portafolio" in gen,
           "portafolio: solo después de publicado, y nunca si el cliente lo pide")
        ok("BORRADOR" in gen, "sin emisor.json la propuesta de servicios también sale como BORRADOR")
        rc, out = correr(tmp, "nuevo", "Cliente Dos", "segundo", "--duracion", "60", "--formato", "9:16", "--fecha", "2026-12-14")
        rc, out = correr(tmp, "cotizar", "segundo", "--sin-pdf", "--fecha", "2026-12-14")
        ok("COT-2026-002" in out, "la numeración sigue: COT-2026-002")
        rc, out = correr(tmp, "cotizar", "demo", "--sin-pdf", "--fecha", "2026-12-15")
        ok(rc == 0 and "COT-2026-001 v2" in out, "recotizar conserva el número y sube la versión")

        def av(*a):
            return correr(tmp, "avanzar", "demo", "--fecha", "2026-12-16", *a)[0]
        ok(av("--aprobar") == 1, "niega aceptar la propuesta sin anticipo")
        ok(av("--pago", "anticipo") == 0 and av("--aprobar") == 0, "anticipo y aceptación")
        ok(av("--pago", "anticipo") == 1, "niega anotar dos veces el mismo pago")
        ok(av("--ronda") == 1, "niega rondas en insumos")
        ok(av("--aprobar") == 0, "insumos completos")
        P = json.load(open(os.path.join(car, "proyecto.json"), encoding="utf-8"))
        ok(P["insumos_completos"] == "2026-12-16" and P["fase"] == "guion", "el reloj arranca con los insumos completos")
        ok(av("--ronda") == 0 and av("--ronda") == 0 and av("--ronda") == 0, "tres rondas de guion incluidas")
        ok(av("--ronda") == 1, "niega la cuarta ronda de guion")
        ok(av("--ronda", "--extra-cobrada") == 0, "la cuarta, cobrada")
        ok(av("--pausa") == 0 and av("--aprobar") == 1 and av("--reanudar") == 0, "en pausa no se aprueba")
        ok(av("--aprobar") == 0, "guion aprobado")
        ok(av("--aprobar") == 1, "niega aprobar el storyboard sin el 30 %")
        ok(av("--pago", "storyboard") == 0 and av("--aprobar") == 0, "storyboard aprobado con su pago")
        ok(av("--aprobar") == 1, "niega la entrega final sin el 20 %")
        ok(av("--pago", "final") == 0 and av("--aprobar") == 0 and av("--aprobar") == 0 and av("--aprobar") == 0, "entrega, garantía y cierre")
        ok(av("--ronda") == 1, "un proyecto cerrado no acepta rondas")
        rc, out = correr(tmp, "check")
        ok(rc == 0, "check del ciclo completo: " + out)
        P = json.load(open(os.path.join(car, "proyecto.json"), encoding="utf-8"))
        ok(P["fase"] == "cerrado" and P["fases"]["guion"]["rondas_extra"] == 1, "el registro guarda la ronda extra")
        rc, out = correr(tmp, "estado")
        ok(rc == 0 and "cerrado" in out and "segundo" in out, "estado muestra el tablero")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    if FALLAS:
        print(f"{len(FALLAS)} de {N} pruebas fallaron")
        return 1
    print(f"OK comprados: {N} pruebas" + (" (sin PDF)" if sin_pdf else " (con PDF)"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
