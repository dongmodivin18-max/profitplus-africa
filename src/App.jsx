import React, { useEffect, useMemo, useState } from 'react'
import { ArrowUpRight, BarChart3, Boxes, Check, ChevronRight, CircleHelp, CreditCard, LayoutDashboard, LockKeyhole, Menu, PackagePlus, Plus, ShieldCheck, ShoppingBag, TrendingUp, Wallet, X, LogOut, MessageCircle } from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import PaymentCenter from './PaymentCenter'
import StockManager from './StockManager'

const money = n => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Number(n || 0)) + ' FCFA'
const friendlyDate = value => new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
function Brand(){return <div className="brand"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 40 40" role="img"><path d="M9 29V11h10.5a7 7 0 0 1 0 14H15" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/><path d="M22 29l5-7 4 3 5-8" fill="none" stroke="#b9f3d8" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/><path d="M31 17h5v5" fill="none" stroke="#b9f3d8" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span><span className="brand-wordmark">ProfitPlus <b>Africa</b><small>GESTION COMMERCIALE</small></span></div>}
function ProductPromo(){return <section className="product-promo"><div className="product-promo-icon">⚽</div><div className="product-promo-copy"><span className="product-promo-kicker">UNE AUTRE SOLUTION DIVINOSARL</span><h3>Découvrez <strong>DivinBot</strong></h3><p>Analyses football et coupons sportifs sur une plateforme dédiée.</p></div><a className="product-promo-link" href="https://divinobotv3.vercel.app/dashboard.html" target="_blank" rel="noreferrer">Découvrir DivinBot <ArrowUpRight size={16}/></a></section>}

function App(){
  const [page,setPage]=useState('home')
  const [mobile,setMobile]=useState(false)
  const [mode,setMode]=useState('login')
  const [planIntent,setPlanIntent]=useState(null)
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [fullName,setFullName]=useState('')
  const [businessName,setBusinessName]=useState('')
  const [user,setUser]=useState(null)
  const [profile,setProfile]=useState(null)
  const [transactions,setTransactions]=useState([])
  const [adminProfiles,setAdminProfiles]=useState([])
  const [adminTransactions,setAdminTransactions]=useState([])
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [modal,setModal]=useState(false)
  const [kind,setKind]=useState('Vente')
  const [label,setLabel]=useState('')
  const [amount,setAmount]=useState('')

  const totalIn=useMemo(()=>transactions.filter(x=>x.kind==='Vente').reduce((a,x)=>a+Number(x.amount),0),[transactions])
  const totalOut=useMemo(()=>transactions.filter(x=>x.kind==='Dépense').reduce((a,x)=>a+Number(x.amount),0),[transactions])

  const loadAccount = async currentUser => {
    if(!currentUser){setProfile(null);setTransactions([]);setLoading(false);return}
    const [p,t]=await Promise.all([
      supabase.from('profiles').select('user_code,full_name,business_name,role,subscription_expires_at,subscription_plan').eq('id',currentUser.id).maybeSingle(),
      supabase.from('transactions').select('id,label,kind,amount,created_at').order('created_at',{ascending:false}).limit(100)
    ])
    if(p.error) setError('Profil : '+p.error.message)
    else setProfile(p.data)
    if(t.error) setError('Opérations : '+t.error.message)
    else setTransactions(t.data || [])
    if(p.data?.role === 'admin'){
      const [allProfiles,allTransactions] = await Promise.all([
        supabase.from('profiles').select('id,user_code,full_name,business_name,role,subscription_plan,subscription_expires_at,created_at').order('created_at',{ascending:false}).limit(200),
        supabase.from('transactions').select('id,user_id,label,kind,amount,created_at').order('created_at',{ascending:false}).limit(200)
      ])
      if(allProfiles.error) setError('Administration : '+allProfiles.error.message)
      else setAdminProfiles(allProfiles.data || [])
      if(allTransactions.error) setError('Administration : '+allTransactions.error.message)
      else setAdminTransactions(allTransactions.data || [])
    }
    setLoading(false)
  }

  useEffect(()=>{
    if(!isSupabaseConfigured){setLoading(false);return}
    let alive=true
    supabase.auth.getSession().then(async ({data,error:sessionError})=>{
      if(!alive)return
      if(sessionError)setError(sessionError.message)
      setUser(data.session?.user || null)
      await loadAccount(data.session?.user || null)
    })
    const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
      if(event==='PASSWORD_RECOVERY'){setMode('recovery');setPage('login')}
      const current=session?.user || null
      setUser(current)
      if(current) setTimeout(()=>loadAccount(current),0)
      else {setProfile(null);setTransactions([]);setLoading(false)}
    })
    return ()=>{alive=false;subscription.unsubscribe()}
  },[])

  const nav=p=>{setPage(p);setMobile(false);setError('');setMessage('')}
  const goToSection=id=>{setMobile(false);if(page!=='home'){setPage('home');setTimeout(()=>document.getElementById(id)?.scrollIntoView({behavior:'smooth'}),80)}else document.getElementById(id)?.scrollIntoView({behavior:'smooth'})}
  const recoverPassword=async()=>{setError('');setMessage('');if(!email.trim()){setError('Saisissez votre adresse e-mail pour recevoir le lien de réinitialisation.');return}setBusy(true);const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin});if(error)setError(error.message);else setMessage('Si cette adresse correspond à un compte, un lien de réinitialisation vient d’être envoyé.');setBusy(false)}
  const submitAuth=async e=>{
    e.preventDefault();setBusy(true);setError('');setMessage('')
    try{
      if(!isSupabaseConfigured) throw new Error('La connexion Supabase n’est pas encore configurée dans Vercel.')
      if(mode==='recovery'){
        const {error}=await supabase.auth.updateUser({password})
        if(error)throw error
        setPassword('');setMode('login');setMessage('Votre mot de passe a été modifié. Vous pouvez vous connecter.')
      }else if(mode==='signup'){
        const {data,error}=await supabase.auth.signUp({
          email:email.trim(),password,
          options:{data:{full_name:fullName.trim(),business_name:businessName.trim()}}
        })
        if(error)throw error
        if(data.session){setUser(data.user);await loadAccount(data.user);setPage('dashboard')}
        else setMessage('Compte créé. Consultez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous.')
      }else{
        const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password})
        if(error)throw error
        setUser(data.user);await loadAccount(data.user);setPage('dashboard')
      }
    }catch(err){setError(err.message || 'Une erreur est survenue.')}
    finally{setBusy(false)}
  }
  const logout=async()=>{if(!supabase)return;const {error}=await supabase.auth.signOut();if(error)setError(error.message);else nav('home')}
  const add=async()=>{
    if(!label.trim()||Number(amount)<=0)return
    setBusy(true);setError('')
    const {data,error}=await supabase.from('transactions').insert({
      user_id:user.id,label:label.trim(),amount:Number(amount),kind
    }).select('id,label,kind,amount,created_at').single()
    if(error)setError(error.message)
    else{setTransactions(old=>[data,...old]);setLabel('');setAmount('');setModal(false)}
    setBusy(false)
  }

  return <div className="app-shell">
    <header className="topbar"><div className="top-inner"><button className="mobile-menu" onClick={()=>setMobile(!mobile)} aria-label="Menu">{mobile?<X/>:<Menu/>}</button><button className="brand-button" onClick={()=>nav('home')}><Brand/></button><nav className={mobile?'nav open':'nav'}><button className="nav-link" onClick={()=>nav('home')}>Accueil</button><button className="nav-link" onClick={()=>goToSection('fonctionnalites')}>Fonctionnalités</button><button className="nav-link" onClick={()=>goToSection('tarifs')}>Tarifs</button><button className="nav-link" onClick={()=>nav(user?(profile?.role==='admin'?'admin':'dashboard'):'login')}>Mon espace</button>{user&&<button className="nav-link" onClick={()=>nav('payments')}>Abonnement</button>}{profile?.role==='admin'&&<button className="nav-link" onClick={()=>nav('admin')}>Administration</button>}</nav><button className="btn btn-dark top-cta" onClick={()=>nav(user?'dashboard':'login')}>{user?'Mon tableau de bord':'Se connecter'} <ArrowUpRight size={16}/></button></div></header>
    {page==='home'&&<main>
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><span className="live-dot"/> L’outil de gestion pensé pour l’Afrique</div><h1>Votre commerce mérite de <em>grandir.</em></h1><p className="hero-text">Suivez vos ventes, maîtrisez vos dépenses et connaissez vos bénéfices. Une gestion claire, simple et accessible depuis votre téléphone.</p><div className="hero-actions"><button className="btn btn-primary" onClick={()=>{setMode('signup');nav('login')}}>Créer mon espace <ArrowUpRight size={17}/></button><button className="btn btn-ghost" onClick={()=>nav(user?'dashboard':'login')}>Accéder à mon espace <ChevronRight size={17}/></button></div><div className="trust"><span><ShieldCheck size={16}/> Données privées par compte</span><span><LockKeyhole size={15}/> Connexion sécurisée</span></div></div>
      <div className="hero-visual"><div className="visual-glow"/><div className="dashboard-preview"><div className="preview-head"><div><small>ESPACE DE GESTION</small><h3>Bonjour, commerçant 👋</h3></div><div className="avatar">P</div></div><div className="preview-balance"><span>Solde estimé</span><strong>248 500 <small>FCFA</small></strong><div className="balance-trend"><TrendingUp size={14}/> Votre activité en un coup d’œil</div></div><div className="preview-grid"><div><span>Ventes</span><b>Suivies</b><small>en temps réel</small></div><div><span>Dépenses</span><b>Maîtrisées</b><small>au quotidien</small></div></div><div className="preview-chart"><div className="chart-title"><b>Activité récente</b><span>Vos opérations</span></div><div className="bars">{[34,52,42,76,58,90,68].map((v,i)=><i key={i} style={{height:v+'%'}}/>)}</div><div className="chart-days"><span>Lun</span><span>Mar</span><span>Mer</span><span>Jeu</span><span>Ven</span><span>Sam</span><span>Dim</span></div></div></div><div className="float-card"><span className="float-icon"><Check size={17}/></span><div><b>Vos données vous appartiennent</b><small>Un espace privé par commerçant</small></div></div></div></section>
      <section className="features" id="fonctionnalites"><div className="section-heading"><div className="eyebrow">VOTRE ACTIVITÉ, ENFIN PLUS LISIBLE</div><h2>Tout votre commerce. Une seule vue.</h2><p>Les essentiels pour suivre votre argent, comprendre vos résultats et garder le fil de vos opérations.</p></div><div className="feature-grid"><article className="feature-card"><div className="feature-icon"><ShoppingBag/></div><h3>Suivi des ventes</h3><p>Enregistrez vos ventes et retrouvez facilement les montants encaissés.</p><span className="feature-link">Suivre les entrées <ChevronRight size={15}/></span></article><article className="feature-card"><div className="feature-icon"><Wallet/></div><h3>Dépenses maîtrisées</h3><p>Consignez vos achats et charges pour mieux comprendre où va votre argent.</p><span className="feature-link">Garder le contrôle <ChevronRight size={15}/></span></article><article className="feature-card"><div className="feature-icon"><BarChart3/></div><h3>Résultat estimé</h3><p>Visualisez la différence entre les ventes et les dépenses enregistrées.</p><span className="feature-link">Lire vos résultats <ChevronRight size={15}/></span></article><article className="feature-card"><div className="feature-icon"><Boxes/></div><h3>Historique centralisé</h3><p>Retrouvez les opérations de votre activité dans un espace unique.</p><span className="feature-link">Tout retrouver <ChevronRight size={15}/></span></article></div></section>
      <section className="workflow-section"><div className="workflow-copy"><div className="eyebrow">SIMPLE DÈS LE PREMIER JOUR</div><h2>Moins de calculs. Plus de visibilité.</h2><p>ProfitPlus vous aide à prendre l’habitude de noter les mouvements de votre commerce pour décider avec des chiffres clairs.</p><div className="workflow-steps"><div><span>01</span><p><b>Créez votre espace</b><small>Renseignez votre nom et celui de votre commerce.</small></p></div><div><span>02</span><p><b>Enregistrez vos opérations</b><small>Ajoutez les ventes et les dépenses au fil de la journée.</small></p></div><div><span>03</span><p><b>Consultez votre activité</b><small>Retrouvez vos totaux et votre résultat estimé.</small></p></div></div></div><div className="workflow-visual"><div className="workflow-window"><div className="window-top"><span></span><span></span><span></span><small>APERÇU DE VOTRE ESPACE</small></div><div className="window-greeting"><small>VOTRE ACTIVITÉ</small><b>Bonjour, commerçant</b><span>Voici le résumé de votre commerce.</span></div><div className="window-metrics"><div><small>VENTES</small><b>+ 185 000</b><em>FCFA enregistrés</em></div><div><small>DÉPENSES</small><b>62 000</b><em>FCFA enregistrés</em></div></div><div className="window-result"><span>RÉSULTAT ESTIMÉ</span><b>123 000 FCFA</b><small>Ventes moins dépenses enregistrées</small></div><div className="window-lines"><i></i><i></i><i></i></div></div><div className="workflow-note"><ShieldCheck size={17}/><span><b>Votre espace reste privé</b><small>Vos données sont liées à votre compte.</small></span></div></div></section>
      <section className="pricing-section" id="tarifs"><div className="section-heading"><div className="eyebrow">DES FORMULES CLAIRES</div><h2>Choisissez le niveau de gestion adapté à votre commerce.</h2><p>Les deux formules sont valables 30 jours après validation du paiement.</p></div><div className="pricing-grid"><article className="pricing-card"><div className="pricing-info"><span className="pricing-label">FORMULE PRO</span><h3>Gérer mon activité</h3><p>Les outils essentiels pour suivre les mouvements de votre commerce.</p><ul><li><Check size={16}/> Tableau de bord et ventes</li><li><Check size={16}/> Dépenses et bénéfices</li><li><Check size={16}/> Historique complet et résultats estimés</li><li><Check size={16}/> Assistance WhatsApp</li></ul></div><div className="pricing-price"><strong>2 500 <em>FCFA</em></strong><span>pour 30 jours</span><button className="btn btn-primary full" onClick={()=>{setPlanIntent('pro');if(user)nav('payments');else{setMode('signup');nav('login')}}}>Choisir Pro <ArrowUpRight size={17}/></button></div></article><article className="pricing-card business-pricing"><div className="pricing-info"><span className="pricing-label">FORMULE BUSINESS</span><h3>Gérer activité et stocks</h3><p>Une gestion plus complète pour les commerces avec inventaire.</p><ul><li><Check size={16}/> Tout le contenu de Pro</li><li><Check size={16}/> Catalogue de produits</li><li><Check size={16}/> Entrées et sorties de stock</li><li><Check size={16}/> Alertes de stock faible</li></ul></div><div className="pricing-price"><strong>5 000 <em>FCFA</em></strong><span>pour 30 jours</span><button className="btn btn-primary full" onClick={()=>{setPlanIntent('business');if(user)nav('payments');else{setMode('signup');nav('login')}}}>Choisir Business <ArrowUpRight size={17}/></button></div></article></div></section>
      <div className="product-promo-wrap"><ProductPromo/></div>
      <section className="bottom-cta"><div><div className="eyebrow">PASSEZ À L’ACTION</div><h2>Donnez à votre commerce une gestion plus claire.</h2><p>Commencez simplement, et gardez une meilleure visibilité sur votre activité.</p></div><div className="hero-actions"><button className="btn btn-light" onClick={()=>{setMode('signup');nav('login')}}>Créer mon compte <ArrowUpRight size={17}/></button><a className="btn btn-whatsapp" href="https://wa.me/237654140694?text=Bonjour%20ProfitPlus%20Africa%2C%20j%E2%80%99ai%20besoin%20d%E2%80%99aide." target="_blank" rel="noreferrer"><MessageCircle size={17}/> Aide et support</a></div></section>
    </main>}
    {page==='login'&&<main className="login-page"><div className="login-side"><div className="eyebrow"><span className="live-dot"/> PROFITPLUS AFRICA</div><h1>{mode==='signup'?'Votre commerce commence ici.':'Chaque décision compte.'}</h1><p>Gardez le contrôle de vos ventes et de vos dépenses, où que vous soyez.</p><div className="login-points"><span><Check/> Une gestion simple</span><span><Check/> Une vision claire</span><span><Check/> Sur votre téléphone</span></div></div><div className="login-card"><div className="login-logo"><Brand/></div><h2>{mode==='signup'?'Créer mon compte':mode==='recovery'?'Choisir un nouveau mot de passe':'Bon retour parmi nous'}</h2><p className="muted">{mode==='signup'?'Créez votre espace professionnel.':mode==='recovery'?'Définissez un nouveau mot de passe sécurisé.':'Connectez-vous à votre espace de gestion.'}</p><form onSubmit={submitAuth}>
      {mode==='signup'&&<><label>Votre nom complet</label><input required value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Ex. Marie Ngo"/><label>Nom du commerce</label><input required value={businessName} onChange={e=>setBusinessName(e.target.value)} placeholder="Ex. Boutique Marie"/></>}
      <label>Adresse e-mail</label><input required type="email" placeholder="exemple@email.com" value={email} onChange={e=>setEmail(e.target.value)}/><label>Mot de passe</label><input required minLength={8} type="password" placeholder="8 caractères minimum" value={password} onChange={e=>setPassword(e.target.value)}/>
      {error&&<p className="auth-error" role="alert">{error}</p>}{message&&<p className="auth-success" role="status">{message}</p>}
      <button className="btn btn-primary full" disabled={busy}>{busy?'Veuillez patienter…':mode==='signup'?'Créer mon compte':mode==='recovery'?'Enregistrer le nouveau mot de passe':'Se connecter'} <ArrowUpRight size={17}/></button>
      </form><p className="login-note">{mode==='signup'?'Après création, suivez les indications affichées pour finaliser votre accès.':mode==='recovery'?'Votre nouveau mot de passe remplacera l’ancien.':'Vos opérations sont enregistrées dans votre espace privé.'}</p><button className="text-button" type="button" onClick={()=>{setMode(mode==='signup'?'login':'signup');setError('');setMessage('')}}>{mode==='signup'?'J’ai déjà un compte : me connecter':'Pas encore de compte ? Créer un compte'}</button>{mode==='login'&&<button className="text-button" type="button" disabled={busy} onClick={recoverPassword}>Mot de passe oublié ? Recevoir un lien</button>}<button className="text-button" onClick={()=>nav('home')}>Retour à l’accueil</button></div></main>}
    {page==='stock'&&user&&profile?.role!=='admin'&&profile?.subscription_plan==='business'&&profile?.subscription_expires_at&&new Date(profile.subscription_expires_at)>new Date()&&<StockManager user={user} onBack={()=>nav('dashboard')}/>}
    {page==='stock'&&user&&(profile?.subscription_plan!=='business'||!profile?.subscription_expires_at||new Date(profile.subscription_expires_at)<=new Date())&&<main className="payment-page"><section className="payment-plan"><div><span className="plan-kicker">FORMULE BUSINESS</span><h2>La gestion des stocks est réservée à Business.</h2><p>Passez à Business pour gérer vos produits, les entrées, les sorties et les alertes de stock.</p></div><strong>5 000 FCFA</strong><button className="btn btn-primary" onClick={()=>nav('payments')}>Voir les abonnements</button></section></main>}
    {page==='payments'&&user&&<PaymentCenter user={user} profile={profile} initialPlan={planIntent} isAdmin={profile?.role==='admin'} onUpdated={()=>loadAccount(user)} onBack={()=>nav(profile?.role==='admin'?'admin':'dashboard')}/>}
    {page==='admin'&&profile?.role==='admin'&&<main className="dashboard"><aside className="sidebar"><Brand/><div className="side-label">ADMINISTRATION</div><button className="side-item selected"><ShieldCheck/> Vue générale</button><button className="side-item" onClick={()=>nav('payments')}><CreditCard/> Paiements et abonnements</button><button className="side-item" onClick={()=>nav('dashboard')}><LayoutDashboard/> Mon espace commerçant</button><div className="side-help"><CircleHelp/><b>Console propriétaire</b><small>Accès administrateur sécurisé</small></div><button className="side-item" onClick={logout}><LogOut/> Déconnexion</button></aside><section className="dash-main"><div className="dash-top"><div><div className="eyebrow">ESPACE ADMINISTRATEUR</div><h1>Administration ProfitPlus</h1><p className="muted">Vue d’ensemble des comptes et de l’activité de la plateforme.</p></div></div>{loading?<div className="empty">Chargement des données…</div>:<><div className="stat-grid"><div className="stat-card"><div className="stat-top"><span>Commerçants inscrits</span><span className="stat-icon green"><Boxes/></span></div><strong>{adminProfiles.length}</strong><small>Comptes enregistrés</small></div><div className="stat-card"><div className="stat-top"><span>Opérations enregistrées</span><span className="stat-icon blue"><BarChart3/></span></div><strong>{adminTransactions.length}</strong><small>100 à 200 dernières opérations chargées</small></div><div className="stat-card"><div className="stat-top"><span>Volume des ventes chargées</span><span className="stat-icon green"><TrendingUp/></span></div><strong>{money(adminTransactions.filter(x=>x.kind==='Vente').reduce((n,x)=>n+Number(x.amount),0))}</strong><small>Sur les opérations récupérées</small></div></div><div className="activity-card"><div className="activity-head"><div><h3>Commerçants</h3><p className="muted">Comptes créés sur ProfitPlus Africa.</p></div></div><div className="table-wrap"><table><thead><tr><th>IDENTIFIANT</th><th>NOM</th><th>COMMERCE</th><th>RÔLE</th><th>FORMULE</th><th>ABONNEMENT</th><th>INSCRIPTION</th></tr></thead><tbody>{adminProfiles.map(p=><tr key={p.id}><td><b>{p.user_code||'—'}</b></td><td><b>{p.full_name||'—'}</b></td><td>{p.business_name||'—'}</td><td><span className="tag">{p.role==='admin'?'Administrateur':'Commerçant'}</span></td><td>{p.subscription_plan==='business'?'Business':p.subscription_plan==='pro'?'Pro':'—'}</td><td className="muted">{p.subscription_expires_at&&new Date(p.subscription_expires_at)>new Date()?'Actif jusqu’au '+new Date(p.subscription_expires_at).toLocaleDateString('fr-FR'):'Expiré / non abonné'}</td><td className="muted">{friendlyDate(p.created_at)}</td></tr>)}</tbody></table></div></div><div className="activity-card"><div className="activity-head"><div><h3>Activité récente</h3><p className="muted">Opérations de tous les comptes visibles par l’administration.</p></div></div>{adminTransactions.length===0?<div className="empty">Aucune opération enregistrée pour le moment.</div>:<div className="table-wrap"><table><thead><tr><th>DESCRIPTION</th><th>TYPE</th><th>COMPTE</th><th>DATE</th><th className="right">MONTANT</th></tr></thead><tbody>{adminTransactions.slice(0,30).map(t=><tr key={t.id}><td><b>{t.label}</b></td><td>{t.kind}</td><td className="muted">{adminProfiles.find(p=>p.id===t.user_id)?.business_name||t.user_id.slice(0,8)}</td><td className="muted">{friendlyDate(t.created_at)}</td><td className="right amount">{money(t.amount)}</td></tr>)}</tbody></table></div>}</div></>}</section></main>}
    {page==='dashboard'&&user&&profile?.role!=='admin'&&(!profile?.subscription_expires_at||new Date(profile.subscription_expires_at)<=new Date())&&<PaymentCenter user={user} profile={profile} isAdmin={false} onBack={()=>nav('home')}/>}
    {page==='dashboard'&&(profile?.role==='admin'||(profile?.subscription_expires_at&&new Date(profile.subscription_expires_at)>new Date()))&&<main className="dashboard"><aside className="sidebar"><Brand/><div className="side-label">MENU PRINCIPAL</div><button className="side-item selected"><LayoutDashboard/> Tableau de bord</button><button className="side-item" onClick={()=>nav('payments')}><CreditCard/> Abonnement / Paiement</button>{profile?.subscription_plan==='business'&&<button className="side-item" onClick={()=>nav('stock')}><Boxes/> Gestion des stocks</button>}{profile?.role==='admin'&&<button className="side-item" onClick={()=>nav('admin')}><ShieldCheck/> Administration</button>}<button className="side-item" onClick={()=>setModal(true)}><Plus/> Ajouter une opération</button><div className="side-help"><CircleHelp/><b>Besoin d’aide ?</b><small>{profile?.business_name || 'Votre espace de gestion'}</small><a className="btn btn-whatsapp full" href="https://wa.me/237654140694?text=Bonjour%20ProfitPlus%20Africa%2C%20j%E2%80%99ai%20besoin%20d%E2%80%99aide." target="_blank" rel="noreferrer"><MessageCircle size={16}/> Contacter le support</a></div><button className="side-item" onClick={logout}><LogOut/> Déconnexion</button></aside><section className="dash-main"><div className="dash-top"><div><div className="eyebrow">VOTRE ACTIVITÉ</div><h1>Bonjour {profile?.full_name || user?.email?.split('@')[0] || 'commerçant'}</h1><p className="muted">{profile?.business_name || 'Voici le résumé de votre commerce.'} · Identifiant : <b>{profile?.user_code || '—'}</b></p></div><button className="btn btn-primary" onClick={()=>setModal(true)}><Plus size={17}/> Nouvelle opération</button></div>
      {loading?<div className="empty">Chargement de votre espace…</div>:<><div className="stat-grid"><div className="stat-card"><div className="stat-top"><span>Entrées (ventes)</span><span className="stat-icon green"><TrendingUp/></span></div><strong>{money(totalIn)}</strong><small className="positive">Total des ventes enregistrées</small></div><div className="stat-card"><div className="stat-top"><span>Sorties (dépenses)</span><span className="stat-icon orange"><CreditCard/></span></div><strong>{money(totalOut)}</strong><small>Achats et charges</small></div><div className="stat-card"><div className="stat-top"><span>Bénéfice estimé</span><span className="stat-icon blue"><BarChart3/></span></div><strong>{money(totalIn-totalOut)}</strong><small className={totalIn-totalOut>=0?'positive':'negative'}>Ventes moins dépenses</small></div></div><div className="activity-card"><div className="activity-head"><div><h3>Opérations récentes</h3><p className="muted">Vos opérations enregistrées (100 dernières).</p></div><button className="btn btn-outline" onClick={()=>setModal(true)}><Plus size={16}/> Ajouter</button></div>{transactions.length===0?<div className="empty">Aucune opération. Ajoutez votre première vente ou dépense.</div>:<div className="table-wrap"><table><thead><tr><th>DESCRIPTION</th><th>TYPE</th><th>DATE</th><th className="right">MONTANT</th></tr></thead><tbody>{transactions.map(s=><tr key={s.id}><td><div className="operation-name"><span className={s.kind==='Vente'?'op-icon sale':'op-icon expense'}>{s.kind==='Vente'?<ShoppingBag size={16}/>:<PackagePlus size={16}/>}</span><b>{s.label}</b></div></td><td><span className={s.kind==='Vente'?'tag sale-tag':'tag expense-tag'}>{s.kind}</span></td><td className="muted">{friendlyDate(s.created_at)}</td><td className="right amount">{s.kind==='Vente'?'+':'−'} {money(s.amount)}</td></tr>)}</tbody></table></div>}</div></>}
      {error&&<p className="auth-error" role="alert">{error}</p>}<p className="demo-warning">Vos opérations sont sauvegardées dans votre compte. Les règles de sécurité de la base limitent chaque commerçant à ses propres données.</p><ProductPromo/></section></main>}
    {modal&&<div className="modal-backdrop" onClick={()=>setModal(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><h3>Nouvelle opération</h3><p className="muted">Ajoutez une vente ou une dépense.</p></div><button className="icon-button" onClick={()=>setModal(false)}><X/></button></div><label>Type d’opération</label><div className="choice-row"><button className={kind==='Vente'?'choice active-choice':'choice'} onClick={()=>setKind('Vente')}>Vente</button><button className={kind==='Dépense'?'choice active-choice':'choice'} onClick={()=>setKind('Dépense')}>Dépense</button></div><label>Description</label><input value={label} onChange={e=>setLabel(e.target.value)} placeholder="Ex. Vente de marchandises"/><label>Montant (FCFA)</label><input type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="Ex. 15000"/><button className="btn btn-primary full" disabled={busy} onClick={add}>{busy?'Enregistrement…':'Enregistrer l’opération'} <Check size={17}/></button></div></div>}
    <footer className="footer"><Brand/><span>© 2026 ProfitPlus Africa. La gestion de votre activité, simplement.</span><a className="footer-whatsapp" href="https://wa.me/237654140694?text=Bonjour%20ProfitPlus%20Africa%2C%20j%E2%80%99ai%20besoin%20d%E2%80%99aide." target="_blank" rel="noreferrer"><MessageCircle size={16}/> Aide &amp; support WhatsApp</a></footer>
  </div>
}
export default App
