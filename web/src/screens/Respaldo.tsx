import { useCallback, useEffect, useState } from 'react'
import { api, HttpError, urlApi } from '../api'
import { BotonVolver } from '../navegacion'
import { Icono } from '../components/Icono'
import type {
  RespaldoArchivo,
  RespaldoDispositivo,
  RespaldoEstado,
} from '../types'

function mensajeDe(ex: unknown, defecto: string): string {
  return ex instanceof HttpError ? ex.message : defecto
}

function fechaHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('es-CL', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso))
}

function tamano(bytes: number): string {
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

// Respaldo y conexión con Google Drive. Es una pantalla de administración:
// se entra desde Ajustes, no desde la nav inferior.
export function Respaldo() {
  const [estado, setEstado] = useState<RespaldoEstado | null>(null)
  const [archivos, setArchivos] = useState<RespaldoArchivo[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [guardandoCred, setGuardandoCred] = useState(false)

  const [dispositivo, setDispositivo] = useState<RespaldoDispositivo | null>(
    null,
  )
  const [intervalo, setIntervalo] = useState(5)
  const [respaldando, setRespaldando] = useState(false)
  const [desconectando, setDesconectando] = useState(false)

  const consultar = useCallback(
    () => Promise.all([api.respaldo(), api.respaldoLista()]),
    [],
  )

  const aplicar = useCallback(
    ([resumen, lista]: [RespaldoEstado, { respaldos: RespaldoArchivo[] }]) => {
      setEstado(resumen)
      setArchivos(lista.respaldos)
      if (!resumen.google.conectado) {
        setClientId((actual) => actual || resumen.google.cliente_id || '')
      }
      setError('')
    },
    [],
  )

  const cargar = useCallback(async () => {
    try {
      aplicar(await consultar())
    } catch (ex) {
      setError(mensajeDe(ex, 'No pude leer el estado de los respaldos.'))
    } finally {
      setCargando(false)
    }
  }, [aplicar, consultar])

  useEffect(() => {
    let activo = true
    consultar()
      .then((datos) => {
        if (activo) aplicar(datos)
      })
      .catch((ex) => {
        if (activo) {
          setError(mensajeDe(ex, 'No pude leer el estado de los respaldos.'))
        }
      })
      .finally(() => {
        if (activo) setCargando(false)
      })
    return () => {
      activo = false
    }
  }, [aplicar, consultar])

  // Mientras hay un código de dispositivo, se consulta a Google cada
  // `intervalo` segundos. Al conectar, el estado se recarga solo.
  useEffect(() => {
    if (!dispositivo) return
    let cancelado = false
    const temporizador = window.setInterval(() => {
      void (async () => {
        try {
          const resultado = await api.verificarGoogle(dispositivo.id)
          if (cancelado) return
          if (resultado.intervalo && resultado.intervalo !== intervalo) {
            setIntervalo(resultado.intervalo)
          }
          if (resultado.estado === 'conectado') {
            setDispositivo(null)
            setOk(
              resultado.cuenta
                ? `Conectado como ${resultado.cuenta}.`
                : 'Cuenta de Google conectada.',
            )
            await cargar()
          } else if (resultado.estado === 'rechazado') {
            setDispositivo(null)
            setError('Rechazaste el permiso en Google. Puedes intentarlo de nuevo.')
          } else if (resultado.estado === 'expirado') {
            setDispositivo(null)
            setError('El código expiró. Genera uno nuevo.')
          }
        } catch (ex) {
          if (cancelado) return
          setDispositivo(null)
          setError(mensajeDe(ex, 'No pude comprobar la conexión con Google.'))
        }
      })()
    }, Math.max(5, intervalo) * 1000)
    return () => {
      cancelado = true
      window.clearInterval(temporizador)
    }
  }, [dispositivo, intervalo, cargar])

  function limpiar() {
    setError('')
    setOk('')
  }

  async function guardarCredenciales() {
    if (!clientId.trim() || !clientSecret.trim()) {
      setError('Completa el ID y el secreto del cliente de Google.')
      return
    }
    setGuardandoCred(true)
    limpiar()
    try {
      await api.guardarCredencialesGoogle(clientId.trim(), clientSecret.trim())
      setClientSecret('')
      setOk('Datos guardados. Ahora conecta tu cuenta de Google.')
      await cargar()
    } catch (ex) {
      setError(mensajeDe(ex, 'No pude guardar los datos del cliente.'))
    } finally {
      setGuardandoCred(false)
    }
  }

  async function conectar() {
    limpiar()
    try {
      const datos = await api.iniciarGoogle()
      setDispositivo(datos)
      setIntervalo(datos.intervalo)
    } catch (ex) {
      setError(mensajeDe(ex, 'No pude empezar la conexión con Google.'))
    }
  }

  async function respaldarAhora() {
    setRespaldando(true)
    limpiar()
    try {
      const resultado = await api.respaldarAhora()
      if (resultado.subida?.ok) {
        setOk(
          `Respaldo creado y subido a Drive (${resultado.subida.nombre ?? 'copia'}).`,
        )
      } else if (resultado.subida && !resultado.subida.ok) {
        setError(
          `El respaldo local quedó guardado, pero la subida falló: ${
            resultado.subida.error ?? 'sin detalle'
          }`,
        )
      } else {
        setOk('Respaldo local creado y verificado.')
      }
      await cargar()
    } catch (ex) {
      setError(mensajeDe(ex, 'No pude crear el respaldo.'))
    } finally {
      setRespaldando(false)
    }
  }

  async function desconectar() {
    if (
      !window.confirm(
        'Se borran las credenciales de Google de este servidor. Las copias que ya están en Drive no se tocan. ¿Desconectar?',
      )
    ) {
      return
    }
    setDesconectando(true)
    limpiar()
    try {
      await api.desconectarGoogle()
      setClientId('')
      setOk('Cuenta de Google desconectada.')
      await cargar()
    } catch (ex) {
      setError(mensajeDe(ex, 'No pude desconectar la cuenta.'))
    } finally {
      setDesconectando(false)
    }
  }

  const google = estado?.google
  const local = estado?.local

  return (
    <div className="aparece pb-10">
      <BotonVolver etiqueta="Ajustes" />

      <header className="mt-4">
        <p className="etiqueta">Administración</p>
        <h1 className="text-h2 mt-1">Respaldo</h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Copias de seguridad de la base. Una copia local se hace sola cada
          cierto tiempo; si conectas Google Drive, además se sube a tu cuenta.
        </p>
      </header>

      {error && (
        <p className="aviso mt-4 text-sm" role="alert">
          {error}
        </p>
      )}
      {ok && (
        <p
          className="mt-4 text-sm font-semibold text-[var(--signal)]"
          role="status"
        >
          {ok}
        </p>
      )}

      <section className="card mt-6 p-4">
        <div className="fila items-center justify-between">
          <h2 className="text-h3">Copia local</h2>
          <Icono nombre="nube" tamano={22} className="text-[var(--ink-faint)]" />
        </div>

        {cargando ? (
          <p className="etiqueta mt-3">Leyendo respaldos…</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              {local && local.disponibles > 0
                ? `${local.disponibles} copia(s) guardada(s). La más reciente: ${fechaHora(local.ultimo?.fecha)}. Se conservan ${local.retencion_dias} días.`
                : 'Todavía no hay copias programadas. Puedes crear la primera ahora.'}
            </p>

            <button
              type="button"
              className="btn btn-primary btn-lg mt-4 w-full"
              onClick={() => void respaldarAhora()}
              disabled={respaldando}
            >
              {respaldando ? 'Respaldando…' : 'Respaldar ahora'}
            </button>

            {archivos.length > 0 && (
              <ul className="mt-4 divide-y divide-[var(--border)]">
                {archivos.slice(0, 5).map((archivo) => (
                  <li
                    key={archivo.nombre}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-mono-sm truncate">{archivo.nombre}</p>
                      <p className="text-micro mt-0.5 text-[var(--ink-muted)]">
                        {fechaHora(archivo.fecha)} · {tamano(archivo.bytes)}
                      </p>
                    </div>
                    <a
                      className="btn btn-sm btn-outline shrink-0"
                      href={urlApi(
                        `/respaldo/descargar/${encodeURIComponent(archivo.nombre)}`,
                      )}
                      download={archivo.nombre}
                    >
                      Descargar
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      <section className="card mt-4 p-4">
        <div className="fila items-center justify-between">
          <h2 className="text-h3">Google Drive</h2>
          <Icono nombre="nube" tamano={22} className="text-[var(--ink-faint)]" />
        </div>

        {cargando || !google ? (
          <p className="etiqueta mt-3">Leyendo estado…</p>
        ) : google.conectado ? (
          <>
            <p className="mt-2 text-sm">
              Conectado como{' '}
              <span className="font-semibold">
                {google.cuenta ?? 'una cuenta de Google'}
              </span>
              .
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {google.ultima_subida
                ? `Última subida: ${fechaHora(google.ultima_subida)}.`
                : 'Todavía no se ha subido ninguna copia.'}
            </p>
            <button
              type="button"
              className="btn btn-md btn-outline mt-4 w-full"
              onClick={() => void desconectar()}
              disabled={desconectando}
            >
              {desconectando ? 'Desconectando…' : 'Desconectar Google Drive'}
            </button>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Para subir las copias a tu Drive, pega el ID y el secreto del
              cliente OAuth de Google. Se guardan solo en este servidor, nunca
              dentro de la base.
            </p>

            <details className="mt-3 rounded-[var(--radius-card)] border border-[var(--border)] p-3">
              <summary className="cursor-pointer text-sm font-semibold">
                Cómo obtener el ID y el secreto
              </summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[var(--ink-muted)]">
                <li>
                  En Google Cloud Console, crea un proyecto y habilita la
                  <span className="font-semibold"> Google Drive API</span>.
                </li>
                <li>
                  Configura la pantalla de consentimiento (tipo externo) y
                  agrega tu correo como usuario de prueba.
                </li>
                <li>
                  Crea credenciales → ID de cliente OAuth → tipo
                  <span className="font-semibold">
                    {' '}
                    TV y dispositivos de entrada limitada
                  </span>
                  .
                </li>
                <li>Copia el ID y el secreto que te muestra Google.</li>
              </ol>
              <a
                className="mt-2 inline-block text-sm font-semibold underline"
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noreferrer"
              >
                Abrir Google Cloud Console
              </a>
            </details>

            <label htmlFor="google-id" className="etiqueta mt-4 mb-2 block">
              ID del cliente
            </label>
            <input
              id="google-id"
              type="text"
              autoComplete="off"
              spellCheck={false}
              className="input"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value)
                limpiar()
              }}
              placeholder="1234567890-abc.apps.googleusercontent.com"
            />

            <label htmlFor="google-secreto" className="etiqueta mt-3 mb-2 block">
              Secreto del cliente
            </label>
            <input
              id="google-secreto"
              type="password"
              autoComplete="off"
              className="input"
              value={clientSecret}
              onChange={(e) => {
                setClientSecret(e.target.value)
                limpiar()
              }}
              placeholder={google.hay_secreto ? 'Guardado (escribe para cambiarlo)' : 'GOCSPX-…'}
            />

            <button
              type="button"
              className="btn btn-md btn-outline mt-4 w-full"
              onClick={() => void guardarCredenciales()}
              disabled={guardandoCred}
            >
              {guardandoCred ? 'Guardando…' : 'Guardar datos del cliente'}
            </button>

            {google.cliente_configurado && (
              <button
                type="button"
                className="btn btn-primary btn-lg mt-3 w-full"
                onClick={() => void conectar()}
                disabled={Boolean(dispositivo)}
              >
                {dispositivo ? 'Esperando autorización…' : 'Conectar con Google'}
              </button>
            )}

            {dispositivo && (
              <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                <p className="text-sm">
                  Abre{' '}
                  <a
                    className="font-semibold underline"
                    href={dispositivo.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {dispositivo.url}
                  </a>{' '}
                  e ingresa este código:
                </p>
                <p className="text-mono-lg mt-3 text-center tracking-[0.2em]">
                  {dispositivo.codigo}
                </p>
                <p className="text-micro mt-2 text-center text-[var(--ink-muted)]">
                  Esta pantalla se actualiza sola cuando autorizas la cuenta.
                </p>
              </div>
            )}
          </>
        )}
      </section>

      <section className="mt-6 border-t border-[var(--border)] pt-4">
        <h2 className="text-h3">Restaurar</h2>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Para volver a una copia: descárgala o usa el archivo del servidor, y
          sigue los pasos del README (detener el servidor, mover la base actual
          a un lado y poner la copia en su lugar). Nunca borres la base actual
          antes de probar la copia.
        </p>
      </section>
    </div>
  )
}
