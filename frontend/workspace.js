const app = document.querySelector('#app');
const dialog = document.querySelector('#detail');
const feedback = document.querySelector('#feedback');
const sessionKey = 'scamtrace.session';
const roleNames = { admin: 'Administrateur', analyst: 'Analyste', manager: 'Responsable d’agence' };
const states = { NOUVELLE: 'Nouvelle', EN_COURS: 'En cours', CONFIRMEE: 'Confirmée', REJETEE: 'Rejetée', CLOTUREE: 'Clôturée' };
const currency = new Intl.NumberFormat('fr-MA', {style: 'currency', currency: 'MAD'});
const sample = [
  'id,source,target,amount,type,date',
  'TX-1,A,H,100,TRANSFER,2026-01-01T09:01:00Z',
  'TX-2,B,H,200,TRANSFER,2026-01-01T09:02:00Z',
  'TX-3,H,X,60000,TRANSFER,2026-01-01T09:03:00Z'
].join('\n');
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const brand = '<a class="brand" href="#dashboard"><img src="logo.svg" alt="">ScamTrace</a>';
let user;
let token = sessionStorage.getItem(sessionKey);
let revision = 0;
let timer;
let page = 1;

function message(value) {
  feedback.textContent = value;
  clearTimeout(timer);
  timer = setTimeout(() => { feedback.textContent = ''; }, 8500);
}

function signOutLocal() {
  revision++;
  token = null;
  user = null;
  page = 1;
  feedback.textContent = '';
  clearTimeout(timer);
  sessionStorage.removeItem(sessionKey);
  dialog.close();
  loginScreen();
}

async function api(path, {method='GET', json, file, anonymous=false}={}) {
  const sentToken = token;
  const headers = {};
  if (sentToken && !anonymous) headers.Authorization = 'Bearer ' + sentToken;
  if (json) headers['Content-Type'] = 'application/json';
  if (file) headers['Content-Type'] = 'text/csv; charset=utf-8';
  const response = await fetch('/api/' + path, {
    method, headers, cache:'no-store', body: file ?? (json ? JSON.stringify(json) : undefined)
  });
  const body = await response.json().catch(() => ({}));
  if (response.status === 401 && !anonymous && token === sentToken) {
    signOutLocal();
    throw Error('Session expirée. Reconnectez-vous.');
  }
  if (!response.ok) {
    const detail = Array.isArray(body.detail) ? body.detail.map(e => e.msg).join(' · ') : body.detail;
    throw Object.assign(new Error(detail || 'API indisponible (' + response.status + ').'), {status:response.status});
  }
  return body;
}

function loginScreen(prefill = '') {
  app.removeAttribute('aria-busy');
  app.innerHTML = `<main class="login"><section class="panel login-card">${brand}
    <h1>Connexion</h1><p class="subtitle">Accédez à l’espace de votre agence.</p>
    <form id="login"><label class="field">Adresse e-mail<input name="email" type="email" autocomplete="username" value="${esc(prefill)}" required></label>
    <label class="field">Mot de passe<input name="password" type="password" autocomplete="current-password" required></label>
    <div class="login-aux"><button type="button" class="link-button" id="forgot-password">Mot de passe oublié ?</button></div>
    <p class="form-error" role="alert"></p><button class="button primary">Se connecter</button></form>
    <a class="secondary-link" href="demo.html">Explorer la démo hors ligne</a></section></main>`;
}

function forgotPasswordScreen(prefill = '') {
  app.removeAttribute('aria-busy');
  app.innerHTML = `<main class="login"><section class="panel login-card">${brand}
    <h1>Mot de passe oublié</h1><p class="subtitle">Saisissez votre adresse e-mail professionnelle pour recevoir un lien de réinitialisation.</p>
    <form id="forgot"><label class="field">Adresse e-mail<input name="email" type="email" autocomplete="username" value="${esc(prefill)}" required></label>
    <p class="form-error" role="alert"></p><p class="form-success" role="status"></p>
    <button class="button primary">Envoyer le lien</button></form>
    <button type="button" class="link-button" id="back-login">← Retour à la connexion</button></section></main>`;
}

