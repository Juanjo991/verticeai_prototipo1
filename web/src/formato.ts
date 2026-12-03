import { getHoyNegocio } from './tiempo'

export const clp = (valor: number | null | undefined): string =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(valor ?? 0)

export const gramos = (valor: number | null | undefined): string =>
  `${new Intl.NumberFormat('es-CL').format(valor ?? 0)} g`

export const porcentaje = (valor: number): string =>
  new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 }).format(valor)

// Para escribir montos en un campo: se guardan solo los dígitos y se muestran
// con separador de miles, para que "600000" se lea "600.000" mientras se escribe.
export const soloDigitos = (texto: string): string =>
  texto.replace(/\D/g, '')

export const formatearMiles = (digitos: string): string => {
  const limpio = digitos.replace(/^0+(?=\d)/, '')
  return limpio.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

// Formatear mientras se escribe: mantiene cursor al final, solo dígitos + puntos
export function formatearMientrasEscribe(valor: string, cursorPos: number): { valor: string; cursor: number } {
  const soloNum = soloDigitos(valor)
  const formateado = formatearMiles(soloNum)
  // Ajustar cursor: contar cuántos puntos se agregaron antes de la posición original
  const puntosAntes = (formateado.slice(0, cursorPos).match(/\./g) || []).length
  const puntosDespues = (valor.slice(0, cursorPos).match(/\./g) || []).length
  const nuevoCursor = cursorPos + (puntosAntes - puntosDespues)
  return { valor: formateado, cursor: Math.min(nuevoCursor, formateado.length) }
}

// Para pestañas y espacios angostos: $21,6 M / $146 mil / $0.
export const clpCorto = (valor: number | null | undefined): string => {
  const n = valor ?? 0
  const signo = n < 0 ? '−' : ''
  const abs = Math.abs(n)
  if (abs >= 1_000_000) {
    const millones = new Intl.NumberFormat('es-CL', {
      maximumFractionDigits: 1,
    }).format(abs / 1_000_000)
    return `${signo}$${millones} M`
  }
  if (abs >= 1_000) {
    const miles = new Intl.NumberFormat('es-CL').format(
      Math.round(abs / 1_000),
    )
    return `${signo}$${miles} mil`
  }
  return clp(n)
}

export const textoDiasStock = (dias: number | null): string => {
  if (dias === null) return 'Sin ventas en los últimos 30 días'
  if (dias === 0) return 'Sin stock para vender'
  if (dias >= 365) return 'Más de un año, según los últimos 30 días'
  return `Alcanza para ${dias} ${dias === 1 ? 'día' : 'días'}, según los últimos 30 días`
}

const MESES_CORTOS = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
]

export const mesCorto = (periodo: string): string => {
  const mes = Number(periodo.slice(5, 7))
  return MESES_CORTOS[mes - 1] ?? periodo
}

export const fechaCorta = (iso: string | null | undefined): string => {
  if (!iso) return '—'
  const [anio, mes, dia] = iso.slice(0, 10).split('-')
  return `${dia}/${mes}/${anio}`
}

export const diasHasta = (iso: string | null | undefined): number | null => {
  if (!iso) return null
  const hoy = getHoyNegocio()
  if (!hoy) return null
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number)
  const [hy, hm, hd] = hoy.split('-').map(Number)
  return Math.round(
    (Date.UTC(anio, mes - 1, dia) - Date.UTC(hy, hm - 1, hd)) / 86400000,
  )
}

export const textoEntrega = (iso: string | null | undefined): string => {
  const dias = diasHasta(iso)
  if (dias === null) return 'Sin fecha'
  if (dias === 0) return 'Para hoy'
  if (dias > 0) return `En ${dias} ${dias === 1 ? 'día' : 'días'}`
  const atraso = Math.abs(dias)
  return `Atrasado ${atraso} ${atraso === 1 ? 'día' : 'días'}`
}

export const fechaLarga = (iso: string): string => {
  const [anio, mes, dia] = iso.split('-').map(Number)
  const fecha = new Date(anio, mes - 1, dia)
  return new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(fecha)
}

export const nombreTipo = (tipo: string): string => {
  const nombres: Record<string, string> = {
    venta: 'Venta',
    compra: 'Compra',
    gasto: 'Costo del negocio',
    gasto_personal: 'Gasto personal',
    ingreso: 'Ingreso',
    ajuste: 'Ajuste',
    transferencia: 'Transferencia',
  }
  return nombres[tipo] ?? tipo
}

export const valorMovimiento = (m: {
  monto_clp: number | null
  gramos: number | null
}): string => {
  if (m.monto_clp !== null && m.monto_clp !== undefined) return clp(m.monto_clp)
  if (m.gramos !== null && m.gramos !== undefined) return gramos(m.gramos)
  return '—'
}