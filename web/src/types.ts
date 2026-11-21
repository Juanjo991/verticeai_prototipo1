export type Saldos = {
  empresa: number
  bolsillo: number
  ahorro: number
}

export type Cuenta = {
  codigo: keyof Saldos
  nombre: string
  saldo_clp: number
}

export type Movimiento = {
  tipo: string
  id: number
  fecha: string
  creado: string
  monto_clp: number | null
  gramos: number | null
  anulado: number
  detalle: string
}

export type Cliente = {
  persona_id: number
  alias: string
  origen: string | null
  contacto: string | null
  compras: number
  total_clp: number
  deuda_clp: number
  dias_sin_comprar: number | null
  ticket_promedio: number
}

export type Persona = {
  id: number
  alias: string
  origen: string | null
  contacto: string | null
}

export type Stock = {
  gramos: number
  costo_gramo_clp: number
  capital_clp: number
}

export type Panel = {
  duenio_nombre: string
  hoy: string
  ventas_hoy: { ventas: number; gramos: number; monto: number }
  pagos_hoy: { pagos: number; monto: number }
  pedidos_hoy: number
  pedidos_pendientes: number
  stock: Stock
  deuda_total_clp: number
  saldos: Saldos
  plata: {
    empresa: number
    bolsillo: number
    ahorro: number
    stock_historico: number
    stock_promedio: number
    por_cobrar: number
    total: number
  }
  cuadre: {
    empresa: number
    stock: number
    por_cobrar: number
    activos: number
    capital: number
    utilidad: number
    diferencia: number
  }
  capital_neto_clp: number
}

export type MovimientosPagina = {
  items: Movimiento[]
  total: number
  pagina: number
  paginas: number
}

export type ClientesPagina = {
  items: Cliente[]
  total: number
  pagina: number
  paginas: number
}

export type CalculoVenta = {
  ok: boolean
  gramos: number
  monto_clp: number
  precio_referencia_gramo: number
  costo_gramo_clp: number
  costo_total_clp: number
  margen_clp: number
  stock_gramos: number
  excede_stock: boolean
  hay_costo: boolean
}

export type VentaCreada = {
  ok: boolean
  venta_id: number
  numero_mes: number
  gramos: number
  monto_clp: number
  costo_total_clp: number
  margen_clp: number
  stock_gramos: number
  excede_stock: boolean
}