import type {
  AjusteCreado,
  Apertura,
  CalculoVenta,
  ClientesPagina,
  CompraCreada,
  Cuenta,
  DeudasPagina,
  MovimientoCreado,
  MovimientoDetalle,
  MovimientosPagina,
  PagoCreado,
  Panel,
  PedidoGuardado,
  PedidosPagina,
  PagosVenta,
  Persona,
  StockRespuesta,
  VentaCreada,
  VentaDetalle,
} from './types'

const BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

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
  if (respuesta.status === 204) return undefined as T
  return respuesta.json() as Promise<T>
}

function clave(): string {
  return crypto.randomUUID()
}

export const api = {
  sesion: () => pedir<{ autenticado: boolean }>('/sesion'),
  entrar: (claveTexto: string) =>
    pedir<{ autenticado: boolean }>('/sesion', {
      method: 'POST',
      body: JSON.stringify({ clave: claveTexto }),
    }),
  salir: () => pedir<{ autenticado: boolean }>('/sesion', { method: 'DELETE' }),
  panel: () => pedir<Panel>('/panel'),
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
  movimientos: (pagina = 1) =>
    pedir<MovimientosPagina>(`/movimientos?pagina=${pagina}`),
  deudas: (pagina = 1) =>
    pedir<DeudasPagina>(`/deudas?pagina=${pagina}`),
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
  proveedores: () => pedir<{ proveedores: string[] }>('/proveedores'),
}