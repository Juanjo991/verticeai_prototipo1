import { Component, type ReactNode } from 'react'
import { EstadoError } from './EstadoError'

// Un error al dibujar una pantalla no debe dejar la app en blanco.
export class Falla extends Component<
  { children: ReactNode },
  { fallo: boolean }
> {
  state = { fallo: false }

  static getDerivedStateFromError() {
    return { fallo: true }
  }

  render() {
    if (!this.state.fallo) return this.props.children
    return (
      <main className="tapa tapa-sin-nav grid place-items-center">
        <EstadoError
          mensaje="Esta pantalla falló. Lo que ya guardaste sigue a salvo."
          onReintentar={() => window.location.assign('/')}
        />
      </main>
    )
  }
}
