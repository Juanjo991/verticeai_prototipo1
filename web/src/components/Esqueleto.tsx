export function Esqueleto({ className = '' }: { className?: string }) {
  return <div className={`esqueleto ${className}`} aria-hidden="true" />
}

export function EsqueletoHome() {
  return (
    <div className="py-2" aria-label="Cargando el panel">
      <Esqueleto className="h-4 w-28" />
      <Esqueleto className="mt-3 h-10 w-3/4" />
      <Esqueleto className="mt-2 h-3 w-1/2" />
      <div className="mt-5 grid grid-cols-3 gap-2">
        <Esqueleto className="h-24" />
        <Esqueleto className="h-24" />
        <Esqueleto className="h-24" />
      </div>
      <Esqueleto className="mt-4 h-12 w-full" />
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Esqueleto className="h-11" />
        <Esqueleto className="h-11" />
        <Esqueleto className="h-11" />
      </div>
      <Esqueleto className="mt-5 h-3 w-24" />
      <Esqueleto className="mt-3 h-10 w-full" />
      <Esqueleto className="mt-2 h-10 w-full" />
      <Esqueleto className="mt-2 h-10 w-full" />
    </div>
  )
}
