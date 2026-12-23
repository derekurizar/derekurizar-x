"""Documentos de Office y PDF mínimos para las pruebas de /videos-comprados (comprados.py, encargo.py): sin dependencias."""
import zipfile


def office(ruta, partes):
    with zipfile.ZipFile(ruta, "w") as z:
        for n, t in partes.items():
            z.writestr(n, t)


def docx(ruta, parrafos):
    office(ruta, {"word/document.xml": '<w:document xmlns:w="urn:w"><w:body>' + "".join(f"<w:p><w:r><w:t>{p}</w:t></w:r></w:p>" for p in parrafos) + "</w:body></w:document>"})


def pptx(ruta, laminas):
    office(ruta, {f"ppt/slides/slide{i}.xml": f'<p:sld xmlns:p="urn:p" xmlns:a="urn:a"><a:p><a:r><a:t>{t}</a:t></a:r></a:p></p:sld>' for i, t in enumerate(laminas, 1)})


def xlsx(ruta, hoja, filas):
    cel = lambda c, v: f'<c r="{c}" t="inlineStr"><is><t>{v}</t></is></c>' if isinstance(v, str) else f'<c r="{c}"><v>{v}</v></c>'  # noqa: E731
    office(ruta, {"xl/workbook.xml": f'<workbook xmlns:r="urn:r"><sheets><sheet name="{hoja}" r:id="r1"/></sheets></workbook>',
                  "xl/_rels/workbook.xml.rels": '<Relationships><Relationship Id="r1" Target="worksheets/sheet1.xml"/></Relationships>',
                  "xl/worksheets/sheet1.xml": "<worksheet><sheetData>" + "".join("<row>" + "".join(cel("ABCDEF"[k] + str(i), v) for k, v in enumerate(f)) + "</row>" for i, f in enumerate(filas, 1)) + "</sheetData></worksheet>"})


def pdf(ruta, texto):
    """Un PDF mínimo de una página con una línea de texto."""
    flujo = f"BT /F1 14 Tf 60 700 Td ({texto}) Tj ET"
    objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            f"<< /Length {len(flujo)} >>\nstream\n{flujo}\nendstream", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    out, pos = "%PDF-1.4\n", []
    for k, o in enumerate(objs, 1):
        pos.append(len(out))
        out += f"{k} 0 obj\n{o}\nendobj\n"
    x = len(out)
    out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n" + "".join(f"{p:010d} 00000 n \n" for p in pos) + f"trailer << /Size {len(objs) + 1} /Root 1 0 R >>\nstartxref\n{x}\n%%EOF"
    open(ruta, "w", encoding="latin-1").write(out)
