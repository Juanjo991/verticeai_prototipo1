import type { ReactNode } from 'react'

export function EstadoError({
  mensaje,
  onReintentar,
  children,
}: {
  mensaje: string
  onReintentar?: () => void
  children?: ReactNode
}) {
  return (
    <div className="py-10" role="alert">
      <p className="aviso">{mensaje}</p>
      {onReintentar && (
        <button className="boton mt-4 w-full" onClick={onReintentar}>
          Reintentar
        </button>
      )}
      {children}
    </div>
  )
}
