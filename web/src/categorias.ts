import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import type { NombreIcono } from './components/Icono'
import type { Categoria } from './types'

const GUARDADO = 'vertice.categorias'

// Los dibujos que se ofrecen al crear una categoría; la misma lista del núcleo.
export const DIBUJOS: NombreIcono[] = [
  'etiqueta', 'hoja', 'bolsa', 'transporte', 'herramientas', 'luz', 'casa',
  'megafono', 'telefono', 'comida', 'ocio', 'salud', 'ropa', 'regalo',
]

// La última lista queda en el teléfono: sin red también hay que poder anotar.
function leerGuardadas(): Categoria[] {
  try {
    return JSON.parse(localStorage.getItem(GUARDADO) ?? '[]')
  } catch {
    return []
  }
}

export function useCategorias() {
  const [categorias, setCategorias] = useState<Categoria[]>(leerGuardadas)

  const recargar = useCallback(
    () =>
      api
        .categorias()
        .then((lista) => {
          localStorage.setItem(GUARDADO, JSON.stringify(lista))
          setCategorias(lista)
        })
        .catch(() => undefined),
    [],
  )

  useEffect(() => {
    void recargar()
  }, [recargar])

  return { categorias, recargar }
}

// Un movimiento guarda el código o el nombre; el dibujo se busca por ambos.
export function dibujoDe(
  categorias: Categoria[],
  texto: string,
): NombreIcono {
  const buscado = texto.toLowerCase()
  const hallada = categorias.find(
    (c) => c.codigo === buscado || c.nombre.toLowerCase() === buscado,
  )
  return hallada?.icono ?? 'etiqueta'
}

// Cómo se manda al servidor: las conocidas por código, el resto por nombre.
export function comoGasto(c: Categoria) {
  return {
    categoria: c.codigo ?? 'otro',
    categoria_detalle: c.codigo ? undefined : c.nombre,
  }
}
