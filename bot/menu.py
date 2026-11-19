"""El árbol de pantallas, en un solo lugar.

Si un botón existe, tiene destino. La prueba de menú lo verifica.
"""
from dataclasses import dataclass, field


@dataclass(frozen=True)
class Pantalla:
    texto: str
    botones: list[tuple[str, str]] = field(default_factory=list)
    anterior: str | None = None


PANTALLAS = {
    "inicio": Pantalla(
        texto="¿Qué te gustaría hacer?",
        botones=[
            ("ir:anotar", "🧾 Anotar"),
            ("pend:pedidos", "📦 Pedidos"),
            ("pend:negocio", "📊 El negocio"),
            ("pend:cobrar", "💰 Cobrar"),
            ("pend:personal", "👤 Personal"),
        ],
    ),
    "anotar": Pantalla(
        texto="¿Qué quieres anotar?",
        botones=[
            ("a:venta", "💵 Venta"),
            ("a:pedido", "📦 Pedido"),
            ("a:consumo", "🚬 Consumo"),
            ("a:stock", "📥 Comprar stock"),
            ("pend:gasto", "💸 Gasto"),
            ("pend:ajuste", "⚖️ Ajuste"),
            ("volver", "↩️ Volver"),
        ],
        anterior="inicio",
    ),
}

ACCIONES = {
    "a:venta": "venta",
    "a:pedido": "pedido",
    "a:consumo": "consumo",
    "a:stock": "stock",
}

PENDIENTES = {
    "pend:pedidos": "Pedidos",
    "pend:negocio": "El negocio",
    "pend:cobrar": "Cobrar",
    "pend:personal": "Personal",
    "pend:gasto": "Gasto",
    "pend:ajuste": "Ajuste",
}


def botones_de(pantalla):
    return list(PANTALLAS[pantalla].botones) if pantalla in PANTALLAS else []
