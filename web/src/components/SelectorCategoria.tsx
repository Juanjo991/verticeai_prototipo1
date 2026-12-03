import { useState } from 'react'
import { api, HttpError } from '../api'
import { DIBUJOS, useCategorias } from '../categorias'
import type { Categoria } from '../types'
import { CampoTexto } from './Campo'
import { Icono, type NombreIcono } from './Icono'

export function SelectorCategoria({
  ambito,
  elegida,
  onElegir,
}: {
  ambito: Categoria['ambito']
  elegida: Categoria | null
  onElegir: (c: Categoria | null) => void
}) {
  const { categorias, recargar } = useCategorias()
  const [modo, setModo] = useState<'elegir' | 'crear' | 'quitar'>('elegir')
  const [nombre, setNombre] = useState('')
  const [icono, setIcono] = useState<NombreIcono>('etiqueta')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const propias = categorias.filter((c) => c.ambito === ambito)

  async function cambiar(accion: () => Promise<unknown>) {
    setOcupado(true)
    setError('')
    try {
      await accion()
      await recargar()
      return true
    } catch (ex) {
      setError(ex instanceof HttpError ? ex.message : 'No pude guardar.')
      return false
    } finally {
      setOcupado(false)
    }
  }

  async function crear() {
    const limpio = nombre.trim()
    if (!limpio) {
      setError('Escribe el nombre.')
      return
    }
    let id = 0
    const ok = await cambiar(async () => {
      const r = await api.crearCategoria(
        { ambito, nombre: limpio, icono },
        crypto.randomUUID(),
      )
      id = r.id
    })
    if (!ok) return
    onElegir({ id, ambito, codigo: null, nombre: limpio, icono })
    setNombre('')
    setModo('elegir')
  }

  async function quitar(c: Categoria) {
    const ok = await cambiar(() =>
      api.archivarCategoria(c.id, crypto.randomUUID()),
    )
    if (ok && elegida?.id === c.id) onElegir(null)
  }

  return (
    <fieldset className="mt-5">
      <legend className="etiqueta mb-2">
        {modo === 'quitar' ? 'Toca la que quieras quitar' : 'Categoría'}
      </legend>
      <div className="grilla-categorias">
        {propias.map((c) => (
          <button
            key={c.id}
            type="button"
            className="categoria"
            data-quitar={modo === 'quitar' || undefined}
            aria-pressed={modo !== 'quitar' && elegida?.id === c.id}
            aria-label={modo === 'quitar' ? `Quitar ${c.nombre}` : undefined}
            disabled={ocupado}
            onClick={() => (modo === 'quitar' ? void quitar(c) : onElegir(c))}
          >
            <Icono nombre={modo === 'quitar' ? 'cerrar' : c.icono} tamano={26} />
            <span>{c.nombre}</span>
          </button>
        ))}
        <button
          type="button"
          className="categoria categoria-nueva"
          aria-expanded={modo === 'crear'}
          onClick={() => setModo(modo === 'crear' ? 'elegir' : 'crear')}
        >
          <Icono nombre="mas" tamano={26} />
          <span>Nueva</span>
        </button>
      </div>

      <button
        type="button"
        className="mt-1 inline-flex min-h-11 items-center text-sm underline underline-offset-4"
        onClick={() => setModo(modo === 'quitar' ? 'elegir' : 'quitar')}
      >
        {modo === 'quitar' ? 'Listo' : 'Quitar categorías'}
      </button>
      {modo === 'quitar' && (
        <p className="text-xs tinta-suave">
          Los gastos ya anotados no cambian.
        </p>
      )}

      {modo === 'crear' && (
        <div className="card mt-2 p-3">
          <CampoTexto
            id={`categoria-nueva-${ambito}`}
            etiqueta="Nombre"
            valor={nombre}
            onValor={(v) => setNombre(v.slice(0, 40))}
            placeholder="Ej: papelillos"
            autoFocus
          />
          <p className="etiqueta mt-3 mb-2">Dibujo</p>
          <div className="grid grid-cols-5 gap-2">
            {DIBUJOS.map((d) => (
              <button
                key={d}
                type="button"
                className="categoria categoria-dibujo"
                aria-label={d}
                aria-pressed={icono === d}
                onClick={() => setIcono(d)}
              >
                <Icono nombre={d} tamano={22} />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-md mt-3 w-full"
            disabled={ocupado}
            onClick={() => void crear()}
          >
            Crear categoría
          </button>
        </div>
      )}

      {error && (
        <p className="aviso mt-2 text-sm" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  )
}
