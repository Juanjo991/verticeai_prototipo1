// La fecha del negocio, no la del teléfono ni la del servidor.
// El App la recibe de /api/v1/sesion (Nucleo.hoy, con config.zona_horaria).
let hoyNegocio = ''

export function setHoyNegocio(hoy: string): void {
  hoyNegocio = (hoy || '').slice(0, 10)
}

export function getHoyNegocio(): string {
  return hoyNegocio
}

// Suma días sobre una fecha ISO sin usar la zona horaria del equipo.
export function sumarDias(iso: string, dias: number): string {
  if (!iso) return ''
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number)
  if (!anio || !mes || !dia) return ''
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  fecha.setUTCDate(fecha.getUTCDate() + dias)
  return fecha.toISOString().slice(0, 10)
}

// Suma meses sobre una fecha ISO sin usar la zona horaria del equipo.
export function sumarMeses(iso: string, meses: number): string {
  if (!iso) return ''
  const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number)
  if (!anio || !mes || !dia) return ''
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  fecha.setUTCMonth(fecha.getUTCMonth() + meses)
  return fecha.toISOString().slice(0, 10)
}
