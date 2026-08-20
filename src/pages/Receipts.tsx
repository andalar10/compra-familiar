import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useFamily } from '../contexts/FamilyContext'
import { useAuth } from '../contexts/AuthContext'

type Receipt = {
  id: string
  store_name: string | null
  purchase_date: string | null
  total_amount: number | null
  file_path: string
  file_type: 'pdf' | 'image'
  created_at: string
}

export default function Receipts() {
  const { currentFamily } = useFamily()
  const { user } = useAuth()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    if (!currentFamily) return
    const { data } = await supabase
      .from('receipts')
      .select('*')
      .eq('family_id', currentFamily.id)
      .order('created_at', { ascending: false })
    setReceipts((data ?? []) as Receipt[])
  }, [currentFamily])

  useEffect(() => {
    load()
  }, [load])

  if (!currentFamily) return null

  const totalSpent = receipts.reduce((sum, r) => sum + (r.total_amount ?? 0), 0)

  const byStore = receipts.reduce<Record<string, number>>((acc, r) => {
    const key = r.store_name ?? 'Sin especificar'
    acc[key] = (acc[key] ?? 0) + (r.total_amount ?? 0)
    return acc
  }, {})

  const handleFile = async (file: File) => {
    setUploading(true)
    const isPdf = file.type === 'application/pdf'
    const ext = isPdf ? 'pdf' : file.name.split('.').pop() || 'jpg'
    const path = `${currentFamily.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`

    const { error: uploadError } = await supabase.storage.from('receipts').upload(path, file)
    if (uploadError) {
      alert('No se pudo subir el archivo: ' + uploadError.message)
      setUploading(false)
      return
    }

    const { data, error } = await supabase
      .from('receipts')
      .insert({
        family_id: currentFamily.id,
        file_path: path,
        file_type: isPdf ? 'pdf' : 'image',
        uploaded_by: user?.id,
      })
      .select('*')
      .single()

    if (!error && data) {
      setReceipts((prev) => [data as Receipt, ...prev])
    }
    setUploading(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const updateReceipt = async (id: string, patch: Partial<Receipt>) => {
    setReceipts((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
    await supabase.from('receipts').update(patch).eq('id', id)
  }

  const openReceipt = async (r: Receipt) => {
    const { data } = await supabase.storage.from('receipts').createSignedUrl(r.file_path, 60)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank')
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>Facturas y gastos</h1>
        <p className="muted">Total registrado: {totalSpent.toFixed(2)} €</p>
      </header>

      <div className="card">
        <h3>Subir factura</h3>
        <p className="muted">Foto o PDF del tique. Después completa tienda, fecha e importe.</p>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,image/*"
          capture="environment"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) handleFile(f)
          }}
        />
        {uploading && <p className="muted">Subiendo…</p>}
      </div>

      {Object.keys(byStore).length > 0 && (
        <div className="card">
          <h3>Gasto por supermercado</h3>
          <ul className="member-list">
            {Object.entries(byStore).map(([store, amount]) => (
              <li key={store}>
                {store}: <strong>{amount.toFixed(2)} €</strong>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="catalog-list">
        {receipts.map((r) => (
          <li key={r.id} className="card">
            <div className="edit-form">
              <label>
                Tienda
                <input
                  className="input"
                  defaultValue={r.store_name ?? ''}
                  onBlur={(e) => updateReceipt(r.id, { store_name: e.target.value })}
                />
              </label>
              <label>
                Fecha
                <input
                  className="input"
                  type="date"
                  defaultValue={r.purchase_date ?? ''}
                  onBlur={(e) => updateReceipt(r.id, { purchase_date: e.target.value })}
                />
              </label>
              <label>
                Importe (€)
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  defaultValue={r.total_amount ?? ''}
                  onBlur={(e) => updateReceipt(r.id, { total_amount: parseFloat(e.target.value) || 0 })}
                />
              </label>
              <button className="btn btn-small btn-secondary" onClick={() => openReceipt(r)}>
                Ver archivo
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
