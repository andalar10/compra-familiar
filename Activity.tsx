import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useFamily } from '../contexts/FamilyContext'
import type { ActivityLogEntry, Profile } from '../types'

const TABLE_LABEL: Record<string, string> = {
  items_catalog: 'Catálogo',
  shopping_list_items: 'Lista de la compra',
  item_sets: 'Conjunto de compra',
}

const ACTION_LABEL: Record<ActivityLogEntry['action'], string> = {
  insert: 'añadió',
  update: 'editó',
  delete: 'eliminó',
}

const ACTION_ICON: Record<ActivityLogEntry['action'], string> = {
  insert: '➕',
  update: '✏️',
  delete: '🗑️',
}

export default function Activity() {
  const { currentFamily } = useFamily()
  const [entries, setEntries] = useState<ActivityLogEntry[]>([])
  const [profiles, setProfiles] = useState<Record<string, Profile>>({})
  const [loading, setLoading] = useState(true)
  const [tableFilter, setTableFilter] = useState<string>('all')

  const load = useCallback(async () => {
    if (!currentFamily) return
    setLoading(true)
    const { data: log } = await supabase
      .from('activity_log')
      .select('*')
      .eq('family_id', currentFamily.id)
      .order('created_at', { ascending: false })
      .limit(200)

    const rows = (log ?? []) as ActivityLogEntry[]
    setEntries(rows)

    const actorIds = Array.from(new Set(rows.map((e) => e.actor_id).filter(Boolean))) as string[]
    if (actorIds.length) {
      const { data: profs } = await supabase.from('profiles').select('*').in('id', actorIds)
      const byId: Record<string, Profile> = {}
      for (const p of (profs ?? []) as Profile[]) byId[p.id] = p
      setProfiles(byId)
    } else {
      setProfiles({})
    }
    setLoading(false)
  }, [currentFamily])

  useEffect(() => {
    load()
  }, [load])

  if (!currentFamily) return null

  const actorName = (id: string | null) => (id ? profiles[id]?.display_name ?? 'Alguien' : 'Sistema')

  const filtered = tableFilter === 'all' ? entries : entries.filter((e) => e.table_name === tableFilter)

  return (
    <div className="page">
      <header className="page-header">
        <h1>Historial</h1>
        <p className="muted">Quién ha hecho qué en la app de la familia</p>
      </header>

      <select className="input" value={tableFilter} onChange={(e) => setTableFilter(e.target.value)}>
        <option value="all">Todo</option>
        <option value="items_catalog">Catálogo</option>
        <option value="shopping_list_items">Lista de la compra</option>
        <option value="item_sets">Conjuntos de compra</option>
      </select>

      {loading ? (
        <p className="muted">Cargando…</p>
      ) : filtered.length === 0 ? (
        <p className="muted empty-state">Todavía no hay actividad registrada.</p>
      ) : (
        <ul className="activity-list">
          {filtered.map((e) => (
            <li key={e.id} className="card activity-item">
              <span className="activity-icon">{ACTION_ICON[e.action]}</span>
              <div className="activity-body">
                <p>
                  <strong>{actorName(e.actor_id)}</strong> {ACTION_LABEL[e.action]}{' '}
                  {e.action === 'delete' ? 'de' : 'en'} {TABLE_LABEL[e.table_name] ?? e.table_name}
                  {e.summary && (
                    <>
                      : <em>{e.summary}</em>
                    </>
                  )}
                </p>
                <p className="muted small">
                  {new Date(e.created_at).toLocaleString('es-ES', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
