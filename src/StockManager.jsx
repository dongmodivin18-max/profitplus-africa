import React, { useEffect, useState } from 'react'
import { ArrowLeft, Boxes, Plus, RefreshCw, TrendingDown, TrendingUp, AlertTriangle } from 'lucide-react'
import { supabase } from './lib/supabase'

const money = n => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n || 0)) + ' FCFA'

export default function StockManager({ user, onBack }) {
  const [products, setProducts] = useState([])
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [sku, setSku] = useState('')
  const [category, setCategory] = useState('')
  const [purchasePrice, setPurchasePrice] = useState('')
  const [salePrice, setSalePrice] = useState('')
  const [quantity, setQuantity] = useState('0')
  const [threshold, setThreshold] = useState('5')
  const [unit, setUnit] = useState('unité')
  const [selected, setSelected] = useState('')
  const [movementType, setMovementType] = useState('in')
  const [movementQty, setMovementQty] = useState('')
  const [movementNote, setMovementNote] = useState('')

  const load = async () => {
    setError('')
    const [p, m] = await Promise.all([
      supabase.from('products').select('*').order('name'),
      supabase.from('stock_movements').select('id,product_id,movement_type,quantity,note,created_at').order('created_at', { ascending: false }).limit(30)
    ])
    if (p.error) setError(p.error.message)
    else { setProducts(p.data || []); if (!selected && p.data?.length) setSelected(p.data[0].id) }
    if (m.error) setError(m.error.message)
    else setMovements(m.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [user?.id])

  const addProduct = async e => {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.from('products').insert({
      user_id: user.id, name: name.trim(), sku: sku.trim() || null,
      category: category.trim() || null, purchase_price: Number(purchasePrice || 0),
      sale_price: Number(salePrice || 0), quantity: Number(quantity || 0),
      low_stock_threshold: Number(threshold || 0), unit
    })
    if (error) setError(error.message)
    else { setName(''); setSku(''); setCategory(''); setPurchasePrice(''); setSalePrice(''); setQuantity('0'); setNotice('Produit ajouté au stock.'); await load() }
    setBusy(false)
  }
  const addMovement = async e => {
    e.preventDefault()
    if (!selected || movementQty === '' || (movementType === 'adjustment' ? Number(movementQty) < 0 : Number(movementQty) <= 0)) return
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.from('stock_movements').insert({
      user_id: user.id, product_id: selected, movement_type: movementType,
      quantity: Number(movementQty), note: movementNote.trim() || null
    })
    if (error) setError(error.message)
    else { setMovementQty(''); setMovementNote(''); setNotice('Mouvement de stock enregistré.'); await load() }
    setBusy(false)
  }

  const lowCount = products.filter(p => Number(p.quantity) <= Number(p.low_stock_threshold)).length
  const stockValue = products.reduce((sum, p) => sum + Number(p.quantity) * Number(p.purchase_price), 0)

  return <main className="dashboard">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">P</span><span className="brand-wordmark">ProfitPlus <b>Africa</b><small>GESTION COMMERCIALE</small></span></div>
      <div className="side-label">GESTION COMMERCIALE</div>
      <button className="side-item" onClick={onBack}><ArrowLeft/> Tableau de bord</button>
      <button className="side-item selected"><Boxes/> Gestion des stocks</button>
      <div className="side-help"><Boxes/><b>Formule Business</b><small>Suivi des produits et mouvements.</small></div>
    </aside>
    <section className="dash-main">
      <div className="dash-top"><div><div className="eyebrow">INVENTAIRE</div><h1>Gestion des stocks</h1><p className="muted">Produits, quantités disponibles et mouvements de stock.</p></div><button className="btn btn-outline" onClick={load}><RefreshCw size={15}/> Actualiser</button></div>
      <div className="stat-grid">
        <div className="stat-card"><div className="stat-top"><span>Références produits</span><Boxes/></div><strong>{products.length}</strong><small>Produits enregistrés</small></div>
        <div className="stat-card"><div className="stat-top"><span>Valeur du stock</span><TrendingUp/></div><strong>{money(stockValue)}</strong><small>Sur la base du prix d'achat</small></div>
        <div className="stat-card"><div className="stat-top"><span>Alertes de stock</span><AlertTriangle/></div><strong>{lowCount}</strong><small>Produits au seuil ou en dessous</small></div>
      </div>
      <div className="activity-card"><div className="activity-head"><div><h3>Ajouter un produit</h3><p className="muted">Enregistrez les articles de votre commerce.</p></div></div>
        <form className="stock-form" onSubmit={addProduct}>
          <label>Nom du produit<input required value={name} onChange={e=>setName(e.target.value)} placeholder="Ex. Riz 25 kg"/></label>
          <label>Référence / SKU<input value={sku} onChange={e=>setSku(e.target.value)} placeholder="Facultatif"/></label>
          <label>Catégorie<input value={category} onChange={e=>setCategory(e.target.value)} placeholder="Ex. Alimentation"/></label>
          <label>Prix d'achat (FCFA)<input type="number" min="0" step="1" value={purchasePrice} onChange={e=>setPurchasePrice(e.target.value)} /></label>
          <label>Prix de vente (FCFA)<input type="number" min="0" step="1" value={salePrice} onChange={e=>setSalePrice(e.target.value)} /></label>
          <label>Stock initial<input type="number" min="0" step="0.001" value={quantity} onChange={e=>setQuantity(e.target.value)} /></label>
          <label>Seuil d'alerte<input type="number" min="0" step="0.001" value={threshold} onChange={e=>setThreshold(e.target.value)} /></label>
          <label>Unité<input value={unit} onChange={e=>setUnit(e.target.value)} placeholder="unité, kg, sac..."/></label>
          <button className="btn btn-primary" disabled={busy}><Plus size={16}/> Ajouter le produit</button>
        </form>
      </div>
      <div className="activity-card"><div className="activity-head"><div><h3>Produits disponibles</h3><p className="muted">Les alertes signalent les stocks faibles.</p></div></div>
        {loading ? <div className="empty">Chargement des produits…</div> : products.length === 0 ? <div className="empty">Aucun produit. Ajoutez votre premier article ci-dessus.</div> : <div className="table-wrap"><table><thead><tr><th>PRODUIT</th><th>RÉFÉRENCE</th><th>QUANTITÉ</th><th>ACHAT</th><th>VENTE</th><th>ÉTAT</th></tr></thead><tbody>{products.map(p=><tr key={p.id}><td><b>{p.name}</b><small className="muted">{p.category || 'Sans catégorie'}</small></td><td>{p.sku || '—'}</td><td><b>{p.quantity} {p.unit}</b></td><td>{money(p.purchase_price)}</td><td>{money(p.sale_price)}</td><td>{Number(p.quantity)<=Number(p.low_stock_threshold)?<span className="tag expense-tag">Stock faible</span>:<span className="tag sale-tag">Disponible</span>}</td></tr>)}</tbody></table></div>}
      </div>
      <div className="activity-card"><div className="activity-head"><div><h3>Entrée ou sortie de stock</h3><p className="muted">Chaque mouvement met à jour automatiquement la quantité.</p></div></div>
        <form className="stock-form" onSubmit={addMovement}>
          <label>Produit<select required value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choisir un produit</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} · {p.quantity} {p.unit}</option>)}</select></label>
          <label>Type<select value={movementType} onChange={e=>setMovementType(e.target.value)}><option value="in">Entrée</option><option value="out">Sortie</option><option value="adjustment">Ajuster le stock à</option></select></label>
          <label>{movementType === 'adjustment' ? 'Nouvelle quantité' : 'Quantité'}<input required type="number" min={movementType === 'adjustment' ? '0' : '0.001'} step="0.001" value={movementQty} onChange={e=>setMovementQty(e.target.value)} /></label>
          <label>Note<input value={movementNote} onChange={e=>setMovementNote(e.target.value)} placeholder="Motif du mouvement"/></label>
          <button className="btn btn-primary" disabled={busy || !products.length}><Plus size={16}/> Enregistrer le mouvement</button>
        </form>
        {error && <p className="auth-error">{error}</p>}{notice && <p className="auth-success">{notice}</p>}
      </div>
      <div className="activity-card"><div className="activity-head"><div><h3>Historique des mouvements</h3><p className="muted">30 derniers mouvements de stock.</p></div></div>
        {movements.length===0?<div className="empty">Aucun mouvement enregistré.</div>:<div className="table-wrap"><table><thead><tr><th>DATE</th><th>PRODUIT</th><th>MOUVEMENT</th><th>QUANTITÉ</th><th>NOTE</th></tr></thead><tbody>{movements.map(m=><tr key={m.id}><td>{new Date(m.created_at).toLocaleString('fr-FR')}</td><td>{products.find(p=>p.id===m.product_id)?.name || 'Produit'}</td><td>{m.movement_type==='in'?'Entrée':m.movement_type==='out'?'Sortie':'Ajustement'}</td><td>{m.quantity}</td><td>{m.note || '—'}</td></tr>)}</tbody></table></div>}
      </div>
    </section>
  </main>
}
