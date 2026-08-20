import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useFamily } from '../contexts/FamilyContext'
import { useAuth } from '../contexts/AuthContext'
import { getOrCreateActiveList } from '../lib/queries'
import { findOrCreateCatalogItem } from '../components/AddItemBar'
import type { ItemSet, ItemSetEntry, ItemCatalog } from '../types'

export default function ItemSets() {
  const { currentFamily } = useFamily()
  const { user } = useAuth()
  const [sets, setSets] = useState<ItemSet[]>([])
  const [entries, setEntries] = useState<Record<string, (ItemSetEntry & { item: ItemCatalog | null })[]>>({})
  const [, setCatalog] = useState<ItemCatalog[]>([])
  const [newSetName, setNewSetName] = useState('')
  const [addingTo, setAddingTo] = useState<string | null>(null)
  const [newItemText, setNewItemText] = useState('')

  const load = useCallback(async () => {
    if (!currentFamily) return
    const [{ data: s }, { data: cat }] = await Promise.all([
      supabase.from('item_sets').select('*').eq('family_id', currentFamily.id).order('name'),
      supabase.from('items_catalog').select('*').eq('family_id', currentFamily.id),
    ])
    setSets((s ?? []) as ItemSet[])
    setCatalog((cat ?? []) as ItemCatalog[])

    if (s && s.length) {
      const { data: allEntries } = await supabase
        .from('item_set_entries')
        .select('*')
        .in('item_set_id', s.map((x: any) => x.id))
      const byItem = new Map((cat ?? []).map((c: any) => [c.id, c]))
      const grouped: Record<string, any[]> = {}
      for (const e of allEntries ?? []) {
        grouped[e.item_set_id] = grouped[e.item_set_id] ?? []
        grouped[e.item_set_id].push({ ...e, item: byItem.get(e.item_catalog_id) ?? null })
      }
      setEntries(grouped)
    }
  }, [currentFamily])

  useEffect(() => {
    load()
  }, [load])

  if (!currentFamily) return null

  const createSet = async () => {
    if (!newSetName.trim()) return
    const { data, error } = await supabase
      .from('item_sets')
      .insert({ family_id: currentFamily.id, name: newSetName.trim(), created_by: user?.id })
      .select('*')
      .single()
    if (!error && data) {
      setSets((prev) => [...prev, data as ItemSet])
      setNewSetName('')
    }
  }

  const deleteSet = async (id: string) => {
    if (!confirm('¿Eliminar este conjunto de compra?')) return
    await supabase.from('item_sets').delete().eq('id', id)
    setSets((prev) => prev.filter((s) => s.id !== id))
  }

  const addEntry = async (setId: string) => {
    if (!newItemText.trim()) return
    const item = await findOrCreateCatalogItem(currentFamily.id, newItemText.trim())
    const { data, error } = await supabase
      .from('item_set_entries')
      .insert({
        item_set_id: setId,
        item_catalog_id: item.id,
        quantity: item.default_quantity ?? 1,
        unit: item.default_unit,
      })
      .select('*')
      .single()
    if (!error && data) {
      setEntries((prev) => ({
        ...prev,
        [setId]: [...(prev[setId] ?? []), { ...(data as ItemSetEntry), item }],
      }))
      setCatalog((prev) => (prev.find((c) => c.id === item.id) ? prev : [...prev, item]))
    }
    setNewItemText('')
    setAddingTo(null)
  }

  const removeEntry = async (setId: string, entryId: string) => {
    await supabase.from('item_set_entries').delete().eq('id', entryId)
    setEntries((prev) => ({ ...prev, [setId]: (prev[setId] ?? []).filter((e) => e.id !== entryId) }))
  }

  const applySet = async (set: ItemSet) => {
    const list = await getOrCreateActiveList(currentFamily.id)
    const setEntries = entries[set.id] ?? []
    const rows = setEntries
      .filter((e) => e.item)
      .map((e) => ({
        list_id: list.id,
        item_catalog_id: e.item!.id,
        name_snapshot: e.item!.name,
        category_id: e.item!.category_id,
        quantity: e.quantity,
        unit: e.unit ?? e.item!.default_unit,
        added_by: user?.id,
      }))
    if (rows.length) {
      await supabase.from('shopping_list_items').insert(rows)
      alert(`"${set.name}" añadido a la lista de la compra.`)
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Conjuntos de compra</h1>
        <p className="muted">Guarda combos como "Barbacoa" y añádelos a la lista con un toque</p>
      </header>

      <div className="add-item-bar">
        <input
          className="input"
          placeholder="Nombre del conjunto (ej. Barbacoa)"
          value={newSetName}
          onChange={(e) => setNewSetName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && createSet()}
        />
        <button className="btn btn-primary btn-add" onClick={createSet}>
          +
        </button>
      </div>

      {sets.length === 0 && <p className="muted empty-state">Aún no tienes conjuntos guardados.</p>}

      {sets.map((set) => (
        <div className="card" key={set.id}>
          <div className="card-header">
            <h3>{set.name}</h3>
            <div>
              <button className="btn btn-small btn-primary" onClick={() => applySet(set)}>
                Añadir a la lista
              </button>
              <button className="btn btn-small btn-danger" onClick={() => deleteSet(set.id)}>
                Eliminar
              </button>
            </div>
          </div>
          <ul className="chip-row">
            {(entries[set.id] ?? []).map((e) => (
              <li key={e.id} className="chip">
                {e.item?.name ?? '—'}
                <button className="chip-remove" onClick={() => removeEntry(set.id, e.id)}>
                  ✕
                </button>
              </li>
            ))}
          </ul>
          {addingTo === set.id ? (
            <div className="add-item-bar">
              <input
                className="input"
                autoFocus
                placeholder="Artículo…"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addEntry(set.id)}
              />
              <button className="btn btn-primary btn-add" onClick={() => addEntry(set.id)}>
                +
              </button>
            </div>
          ) : (
            <button className="btn btn-link" onClick={() => setAddingTo(set.id)}>
              + Añadir artículo al conjunto
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
