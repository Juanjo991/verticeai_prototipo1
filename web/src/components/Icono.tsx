export type NombreIcono =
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
  | 'transporte'
  | 'bolsa'
  | 'herramientas'
  | 'luz'
  | 'megafono'
  | 'comida'
  | 'ocio'
  | 'salud'
  | 'ropa'
  | 'telefono'
  | 'regalo'
  | 'hoja'
  | 'etiqueta'
  | 'trebol'
  | 'alcancia'

const trazos: Record<NombreIcono, string> = {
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
  ajuste: 'M4 7h8M16 7h4M4 17h4M12 17h8M14 4v6M10 14v6',
  tuerca:
    'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  pedido: 'M8 4h8v3H8zM6 5h12v16H6zM9 11h6M9 15h6M9 19h4',
  anular: 'M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6',
  calendario: 'M4 6h16v14H4zM8 3v4M16 3v4M4 10h16',
  stock: 'M3 8l9-4 9 4-9 4-9-4ZM3 8v8l9 4 9-4V8M12 12v8',
  nube: 'M17.5 19a4.5 4.5 0 1 0 .45-8.97A7 7 0 1 0 6 18.5h11.5z',
  transporte: 'M3 6h11v10H3zM14 9h4l3 4v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  bolsa: 'M7 3h10l-1 4 3 3v11H5V10l3-3-1-4ZM8 7h8M9 14h6',
  herramientas: 'M14 7a4 4 0 0 0 5 5l-9 9-3-3 9-9M14 7a4 4 0 0 1 5-4l-2 3 2 2 3-2',
  luz: 'M13 2 5 13h6l-1 9 8-12h-6l1-8Z',
  megafono: 'M4 10v4h3l9 5V5L7 10H4ZM19 9a4 4 0 0 1 0 6M8 14l1 6h3',
  comida: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 8h3v10',
  ocio: 'M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4V8ZM14 8v10',
  salud: 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11ZM12 9v6M9 12h6',
  ropa: 'M8 4 3 8l3 3 2-1v11h8V10l2 1 3-3-5-4a4 4 0 0 1-8 0Z',
  telefono: 'M7 3h10v18H7zM11 18h2',
  regalo: 'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C8 7 6 3 9 3s3 4 3 4Zm0 0c4 0 6-4 3-4s-3 4-3 4Z',
  hoja: 'M5 19C5 9 10 4 20 4c0 10-5 15-15 15ZM5 19l9-9',
  trebol:
    'M12.3 9.9C12.0 6.5 13.7 3.1 15.5 4.0C16.4 4.5 16.5 5.7 15.9 6.3C16.5 5.7 17.7 5.8 18.2 6.7C19.1 8.5 15.7 10.2 12.3 9.9ZM12.3 10.5C15.7 10.2 19.1 11.9 18.2 13.7C17.7 14.6 16.5 14.7 15.9 14.1C16.5 14.7 16.4 15.9 15.5 16.4C13.7 17.3 12.0 13.9 12.3 10.5ZM11.7 10.5C12.0 13.9 10.3 17.3 8.5 16.4C7.6 15.9 7.5 14.7 8.1 14.1C7.5 14.7 6.3 14.6 5.8 13.7C4.9 11.9 8.3 10.2 11.7 10.5ZM11.7 9.9C8.3 10.2 4.9 8.5 5.8 6.7C6.3 5.8 7.5 5.7 8.1 6.3C7.5 5.7 7.6 4.5 8.5 4.0C10.3 3.1 12.0 6.5 11.7 9.9ZM12 12c.3 3.5 1.2 6.5 3.5 9',
  alcancia:
    'M4.5 12c0-3.3 3.4-5.5 7.5-5.5s7.5 2.2 7.5 5.5c0 1.9-1 3.4-2.5 4.4V19h-2.5v-1.6h-5V19H7v-2.6C5.5 15.4 4.5 13.9 4.5 12ZM19.5 10.5h1.5v3h-1.5M10 4.5h4M8.5 11h.01',
  etiqueta: 'M3 12V3h9l9 9-9 9-9-9ZM8 8h.01',
}

export function Icono({
  nombre,
  tamano = 20,
  className = '',
}: {
  nombre: NombreIcono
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
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={trazos[nombre]} />
    </svg>
  )
}