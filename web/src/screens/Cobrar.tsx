import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { clp, fechaCorta } from '../formato'
import type { Deuda } from '../types'

export function Cobrar() {
  const [deudas, setDeudas] = useState<Deuda[]>([])
  const [pagina, setPagina] = useState(1)
  const [paginas, setPaginas] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalDeuda, setTotalDeuda] = useState(0)
  const [seleccionada, setSeleccionada] = useState<Deuda | null>(null)
  const [monto, setMonto] = useState('')
  const [medio, setMedio] = useState('efectivo')
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  async function cargar(paginaNueva: number, acumular = false) {
    setCargando(true)
    try {
      const r = await api.deudas(paginaNueva)
      setDeudas((antes) => (acumular ? [...antes, ...r.items] : r.items))
      setPagina(r.pagina)
      setPaginas(r.paginas)
      setTotal(r.total)
      setTotalDeuda(r.total_deuda_clp)
      setError('')
    } catch (ex) {
      setError(
        ex instanceof HttpError
          ? ex.message
          : 'No pude cargar las deudas.',
      )
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    void cargar(1)
  }, [])

  function elegir(deuda: Deuda) {
    setSeleccionada(deuda)
    setMonto(String(deuda.saldo))
    setMedio('efectivo')
    setClaveOperacion(null)
    setError('')
    setOk('')
  }

  function volver() {
    setSeleccionada(null)
    setMonto('')
    setClaveOperacion(null)
    setError('')
  }

  async function cobrar() {
    if (!seleccionada) return
    const valor = Number(monto)
    if (!valor || valor <= 0) {
      setError('Escribe un monto mayor que cero.')
      return
    }
    if (valor > seleccionada.saldo) {
      setError(`El pago supera el saldo de ${clp(seleccionada.saldo)}.`)
      return
    }

    setEnviando(true)
    setError('')
    setOk('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)
    try {
      await api.registrarPago(seleccionada.venta_id, {
        monto_clp: valor,
        medio,
      }, clave)
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No pude registrar el pago.')
      setEnviando(false)
      return
    }

    setClaveOperacion(null)
    setSeleccionada(null)
    setMonto('')
    setOk(`Cobraste ${clp(valor)}.`)
    try {
      await cargar(1)
    } catch {
      setOk(`Cobraste ${clp(valor)}. No pude actualizar la lista; recarga la pantalla.`)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="aparece">
      <header className="fila">
        <Link to="/" className="boton px-3">
          Inicio
        </Link>
        <p className="etiqueta">Cobrar</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Lo que te deben.</h1>
      <p className="num mt-2 text-[2.2rem] leading-none">{clp(totalDeuda)}</p>
      <p className="mt-1 text-sm text-[var(--tinta-suave)]">
        {total} {total === 1 ? 'venta con saldo' : 'ventas con saldo'}.
      </p>

      {seleccionada ? (
        <section className="tarjeta mt-6 p-4">
          <p className="etiqueta">Cobrar a</p>
          <p className="titulo mt-1 text-2xl">{seleccionada.alias || 'Anónimo'}</p>
          <p className="mt-1 text-sm text-[var(--tinta-suave)]">
            Venta del {fechaCorta(seleccionada.fecha)} · Total{' '}
            {clp(seleccionada.monto_clp)} · Pagado {clp(seleccionada.pagado)}
          </p>
          <p className="num mt-3 text-xl">
            Debe {clp(seleccionada.saldo)}
          </p>

          <label htmlFor="monto-cobrar" className="etiqueta mt-4 mb-2 block">
            Monto a cobrar
          </label>
          <input
            id="monto-cobrar"
            type="number"
            inputMode="numeric"
            min="1"
            max={seleccionada.saldo}
            className="campo num text-2xl"
            value={monto}
            onChange={(e) => {
              setMonto(e.target.value)
              setClaveOperacion(null)
            }}
          />

          <p className="etiqueta mt-4 mb-2">Medio</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { valor: 'efectivo', etiqueta: 'Efectivo' },
              { valor: 'transferencia', etiqueta: 'Transferencia' },
            ].map((m) => (
              <button
                key={m.valor}
                className={`chip ${medio === m.valor ? 'chip-activo' : ''}`}
                onClick={() => {
                  setMedio(m.valor)
                  setClaveOperacion(null)
                }}
              >
                {m.etiqueta}
              </button>
            ))}
          </div>

          <button
            className="boton boton-primario mt-5 w-full"
            onClick={() => void cobrar()}
            disabled={enviando}
          >
            {enviando ? 'Cobrando…' : `Cobrar ${clp(Number(monto) || 0)}`}
          </button>
          <button className="boton mt-2 w-full" onClick={volver}>
            Volver a la lista
          </button>
        </section>
      ) : (
        <>
          {cargando && deudas.length === 0 ? (
            <p className="etiqueta mt-6">Cargando…</p>
          ) : deudas.length === 0 ? (
            <p className="vacio mt-6">No te deben nada.</p>
          ) : (
            <ul className="mt-6 divide-y divide-[var(--linea)] border-y border-[var(--linea)]">
              {deudas.map((d) => (
                <li key={d.venta_id}>
                  <button
                    className="fila w-full py-4 text-left"
                    onClick={() => elegir(d)}
                  >
                    <span>
                      <span className="block font-semibold">
                        {d.alias || 'Anónimo'}
                      </span>
                      <span className="text-xs text-[var(--tinta-suave)]">
                        Venta del {fechaCorta(d.fecha)}
                      </span>
                    </span>
                    <span className="num text-sm">{clp(d.saldo)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {pagina < paginas && (
            <button
              className="boton mt-4 w-full"
              onClick={() => void cargar(pagina + 1, true)}
              disabled={cargando}
            >
              {cargando ? 'Cargando…' : 'Ver más'}
            </button>
          )}
        </>
      )}

      {error && (
        <p className="aviso mt-4 text-sm" role="alert">
          {error}
        </p>
      )}
      {ok && <p className="mt-4 text-sm text-[var(--verde)]">{ok}</p>}

      <p className="mt-6 text-xs text-[var(--tinta-suave)]">
        Los pagos no se borran: si te equivocas, se anulan con motivo.
      </p>
    </div>
  )
}
