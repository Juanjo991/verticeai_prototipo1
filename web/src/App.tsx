import { useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { api, HttpError } from './api'
import { Actualizacion } from './components/Actualizacion'
import { EstadoError } from './components/EstadoError'
import { Marco } from './components/Marco'
import { Apertura } from './screens/Apertura'
import { Ajuste } from './screens/Ajuste'
import { Billetera } from './screens/Billetera'
import { Bolsillo } from './screens/Bolsillo'
import { Negocio } from './screens/Negocio'
import { ClienteDetalle } from './screens/ClienteDetalle'
import { Clientes } from './screens/Clientes'
import { Cobrar } from './screens/Cobrar'
import { ColaPendientes } from './screens/ColaPendientes'
import { Comprar } from './screens/Comprar'
import { Consumo } from './screens/Consumo'
import { Entrar } from './screens/Entrar'
import { Gasto } from './screens/Gasto'
import { Inicio } from './screens/Inicio'
import { MovimientoDetalle } from './screens/MovimientoDetalle'
import { Movimientos } from './screens/Movimientos'
import { PedidoDetalle } from './screens/PedidoDetalle'
import { PedidoForm } from './screens/PedidoForm'
import { Pedidos } from './screens/Pedidos'
import { PedidosEntregar } from './screens/PedidosEntregar'
import { Respaldo } from './screens/Respaldo'
import { Vender } from './screens/Vender'
import { VentasHistorial } from './screens/VentasHistorial'
import { Stock } from './screens/Stock'
import { Ajustes } from './screens/Ajustes'
import { setHoyNegocio } from './tiempo'
import { ToastProvider, useToast } from './ToastContext'
import { inicializarToast, procesarCola } from './offlineQueue'
import { inicializarTemaSistema, leerTema, aplicarTema } from './preferencias'

type Estado = 'cargando' | 'dentro' | 'fuera' | 'error'

// Componente interno que usa el toast
function AppConToast() {
  const { mostrarToast } = useToast()

  // Inicializar el sistema de toast global para la cola offline
  useEffect(() => {
    inicializarToast(mostrarToast)
    // Procesar cola pendiente al cargar
    procesarCola()
  }, [mostrarToast])

  // Inicializar listener para cambios en la preferencia del sistema
  useEffect(() => {
    // Aplicar tema guardado (o sistema si no hay guardado)
    aplicarTema(leerTema())
    // Configurar listener para cambios del sistema
    const limpiar = inicializarTemaSistema()
    return limpiar
  }, [])

  const [estado, setEstado] = useState<Estado>('cargando')
  const [aviso, setAviso] = useState('')
  const [errorSesion, setErrorSesion] = useState('')
  const primeraVerificacion = useRef(true)

  function verificarSesion() {
    setEstado('cargando')
    setErrorSesion('')
    api
      .sesion()
      .then((r) => {
        if (r.hoy) setHoyNegocio(r.hoy)
        setEstado('dentro')
      })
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
      setHoyNegocio('')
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
        onEntrar={(hoy) => {
          if (hoy) setHoyNegocio(hoy)
          setAviso('')
          setEstado('dentro')
          // Si quedaron pendientes por sesión vencida, se reenvían al entrar.
          void procesarCola()
        }}
      />
    )
  }

  return (
    <BrowserRouter>
      <Actualizacion />
      <Marco>
        <Routes>
          <Route path="/" element={<Inicio />} />
          <Route path="/vender" element={<Vender />} />
          <Route path="/consumo" element={<Consumo />} />
          <Route
            path="/registrar"
            element={<Navigate to="/billeteras/empresa" replace />}
          />
          <Route path="/comprar" element={<Comprar />} />
          <Route path="/gasto" element={<Gasto />} />
          <Route path="/ajuste" element={<Ajuste />} />
          <Route path="/movimientos" element={<Movimientos />} />
          <Route path="/movimientos/:tipo/:id" element={<MovimientoDetalle />} />
          <Route path="/stock" element={<Stock />} />
          <Route path="/pedidos" element={<Pedidos />} />
          <Route path="/pedidos/entregar" element={<PedidosEntregar />} />
          <Route path="/pedidos/nuevo" element={<PedidoForm />} />
          <Route path="/pedidos/:id/editar" element={<PedidoForm />} />
          <Route path="/pedidos/:id" element={<PedidoDetalle />} />
          <Route path="/billeteras/empresa" element={<Negocio />} />
          <Route path="/billeteras/bolsillo" element={<Bolsillo />} />
          <Route path="/billeteras/:cuenta" element={<Billetera />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/clientes/:id" element={<ClienteDetalle />} />
          <Route path="/cobrar" element={<Cobrar />} />
          <Route path="/ventas/historial" element={<VentasHistorial />} />
          <Route path="/apertura" element={<Apertura />} />
          <Route path="/ajustes" element={<Ajustes onSalir={salir} />} />
          <Route path="/respaldo" element={<Respaldo />} />
          <Route path="/pendientes" element={<ColaPendientes />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Marco>
    </BrowserRouter>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <AppConToast />
    </ToastProvider>
  )
}