  // ---- Anti-robots : Cloudflare Turnstile (presque invisible, sans e-mail de confirmation) ----
  // La clé ci-dessous est la clé PUBLIQUE du site (elle peut être dans le code). La clé SECRÈTE reste dans Supabase.
  // Le jeton est envoyé à Supabase à l'inscription, à la connexion et au « mot de passe oublié ».
  // Tant que la protection CAPTCHA n'est pas activée dans Supabase, le jeton est simplement ignoré.
  const TURNSTILE_SITEKEY = '0x4AAAAAAFwk6cGGGUpmBrsA';
  let capLoad = null, capWid = null, capTok = null, capWait = [];
  function capFlush(v) { capWait.splice(0).forEach(f => f(v)); }
  function captchaLoad() {
    if (capLoad) return capLoad;
    capLoad = new Promise((resolve) => {
      if (window.turnstile) return resolve(true);
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true; s.defer = true;
      s.onload = () => resolve(!!window.turnstile);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
      setTimeout(() => resolve(!!window.turnstile), 10000);
    });
    return capLoad;
  }
  async function captchaPrepare() {
    try {
      if (capWid !== null || !(await captchaLoad()) || !window.turnstile) return;
      const box = document.getElementById('captchaBox');
      if (!box || capWid !== null) return;
      capWid = window.turnstile.render(box, {
        sitekey: TURNSTILE_SITEKEY,
        appearance: 'interaction-only',
        language: (document.documentElement.lang || 'fr').slice(0, 2),
        callback: (t) => { capTok = t; capFlush(t); },
        'expired-callback': () => { capTok = null; },
        'error-callback': () => { capTok = null; capFlush(undefined); return true; },
      });
    } catch (e) { console.error(e); }
  }
  // Renvoie un jeton (ou rien si Turnstile est indisponible : hors ligne, domaine de test…)
  async function captchaToken() {
    if (!(await captchaLoad()) || !window.turnstile) return undefined;
    await captchaPrepare();
    if (capTok) return capTok;
    // Réseau lent : on attend jusqu'à 30 s. Si Cloudflare demande de cocher la case, on le dit clairement.
    const hint = setTimeout(() => { if (!capTok) captchaHint(true); }, 4000);
    const tok = await new Promise((resolve) => { capWait.push(resolve); setTimeout(() => resolve(capTok || undefined), 30000); });
    clearTimeout(hint); captchaHint(false);
    return tok;
  }
  function captchaHint(on) {
    let el = document.getElementById('captchaHint');
    if (!on) { if (el) el.remove(); return; }
    const box = document.getElementById('captchaBox'); if (!box || el) return;
    el = document.createElement('div'); el.id = 'captchaHint';
    el.style.cssText = 'text-align:center; font-size:13px; color:#a35b00; margin-top:6px;';
    el.textContent = '⏳ Vérification anti-robot en cours… Si une case apparaît au-dessus, coche-la.';
    box.insertAdjacentElement('afterend', el);
  }
  // Un seul envoi à la fois : sur un réseau lent, les clics répétés envoyaient plusieurs demandes avec le même jeton (refusées)
  let authBusy = false;
  async function authRun(btnId, fn) {
    if (authBusy) return;
    const btn = document.getElementById(btnId); const label = btn ? btn.textContent : '';
    authBusy = true; if (btn) { btn.disabled = true; btn.textContent = '⏳ Patiente…'; }
    try { await fn(); } catch (e) { console.error(e); showAuthError('Erreur : ' + (e.message || e)); }
    finally { authBusy = false; if (btn) { btn.disabled = false; btn.textContent = label; } }
  }
  // Envoie une demande protégée ; si Supabase refuse le jeton (expiré, déjà utilisé, absent), on en redemande un neuf et on réessaie une fois
  async function withCaptcha(call) {
    let res = await call(await captchaToken()); captchaUsed();
    if (res && res.error && captchaMsg(res.error)) { res = await call(await captchaToken()); captchaUsed(); }
    return res;
  }
  // Un jeton ne sert qu'une fois : on en redemande un nouveau après chaque essai
  function captchaUsed() { capTok = null; try { if (capWid !== null && window.turnstile) window.turnstile.reset(capWid); } catch (e) {} }
  function captchaMsg(error) { return error && (/captcha/i.test(error.message || '') || error.code === 'captcha_failed') ? 'Vérification anti-robot impossible. Vérifie ta connexion internet (ou coche la case si elle apparaît), puis réessaie.' : null; }
  // Prépare la vérification dès que l'écran de connexion est utilisé (pas pour les utilisateurs déjà connectés)
  ['loginOverlay'].forEach(id => { const el = document.getElementById(id); if (el) ['focusin', 'pointerdown'].forEach(ev => el.addEventListener(ev, () => { captchaPrepare(); }, { once: true })); });
  // Et dès que l'écran de connexion est affiché (le chargement de Cloudflare peut être lent sur les réseaux mobiles)
  setTimeout(() => { const lo = document.getElementById('loginOverlay'); if (lo && getComputedStyle(lo).display !== 'none' && navigator.onLine !== false) captchaPrepare(); }, 1500);

  // ---- Onglets Connexion / Créer / Rejoindre ----
  const authTabs = { login: 'authPaneLogin', signup: 'authPaneSignup', join: 'authPaneJoin' };
  function showAuthTab(name) {
    Object.entries(authTabs).forEach(([key, paneId]) => {
      document.getElementById(paneId).style.display = key === name ? '' : 'none';
      document.getElementById('authTab' + key[0].toUpperCase() + key.slice(1)).classList.toggle('active', key === name);
    });
    document.getElementById('authPaneForgot').style.display = 'none';
    document.getElementById('authPaneRecovery').style.display = 'none';
    document.getElementById('authTabsRow').style.display = 'flex';
    document.getElementById('authTitle').textContent = name === 'signup' ? '🏪 Crée ta boutique gratuitement' : 'Connexion';
    const sub = document.getElementById('authSub'); if (sub) sub.style.display = name === 'signup' ? '' : 'none';
  }
  // Premier onglet affiché : « Créer mon commerce » pour un nouveau venu (jamais connecté sur cet appareil)
  // ou quand le lien contient ?inscription ; sinon « Se connecter ».
  function authStartTab() {
    try { if (/[?&#]inscription\b/.test((window.location.search || '') + (window.location.hash || ''))) return 'signup'; } catch (e) {}
    let last = null; try { last = localStorage.getItem('sf_last_user'); } catch (e) {}
    return last ? 'login' : 'signup';
  }

  // ---- Mot de passe oublié ----
  function showOnlyAuthPane(paneId, title) {
    Object.values(authTabs).forEach(id => { document.getElementById(id).style.display = 'none'; });
    document.getElementById('authPaneForgot').style.display = paneId === 'authPaneForgot' ? '' : 'none';
    document.getElementById('authPaneRecovery').style.display = paneId === 'authPaneRecovery' ? '' : 'none';
    document.getElementById('authTabsRow').style.display = 'none';
    document.getElementById('authTitle').textContent = title;
    const sub = document.getElementById('authSub'); if (sub) sub.style.display = 'none';
  }
  document.getElementById('linkForgot').addEventListener('click', (e) => {
    e.preventDefault();
    clearAuthError();
    document.getElementById('forgot-email').value = document.getElementById('login-email').value.trim();
    document.getElementById('forgotInfo').textContent = '';
    showOnlyAuthPane('authPaneForgot', 'Mot de passe oublié');
  });
  document.getElementById('linkForgotBack').addEventListener('click', (e) => { e.preventDefault(); clearAuthError(); showAuthTab('login'); });
  document.getElementById('btnForgotSend').addEventListener('click', async () => {
    if (!supabaseClient) { showAuthError('Connexion indisponible.'); return; }
    clearAuthError();
    const email = document.getElementById('forgot-email').value.trim();
    const info = document.getElementById('forgotInfo');
    if (!email) { showAuthError('Entre ton email.'); return; }
    const btn = document.getElementById('btnForgotSend');
    btn.disabled = true;
    try {
      const { error } = await withCaptcha((t) => supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname, captchaToken: t }));
      if (error) {
        if (captchaMsg(error)) { showAuthError(captchaMsg(error)); return; }
        if (error.status === 429 || /rate limit/i.test(error.message || '')) showAuthError('Trop de demandes. Réessaie dans quelques minutes.');
        else showAuthError("Impossible d'envoyer l'email pour le moment. Demande à ton propriétaire de réinitialiser ton mot de passe.");
        return;
      }
      info.textContent = "Si cet email correspond à un compte, un lien vient d'être envoyé. Pense à vérifier les courriers indésirables (spam).";
    } finally { btn.disabled = false; }
  });

  // ---- Nouveau mot de passe, après le lien reçu par email ----
  function showRecoveryForm() {
    state.recoveryFormShown = true;
    document.getElementById('loginOverlay').style.display = 'flex';
    document.getElementById('recovery-p1').value = '';
    document.getElementById('recovery-p2').value = '';
    clearAuthError();
    showOnlyAuthPane('authPaneRecovery', 'Nouveau mot de passe');
  }
  document.getElementById('btnRecoverySave').addEventListener('click', async () => {
    if (!supabaseClient) { showAuthError('Connexion indisponible.'); return; }
    clearAuthError();
    const p1 = document.getElementById('recovery-p1').value;
    const p2 = document.getElementById('recovery-p2').value;
    if (p1.length < 8) { showAuthError('Le mot de passe doit faire au moins 8 caractères.'); return; }
    if (p1 !== p2) { showAuthError('Les deux mots de passe ne sont pas identiques.'); return; }
    const { error } = await supabaseClient.auth.updateUser({ password: p1 });
    if (error) { showAuthError(error.message || 'Impossible de changer le mot de passe.'); return; }
    state.recoveryInProgress = false;
    try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
    showAuthTab('login');
    const { data } = await supabaseClient.auth.getSession();
    if (data && data.session) loadProfileAndCommerce(data.session.user);
    toast('Mot de passe modifié.');
  });
  function clearAuthError() {
    document.getElementById('loginError').style.display = 'none';
  }
  document.getElementById('authTabLogin').addEventListener('click', () => { showAuthTab('login'); clearAuthError(); });
  document.getElementById('authTabSignup').addEventListener('click', () => { showAuthTab('signup'); clearAuthError(); });
  document.getElementById('authTabJoin').addEventListener('click', () => { showAuthTab('join'); clearAuthError(); });

  function showAuthError(msg) {
    const el = document.getElementById('loginError');
    el.style.color = '#dc2626';
    el.textContent = msg;
    el.style.display = 'block';
  }

  document.getElementById('btnLogin').addEventListener('click', () => authRun('btnLogin', async () => {
    if (!supabaseClient) { showAuthError('Connexion indisponible.'); return; }
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    if (!email || !password) { showAuthError('Entre ton email et ton mot de passe.'); return; }
    clearAuthError();
    const { error } = await withCaptcha((t) => supabaseClient.auth.signInWithPassword({ email, password, options: { captchaToken: t } }));
    if (error && captchaMsg(error)) { showAuthError(captchaMsg(error)); return; }
    if (error) { showAuthError(error.message === 'Invalid login credentials' ? 'Email ou mot de passe incorrect.' : error.message); return; }
  }));

  document.getElementById('btnSignup').addEventListener('click', () => authRun('btnSignup', async () => {
    if (!supabaseClient) { showAuthError('Connexion indisponible.'); return; }
    const commerceNom = document.getElementById('signup-commerce').value.trim();
    const nom = document.getElementById('signup-nom').value.trim();
    const tel = document.getElementById('signup-tel').value.trim();
    const source = document.getElementById('signup-source').value;
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    if (!commerceNom || !nom || !tel || !email || !password) { showAuthError('Remplis tous les champs.'); return; }
    if (!signupTelOk(tel)) { showAuthError('Numéro de téléphone invalide : écris-le en chiffres (ex : 77 123 45 67 ou +221 77 123 45 67).'); return; }
    if (!source) { showAuthError('Dis-nous comment tu as connu BoromBoutik.'); return; }
    if (password.length < 8) { showAuthError('Le mot de passe doit faire au moins 8 caractères.'); return; }
    // Un numéro = un seul commerce : on vérifie avant de créer le compte (si la vérification échoue, on laisse passer)
    try {
      const { data: dejaPris, error: telErr } = await supabaseClient.rpc('tel_deja_utilise', { p_tel: tel });
      if (!telErr && dejaPris === true) { showAuthError('📞 Ce numéro a déjà un compte BoromBoutik. Touche « Se connecter » avec ton e-mail et ton mot de passe. Mot de passe oublié ? Touche « Mot de passe oublié ». Besoin d\'aide : WhatsApp +33 6 05 95 86 73.'); return; }
    } catch (e) { console.error(e); }
    state.signupInProgress = true;
    // « Comment as-tu connu BoromBoutik ? » est gardé avec le compte (sf_source), pour savoir ce qui amène des clients.
    // Les infos du commerce sont gardées avec le compte : si l'e-mail doit d'abord être confirmé, le commerce est créé à la première connexion.
    const { data, error } = await withCaptcha((t) => supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: location.origin, captchaToken: t, data: { sf_action: 'create', sf_commerce: commerceNom, sf_nom: nom, sf_tel: tel, sf_source: source } } }));
    if (error) { state.signupInProgress = false; showAuthError(captchaMsg(error) || error.message); return; }
    if (!data.session) { state.signupInProgress = false; showConfirmEmailInfo(email); return; }
    const { error: rpcErr } = await supabaseClient.rpc('create_commerce_and_owner', { p_commerce_nom: commerceNom, p_user_nom: nom });
    if (rpcErr) { await abortSignup("Compte créé mais erreur lors de la création du commerce : " + rpcErr.message); return; }
    await saveSignupTel(data.session.user, tel);
    await finishSignup(data.session.user);
  }));

  document.getElementById('btnJoin').addEventListener('click', () => authRun('btnJoin', async () => {
    if (!supabaseClient) { showAuthError('Connexion indisponible.'); return; }
    const code = document.getElementById('join-code').value.trim().toLowerCase();
    const nom = document.getElementById('join-nom').value.trim();
    const role = document.getElementById('join-role').value;
    const email = document.getElementById('join-email').value.trim();
    const password = document.getElementById('join-password').value;
    if (!code || !nom || !email || !password) { showAuthError('Remplis tous les champs.'); return; }
    if (password.length < 8) { showAuthError('Le mot de passe doit faire au moins 8 caractères.'); return; }
    // Le code est vérifié AVANT de créer le compte : un code faux ne doit pas laisser un compte sans boutique
    // (si la vérification elle-même échoue, on laisse passer : join_commerce refusera de toute façon un code faux)
    try {
      const { data: codeOk, error: codeErr } = await supabaseClient.rpc('code_invitation_valide', { p_code: code });
      if (!codeErr && codeOk === false) { showAuthError('🔑 Ce code d\'invitation n\'existe pas. Demande le bon code au propriétaire de la boutique : il le trouve dans l\'onglet « 💾 Données », carte « 🔑 Inviter ton équipe » (un code de 16 lettres et chiffres). Tu veux plutôt créer ta propre boutique ? Touche l\'onglet « Créer mon commerce ».'); return; }
    } catch (e) { console.error(e); }
    state.signupInProgress = true;
    const { data, error } = await withCaptcha((t) => supabaseClient.auth.signUp({ email, password, options: { emailRedirectTo: location.origin, captchaToken: t, data: { sf_action: 'join', sf_code: code, sf_nom: nom } } }));
    if (error) { state.signupInProgress = false; showAuthError(captchaMsg(error) || error.message); return; }
    if (!data.session) { state.signupInProgress = false; showConfirmEmailInfo(email); return; }
    const { error: rpcErr } = await supabaseClient.rpc('join_commerce', { p_invite_code: code, p_user_nom: nom, p_role: role });
    if (rpcErr) { await abortSignup(rpcErr.message.includes('invalide') ? 'Code invitation invalide.' : rpcErr.message); return; }
    await finishSignup(data.session.user);
  }));

  // ---- Badge du profil (en haut) : version « pro » avec menu, en test sur les comptes de test (window.BB_TEST) ----
  function ubPro() { return !!window.BB_TEST; }
  function ubInitiales(n) { const m = String(n || '?').trim().split(/\s+/).filter(Boolean); return ((m[0] || '?')[0] + (m.length > 1 ? m[m.length - 1][0] : '')).toUpperCase(); }
  function ubAvatar() {
    const c = state.commerce || {}, u = state.currentUser || {};
    const logo = c.logoUrl && /^(data:image|https?:)/.test(c.logoUrl) ? c.logoUrl : '';
    return logo ? `<span class="ub-av ub-av-img"><img src="${escapeHtml(logo)}" alt=""></span>` : `<span class="ub-av">${escapeHtml(ubInitiales(u.nom))}</span>`;
  }
  function ubRender() {
    const badge = document.getElementById('userBadge'); const u = state.currentUser;
    if (!badge || !u) return;
    const role = ROLE_LABEL[u.role] || u.role || '';
    if (!ubPro()) { badge.classList.remove('ub-pro'); badge.textContent = `👤 ${u.nom} · ${role}`; badge.title = 'Déconnexion'; try { if (window.nfInit) window.nfInit(); } catch (e) { console.error(e); } return; }
    badge.classList.add('ub-pro'); badge.title = tr('Mon profil');
    try { ubProfilLayout(); } catch (e) { console.error(e); }
    try { if (window.nfInit) window.nfInit(); } catch (e) { console.error(e); }
    badge.innerHTML = `${ubAvatar()}<span class="ub-txt"><b>${escapeHtml(u.nom || '')}</b><small>${escapeHtml(tr(role))}</small></span><span class="ub-chev">▾</span>`;
  }
  window.ubRender = ubRender;
  // ---- Page « Mon profil » (comptes de test) : Paramètres + Données réunis, onglets retirés du menu ----
  function ubProfilLayout() {
    if (!ubPro() || document.body.dataset.ubProfil) return;
    const par = document.getElementById('panel-parametres'), don = document.getElementById('panel-donnees');
    if (!par || !don) return;
    document.body.dataset.ubProfil = '1';
    const cardOf = (sel, root) => { const el = (root || document).querySelector(sel); return el && (el.classList.contains('card') ? el : el.closest('.card')); };
    const boutique = cardOf('#cm-nom', don), invite = document.getElementById('inviteCard'), abo = document.getElementById('aboCard');
    const equipe = cardOf('#pmTeamBody', par), compte = cardOf('#pm-email', par), legal = cardOf('[data-legal="cgu"]', par), suppr = cardOf('#btnDeleteAccount', par);
    const sauvegardes = [...don.querySelectorAll(':scope > .card')].filter(c => c !== boutique && c !== invite);
    const h = boutique && boutique.querySelector('h2'); if (h) h.textContent = '🏪 ' + tr('Ma boutique');
    const eh = equipe && equipe.querySelector('.hint-text'); if (eh) eh.textContent = tr("Change le rôle ou retire l'accès de quelqu'un. Le code pour inviter un nouveau membre est juste en dessous.");
    const sep = (txt, id) => { const d = document.createElement('div'); d.className = 'ub-sep'; if (id) d.id = id; d.textContent = txt; return d; };
    const order = [sep('👤 ' + tr('Mon profil')), boutique, abo, equipe, invite, compte, sep('💾 ' + tr('Sauvegardes'), 'ubSepSauv'), ...sauvegardes, sep('ℹ️ ' + tr('Autres')), legal, suppr];
    order.filter(Boolean).forEach(el => par.appendChild(el));
    ['parametres', 'donnees'].forEach(t => document.querySelectorAll(`nav.tabs button[data-tab="${t}"]`).forEach(b => b.classList.add('ub-tab-hide')));
  }
  function ubGoTab(tab, sel) {
    const b = document.querySelector(`nav.tabs button[data-tab="${tab}"]`);
    if (!b || b.style.display === 'none') return;
    b.click();
    if (tab === 'parametres' && document.body.dataset.ubProfil) { try { loadAuditLogs(); } catch (e) {} }
    setTimeout(() => { const el = sel && document.querySelector(sel); if (el) { const card = el.closest('.card') || el; card.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (sel === '#pm-pass1') try { el.focus({ preventScroll: true }); } catch (e) {} } }, 120);
  }
  function ubCloseMenu() { const m = document.getElementById('ubMenu'); if (m) m.remove(); document.removeEventListener('click', ubOutside, true); }
  function ubOutside(e) { const m = document.getElementById('ubMenu'), b = document.getElementById('userBadge'); if (m && !m.contains(e.target) && !b.contains(e.target)) ubCloseMenu(); }
  function ubOpenMenu() {
    if (document.getElementById('ubMenu')) { ubCloseMenu(); return; }
    const u = state.currentUser || {}, c = state.commerce || {};
    const tabOk = (t) => { const b = document.querySelector(`nav.tabs button[data-tab="${t}"]`); return b && b.style.display !== 'none'; };
    const lay = !!document.body.dataset.ubProfil;
    const items = [
      lay && tabOk('parametres') && ['profil', '👤', 'Mon profil', 'Boutique, équipe, compte, sauvegardes'],
      tabOk('donnees') && ['boutique', '🏪', 'Ma boutique', 'Nom, logo, adresse, téléphone'],
      tabOk('parametres') && document.getElementById('aboCard') && document.getElementById('aboCard').style.display !== 'none' && ['abo', '💳', 'Mon abonnement', ''],
      tabOk('parametres') && ['equipe', '👥', 'Mon équipe', ''],
      tabOk('parametres') && ['pass', '🔐', 'Changer mon mot de passe', ''],
      lay && tabOk('donnees') && ['sauv', '💾', 'Sauvegardes', 'Export, import, journal'],
    ].filter(Boolean);
    const m = document.createElement('div');
    m.id = 'ubMenu'; m.className = 'ub-menu'; m.setAttribute('role', 'menu');
    m.innerHTML = `<div class="ub-head">${ubAvatar()}<div><b>${escapeHtml(u.nom || '')}</b><span>${escapeHtml(tr(ROLE_LABEL[u.role] || ''))}${c.nom ? ' · ' + escapeHtml(c.nom) : ''}</span>${u.email ? `<span class="ub-mail">${escapeHtml(u.email)}</span>` : ''}</div></div>` +
      items.map(([k, ic, t, sub]) => `<button type="button" role="menuitem" data-ub="${k}"><span class="ub-ic">${ic}</span><span>${escapeHtml(tr(t))}${sub ? `<small>${escapeHtml(tr(sub))}</small>` : ''}</span></button>`).join('') +
      `<button type="button" role="menuitem" data-ub="logout" class="ub-out"><span class="ub-ic">🚪</span><span>${escapeHtml(tr('Se déconnecter'))}</span></button>`;
    document.getElementById('userBadge').insertAdjacentElement('afterend', m);
    m.addEventListener('click', (e) => {
      const k = e.target.closest('[data-ub]') && e.target.closest('[data-ub]').dataset.ub; if (!k) return;
      ubCloseMenu();
      const L = !!document.body.dataset.ubProfil;
      if (k === 'profil') ubGoTab('parametres', '#panel-parametres .ub-sep');
      else if (k === 'sauv') ubGoTab('parametres', '#ubSepSauv');
      else if (k === 'boutique') L ? ubGoTab('parametres', '#cm-nom') : ubGoTab('donnees', '#panel-donnees .card');
      else if (k === 'abo') ubGoTab('parametres', '#aboCard');
      else if (k === 'equipe') ubGoTab('parametres', '#pmTeamBody');
      else if (k === 'pass') ubGoTab('parametres', '#pm-pass1');
      else if (k === 'logout') ubLogout();
    });
    setTimeout(() => document.addEventListener('click', ubOutside, true), 0);
  }
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ubCloseMenu(); });

  document.getElementById('userBadge').addEventListener('click', () => { if (ubPro()) ubOpenMenu(); else ubLogout(); });
  async function ubLogout() {
    if (!confirm('Se déconnecter ?')) return;
    // Téléphone partagé, prêté ou vendu : on peut aussi effacer la copie des données gardée sur l'appareil
    const effacer = confirm('Effacer aussi les données de la boutique gardées sur ce téléphone ?\n\nOK = effacer (conseillé si le téléphone est partagé)\nAnnuler = les garder (ouverture plus rapide la prochaine fois)');
    if (effacer) {
      try {
        const uid = CURRENT_USER_ID, cid = CURRENT_COMMERCE_ID;
        if (state.db && state.db.wipe && uid) await state.db.wipe(uid, cid);
        const suffix = ':' + (cid || '');
        Object.keys(localStorage).filter(k => k.startsWith('sf_') && k.endsWith(suffix)).forEach(k => localStorage.removeItem(k));
      } catch (e) { console.error(e); }
    }
    // Déconnexion voulue : l'appli ne doit plus se rouvrir toute seule avec la copie gardée sur l'appareil
    // (ouverture « sans internet »). Les ventes pas encore envoyées restent gardées et partiront à la prochaine connexion.
    state.loggingOut = true;
    try { localStorage.removeItem('sf_last_user'); } catch (e) {}
    clearAuthSecrets();
    try { await supabaseClient.auth.signOut(); } catch (e) { console.error(e); }
    clearAuthSecrets();
    handleSignedOut();
  }

  // Fin d'inscription : le profil existe maintenant, on peut le charger (l'écouteur d'auth l'ignorait pendant l'inscription)
  // Confirmation de l'e-mail : message clair après l'inscription
  function showConfirmEmailInfo(email) {
    showAuthTab('login');
    const le = document.getElementById('login-email'); if (le) le.value = email;
    showAuthError('📧 Compte créé ! Ouvre l\'e-mail envoyé à ' + email + ' et clique sur le lien de confirmation (regarde aussi dans les spams). Ensuite, reviens ici et connecte-toi.');
    const el = document.getElementById('loginError'); if (el) el.style.color = '#15803d';
  }
  // Première connexion après confirmation de l'e-mail : on termine la création du commerce (ou l'arrivée dans l'équipe)
  async function completePendingSignup(user) {
    const m = (user && user.user_metadata) || {};
    if (m.sf_action === 'create' && m.sf_commerce && m.sf_nom) {
      const { error } = await supabaseClient.rpc('create_commerce_and_owner', { p_commerce_nom: m.sf_commerce, p_user_nom: m.sf_nom });
      if (!error && m.sf_tel) await saveSignupTel(user, m.sf_tel);
      return error ? error.message : true;
    }
    if (m.sf_action === 'join' && m.sf_code && m.sf_nom) {
      const { error } = await supabaseClient.rpc('join_commerce', { p_invite_code: m.sf_code, p_user_nom: m.sf_nom, p_role: 'caissier' });
      return error ? (/invalide/i.test(error.message) ? 'Code invitation invalide : demande un nouveau code à ton propriétaire.' : error.message) : true;
    }
    return false;
  }
  // Téléphone demandé à l'inscription : 8 à 15 chiffres, « + », espaces, points et tirets acceptés
  function signupTelOk(tel) {
    if (!/^[+0-9 .()\-]+$/.test(tel)) return false;
    const n = tel.replace(/\D/g, '').length;
    return n >= 8 && n <= 15;
  }
  // Enregistre le numéro comme téléphone du commerce (Paramètres, factures, page Admin).
  // Sans gravité si ça échoue : le patron peut le remplir plus tard dans Paramètres.
  async function saveSignupTel(user, tel) {
    try {
      const { data: prof } = await supabaseClient.from('profiles').select('commerce_id').eq('id', user.id).maybeSingle();
      if (!prof || !prof.commerce_id) return;
      const { error } = await supabaseClient.from('commerces').update({ telephone: tel }).eq('id', prof.commerce_id);
      if (error) console.error(error);
    } catch (e) { console.error(e); }
  }
  async function finishSignup(user) {
    state.signupInProgress = false;
    await loadProfileAndCommerce(user);
  }
  async function abortSignup(message) {
    state.signupInProgress = false;
    await supabaseClient.auth.signOut();
    showAuthError(message);
  }

  // ---------- Identité gardée sur l'appareil : permet d'ouvrir l'app sans internet ----------
  function applyIdentity(user, profile, commerce) {
    const changed = (CURRENT_USER_ID && CURRENT_USER_ID !== user.id) || (CURRENT_COMMERCE_ID && CURRENT_COMMERCE_ID !== profile.commerce_id);
    if (changed) { stopAllPolling(); if (state.db && state.db.reset) state.db.reset(); state.syncStarted = false; }
    CURRENT_USER_ID = user.id;
    CURRENT_COMMERCE_ID = profile.commerce_id;
    state.currentUser = { id: user.id, email: user.email, nom: profile.nom, role: profile.role, commerceId: profile.commerce_id };
    state.commerce = fromDbRow('commerces', commerce);
    document.getElementById('loginOverlay').style.display = 'none';
    const badge = document.getElementById('userBadge');
    badge.style.display = 'inline-block';
    badge.textContent = `👤 ${state.currentUser.nom} · ${ROLE_LABEL[state.currentUser.role]}`;
    try { ubRender(); } catch (e) { console.error(e); }
    updateCommerceForm();
    applyRoleVisibility();
    try { localStorage.setItem('sf_last_user', user.id); } catch (e) {}
    if (state.db && !state.syncStarted) { state.syncStarted = true; startDataSync(state.db); }
    aiAskInit();
    aboLoad();
  }

