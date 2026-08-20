import { supabase } from './supabase'
import type { ShoppingList } from '../types'

/** Devuelve la lista activa de la familia, creándola si no existe. */
export async function getOrCreateActiveList(familyId: string): Promise<ShoppingList> {
  const { data: existing } = await supabase
    .from('shopping_lists')
    .select('*')
    .eq('family_id', familyId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (existing) return existing as ShoppingList

  const { data: created, error } = await supabase
    .from('shopping_lists')
    .insert({ family_id: familyId })
    .select('*')
    .single()

  if (error) throw error
  return created as ShoppingList
}

/**
 * Cierra la lista activa: registra eventos de compra para los artículos marcados,
 * actualiza el hábito de compra (intervalo medio) en el catálogo, y crea una
 * nueva lista activa con los artículos que quedaron sin marcar.
 */
export async function finishShoppingTrip(list: ShoppingList) {
  const { data: items } = await supabase
    .from('shopping_list_items')
    .select('*')
    .eq('list_id', list.id)

  const checkedItems = (items ?? []).filter((i: any) => i.checked)
  const uncheckedItems = (items ?? []).filter((i: any) => !i.checked)

  for (const item of checkedItems) {
    if (!item.item_catalog_id) continue

    await supabase.from('purchase_events').insert({
      family_id: list.family_id,
      item_catalog_id: item.item_catalog_id,
      quantity: item.quantity,
      source: 'list',
    })

    const { data: catalogItem } = await supabase
      .from('items_catalog')
      .select('*')
      .eq('id', item.item_catalog_id)
      .single()

    if (catalogItem) {
      let newInterval = catalogItem.avg_purchase_interval_days
      if (catalogItem.last_purchased_at) {
        const daysSince =
          (Date.now() - new Date(catalogItem.last_purchased_at).getTime()) / 86400000
        newInterval = newInterval
          ? Math.round((newInterval * 0.6 + daysSince * 0.4) * 10) / 10
          : Math.round(daysSince * 10) / 10
      }
      await supabase
        .from('items_catalog')
        .update({ last_purchased_at: new Date().toISOString(), avg_purchase_interval_days: newInterval })
        .eq('id', catalogItem.id)
    }
  }

  await supabase
    .from('shopping_lists')
    .update({ status: 'completed', completed_at: new Date().toISOString() })
    .eq('id', list.id)

  const { data: newList, error } = await supabase
    .from('shopping_lists')
    .insert({ family_id: list.family_id })
    .select('*')
    .single()
  if (error) throw error

  if (uncheckedItems.length) {
    const rows = uncheckedItems.map((i: any) => ({
      list_id: newList.id,
      item_catalog_id: i.item_catalog_id,
      name_snapshot: i.name_snapshot,
      category_id: i.category_id,
      quantity: i.quantity,
      unit: i.unit,
      added_by: i.added_by,
    }))
    await supabase.from('shopping_list_items').insert(rows)
  }

  return newList as ShoppingList
}

/** Artículos que "toca" comprar según el hábito aprendido y que no están ya en la lista activa. */
export async function getSuggestedItems(familyId: string, activeListId: string) {
  const { data: catalog } = await supabase
    .from('items_catalog')
    .select('*')
    .eq('family_id', familyId)
    .not('avg_purchase_interval_days', 'is', null)
    .not('last_purchased_at', 'is', null)

  const { data: currentItems } = await supabase
    .from('shopping_list_items')
    .select('item_catalog_id')
    .eq('list_id', activeListId)

  const idsInList = new Set((currentItems ?? []).map((i: any) => i.item_catalog_id))

  const now = Date.now()
  return (catalog ?? []).filter((c: any) => {
    if (idsInList.has(c.id)) return false
    const last = new Date(c.last_purchased_at).getTime()
    const daysSince = (now - last) / 86400000
    return daysSince >= c.avg_purchase_interval_days * 0.9
  })
}
