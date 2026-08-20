import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { ItemCatalog } from '../types'

type Props = {
  familyId: string
  catalog: ItemCatalog[]
  onAdd: (params: { name: string; catalogItem: ItemCatalog | null; quantity: number; unit: string }) => void
}

export default function AddItemBar({ catalog, onAdd }: Props) {
  const [text, setText] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [showSuggestions, setShowSuggestions] = useState(false)

  const suggestions = useMemo(() => {
    if (!text.trim()) return []
    const q = text.trim().toLowerCase()
    return catalog.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 6)
  }, [text, catalog])

  const submit = (chosen?: ItemCatalog) => {
    const name = chosen ? chosen.name : text.trim()
    if (!name) return
    onAdd({
      name,
      catalogItem: chosen ?? null,
      quantity,
      unit: chosen?.default_unit ?? 'ud',
    })
    setText('')
    setQuantity(1)
    setShowSuggestions(false)
  }

  return (
    <div className="add-item-bar">
      <div className="add-item-input-wrap">
        <input
          className="input"
          placeholder="Añadir artículo… (ej. leche, pan, agua)"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setShowSuggestions(true)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit()
          }}
        />
        {showSuggestions && suggestions.length > 0 && (
          <ul className="suggestions">
            {suggestions.map((s) => (
              <li key={s.id} onMouseDown={() => submit(s)}>
                <span>{s.name}</span>
                {s.preferred_brand && <span className="tag">{s.preferred_brand}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      <input
        className="input qty-input"
        type="number"
        min={1}
        value={quantity}
        onChange={(e) => setQuantity(Number(e.target.value) || 1)}
      />
      <button className="btn btn-primary btn-add" onClick={() => submit()}>
        +
      </button>
    </div>
  )
}

export async function findOrCreateCatalogItem(familyId: string, name: string) {
  const { data: existing } = await supabase
    .from('items_catalog')
    .select('*')
    .eq('family_id', familyId)
    .ilike('name', name)
    .maybeSingle()
  if (existing) return existing as ItemCatalog

  const { data: created, error } = await supabase
    .from('items_catalog')
    .insert({ family_id: familyId, name })
    .select('*')
    .single()
  if (error) throw error
  return created as ItemCatalog
}
