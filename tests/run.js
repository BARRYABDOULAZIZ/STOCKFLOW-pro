#!/usr/bin/env node
/*
  BoromBoutik — tests automatiques.

  Ouvre l'appli dans un vrai navigateur (Chromium, sans écran), SANS internet : toutes les requêtes réseau
  sont bloquées, donc aucun test ne touche à la vraie base de données ni à un vrai compte.
  Les données utilisées sont inventées pour le test.

  Lancer :   node build.js && node tests/run.js
  Il faut Node.js et Playwright (npm i -g playwright  puis  npx playwright install chromium).
  Un autre Chromium peut être indiqué avec la variable CHROMIUM_PATH.
*/
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const ANCHOR = '  (async () => {\n    await boot();';
const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
if (!src.includes(ANCHOR)) { console.error('✗ Point d\'accroche des tests introuvable (fin de src/js/37-demarrage.js)'); process.exit(1); }
// Petite porte d'entrée réservée aux tests : permet d'appeler les fonctions internes de l'appli
const page = src.replace(ANCHOR, '  window.__app = (code) => eval(code);\n' + ANCHOR);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'borom-test-'));
const file = path.join(tmp, 'index.html');
fs.writeFileSync(file, page);

const results = [];
const NET = /fetch|network|supabase|Failed to load|ERR_|ZXing|XLSX|is not defined: supabase/i;

function day(k) { const x = new Date(Date.now() - k * 864e5); return new Date(x.getTime() - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }

async function open(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 420, height: 900 }, locale: opts.locale || 'fr-FR' });
  await ctx.route(/^https?:/, (r) => r.abort());
  const p = await ctx.newPage();
  p.errors = [];
  p.on('pageerror', (e) => { if (!NET.test(e.message)) p.errors.push(e.message); });
  if (opts.lang) await ctx.addInitScript((l) => { try { localStorage.setItem('sf_ui_lang', l); } catch (e) {} }, opts.lang);
  await p.goto('file://' + file + (opts.query || ''), { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  p.app = (code) => p.evaluate((c) => window.__app(c), code);
  p.close2 = () => ctx.close();
  return p;
}

async function test(name, fn) {
  try { await fn(); results.push([true, name]); console.log('  ✓ ' + name); }
  catch (e) { results.push([false, name, e.message]); console.log('  ✗ ' + name + '\n      ' + e.message); }
}
function expect(cond, msg) { if (!cond) throw new Error(msg); }
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(msg + ' — attendu ' + JSON.stringify(b) + ', obtenu ' + JSON.stringify(a)); }

