"""El menú no tiene botones muertos."""
import unittest

from bot import menu


class Menu(unittest.TestCase):
    def test_cada_boton_tiene_destino(self):
        for nombre, pantalla in menu.PANTALLAS.items():
            for callback, _ in pantalla.botones:
                if callback.startswith("ir:"):
                    self.assertIn(callback.split(":")[1], menu.PANTALLAS)
                elif callback.startswith("a:"):
                    self.assertIn(callback, menu.ACCIONES)
                elif callback.startswith("pend:"):
                    self.assertIn(callback, menu.PENDIENTES)
                elif callback.split(":")[0] in ("negocio", "personal", "pedidos", "cobrar", "anular"):
                    pass
                else:
                    self.assertIn(callback, ("volver", "menu", "cancelar"))

    def test_anotar_vuelve_al_inicio(self):
        self.assertEqual(menu.PANTALLAS["anotar"].anterior, "inicio")


if __name__ == "__main__":
    unittest.main()
