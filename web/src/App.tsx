import { useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { api, HttpError } from './api'
import { EstadoError } from './components/EstadoError'
import { Marco } from './components/Marco'
import { Apertura } from './screens/Apertura'
import { Ajuste } from './screens/Ajuste'
import { Clientes } from './screens/Clientes'
import { Cobrar } from './screens/Cobrar'
import { Comprar } from './screens/Comprar'
import { Cuentas } from './screens/Cuentas'
import { Entrar } from './screens/Entrar'
import { Gasto } from './screens/Gasto'
import { Inicio } from './screens/Inicio'
import { MovimientoDetalle } from './screens/MovimientoDetalle'
import { Movimientos } from './screens/Movimientos'
import { PedidoDetalle } from './screens/PedidoDetalle'
import { PedidoForm } from './screens/PedidoForm'
import { Pedidos } from './screens/Pedidos'
import { Registrar } from './screens/Registrar'
import { Vender } from './screens/Vender'

type Estado = 'cargando' | 'dentro' | 'fuera' | 'error'

export default function App() {
  const [estado, setEstado] = useState<Estado>('cargando')
  const [aviso, setAviso] = useState('')
  const [errorSesion, setErrorSesion] = useState('')
  const primeraVerificacion = useRef(true)

  function verificarSesion() {
    setEstado('cargando')
    setErrorSesion('')
    api
      .sesion()
      .then(() => setEstado('dentro'))
      .catch((ex) => {
        if (ex instanceof HttpError && ex.status === 401) {
          setEstado('fuera')
          return
        }
        setErrorSesion(
          ex instanceof HttpError
            ? ex.message
            : 'No pude conectar con el servidor.',
        )
        setEstado('error')
      })
      .finally(() => {
        primeraVerificacion.current = false
      })
  }

  useEffect(() => {
    verificarSesion()

    const sinSesion = () => {
      if (primeraVerificacion.current) return
      setAviso('Tu sesión expiró. Vuelve a entrar.')
      setEstado('fuera')
    }
    window.addEventListener('vertice-sin-sesion', sinSesion)
    return () => window.removeEventListener('vertice-sin-sesion', sinSesion)
  }, [])

  async function salir() {
    try {
      await api.salir()
    } finally {
      setAviso('')
      setEstado('fuera')
    }
  }

  if (estado === 'cargando') {
    return (
      <main className="tapa tapa-sin-nav grid place-items-center">
        <p className="etiqueta">Cargando Vértice…</p>
      </main>
    )
  }

  if (estado === 'error') {
    return (
      <main className="tapa tapa-sin-nav grid place-items-center">
        <EstadoError
          mensaje={errorSesion || 'No pude conectar con el servidor.'}
          onReintentar={verificarSesion}
        />
      </main>
    )
  }

  if (estado === 'fuera') {
    return (
      <Entrar
        aviso={aviso}
        onEntrar={() => {
          setAviso('')
          setEstado('dentro')
        }}
      />
    )
  }

  return (
    <BrowserRouter>
      <Marco>
        <Routes>
          <Route path="/" element={<Inicio onSalir={salir} />} />
          <Route path="/vender" element={<Vender />} />
          <Route path="/registrar" element={<Registrar />} />
          <Route path="/comprar" element={<Comprar />} />
          <Route path="/gasto" element={<Gasto />} />
          <Route path="/ajuste" element={<Ajuste />} />
          <Route path="/movimientos" element={<Movimientos />} />
          <Route path="/movimientos/:tipo/:id" element={<MovimientoDetalle />} />
          <Route path="/pedidos" element={<Pedidos />} />
          <Route path="/pedidos/nuevo" element={<PedidoForm />} />
          <Route path="/pedidos/:id/editar" element={<PedidoForm />} />
          <Route path="/pedidos/:id" element={<PedidoDetalle />} />
          <Route path="/cuentas" element={<Cuentas onSalir={salir} />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/cobrar" element={<Cobrar />} />
          <Route path="/apertura" element={<Apertura />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Marco>
    </BrowserRouter>
  )
}