import type { ReactNode } from 'react'

/**
 * Sección de libreta: 2 px de tinta + 1 px de papel en vez de un eyebrow
 * en mayúsculas. El título es texto normal, con su propio peso.
 */
export function Seccion({
  titulo,
  extra,
  children,
  className = '',
}: {
  titulo: string
  extra?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`seccion ${className}`.trim()}>
      <hr className="regla-doble" />
      <div className="seccion-titulo">
        <h2 className="text-h3">{titulo}</h2>
        {extra}
      </div>
      {children}
    </section>
  )
}
