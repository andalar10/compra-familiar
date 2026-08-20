import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'

export default function Login() {
  const { signInWithGoogle, signInWithPasskey } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handlePasskey = async () => {
    setBusy(true)
    setError(null)
    const { error } = await signInWithPasskey()
    if (error) {
      console.error('Error iniciando sesión con passkey:', error)
      setError('No se pudo iniciar sesión con huella/passkey. Prueba con Google.')
    }
    setBusy(false)
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo">🛒</div>
        <h1>Compra Familiar</h1>
        <p className="muted">Organiza la lista de la compra con tu familia</p>

        <button className="btn btn-google" onClick={signInWithGoogle} disabled={busy}>
          <span className="g-icon">G</span> Continuar con Google
        </button>

        <button className="btn btn-passkey" onClick={handlePasskey} disabled={busy}>
          👆 Entrar con huella / passkey
        </button>

        {error && <p className="error">{error}</p>}

        <p className="hint">
          La primera vez, entra con Google. Después podrás registrar tu huella o Face ID para
          acceder más rápido.
        </p>
      </div>
    </div>
  )
}
