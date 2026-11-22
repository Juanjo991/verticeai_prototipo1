export const clp = (valor: number | null | undefined): string =>
  new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: 'CLP',
    maximumFractionDigits: 0,
  }).format(valor ?? 0)

export const gramos = (valor: number | null | undefined): string =>
  `${new Intl.NumberFormat('es-CL').format(valor ?? 0)} g`

export const fechaCorta = (iso: string | null | undefined): string => {
  if (!iso) return '—'
  const [anio, mes, dia] = iso.slice(0, 10).split('-')
  return `${dia}/${mes}/${anio}`
}

export const diasHasta = (iso: string | null | undefined): number | null => {
  if (!iso) return null
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number)
  const fecha = new Date(anio, mes - 1, dia)
  const hoy = new Date()
  const hoyCero = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
  return Math.round((fecha.getTime() - hoyCero.getTime()) / 86400000)
}

export const textoEntrega = (iso: string | null | undefined): string => {
  const dias = diasHasta(iso)
  if (dias === null) return 'Sin fecha'
  if (dias === 0) return 'Para hoy'
  if (dias > 0) return `En ${dias} ${dias === 1 ? 'día' : 'días'}`
  const atraso = Math.abs(dias)
  return `Atrasado ${atraso} ${atraso === 1 ? 'día' : 'días'}`
}

export const hoyLocal = (dias = 0): string => {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dia}`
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
    gasto: 'Gasto',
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