  // ================= Notifications sur le téléphone (Web Push) — ouvert à tous les commerçants =================
  // Le commerçant accepte une fois ; son téléphone reçoit ensuite les messages même appli fermée.
  // Envoi : page Admin (réservé à l'admin de la plateforme) → fonction Supabase « notifier ».
  const NF_VAPID = 'BE6IAylJY7OA87WTED2uIfH3HuQbmt1DLHyc3lTgUagPLtcB6uKKZDjer6esFUz30Ij0PebeXE96Ni7TVcMubYk';
  const nfMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (window.matchMedia && matchMedia('(pointer:coarse)').matches);
  const nfIci = () => nfMobile() ? 'ce téléphone' : 'cet ordinateur';
  const nfOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  function nfKey(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); return Uint8Array.from(b, c => c.charCodeAt(0)); }
  async function nfEtat() {
    if (!nfOk()) return 'impossible';
    if (Notification.permission === 'denied') return 'refuse';
    try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); return sub && Notification.permission === 'granted' ? 'actif' : 'inactif'; } catch (e) { return 'inactif'; }
  }
  async function nfActiver() {
    if (!nfOk()) { toast(tr((nfMobile() ? 'Ce téléphone' : 'Cet ordinateur') + ' ne permet pas les notifications. Sur iPhone : ajoute d\'abord BoromBoutik à l\'écran d\'accueil.')); return false; }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast(tr('Notifications refusées. Tu peux les autoriser dans les réglages du navigateur.')); return false; }
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: nfKey(NF_VAPID) });
    const j = sub.toJSON(), u = state.currentUser || {};
    const { error } = await supabaseClient.from('push_abonnements').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_id: u.id, commerce_id: u.commerceId || CURRENT_COMMERCE_ID || null, ua: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' });
    if (error) { console.error(error); toast('⚠️ ' + error.message); return false; }
    toast('🔔 ' + tr('Notifications activées sur ' + nfIci()));
    return true;
  }
  async function nfDesactiver() {
    try {
      const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
      if (sub) { await supabaseClient.from('push_abonnements').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
      toast(tr('Notifications désactivées'));
    } catch (e) { console.error(e); }
  }
  async function nfRenderCarte() {
    const box = document.getElementById('nfCarte'); if (!box) return;
    const st = await nfEtat();
    const txt = { actif: '✅ ' + tr('Activées sur ' + nfIci()), inactif: tr('Pas encore activées sur ' + nfIci()), refuse: '🚫 ' + tr('Bloquées : autorise-les dans les réglages du navigateur (icône 🔒 à côté de l\'adresse)'), impossible: tr((nfMobile() ? 'Ce téléphone' : 'Cet ordinateur') + ' ne permet pas les notifications. Sur iPhone : ajoute BoromBoutik à l\'écran d\'accueil (Partager → Sur l\'écran d\'accueil), puis ouvre-le depuis l\'icône.') }[st];
    box.querySelector('.nf-etat').textContent = txt;
    const b = box.querySelector('.nf-btn');
    b.style.display = (st === 'actif' || st === 'inactif') ? '' : 'none';
    b.textContent = st === 'actif' ? tr('Désactiver') : '🔔 ' + tr('Activer les notifications');
    b.className = st === 'actif' ? 'nf-btn ghost' : 'nf-btn primary';
    b.dataset.etat = st;
  }
  function nfInit() {
    if (!state.currentUser || document.getElementById('nfCarte')) return;   // ouvert à tous (05/12/2026)
    const par = document.getElementById('panel-parametres'); if (!par) return;
    const c = document.createElement('div'); c.className = 'card'; c.id = 'nfCarte';
    c.innerHTML = `<div class="row-head"><h2>🔔 ${escapeHtml(tr('Notifications'))}</h2></div><p class="hint-text" style="margin-top:0;">${escapeHtml(tr('Reçois les messages importants de BoromBoutik sur ton téléphone ou ton ordinateur, même quand l\'appli est fermée.'))}</p><p class="nf-etat" style="font-weight:600;"></p><button type="button" class="nf-btn primary"></button>`;
    const tete = par.querySelector(':scope > .ub-sep');   // titre « Mon profil »
    if (tete) tete.insertAdjacentElement('afterend', c); else par.insertBefore(c, par.firstChild);
    c.querySelector('.nf-btn').addEventListener('click', async (e) => { e.target.disabled = true; try { e.target.dataset.etat === 'actif' ? await nfDesactiver() : await nfActiver(); } finally { e.target.disabled = false; nfRenderCarte(); } });
    nfRenderCarte();
    // Page Admin : carte d'envoi (visible seulement si la page Admin l'est)
    const adm = document.getElementById('panel-admin');
    if (adm && !document.getElementById('nfAdmin')) {
      const a = document.createElement('div'); a.className = 'card'; a.id = 'nfAdmin';
      a.innerHTML = `<div class="row-head"><h2>🔔 Envoyer une notification</h2></div>
        <p class="hint-text" style="margin-top:0;">Arrive sur l'écran (téléphone ou ordinateur) des commerçants qui ont activé les notifications. Commence toujours par « Moi seulement » pour tester.</p>
        <div class="field-grid"><div><label>Titre</label><input id="nfTitre" maxlength="80" value="BoromBoutik"></div>
        <div><label>Envoyer à</label><select id="nfCible"><option value="moi">Moi seulement (test)</option><option value="vides">Boutiques sans produit</option><option value="tous">Tous les commerçants</option></select></div></div>
        <label>Message</label><textarea id="nfMsg" rows="3" maxlength="300" placeholder="Ex. : Ta boutique est vide 😅 Ajoute ton 1er produit en 10 secondes !"></textarea>
        <label style="margin-top:8px; display:block;">Quand il touche la notification, ouvrir</label><select id="nfPage"><option value="produits">📦 Ajouter un produit</option><option value="ventes">🛒 Ventes (caisse)</option><option value="dashboard">🏠 Accueil</option><option value="profil">👤 Mon profil</option></select>
        <div style="margin-top:10px; display:flex; gap:10px; align-items:center; flex-wrap:wrap;"><button type="button" class="primary" id="nfEnvoyer">📤 Envoyer</button><span id="nfRes" class="muted"></span></div>`;
      adm.insertBefore(a, adm.firstChild);   // tout en haut de la page Admin
      a.querySelector('#nfEnvoyer').addEventListener('click', async (e) => {
        const titre = document.getElementById('nfTitre').value.trim() || 'BoromBoutik', message = document.getElementById('nfMsg').value.trim(), cible = document.getElementById('nfCible').value, page = document.getElementById('nfPage').value;
        const res = document.getElementById('nfRes');
        if (!message) { res.textContent = '⚠️ Écris un message.'; return; }
        if (cible !== 'moi' && !confirm(`Envoyer à « ${cible === 'tous' ? 'tous les commerçants' : 'les boutiques sans produit'} » ?\n\n${titre}\n${message}`)) return;
        e.target.disabled = true; res.textContent = '⏳ Envoi…';
        try {
          const { data, error } = await supabaseClient.functions.invoke('notifier', { body: { titre, message, cible, url: './?ouvrir=' + page } });
          if (error) throw error; if (data && data.error) throw new Error(data.error);
          res.textContent = `✅ Envoyé : ${data.ok} appareil(s)` + (data.echec ? ` · ${data.echec} échec(s)` : '') + (data.retires ? ` · ${data.retires} ancien(s) retiré(s)` : '') + (data.total === 0 ? ' — personne n\'a encore activé les notifications pour cette cible.' : '');
        } catch (err) { console.error(err); res.textContent = '⚠️ ' + (err.message || err); }
        finally { e.target.disabled = false; }
      });
    }
  }
  window.nfInit = nfInit;

  // Ouvrir la bonne page quand on touche une notification (?ouvrir=produits|ventes|dashboard|profil)
  function nfOuvrir(page) {
    if (!page) return;
    if (page === 'profil') { const b = document.querySelector('nav.tabs button[data-tab="parametres"]'); if (b) b.click(); return; }
    const b = document.querySelector(`nav.tabs button[data-tab="${page}"]`);
    if (!b || b.style.display === 'none') return;
    b.click();
    if (page === 'produits') setTimeout(() => { const f = document.getElementById('p-nom'); if (f) (f.closest('.card') || f).scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 250);
  }
  (function () {
    let page = null;
    try { const u = new URL(location.href); page = u.searchParams.get('ouvrir'); if (page) { u.searchParams.delete('ouvrir'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } } catch (e) {}
    if (page) { let n = 0; const t = setInterval(() => { n++; if ((state.currentUser && document.querySelector('nav.tabs button[data-tab="produits"]')) || n > 60) { clearInterval(t); if (state.currentUser) nfOuvrir(page); } }, 500); }
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data && e.data.type === 'bb-ouvrir') nfOuvrir(e.data.page); });
  })();

  // Petite demande au bon moment (comptes de test d'abord) : après le 1er produit ou à la 2e ouverture,
  // jamais plus d'une fois tous les 7 jours, et seulement si le téléphone n'a encore rien répondu.
  const NF_PLUSTARD = 'bb_nf_plustard', NF_VISITES = 'bb_nf_visites';
  try { if (!sessionStorage.getItem('bb_nf_vu')) { sessionStorage.setItem('bb_nf_vu', '1'); localStorage.setItem(NF_VISITES, String((+localStorage.getItem(NF_VISITES) || 0) + 1)); } } catch (e) {}
  async function nfDemander() {
    try {
      if (document.getElementById('nfAsk') || !state.currentUser || !nfOk()) return;
      if (Notification.permission !== 'default') return;
      const t = +localStorage.getItem(NF_PLUSTARD) || 0;
      if (Date.now() - t < 7 * 86400000) return;
      const visites = +localStorage.getItem(NF_VISITES) || 0;
      if (!((state.products || []).length >= 1 || visites >= 2)) return;
      if ((await nfEtat()) === 'actif') return;
      const d = document.createElement('div'); d.id = 'nfAsk'; d.setAttribute('role', 'dialog');
      d.innerHTML = `<div class="nf-ask-ic">🔔</div><div class="nf-ask-txt"><b>${escapeHtml(tr(nfMobile() ? 'Veux-tu être prévenu sur ton téléphone ?' : 'Veux-tu être prévenu sur cet ordinateur ?'))}</b><span>${escapeHtml(tr('Rupture de stock, nouveautés BoromBoutik…'))}</span></div>
        <div class="nf-ask-btns"><button type="button" class="primary" data-nf="oui">${escapeHtml(tr('Oui, activer'))}</button><button type="button" class="ghost" data-nf="non">${escapeHtml(tr('Plus tard'))}</button></div>`;
      document.body.appendChild(d);
      d.addEventListener('click', async (e) => {
        const k = e.target.closest('[data-nf]'); if (!k) return;
        d.remove();
        if (k.dataset.nf === 'oui') { await nfActiver(); nfRenderCarte(); }
        else { try { localStorage.setItem(NF_PLUSTARD, String(Date.now())); } catch (er) {} }
      });
    } catch (e) { console.error(e); }
  }
  setTimeout(nfDemander, 8000);
  setInterval(nfDemander, 60000);

