import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useFamily } from '../contexts/FamilyContext'
import { useAuth } from '../contexts/AuthContext'
import { getOrCreateActiveList, finishShoppingTrip, getSuggestedItems } from '../lib/queries'
import AddItemBar, { findOrCreateCatalogItem } from '../components/AddItemBar'
import type { Category, ItemCatalog, ShoppingList as ShoppingListT, ShoppingListItem } from '../types'

export default function ShoppingList() {
  const { currentFamily } = useFamily()
  const { user } = useAuth()
  const [list, setList] = useState<ShoppingListT | null>(null)
  const [items, setItems] = useState<ShoppingListItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [catalog, setCatalog] = useState<ItemCatalog[]>([])
  const [suggested, setSuggested] = useState<ItemCatalog[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!currentFamily) return
    setLoading(true)
    const activeList = await getOrCreateActiveList(currentFamily.id)
    setList(activeList)

    const [{ data: listItems }, { data: cats }, { data: cat }] = await Promise.all([
      supabase.from('shopping_list_items').select('*').eq('list_id', activeList.id).order('created_at'),
      supabase.from('categories').select('*').or(`family_id.eq.${currentFamily.id},family_id.is.null`).order('sort_order'),
      supabase.from('items_catalog').select('*').eq('family_id', currentFamily.id),
    ])
    setItems((listItems ?? []) as ShoppingListItem[])
    setCategories((cats ?? []) as Category[])
    setCatalog((cat ?? []) as ItemCatalog[])
    const sugg = await getSuggestedItems(currentFamily.id, activeList.id)
    setSuggested(sugg as ItemCatalog[])
    setLoading(false)
  }, [currentFamily])

  useEffect(() => {
    load()
  }, [load])

  if (!currentFamily) return null

  const handleAdd = async ({
    name,
    catalogItem,
    quantity,
    unit,
  }: {
    name: string
    catalogItem: ItemCatalog | null
    quantity: number
    unit: string
  }) => {
    if (!list) return
    const item = catalogItem ?? (await findOrCreateCatalogItem(currentFamily.id, name))
    const { data, error } = await supabase
      .from('shopping_list_items')
      .insert({
        list_id: list.id,
        item_catalog_id: item.id,
        name_snapshot: item.name,
        category_id: item.category_id,
        quantity,
        unit,
        added_by: user?.id,
      })
      .select('*')
      .single()
    if (!error && data) {
      setItems((prev) => [...prev, data as ShoppingListItem])
      if (!catalog.find((c) => c.id === item.id)) setCatalog((prev) => [...prev, item])
      setSuggested((prev) => prev.filter((s) => s.id !== item.id))
    }
  }

  const addSuggested = (c: ItemCatalog) =>
    handleAdd({ name: c.name, catalogItem: c, quantity: c.default_quantity ?? 1, unit: c.default_unit })

  const toggleChecked = async (item: ShoppingListItem) => {
    const checked = !item.checked
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, checked } : i)))
    await supabase
      .from('shopping_list_items')
      .update({ checked, checked_at: checked ? new Date().toISOString() : null, checked_by: checked ? user?.id : null })
      .eq('id', item.id)
  }

  const removeItem = async (item: ShoppingListItem) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id))
    await supabase.from('shopping_list_items').delete().eq('id', item.id)
  }

  const updateQuantity = async (item: ShoppingListItem, quantity: number) => {
    const safeQty = Math.max(0.1, quantity)
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, quantity: safeQty } : i)))
    await supabase.from('shopping_list_items').update({ quantity: safeQty }).eq('id', item.id)
  }

  const catalogFor = (item: ShoppingListItem) =>
    item.item_catalog_id ? catalog.find((c) => c.id === item.item_catalog_id) ?? null : null

  const finishTrip = async () => {
    if (!list) return
    if (!confirm('¿Finalizar la compra? Se registrarán los artículos comprados y se creará una lista nueva con lo pendiente.')) return
    const newList = await finishShoppingTrip(list)
    setList(newList)
    await load()
  }

  const categoryName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? 'Sin categoría'
  const categoryIcon = (id: string | null) => categories.find((c) => c.id === id)?.icon ?? '🛒'

  const grouped = items.reduce<Record<string, ShoppingListItem[]>>((acc, item) => {
    const key = item.category_id ?? 'none'
    acc[key] = acc[key] ?? []
    acc[key].push(item)
    return acc
  }, {})

  const pendingCount = items.filter((i) => !i.checked).length

  return (
    <div className="page">
      <header className="page-header">
        <h1>{currentFamily.name}</h1>
        <p className="muted">{pendingCount} artículo(s) pendiente(s)</p>
      </header>

      <AddItemBar familyId={currentFamily.id} catalog={catalog} onAdd={handleAdd} />

      {suggested.length > 0 && (
        <div className="suggested-bar">
          <span className="muted">¿Toca comprar?</span>
          <div className="chip-row">
            {suggested.map((s) => (
              <button key={s.id} className="chip" onClick={() => addSuggested(s)}>
                + {s.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p className="muted">Cargando…</p>
      ) : items.length === 0 ? (
        <p className="muted empty-state">Tu lista está vacía. Añade artículos arriba.</p>
      ) : (
        Object.entries(grouped).map(([catId, catItems]) => (
          <div className="category-group" key={catId}>
            <h3>
              {categoryIcon(catId === 'none' ? null : catId)} {categoryName(catId === 'none' ? null : catId)}
            </h3>
            <ul className="item-list">
              {catItems.map((item) => {
                const pref = catalogFor(item)
                return (
                  <li key={item.id} className={item.checked ? 'checked' : ''}>
                    <label>
                      <input type="checkbox" checked={item.checked} onChange={() => toggleChecked(item)} />
                      <span className="item-name-wrap">
                        <span className="item-name">{item.name_snapshot}</span>
                        {pref && (pref.preferred_brand || pref.preferred_store) && (
                          <span className="item-pref">
                            {pref.preferred_brand}
                            {pref.preferred_brand && pref.preferred_store && ' · '}
                            {pref.preferred_store}
                          </span>
                        )}
                      </span>
                    </label>
                    <div className="qty-stepper">
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => updateQuantity(item, item.quantity - 1)}
                        aria-label="Restar cantidad"
                      >
                        −
                      </button>
                      <input
                        className="input qty-edit-input"
                        type="number"
                        min={0.1}
                        step="any"
                        value={item.quantity}
                        onChange={(e) => updateQuantity(item, Number(e.target.value) || 1)}
                      />
                      <button
                        type="button"
                        className="qty-btn"
                        onClick={() => updateQuantity(item, item.quantity + 1)}
                        aria-label="Sumar cantidad"
                      >
                        +
                      </button>
                      <span className="item-unit">{item.unit}</span>
                    </div>
                    <button className="remove-btn" onClick={() => removeItem(item)}>
                      ✕
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))
      )}

      {items.length > 0 && (
        <button className="btn btn-primary finish-btn" onClick={finishTrip}>
          ✅ Finalizar compra
        </button>
      )}
    </div>
  )
}
