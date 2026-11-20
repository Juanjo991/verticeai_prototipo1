"""La sesión de un chat: estado, flujos y navegación. No sabe de Telegram."""
from bot import menu, navegar
from bot.flujos import (ajuste, anular, cobrar, consumo, gasto, pedido, pedidos,
                        personal, stock, venta)

FLUJOS = {
    "venta": venta,
    "pedido": pedido,
    "consumo": consumo,
    "stock": stock,
    "gasto": gasto,
    "ajuste": ajuste,
    "personal": personal,
    "cobrar": cobrar,
    "pedidos": pedidos,
    "anular": anular,
}


class Sesion:
    def __init__(self, nucleo):
        self.n = nucleo
        self.estado = None

    def inicio(self):
        self.estado = None
        return navegar.inicio(self.n)

    def callback(self, cb):
        if cb in ("menu", "cancelar"):
            return self.inicio()

        if cb.startswith("a:"):
            modulo = FLUJOS.get(menu.ACCIONES.get(cb))
            if not modulo:
                return self.inicio()
            r = modulo.iniciar()
            self.estado = r.get("estado")
            return r

        if cb.startswith("ir:"):
            self.estado = None
            return navegar.pantalla(self.n, cb[3:])

        if self.estado and self.estado.get("flujo") in FLUJOS:
            modulo = FLUJOS[self.estado["flujo"]]
            r = modulo.boton(self.n, self.estado, cb)
            self.estado = r.get("estado")
            return r

        r = navegar.callback(self.n, cb)
        self.estado = r.get("estado")
        return r

    def texto(self, entrada):
        if self.estado and self.estado.get("flujo") in FLUJOS:
            modulo = FLUJOS[self.estado["flujo"]]
            r = modulo.texto(self.n, self.estado, entrada)
            self.estado = r.get("estado")
            return r
        return navegar.texto(self.n, entrada)
