"""El árbol de pantallas estáticas. Las listas dinámicas viven en navegar.py."""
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
            ("ir:pedidos", "📦 Pedidos"),
            ("ir:negocio", "📊 El negocio"),
            ("ir:cobrar", "💰 Cobrar"),
            ("ir:personal", "👤 Personal"),
        ],
    ),
    "anotar": Pantalla(
        texto="¿Qué quieres anotar?",
        botones=[
            ("a:venta", "💵 Venta"),
            ("a:pedido", "📦 Pedido"),
            ("a:consumo", "🚬 Consumo"),
            ("a:stock", "📥 Comprar stock"),
            ("a:gasto", "💸 Gasto"),
            ("a:ajuste", "⚖️ Ajuste"),
            ("volver", "↩️ Volver"),
        ],
        anterior="inicio",
    ),
    "pedidos": Pantalla(
        texto="Pedidos",
        botones=[("volver", "↩️ Volver")],
        anterior="inicio",
    ),
    "negocio": Pantalla(
        texto="¿Qué quieres ver?",
        botones=[
            ("negocio:hoy", "📅 Hoy"),
            ("negocio:mes", "🗓️ Mes"),
            ("negocio:stock", "📦 Stock"),
            ("negocio:plata", "💰 Dónde está la plata"),
            ("negocio:clientes:1", "👥 Clientes"),
            ("negocio:movimientos", "📒 Movimientos"),
            ("volver", "↩️ Volver"),
        ],
        anterior="inicio",
    ),
    "cobrar": Pantalla(
        texto="Cobrar",
        botones=[("volver", "↩️ Volver")],
        anterior="inicio",
    ),
    "personal": Pantalla(
        texto="Plata personal",
        botones=[
            ("personal:gasto", "💳 Gasto personal"),
            ("personal:ingreso", "💼 Ingreso extra"),
            ("personal:retiro", "🏧 Retiro"),
            ("personal:ahorro", "🏦 Ahorro"),
            ("personal:resumen", "📄 Resumen"),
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
    "a:gasto": "gasto",
    "a:ajuste": "ajuste",
}

PENDIENTES = {}


def botones_de(pantalla):
    return list(PANTALLAS[pantalla].botones) if pantalla in PANTALLAS else []
