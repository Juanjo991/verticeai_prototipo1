import type {
  AjusteCreado,
  Apertura,
  CalculoVenta,
  ClienteDetalle,
  ClientesPagina,
  Categoria,
  CompraCreada,
  ConfigNegocio,
  Cuenta,
  DeudasPagina,
  MovimientoCreado,
  MovimientoDetalle,
  MovimientosPagina,
  PagoCreado,
  Panel,
  Pedido,
  PedidoGuardado,
  PedidosPagina,
  PagosVenta,
  Persona,
  StockRespuesta,
  VentaCreada,
  VentaDetalle,
  BilleteraResumen,
  VentasHistorialPagina,
  SerieStock,
  RespaldoEstado,
  RespaldoArchivo,
  RespaldoDispositivo,
  RespaldoVerificacion,
  RespaldoHecho,
} from './types'

const BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

// Caché en memoria, no en disco: vive mientras la app está abierta.
// Evita el "Cargando…" al volver a una pantalla y se limpia al escribir.
const CACHE_TTL = 10_000
const cache = new Map<string, { dato: unknown; t: number }>()

export function invalidarCache(): void {
  cache.clear()
}

// Lectura síncrona para inicializar una pantalla con lo ya cargado.
export function cacheLeer<T>(ruta: string): T | null {
  const guardado = cache.get(ruta)
  if (guardado && Date.now() - guardado.t < CACHE_TTL) {
    return guardado.dato as T
  }
  return null
}

export class HttpError extends Error {
  status: number
  codigo: string
  constructor(status: number, message: string, codigo = '') {
    super(message)
    this.status = status
    this.codigo = codigo
  }
}

function leerDetalle(detalle: unknown): { mensaje: string; codigo: string } {
  if (typeof detalle === 'string') {
    return { mensaje: detalle, codigo: '' }
  }
  if (Array.isArray(detalle)) {
    const primero = detalle[0] as { loc?: unknown[]; msg?: string } | undefined
    const campo = Array.isArray(primero?.loc)
      ? primero.loc.filter((parte) => parte !== 'body').join('.')
      : ''
    return {
      mensaje: campo ? `Revisa el campo: ${campo}.` : 'Revisa los datos enviados.',
      codigo: 'validacion',
    }
  }
  if (detalle && typeof detalle === 'object') {
    const datos = detalle as { mensaje?: unknown; codigo?: unknown }
    return {
      mensaje: typeof datos.mensaje === 'string'
        ? datos.mensaje
        : 'No se pudo completar',
      codigo: typeof datos.codigo === 'string' ? datos.codigo : '',
    }
  }
  return { mensaje: 'No se pudo completar', codigo: '' }
}

async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const headers = new Headers(opciones.headers)
  if (opciones.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const metodo = (opciones.method ?? 'GET').toUpperCase()
  const cacheable = metodo === 'GET' && !ruta.startsWith('/sesion')
  if (cacheable) {
    const guardado = cache.get(ruta)
    if (guardado && Date.now() - guardado.t < CACHE_TTL) {
      return guardado.dato as T
    }
  }

  let respuesta: Response
  const controlador = new AbortController()
  const temporizador = window.setTimeout(() => controlador.abort(), 15000)
  try {
    respuesta = await fetch(`${BASE}${ruta}`, {
      ...opciones,
      headers,
      credentials: 'include',
      signal: controlador.signal,
      cache: 'no-store',
    })
  } catch (error) {
    const abortado = error instanceof Error && error.name === 'AbortError'
    throw new HttpError(
      0,
      abortado
        ? 'El servidor tardó demasiado en responder. Revisa la conexión e intenta de nuevo.'
        : 'No hay conexión con el servidor. Revisa Tailscale e intenta de nuevo.',
    )
  } finally {
    window.clearTimeout(temporizador)
  }

  if (!respuesta.ok) {
    let mensaje = 'No se pudo completar'
    let codigo = ''
    try {
      const datos = await respuesta.json()
      const detalle = leerDetalle(datos.detail ?? datos)
      mensaje = detalle.mensaje
      codigo = detalle.codigo
      if (typeof datos.mensaje === 'string') mensaje = datos.mensaje
      if (typeof datos.codigo === 'string') codigo = datos.codigo
    } catch {
      if (respuesta.status === 503) {
        mensaje = 'El servicio no está disponible. Intenta más tarde.'
      } else if (respuesta.status >= 500) {
        mensaje = 'No pudimos completar la operación. Intenta de nuevo.'
      }
    }
    const esLogin =
      ruta === '/sesion' &&
      (opciones.method ?? 'GET').toUpperCase() === 'POST'
    if (respuesta.status === 401 && !esLogin) {
      window.dispatchEvent(new Event('vertice-sin-sesion'))
    }
    throw new HttpError(respuesta.status, mensaje, codigo)
  }
  if (respuesta.status === 204) {
    if (metodo !== 'GET') cache.clear()
    return undefined as T
  }
  const datos = (await respuesta.json()) as T
  if (cacheable) {
    cache.set(ruta, { dato: datos, t: Date.now() })
  } else if (metodo !== 'GET') {
    // Cualquier escritura invalida lo leído: el próximo GET va al servidor.
    cache.clear()
  }
  return datos
}

