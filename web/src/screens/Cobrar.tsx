import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, HttpError } from '../api'
import { CampoTexto } from '../components/Campo'
import { EstadoError } from '../components/EstadoError'
import { Icono } from '../components/Icono'
import { useRefrescarAlVolver } from '../hooks/useRefrescarAlVolver'
import { BotonVolver } from '../navegacion'
import { clp, fechaCorta } from '../formato'
import type { Deuda } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

type GrupoDeuda = {
  clave: string
  alias: string
  total: number
  ventas: Deuda[]
}

function agrupar(deudas: Deuda[]): GrupoDeuda[] {
  const grupos = new Map<string, GrupoDeuda>()
  for (const deuda of deudas) {
    const clave = deuda.persona_id != null
      ? String(deuda.persona_id)
      : `sin-${deuda.venta_id}`
    const grupo = grupos.get(clave) ?? {
      clave,
      alias: deuda.alias || 'Anónimo',
      total: 0,
      ventas: [],
    }
    grupo.total += deuda.saldo
    grupo.ventas.push(deuda)
    grupos.set(clave, grupo)
  }
  return [...grupos.values()]
}

export function Cobrar() {
  const [params] = useSearchParams()
  const personaFiltro = Number(params.get('persona')) || undefined
  const [deudas, setDeudas] = useState<Deuda[]>([])
  const [pagina, setPagina] = useState(1)
  const [paginas, setPaginas] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalDeuda, setTotalDeuda] = useState(0)
  const [seleccionada, setSeleccionada] = useState<Deuda | null>(null)
  const [abiertos, setAbiertos] = useState<string[]>([])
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
      const r = await api.deudas(paginaNueva, personaFiltro)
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
  }, [personaFiltro])

  useRefrescarAlVolver(() => {
    if (!seleccionada) void cargar(1)
  })

  function alternar(clave: string) {
    setAbiertos((antes) =>
      antes.includes(clave)
        ? antes.filter((item) => item !== clave)
        : [...antes, clave],
    )
  }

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

    const cuerpo = { monto_clp: valor, medio }

    await ejecutarEscritura<{ pago_id: number }>(
      () => api.registrarPago(deuda.venta_id, cuerpo, clave),
      {
        metodo: 'POST',
        ruta: `/api/v1/ventas/${deuda.venta_id}/pagos`,
        cuerpo,
        claveIdempotencia: clave,
        onExito: (r) => {
          setClaveOperacion(null)
          setUltimoPago({
            pagoId: r.pago_id,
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
          void cargar(1)
        },
        onError: (ex) => {
          setError(ex instanceof HttpError ? ex.message : 'No pude registrar el pago.')
        },
      }
    )

    setEnviando(false)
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

    await ejecutarEscritura<unknown>(
      () => api.anular('pago', ultimoPago.pagoId, motivoPago.trim(), clave),
      {
        metodo: 'POST',
        ruta: `/api/v1/movimientos/pago/${ultimoPago.pagoId}/anular`,
        cuerpo: { motivo: motivoPago.trim() },
        claveIdempotencia: clave,
        onExito: () => {
          setClavePago(null)
          setUltimoPago(null)
          setAnulandoPago(false)
          setMotivoPago('Error de cobro')
          setOk('Pago anulado. La deuda volvió a la lista.')
          void cargar(1)
        },
        onError: (ex) => {
          setErrorPago(ex instanceof HttpError ? ex.message : 'No pude anular el pago.')
        },
      }
    )

    setAnulando(false)
  }

  if (error && deudas.length === 0 && !cargando) {
    return (
      <EstadoError
        mensaje={error}
        onReintentar={() => void cargar(1)}
      />
    )
  }

  const grupos = agrupar(deudas)

  return (
    <div className="aparece">
      <header className="fila">
        <BotonVolver />
        <p className="etiqueta">Cobrar</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Lo que te deben.</h1>
      <p className="num mt-2 text-[2.2rem] leading-none">{clp(totalDeuda)}</p>
      <p className="mt-1 text-sm text-[var(--tinta-suave)]">
        {grupos.length} {grupos.length === 1 ? 'cliente' : 'clientes'} ·{' '}
        {total} {total === 1 ? 'venta fiada' : 'ventas fiadas'}.
      </p>
      <p className="mt-1 text-xs text-[var(--tinta-suave)]">
        Ventas fiadas que no se han cobrado.
      </p>
      {personaFiltro && deudas[0] && (
        <p className="mt-2 text-xs font-semibold text-[var(--tinta-suave)]">
          Solo las ventas de {deudas[0].alias || 'este cliente'}.
        </p>
      )}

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
            <ul className="mt-6 space-y-2">
              {grupos.map((g) => {
                const abierto = abiertos.includes(g.clave)
                return (
                  <li key={g.clave} className="dato-card">
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => alternar(g.clave)}
                      aria-expanded={abierto}
                      aria-controls={`ventas-${g.clave}`}
                    >
                      <span className="flex items-start justify-between gap-3">
                        <span>
                          <span className="block font-semibold">{g.alias}</span>
                          <span className="text-xs text-[var(--tinta-suave)]">
                            {g.ventas.length}{' '}
                            {g.ventas.length === 1
                              ? 'venta fiada'
                              : 'ventas fiadas'}
                          </span>
                        </span>
                        <span className="num shrink-0 text-lg">
                          {clp(g.total)}
                        </span>
                      </span>
                      <span className="mt-2 flex items-center justify-end gap-1 text-xs font-semibold">
                        {abierto ? 'Ocultar' : 'Ver ventas'}
                        <Icono
                          nombre="flecha"
                          tamano={16}
                          className={abierto ? 'rotate-90' : ''}
                        />
                      </span>
                    </button>

                    {abierto && (
                      <div
                        id={`ventas-${g.clave}`}
                        className="mt-3 border-t border-[var(--linea)]"
                      >
                        {g.ventas.map((d) => (
                          <div
                            key={d.venta_id}
                            className="border-b border-[var(--linea)] py-2 last:border-b-0"
                          >
                            <p className="text-xs text-[var(--tinta-suave)]">
                              Venta del {fechaCorta(d.fecha)}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="num text-sm">
                                {clp(d.saldo)}
                              </span>
                              <button
                                type="button"
                                className="boton px-3 text-sm"
                                onClick={() => elegir(d)}
                              >
                                Cobrar
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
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
