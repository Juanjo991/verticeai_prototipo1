import { clp } from '../formato'

type Props = {
  valor: number | null | undefined
  /** Cifra grande de libreta (44 px, baja a 32 o 22 si es larga). */
  cifra?: boolean
  /** Signo explícito para movimientos: "+" o "−". */
  signo?: '+' | '−'
  className?: string
}

/**
 * Monto en IBM Plex Mono con el $ pequeño y elevado.
 * La cifra es el material; la moneda es una marca, no el protagonista.
 */
export function Monto({ valor, cifra = false, signo, className = '' }: Props) {
  const numero = valor ?? 0
  const negativo = numero < 0
  const texto = clp(Math.abs(numero)).replace('$', '')
  const digitos = texto.replace(/\D/g, '').length
  const tamano = cifra
    ? digitos > 10
      ? 'cifra-larga'
      : digitos > 8
        ? 'cifra-media'
        : ''
    : ''
  const prefijo = signo ?? (negativo ? '−' : '')

  return (
    <span className={`${cifra ? 'cifra' : 'monto'} ${tamano} ${className}`.trim()}>
      {prefijo && <span>{prefijo}</span>}
      <span className="cifra-simbolo">$</span>
      {texto}
    </span>
  )
}
