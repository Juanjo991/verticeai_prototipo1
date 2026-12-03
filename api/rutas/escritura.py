"""Rutas de escritura de la API v1. Toda escritura exige Idempotency-Key."""
from __future__ import annotations

import os
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

from api.auth import verificar_clave
from api.deps import get_nucleo, require_sesion
from api.idempotencia import ejecutar
from nucleo import Nucleo

router = APIRouter(dependencies=[Depends(require_sesion)])

# Topes de cordura. El signo y las reglas del negocio los valida el núcleo.
Monto = Annotated[int, Field(le=1_000_000_000)]
Gramos = Annotated[int, Field(le=10_000_000)]


class VentaIn(BaseModel):
    gramos: Gramos
    monto_clp: Monto | None = None
    persona_id: int | None = None
    forma_pago: str = "efectivo"
    fecha: str | None = None


class PedidoIn(BaseModel):
    persona_id: int
    gramos: Gramos
    monto_clp: Monto | None = None
    fecha_entrega: str | None = None
    fecha: str | None = None


class EditarPedidoIn(BaseModel):
    gramos: Gramos | None = None
    monto_clp: Monto | None = None
    persona_id: int | None = None
    fecha_entrega: str | None = None
    fecha: str | None = None
    sin_fecha: bool = False


class PagoIn(BaseModel):
    monto_clp: Monto
    fecha: str | None = None
    medio: str | None = None


class ConfirmarIn(BaseModel):
    forma_pago: str = "efectivo"
    fecha: str | None = None


class CompraIn(BaseModel):
    gramos: Gramos
    monto_clp: Monto
    fecha: str | None = None
    proveedor: str | None = None
    nota: str | None = None


class GastoIn(BaseModel):
    categoria: str
    categoria_detalle: str | None = None
    monto_clp: Monto
    fecha: str | None = None
    nota: str | None = None


class AjusteIn(BaseModel):
    tipo: str
    gramos: Gramos
    motivo: str | None = None
    fecha: str | None = None


class ConfigIn(BaseModel):
    precio_referencia_gramo: int | None = Field(
        None, ge=1, le=10_000_000)
    nombre_negocio: str | None = Field(None, max_length=40)
    stock_minimo_g: int | None = Field(None, ge=0, le=1_000_000)


class CategoriaIn(BaseModel):
    ambito: str
    nombre: str
    icono: str


class IngresoIn(BaseModel):
    tipo: str
    categoria_detalle: str | None = None
    monto_clp: Monto
    fecha: str | None = None
    nota: str | None = None


class GastoPersonalIn(BaseModel):
    categoria: str
    categoria_detalle: str | None = None
    monto_clp: Monto
    fecha: str | None = None
    nota: str | None = None


class TransferenciaIn(BaseModel):
    desde: str
    hacia: str
    motivo: str
    monto_clp: Monto
    fecha: str | None = None
    nota: str | None = None


class AnularIn(BaseModel):
    motivo: str = Field(min_length=1)


class AperturaIn(BaseModel):
    bolsillo_clp: Monto | None = None
    ahorro_clp: Monto | None = None
    stock_gramos: Gramos | None = None
    stock_costo_clp: Monto | None = None
    cerrar: bool = False


class ReabrirAperturaIn(BaseModel):
    frase: str
    clave: str


class PersonaIn(BaseModel):
    alias: str
    origen: str | None = None
    contacto: str | None = None


class PersonaPatch(BaseModel):
    origen: str | None = None
    contacto: str | None = None
    notas: str | None = None


@router.post("/ventas/calcular")
def calcular_venta(datos: VentaIn, n: Nucleo = Depends(get_nucleo)):
    r = n.calcular_venta(datos.gramos, datos.monto_clp)
    if not r["ok"]:
        raise HTTPException(
            status_code=422,
            detail={"codigo": r.get("codigo", "validacion"),
                    "mensaje": r["error"]})
    return r


@router.post("/ventas", status_code=201)
def crear_venta(datos: VentaIn,
                clave: str | None = Header(None, alias="Idempotency-Key"),
                n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /ventas", payload,
                    lambda: n.registrar_venta(
                        persona_id=datos.persona_id, gramos=datos.gramos,
                        monto=datos.monto_clp, fecha=datos.fecha,
                        forma_pago=datos.forma_pago), 201)


@router.post("/pedidos", status_code=201)
def crear_pedido(datos: PedidoIn,
                 clave: str | None = Header(None, alias="Idempotency-Key"),
                 n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /pedidos", payload,
                    lambda: n.crear_pedido(
                        persona_id=datos.persona_id, gramos=datos.gramos,
                        monto=datos.monto_clp,
                        fecha_entrega=datos.fecha_entrega,
                        fecha=datos.fecha), 201)