const screens = {dashboard:'Vue d’ensemble', imports:'Importation CSV', users:'Utilisateurs', alerts:'Centre d’alertes',
  transactions:'Transactions', notifications:'Notifications', assistant:'Assistant IA', reports:'Rapport d’agence'};
function allowed() {
  return user.role === 'admin' ? ['dashboard','imports','users'] :
    ['dashboard','alerts','transactions','notifications','assistant',...(user.role === 'manager' ? ['reports'] : [])];
}

function frame(route) {
  app.innerHTML = `<aside class="sidebar">${brand}<div class="brand-sub">Investigation antifraude</div><nav>
    ${allowed().map(id=>`<a class="nav-item ${id===route?'active':''}" href="#${id}">${screens[id]}</a>`).join('')}</nav></aside>
    <div class="workspace"><header class="topbar"><strong>Agence ${esc(user.agency)}</strong>
    <div class="top-actions"><span>${esc(user.name)} · ${roleNames[user.role]}</span><button class="button" id="logout">Déconnexion</button></div></header>
    <main><h1>${screens[route]}</h1><section id="content" aria-live="polite">Chargement…</section></main></div>`;
  app.removeAttribute('aria-busy');
}

function grid(headers,rows) {
  if (!rows.length) return '<p class="empty">Aucun résultat.</p>';
  return `<div class="table-wrap"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(cells=>`<tr>${cells.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function alertTable(rows) {
  return grid(['Transaction','Score','Statut',''],rows.map(a=>[esc(a.transaction_id),esc(a.score)+'/100',states[a.status],
    `<button class="button" data-case="${Number(a.id)}">Examiner</button>`]));
}
function metrics(d) {
  return `<div class="stats live-stats">${[['Transactions',d.transactions],['Analysées',d.analyzed],['Alertes',d.alerts],
    ['Montant signalé',currency.format(d.flagged_amount)]].map(([label,value],i)=>`<div class="stat ${i===0?'stat--feature':''}"><span class="stat-top">${label}</span><strong class="stat-value">${esc(value)}</strong></div>`).join('')}</div>`;
}
const detection = '<button id="detect" class="button primary">Lancer la détection</button>';
const uploadForm = `<section class="panel live-panel"><h2>Importer des transactions</h2><form id="import">
  <label class="field">Fichier CSV · UTF-8 · 5 Mo maximum<input name="csv" type="file" accept=".csv,text/csv" required></label>
  <p class="form-error" role="alert"></p><div class="actions"><button class="button primary">Importer le fichier</button>
  <button type="button" class="button" id="sample">Importer l’exemple (3 transactions)</button></div></form>
  <p class="subtitle">Format standard : id, source, target, amount, type, date. Les fichiers PaySim sont également acceptés.</p></section>`;

function pager(count) {
  return `<div class="actions paging"><button class="button" data-page="-1" ${page===1?'disabled':''}>Précédent</button>
    Page ${page}<button class="button" data-page="1" ${count<100?'disabled':''}>Suivant</button></div>`;
}
async function content(route) {
  switch (route) {
    case 'dashboard': {
      const [stats,alerts] = await Promise.all([api('dashboard'), user.role==='admin'?[]:api('alerts')]);
      return metrics(stats) + (user.role==='admin'?uploadForm:
        `<section class="panel live-panel"><div class="toolbar"><h2>Alertes de l’agence</h2>${user.role==='analyst'?detection:''}
        <a class="button" href="#alerts">Toutes les alertes</a></div>${alertTable(alerts.slice(0,8))}</section>`);
    }
    case 'imports': return uploadForm;
    case 'alerts': {
      const rows=await api('alerts?page='+page);
      return `<section class="panel live-panel">${user.role==='analyst'?detection:''}${alertTable(rows)}${pager(rows.length)}</section>`;
    }
    case 'transactions': {
      const rows=await api('transactions?page='+page);
      return `<section class="panel live-panel">${grid(['Transaction','Émetteur','Bénéficiaire','Montant','Score'],rows.map(t=>
        [esc(t.id),esc(t.source),esc(t.target),currency.format(t.amount),t.score===null?'À analyser':esc(t.score)+'/100']))}${pager(rows.length)}</section>`;
    }
    case 'notifications': {
      const rows=await api('notifications');
      return `<section class="panel live-panel">${grid(['Destinataire de test','Message','Envoi'],rows.map(n=>
        [esc(n.recipient),esc(n.message),esc(n.status)]))}</section>`;
    }
    case 'users': {
      const rows=await api('users');
      return `<section class="panel live-panel">${grid(['Nom','E-mail','Rôle'],rows.map(u=>[esc(u.name),esc(u.email),roleNames[u.role]]))}
        <form id="new-user"><h2>Créer un utilisateur</h2><label class="field">Nom<input name="name" required maxlength="128"></label>
        <label class="field">E-mail<input name="email" type="email" required></label>
        <label class="field">Mot de passe<input name="password" type="password" minlength="12" maxlength="256" required autocomplete="new-password"></label>
        <label class="field">Rôle<select name="role"><option value="analyst">Analyste</option><option value="manager">Responsable d’agence</option></select></label>
        <p class="form-error" role="alert"></p><button class="button primary">Créer le compte</button></form></section>`;
    }
    case 'assistant': {
      const rows=await api('assistant/history');
      return `<section class="panel live-panel"><form id="ask"><label class="field">Question sur une transaction ou les alertes
        <input name="question" maxlength="600" required placeholder="Pourquoi TX-3 ?"></label><button class="button primary">Envoyer</button></form>
        ${rows.map(r=>`<div class="notification-item"><strong>${esc(r.question)}</strong><p>${esc(r.answer)}</p></div>`).join('')}</section>`;
    }
    case 'reports': {
      const report=await api('reports');
      return metrics(report)+grid(['Statut','Nombre'],report.by_status.map(r=>[states[r.status],esc(r.count)]));
    }
  }
}

async function render() {
  if (!user) return;
  const version=++revision;
  const route=allowed().includes(location.hash.slice(1)) ? location.hash.slice(1) : 'dashboard';
  frame(route);
  try {
    const html=await content(route);
    if(version===revision) document.querySelector('#content').innerHTML=html;
  } catch(error) {
    if(version===revision) document.querySelector('#content').innerHTML=`<p class="notice error">${esc(error.message)}</p><button id="retry" class="button">Réessayer</button>`;
  }
}

function transitions(status) {
  const manager=user.role==='manager';
  return {NOUVELLE:['EN_COURS'], EN_COURS:['EN_COURS','REJETEE',...(manager?['CONFIRMEE']:[])],
    CONFIRMEE:manager?['CLOTUREE']:[], REJETEE:manager?['CLOTUREE']:[], CLOTUREE:[]}[status];
}

async function openCase(id) {
  const version=revision;
  const [record,history]=await Promise.all([api('alerts/'+id),api('alerts/'+id+'/history')]);
  const tx=await api('transactions/'+encodeURIComponent(record.transaction_id));
  if(version!==revision || !user) return;
  const choices=transitions(record.status);
  dialog.innerHTML=`<div class="dialog-head"><h2 id="case-title">Dossier ${esc(tx.id)}</h2><button class="button" id="close">Fermer</button></div>
    <div class="detail-grid"><div><small>Montant</small>${currency.format(tx.amount)}</div><div><small>Score</small>${record.score}/100</div>
    <div><small>Émetteur</small>${esc(tx.source)}</div><div><small>Bénéficiaire</small>${esc(tx.target)}</div></div>
    <p class="graph-info">${record.reasons.map(esc).join(' · ')}</p><h3>Historique</h3>
    <ol class="timeline">${history.map(h=>`<li>${esc(h.created)} UTC · <strong>${states[h.status]}</strong><br>${esc(h.observation)}</li>`).join('')}</ol>
    ${choices.length?`<form id="decision" data-id="${id}" data-status="${record.status}"><label class="field">Décision<select name="status" aria-label="Décision">
    ${choices.map(s=>`<option value="${s}">${states[s]}</option>`).join('')}</select></label>
    <label class="field">Observation<textarea name="observation" required maxlength="1500"></textarea></label>
    <p class="form-error" role="alert"></p><button class="button primary">Enregistrer</button></form>`:''}`;
  if(!dialog.open) dialog.showModal();
}

async function importData(file) {
  if(file.size>5*1024*1024) throw Error('Le fichier dépasse 5 Mo.');
  const result=await api('imports',{method:'POST',file});
  await render();
  message(`Import terminé : ${result.inserted} ajoutée(s), ${result.duplicates} doublon(s). Un analyste peut lancer la détection.`);
}

document.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target;
  const button=form.querySelector('button:not([type="button"])');
  if(!button || button.disabled) return;
  button.disabled=true;
  const data=Object.fromEntries(new FormData(form));
  try {
    if(form.id==='login') {
      const result=await api('auth/login',{method:'POST',json:data,anonymous:true});
      token=result.access_token;
      sessionStorage.setItem(sessionKey,token);
      user=await api('auth/me');
      await render();
    } else if(form.id==='forgot') {
      const email=(data.email||'').trim();
      form.querySelector('.form-error').textContent='';
      form.querySelector('.form-success').textContent=
        `Si un compte actif est associé à ${email}, un lien de réinitialisation a été envoyé. En cas de besoin, contactez l’administrateur de votre agence.`;
    } else if(form.id==='import') await importData(data.csv);
    else if(form.id==='decision') {
      await api('alerts/'+form.dataset.id,{method:'PATCH',json:{...data,expected_status:form.dataset.status}});
      dialog.close(); await render(); message('Décision enregistrée dans l’historique.');
    } else if(form.id==='new-user') {
      await api('users',{method:'POST',json:data}); await render(); message('Compte créé.');
    } else if(form.id==='ask') {
      await api('assistant/messages',{method:'POST',json:data}); await render();
    }
  } catch(error) {
    const errorBox=form.querySelector('.form-error');
    if(errorBox && form.isConnected) errorBox.textContent=error.message;
    else message(error.message);
    if(form.id==='decision' && error.status===409) await openCase(form.dataset.id).catch(e=>message(e.message));
  } finally {button.disabled=false;}
});

