export type Family = {
  id: string
  name: string
  created_by: string | null
  created_at: string
}

export type FamilyMember = {
  family_id: string
  user_id: string
  role: 'owner' | 'member'
  joined_at: string
}

export type Profile = {
  id: string
  display_name: string | null
  avatar_url: string | null
}

export type Category = {
  id: string
  family_id: string | null
  name: string
  icon: string | null
  sort_order: number
}

export type ItemCatalog = {
  id: string
  family_id: string
  name: string
  category_id: string | null
  preferred_brand: string | null
  preferred_store: string | null
  notes: string | null
  default_unit: string
  default_quantity: number
  avg_purchase_interval_days: number | null
  last_purchased_at: string | null
}

export type ItemSet = {
  id: string
  family_id: string
  name: string
  created_by: string | null
}

export type ItemSetEntry = {
  id: string
  item_set_id: string
  item_catalog_id: string
  quantity: number
  unit: string | null
}

export type ShoppingList = {
  id: string
  family_id: string
  name: string
  status: 'active' | 'completed' | 'archived'
  created_at: string
}

export type ShoppingListItem = {
  id: string
  list_id: string
  item_catalog_id: string | null
  name_snapshot: string
  category_id: string | null
  quantity: number
  unit: string
  checked: boolean
  checked_at: string | null
  added_by: string | null
  created_at: string
}

export type ActivityLogEntry = {
  id: string
  family_id: string
  actor_id: string | null
  action: 'insert' | 'update' | 'delete'
  table_name: string
  record_id: string | null
  summary: string | null
  details: Record<string, any> | null
  created_at: string
}
