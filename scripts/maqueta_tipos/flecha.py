"""Anotación «flecha»: una flecha curva entre dos anclas que se dibuja mientras la voz dice de dónde a dónde; puede
llevar un rótulo corto a media flecha."""


def anclas(a):
    return [a["de"], a["a"]]


def textos(a, escala=None):
    return [a["texto"]] if a.get("texto") else []
