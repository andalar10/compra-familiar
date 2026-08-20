import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useFamily } from '../contexts/FamilyContext'
import type { Category, ItemCatalog } from '../types'

export default function Catalog() {
  const { currentFamily } = useFamily()
  const [catalog, setCatalog] = useState<ItemCatalog[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState<Partial<ItemCatalog>>({})
  const [query, setQuery] = useState('')

  const load = useCallback(async () => {
    if (!currentFamily) return
    const [{ data: cat }, { data: cats }] = await Promise.all([
      supabase.from('items_catalog').select('*').eq('family_id', currentFamily.id).order('name'),
      supabase.from('categories').select('*').or(`family_id.eq.${currentFamily.id},family_id.is.null`).order('sort_order'),
    ])
    setCatalog((cat ?? []) as ItemCatalog[])
    setCategories((cats ?? []) as Category[])
  }, [currentFamily])

  useEffect(() => {
    load()
  }, [load])

  if (!currentFamily) return null

  const startEdit = (item: ItemCatalog) => {
    setEditing(item.id)
    setDraft(item)
  }

  const save = async () => {
    if (!editing) return
    const { error } = await supabase
      .from('items_catalog')
      .update({
        category_id: draft.category_id ?? null,
        preferred_brand: draft.preferred_brand ?? null,
        preferred_store: draft.preferred_store ?? null,
        notes: draft.notes ?? null,
        default_unit: draft.default_unit ?? 'ud',
        default_quantity: draft.default_quantity && draft.default_quantity > 0 ? draft.default_quantity : 1,
      })
      .eq('id', editing)
    if (!error) {
      setCatalog((prev) => prev.map((c) => (c.id === editing ? { ...c, ...draft } as ItemCatalog : c)))
      setEditing(null)
    }
  }

  const filtered = catalog.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))

  const habitLabel = (item: ItemCatalog) => {
    if (!item.avg_purchase_interval_days || !item.last_purchased_at) return null
    const days = Math.round(item.avg_purchase_interval_days)
    return `Cada ~${days} día(s) · última vez ${new Date(item.last_purchased_at).toLocaleDateString('es-ES')}`
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Catálogo</h1>
        <p className="muted">Marcas, tiendas preferidas y hábitos de compra aprendidos</p>
      </header>

      <input className="input" placeholder="Buscar artículo…" value={query} onChange={(e) => setQuery(e.target.value)} />

      <ul className="catalog-list">
        {filtered.map((item) => (
          <li key={item.id} className="card">
            {editing === item.id ? (
              <div className="edit-form">
                <label>
                  Categoría
                  <select
                    value={draft.category_id ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, category_id: e.target.value || null }))}
                  >
                    <option value="">Sin categoría</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Marca preferida
                  <input
                    className="input"
                    value={draft.preferred_brand ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, preferred_brand: e.target.value }))}
                  />
                </label>
                <label>
                  Tienda / origen preferido
                  <input
                    className="input"
                    value={draft.preferred_store ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, preferred_store: e.target.value }))}
                  />
                </label>
                <label>
                  Cantidad habitual
                  <input
                    className="input"
                    type="number"
                    min={0.1}
                    step="any"
                    value={draft.default_quantity ?? 1}
                    onChange={(e) => setDraft((d) => ({ ...d, default_quantity: Number(e.target.value) || 1 }))}
                  />
                </label>
                <label>
                  Unidad por defecto
                  <input
                    className="input"
                    value={draft.default_unit ?? 'ud'}
                    onChange={(e) => setDraft((d) => ({ ...d, default_unit: e.target.value }))}
                  />
                </label>
                <label>
                  Notas
                  <input
                    className="input"
                    value={draft.notes ?? ''}
                    onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
                  />
                </label>
                <div>
                  <button className="btn btn-small btn-primary" onClick={save}>
                    Guardar
                  </button>
                  <button className="btn btn-small btn-link" onClick={() => setEditing(null)}>
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="card-header" onClick={() => startEdit(item)}>
                <div>
                  <h3>
                    {item.name}
                    <span className="item-default-qty">
                      {item.default_quantity ?? 1} {item.default_unit}
                    </span>
                  </h3>
                  {(item.preferred_brand || item.preferred_store) && (
                    <p className="muted">
                      {item.preferred_brand} {item.preferred_store && `· ${item.preferred_store}`}
                    </p>
                  )}
                  {habitLabel(item) && <p className="muted small">{habitLabel(item)}</p>}
                </div>
                <button className="btn btn-small btn-secondary">Editar</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