document.addEventListener('click',async event=>{
  const button=event.target.closest('button');
  if(!button || button.type==='submit' && button.form) return;
  button.disabled=true;
  try {
    if(button.id==='forgot-password') forgotPasswordScreen(app.querySelector('#login input[name="email"]')?.value || '');
    else if(button.id==='back-login') loginScreen(app.querySelector('#forgot input[name="email"]')?.value || '');
    else if(button.dataset.case) await openCase(button.dataset.case);
    else if(button.dataset.page) {page+=Number(button.dataset.page);await render();}
    else if(button.id==='close') dialog.close();
    else if(button.id==='retry') await render();
    else if(button.id==='logout') {await api('auth/logout',{method:'POST'});signOutLocal();}
    else if(button.id==='sample') await importData(new Blob([sample],{type:'text/csv'}));
    else if(button.id==='detect') {
      const result=await api('detections',{method:'POST'});await render();
      message(`${result.analyzed} transaction(s) analysée(s), ${result.alerts_created} nouvelle(s) alerte(s).`);
    }
  } catch(error) {message(error.message);}
  finally {button.disabled=false;}
});

window.addEventListener('hashchange',()=>{page=1;dialog.close();render();});
if(token) {
  try {user=await api('auth/me'); await render();}
  catch(error) {loginScreen();message(error.message);}
} else loginScreen();
