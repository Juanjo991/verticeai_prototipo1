type Icono =
  | 'casa'
  | 'reloj'
  | 'mas'
  | 'billetera'
  | 'gente'
  | 'flecha'
  | 'atras'
  | 'buscar'
  | 'listo'
  | 'cerrar'
  | 'plata'
  | 'compra'
  | 'gasto'
  | 'ajuste'
  | 'tuerca'
  | 'pedido'
  | 'anular'
  | 'calendario'
  | 'stock'
  | 'nube'

const trazos: Record<Icono, string> = {
  casa: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z',
  reloj: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  mas: 'M12 5v14M5 12h14',
  billetera: 'M4 7h16v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7l2-3h11l2 3M16 13h2',
  gente:
    'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM21 21v-2a4 4 0 0 0-3-3.87M16.5 3.13a4 4 0 0 1 0 7.75',
  flecha: 'M5 12h14M13 6l6 6-6 6',
  atras: 'M19 12H5M11 18l-6-6 6-6',
  buscar: 'M21 21l-4.35-4.35M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  listo: 'm5 13 4 4L19 7',
  cerrar: 'M6 6l12 12M18 6 6 18',
  plata: 'M12 3v18M17 8.5C17 6.57 14.76 5 12 5S7 6.57 7 8.5 9.24 12 12 12s5 1.57 5 3.5S14.76 19 12 19s-5-1.57-5-3.5',
  compra: 'M6 8h12l-1 12H7L6 8zM9 8V6a3 3 0 0 1 6 0v2',
  gasto: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3zM9 8h6M9 12h6M9 16h4',
  ajuste: 'M4 7h16M4 12h16M4 17h16M8 5v4M16 10v4M10 15v4',
  tuerca:
    'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  pedido: 'M8 4h8v3H8zM6 5h12v16H6zM9 11h6M9 15h6M9 19h4',
  anular: 'M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6',
  calendario: 'M4 6h16v14H4zM8 3v4M16 3v4M4 10h16',
  stock: 'M4 7h16M4 12h16M4 17h16M8 5v4M16 10v4M10 15v4',
  nube: 'M17.5 19a4.5 4.5 0 1 0 .45-8.97A7 7 0 1 0 6 18.5h11.5z',
}

export function Icono({
  nombre,
  tamano = 20,
  className = '',
}: {
  nombre: Icono
  tamano?: number
  className?: string
}) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={trazos[nombre]} />
    </svg>
  )
}