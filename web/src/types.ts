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
  cuenta?: string
}

export type Cliente = {
  persona_id: number
  alias: string
  origen: string | null
  contacto: string | null
  compras: number
  total_clp: number
  total_cobrado_clp: number
  deuda_clp: number
  primera_compra: string | null
  ultima_compra: string | null
  dias_sin_comprar: number | null
  ticket_promedio: number
}

export type HistorialCliente = {
  id: number
  fecha: string
  fecha_entrega: string | null
  gramos: number
  monto_clp: number
  estado: 'borrador' | 'confirmada'
  forma_pago: string | null
  pagado: number
  saldo: number
}

export type ClienteDetalle = {
  persona: Persona
  resumen: Cliente | null
  historial: HistorialCliente[]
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

export type StockRespuesta = {
  stock: Stock
  alerta: { bajo: boolean; gramos: number; minimo: number } | null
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
  nombre_negocio: string
  hoy: string
  ventas_hoy: { ventas: number; gramos: number; monto: number }
  pagos_hoy: { pagos: number; monto: number }
  pedidos_hoy: number
  pedidos_pendientes: number
  pedidos_pendientes_clp: number
  por_cobrar_pedidos_clp: number
  clientes_con_deuda: number
  deudores: {
    persona_id: number
    alias: string
    deuda_clp: number
    ventas: number
    desde: string
  }[]
  stock: Stock
  stock_venta_clp: number
  deuda_total_clp: number
  saldos: Saldos
  flujo_mes: Record<string, number>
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
  precio_referencia_gramo: number
  stock_minimo_g: number
  alerta_stock: { bajo: boolean; gramos: number; minimo: number } | null
  consumo_propio_mes: number
  dias_stock: number | null
}

export type Categoria = {
  id: number
  ambito: 'negocio' | 'personal'
  codigo: string | null
  nombre: string
  icono: import('./components/Icono').NombreIcono
}

export type ConfigNegocio = {
  nombre_negocio: string
  precio_referencia_gramo: number
  stock_minimo_g: number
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

export type Advertencia = {
  cuenta: keyof Saldos
  saldo_clp: number
}

export type MovimientoCreado = {
  ok: boolean
  id: number
  advertencias?: Advertencia[]
}

export type CompraCreada = {
  ok: boolean
  compra_id: number
  advertencias?: Advertencia[]
}

export type AjusteCreado = {
  ok: boolean
  id: number
  costo_total_clp: number
}

export type MovimientoDetalle = {
  id: number
  fecha: string
  tipo?: string
  gramos?: number | null
  monto_clp?: number | null
  costo_total_clp?: number | null
  detalle?: string
  alias?: string | null
  estado?: string
  forma_pago?: string | null
  numero_mes?: number | null
  pagado?: number
  saldo?: number
  motivo_anulacion?: string | null
  anulada_en?: string | null
  categoria?: string
  categoria_detalle?: string | null
  proveedor?: string | null
  nota?: string | null
  desde?: string
  hacia?: string
  motivo?: string | null
}

export type VentaDetalle = {
  id: number
  persona_id: number | null
  alias: string | null
  fecha: string
  fecha_entrega: string | null
  gramos: number
  monto_clp: number
  costo_total_clp: number
  forma_pago: string | null
  estado: 'borrador' | 'confirmada' | 'anulada'
  numero_mes: number | null
  motivo_anulacion: string | null
  pagado: number
  saldo: number
  creada_en?: string
  actualizada_en?: string | null
}

export type PagoDeVenta = {
  id: number
  venta_id: number
  fecha: string
  monto_clp: number
  medio: string | null
  anulada_en: string | null
  motivo_anulacion: string | null
  creado_en: string
}

export type PagosVenta = {
  items: PagoDeVenta[]
}

export type Pedido = {
  id: number
  persona_id: number
  alias: string | null
  fecha_pedido: string
  fecha_entrega: string | null
  gramos: number
  monto_clp: number
  creada_en: string
  dias_para_entrega: number | null
  atrasado: boolean
}

export type PedidosPagina = {
  items: Pedido[]
  total: number
  pagina: number
  paginas: number
}

export type VentaHistorial = {
  id: number
  fecha: string
  gramos: number
  monto_clp: number
  costo_total_clp: number
  forma_pago: string | null
  numero_mes: number | null
  alias: string | null
  pagado: number
  saldo: number
}

export type VentasHistorialPagina = {
  items: VentaHistorial[]
}

export type GananciaMes = {
  periodo: string
  ventas: number
  gramos: number
  monto: number
  costo: number
  gastos: number
  merma: number
  ganancia: number
}

export type CajaMes = {
  periodo: string
  entradas: number
  compras: number
  gastos: number
  retiros: number
  ahorro: number
  inversiones: number
  caja: number
}

export type BilleteraSerie = {
  periodo: string
  entradas_clp: number
  salidas_clp: number
  neto_clp: number
}

export type BilleteraMovimiento = {
  fecha: string
  tipo: string
  signo: number
  monto_clp: number
  detalle: string
  origen_id: number
}

export type CategoriaMonto = {
  categoria: string
  monto_clp: number
}

export type CategoriasPersonal = {
  gastos: CategoriaMonto[]
  ingresos: CategoriaMonto[]
}

export type BilleteraResumen = {
  cuenta: keyof Saldos
  nombre: string
  saldo_clp: number
  mes: BilleteraSerie
  serie: BilleteraSerie[]
  movimientos: BilleteraMovimiento[]
  personal_categorias?: CategoriasPersonal
  empresa?: {
    por_cobrar_clp: number
    stock_gramos: number
    stock_costo_clp: number
    precio_referencia_gramo: number
    stock_venta_clp: number
    ganancia: GananciaMes
    caja: CajaMes
    serie_negocio: SerieNegocio[]
    gastos_categoria: GastoCategoria[]
    pedidos_pendientes: number
    pedidos_pendientes_clp: number
    pedidos_hoy: number
    por_cobrar_pedidos_clp: number
    clientes_con_deuda: number
    dias_stock: number | null
    stock_minimo_g: number
    alerta_stock: { bajo: boolean; gramos: number; minimo: number } | null
  }
}

export type SerieNegocio = {
  periodo: string
  ventas: number
  gramos: number
  monto: number
  costo: number
  gastos: number
  merma: number
  ganancia: number
  margen_pct: number
}

export type GastoCategoria = {
  categoria: string
  monto_clp: number
}

export type SerieStock = {
  periodo: string
  gramos: number
  costo_clp: number
  precio_referencia_gramo: number
}

export type PedidoGuardado = {
  ok: boolean
  venta_id: number
  gramos: number
  monto_clp: number
  costo_total_clp: number
  margen_clp: number
  stock_gramos: number
  stock_despues_gramos: number
  excede_stock: boolean
  hay_costo: boolean
}

// Respaldos: copia local de la base y conexión con Google Drive.
export type RespaldoLocal = {
  directorio: string
  disponibles: number
  ultimo: {
    nombre: string
    ruta: string
    bytes: number
    fecha: string
  } | null
  retencion_dias: number
}

export type RespaldoGoogle = {
  cliente_configurado: boolean
  conectado: boolean
  cuenta: string | null
  cliente_id: string | null
  hay_secreto: boolean
  ultima_subida: string | null
  carpeta: string | null
}

export type RespaldoEstado = {
  local: RespaldoLocal
  google: RespaldoGoogle
}

export type RespaldoArchivo = {
  nombre: string
  ruta: string
  bytes: number
  fecha: string
}

export type RespaldoDispositivo = {
  id: string
  codigo: string
  url: string
  expira_en: number
  intervalo: number
}

export type RespaldoVerificacion = {
  estado: 'pendiente' | 'conectado' | 'rechazado' | 'expirado'
  cuenta?: string | null
  intervalo?: number
}

export type RespaldoHecho = {
  ok: boolean
  respaldo: {
    ok: boolean
    nombre: string
    ruta: string
    bytes: number
    integridad: string
    fecha: string
  }
  subida: {
    ok: boolean
    id?: string
    nombre?: string
    bytes?: number
    enlace?: string
    codigo?: string
    error?: string
  } | null
}