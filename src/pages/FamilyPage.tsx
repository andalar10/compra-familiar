import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useFamily } from '../contexts/FamilyContext'
import { useAuth } from '../contexts/AuthContext'
import type { Profile } from '../types'

export default function FamilyPage() {
  const { currentFamily, families, setCurrentFamilyId, createInviteCode } = useFamily()
  const { signOut, registerPasskey, user } = useAuth()
  const [members, setMembers] = useState<Profile[]>([])
  const [inviteCode, setInviteCode] = useState<string | null>(null)
  const [passkeyMsg, setPasskeyMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!currentFamily) return
    const { data: fm } = await supabase.from('family_members').select('user_id').eq('family_id', currentFamily.id)
    if (fm && fm.length) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('*')
        .in(
          'id',
          fm.map((m: any) => m.user_id)
        )
      setMembers((profiles ?? []) as Profile[])
    }
  }, [currentFamily])

  useEffect(() => {
    load()
  }, [load])

  if (!currentFamily) return null

  const generateInvite = async () => {
    const code = await createInviteCode(currentFamily.id)
    setInviteCode(code)
  }

  const handleRegisterPasskey = async () => {
    const { error } = await registerPasskey()
    if (error) {
      const detail = error?.message ?? String(error)
      console.error('Error registrando passkey:', error)
      setPasskeyMsg(`No se pudo registrar la huella/passkey en este dispositivo. (${detail})`)
    } else {
      setPasskeyMsg('Huella/passkey registrada ✅')
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Familia</h1>
      </header>

      {families.length > 1 && (
        <div className="card">
          <h3>Cambiar de familia</h3>
          <select value={currentFamily.id} onChange={(e) => setCurrentFamilyId(e.target.value)} className="input">
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="card">
        <h3>{currentFamily.name}</h3>
        <p className="muted">{members.length} miembro(s)</p>
        <ul className="member-list">
          {members.map((m) => (
            <li key={m.id}>
              {m.display_name ?? 'Sin nombre'} {m.id === user?.id && <span className="tag">Tú</span>}
            </li>
          ))}
        </ul>
      </div>

      <div className="card">
        <h3>Invitar a alguien</h3>
        <p className="muted">Genera un código y compártelo para que se una a esta familia.</p>
        <button className="btn btn-primary" onClick={generateInvite}>
          Generar código
        </button>
        {inviteCode && <p className="invite-code">{inviteCode}</p>}
      </div>

      <div className="card">
        <h3>Acceso rápido</h3>
        <p className="muted">Registra tu huella o Face ID en este dispositivo para entrar más rápido la próxima vez.</p>
        <button className="btn btn-secondary" onClick={handleRegisterPasskey}>
          👆 Registrar huella / passkey
        </button>
        {passkeyMsg && <p className="hint">{passkeyMsg}</p>}
      </div>

      <button className="btn btn-link" onClick={signOut}>
        Cerrar sesión
      </button>
    </div>
  )
}