@router.patch("/pedidos/{pedido_id}")
def editar_pedido(pedido_id: int, datos: EditarPedidoIn,
                  clave: str | None = Header(None, alias="Idempotency-Key"),
                  n: Nucleo = Depends(get_nucleo)):
    payload = {"pedido_id": pedido_id, **datos.model_dump(exclude_unset=True)}
    return ejecutar(n, clave, f"PATCH /pedidos/{pedido_id}", payload,
                    lambda: n.editar_pedido(
                        pedido_id, gramos=datos.gramos,
                        monto=datos.monto_clp, persona_id=datos.persona_id,
                        fecha_entrega=datos.fecha_entrega,
                        fecha=datos.fecha, sin_fecha=datos.sin_fecha))


@router.post("/pedidos/{pedido_id}/confirmar")
def confirmar_pedido(pedido_id: int, datos: ConfirmarIn,
                     clave: str | None = Header(None, alias="Idempotency-Key"),
                     n: Nucleo = Depends(get_nucleo)):
    payload = {"pedido_id": pedido_id, **datos.model_dump()}
    return ejecutar(n, clave, f"POST /pedidos/{pedido_id}/confirmar", payload,
                    lambda: n.confirmar_pedido(
                        pedido_id, forma_pago=datos.forma_pago,
                        fecha_venta=datos.fecha))


@router.post("/ventas/{venta_id}/pagos", status_code=201)
def registrar_pago(venta_id: int, datos: PagoIn,
                   clave: str | None = Header(None, alias="Idempotency-Key"),
                   n: Nucleo = Depends(get_nucleo)):
    payload = {"venta_id": venta_id, **datos.model_dump()}
    return ejecutar(n, clave, f"POST /ventas/{venta_id}/pagos", payload,
                    lambda: n.registrar_pago(
                        venta_id, datos.monto_clp, fecha=datos.fecha,
                        medio=datos.medio), 201)


@router.post("/compras", status_code=201)
def crear_compra(datos: CompraIn,
                 clave: str | None = Header(None, alias="Idempotency-Key"),
                 n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /compras", payload,
                    lambda: n.registrar_compra(
                        datos.gramos, datos.monto_clp, fecha=datos.fecha,
                        proveedor=datos.proveedor, nota=datos.nota), 201)


@router.post("/gastos", status_code=201)
def crear_gasto(datos: GastoIn,
                clave: str | None = Header(None, alias="Idempotency-Key"),
                n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /gastos", payload,
                    lambda: n.registrar_gasto(
                        datos.categoria, datos.monto_clp, fecha=datos.fecha,
                        nota=datos.nota,
                        categoria_detalle=datos.categoria_detalle), 201)


@router.post("/ajustes", status_code=201)
def crear_ajuste(datos: AjusteIn,
                 clave: str | None = Header(None, alias="Idempotency-Key"),
                 n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /ajustes", payload,
                    lambda: n.registrar_ajuste(
                        datos.tipo, datos.gramos, motivo=datos.motivo,
                        fecha=datos.fecha), 201)


@router.post("/personal/ingresos", status_code=201)
def crear_ingreso(datos: IngresoIn,
                  clave: str | None = Header(None, alias="Idempotency-Key"),
                  n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /personal/ingresos", payload,
                    lambda: n.registrar_ingreso(
                        datos.tipo, datos.monto_clp, fecha=datos.fecha,
                        nota=datos.nota,
                        categoria_detalle=datos.categoria_detalle), 201)


@router.post("/personal/gastos", status_code=201)
def crear_gasto_personal(datos: GastoPersonalIn,
                         clave: str | None = Header(None,
                                                    alias="Idempotency-Key"),
                         n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /personal/gastos", payload,
                    lambda: n.registrar_gasto_personal(
                        datos.categoria, datos.monto_clp, fecha=datos.fecha,
                        nota=datos.nota,
                        categoria_detalle=datos.categoria_detalle), 201)


@router.post("/transferencias", status_code=201)
def crear_transferencia(datos: TransferenciaIn,
                        clave: str | None = Header(None,
                                                   alias="Idempotency-Key"),
                        n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /transferencias", payload,
                    lambda: n.transferir(
                        datos.desde, datos.hacia, datos.motivo,
                        datos.monto_clp, fecha=datos.fecha,
                        nota=datos.nota), 201)


@router.post("/categorias", status_code=201)
def crear_categoria(datos: CategoriaIn,
                    clave: str | None = Header(None, alias="Idempotency-Key"),
                    n: Nucleo = Depends(get_nucleo)):
    return ejecutar(n, clave, "POST /categorias", datos.model_dump(),
                    lambda: n.crear_categoria(
                        datos.ambito, datos.nombre, datos.icono), 201)