(async () => {
  const browser = await chromium.launch({ args: ['--disable-background-networking', '--disable-component-update', '--no-first-run'], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  console.log('BoromBoutik — tests (hors ligne, données inventées)\n');

  await test('L\'appli démarre sans erreur et montre la connexion', async () => {
    const p = await open(browser);
    const r = await p.evaluate(() => ({ login: !!document.getElementById('loginOverlay'), panels: document.querySelectorAll('section.panel').length, title: document.title }));
    eq(r, { login: true, panels: 15, title: 'BoromBoutik' }, 'page de départ');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Accueil : un nouveau venu tombe sur « Créer mon commerce », un ancien sur « Se connecter »', async () => {
    const lire = (p) => p.evaluate(() => ({ titre: document.getElementById('authTitle').textContent, onglet: (document.querySelector('#authTabsRow .active') || {}).id, sous: document.getElementById('authSub').style.display !== 'none' }));
    const p1 = await open(browser); await p1.waitForTimeout(800);
    eq(await lire(p1), { titre: '🏪 Crée ta boutique gratuitement', onglet: 'authTabSignup', sous: true }, 'nouveau venu');
    await p1.app("showAuthTab('login')"); eq(await lire(p1), { titre: 'Connexion', onglet: 'authTabLogin', sous: false }, 'clic sur Se connecter');
    await p1.app("localStorage.setItem('sf_last_user', 'u1'); handleSignedOut()"); eq((await lire(p1)).onglet, 'authTabLogin', 'déjà connecté sur ce téléphone');
    eq(p1.errors, [], 'erreurs'); await p1.close2();
    const p2 = await open(browser, { query: '?inscription' }); await p2.waitForTimeout(800);
    await p2.app("localStorage.setItem('sf_last_user', 'u1'); handleSignedOut()");
    eq((await lire(p2)).onglet, 'authTabSignup', 'lien ?inscription'); await p2.close2();
  });

  await test('Langue de l\'écran : français, anglais, arabe (de droite à gauche)', async () => {
    for (const [lang, word, dir] of [['fr', 'Se connecter', 'ltr'], ['en', 'Sign in', 'ltr'], ['ar', '', 'rtl']]) {
      const p = await open(browser, { lang });
      const r = await p.evaluate(() => ({ t: document.getElementById('authTabLogin').textContent.trim(), dir: document.documentElement.dir || 'ltr', lang: document.documentElement.lang }));
      eq(r.dir, dir, 'sens d\'écriture ' + lang);
      eq(r.lang, lang, 'langue de la page');
      if (word) expect(r.t.includes(word), 'bouton connexion en ' + lang + ' : « ' + r.t + ' »');
      else expect(/[؀-ۿ]/.test(r.t), 'bouton connexion en arabe : « ' + r.t + ' »');
      eq(p.errors, [], 'erreurs ' + lang);
      await p.close2();
    }
  });

  await test('Pulaar : proposé à tous les commerçants et traduit', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => {
      const has = () => !!document.querySelector('#loginLangRow [data-uilang="ff"]');
      aiAskOk = false; renderLangPickers();
      const normal = has();
      setUiLang('ff', false);
      const menu = document.querySelector('nav.tabs button[data-tab="ventes"]').textContent.trim();
      setUiLang('fr', false); renderLangPickers();
      return { normal, menu };
    })()`);
    eq(r.normal, true, 'pulaar proposé à un compte normal');
    expect(r.menu.includes('Njeeygu'), 'onglet Ventes en pulaar : « ' + r.menu + ' »');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Clôtures de caisse : chaque commerce garde les siennes sur un même téléphone', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => {
      document.getElementById('loginOverlay').style.display = 'none';
      state.commerce = { id: 'A' }; state.currentUser = { nom: 'Moukhtar' };
      localStorage.setItem('sf_clotures:A', JSON.stringify([{ date: '2026-10-18', attendu: 307532, compte: 307500, ecart: -32, by: 'Moukhtar' }]));
      const shown = () => { renderClHistory(); return document.getElementById('clHistory').textContent; };
      const a = shown();
      state.commerce = { id: 'B' };
      const b = shown();
      return { a: a.includes('Moukhtar'), b: b.includes('Moukhtar'), keyB: clKey().endsWith(':B') };
    })()`);
    eq(r, { a: true, b: false, keyB: true }, 'clôtures séparées par commerce');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Déconnexion : les mots de passe tapés sont effacés tout de suite', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => {
      ['login-password', 'signup-password', 'join-password'].forEach(id => { document.getElementById(id).value = 'secret123'; });
      handleSignedOut();
      return ['login-password', 'signup-password', 'join-password'].map(id => document.getElementById(id).value);
    })()`);
    eq(r, ['', '', ''], 'champs mot de passe vides après déconnexion');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  for (const [nom, vp] of [['mobile', { width: 390, height: 844 }], ['ordinateur', { width: 1366, height: 900 }]]) {
    await test('Icône de scan dans le champ de saisie (' + nom + ')', async () => {
      const p = await open(browser, { viewport: vp });
      const r = await p.app(`(async () => {
        document.getElementById('loginOverlay').style.display = 'none';
        const inside = (inpSel, btnSel) => {
          const i = document.querySelector(inpSel), b = document.querySelector(btnSel);
          const a = i.getBoundingClientRect(), c = b.getBoundingClientRect();
          return a.width > 0 && c.width > 0 && c.left >= a.left - 1 && c.right <= a.right + 1 && c.top >= a.top - 1 && c.bottom <= a.bottom + 1;
        };
        const go = async (t) => { document.querySelector('nav.tabs button[data-tab="' + t + '"]').click(); await new Promise(r => setTimeout(r, 60)); };
        await go('produits');
        const catalogue = inside('#stockSearch', '#btnScanCatalog');
        const fiche = inside('#p-barcode', '#btnScanBarcodeField');
        await go('ventes');
        const vente = inside('.line-nom[data-idx="0"]', '[data-scanline="0"]');
        let opened = false; const old = openGlobalScanner; openGlobalScanner = () => { opened = true; };
        document.querySelector('[data-scanline="0"]').click(); openGlobalScanner = old;
        return { catalogue, fiche, vente, opened };
      })()`);
      eq(r, { catalogue: true, fiche: true, vente: true, opened: true }, 'icône dans le champ et scanner ouvert');
      eq(p.errors, [], 'erreurs');
      await p.close2();
    });
  }

  await test('Déconnexion : l\'appli ne se rouvre pas toute seule avec la copie de l\'appareil', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => {
      await sfStore.set('identity:u1', { email: 'a@b.c', profile: { id: 'u1', nom: 'Patron', role: 'proprietaire', commerce_id: 'c1' }, commerce: { id: 'c1', nom: 'Boutique' } });
      localStorage.setItem('sf_last_user', 'u1');
      window.confirm = () => true; supabaseClient = { auth: { signOut: async () => {} } };
      document.getElementById('userBadge').click(); await new Promise(r => setTimeout(r, 50));
      const rouvert = await tryOfflineBoot();
      return { rouvert, user: state.currentUser ? state.currentUser.nom : null, overlay: document.getElementById('loginOverlay').style.display };
    })()`);
    eq(r, { rouvert: false, user: null, overlay: 'flex' }, 'après déconnexion');
    await p.close2();
  });

  await test('Export CSV : pas de formule Excel dans les textes', async () => {
    const p = await open(browser);
    const r = await p.app(`[csvEscape('=HYPERLINK(1)'), csvEscape('+221 77'), csvEscape('-5'), csvEscape('Riz'), csvEscape('@a')]`);
    eq(r, ["'=HYPERLINK(1)", "'+221 77", '-5', 'Riz', "'@a"], 'formules neutralisées');
    await p.close2();
  });

  await test('Déconnexion avec effacement : la copie de l\'appareil est supprimée', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => {
      await sfStore.set('identity:u1', { email: 'a@b.c', profile: { id: 'u1', nom: 'Patron', role: 'proprietaire', commerce_id: 'c1' }, commerce: { id: 'c1', nom: 'B' } });
      await sfStore.set('cache:u1:c1:factures', [{ id: 'f1' }]);
      localStorage.setItem('sf_clotures:c1', '[1]'); localStorage.setItem('sf_ui_lang', 'fr');
      CURRENT_USER_ID = 'u1'; CURRENT_COMMERCE_ID = 'c1';
      window.confirm = () => true; supabaseClient = { auth: { signOut: async () => {} } };
      document.getElementById('userBadge').click(); await new Promise(r => setTimeout(r, 150));
      return { id: !!(await sfStore.get('identity:u1')), cache: !!(await sfStore.get('cache:u1:c1:factures')), cl: localStorage.getItem('sf_clotures:c1'), lang: localStorage.getItem('sf_ui_lang') };
    })()`);
    eq(r, { id: false, cache: false, cl: null, lang: 'fr' }, 'données effacées, réglage langue gardé');
    await p.close2();
  });

  await test('Chaque onglet du menu s\'ouvre', async () => {
    const p = await open(browser, { viewport: { width: 1280, height: 900 } });
    const r = await p.evaluate(async () => {
      document.getElementById('loginOverlay').style.display = 'none';
      const bad = [];
      for (const b of document.querySelectorAll('nav.tabs button[data-tab]')) {
        b.click(); await new Promise((r) => setTimeout(r, 30));
        const panel = document.getElementById('panel-' + b.dataset.tab);
        if (!panel || !panel.classList.contains('active')) bad.push(b.dataset.tab);
      }
      return { n: document.querySelectorAll('nav.tabs button[data-tab]').length, bad };
    });
    expect(r.n >= 10, 'trop peu d\'onglets : ' + r.n);
    eq(r.bad, [], 'onglets qui ne s\'ouvrent pas');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Montant en lettres (français, anglais, arabe)', async () => {
    const p = await open(browser);
    const r = await p.app(`[montantEnLettres(51600, 'fr'), montantEnLettres(1250, 'en'), montantEnLettres(300, 'ar')]`);
    expect(/cinquante et un mille six cents/i.test(r[0]), 'français : ' + r[0]);
    expect(/one thousand two hundred (and )?fifty/i.test(r[1]), 'anglais : ' + r[1]);
    expect(/ثلاثمائة/.test(r[2]), 'arabe : ' + r[2]);
    await p.close2();
  });

  await test('Facture et ticket dans 3 langues et 3 monnaies', async () => {
    const p = await open(browser, { viewport: { width: 820, height: 1100 } });
    const inv = { num: 12, date: '2026-10-16', client: 'Client Test', lignes: [{ ref: 'R1', nom: 'Riz 25 kg', qte: 2, unite: 'sac', prix: 16500 }, { ref: 'H2', nom: 'Huile 5 L', qte: 3, unite: 'bidon', prix: 6200 }], total: 51600, montantPaye: 20000, echeance: '2026-10-30', remise: 0 };
    for (const [lg, dv, cur] of [['fr', 'GNF', 'GNF'], ['en', 'GMD', 'D'], ['ar', 'MRU', 'MRU']]) {
      const r = await p.app(`(() => { window.print = () => {}; state.commerce = { id: 'x', nom: 'Boutique Test', adresse: 'Rue 1', telephone: '00 00 00', devise: '${dv}', langueFacture: '${lg}' };
        const inv = ${JSON.stringify(inv)}; printInvoice(inv, 'facture');
        return { total: document.getElementById('pi-total').textContent, lettres: document.getElementById('pi-lettres').textContent, client: document.getElementById('pi-client').textContent, ticket: ticketText(inv) }; })()`);
      expect(r.client.includes('Client Test'), lg + ' : client absent');
      expect(r.total.replace(/\D/g, '').includes('51600'), lg + ' : total « ' + r.total + ' »');
      expect(r.total.includes(cur) || r.ticket.includes(cur), lg + ' : monnaie ' + cur + ' absente (« ' + r.total + ' »)');
      expect(r.lettres.trim().length > 10, lg + ' : montant en lettres vide');
      expect(r.ticket.includes('Riz 25 kg'), lg + ' : ticket incomplet');
    }
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Modèles de facture : Classique par défaut, Moderne avec couleur, RCCM et Wave', async () => {
    const p = await open(browser, { viewport: { width: 820, height: 1100 } });
    const inv = { num: 3, date: '2026-10-24', client: 'Client Test', lignes: [{ ref: 'R1', nom: 'Riz 25 kg', qte: 1, unite: 'sac', prix: 16500 }], total: 16500, montantPaye: 16500, remise: 0 };
    const r = await p.app(`(() => { window.print = () => {}; const pa = document.getElementById('printArea'), pay = document.getElementById('pi-pay');
      state.commerce = { id: 'x1', nom: 'Boutique Test', adresse: 'Rue 1', devise: 'XOF', langueFacture: 'fr' };
      printInvoice(${JSON.stringify(inv)}, 'facture');
      const a = { classes: pa.className, payShown: pay.style.display !== 'none', adresse: document.getElementById('pi-commerce-adresse').textContent };
      state.commerce = { id: 'x2', nom: 'Boutique Test', adresse: 'Rue 1', devise: 'XOF', langueFacture: 'fr', factureStyle: { modele: 'moderne', couleur: '#C2410C', wave: '77 111 22 33', om: '', rccm: 'SN-DKR-2026-A-1' } };
      printInvoice(${JSON.stringify(inv)}, 'facture');
      const b = { classes: pa.className, accent: pa.style.getPropertyValue('--pi-accent'), pay: pay.textContent, payShown: pay.style.display !== 'none', adresse: document.getElementById('pi-commerce-adresse').textContent };
      state.commerce.factureStyle = { modele: 'inconnu', couleur: 'rouge' };
      printInvoice(${JSON.stringify(inv)}, 'facture');
      const c = { classes: pa.className, accent: pa.style.getPropertyValue('--pi-accent') };
      return { a, b, c }; })()`);
    expect(/pi-tpl-classique/.test(r.a.classes) && !r.a.payShown && !/RCCM/.test(r.a.adresse), 'sans réglage : Classique sans ligne de paiement (' + JSON.stringify(r.a) + ')');
    expect(/pi-tpl-moderne/.test(r.b.classes) && !/pi-tpl-classique/.test(r.b.classes), 'modèle Moderne non appliqué : ' + r.b.classes);
    eq(r.b.accent, '#c2410c', 'couleur');
    expect(r.b.payShown && /Wave : 77 111 22 33/.test(r.b.pay) && !/Orange/.test(r.b.pay), 'ligne de paiement : ' + r.b.pay);
    expect(/RCCM : SN-DKR-2026-A-1/.test(r.b.adresse), 'RCCM absent : ' + r.b.adresse);
    expect(/pi-tpl-classique/.test(r.c.classes) && r.c.accent === '#1d4ed8', 'réglage invalide : retour au Classique (' + JSON.stringify(r.c) + ')');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Vente : un même article choisi deux fois reste sur une seule ligne', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => {
      state.products = [{ id: 'p1', ref: 'RIZ25', nom: 'Riz 25 kg', prixVente: 16500, stock: 5, unite: 'sac' }, { id: 'p2', ref: 'HUI5', nom: 'Huile 5 L', prixVente: 6200, stock: 9, unite: 'bidon' }];
      invoiceLines = [freshLine(), freshLine(), freshLine()];
      invoiceLines[0].qte = 3; pickProduct(0, state.products[0]);
      pickProduct(1, state.products[1]);
      invoiceLines[2].qte = 3; const at = pickProduct(2, state.products[0]);
      return { at, lignes: invoiceLines.filter(l => l.matched).map(l => [l.ref, Number(l.qte)]), vide: !invoiceLines[2].nom };
    })()`);
    eq(r.lignes, [['RIZ25', 6], ['HUI5', 1]], 'lignes');
    eq(r.at, 0, 'ligne utilisée');
    expect(r.vide, 'la ligne en double doit être vidée');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Produits : une référence existante remplit le formulaire, une nouvelle le vide', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => {
      state.products = [{ id: 'p1', ref: 'RIZ25', nom: 'Riz 25 kg', codeBarre: '123', fournisseur: 'Grossiste A', categorie: 'Céréales', emplacement: 'Rayon 1', unite: 'sac', prixAchat: 15000, prixVente: 16500, seuil: 3, stock: 10 }];
      const v = (id) => document.getElementById(id).value, ref = document.getElementById('p-ref');
      const type = (t) => { ref.value = t; ref.dispatchEvent(new Event('input')); };
      type('RIZ25');
      const a = { nom: v('p-nom'), unite: v('p-unite'), achat: v('p-prixachat'), vente: v('p-prixvente'), seuil: v('p-seuil'), stock: v('p-stock'), bouton: document.getElementById('btnAddProduct').textContent };
      type('NOUVEAU1');
      const b = { nom: v('p-nom'), vente: v('p-prixvente'), stock: v('p-stock'), bouton: document.getElementById('btnAddProduct').textContent };
      return { a, b };
    })()`);
    eq([r.a.nom, r.a.unite, r.a.achat, r.a.vente, r.a.seuil, r.a.stock], ['Riz 25 kg', 'sac', '15000', '16500', '3', ''], 'remplissage');
    expect(/Réapprovisionner/.test(r.a.bouton), 'bouton réappro : ' + r.a.bouton);
    eq([r.b.nom, r.b.vente, r.b.stock], ['', '0', '0'], 'vidage');
    expect(/Ajouter/.test(r.b.bouton), 'bouton ajout : ' + r.b.bouton);
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Vente : les lignes et le total se calculent', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => { document.getElementById('loginOverlay').style.display = 'none';
      document.querySelector('[data-tab="ventes"]').click();
      state.products = [{ ref: 'R1', nom: 'Riz 25 kg', prixVente: 17500, stock: 9, unite: 'sac' }];
      invoiceLines = [{ ref: 'R1', nom: 'Riz 25 kg', qte: 2, prix: 17500, unite: 'sac', matched: true }, { ref: '', nom: 'Bonbons', qte: 3, prix: 50, unite: '', matched: false }];
      renderInvoiceLines(); updateGrandTotal();
      return document.getElementById('invGrandTotal').textContent; })()`);
    eq(r.replace(/\D/g, ''), '35150', 'total de la vente');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Nom du produit : suggestions dès les premières lettres (pour tous)', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none'; document.querySelector('[data-tab="produits"]').click();
      state.products = [{ id: 'p1', ref: 'RIZ25', nom: 'Riz parfumé 25 kg', categorie: 'Céréales', unite: 'sac', prixAchat: 15000, prixVente: 17500, stock: 9, seuil: 3 }];
      resetProductForm();
      const inp = document.getElementById('p-nom');
      const tape = (v) => { inp.focus(); inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); return [...document.querySelectorAll('#suggNom .sugg-it .sugg-n')].map(e => e.textContent); };
      const box = () => { const b = document.getElementById('suggNom'); return !!b && b.style.display !== 'none'; };
      const res = {};
      aiAskOk = false; state.currentUser = { nom: 'C', role: 'caissier', commerceId: 'c' }; res.pourTous = tape('hu').length > 0 && box();
      aiAskOk = true;
      res.hu = tape('hu'); res.initiales = tape('hd'); res.lp = tape('lp'); res.mot = tape('poudre'); res.accent = tape('cafe');
      res.riz = tape('riz');
      // choisir un produit du catalogue
      tape('huile dinor 5');
      const el = [...document.querySelectorAll('#suggNom .sugg-it')].find(e => /5 L/.test(e.textContent));
      el.click();
      res.cat = [inp.value, document.getElementById('p-categorie').value, document.getElementById('p-unite').value, document.getElementById('p-ref').value, box()];
      // choisir un produit déjà en stock
      resetProductForm(); tape('riz');
      document.querySelector('#suggNom .sugg-it').click();
      res.stock = [document.getElementById('p-ref').value, inp.value, document.getElementById('p-prixvente').value];
      // erreur : on choisit Huile Dinor 5 L, puis on se corrige avec Sucre → la référence, la catégorie et l'unité suivent
      resetProductForm(); tape('huile dinor 5'); [...document.querySelectorAll('#suggNom .sugg-it')].find(e => /5 L/.test(e.textContent)).click();
      tape('sucre en poudre 1'); document.querySelector('#suggNom .sugg-it').click();
      res.corrige = [inp.value, document.getElementById('p-ref').value, document.getElementById('p-categorie').value, document.getElementById('p-unite').value];
      // catégorie changée à la main : gardée ; nom effacé : la référence automatique part
      document.getElementById('p-categorie').value = 'Ma catégorie'; tape('');
      res.efface = [document.getElementById('p-ref').value, document.getElementById('p-categorie').value, document.getElementById('p-unite').value];
      // erreur sur un produit du stock : on retape un autre nom → on sort du réapprovisionnement
      resetProductForm(); tape('riz'); document.querySelector('#suggNom .sugg-it').click(); tape('Riz de luxe');
      res.sortie = [document.getElementById('p-ref').value, inp.value, document.getElementById('btnAddProduct').textContent];
      resetProductForm(); return res; })()`);
    eq(r.pourTous, true, 'ouvert à tous, même un caissier sans accès à l\'IA');
    expect(r.hu.length >= 3 && r.hu.every(n => /hu/i.test(n)), 'hu → huiles : ' + r.hu);
    expect(r.initiales.some(n => /^Huile Dinor/.test(n)), 'initiales hd → Huile Dinor : ' + r.initiales);
    expect(r.lp.some(n => /^Lait en poudre/.test(n)), 'initiales lp → Lait en poudre : ' + r.lp);
    expect(r.mot.some(n => /Lait en poudre/.test(n)), 'un mot du milieu : ' + r.mot);
    expect(r.accent.some(n => /Café Touba/.test(n)), 'sans accent : ' + r.accent);
    eq(r.riz[0], 'Riz parfumé 25 kg', 'le produit du stock passe en premier');
    eq(r.riz.filter(n => n === 'Riz parfumé 25 kg').length, 1, 'pas de doublon stock / catalogue');
    eq(r.cat, ['Huile Dinor 5 L', 'Huiles', 'bidon', 'HD5', false], 'catalogue : nom, catégorie, unité, référence');
    eq(r.stock, ['RIZ25', 'Riz parfumé 25 kg', '17500'], 'produit du stock : fiche remplie (réappro)');
    eq(r.corrige, ['Sucre en poudre 1 kg', 'SP1', 'Épicerie', 'paquet'], 'après une erreur, le bon choix remplace tout');
    eq(r.efface, ['', 'Ma catégorie', ''], 'nom effacé : on retire seulement ce qui avait été rempli tout seul');
    eq(r.sortie, ['', 'Riz de luxe', 'Ajouter au catalogue'], 'autre nom après un produit du stock : plus de réappro');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Petite fête 🎉 : après une vraie vente seulement, puis elle disparaît toute seule', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none'; document.querySelector('[data-tab="ventes"]').click();
      state.db = { logAudit: () => {}, queueStock: async () => 0, refresh: () => {}, collection: (c) => ({ doc: (id) => ({ set: async (v) => { if (c === 'factures') state.invoices.push({ id, ...v }); } }) }), doc: () => ({ set: async () => {}, update: async () => {} }) };
      adjustStock = async () => 0;
      state.currentUser = { nom: 'Test', role: 'proprietaire', commerceId: 'c-test' };
      state.clients = []; state.invoices = []; state.paiements = [];
      state.products = [{ id: 'p-riz', ref: 'R1', nom: 'Riz 25 kg', prixVente: 17500, prixAchat: 15000, stock: 9, unite: 'sac' }];
      applyDocMode();
      const vente = async () => { invoiceLines = [{ ref: 'R1', nom: 'Riz 25 kg', qte: 2, prix: 17500, unite: 'sac', matched: true }]; renderInvoiceLines(); await finalizeInvoice(); };
      const res = {};
      aiAskOk = false; state.currentUser.role = 'caissier'; await vente(); res.pourTous = !!document.getElementById('feteVente');
      document.getElementById('feteVente') && document.getElementById('feteVente').remove();
      invoiceLines = [freshLine()]; renderInvoiceLines(); await finalizeInvoice(); res.venteVide = !!document.getElementById('feteVente');
      await vente();
      const f = document.getElementById('feteVente');
      res.montree = !!f; res.texte = f ? f.querySelector('b').textContent : ''; res.confettis = f ? f.querySelectorAll('i').length : 0;
      res.clics = f ? getComputedStyle(f).pointerEvents : ''; res.ventes = state.invoices.length;
      await vente(); res.uneSeule = document.querySelectorAll('.fete').length;
      await new Promise((ok) => setTimeout(ok, 1600)); res.partie = !document.getElementById('feteVente');
      return res; })()`);
    eq(r.pourTous, true, 'fête pour tous, même un caissier sans accès à l\'IA');
    eq(r.venteVide, false, 'pas de fête si la vente est refusée');
    eq(r.montree, true, 'fête affichée après la vente');
    expect(r.texte.replace(/\D/g, '') === '35000', 'montant de la vente affiché : ' + r.texte);
    expect(r.confettis >= 8 && r.confettis <= 18, 'nombre de confettis raisonnable : ' + r.confettis);
    eq(r.clics, 'none', 'la fête ne bloque pas les touches');
    eq(r.ventes, 2, 'les ventes sont bien enregistrées (avec ou sans fête)');
    eq(r.uneSeule, 1, 'une seule fête à la fois');
    eq(r.partie, true, 'la fête est retirée de la page');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Saisie par photo : facture fournisseur → stock (IA simulée)', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => {
      document.getElementById('loginOverlay').style.display = 'none';
      document.querySelector('[data-tab="produits"]').click();
      document.getElementById('photoFillCard').style.display = '';
      const writes = [];
      const deltas = [];
      state.db = { doc: (path) => ({ set: async (v) => writes.push(['set', path, v]), update: async (v) => writes.push(['update', path, v]) }), queueStock: async (id, d) => { deltas.push([id, d]); const pr = state.products.find(x => x.id === id); return (Number(pr && pr.stock) || 0) + d; } };
      window.__deltas = deltas;
      state.products = [{ id: 'p-riz', ref: 'RIZ25', nom: 'Riz parfumé sac 25 kg', stock: 4, unite: 'sac', prixVente: 17500, prixAchat: 16000 }];
      window.logAction = () => {};
      supabaseClient = { functions: { invoke: async () => ({ data: { resultat: { fournisseur: 'Grossiste', total: 101000, lignes: [
        { nom: 'Riz parfumé sac 25 kg', quantite: 5, unite: 'sac', prix_achat: 16200, total: 81000 },
        { nom: 'Huile Dinor 1 L', quantite: 10, unite: 'bidon', prix_achat: 2000, total: 20000 }] } }, error: null }) } };
      const blob = await (await fetch('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')).blob();
      pfMode = 'facture'; await pfAnalyse([new File([blob], 'f.png', { type: 'image/png' })]);
      const rows = pfRows.map(r => [r.nom, r.quantite, r.matchId || null]);
      document.getElementById('pfSave').click();
      await new Promise(r => setTimeout(r, 300));
      const prods = writes.filter(w => w[1].startsWith('produits'));
      // Anti-doublon : les mouvements enregistrés portent l'empreinte ; on rescanne la même facture
      state.movements = writes.filter(w => w[1].startsWith('mouvements')).map(w => w[2]);
      const notesOk = state.movements.length > 0 && state.movements.every(m => /\[m[0-9a-z]+\]/.test(m.note || ''));
      const avant = deltas.length; let question = '';
      window.confirm = (m) => { question = m; return false; };
      await pfAnalyse([new File([blob], 'f.png', { type: 'image/png' })]);
      document.getElementById('pfSave').click();
      await new Promise(r => setTimeout(r, 300));
      const refuse = deltas.length === avant;
      return { rows, rizDelta: deltas.filter(d => d[0] === 'p-riz'), nNew: prods.filter(w => w[0] === 'set').length, notesOk, question: /DÉJÀ enregistrée/.test(question), refuse,
        etagere: !!document.querySelector('[data-pf="etagere"]') };
    })()`);
    eq(r.rows, [['Riz parfumé sac 25 kg', 5, 'p-riz'], ['Huile Dinor 1 L', 10, null]], 'lignes lues');
    eq(r.rizDelta, [['p-riz', 5]], 'stock du riz : +5 ajouté de façon atomique (4 + 5 = 9)');
    expect(r.nNew >= 1, 'le nouveau produit (huile) n\'a pas été créé');
    eq(r.notesOk, true, 'chaque mouvement porte l\'empreinte de la facture');
    eq([r.question, r.refuse], [true, true], 'même facture rescannée : alerte doublon, et rien n\'est ajouté si on refuse');
    eq(r.etagere, false, 'le mode étagère est retiré');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Photo de facture en yuan (test) : taux + frais → prix d\'achat en F CFA', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => {
      document.getElementById('loginOverlay').style.display = 'none';
      document.querySelector('[data-tab="produits"]').click();
      document.getElementById('photoFillCard').style.display = '';
      window.BB_TEST = true; try { localStorage.removeItem('bb_pf_taux_CNY'); localStorage.removeItem('bb_pf_frais'); } catch (e) {}
      const writes = [], sent = [];
      state.db = { doc: (path) => ({ set: async (v) => writes.push(['set', path, v]), update: async (v) => writes.push(['update', path, v]) }), queueStock: async (id, d) => (Number((state.products.find(x => x.id === id) || {}).stock) || 0) + d };
      state.products = [{ id: 'p-sac', ref: 'SAC', nom: 'Sac à main cuir', stock: 2, unite: 'pièce', prixVente: 15000, prixAchat: 9000 }];
      window.logAction = () => {};
      supabaseClient = { functions: { invoke: async (fn, o) => { sent.push(o.body); return { data: { resultat: { fournisseur: 'Yiwu Trading', devise_facture: 'RMB', total: 1200, lignes: [
        { nom: 'Sac à main cuir', quantite: 10, unite: 'pièce', prix_achat: 100, total: 1000 },
        { nom: 'Montre homme x20', quantite: 1, unite: 'carton', prix_achat: 200, total: 200 }] } }, error: null }; } } };
      const blob = await (await fetch('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')).blob();
      pfMode = 'facture'; await pfAnalyse([new File([blob], 'f.png', { type: 'image/png' })]);
      const bar = !!document.querySelector('#pfReview .pf-conv'), dev = (document.querySelector('[data-pfc="dev"]') || {}).value;
      // Sans taux : enregistrement refusé
      const avant = writes.length; document.getElementById('pfSave').click(); await new Promise(r => setTimeout(r, 100));
      const bloque = writes.length === avant;
      const set = (k, v) => { const el = document.querySelector('[data-pfc="' + k + '"]'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
      set('taux', '85');
      // 🧮 Calculer mon % : 5 100 F de frais pour 200 ¥ de factures (× 85 = 17 000 F) → +30 %
      document.querySelector('[data-pfc-act="calc"]').click();
      const cset = (k, v) => { const el = document.querySelector('[data-pfc-c="' + k + '"]'); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); };
      cset('frais', '5100'); cset('tot', '200');
      const apercu = document.querySelector('.pf-calc-res').textContent;
      document.querySelector('[data-pfc-act="ok"]').click();
      window.__calc = [document.querySelector('[data-pfc="frais"]').value, apercu.includes('+30 %')];
      set('frais', '20');
      pfRows.forEach(r => { if (!r.matchId) r.prixVente = 1000; });
      document.getElementById('pfSave').click(); await new Promise(r => setTimeout(r, 300));
      const up = writes.filter(w => w[1] === 'produits/p-sac' && w[0] === 'update').map(w => w[2].prixAchat);
      const neu = writes.filter(w => w[0] === 'set' && w[1].startsWith('produits/')).map(w => [w[2].stock, w[2].prixAchat]);
      // Facture en F CFA (pas de devise) : aucune conversion
      supabaseClient.functions.invoke = async () => ({ data: { resultat: { fournisseur: 'Dakar', devise_facture: 'XOF', lignes: [{ nom: 'Sac à main cuir', quantite: 1, unite: 'pièce', prix_achat: 9500, total: 9500 }] } }, error: null });
      await pfAnalyse([new File([blob], 'g.png', { type: 'image/png' })]);
      const xof = [!!document.querySelector('[data-pfc="taux"]'), pfPaUnit(pfRows[0])];
      return { bar, dev, flag: sent[0].devises === true, bloque, up, neu, memo: localStorage.getItem('bb_pf_taux_CNY'), xof, calc: window.__calc };
    })()`);
    eq([r.bar, r.dev, r.flag], [true, 'CNY', true], 'devise reconnue (RMB → ¥) et demande envoyée à l\'IA');
    eq(r.bloque, true, 'pas de taux = pas d\'enregistrement');
    eq(r.up, [10200], 'sac : 100 ¥ × 85 + 20 % = 10 200 F');
    eq(r.neu, [[20, 1020]], 'montres : carton de 20 à 200 ¥ → 1 020 F la pièce');
    eq(r.memo, '85', 'le taux est retenu pour la prochaine fois');
    eq(r.xof, [false, 9500], 'facture en F CFA : pas de conversion');
    eq(r.calc, ['30', true], '🧮 total des frais ÷ total des factures = +30 %');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Le point du patron : chiffres et alertes anti-vol', async () => {
    const p = await open(browser, { viewport: { width: 420, height: 1100 } });
    const night = new Date(); night.setHours(23, 10, 0, 0);
    const t = day(0);
    const data = {
      commerce: { nom: 'Boutique Test' },
      products: [{ ref: 'R1', nom: 'Riz 25 kg', prixAchat: 16000, prixVente: 17500, stock: 2, seuil: 5, unite: 'sac' }, { ref: 'H1', nom: 'Huile 1 L', prixAchat: 2000, prixVente: 2300, stock: -1, seuil: 3, unite: 'bidon' }],
      invoices: [
        { num: 1, date: t, total: 37300, montantPaye: 20000, operateur: 'Awa (Caissier)', createdAt: Date.now(), lignes: [{ ref: 'R1', nom: 'Riz 25 kg', qte: 2, prix: 17500 }, { ref: 'H1', nom: 'Huile 1 L', qte: 1, prix: 2300 }] },
        { num: 2, date: t, total: 8500, sousTotal: 10000, remise: 1500, montantPaye: 8500, operateur: 'Awa (Caissier)', createdAt: night.getTime(), lignes: [{ ref: 'H1', nom: 'Huile 1 L', qte: 4, prix: 2500 }] },
        { num: 3, date: t, total: 17500, annulee: true, operateur: 'Awa (Caissier)', lignes: [] },
        { num: 4, date: day(2), total: 30000, lignes: [] }],
      paiements: [{ date: t, montant: 20000, mode: 'Espèces' }, { date: t, montant: 8500, mode: 'Mobile Money' }],
      depenses: [{ date: t, montant: 2000 }],
      movements: [{ date: t, source: 'perte', quantite: -2, unite: 'bidon', nom: 'Huile 1 L', raison: 'Casse' }],
    };
    const r = await p.app(`(() => { document.getElementById('loginOverlay').style.display = 'none'; Object.assign(state, ${JSON.stringify(data)});
      document.getElementById('bossCard').style.display = ''; bossRender();
      const B = bossCompute(0); return { ventes: B.ventes, benef: B.benefice, n: B.nbVentes, alertes: (B.alertes || []).length, txt: bossText(B, false) }; })()`);
    expect(/45\s?800/.test(r.txt), 'ventes du jour (45 800) absentes du résumé');
    expect(/3\s?800/.test(r.txt), 'bénéfice estimé (3 800) absent du résumé');
    expect(/annul/i.test(r.txt) && /remise/i.test(r.txt) && /(nuit|22|23)/i.test(r.txt), 'alertes manquantes dans le résumé');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Vente à la voix (en pause) : la phrase remplit la facture (IA simulée)', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => {
      document.getElementById('loginOverlay').style.display = 'none';
      document.querySelector('[data-tab="ventes"]').click();
      state.products = [{ id: 'p-riz', ref: 'RIZ25', nom: 'Riz parfumé sac 25 kg', stock: 9, unite: 'sac', prixVente: 17500 }, { id: 'p-huile', ref: 'HUI1', nom: 'Huile Dinor 1 L', stock: 10, unite: 'bidon', prixVente: 2300 }];
      state.clients = [{ id: 'c1', nom: 'Moussa Diop' }];
      supabaseClient = { functions: { invoke: async () => ({ data: { resultat: { client: 'Moussa Diop', credit: true, mode: 'Espèces', paye: 5000, compris: true, lignes: [
        { id: 'p-riz', nom: 'riz', quantite: 2, prix: null }, { id: 'p-huile', nom: 'huile', quantite: 1, prix: null }, { id: null, nom: 'Bonbons', quantite: 3, prix: 50 }] } }, error: null }) } };
      await vsParse('2 sacs de riz, 1 huile et 3 bonbons à 50 pour Moussa à crédit');
      return { client: document.getElementById('f-client').value, total: document.getElementById('invGrandTotal').textContent, n: invoiceLines.filter(l => l.nom).length };
    })()`);
    eq(r.client, 'Moussa Diop', 'client');
    eq(r.n, 3, 'nombre de lignes');
    eq(r.total.replace(/\D/g, ''), '37450', 'total');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  // Données d'une boutique inventée, sur 10 jours, pour les fonctions « intelligentes »
  const smartData = () => {
    const invoices = [];
    for (let k = 0; k < 10; k++) invoices.push({ num: k + 1, date: day(k), total: 35000 + 2300, montantPaye: 37300, lignes: [{ ref: 'R1', nom: 'Riz 25 kg', qte: 2, prix: 17500 }, { ref: 'S1', nom: 'Savon', qte: 1, prix: 300 }] });
    invoices.push({ num: 20, date: day(20), total: 25000, montantPaye: 5000, client: 'Moussa Diop', clientId: 'c1', lignes: [{ ref: 'S1', nom: 'Savon', qte: 1, prix: 300 }] });
    return {
      commerce: { nom: 'Boutique Test' },
      products: [
        { id: 'p1', ref: 'R1', nom: 'Riz 25 kg', stock: 5, seuil: 2, unite: 'sac', prixAchat: 16000, prixVente: 17500, fournisseur: 'Grossiste Ndiaye' },
        { id: 'p2', ref: 'S1', nom: 'Savon', stock: 100, seuil: 5, unite: 'pièce', prixAchat: 200, prixVente: 300 },
        { id: 'p3', ref: 'U1', nom: 'Sucre 1 kg', stock: 2, seuil: 5, unite: 'kg', prixAchat: 700, prixVente: 650, fournisseur: 'grossiste ndiaye' }],
      fournisseurs: [{ id: 'f1', nom: 'Grossiste Ndiaye', telephone: '77 000 00 00' }],
      clients: [{ id: 'c1', nom: 'Moussa Diop', telephone: '' }],
      invoices, paiements: [], depenses: [], movements: [],
    };
  };

  await test('À commander : prévision de rupture et quantité pour 2 semaines', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => { document.getElementById('loginOverlay').style.display = 'none'; Object.assign(state, ${JSON.stringify(smartData())}); smartOk = true;
      const F = smartForecast(); smartOrderRender();
      return { list: F.list.map(o => [o.p.nom, o.days === null ? null : Math.round(o.days * 10) / 10, o.qty]), groups: F.groups.map(g => [g.nom, g.items.length]),
        txt: smartOrderText(F.groups[0]), shown: document.getElementById('smartOrderCard').style.display, rows: document.querySelectorAll('#smartOrderBody .so-row').length }; })()`);
    eq(r.list, [['Riz 25 kg', 3.2, 18], ['Sucre 1 kg', null, 8]], 'produits à commander [nom, jours restants, quantité]');
    eq(r.groups, [['Grossiste Ndiaye', 2]], 'regroupement par fournisseur');
    expect(r.txt.includes('- 18 sac Riz 25 kg') && r.txt.includes('- 8 kg Sucre 1 kg'), 'message de commande : ' + r.txt);
    eq([r.shown, r.rows], ['', 2], 'carte affichée');
    const hidden = await p.app(`(() => { smartOk = false; smartOrderRender(); return document.getElementById('smartOrderCard').style.display; })()`);
    eq(hidden, 'none', 'carte cachée quand la fonction est fermée');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Calculs : remise, TVA ajoutée, TVA incluse, arrondis', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => { document.getElementById('loginOverlay').style.display = 'none';
      document.querySelector('[data-tab="ventes"]').click();
      const L = [{ nom: 'Riz', prix: 17500, qte: 2 }, { nom: 'Bonbons', prix: 50, qte: 3 }];
      const set = (rem, unit, mode, taux) => { document.getElementById('f-remise').value = rem; document.getElementById('f-remise-unit').value = unit; document.getElementById('f-tva-mode').value = mode; document.getElementById('f-tva-taux').value = taux; };
      const out = {};
      set(0, 'fcfa', 'none', 0); out.simple = computeTotals(L);
      set(10, 'pct', 'add', 18); out.add = computeTotals(L);
      set(10, 'pct', 'incl', 18); out.incl = computeTotals(L);
      set(999999, 'fcfa', 'none', 0); out.trop = computeTotals(L);
      set(150, 'pct', 'none', 0); out.pct = computeTotals(L);
      set(0, 'fcfa', 'none', 0); out.virgule = computeTotals([{ nom: 'Sucre', prix: 333, qte: 1.5 }, { nom: 'Sel', prix: 333, qte: 0.5 }]);
      set(0, 'fcfa', 'add', 0); out.taux0 = computeTotals(L);
      return out; })()`);
    eq([r.simple.sub, r.simple.remise, r.simple.tva, r.simple.total], [35150, 0, 0, 35150], 'sans remise ni TVA');
    eq([r.add.remise, r.add.net, r.add.tva, r.add.total], [3515, 31635, 5694, 37329], 'remise 10 % puis TVA 18 % ajoutée');
    eq([r.incl.net, r.incl.tva, r.incl.total], [31635, 4826, 31635], 'TVA 18 % incluse : le total ne bouge pas');
    eq([r.trop.remise, r.trop.total], [35150, 0], 'une remise ne dépasse jamais le montant');
    eq([r.pct.remise, r.pct.total], [35150, 0], 'une remise en % est limitée à 100 %');
    eq(r.virgule.sub, 500 + 167, 'quantités à virgule : le total = somme des lignes affichées');
    eq([r.taux0.mode, r.taux0.tva], ['none', 0], 'taux 0 = pas de TVA');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Stock sûr : réappro, modification de fiche, casse et réception passent par l’ajustement atomique', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none';
      document.querySelector('[data-tab="produits"]').click();
      const writes = [], deltas = [];
      window.__w = writes; window.__d = deltas;
      state.db = { doc: (path) => ({ set: async (v) => writes.push(['set', path, v]), update: async (v) => writes.push(['update', path, v]), delete: async () => {} }),
        collection: (c) => ({ doc: (id) => ({ set: async (v) => writes.push(['set', c + '/' + id, v]) }) }),
        queueStock: async (id, d) => { const pr = state.products.find(x => x.id === id); const cur = Number(pr && pr.stock) || 0; if (d < 0 && cur + d < 0) throw new Error('Stock insuffisant'); deltas.push([id, d]); if (pr) pr.stock = cur + d; return cur + d; } };
      window.logAction = () => {};
      state.products = [{ id: 'p-riz', ref: 'RIZ25', nom: 'Riz 25 kg', stock: 10, unite: 'sac', prixAchat: 16000, prixVente: 17500, seuil: 2 }];
      const wait = () => new Promise(r => setTimeout(r, 150));
      const val = (id, v) => { document.getElementById(id).value = v; };
      const res = {};
      // 1) Réappro : même référence + 5
      resetProductForm(); val('p-ref', 'RIZ25'); val('p-nom', 'Riz 25 kg'); val('p-stock', '5');
      document.getElementById('btnAddProduct').click(); await wait();
      res.reappro = deltas.slice(); res.reapproStockEcrit = writes.some(w => w[2] && 'stock' in w[2]);
      // 2) Modification de la fiche : une vente de 3 a lieu pendant que le formulaire est ouvert ; on change seulement le prix
      deltas.length = 0; writes.length = 0;
      startEditProduct('p-riz'); state.products[0].stock -= 3; val('p-prixvente', '18000');
      document.getElementById('btnAddProduct').click(); await wait();
      res.editPrix = { deltas: deltas.slice(), stockEcrit: writes.some(w => w[2] && 'stock' in w[2]), stock: state.products[0].stock };
      // 3) Modification de la fiche : stock corrigé de +2
      deltas.length = 0;
      startEditProduct('p-riz'); val('p-stock', String(Number(state.products[0].stock) + 2));
      document.getElementById('btnAddProduct').click(); await wait();
      res.editStock = deltas.slice();
      // 4) Casse : 3 puis 999 (limité au stock restant)
      deltas.length = 0;
      const sel = document.getElementById('ps-produit'); if (!sel.querySelector('option[value="p-riz"]')) sel.insertAdjacentHTML('beforeend', '<option value="p-riz">Riz</option>');
      sel.value = 'p-riz'; val('ps-qte', '3'); document.getElementById('btnAddPerte').click(); await wait();
      val('ps-qte', '999'); document.getElementById('btnAddPerte').click(); await wait();
      res.casse = deltas.slice(); res.apresCasse = state.products[0].stock;
      // 5) Réception par scan : + 4
      deltas.length = 0;
      pendingScanBarcode = { productId: 'p-riz', source: 'scan-usb' }; val('sr-qte', '4');
      document.getElementById('btnConfirmReception').click(); await wait();
      res.scan = deltas.slice();
      return res; })()`);
    eq(r.reappro, [['p-riz', 5]], 'réappro : +5 ajouté par la base');
    eq(r.reapproStockEcrit, false, 'réappro : le stock n\'est plus écrasé');
    eq(r.editPrix.deltas, [], 'changement de prix : le stock n\'est pas touché');
    eq(r.editPrix.stockEcrit, false, 'changement de prix : la vente faite pendant ce temps n\'est pas effacée');
    eq(r.editStock, [['p-riz', 2]], 'correction de stock dans la fiche : seulement la différence');
    eq(r.casse, [['p-riz', -3], ['p-riz', -11]], 'casse : retrait atomique, jamais sous zéro');
    eq(r.apresCasse, 0, 'stock après la casse');
    eq(r.scan, [['p-riz', 4]], 'réception par scan : +4 ajouté par la base');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Date d\'expiration : cachée hors compte de test, enregistrée, pastilles, filtre, conseil et alerte caisse', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none';
      document.querySelector('[data-tab="produits"]').click();
      const writes = [];
      state.db = { doc: (path) => ({ set: async (v) => writes.push(['set', path, v]), update: async (v) => writes.push(['update', path, v]), delete: async () => {} }),
        collection: (c) => ({ doc: (id) => ({ set: async (v) => writes.push(['set', c + '/' + id, v]) }) }),
        queueStock: async (id, d) => { const pr = state.products.find(x => x.id === id); const cur = Number(pr && pr.stock) || 0; if (pr) pr.stock = cur + d; return cur + d; } };
      window.logAction = () => {};
      const plus = (k) => { const x = new Date(Date.now() + k * 864e5); return x.toISOString().slice(0, 10); };
      const wait = () => new Promise(r => setTimeout(r, 150));
      const val = (id, v) => { document.getElementById(id).value = v; };
      const hasExp = (w) => !!(w && w[2] && 'dateExpiration' in w[2]);
      const res = {};
      // 1) Compte normal : champ caché, rien n'est envoyé (la colonne n'existe peut-être pas encore)
      aiAskOk = false; expRefresh(); res.flag = EXP_POUR_TOUS;
      res.cache = document.getElementById('p-exp-box').style.display === 'none';
      state.products = [];
      resetProductForm(); val('p-ref', 'LAIT1'); val('p-nom', 'Lait'); val('p-stock', '5'); val('p-prixachat', '500'); val('p-prixvente', '700'); val('p-expiration', plus(10));
      document.getElementById('btnAddProduct').click(); await wait();
      res.horsTest = writes.some(hasExp);
      // 2) Compte de test : champ visible, date enregistrée
      aiAskOk = true; expRefresh(); writes.length = 0;
      res.visible = document.getElementById('p-exp-box').style.display !== 'none';
      resetProductForm(); val('p-ref', 'LAIT2'); val('p-nom', 'Lait 2'); val('p-stock', '5'); val('p-prixachat', '500'); val('p-prixvente', '700'); val('p-expiration', plus(10));
      document.getElementById('btnAddProduct').click(); await wait();
      res.ajout = writes.filter(hasExp).map(w => w[2].dateExpiration);
      res.colonne = toDbRow('produits', { dateExpiration: '2027-01-31' });
      // 3) Réappro : on garde la date la plus proche tant qu'il reste de l'ancien stock
      state.products = [{ id: 'p-yaourt', ref: 'YAO', nom: 'Yaourt', stock: 4, unite: 'pot', prixAchat: 200, prixVente: 300, seuil: 1, dateExpiration: plus(5) }];
      writes.length = 0;
      resetProductForm(); const ref = document.getElementById('p-ref'); ref.value = 'YAO'; ref.dispatchEvent(new Event('input'));
      res.autoRempli = document.getElementById('p-expiration').value === plus(5);
      val('p-stock', '10'); val('p-expiration', plus(40));
      document.getElementById('btnAddProduct').click(); await wait();
      res.reapproPlusLoin = writes.some(hasExp);
      writes.length = 0;
      resetProductForm(); ref.value = 'YAO'; ref.dispatchEvent(new Event('input')); val('p-stock', '2'); val('p-expiration', plus(2));
      document.getElementById('btnAddProduct').click(); await wait();
      res.reapproPlusProche = writes.filter(hasExp).map(w => w[2].dateExpiration);
      // 4) Modification de la fiche : on peut effacer la date
      writes.length = 0;
      startEditProduct('p-yaourt'); val('p-expiration', '');
      document.getElementById('btnAddProduct').click(); await wait();
      res.efface = writes.filter(hasExp).map(w => w[2].dateExpiration);
      // 5) Pastilles, filtre, conseil, alerte à la caisse
      state.products = [
        { id: 'a', ref: 'A', nom: 'Sardines', stock: 3, seuil: 0, dateExpiration: plus(-2), prixVente: 500 },
        { id: 'b', ref: 'B', nom: 'Biscuits', stock: 8, seuil: 0, dateExpiration: plus(12), prixVente: 200 },
        { id: 'c', ref: 'C', nom: 'Savon', stock: 8, seuil: 0, dateExpiration: plus(300), prixVente: 300 },
        { id: 'd', ref: 'D', nom: 'Lait fini', stock: 0, seuil: 0, dateExpiration: plus(-9), prixVente: 300 },
        { id: 'e', ref: 'E', nom: 'Sucre', stock: 5, seuil: 0, prixVente: 700 } ];
      res.etats = state.products.map(x => expState(x));
      stockCat = ''; renderStock();
      const chip = [...document.querySelectorAll('#catChips [data-cat="__exp"]')].map(b => b.textContent.trim());
      res.chip = chip;
      stockCat = '__exp'; renderStock();
      res.filtre = [...document.querySelectorAll('#stockCards .sc-name')].map(n => n.textContent);
      stockCat = '';
      renderInsights(); res.conseil = /périmé/.test(document.getElementById('aiInsights').innerHTML) && /expire/.test(document.getElementById('aiInsights').innerHTML);
      res.caisse = saleGuardIssues([{ ref: 'A', nom: 'Sardines', qte: 1, prix: 500, matched: true }]).map(i => i.k);
      // 6) Ouvert à tous : un compte normal voit aussi les pastilles
      aiAskOk = false; expRefresh();
      res.pourTous = EXP_POUR_TOUS && state.products.map(x => expState(x))[0] === 'perime';
      return res; })()`);
    eq([r.cache, r.horsTest], [!r.flag, r.flag], 'hors compte de test : champ caché et date jamais envoyée (si pas ouvert à tous)');
    eq(r.visible, true, 'compte de test : champ visible');
    eq(r.ajout.length, 1, 'ajout : date enregistrée');
    eq(r.colonne, { date_expiration: '2027-01-31' }, 'nom de la colonne dans la base');
    eq([r.autoRempli, r.reapproPlusLoin], [true, false], 'réappro avec une date plus lointaine : on garde la plus proche');
    eq(r.reapproPlusProche.length, 1, 'réappro avec une date plus proche : mise à jour');
    eq(r.efface, [null], 'modification : date effacée');
    eq(r.etats, ['perime', 'bientot', null, null, null], 'états (périmé, bientôt, loin, rupture, sans date)');
    expect(r.chip.length === 1 && /Péremption\s*2/.test(r.chip[0]), 'pastille de filtre : ' + JSON.stringify(r.chip));
    eq(r.filtre.map(t => t.replace(/[⛔⏳].*/, '').trim()), ['Sardines', 'Biscuits'], 'filtre Péremption : le plus urgent d\'abord');
    eq(r.conseil, true, 'conseil sur l\'Accueil');
    expect(r.caisse.includes('perime'), 'alerte à la caisse : ' + JSON.stringify(r.caisse));
    eq(r.pourTous, true, 'ouvert à tous les commerçants (EXP_POUR_TOUS)');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Paiement client : impossible de payer plus que le reste dû', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none';
      const writes = [], deltas = [];
      window.__w = writes; window.__d = deltas;
      state.db = { doc: (path) => ({ set: async (v) => writes.push(['set', path, v]), update: async (v) => writes.push(['update', path, v]), delete: async () => {} }),
        collection: (c) => ({ doc: (id) => ({ set: async (v) => writes.push(['set', c + '/' + id, v]) }) }),
        queueStock: async (id, d) => { const pr = state.products.find(x => x.id === id); const cur = Number(pr && pr.stock) || 0; if (d < 0 && cur + d < 0) throw new Error('Stock insuffisant'); deltas.push([id, d]); if (pr) pr.stock = cur + d; return cur + d; } };
      window.logAction = () => {};
      state.clients = [{ id: 'c1', nom: 'Awa' }];
      state.invoices = [{ id: 'f1', num: 1, clientId: 'c1', total: 10000, montantPaye: 4000, date: todayStr(), lignes: [] }];
      selectedClientId = 'c1';
      const s = document.getElementById('cld-facture-select'); s.innerHTML = '<option value="f1">FAC-0001</option>'; s.value = 'f1';
      document.getElementById('cld-montant').value = '7000'; document.getElementById('btnAddPaiement').click();
      await new Promise(r => setTimeout(r, 150));
      const refuse = writes.length;
      document.getElementById('cld-montant').value = '6000'; document.getElementById('btnAddPaiement').click();
      await new Promise(r => setTimeout(r, 150));
      return { refuse, apres: writes.map(w => [w[1].split('/')[0], w[2].montant || w[2].montantPaye]) }; })()`);
    eq(r.refuse, 0, '7 000 alors qu\'il reste 6 000 : refusé');
    eq(r.apres, [['paiements', 6000], ['factures', 10000]], '6 000 : accepté, facture soldée');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Bénéfice exact : le prix d\'achat du jour de la vente est gardé', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => { document.getElementById('loginOverlay').style.display = 'none';
      state.currentUser = { nom: 'Test', role: 'proprietaire', commerceId: 'c-test' };
      state.products = [{ id: 'p-riz', ref: 'RIZ25', nom: 'Riz', stock: 10, prixAchat: 16000, prixVente: 17500 }];
      state.invoices = [
        { id: 'f-old', num: 1, date: todayStr(), total: 35000, lignes: [{ nom: 'Riz', ref: 'RIZ25', productId: 'p-riz', qte: 2, prix: 17500 }] },
        { id: 'f-new', num: 2, date: todayStr(), total: 17500, lignes: [{ nom: 'Riz', ref: 'RIZ25', productId: 'p-riz', qte: 1, prix: 17500 }] } ];
      fcMap = { 'f-new': [15000] };   // la facture 2 a été faite quand le riz coûtait 15 000
      fcAt = Date.now();
      const ligne = (inv, i) => coutLigne(inv, i, inv.lignes[i]);
      const avant = [ligne(state.invoices[0], 0), ligne(state.invoices[1], 0)];
      state.products[0].prixAchat = 20000;   // le prix d'achat augmente ensuite
      const apres = [ligne(state.invoices[0], 0), ligne(state.invoices[1], 0)];
      return { avant, apres }; })()`);
    eq(r.avant, [16000, 15000], 'facture sans coût figé = prix actuel ; facture avec coût figé = prix du jour de la vente');
    eq(r.apres, [20000, 15000], 'après une hausse du prix d\'achat, la vente figée ne bouge pas');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Ancienne dette : suivie dans les crédits, mais pas comptée comme une vente', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none';
      const writes = [];
      state.db = { collection: (c) => ({ doc: (id) => ({ set: async (v) => { writes.push([c, id, v]); state.invoices.push({ id, ...v }); } }) }), doc: () => ({ set: async () => {}, update: async () => {} }) };
      window.logAction = () => {}; window.confirm = () => true;
      state.currentUser = { nom: 'Test', role: 'proprietaire', commerceId: 'c-test' };
      state.clients = [{ id: 'c1', nom: 'Fatou' }];
      state.invoices = [{ id: 'v1', num: 1, date: todayStr(), clientId: 'c1', client: 'Fatou', total: 10000, montantPaye: 10000, lignes: [{ nom: 'Riz', qte: 1, prix: 10000 }] }];
      selectedClientId = 'c1';
      document.getElementById('cld-dette-montant').value = '25000';
      document.getElementById('cld-dette-date').value = todayStr();
      document.getElementById('cld-dette-note').value = 'cahier';
      document.getElementById('btnAddDette').click();
      await new Promise(r => setTimeout(r, 200));
      const st = clientStats('c1');
      renderDashboard();
      return { n: writes.length, doc: writes[0] && writes[0][2], reste: st.reste, ventesJour: document.getElementById('dbVentesJour').textContent.replace(/\\D/g, ''),
        dette: isDette(state.invoices[1]), vente: isDette(state.invoices[0]) }; })()`);
    eq(r.n, 1, 'une ancienne dette enregistrée');
    eq([r.doc.total, r.doc.montantPaye, r.doc.lignes[0].dette, r.doc.lignes[0].nom], [25000, 0, true, 'Ancienne dette — cahier'], 'contenu de la dette');
    eq(r.reste, 25000, 'le client doit 25 000');
    eq(r.ventesJour, '10000', 'les ventes du jour ne comptent pas la dette');
    eq([r.dette, r.vente], [true, false], 'repérage dette / vente');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Avance client (test) : dépôt, factures payées avec, dettes, argent rendu, caisse juste', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none'; document.querySelector('[data-tab="ventes"]').click();
      window.BB_TEST = true; window.confirm = () => true; window.logAction = () => {}; window.aiOpenWa = () => {};
      const writes = [];
      const addPay = (id, v) => { const i = state.paiements.findIndex(x => x.id === id); if (i >= 0) state.paiements[i] = { id, ...v }; else state.paiements.push({ id, ...v }); };
      state.db = { queueStock: async () => 0,
        collection: (c) => ({ doc: (id) => ({ set: async (v) => { writes.push([c, id, v]); if (c === 'factures') state.invoices.push({ id, ...v }); } }) }),
        doc: (path) => ({ set: async (v) => { writes.push([path, v]); const [t, id] = path.split('/'); if (t === 'paiements') addPay(id, v); if (t === 'clients') state.clients.push({ id, ...v }); },
                          update: async (v) => { const [t, id] = path.split('/'); if (t === 'factures') Object.assign(state.invoices.find(i => i.id === id), v); } }) };
      state.currentUser = { nom: 'Test', role: 'proprietaire', commerceId: 'c-test' };
      state.clients = [{ id: 'c1', nom: 'Moussa', telephone: '771234567' }];
      state.invoices = [{ id: 'old', num: 1, date: '2026-11-01', clientId: 'c1', client: 'Moussa', total: 200000, montantPaye: 0, lignes: [{ nom: 'Ciment', qte: 1, prix: 200000 }] }];
      state.paiements = []; state.products = [];
      // 1) Dépôt de 5 000 000
      selectedClientId = 'c1'; renderClientDetail();
      const boxVisible = document.getElementById('cldAvanceBox').style.display !== 'none';
      document.getElementById('cld-av-montant').value = '5000000'; document.getElementById('cld-av-mode').value = 'Espèces';
      document.getElementById('btnAvRecue').click(); await new Promise(r => setTimeout(r, 100));
      const apresDepot = clientAvance('c1');
      // 2) Payer l'ancienne dette avec l'avance
      renderClientDetail(); document.getElementById('btnAvDettes').click(); await new Promise(r => setTimeout(r, 100));
      const apresDette = [clientAvance('c1'), state.invoices[0].montantPaye];
      // 3) Vente de 1 200 000 au comptant : payée entièrement avec l'avance
      invoiceLines = [{ ref: '', nom: 'Fer à béton', qte: 10, prix: 120000, unite: '', matched: false }]; renderInvoiceLines();
      document.getElementById('f-client').value = 'Moussa'; document.getElementById('f-client').dispatchEvent(new Event('input'));
      const info = document.getElementById('f-avance-info').textContent;
      await finalizeInvoice();
      const v1 = state.invoices[state.invoices.length - 1];
      const apresV1 = [clientAvance('c1'), v1.montantPaye, v1.avance];
      // 4) Vente plus grosse que l'avance restante, à crédit : le reste devient une dette
      setSaleType('credit');
      invoiceLines = [{ ref: '', nom: 'Tôles', qte: 1, prix: 4000000, unite: '', matched: false }]; renderInvoiceLines();
      document.getElementById('f-client').value = 'Moussa';
      await finalizeInvoice();
      const v2 = state.invoices[state.invoices.length - 1];
      const apresV2 = [clientAvance('c1'), v2.montantPaye, v2.total - v2.montantPaye];
      // 5) Caisse : seul le dépôt compte comme argent rentré
      const caisse = state.paiements.filter(payEncaisse).reduce((s, x) => s + x.montant, 0);
      // 6) Facture annulée : l'avance revient
      v2.annulee = true; const apresAnnul = clientAvance('c1');
      // 7) Rendre 100 000
      renderClientDetail(); document.getElementById('cld-av-montant').value = '100000'; document.getElementById('btnAvRendre').click(); await new Promise(r => setTimeout(r, 100));
      const apresRendu = clientAvance('c1');
      renderClientDetail();
      const histo = document.getElementById('cld-paiements').textContent;
      return { boxVisible, apresDepot, apresDette, info: info.replace(/\\D/g, '').includes('1200000') || info, apresV1, apresV2, caisse, apresAnnul, apresRendu,
        histo: /Avance reçue/.test(histo) && /Avance rendue/.test(histo) && /Payé avec l'avance/.test(histo) }; })()`);
    eq(r.boxVisible, true, 'encadré Avance visible (compte de test)');
    eq(r.apresDepot, 5000000, 'dépôt : 5 000 000 d\'avance');
    eq(r.apresDette, [4800000, 200000], 'ancienne dette de 200 000 payée avec l\'avance');
    eq(r.info, true, 'le vendeur voit que l\'avance paiera la facture');
    eq([r.apresV1[0], r.apresV1[1], r.apresV1[2] === undefined], [3600000, 1200000, true], 'vente de 1 200 000 payée avec l\'avance');
    eq(r.apresV2, [0, 3600000, 400000], 'vente de 4 000 000 : 3 600 000 avec l\'avance, 400 000 de dette');
    eq(r.caisse, 5000000, 'caisse : seul le dépôt de 5 000 000 est de l\'argent rentré');
    eq(r.apresAnnul, 3600000, 'facture annulée : l\'avance revient');
    eq(r.apresRendu, 3500000, '100 000 rendus au client');
    eq(r.histo, true, 'historique : avance reçue, rendue, payé avec l\'avance');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Ancienne facture du carnet : dette du client, sans stock ni ventes, numérotée AF-', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none'; document.querySelector('[data-tab="ventes"]').click();
      const writes = [], stock = [], logs = [];
      state.db = { logAudit: (row) => logs.push([row.action || row.type, row]), queueStock: async (id, d) => { stock.push([id, d]); return 0; }, collection: (c) => ({ doc: (id) => ({ set: async (v) => { writes.push([c, id, v]); if (c === 'factures') state.invoices.push({ id, ...v }); } }) }), doc: (path) => ({ set: async (v) => writes.push([path, v]), update: async () => {} }) };
      window.confirm = () => true; const sbAvant = supabaseClient; if (!supabaseClient) supabaseClient = {};
      state.currentUser = { nom: 'Test', role: 'proprietaire', commerceId: 'c-test' };
      state.clients = [{ id: 'c1', nom: 'Fatou' }];
      state.products = [{ id: 'p-riz', ref: 'R1', nom: 'Riz 25 kg', prixVente: 17500, prixAchat: 15000, stock: 1, unite: 'sac' }];
      state.invoices = [{ id: 'v1', num: 7, date: todayStr(), clientId: 'c1', client: 'Fatou', total: 10000, montantPaye: 10000, lignes: [{ nom: 'Sucre', qte: 1, prix: 10000 }], createdAt: Date.now() - 1000 }];
      state.paiements = [];
      applyDocMode();
      const res = { wrapShown: document.getElementById('afWrap').style.display !== 'none' };
      document.getElementById('f-ancienne').checked = true; document.getElementById('f-ancienne').dispatchEvent(new Event('change'));
      res.btn = document.getElementById('btnFinalize').textContent;
      // sans client : refusé
      invoiceLines = [{ ref: 'R1', nom: 'Riz 25 kg', qte: 3, prix: 17500, unite: 'sac', matched: true }, { ref: '', nom: 'Huile 5 L', qte: 1, prix: 6000, unite: '', matched: false }];
      renderInvoiceLines();
      await finalizeInvoice(); res.sansClient = writes.length;
      document.getElementById('f-client').value = 'Fatou';
      document.getElementById('f-af-date').value = '2026-03-15';
      document.getElementById('f-paye').value = '8500';
      await finalizeInvoice();
      const af = state.invoices.find(i => i.num < 0);
      res.doc = af && { num: af.num, total: af.total, paye: af.montantPaye, date: af.date, flags: af.lignes.map(l => [l.dette, l.ancienne, l.matched, l.productId]) };
      res.stock = stock.length; res.paiements = writes.filter(w => /^paiements/.test(w[0])).length;
      res.label = numFac(af); res.isDette = isDette(af);
      res.reste = clientStats('c1').reste;
      renderDashboard(); res.ventesJour = document.getElementById('dbVentesJour').textContent.replace(/\\D/g, '');
      res.log = logs.map(l => l[0]);
      // la 2e ancienne facture prend AF-002, la vraie facture suivante reste FAC-0008
      document.getElementById('f-ancienne').checked = true; document.getElementById('f-ancienne').dispatchEvent(new Event('change'));
      invoiceLines = [{ ref: '', nom: 'Savon', qte: 2, prix: 500, unite: '', matched: false }]; renderInvoiceLines();
      document.getElementById('f-client').value = 'Fatou';
      await finalizeInvoice();
      res.label2 = numFac(state.invoices[state.invoices.length - 1]);
      res.nextFac = state.invoices.reduce((m, i) => Math.max(m, Number(i.num) || 0), 0) + 1;
      // affichage : badge, filtre, ticket WhatsApp
      renderHistory();
      res.badge = /📜 Ancienne facture/.test(document.getElementById('histBody').innerHTML) && /AF-001/.test(document.getElementById('histBody').innerHTML);
      document.getElementById('histFilter').value = 'af'; renderHistory();
      res.filtreAf = document.querySelectorAll('#histBody tr').length;
      document.getElementById('histFilter').value = 'ventes'; renderHistory();
      res.filtreVentes = document.querySelectorAll('#histBody tr').length;
      document.getElementById('histFilter').value = '';
      const txt = ticketText(af); res.ticket = /AF-001/.test(txt) && /reprise du carnet/.test(txt);
      res.after = document.getElementById('f-ancienne').checked;
      supabaseClient = sbAvant;
      return res; })()`);
    expect(r.wrapShown, 'case « Ancienne facture » visible pour le propriétaire');
    expect(/ancienne facture/i.test(r.btn), 'bouton : ' + r.btn);
    eq(r.sansClient, 0, 'sans client, rien n\'est enregistré');
    eq(r.doc, { num: -1, total: 58500, paye: 8500, date: '2026-03-15', flags: [[true, true, false, null], [true, true, false, null]] }, 'contenu de l\'ancienne facture');
    eq([r.stock, r.paiements], [0, 0], 'aucun mouvement de stock, aucun paiement dans la caisse');
    eq([r.label, r.isDette, r.reste], ['AF-001', true, 50000], 'numéro AF-001, comptée comme dette : Fatou doit 50 000');
    eq(r.ventesJour, '10000', 'les ventes du jour ne comptent pas l\'ancienne facture');
    eq(r.log, ['ANCIENNE_FACTURE'], 'journal des actions');
    eq([r.label2, r.nextFac], ['AF-002', 8], 'numérotation séparée');
    eq([r.badge, r.filtreAf, r.filtreVentes, r.ticket, r.after], [true, 2, 1, true, false], '[badge, filtre AF, filtre ventes, mention sur le ticket, case décochée après]');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Anti-erreur à la caisse : vente à perte, prix à 0, zéro en trop', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none'; document.querySelector('[data-tab="ventes"]').click();
      Object.assign(state, ${JSON.stringify(smartData())}); smartOk = true;
      const L = (prix, qte = 1) => ({ ref: 'R1', nom: 'Riz 25 kg', qte, prix, unite: 'sac', matched: true });
      const kinds = (lines) => saleGuardIssues(lines).map(i => i.k);
      const res = { ok: kinds([L(17500)]), perte: kinds([L(15000, 2)]), cher: kinds([L(175000)]), zero: kinds([{ nom: 'Sachet', qte: 1, prix: 0 }]), bas: kinds([{ ...L(8000), ref: 'S1', nom: 'x' }]) };
      // Vente à perte : la 1re tentative est arrêtée, la vente passe après « Oui, je confirme »
      const writes = []; window.logAction = () => {};
      state.db = { queueStock: async () => 0, doc: (path) => ({ set: async (v) => writes.push(path), update: async () => {} }), collection: (c) => ({ doc: (id) => ({ set: async () => writes.push(c + '/' + id) }) }) };
      invoiceLines = [L(15000)]; renderInvoiceLines();
      await finalizeInvoice();
      res.blocked = writes.length; res.ask = !!document.getElementById('sgYes');
      document.getElementById('sgYes').click(); await new Promise(r => setTimeout(r, 300));
      res.saved = writes.filter(w => w.startsWith('factures/')).length;
      // Compte qui n'est pas de test : aucun blocage (comme avant)
      smartOk = false; invoiceLines = [L(15000)]; renderInvoiceLines(); writes.length = 0;
      await finalizeInvoice(); res.free = writes.filter(w => w.startsWith('factures/')).length;
      return res; })()`);
    eq([r.ok, r.perte, r.cher, r.zero], [[], ['perte'], ['cher'], ['zero']], 'anomalies détectées');
    eq([r.blocked, r.ask, r.saved, r.free], [0, true, 1, 1], '[écritures avant confirmation, bouton de confirmation, vente après confirmation, vente sans test]');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Contrôle anti-erreur des produits : erreurs manifestes bloquées, cas douteux confirmés, carte Accueil', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none'; document.querySelector('[data-tab="produits"]').click();
      const k = (a, v, s) => { const x = pfProblems({ prixAchat: a, prixVente: v, stock: s }, 'sac'); return [x.block.length, x.warn.length]; };
      const res = { sucre: k(27500, 4650, 1), riz: k(10800, 12500, 5530), tidiane: k(6, 1000, 3000), sansPrix: k(0, 0, 1), moutarde: k(1100, 5400, 20), maggi: k(18, 50, 92), ok: k(9000, 11500, 25) };
      const writes = []; window.logAction = () => {};
      state.db = { doc: (path) => ({ set: async (v) => writes.push(path), update: async () => writes.push(path) }), collection: (c) => ({ doc: (id) => ({ set: async () => writes.push(c + '/' + id) }) }), queueStock: async () => 0 };
      state.products = [];
      const val = (id, v) => { document.getElementById(id).value = v; };
      const wait = () => new Promise(r => setTimeout(r, 150));
      resetProductForm(); val('p-ref', 'SUC'); val('p-nom', 'Sucre'); val('p-stock', '1'); val('p-prixachat', '27500'); val('p-prixvente', '4650');
      document.getElementById('btnAddProduct').click(); await wait();
      res.bloque = writes.length; res.cadre = (document.getElementById('pfBlockBox') || {}).style ? document.getElementById('pfBlockBox').style.display !== 'none' : false;
      val('p-prixvente', '30000'); document.getElementById('btnAddProduct').click(); await wait();
      res.passe = writes.length;
      state.products = [{ id: 'r', ref: 'RIZ', nom: 'Riz', stock: 5530, prixAchat: 10800, prixVente: 12500, seuil: 5 }, { id: 'm', ref: 'MOU', nom: 'Moutarde', stock: 3000, prixAchat: 6, prixVente: 1000, seuil: 5 }];
      heroSansPrixRender([], []);
      res.carte = (document.getElementById('heroSansPrix') || { textContent: '' }).textContent;
      return res; })()`);
    eq([r.sucre, r.riz, r.tidiane, r.sansPrix], [[1, 0], [1, 0], [1, 0], [1, 0]], 'erreurs manifestes bloquées');
    eq([r.moutarde, r.maggi, r.ok], [[0, 1], [0, 1], [0, 0]], 'cas douteux à confirmer, cas normal libre');
    eq([r.bloque, r.cadre, r.passe > 0], [0, true, true], '[écritures si bloqué, cadre rouge, enregistré après correction]');
    eq([/quantité énorme/.test(r.carte), /prix impossible/.test(r.carte)], [true, true], 'carte Accueil');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Mes 3 actions du jour : les plus utiles d\'abord', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => { document.getElementById('loginOverlay').style.display = 'none'; Object.assign(state, ${JSON.stringify(smartData())}); smartOk = true;
      try { localStorage.removeItem('sf_actions_faites_' + todayStr()); } catch (e) {}
      smartActionsRender();
      const titles = () => [...document.querySelectorAll('#smartActionsBody .sa-tx b')].map(b => b.textContent);
      const before = titles();
      document.querySelector('#smartActionsBody [data-sadone]').click();
      return { before, done: document.querySelectorAll('#smartActionsBody .sa-item.done').length, shown: document.getElementById('smartActionsCard').style.display }; })()`);
    eq(r.before, ['💸 Corriger le prix de Sucre 1 kg', '🙋 Relancer Moussa Diop', '🛒 Commander chez Grossiste Ndiaye'], 'les 3 actions');
    eq([r.done, r.shown], [1, ''], 'cocher « fait »');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  // Faux serveur Supabase pour les abonnements (aucune requête ne sort)
  const aboSetup = (row, opts = {}) => `(() => {
    document.getElementById('loginOverlay').style.display = 'none';
    window.__calls = [];
    const tables = { abonnements: ${JSON.stringify(row)}, plateforme_config: ${JSON.stringify(opts.cfg || [])}, paiements_abonnement: [] };
    const rpcs = { est_admin_plateforme: () => ${opts.admin ? 'true' : 'false'}, admin_boutiques: () => ${JSON.stringify(opts.boutiques || [])}, admin_prolonger: () => '2026-12-31', admin_paiements: () => [] };
    const res = (t) => Promise.resolve({ data: tables[t], error: null });
    supabaseClient = { from: (t) => { const q = { select: () => q, eq: () => q, order: () => q, limit: () => res(t), maybeSingle: () => res(t), then: (a, b) => res(t).then(a, b) }; return q; },
      rpc: async (fn, args) => { window.__calls.push([fn, args]); return rpcs[fn] ? { data: rpcs[fn](args), error: null } : { data: null, error: { message: 'absent' } }; },
      functions: { invoke: async () => ({ data: null, error: { message: 'hors ligne' } }) } };
    CURRENT_COMMERCE_ID = 'c-test'; state.currentUser = { id: 'u1', nom: 'Abdoul Test', role: 'proprietaire', commerceId: 'c-test' }; state.commerce = { nom: 'Boutique Test', devise: 'XOF' };
    try { localStorage.removeItem('sf_abo:c-test'); } catch (e) {}
  })()`;
  const plusJours = (k) => day(-k);

  await test('Fonctions intelligentes ouvertes à tous les patrons, l\'IA reste réservée au compte de test', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => { document.getElementById('loginOverlay').style.display = 'none'; Object.assign(state, ${JSON.stringify(smartData())});
      const vis = (id) => document.getElementById(id).style.display;
      const snap = () => ({ smart: smartOk, ordre: vis('smartOrderCard'), actions: vis('smartActionsCard'), patron: vis('bossCard'), ecouter: vis('bossListen'), photo: vis('photoFillCard'), bel: vis('aiAsk') });
      aiAskOk = false; state.currentUser = { id: 'u1', nom: 'Patron', role: 'proprietaire' }; smartInit(); const patron = snap();
      state.currentUser = { id: 'u2', nom: 'Caissier', role: 'caissier' }; smartInit(); const caissier = snap();
      return { patron, caissier }; })()`);
    eq(r.patron, { smart: true, ordre: '', actions: '', patron: '', ecouter: 'none', photo: 'none', bel: 'none' }, 'patron sans IA');
    eq(r.caissier, { smart: false, ordre: 'none', actions: 'none', patron: 'none', ecouter: 'none', photo: 'none', bel: 'none' }, 'caissier');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Inscription : le numéro de téléphone est obligatoire et enregistré sur le commerce', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => {
      const calls = [];
      supabaseClient = {
        auth: { signUp: async (o) => { calls.push(['signUp', o.options.data]); return { data: { session: { user: { id: 'u9' } } }, error: null }; }, signOut: async () => {} },
        rpc: async (fn) => { calls.push(['rpc', fn]); return { error: null }; },
        from: (t) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { commerce_id: 'c9' } }) }) }),
                        update: (v) => ({ eq: async (k, id) => { calls.push(['update', t, v, id]); return { error: null }; } }) }),
      };
      loadProfileAndCommerce = async () => {};
      const fill = (tel) => { document.getElementById('signup-commerce').value = 'Boutique Test'; document.getElementById('signup-nom').value = 'Awa';
        document.getElementById('signup-tel').value = tel; document.getElementById('signup-source').value = window.__src || ''; document.getElementById('signup-email').value = 'test@exemple.com'; document.getElementById('signup-password').value = 'motdepasse1'; };
      const err = () => document.getElementById('loginError').textContent;
      const click = async () => { document.getElementById('btnSignup').click(); await new Promise(r => setTimeout(r, 50)); };
      fill(''); await click(); const vide = [err(), calls.length];
      fill('abc'); await click(); const faux = [err(), calls.length];
      fill('+221 77 123 45 67'); await click(); const sansSource = [err(), calls.length];
      window.__src = 'tiktok'; fill('+221 77 123 45 67'); await click();
      return { vide, faux, sansSource, calls, ok: [signupTelOk('77 123 45 67'), signupTelOk('1234'), signupTelOk('+221 77-123.45.67')] }; })()`);
    eq(r.vide, ['Remplis tous les champs.', 0], 'téléphone vide refusé');
    expect(/Numéro de téléphone invalide/.test(r.faux[0]) && r.faux[1] === 0, 'numéro faux refusé : ' + r.faux[0]);
    eq(r.sansSource, ['Dis-nous comment tu as connu BoromBoutik.', 0], 'source obligatoire');
    eq(r.ok, [true, false, true], 'formats de numéro');
    eq(r.calls, [['rpc', 'tel_deja_utilise'], ['signUp', { sf_action: 'create', sf_commerce: 'Boutique Test', sf_nom: 'Awa', sf_tel: '+221 77 123 45 67', sf_source: 'tiktok' }], ['rpc', 'create_commerce_and_owner'], ['update', 'commerces', { telephone: '+221 77 123 45 67' }, 'c9']], 'numéro enregistré');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Inscription : un numéro déjà utilisé ne peut pas créer un 2e commerce', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => {
      const calls = [];
      supabaseClient = {
        auth: { signUp: async (o) => { calls.push(['signUp']); return { data: { session: { user: { id: 'u9' } } }, error: null }; }, signOut: async () => {} },
        rpc: async (fn, a) => { calls.push(['rpc', fn, a]); return fn === 'tel_deja_utilise' ? { data: true, error: null } : { error: null }; },
      };
      loadProfileAndCommerce = async () => {};
      document.getElementById('signup-commerce').value = 'Boutique 2'; document.getElementById('signup-nom').value = 'Awa';
      document.getElementById('signup-tel').value = '77 123 45 67'; document.getElementById('signup-source').value = 'tiktok';
      document.getElementById('signup-email').value = 'autre@exemple.com'; document.getElementById('signup-password').value = 'motdepasse1';
      document.getElementById('btnSignup').click(); await new Promise(r => setTimeout(r, 50));
      const bloque = [document.getElementById('loginError').textContent, calls.slice()];
      // Si la vérification ne répond pas (fonction absente), on laisse passer l'inscription
      supabaseClient.rpc = async (fn) => { calls.push(['rpc', fn]); return fn === 'tel_deja_utilise' ? { data: null, error: { message: 'function not found' } } : { error: null }; };
      supabaseClient.from = () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) });
      calls.length = 0; document.getElementById('btnSignup').click(); await new Promise(r => setTimeout(r, 80));
      return { bloque, passe: calls.map(c => c[0] + (c[1] ? ':' + c[1] : '')) }; })()`);
    expect(/déjà un compte/.test(r.bloque[0]), 'message : ' + r.bloque[0]);
    eq(r.bloque[1], [['rpc', 'tel_deja_utilise', { p_tel: '77 123 45 67' }]], 'aucun compte créé');
    eq(r.passe, ['rpc:tel_deja_utilise', 'signUp', 'rpc:create_commerce_and_owner'], 'vérification en panne = inscription normale');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Anti-robots : jeton envoyé, un seul envoi malgré les clics répétés, nouvel essai automatique si refusé', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => {
      let n = 0; const resets = [];
      let cb = null; window.turnstile = { render: (box, o) => { cb = o.callback; setTimeout(() => cb('tok-' + (++n)), 5); return 'w1'; }, reset: (w) => { resets.push(w); setTimeout(() => cb && cb('tok-' + (++n)), 5); } };
      const calls = [];
      supabaseClient = { auth: {
        signInWithPassword: async (o) => { calls.push(['login', o.options && o.options.captchaToken]); return { error: { message: 'captcha protection: request disallowed (captcha verification process failed)' } }; },
        resetPasswordForEmail: async (e, o) => { calls.push(['reset', o.captchaToken]); return { error: null }; },
        signUp: async (o) => { calls.push(['signup', o.options.captchaToken]); return { data: { session: null }, error: null }; }, signOut: async () => {} } };
      document.getElementById('login-email').value = 'a@b.c'; document.getElementById('login-password').value = 'motdepasse1';
      // Clics répétés (réseau lent) : une seule demande à la fois
      document.getElementById('btnLogin').click(); document.getElementById('btnLogin').click(); document.getElementById('btnLogin').click(); await new Promise(r => setTimeout(r, 150));
      const msg = document.getElementById('loginError').textContent;
      document.getElementById('forgot-email').value = 'a@b.c'; document.getElementById('btnForgotSend').click(); await new Promise(r => setTimeout(r, 80));
      return { calls, msg, resets: resets.length, box: !!document.getElementById('captchaBox') }; })()`);
    expect(r.box, 'zone anti-robot présente');
    expect(r.calls[0][0] === 'login' && /^tok-/.test(r.calls[0][1]), 'jeton envoyé à la connexion : ' + JSON.stringify(r.calls));
    expect(/anti-robot/.test(r.msg), 'message clair si la vérification échoue : ' + r.msg);
    const logins = r.calls.filter(c => c[0] === 'login');
    eq(logins.length, 2, 'trois clics = une seule connexion, réessayée une fois avec un jeton neuf');
    expect(logins[0][1] !== logins[1][1], 'le second essai utilise un nouveau jeton : ' + JSON.stringify(logins));
    expect(r.calls.some(c => c[0] === 'reset'), 'mot de passe oublié appelé : ' + JSON.stringify(r.calls));
    expect(r.resets >= 2, 'un nouveau jeton est redemandé après chaque essai');
    await p.close2();
  });

  await test('Bel qui agit : la carte « à confirmer » enregistre seulement après le clic', async () => {
    const p = await open(browser);
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none'; Object.assign(state, ${JSON.stringify(smartData())});
      state.invoices.forEach((i, k) => { i.id = 'f' + k; });
      state.invoices.push({ id: 'f99', num: 21, date: '2026-01-01', total: 4000, montantPaye: 0, client: 'Moussa Diop', clientId: 'c1', lignes: [] });
      const writes = [];
      state.db = { doc: (path) => ({ set: async (v) => writes.push(['set', path.split('/')[0], v]), update: async (v) => writes.push(['update', path, v]) }) };
      aiAskOk = true;
      aiHistory = [{ q: 'note', a: 'Voici 👇\\n[[DEPENSE|5 000|transport|Taxi marché]]\\n[[PAIEMENT|moussa diop|30000|Mobile Money]]\\n[[COMMANDE|Grossiste Ndiaye|120000|20000|Riz]]\\n[[PAIEMENT|Inconnu|1000|Espèces]]' }];
      aiRender();
      const cards = [...document.querySelectorAll('#aiAskAnswer .bel-act')].map(c => c.textContent.split(String.fromCharCode(8239)).join(' ').split(String.fromCharCode(160)).join(' ').trim());
      const avant = writes.length;
      const click = async (sel) => { document.querySelector(sel).click(); await new Promise(z => setTimeout(z, 30)); };
      await click('[data-belok="0:0"]'); await click('[data-belok="0:1"]'); await click('[data-belno="0:2"]');
      const ok3 = !!document.querySelector('[data-belok="0:3"]');
      const etat = aiHistory[0].acts;
      const n = writes.length; await click('[data-belno="0:0"]').catch(() => {}); 
      return { cards, avant, writes: writes.map(w => w[0] === 'set' ? [w[1], w[2].montant ?? w[2].montantCommande, w[2].categorie || w[2].mode || '', w[2].factureId || ''] : [w[1], w[2].montantPaye]), etat, ok3, pareil: writes.length === n,
        voix: belPlain(aiHistory[0].a) }; })()`);
    eq(r.avant, 0, 'rien enregistré avant le clic');
    expect(r.cards.length === 4 && /Dépense.*5 000.*Transport.*Taxi marché/.test(r.cards[0]), 'carte dépense : ' + r.cards[0]);
    expect(/Moussa Diop.*24 000/.test(r.cards[1]) && /ne doit que/.test(r.cards[1]), 'paiement plafonné à la dette : ' + r.cards[1]);
    expect(/introuvable/.test(r.cards[3]) && !r.ok3, 'client inconnu : pas de bouton Confirmer');
    eq(r.writes, [['depenses', 5000, 'Transport', ''], ['paiements', 4000, 'Mobile Money', 'f99'], ['factures/f99', 4000], ['paiements', 20000, 'Mobile Money', 'f10'], ['factures/f10', 25000]], 'enregistrements (plus ancienne facture d\'abord)');
    eq(r.etat, { 0: 'done', 1: 'done', 2: 'no' }, 'état des cartes');
    expect(r.pareil, 'pas de double enregistrement');
    expect(!r.voix.includes('[[') && r.voix.includes('opération à confirmer'), 'voix sans les lignes techniques');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Bel prévient tout seul : message du matin une fois par jour', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => { document.getElementById('loginOverlay').style.display = 'none'; Object.assign(state, ${JSON.stringify(smartData())});
      state.products[0].stock = 3;
      state.invoices.push({ num: 30, date: '2026-01-01', echeance: '2026-01-08', total: 9000, montantPaye: 1000, client: 'Awa Fall', clientId: 'c2', lignes: [] });
      try { localStorage.clear(); } catch (e) {}
      const vis = () => document.getElementById('belMorning').style.display;
      aiAskOk = false; belMorningRender(); const sansIA = vis();
      aiAskOk = true; belMorningRender(); const avec = vis(); const txt = document.getElementById('belMorningBody').textContent.split(String.fromCharCode(8239)).join(' ').split(String.fromCharCode(160)).join(' ');
      document.getElementById('belMorningOk').click(); belMorningRender(); const apres = vis();
      return { sansIA, avec, txt, apres }; })()`);
    eq([r.sansIA, r.avec, r.apres], ['none', '', 'none'], 'visible pour le compte Bel, caché après « Merci Bel »');
    expect(/Bonjour/.test(r.txt) && /Riz 25 kg/.test(r.txt) && /Awa Fall/.test(r.txt) && /8 000/.test(r.txt), 'contenu : ' + r.txt);
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Application Android : repérée, aucun paiement proposé, statut d\'abonnement visible', async () => {
    const p = await open(browser, { query: '?app=android' });
    const base = await p.app(`({ on: ANDROID_APP, cls: document.documentElement.classList.contains('android-app'), url: location.search, ro: ABO_RO_MSG })`);
    eq([base.on, base.cls, base.url], [true, true, ''], 'mode appli repéré, adresse nettoyée');
    expect(!/Renouvelle/.test(base.ro), 'message lecture seule neutre : ' + base.ro);
    const cfg = [{ cle: 'tarifs', valeur: { XOF: { m1: 5000, m3: 14000, m12: 50000 } } }, { cle: 'paiement', valeur: { wave: '77 000 00 00', whatsapp: '77 000 00 00' } }];
    await p.app(aboSetup({ commerce_id: 'c-test', actif_jusqua: plusJours(2) }, { cfg }));
    const r = await p.app(`(async () => { await aboLoad(); const b = document.getElementById('aboBody'), ban = document.getElementById('aboBanner');
      return { card: document.getElementById('aboCard').style.display, statut: !!b.querySelector('.abo-status'), prix: b.querySelectorAll('.abo-p').length, wave: b.textContent.includes('77 000 00 00'), paid: !!document.getElementById('aboPaid'), banner: ban.style.display, renouveler: !!ban.querySelector('[data-abogo]') }; })()`);
    eq(r, { card: '', statut: true, prix: 0, wave: false, paid: false, banner: '', renouveler: false }, 'abonnement dans l\'appli Android');
    await p.app(aboSetup(null, { cfg }));
    const sans = await p.app(`(async () => { await aboLoad(); return document.getElementById('aboCard').style.display; })()`);
    eq(sans, 'none', 'pas de carte (ni de prix) sans abonnement');
    eq(p.errors, [], 'erreurs');
    await p.close2();
    const w = await open(browser);
    const web = await w.app(`({ on: ANDROID_APP, cls: document.documentElement.classList.contains('android-app') })`);
    eq(web, { on: false, cls: false }, 'site web normal : pas de mode appli');
    await w.close2();
  });

  await test('Application Android : le bouton « retour » revient à l\'accueil', async () => {
    const p = await open(browser, { query: '?app=android' });
    const r = await p.app(`(async () => { document.getElementById('loginOverlay').style.display = 'none';
      const tab = (t) => document.querySelector('nav.tabs button[data-tab="' + t + '"]'), act = () => document.querySelector('nav.tabs button.active').dataset.tab;
      const wait = () => new Promise(z => setTimeout(z, 120));
      tab('produits').click(); tab('ventes').click(); const apres = [act(), history.state && history.state.sfTab, history.length];
      history.back(); await wait(); const retour = [act(), history.state && history.state.sfTab];
      tab('caisse').click(); tab('dashboard').click(); await wait(); const accueil = [act(), !!(history.state && history.state.sfTab)];
      return { apres, retour, accueil }; })()`);
    eq(r.apres.slice(0, 2), ['ventes', 'ventes'], 'onglet enregistré');
    eq(r.retour, ['dashboard', null], 'retour → accueil');
    eq(r.accueil, ['dashboard', false], 'clic sur Accueil');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Suppression de compte : bouton dans Paramètres, e-mail prêt, page publique', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => { state.currentUser = { id: 'u1', nom: 'Awa', role: 'proprietaire', email: 'awa@test.sn' }; state.commerce = { nom: 'Boutique Test' };
      const m = deleteAccountMail(); openLegal('suppression');
      return { btn: !!document.getElementById('btnDeleteAccount'), url: decodeURIComponent(m.url), page: document.getElementById('legalBody').textContent }; })()`);
    expect(r.btn, 'bouton présent');
    expect(r.url.startsWith('mailto:') && r.url.includes('awa@test.sn') && r.url.includes('Boutique Test') && r.url.includes('Propriétaire'), 'e-mail : ' + r.url);
    expect(/Ce qui est supprimé/.test(r.page) && /30 jours/.test(r.page), 'page « supprimer mon compte »');
    const pub = require('fs').readFileSync(path.join(ROOT, 'supprimer-compte.html'), 'utf8');
    expect(pub.includes('Ce qui est supprimé') && pub.includes('href="confidentialite.html"'), 'page publique supprimer-compte.html');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  // Sans abonnement : aucun blocage, mais le patron voit la carte « Mon abonnement » (tarifs + comment payer)
  await test('Abonnement : sans abonnement enregistré, rien ne change (aucun blocage)', async () => {
    const p = await open(browser);
    await p.app(aboSetup(null));
    const r = await p.app(`(async () => { await aboLoad(); const writes = [];
      state.db = { queueStock: async () => 0, doc: (path) => ({ set: async () => writes.push(path), update: async () => {} }), collection: (c) => ({ doc: (id) => ({ set: async () => writes.push(c + '/' + id) }) }) };
      document.querySelector('[data-tab="ventes"]').click(); invoiceLines = [{ ref: '', nom: 'Bonbons', qte: 2, prix: 50, unite: '', matched: false }]; renderInvoiceLines(); await finalizeInvoice();
      return { mode: aboStatus().mode, ro: aboReadOnly(), banner: document.getElementById('aboBanner').style.display, card: document.getElementById('aboCard').style.display,
        admin: document.querySelector('[data-tab="admin"]').style.display, saved: writes.filter(w => w.startsWith('factures/')).length }; })()`);
    eq(r, { mode: 'none', ro: false, banner: 'none', card: '', admin: 'none', saved: 1 }, 'boutique sans abonnement');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Mode simple pour tous : nouveaux en mode simple, habitués en mode complet, bascule', async () => {
    const p = await open(browser);
    await p.app(aboSetup(null));
    const r = await p.app(`(async () => {
      const vis = () => [...document.querySelectorAll('nav.tabs button[data-tab]')].filter(b => !b.dataset.platform && b.style.display !== 'none').map(b => b.dataset.tab).join(',');
      const sw = () => { const b = document.getElementById('modeSwitch'); return b && b.style.display !== 'none' ? b.textContent : ''; };
      aiAskOk = false; localStorage.removeItem('sf_mode:c-test');
      state.invoices = []; applyRoleVisibility(); const avant = vis();
      modeSimpleDecide(); const nouveau = [vis(), sw(), localStorage.getItem('sf_mode:c-test')];
      document.getElementById('modeSwitch').click(); const complet = [vis(), sw(), localStorage.getItem('sf_mode:c-test')];
      document.getElementById('modeSwitch').click(); const retour = vis();
      localStorage.removeItem('sf_mode:c-test'); state.invoices = Array.from({ length: 25 }, (_, i) => ({ id: 'f' + i })); modeSimpleDecide(); const habitue = [vis(), localStorage.getItem('sf_mode:c-test')];
      state.invoices = []; modeSimpleDecide(); const garde = vis();
      state.currentUser.role = 'caissier'; applyRoleVisibility(); const caissier = [vis(), sw()];
      return { avant, nouveau, complet, retour, habitue, garde, caissier }; })()`);
    const tous = 'dashboard,produits,scanner,inventaire,ventes,factures,documents,fournisseurs,clients,rapports,parametres,caisse,comptabilite,donnees';
    const simple = 'dashboard,produits,ventes,clients,parametres,caisse';
    eq(r, { avant: tous, nouveau: [simple, '🧩 Mode complet (tous les outils)', 'simple'], complet: [tous, '✨ Revenir au mode simple', 'complet'], retour: simple,
      habitue: [tous, 'complet'], garde: tous, caissier: ['dashboard,ventes,factures,documents,clients', ''] }, 'onglets visibles');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Abonnement : période de découverte (pas de prix avant 20 ventes, pour tous)', async () => {
    const p = await open(browser);
    const cfg = [{ cle: 'tarifs', valeur: { XOF: { m1: 5000, m3: 14000, m12: 50000 } } }, { cle: 'paiement', valeur: { wave: '77 000 00 00', whatsapp: '77 000 00 00' } }];
    const out = {};
    for (const [k, test, nb] of [['test_nouveau', true, 3], ['test_20ventes', true, 20], ['client_normal', false, 3]]) {
      await p.app(aboSetup(null, { cfg }));
      out[k] = await p.app(`(async () => { aiAskOk = ${test}; state.invoices = Array.from({ length: ${nb} }, (_, i) => ({ id: 'f' + i })); await aboLoad(); const b = document.getElementById('aboBody');
        return [b.textContent.includes('période de découverte'), b.querySelectorAll('.abo-p').length, b.textContent.includes('77 000 00 00')]; })()`);
    }
    eq(out, { test_nouveau: [true, 0, false], test_20ventes: [false, 3, true], client_normal: [true, 0, false] }, '[découverte, nb de prix, moyen de paiement]');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Abonnement : rappel avant la fin, délai de grâce, puis lecture seule', async () => {
    const p = await open(browser);
    const out = {};
    for (const [k, d] of [['actif', 20], ['bientot', 3], ['grace', -2], ['lecture', -5]]) {
      await p.app(aboSetup({ commerce_id: 'c-test', actif_jusqua: plusJours(d), essai: false }));
      out[k] = await p.app(`(async () => { await aboLoad(); return [aboStatus().mode, aboReadOnly(), document.getElementById('aboBanner').style.display === 'none' ? '' : document.getElementById('aboBanner').className.replace('abo-banner', '').trim()]; })()`);
    }
    eq(out, { actif: ['actif', false, ''], bientot: ['bientot', false, 'warn'], grace: ['grace', false, 'bad'], lecture: ['lecture', true, 'bad'] }, '[état, lecture seule, bandeau]');
    // En lecture seule : la vente est refusée et rien n'est écrit, même en appelant la base directement
    const r = await p.app(`(async () => { const writes = [];
      document.querySelector('[data-tab="ventes"]').click(); invoiceLines = [{ ref: '', nom: 'Bonbons', qte: 2, prix: 50, unite: '', matched: false }]; renderInvoiceLines();
      state.db = { queueStock: async () => 0, doc: (path) => ({ set: async () => writes.push(path) }), collection: (c) => ({ doc: (id) => ({ set: async () => writes.push(c + '/' + id) }) }) };
      await finalizeInvoice();
      return { writes: writes.length, onParams: document.getElementById('panel-parametres').classList.contains('active'), card: document.getElementById('aboCard').style.display }; })()`);
    eq(r, { writes: 0, onParams: true, card: '' }, 'vente bloquée et redirection vers « Mon abonnement »');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Mon abonnement : tarifs, économie sur 12 mois, comment payer', async () => {
    const p = await open(browser);
    await p.app(aboSetup({ commerce_id: 'c-test', actif_jusqua: plusJours(10) }, { cfg: [{ cle: 'tarifs', valeur: { XOF: { m1: 5000, m3: 14000, m12: 50000 } } }, { cle: 'paiement', valeur: { wave: '77 000 00 00', whatsapp: '77 000 00 00' } }] }));
    const r = await p.app(`(async () => { await aboLoad(); const b = document.getElementById('aboBody'); return { prix: [...b.querySelectorAll('.abo-p b')].map(x => x.textContent), eco: [...b.querySelectorAll('.abo-p em')].map(x => x.textContent), wave: b.textContent.includes('77 000 00 00'), paid: !!document.getElementById('aboPaid') }; })()`);
    eq(r.prix.map(x => x.replace(/\D/g, '')), ['5000', '14000', '50000'], 'prix');
    expect(r.eco.length === 2 && /1\s?000/.test(r.eco[0]) && /10\s?000/.test(r.eco[1]), 'économies : ' + JSON.stringify(r.eco));
    eq([r.wave, r.paid], [true, true], 'numéro Wave et bouton « J\'ai payé »');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Prix par lot : 3 cubes pour 100 F (pour tous)', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => {
      state.products = [{ id: 'm', ref: 'MAG', nom: 'Bouillon Maggi', prixAchat: 45, prixVente: 50, stock: 500, unite: 'cube', lotQte: 3, lotPrix: 100 }];
      document.getElementById('f-remise').value = '';
      const L = (q) => [{ ref: 'MAG', nom: 'Bouillon Maggi', qte: q, prix: 50, unite: 'cube', matched: true }];
      window.BB_TEST = true;
      const on = [1, 3, 4, 7].map(q => computeTotals(L(q)).total);
      const autrePrix = computeTotals([{ ref: 'MAG', nom: 'Bouillon Maggi', qte: 3, prix: 45, matched: true }]).total;
      window.BB_TEST = false;
      const off = computeTotals(L(3)).total;
      return { on, autrePrix, off }; })()`);
    eq(r.on, [50, 100, 150, 250], 'totaux 1, 3, 4, 7 cubes');
    eq(r.autrePrix, 135, 'pas de lot si le vendeur a changé le prix');
    eq(r.off, 100, 'ouvert aussi hors compte de test');
    eq(p.errors, [], 'erreurs');
  });

  await test('Accueil : un produit sans prix de vente ne rend pas le bénéfice négatif', async () => {
    const p = await open(browser);
    const r = await p.app(`(() => {
      state.products = [{ id: 'a', nom: 'Riz 25 kg', prixAchat: 15000, prixVente: 16500, stock: 10 }, { id: 'b', nom: 'Huile 20 L', prixAchat: 21000, prixVente: null, stock: 2 }];
      const g = computeGlobals(); heroSansPrixRender(g.sansPrix);
      const w = document.getElementById('heroSansPrix');
      return { b: g.beneficePotentiel, n: g.sansPrix.length, txt: w && w.style.display !== 'none' ? w.textContent : '' }; })()`);
    eq([r.b, r.n], [15000, 1], 'bénéfice compté sur les produits avec prix seulement');
    expect(/Huile 20 L/.test(r.txt), 'alerte affichée : ' + r.txt);
    const r2 = await p.app(`(() => {
      state.products = [{ id: 'c', nom: 'Sucre 50 kg', prixAchat: 275000, prixVente: 31625, stock: 1 }];
      const g = computeGlobals(); heroSansPrixRender(g.sansPrix, g.perte);
      document.getElementById('p-prixachat').value = '125000'; document.getElementById('p-prixvente').value = '14375';
      document.getElementById('p-stock').value = '10'; document.getElementById('p-unite').value = 'sac';
      document.getElementById('p-prixachat').dispatchEvent(new Event('input'));
      return { w: document.getElementById('heroSansPrix').textContent, h: document.getElementById('p-achat-hint').textContent }; })()`);
    expect(/Sucre 50 kg/.test(r2.w) && /TOTAL/.test(r2.w), 'alerte perte : ' + r2.w);
    expect(/1250000/.test(r2.h.replace(/\s/g, ''))  && /TOTAL/.test(r2.h), 'aide prix d\'achat : ' + r2.h);
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await test('Page Admin : visible pour l\'admin seulement, +1 mois enregistre le paiement', async () => {
    const p = await open(browser, { viewport: { width: 1280, height: 900 } });
    const boutiques = [{ commerce_id: 'c1', nom: 'Boutique Siradji', devise: 'XOF', telephone: '77 1', proprietaire: 'Siradji', email: 's@x', nb_factures: 120, derniere_vente: day(0), actif_jusqua: null, essai: false },
      { commerce_id: 'c2', nom: 'Chez Moussa', devise: 'GNF', telephone: '', proprietaire: 'Moussa', email: 'm@x', nb_factures: 3, derniere_vente: day(1), actif_jusqua: plusJours(2), essai: true }];
    await p.app(aboSetup(null, { admin: true, boutiques, cfg: [{ cle: 'tarifs', valeur: { XOF: { m1: 5000 } } }] }));
    const r = await p.app(`(async () => { await aboLoad();
      const tab = document.querySelector('[data-tab="admin"]'); const vis = tab.style.display; tab.click(); await new Promise(r => setTimeout(r, 50));
      const rows = [...document.querySelectorAll('.adm-row')].map(x => x.querySelector('.adm-id b').textContent);
      const relancer = document.querySelector('[data-adf="relancer"]').textContent;
      const row = document.querySelector('.adm-row[data-adr="c1"]'); row.querySelector('[data-adadd="1"]').click();
      const montant = row.querySelector('[data-adm-montant]').value; row.querySelector('[data-adm-ref]').value = 'TX42';
      row.querySelector('[data-adok="1"]').click(); await new Promise(r => setTimeout(r, 100));
      const call = window.__calls.find(c => c[0] === 'admin_prolonger');
      return { vis, rows, relancer, montant, call: call && [call[1].p_commerce, call[1].p_mois, call[1].p_montant, call[1].p_moyen, call[1].p_reference] }; })()`);
    eq(r.vis, '', 'onglet Admin visible');
    expect(r.rows.length === 2 && /\(1\)/.test(r.relancer), 'boutiques à relancer : ' + r.relancer);
    eq(r.montant, '5000', 'montant pré-rempli avec le tarif');
    eq(r.call, ['c1', 1, 5000, 'Wave', 'TX42'], 'paiement envoyé à la base');
    eq(p.errors, [], 'erreurs');
    await p.close2();
  });

  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  const ko = results.filter((r) => !r[0]);
  console.log('\n' + (ko.length ? '✗ ' + ko.length + ' test(s) en échec sur ' + results.length : '✓ Les ' + results.length + ' tests sont réussis'));
  process.exit(ko.length ? 1 : 0);
})().catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
