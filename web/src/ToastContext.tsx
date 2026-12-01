import { createContext, useContext, useState, type ReactNode } from 'react'
import { Icono } from './components/Icono'

interface Toast {
  id: string
  mensaje: string
  tipo: 'exito' | 'error' | 'info'
}

interface ToastContextType {
  mostrarToast: (mensaje: string, tipo: 'exito' | 'error' | 'info') => void
  toasts: Toast[]
  removerToast: (id: string) => void
}

const ToastContext = createContext<ToastContextType | null>(null)

const ICONOS: Record<Toast['tipo'], 'listo' | 'cerrar' | 'reloj'> = {
  exito: 'listo',
  error: 'cerrar',
  info: 'reloj',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const mostrarToast = (mensaje: string, tipo: 'exito' | 'error' | 'info') => {
    const id = crypto.randomUUID()
    setToasts((prev) => [...prev, { id, mensaje, tipo }])
    // Auto-eliminar después de 4 segundos
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4000)
  }

  const removerToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }

  return (
    <ToastContext.Provider value={{ mostrarToast, toasts, removerToast }}>
      {children}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`toast toast-${toast.tipo}`}
            role={toast.tipo === 'error' ? 'alert' : 'status'}
            onClick={() => removerToast(toast.id)}
          >
            <Icono
              nombre={ICONOS[toast.tipo]}
              tamano={18}
              className="toast-icon"
            />
            <p className="toast-message">{toast.mensaje}</p>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast debe usarse dentro de ToastProvider')
  }
  return ctx
}
