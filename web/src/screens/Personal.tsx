import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, HttpError } from '../api'
import {
  Advertencias,
  CampoNumero,
  CampoTexto,
  SelectorFecha,
} from '../components/Campo'
import { ChipSelector } from '../components/ChipSelector'
import { Icono } from '../components/Icono'
import { clp } from '../formato'
import { getHoyNegocio } from '../tiempo'
import type { MovimientoCreado } from '../types'
import { ejecutarEscritura } from '../offlineQueue'

const GASTOS = [
  { valor: 'comida', etiqueta: 'Comida' },
  { valor: 'ocio', etiqueta: 'Ocio' },
  { valor: 'salud', etiqueta: 'Salud' },
  { valor: 'ropa', etiqueta: 'Ropa' },
  { valor: 'otro', etiqueta: 'Otro' },
]

const INGRESOS = [
  { valor: 'trabajo', etiqueta: 'Trabajo' },
  { valor: 'regalo', etiqueta: 'Regalo' },
  { valor: 'otro', etiqueta: 'Otro' },
]

export function Personal() {
  const [params] = useSearchParams()
  const inicial = params.get('tipo') === 'ingreso' ? 'ingreso' : 'gasto'
  const [tipo, setTipo] = useState<'gasto' | 'ingreso'>(inicial)
  const [categoria, setCategoria] = useState(
    inicial === 'gasto' ? 'comida' : 'trabajo',
  )
  const [categoriaNombre, setCategoriaNombre] = useState('')
  const [montoTexto, setMontoTexto] = useState('')
  const [nota, setNota] = useState('')
  const [fecha, setFecha] = useState(getHoyNegocio())
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [claveOperacion, setClaveOperacion] = useState<string | null>(null)
  const [resultado, setResultado] = useState<MovimientoCreado | null>(null)

  const montoNumero = Number(montoTexto) || 0
  const categorias = tipo === 'gasto' ? GASTOS : INGRESOS
  const nombreCategoria = categoria === 'otro'
    ? categoriaNombre.trim() || 'Otro'
    : categorias.find((c) => c.valor === categoria)?.etiqueta ?? categoria

  function cambiarTipo(nuevo: 'gasto' | 'ingreso') {
    setTipo(nuevo)
    setCategoria(nuevo === 'gasto' ? 'comida' : 'trabajo')
    setCategoriaNombre('')
    setClaveOperacion(null)
  }

  async function guardar() {
    if (!Number.isInteger(montoNumero) || montoNumero <= 0) {
      setError('Escribe un monto mayor que cero.')
      return
    }
    if (categoria === 'otro' && !categoriaNombre.trim()) {
      setError('Escribe el nombre de la categoría.')
      document.getElementById('personal-categoria-nombre')?.focus()
      return
    }
    setGuardando(true)
    setError('')
    const clave = claveOperacion ?? crypto.randomUUID()
    setClaveOperacion(clave)

    const esGasto = tipo === 'gasto'
    const ruta = esGasto ? '/api/v1/personal/gastos' : '/api/v1/personal/ingresos'

    if (esGasto) {
      const cuerpo = {
        categoria,
        categoria_detalle: categoria === 'otro' ? categoriaNombre.trim() : undefined,
        monto_clp: montoNumero,
        fecha,
        nota: nota.trim() || undefined,
      }

      await ejecutarEscritura<MovimientoCreado>(
        () => api.crearGastoPersonal(cuerpo, clave),
        {
          metodo: 'POST',
          ruta,
          cuerpo,
          claveIdempotencia: clave,
          onExito: (r) => {
            setClaveOperacion(null)
            setResultado(r)
          },
          onError: (ex) => {
            setError(ex instanceof HttpError ? ex.message : 'No pude guardar el movimiento.')
          },
        }
      )
    } else {
      const cuerpo = {
        tipo: categoria,
        categoria_detalle: categoria === 'otro' ? categoriaNombre.trim() : undefined,
        monto_clp: montoNumero,
        fecha,
        nota: nota.trim() || undefined,
      }

      await ejecutarEscritura<MovimientoCreado>(
        () => api.crearIngreso(cuerpo, clave),
        {
          metodo: 'POST',
          ruta,
          cuerpo,
          claveIdempotencia: clave,
          onExito: (r) => {
            setClaveOperacion(null)
            setResultado(r)
          },
          onError: (ex) => {
            setError(ex instanceof HttpError ? ex.message : 'No pude guardar el movimiento.')
          },
        }
      )
    }

    setGuardando(false)
  }

  function otro() {
    setResultado(null)
    setCategoriaNombre('')
    setMontoTexto('')
    setNota('')
    setFecha(getHoyNegocio())
    setError('')
    setClaveOperacion(null)
  }

  if (resultado) {
    return (
      <div className="aparece pb-10">
        <header className="fila">
          <Link
            to="/billeteras/bolsillo"
            className="boton flex items-center gap-2 px-3"
            aria-label="Volver al bolsillo"
          >
            <Icono nombre="atras" tamano={18} />
            Bolsillo
          </Link>
          <p className="etiqueta">
            {tipo === 'gasto' ? 'Gasto guardado' : 'Ingreso guardado'}
          </p>
        </header>

        <div className="mt-10">
          <p className="etiqueta">{nombreCategoria}</p>
          <h1 className="titulo mt-2 text-[3rem]">{clp(montoNumero)}</h1>
          <p className="mt-2 text-[var(--tinta-suave)]">
            {tipo === 'gasto'
              ? 'Salió de tu bolsillo.'
              : 'Entró a tu bolsillo.'}
          </p>
        </div>

        <Advertencias items={resultado.advertencias} />

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            className="boton boton-primario flex items-center justify-center"
            onClick={otro}
          >
            Otro
          </button>
          <Link to="/billeteras/bolsillo" className="boton flex items-center justify-center">
            Bolsillo
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="aparece pb-10">
      <header className="fila">
        <Link
          to="/billeteras/bolsillo"
          className="boton flex items-center gap-2 px-3"
          aria-label="Volver al bolsillo"
        >
          <Icono nombre="atras" tamano={18} />
          Bolsillo
        </Link>
        <p className="etiqueta">Personal</p>
      </header>

      <h1 className="titulo mt-6 text-3xl">Tu bolsillo</h1>
      <p className="mt-2 text-sm text-[var(--tinta-suave)]">
        Esto no toca la caja del negocio. Es plata tuya.
      </p>

      <div className="mt-5 flex gap-2">
        <ChipSelector<'gasto' | 'ingreso'>
          items={[
            { value: 'gasto', label: 'Gasto' },
            { value: 'ingreso', label: 'Ingreso' },
          ]}
          selected={tipo}
          onSelect={(valor) => cambiarTipo(valor)}
        />
      </div>

      <p className="etiqueta mt-5 mb-2">Categoría</p>
      <ChipSelector
        items={categorias.map((c) => ({
          value: c.valor,
          label: c.etiqueta,
        }))}
        selected={categoria}
        onSelect={(valor) => {
          setCategoria(valor)
          setClaveOperacion(null)
        }}
      />

      {categoria === 'otro' && (
        <CampoTexto
          id="personal-categoria-nombre"
          etiqueta="Nombre de la categoría"
          valor={categoriaNombre}
          onValor={(valor) => {
            setCategoriaNombre(valor)
            setClaveOperacion(null)
          }}
          placeholder="Ej: once, regalo, devolución"
          ayuda="Así aparece en tu historial y en la composición del mes."
        />
      )}

      <CampoNumero
        id="personal-monto"
        etiqueta="Monto"
        valor={montoTexto}
        onValor={(valor) => {
          setMontoTexto(valor)
          setClaveOperacion(null)
        }}
        placeholder="Ej: 5000"
      />

      <SelectorFecha
        valor={fecha}
        onCambio={(nueva) => {
          setFecha(nueva)
          setClaveOperacion(null)
        }}
      />

      <CampoTexto
        id="personal-nota"
        etiqueta="Nota (opcional)"
        valor={nota}
        onValor={(valor) => {
          setNota(valor)
          setClaveOperacion(null)
        }}
        placeholder="Ej: once con los chicos"
        multilinea
      />

      {error && (
        <p className="aviso mt-4 text-sm" role="alert">
          {error}
        </p>
      )}

      <button
        className={`boton ${tipo === 'gasto' ? 'boton-oxido' : 'boton-verde'} mt-6 w-full text-lg`}
        onClick={() => void guardar()}
        disabled={guardando}
      >
        {guardando
          ? 'Guardando…'
          : `${tipo === 'gasto' ? 'Guardar gasto' : 'Guardar ingreso'} · ${clp(montoNumero)}`}
      </button>
    </div>
  )
}
