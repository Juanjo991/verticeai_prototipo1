// Preferencias locales de la app. No son datos del negocio: viven en el
// dispositivo y no se envían al servidor.
export type InventarioValor = 'costo' | 'venta'
export type Tema = 'claro' | 'oscuro' | 'mono'

const CLAVE_INVENTARIO = 'vertice.inventario'
const CLAVE_ULTIMA = 'vertice.ultima-cantidad'
const CLAVE_TEMA = 'vertice.tema'

function leer(clave: string): string | null {
  try {
    return localStorage.getItem(clave)
  } catch {
    return null
  }
}

function guardar(clave: string, valor: string): void {
  try {
    localStorage.setItem(clave, valor)
  } catch {
    // Sin almacenamiento: la app sigue funcionando con el valor por defecto.
  }
}

export function leerInventario(): InventarioValor {
  return leer(CLAVE_INVENTARIO) === 'venta' ? 'venta' : 'costo'
}

export function guardarInventario(valor: InventarioValor): void {
  guardar(CLAVE_INVENTARIO, valor)
}

export function leerUltimaCantidad(): number {
  const numero = Number(leer(CLAVE_ULTIMA))
  return Number.isFinite(numero) && numero > 0 ? Math.floor(numero) : 0
}

export function guardarUltimaCantidad(gramos: number): void {
  if (gramos > 0) guardar(CLAVE_ULTIMA, String(Math.floor(gramos)))
}

export function aplicarTema(tema: Tema): void {
  document.documentElement.dataset.tema = tema
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) {
    const color =
      tema === 'claro' ? '#f2efe9' : tema === 'mono' ? '#fafaf8' : '#13110f'
    meta.setAttribute('content', color)
  }
}

// Sin elección guardada, el tema es el oscuro (ADR-0032), no el del sistema.
export function leerTema(): Tema {
  const guardado = leer(CLAVE_TEMA)
  return guardado === 'claro' || guardado === 'mono' ? guardado : 'oscuro'
}

export function guardarTema(tema: Tema): void {
  guardar(CLAVE_TEMA, tema)
  aplicarTema(tema)
}
