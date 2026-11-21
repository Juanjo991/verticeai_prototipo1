import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { api } from './api'
import { Marco } from './components/Marco'
import { Clientes } from './screens/Clientes'
import { Cuentas } from './screens/Cuentas'
import { Entrar } from './screens/Entrar'
import { Inicio } from './screens/Inicio'
import { Movimientos } from './screens/Movimientos'
import { Vender } from './screens/Vender'

type Estado = 'cargando' | 'dentro' | 'fuera'

export default function App() {
  const [estado, setEstado] = useState<Estado>('cargando')

  useEffect(() => {
    api
      .sesion()
      .then(() => setEstado('dentro'))
      .catch(() => setEstado('fuera'))

    const sinSesion = () => setEstado('fuera')
    window.addEventListener('vertice-sin-sesion', sinSesion)
    return () => window.removeEventListener('vertice-sin-sesion', sinSesion)
  }, [])

  async function salir() {
    try {
      await api.salir()
    } finally {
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

  if (estado === 'fuera') {
    return <Entrar onEntrar={() => setEstado('dentro')} />
  }

  return (
    <BrowserRouter>
      <Marco>
        <Routes>
          <Route path="/" element={<Inicio onSalir={salir} />} />
          <Route path="/vender" element={<Vender />} />
          <Route path="/movimientos" element={<Movimientos />} />
          <Route path="/cuentas" element={<Cuentas onSalir={salir} />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Marco>
    </BrowserRouter>
  )
}