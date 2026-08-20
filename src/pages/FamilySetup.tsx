import { useState } from 'react'
import { useFamily } from '../contexts/FamilyContext'

export default function FamilySetup() {
  const { createFamily, joinFamilyByCode } = useFamily()
  const [mode, setMode] = useState<'choose' | 'create' | 'join'>('choose')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleCreate = async () => {
    if (!name.trim()) return
    setBusy(true)
    const fam = await createFamily(name.trim())
    setBusy(false)
    if (!fam) setError('No se pudo crear la familia, inténtalo de nuevo.')
  }

  const handleJoin = async () => {
    if (!code.trim()) return
    setBusy(true)
    const { error } = await joinFamilyByCode(code.trim().toUpperCase())
    setBusy(false)
    if (error) setError(error)
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo">👨‍👩‍👧‍👦</div>
        <h1>Tu familia</h1>
        <p className="muted">Crea una familia nueva o únete con un código de invitación</p>

        {mode === 'choose' && (
          <>
            <button className="btn btn-primary" onClick={() => setMode('create')}>
              Crear una familia
            </button>
            <button className="btn btn-secondary" onClick={() => setMode('join')}>
              Unirme con un código
            </button>
          </>
        )}

        {mode === 'create' && (
          <>
            <input
              className="input"
              placeholder="Nombre de la familia (ej. Los García)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button className="btn btn-primary" onClick={handleCreate} disabled={busy}>
              Crear
            </button>
            <button className="btn btn-link" onClick={() => setMode('choose')}>
              Volver
            </button>
          </>
        )}

        {mode === 'join' && (
          <>
            <input
              className="input"
              placeholder="Código de invitación"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <button className="btn btn-primary" onClick={handleJoin} disabled={busy}>
              Unirme
            </button>
            <button className="btn btn-link" onClick={() => setMode('choose')}>
              Volver
            </button>
          </>
        )}

        {error && <p className="error">{error}</p>}
      </div>
    </div>
  )
}
