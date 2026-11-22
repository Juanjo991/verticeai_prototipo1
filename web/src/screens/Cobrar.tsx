import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, HttpError } from '../api'
import { CampoTexto } from '../components/Campo'
import { EstadoError } from '../components/EstadoError'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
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
  const [ultimoPago, setUltimoPago] = useState<{
    pagoId: number
    monto: number
    alias: string
  } | null>(null)
  const [anulandoPago, setAnulandoPago] = useState(false)
  const [motivoPago, setMotivoPago] = useState('Error de cobro')
  const [clavePago, setClavePago] = useState<string | null>(null)
  const [errorPago, setErrorPago] = useState('')
  const [anulando, setAnulando] = useState(false)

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

  useRefrescarAlVolver(() => {
    if (!seleccionada) void cargar(1)
  })

  function elegir(deuda: Deuda) {
    setSeleccionada(deuda)
    setMonto(String(deuda.saldo))
    setMedio('efectivo')
    setClaveOperacion(null)
    setUltimoPago(null)
    setAnulandoPago(false)
    setErrorPago('')
    setError('')
    setOk('')
  }

  function volver() {
    setSeleccionada(null)
    setMonto('')
    setClaveOperacion(null)
    setUltimoPago(null)
    setAnulandoPago(false)
    setErrorPago('')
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
    const deuda = seleccionada
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)
    let pagoId: number
    try {
      const r = await api.registrarPago(deuda.venta_id, {
        monto_clp: valor,
        medio,
      }, clave)
      pagoId = r.pago_id
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No pude registrar el pago.')
      setEnviando(false)
      return
    }

    setClaveOperacion(null)
    setUltimoPago({
      pagoId,
      monto: valor,
      alias: deuda.alias || 'Anónimo',
    })
    setAnulandoPago(false)
    setErrorPago('')
    setMotivoPago('Error de cobro')
    setClavePago(null)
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

  async function anularPago() {
    if (!ultimoPago) return
    if (!motivoPago.trim()) {
      setErrorPago('Escribe el motivo de la anulación.')
      return
    }
    setAnulando(true)
    setErrorPago('')
    const clave = clavePago ?? crypto.randomUUID()
    setClavePago(clave)
    try {
      await api.anular(
        'pago', ultimoPago.pagoId, motivoPago.trim(), clave)
      setClavePago(null)
      setUltimoPago(null)
      setAnulandoPago(false)
      setMotivoPago('Error de cobro')
      setOk('Pago anulado. La deuda volvió a la lista.')
      await cargar(1)
    } catch (ex) {
      setErrorPago(
        ex instanceof HttpError ? ex.message : 'No pude anular el pago.',
      )
    } finally {
      setAnulando(false)
    }
  }

  if (error && deudas.length === 0 && !cargando) {
    return (
      <EstadoError
        mensaje={error}
        onReintentar={() => void cargar(1)}
      />
    )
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

      {ultimoPago && (
        <section className="tarjeta mt-4 p-4">
          <div className="fila">
            <p className="etiqueta">Último pago</p>
            <p className="num text-lg">{clp(ultimoPago.monto)}</p>
          </div>
          <p className="mt-1 text-sm text-[var(--tinta-suave)]">
            Cobraste a {ultimoPago.alias}. Si fue un error, puedes anularlo.
          </p>

          {!anulandoPago ? (
            <button
              className="boton mt-3 w-full"
              onClick={() => setAnulandoPago(true)}
            >
              Anular este pago
            </button>
          ) : (
            <>
              <CampoTexto
                id="motivo-pago"
                etiqueta="Motivo"
                valor={motivoPago}
                onValor={(valor) => {
                  setMotivoPago(valor)
                  setClavePago(null)
                }}
                placeholder="Ej: cobré dos veces"
              />
              {errorPago && (
                <p className="aviso mt-3 text-sm" role="alert">
                  {errorPago}
                </p>
              )}
              <button
                className="boton boton-oxido mt-3 w-full"
                onClick={() => void anularPago()}
                disabled={anulando || !motivoPago.trim()}
              >
                {anulando ? 'Anulando…' : 'Confirmar anulación'}
              </button>
              <button
                className="boton mt-2 w-full"
                onClick={() => {
                  setAnulandoPago(false)
                  setErrorPago('')
                }}
              >
                Cancelar
              </button>
            </>
          )}
        </section>
      )}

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
