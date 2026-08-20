import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'
import type { Family } from '../types'

type FamilyContextValue = {
  families: Family[]
  currentFamily: Family | null
  setCurrentFamilyId: (id: string) => void
  loading: boolean
  refresh: () => Promise<void>
  createFamily: (name: string) => Promise<Family | null>
  joinFamilyByCode: (code: string) => Promise<{ error: string | null }>
  createInviteCode: (familyId: string) => Promise<string | null>
}

const FamilyContext = createContext<FamilyContextValue | undefined>(undefined)

const STORAGE_KEY = 'compra_current_family_id'

export function FamilyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [families, setFamilies] = useState<Family[]>([])
  const [currentFamilyId, setCurrentFamilyIdState] = useState<string | null>(
    localStorage.getItem(STORAGE_KEY)
  )
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    if (!user) {
      setFamilies([])
      setLoading(false)
      return
    }
    setLoading(true)
    const { data, error } = await supabase
      .from('family_members')
      .select('families(*)')
      .eq('user_id', user.id)
    if (!error && data) {
      const fams = data.map((row: any) => row.families).filter(Boolean) as Family[]
      setFamilies(fams)
      if (fams.length && !fams.find((f) => f.id === currentFamilyId)) {
        setCurrentFamilyId(fams[0].id)
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const setCurrentFamilyId = (id: string) => {
    setCurrentFamilyIdState(id)
    localStorage.setItem(STORAGE_KEY, id)
  }

  const createFamily = async (name: string) => {
    const { data, error } = await supabase.rpc('create_family', { fam_name: name })
    if (error || !data) return null
    await refresh()
    setCurrentFamilyId(data as string)
    const { data: fam } = await supabase.from('families').select('*').eq('id', data).single()
    return fam as Family
  }

  const joinFamilyByCode = async (code: string) => {
    const { data, error } = await supabase.rpc('redeem_family_invite', { invite_code: code })
    if (error) return { error: error.message }
    await refresh()
    if (data && data[0]) setCurrentFamilyId(data[0].family_id)
    return { error: null }
  }

  const createInviteCode = async (familyId: string) => {
    const code = Math.random().toString(36).slice(2, 8).toUpperCase()
    const { error } = await supabase.from('family_invites').insert({ family_id: familyId, code })
    if (error) return null
    return code
  }

  const currentFamily = families.find((f) => f.id === currentFamilyId) ?? null

  return (
    <FamilyContext.Provider
      value={{
        families,
        currentFamily,
        setCurrentFamilyId,
        loading,
        refresh,
        createFamily,
        joinFamilyByCode,
        createInviteCode,
      }}
    >
      {children}
    </FamilyContext.Provider>
  )
}

export function useFamily() {
  const ctx = useContext(FamilyContext)
  if (!ctx) throw new Error('useFamily debe usarse dentro de FamilyProvider')
  return ctx
}
