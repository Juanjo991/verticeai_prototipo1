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

export type Apertura = {
  estado: 'pendiente' | 'confirmada'
  fecha: string
  bolsillo_clp: number
  ahorro_clp: number
  stock_gramos: number
  stock_costo_clp: number
  faltantes: string[]
  puede_cerrar: boolean
  puede_vender: boolean
  bloqueada: boolean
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
  apertura: Apertura
}

export type MovimientosPagina = {
  items: Movimiento[]
  total: number
  pagina: number
  paginas: number
}

export type Deuda = {
  venta_id: number
  persona_id: number | null
  fecha: string
  alias: string | null
  monto_clp: number
  pagado: number
  saldo: number
}

export type DeudasPagina = {
  items: Deuda[]
  total: number
  pagina: number
  paginas: number
  total_deuda_clp: number
}

export type PagoCreado = {
  ok: boolean
  venta_id: number
  pago_id: number
  saldo: number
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
  stock_despues_gramos: number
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
  stock_despues_gramos: number
  excede_stock: boolean
  hay_costo: boolean
}