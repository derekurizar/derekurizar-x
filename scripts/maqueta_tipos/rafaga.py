"""Evento «rafaga»: una ráfaga de polvo, humo, chispas o salpicadura sale de un lugar y se apaga (kit «particulas»). Para
los gates (M3D6: que se vea mientras pasa) pasa en su lugar."""


def puntos(e, u, G):
    return [tuple(e["lugar"][:2])]
