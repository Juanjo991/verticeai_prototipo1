import { createContext, useContext, useState, type ReactNode } from 'react'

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
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto px-4 py-3 rounded-lg shadow-lg text-sm max-w-xs animate-slide-in ${
              toast.tipo === 'exito'
                ? 'bg-green-700 text-white'
                : toast.tipo === 'error'
                ? 'bg-red-700 text-white'
                : 'bg-blue-700 text-white'
            }`}
            role="alert"
            onClick={() => removerToast(toast.id)}
          >
            {toast.mensaje}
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