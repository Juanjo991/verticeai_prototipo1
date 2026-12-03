import { useSearchParams } from 'react-router-dom'

// Barra de pestañas de una pantalla. La elegida vive en la URL (?ver=)
// para que volver atrás deje al usuario donde estaba.
export function usePestana<T extends string>(opciones: readonly T[]): T {
  const [params] = useSearchParams()
  const ver = params.get('ver') as T | null
  return ver && opciones.includes(ver) ? ver : opciones[0]
}