function clave(): string {
  return crypto.randomUUID()
}

export const api = {
  sesion: () => pedir<{ autenticado: boolean; hoy: string }>('/sesion'),
  entrar: (claveTexto: string) =>
    pedir<{ autenticado: boolean; hoy: string }>('/sesion', {
      method: 'POST',
      body: JSON.stringify({ clave: claveTexto }),
    }),
  salir: () => pedir<{ autenticado: boolean }>('/sesion', { method: 'DELETE' }),
  panel: () => pedir<Panel>('/panel'),
  config: () => pedir<ConfigNegocio>('/config'),
  guardarConfig: (cuerpo: Partial<ConfigNegocio>,
                  claveOperacion?: string) =>
    pedir<{ ok: boolean; config: Partial<ConfigNegocio> }>('/config', {
      method: 'PATCH',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  categorias: () => pedir<Categoria[]>('/categorias'),
  crearCategoria: (
    cuerpo: Pick<Categoria, 'ambito' | 'nombre' | 'icono'>,
    claveOperacion: string,
  ) =>
    pedir<{ ok: boolean; id: number }>('/categorias', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion },
      body: JSON.stringify(cuerpo),
    }),
  archivarCategoria: (id: number, claveOperacion: string) =>
    pedir<{ ok: boolean }>(`/categorias/${id}/archivar`, {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion },
    }),
  apertura: () => pedir<Apertura>('/apertura'),
  guardarApertura: (
    cuerpo: {
      bolsillo_clp: number | null
      ahorro_clp: number | null
      stock_gramos: number | null
      stock_costo_clp: number | null
      cerrar: boolean
    },
    claveOperacion?: string,
  ) =>
    pedir<{ ok: boolean } & Apertura>('/apertura', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  reabrirApertura: (frase: string, claveTexto: string,
                    claveOperacion?: string) =>
    pedir<{ ok: boolean } & Apertura>('/apertura/reabrir', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify({ frase, clave: claveTexto }),
    }),
  cuentas: () => pedir<{ cuentas: Cuenta[]; total_clp: number }>('/cuentas'),
  billetera: (cuenta: string, meses = 6) =>
    pedir<BilleteraResumen>(`/cuentas/${cuenta}/resumen?meses=${meses}`),
  movimientos: (pagina = 1) =>
    pedir<MovimientosPagina>(`/movimientos?pagina=${pagina}`),
  deudas: (pagina = 1, personaId?: number) =>
    pedir<DeudasPagina>(
      `/deudas?pagina=${pagina}${personaId ? `&persona_id=${personaId}` : ''}`,
    ),
  registrarPago: (ventaId: number, cuerpo: {
    monto_clp: number
    medio: string
    fecha?: string
  }, claveOperacion?: string) =>
    pedir<PagoCreado>(`/ventas/${ventaId}/pagos`, {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  clientes: (q = '', pagina = 1) =>
    pedir<ClientesPagina>(
      `/clientes?pagina=${pagina}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
    ),
  cliente: (id: number) => pedir<ClienteDetalle>(`/clientes/${id}`),
  calcularVenta: (gramos: number) =>
    pedir<CalculoVenta>('/ventas/calcular', {
      method: 'POST',
      body: JSON.stringify({ gramos, monto_clp: null }),
    }),
  crearVenta: (cuerpo: {
    gramos: number
    monto_clp: number
    persona_id: number | null
    forma_pago: string
    fecha: string
  }, claveOperacion?: string) =>
    pedir<VentaCreada>('/ventas', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  transferir: (cuerpo: {
    desde: string
    hacia: string
    motivo: string
    monto_clp: number
    nota?: string
  }, claveOperacion?: string) =>
    pedir<{ ok: boolean; saldos: Record<string, number> }>('/transferencias', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  crearCliente: (alias: string, claveOperacion?: string) =>
    pedir<{ ok: boolean; creada?: boolean; persona: Persona }>('/clientes', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify({ alias }),
    }),
  crearCompra: (cuerpo: {
    gramos: number
    monto_clp: number
    fecha: string
    proveedor?: string
    nota?: string
  }, claveOperacion?: string) =>
    pedir<CompraCreada>('/compras', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  crearGasto: (cuerpo: {
    categoria: string
    categoria_detalle?: string
    monto_clp: number
    fecha: string
    nota?: string
  }, claveOperacion?: string) =>
    pedir<MovimientoCreado>('/gastos', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  crearAjuste: (cuerpo: {
    tipo: string
    gramos: number
    motivo: string
    fecha: string
  }, claveOperacion?: string) =>
    pedir<AjusteCreado>('/ajustes', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  crearGastoPersonal: (cuerpo: {
    categoria: string
    categoria_detalle?: string
    monto_clp: number
    fecha: string
    nota?: string
  }, claveOperacion?: string) =>
    pedir<MovimientoCreado>('/personal/gastos', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  crearIngreso: (cuerpo: {
    tipo: string
    categoria_detalle?: string
    monto_clp: number
    fecha: string
    nota?: string
  }, claveOperacion?: string) =>
    pedir<MovimientoCreado>('/personal/ingresos', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  movimiento: (tipo: string, id: number) =>
    pedir<MovimientoDetalle>(`/movimientos/${tipo}/${id}`),
  anular: (tipo: string, id: number, motivo: string,
           claveOperacion?: string) =>
    pedir<MovimientoCreado>(`/movimientos/${tipo}/${id}/anular`, {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify({ motivo }),
    }),
  pedidos: (pagina = 1) => pedir<PedidosPagina>(`/pedidos?pagina=${pagina}`),
  pedidosEntregar: () => pedir<{ items: Pedido[] }>('/pedidos/entregar'),
  crearPedido: (cuerpo: {
    persona_id: number
    gramos: number
    monto_clp: number
    fecha_entrega?: string
  }, claveOperacion?: string) =>
    pedir<PedidoGuardado>('/pedidos', {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  editarPedido: (id: number, cuerpo: {
    persona_id?: number
    gramos?: number
    monto_clp?: number
    fecha_entrega?: string
    sin_fecha?: boolean
  }, claveOperacion?: string) =>
    pedir<PedidoGuardado>(`/pedidos/${id}`, {
      method: 'PATCH',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  confirmarPedido: (id: number, cuerpo: {
    forma_pago: string
  }, claveOperacion?: string) =>
    pedir<VentaCreada>(`/pedidos/${id}/confirmar`, {
      method: 'POST',
      headers: { 'Idempotency-Key': claveOperacion ?? clave() },
      body: JSON.stringify(cuerpo),
    }),
  venta: (id: number) => pedir<VentaDetalle>(`/ventas/${id}`),
  pagosVenta: (id: number) => pedir<PagosVenta>(`/ventas/${id}/pagos`),
  stock: () => pedir<StockRespuesta>('/stock'),
  stockSerie: () => pedir<{ items: SerieStock[] }>('/stock/serie'),
  proveedores: () => pedir<{ proveedores: string[] }>('/proveedores'),
  ventasHistorial: (periodo?: 'mes' | '6m') => pedir<VentasHistorialPagina>(`/ventas/historial${periodo ? `?periodo=${periodo}` : ''}`),
  respaldo: () => pedir<RespaldoEstado>('/respaldo'),
  respaldoLista: () =>
    pedir<{ respaldos: RespaldoArchivo[] }>('/respaldo/lista'),
  guardarCredencialesGoogle: (client_id: string, client_secret: string) =>
    pedir<{ ok: boolean }>('/respaldo/google/credenciales', {
      method: 'PUT',
      body: JSON.stringify({ client_id, client_secret }),
    }),
  desconectarGoogle: () =>
    pedir<{ ok: boolean; borrado: boolean }>('/respaldo/google', {
      method: 'DELETE',
    }),
  iniciarGoogle: () =>
    pedir<RespaldoDispositivo>('/respaldo/google/iniciar', { method: 'POST' }),
  verificarGoogle: (id: string) =>
    pedir<RespaldoVerificacion>('/respaldo/google/verificar', {
      method: 'POST',
      body: JSON.stringify({ id }),
    }),
  respaldarAhora: () =>
    pedir<RespaldoHecho>('/respaldo/ahora', { method: 'POST' }),
}

// URL absoluta para descargar un respaldo con la cookie de sesión.
export function urlApi(ruta: string): string {
  return `${BASE}${ruta}`
}

// Reenvío de una operación guardada en la cola offline. Usa la misma pila
// que pedir (timeout, errores legibles, evento 401, invalidación de caché).
// Acepta la ruta con el prefijo completo (/api/v1/...) de colas anteriores.
export async function reenviarPendiente(
  metodo: 'POST' | 'PATCH' | 'DELETE',
  ruta: string,
  cuerpo: unknown,
  claveIdempotencia: string,
): Promise<unknown> {
  const relativa = ruta.startsWith(BASE) ? ruta.slice(BASE.length) : ruta
  return pedir(relativa, {
    method: metodo,
    headers: { 'Idempotency-Key': claveIdempotencia },
    body: JSON.stringify(cuerpo),
  })
}