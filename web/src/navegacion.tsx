import { useLocation, useNavigate } from 'react-router-dom'
import { Icono } from './components/Icono'

export type Volver = { ruta: string; etiqueta: string }

export const VOLVER_INICIO: Volver = { ruta: '/', etiqueta: 'Inicio' }

// Estado que se pasa a un formulario para que su botón de volver regrese al
// lugar exacto desde donde se abrió.
export function estadoVolver(ruta: string, etiqueta: string) {
  return { volver: { ruta, etiqueta } }
}

export function useVolver() {
  const location = useLocation()
  const navigate = useNavigate()
  const origen = (location.state as { volver?: Volver } | null)?.volver
  const destino = origen ?? VOLVER_INICIO

  function irAtras() {
    // Volver por el historial conserva el estado de la pantalla anterior
    // (por ejemplo, Negocio → Registrar → Gasto → volver a Registrar).
    if (location.key !== 'default') navigate(-1)
    else navigate(destino.ruta)
  }

  return { ...destino, irAtras }
}

export function BotonVolver({
  etiqueta,
  className = 'boton flex items-center gap-2 px-3',
}: { etiqueta?: string; className?: string }) {
  const { etiqueta: etiquetaOrigen, irAtras } = useVolver()
  const texto = etiqueta ?? etiquetaOrigen

  return (
    <button
      type="button"
      className={className}
      onClick={irAtras}
      aria-label={`Volver a ${texto}`}
    >
      <Icono nombre="atras" tamano={18} />
      {texto}
    </button>
  )
}
