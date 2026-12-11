import React, { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Clock3, ImagePlus, RefreshCw, ShieldCheck, Upload, XCircle } from 'lucide-react'
import { supabase } from './lib/supabase'

const money = n => new Intl.NumberFormat('fr-FR').format(Number(n || 0)) + ' FCFA'
const accounts = {
  ORANGE: { label: 'Orange Money', phone: '697355708', holder: 'Elsa Zamo', color: 'orange' },
  MTN: { label: 'MTN Mobile Money', phone: '654140694', holder: 'Nintedem Dieudonné', color: 'yellow' }
}
const dateLabel = value => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
const statusLabel = { pending: 'En attente', approved: 'Approuvé', rejected: 'Refusé' }

export default function PaymentCenter({ user, profile, initialPlan, isAdmin, onBack, onUpdated }) {
  const [method, setMethod] = useState('ORANGE')
  const [plan, setPlan] = useState(initialPlan || profile?.subscription_plan || 'pro')
  const plans = { pro: { name: 'Pro', amount: 2500, description: 'Ventes, dépenses, bénéfices, clients et rapports' }, business: { name: 'Business', amount: 5000, description: 'Toutes les fonctions Pro + gestion des stocks' } }
  const selectedPlan = plans[plan]
  const [payerPhone, setPayerPhone] = useState('')
  const [reference, setReference] = useState('')
  const [proof, setProof] = useState(null)
  const [requests, setRequests] = useState([])
  const [customerProfiles, setCustomerProfiles] = useState({})
  const [proofUrls, setProofUrls] = useState({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const load = async () => {
    setError('')
    const query = supabase.from('payment_requests')
      .select('id,user_id,payment_method,amount,plan_code,payer_phone,transaction_reference,proof_path,status,admin_note,created_at,reviewed_at')
      .order('created_at', { ascending: false })
    const { data, error } = isAdmin ? await query.limit(200) : await query.eq('user_id', user.id).limit(30)
    if (error) { setError(error.message); return }
    setRequests(data || [])
    if (isAdmin && data?.length) {
      const { data: people } = await supabase.from('profiles').select('id,user_code,full_name,business_name')
      const peopleMap = {}
      ;(people || []).forEach(person => { peopleMap[person.id] = person })
      setCustomerProfiles(peopleMap)
      const urls = {}
      await Promise.all(data.map(async item => {
        const { data: signed } = await supabase.storage.from('payment-proofs').createSignedUrl(item.proof_path, 3600)
        if (signed?.signedUrl) urls[item.id] = signed.signedUrl
      }))
      setProofUrls(urls)
    }
  }

  useEffect(() => { load() }, [user?.id, isAdmin])

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      if (!proof) throw new Error('Ajoutez la capture d’écran du paiement.')
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(proof.type)) throw new Error('Format accepté : JPG, PNG ou WEBP.')
      if (proof.size > 5 * 1024 * 1024) throw new Error('La capture doit faire 5 Mo maximum.')
      const ext = proof.type === 'image/png' ? 'png' : proof.type === 'image/webp' ? 'webp' : 'jpg'
      const path = user.id + '/' + crypto.randomUUID() + '.' + ext
      const upload = await supabase.storage.from('payment-proofs').upload(path, proof, { contentType: proof.type, upsert: false })
      if (upload.error) throw upload.error
      const result = await supabase.from('payment_requests').insert({
        user_id: user.id, payment_method: method, amount: selectedPlan.amount, plan_code: plan,
        payer_phone: payerPhone.trim(), transaction_reference: reference.trim(), proof_path: path
      })
      if (result.error) {
        await supabase.storage.from('payment-proofs').remove([path])
        throw result.error
      }
      setPayerPhone(''); setReference(''); setProof(null)
      e.target.reset()
      setNotice('Votre demande a été envoyée. Votre abonnement sera activé après vérification.')
      await load()
    } catch (err) { setError(err.message || 'Impossible d’envoyer la demande.') }
    finally { setBusy(false) }
  }

  const review = async (id, decision) => {
    setBusy(true); setError(''); setNotice('')
    const { error } = await supabase.rpc('review_profitplus_payment', {
      p_payment_id: id, p_decision: decision, p_note: null
    })
    if (error) setError(error.message)
    else { setNotice(decision === 'approved' ? 'Paiement approuvé. La formule a été activée pour 30 jours.' : 'Demande refusée.'); await load(); if (decision === 'approved') await onUpdated?.() }
    setBusy(false)
  }

  const expiry = profile?.subscription_expires_at ? new Date(profile.subscription_expires_at) : null
  const active = expiry && expiry > new Date()

  return <main className="payment-page">
    <div className="payment-heading">
      <button className="btn btn-outline" onClick={onBack}><ArrowLeft size={16}/> Retour</button>
      <div><div className="eyebrow">{isAdmin ? 'CONTRÔLE DES PAIEMENTS' : 'ABONNEMENT PROFITPLUS'}</div><h1>{isAdmin ? 'Demandes de paiement' : 'Activer mon abonnement'}</h1><p className="muted">{isAdmin ? 'Vérifiez les justificatifs avant toute activation.' : 'Paiement manuel sécurisé par vérification de justificatif.'}</p></div>
      <button className="btn btn-outline" onClick={load}><RefreshCw size={15}/> Actualiser</button>
    </div>
    {!isAdmin && <section className="payment-plan">
      <div><span className="plan-kicker">ABONNEMENT {profile?.subscription_plan === 'business' ? 'BUSINESS' : 'PRO'}</span><h2>{active ? 'Votre accès est actif' : 'Choisissez votre formule'}</h2><p>Chaque formule donne accès pendant 30 jours après validation du paiement.</p></div>
      <strong>{money(profile?.subscription_plan === 'business' ? 5000 : 2500)}</strong>
      <div className={active ? 'subscription-state active' : 'subscription-state'}>{active ? 'Actif jusqu’au ' + expiry.toLocaleDateString('fr-FR') : 'Aucun abonnement actif'}</div>
    </section>}
    {!isAdmin && <section className="payment-layout">
      <div className="payment-card">
        <h2>1. Choisissez votre formule et payez</h2><div className="network-choice plan-choice">{Object.entries(plans).map(([key, item]) => <button type="button" key={key} className={plan === key ? 'network-option chosen' : 'network-option'} onClick={() => setPlan(key)}><b>{item.name} · {money(item.amount)}</b><small>{item.description}</small></button>)}</div><p className="muted">Choisissez le réseau et envoyez le montant exact indiqué ci-dessous.</p>
        <div className="network-choice">
          {Object.entries(accounts).map(([key, item]) => <button type="button" key={key} className={method === key ? 'network-option chosen' : 'network-option'} onClick={() => setMethod(key)}><b>{item.label}</b><small>{item.phone}</small></button>)}
        </div>
        <div className="beneficiary">
          <span>Envoyer {money(selectedPlan.amount)} à</span><b>{accounts[method].holder}</b><strong>{accounts[method].phone}</strong><button type="button" className="btn btn-outline" onClick={() => navigator.clipboard?.writeText(accounts[method].phone)}>Copier le numéro</button>
        </div>
        <div className="payment-warning">Vérifiez le nom du bénéficiaire et le montant avant de confirmer votre transfert avec votre code PIN.</div>
      </div>
      <form className="payment-card" onSubmit={submit}>
        <h2>2. Envoyez votre preuve</h2><p className="muted">Après le transfert, renseignez les informations figurant sur votre reçu.</p>
        <label>Numéro utilisé pour le paiement</label><input required value={payerPhone} onChange={e => setPayerPhone(e.target.value)} placeholder="Ex. 6XXXXXXXX" minLength={8} maxLength={20}/>
        <label>Référence de transaction</label><input required value={reference} onChange={e => setReference(e.target.value)} placeholder="Référence indiquée sur le reçu" minLength={3} maxLength={120}/>
        <label>Capture d’écran du paiement</label><label className="proof-upload"><ImagePlus size={22}/><span>{proof ? proof.name : 'Choisir une capture (JPG, PNG, WEBP)'}</span><input type="file" accept="image/jpeg,image/png,image/webp" required onChange={e => setProof(e.target.files?.[0] || null)}/></label>
        <button className="btn btn-primary full" disabled={busy}>{busy ? 'Envoi en cours…' : 'Soumettre ma demande'} <Upload size={16}/></button>
      </form>
    </section>}
    {error && <p className="auth-error">{error}</p>}{notice && <p className="auth-success">{notice}</p>}
    <section className="payment-history">
      <div className="activity-head"><div><h2>{isAdmin ? 'Toutes les demandes' : 'Mes demandes'}</h2><p className="muted">{isAdmin ? 'Les abonnements ne sont activés qu’après approbation.' : 'Suivez le traitement de vos paiements.'}</p></div></div>
      {requests.length === 0 ? <div className="empty">Aucune demande de paiement pour le moment.</div> : requests.map(item => <article className="payment-request" key={item.id}>
        <div className="request-main"><div className="request-status">{item.status === 'approved' ? <CheckCircle2/> : item.status === 'rejected' ? <XCircle/> : <Clock3/>}<b>{statusLabel[item.status]}</b></div><strong>{money(item.amount)} · {item.plan_code === 'business' ? 'Business' : 'Pro'} · {accounts[item.payment_method]?.label || item.payment_method}</strong>{isAdmin && <span className="muted">{customerProfiles[item.user_id]?.full_name || 'Client'} · {customerProfiles[item.user_id]?.business_name || customerProfiles[item.user_id]?.user_code || item.user_id.slice(0,8)}</span>}<span className="muted">{dateLabel(item.created_at)} · {item.payer_phone}</span><small>Référence : {item.transaction_reference}</small>{item.admin_note && <small>Note : {item.admin_note}</small>}</div>
        {isAdmin && proofUrls[item.id] && <a href={proofUrls[item.id]} target="_blank" rel="noreferrer" className="proof-link">Voir la capture</a>}
        {isAdmin && item.status === 'pending' && <div className="request-actions"><button className="btn btn-primary" disabled={busy} onClick={() => review(item.id, 'approved')}><CheckCircle2 size={15}/> Approuver</button><button className="btn btn-outline" disabled={busy} onClick={() => review(item.id, 'rejected')}><XCircle size={15}/> Refuser</button></div>}
      </article>)}
    </section>
    <p className="payment-footnote"><ShieldCheck size={15}/> Ne partagez jamais votre code PIN. ProfitPlus ne vous le demandera jamais.</p>
  </main>
}