@router.post("/categorias/{categoria_id}/archivar")
def archivar_categoria(categoria_id: int,
                       clave: str | None = Header(None,
                                                  alias="Idempotency-Key"),
                       n: Nucleo = Depends(get_nucleo)):
    return ejecutar(n, clave, f"POST /categorias/{categoria_id}/archivar",
                    {"id": categoria_id},
                    lambda: n.archivar_categoria(categoria_id))


@router.post("/clientes", status_code=201)
def crear_cliente(datos: PersonaIn,
                  clave: str | None = Header(None, alias="Idempotency-Key"),
                  n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(n, clave, "POST /clientes", payload,
                    lambda: n.crear_persona(
                        datos.alias, datos.origen, datos.contacto), 201)


@router.patch("/clientes/{persona_id}")
def editar_cliente(persona_id: int, datos: PersonaPatch,
                   clave: str | None = Header(None, alias="Idempotency-Key"),
                   n: Nucleo = Depends(get_nucleo)):
    payload = {"persona_id": persona_id, **datos.model_dump(exclude_unset=True)}
    return ejecutar(n, clave, f"PATCH /clientes/{persona_id}", payload,
                    lambda: n.actualizar_persona(
                        persona_id, origen=datos.origen,
                        contacto=datos.contacto, notas=datos.notas))


@router.post("/apertura")
def guardar_apertura(
        datos: AperturaIn,
        clave_idempotencia: str | None = Header(None,
                                                alias="Idempotency-Key"),
        n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump()
    return ejecutar(
        n, clave_idempotencia, "POST /apertura", payload,
        lambda: n.guardar_apertura(
            bolsillo_clp=datos.bolsillo_clp,
            ahorro_clp=datos.ahorro_clp,
            stock_gramos=datos.stock_gramos,
            stock_costo_clp=datos.stock_costo_clp,
            cerrar=datos.cerrar))


@router.post("/apertura/reabrir")
def reabrir_apertura(
        datos: ReabrirAperturaIn,
        clave_idempotencia: str | None = Header(None,
                                                alias="Idempotency-Key"),
        n: Nucleo = Depends(get_nucleo)):
    if datos.frase.strip() != "REABRIR CONTABILIDAD":
        raise HTTPException(
            status_code=422,
            detail={"codigo": "validacion",
                    "mensaje": "La frase de confirmación no coincide"})

    guardado = os.environ.get("VERTICE_CLAVE_HASH", "").strip()
    if not guardado:
        raise HTTPException(
            status_code=503,
            detail={"codigo": "base", "mensaje": "Servicio no disponible"})
    if not verificar_clave(datos.clave, guardado):
        raise HTTPException(
            status_code=401,
            detail={"codigo": "credenciales", "mensaje": "Clave incorrecta"})

    # La clave de acceso no entra en la huella de idempotencia.
    payload = {"frase": datos.frase}
    return ejecutar(
        n, clave_idempotencia, "POST /apertura/reabrir", payload,
        lambda: n.reabrir_apertura())


_ANULAR = {
    "venta": "anular_venta",
    "compra": "anular_compra",
    "gasto": "anular_gasto",
    "gasto_personal": "anular_gasto_personal",
    "ingreso": "anular_ingreso",
    "ajuste": "anular_ajuste",
    "transferencia": "anular_transferencia",
    "pago": "anular_pago",
}


@router.post("/movimientos/{tipo}/{registro_id}/anular")
def anular_movimiento(tipo: str, registro_id: int, datos: AnularIn,
                      clave: str | None = Header(None,
                                                 alias="Idempotency-Key"),
                      n: Nucleo = Depends(get_nucleo)):
    funcion = _ANULAR.get(tipo)
    if not funcion:
        raise HTTPException(
            status_code=404,
            detail={"codigo": "no_encontrado", "mensaje": "Tipo no anulable"})
    payload = {"tipo": tipo, "id": registro_id, "motivo": datos.motivo}
    return ejecutar(n, clave, f"POST /movimientos/{tipo}/{registro_id}/anular",
                    payload, lambda: getattr(n, funcion)(
                        registro_id, datos.motivo))


@router.patch("/config")
def actualizar_config(datos: ConfigIn,
                      clave: str | None = Header(None,
                                                 alias="Idempotency-Key"),
                      n: Nucleo = Depends(get_nucleo)):
    payload = datos.model_dump(exclude_none=True)
    if not payload:
        raise HTTPException(
            status_code=422,
            detail={"codigo": "validacion",
                    "mensaje": "No hay cambios para guardar"})
    return ejecutar(n, clave, "PATCH /config", payload,
                    lambda: n.actualizar_config(payload))