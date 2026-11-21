import type {
  CalculoVenta,
  ClientesPagina,
  Cuenta,
  MovimientosPagina,
  Panel,
  Persona,
  VentaCreada,
} from './types'

const BASE = import.meta.env.VITE_API_BASE_URL ?? '/api/v1'

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function pedir<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const headers = new Headers(opciones.headers)
  if (opciones.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const respuesta = await fetch(`${BASE}${ruta}`, {
    ...opciones,
    headers,
    credentials: 'include',
  })
  if (!respuesta.ok) {
    let mensaje = 'No se pudo completar'
    try {
      const datos = await respuesta.json()
      mensaje = datos.detail ?? datos.mensaje ?? mensaje
    } catch {
      // sin cuerpo JSON
    }
    if (respuesta.status === 401) {
      window.dispatchEvent(new Event('vertice-sin-sesion'))
    }
    throw new HttpError(respuesta.status, mensaje)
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
  cuentas: () => pedir<{ cuentas: Cuenta[]; total_clp: number }>('/cuentas'),
  movimientos: (pagina = 1) =>
    pedir<MovimientosPagina>(`/movimientos?pagina=${pagina}`),
  clientes: (q = '') =>
    pedir<ClientesPagina>(`/clientes?pagina=1${q ? `&q=${encodeURIComponent(q)}` : ''}`),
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
  crearCliente: (alias: string) =>
    pedir<{ ok: boolean; persona: Persona }>('/clientes', {
      method: 'POST',
      headers: { 'Idempotency-Key': clave() },
      body: JSON.stringify({ alias }),
    }),
}