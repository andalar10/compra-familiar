import { useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { ItemCatalog } from '../types'

type Props = {
  familyId: string
  catalog: ItemCatalog[]
  onAdd: (params: { name: string; catalogItem: ItemCatalog | null; quantity: number; unit: string }) => void
}

/** Quita acentos/mayúsculas para que el autocomplete encuentre "jamon" al escribir "jamón". */
function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

export default function AddItemBar({ catalog, onAdd }: Props) {
  const [text, setText] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [selected, setSelected] = useState<ItemCatalog | null>(null)
  const [showSuggestions, setShowSuggestions] = useState(false)

  const suggestions = useMemo(() => {
    if (!text.trim()) return []
    const q = normalize(text)
    return catalog
      .filter((c) => normalize(c.name).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 6)
  }, [text, catalog])

  const pick = (item: ItemCatalog) => {
    setText(item.name)
    setSelected(item)
    setQuantity(item.default_quantity ?? 1)
    setShowSuggestions(false)
  }

  const submit = () => {
    const name = text.trim()
    if (!name) return
    // Si lo que hay escrito ya no coincide con el artículo seleccionado, se trata como texto libre.
    const chosen = selected && normalize(selected.name) === normalize(name) ? selected : null
    onAdd({
      name,
      catalogItem: chosen,
      quantity,
      unit: chosen?.default_unit ?? 'ud',
    })
    setText('')
    setQuantity(1)
    setSelected(null)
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
            setSelected(null)
            setShowSuggestions(true)
          }}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 100)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit()
          }}
        />
        {showSuggestions && suggestions.length > 0 && (
          <ul className="suggestions">
            {suggestions.map((s) => (
              <li key={s.id} onMouseDown={() => pick(s)}>
                <span>{s.name}</span>
                <span className="suggestion-tags">
                  {s.preferred_brand && <span className="tag">{s.preferred_brand}</span>}
                  {s.preferred_store && <span className="tag tag-store">{s.preferred_store}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <input
        className="input qty-input"
        type="number"
        min={0.1}
        step="any"
        value={quantity}
        onChange={(e) => setQuantity(Number(e.target.value) || 1)}
      />
      <button className="btn btn-primary btn-add" onClick={submit}>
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
