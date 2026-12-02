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
      tema === 'oscuro' ? '#1a1612' : tema === 'mono' ? '#fafaf8' : '#efece3'
    meta.setAttribute('content', color)
  }
}

export function leerTema(): Tema {
  const guardado = leer(CLAVE_TEMA)
  if (guardado === 'claro' || guardado === 'oscuro' || guardado === 'mono') {
    return guardado
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'oscuro'
      : 'claro'
  } catch {
    return 'claro'
  }
}

export function guardarTema(tema: Tema): void {
  guardar(CLAVE_TEMA, tema)
  aplicarTema(tema)
}

// Inicializar listener para cambios en la preferencia del sistema
// Solo aplica si el usuario NO ha guardado una preferencia explícita
export function inicializarTemaSistema(): () => void {
  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
  
  const handler = (e: MediaQueryListEvent) => {
    const guardado = leer(CLAVE_TEMA)
    // Solo cambiar automáticamente si no hay preferencia guardada
    if (!guardado) {
      const nuevoTema = e.matches ? 'oscuro' : 'claro'
      aplicarTema(nuevoTema)
    }
  }
  
  mediaQuery.addEventListener('change', handler)
  
  // Retornar función de limpieza
  return () => mediaQuery.removeEventListener('change', handler)
}
