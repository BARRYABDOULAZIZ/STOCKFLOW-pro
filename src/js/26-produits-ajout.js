  // ================= Produits: add / restock / edit =================
  let editingStock = 0; // stock affiché à l'ouverture du formulaire de modification
  let editingId = null; // null = mode ajout/réappro ; sinon = id du produit en cours de modification

  // Référence déjà connue : on remplit le formulaire avec la fiche du produit (réapprovisionnement),
  // pour ne pas avoir à tout retaper et pour ne pas écraser les prix par 0.
  let autofilledRef = null;
  const AUTOFILL_FIELDS = [
    ['p-nom', p => p.nom, ''], ['p-barcode', p => p.codeBarre, ''], ['p-fournisseur', p => p.fournisseur, ''],
    ['p-categorie', p => p.categorie, ''], ['p-emplacement', p => p.emplacement, ''], ['p-unite', p => p.unite, ''],
    ['p-prixachat', p => p.prixAchat, '0'], ['p-prixvente', p => p.prixVente, '0'], ['p-seuil', p => p.seuil, '5'],
    ['p-expiration', p => expDate(p), ''], ['p-lotqte', p => p.lotQte || '', ''], ['p-lotprix', p => p.lotPrix || '', ''],
  ];
  document.getElementById('p-ref').addEventListener('input', e => {
    if (editingId) return; // en mode édition, on ne bascule pas en mode réappro
    const ref = e.target.value.trim();
    const existing = ref ? state.products.find(p => p.ref === ref) : null;
    const lbl = document.getElementById('lbl-stock');
    const hint = document.getElementById('restockHint');
    const btn = document.getElementById('btnAddProduct');
    if (existing) {
      if (autofilledRef !== existing.ref) {
        AUTOFILL_FIELDS.forEach(([id, get]) => { const v = get(existing); document.getElementById(id).value = (v === undefined || v === null) ? '' : v; });
        document.getElementById('p-stock').value = '';
        autofilledRef = existing.ref;
      }
      lbl.textContent = 'Quantité à ajouter au stock';
      hint.style.display = 'block';
      hint.style.color = '';
      hint.textContent = `Référence existante : ${existing.nom} — stock actuel ${existing.stock} ${existing.unite || 'unité'}. Les informations du produit sont remplies : écris seulement la quantité à ajouter (tu peux aussi corriger un prix).`;
      btn.textContent = 'Réapprovisionner ce produit';
    } else {
      if (autofilledRef) {   // on a quitté une référence connue : on vide ce qui avait été rempli automatiquement
        AUTOFILL_FIELDS.forEach(([id, , empty]) => { document.getElementById(id).value = empty; });
        document.getElementById('p-stock').value = '0';
        autofilledRef = null;
      }
      lbl.textContent = pfSimpleOn() ? '🔢 ' + tr('Tu en as combien ?') : 'Quantité en stock';
      hint.style.display = 'none';
      btn.textContent = 'Ajouter au catalogue';
    }
  });

  function startEditProduct(id) {
    const p = state.products.find(x => x.id === id);
    if (!p) return;
    editingId = id;
    editingStock = Number(p.stock) || 0;
    document.getElementById('p-ref').value = p.ref || '';
    document.getElementById('p-nom').value = p.nom || '';
    document.getElementById('p-barcode').value = p.codeBarre || '';
    document.getElementById('p-fournisseur').value = p.fournisseur || '';
    document.getElementById('p-categorie').value = p.categorie || '';
    document.getElementById('p-emplacement').value = p.emplacement || '';
    document.getElementById('p-stock').value = p.stock ?? 0;
    document.getElementById('p-unite').value = p.unite || '';
    document.getElementById('p-prixachat').value = p.prixAchat ?? 0;
    document.getElementById('p-prixvente').value = p.prixVente ?? 0;
    document.getElementById('p-seuil').value = p.seuil ?? 0;
    document.getElementById('p-expiration').value = expDate(p);
    document.getElementById('p-lotqte').value = p.lotQte || ''; document.getElementById('p-lotprix').value = p.lotPrix || '';

    document.getElementById('lbl-stock').textContent = 'Quantité en stock (valeur exacte)';
    document.getElementById('restockHint').style.display = 'block';
    document.getElementById('restockHint').style.color = 'var(--brick)';
    document.getElementById('restockHint').textContent = `Modification de "${p.nom}" — tous les champs seront remplacés par ce que tu saisis ici (le stock n'est pas additionné, c'est la valeur exacte).`;
    document.getElementById('btnAddProduct').textContent = 'Enregistrer les modifications';
    document.getElementById('btnCancelEdit').style.display = 'inline-block';

    const formCard = document.getElementById('p-ref').closest('.card') || document.querySelector('.card');
    formCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    try { pfMoreOpenIfFilled(); } catch (e) {}
    achatHint();
  }

  function resetProductForm() {
    try { suggAuto = null; suggStockNom = null; } catch (e) {}
    try { pfShowBlock([]); } catch (e) {}
    editingId = null;
    autofilledRef = null;
    ['p-ref','p-nom','p-barcode','p-fournisseur','p-categorie','p-emplacement','p-unite','p-expiration','p-lotqte','p-lotprix'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('p-stock').value = '0';
    document.getElementById('p-prixachat').value = '0';
    document.getElementById('p-prixvente').value = '0';
    document.getElementById('p-seuil').value = '5';
    if (pfSimpleOn()) ['p-stock', 'p-prixachat', 'p-prixvente'].forEach(id => { document.getElementById(id).value = ''; });
    try { pfCartonReset(); } catch (e) {}
    document.getElementById('lbl-stock').textContent = pfSimpleOn() ? '🔢 ' + tr('Tu en as combien ?') : 'Quantité en stock';
    document.getElementById('restockHint').style.display = 'none';
    document.getElementById('btnAddProduct').textContent = 'Ajouter au catalogue';
    document.getElementById('btnCancelEdit').style.display = 'none';
    achatHint();
  }

  // Sous le prix d'achat : « = 12 500 pour 1 sac · 10 × 12 500 = 125 000 payés », et alerte si plus cher que le prix de vente
  // (erreur fréquente : taper le prix TOTAL de la facture au lieu du prix d'une seule unité)
  function achatHint() {
    const inp = document.getElementById('p-prixachat'); if (!inp) return;
    let h = document.getElementById('p-achat-hint');
    if (!h) { h = document.createElement('div'); h.id = 'p-achat-hint'; h.className = 'achat-hint'; inp.insertAdjacentElement('afterend', h); }
    const pa = Number(inp.value) || 0, pv = Number(document.getElementById('p-prixvente').value) || 0;
    const q = Number(document.getElementById('p-stock').value) || 0, u = escapeHtml((document.getElementById('p-unite').value || '').trim() || tr('unité'));
    if (!pa) { h.style.display = 'none'; return; }
    let t = '= ' + euros(pa) + ' ' + tr('pour 1') + ' ' + u;
    if (q > 0) t += ' · ' + q + ' × ' + euros(pa).replace(/\s\S+$/, '') + ' = <b>' + euros(q * pa) + '</b>';
    if (pv > 0 && pa > pv) t += '<div class="achat-warn">⚠️ ' + tr("Plus cher que le prix de vente ! As-tu tapé le prix TOTAL au lieu du prix d'une seule unité ?") + '</div>';
    h.innerHTML = t; h.style.display = '';
  }
  ['p-prixachat', 'p-prixvente', 'p-stock', 'p-unite', 'p-ref', 'p-nom'].forEach(id => { const el = document.getElementById(id); if (el) { el.addEventListener('input', achatHint); el.addEventListener('change', achatHint); } });

  document.getElementById('btnCancelEdit').addEventListener('click', resetProductForm);

  document.getElementById('btnAddProduct').addEventListener('click', async () => {
    let ref = document.getElementById('p-ref').value.trim();
    const nom = document.getElementById('p-nom').value.trim();
    // Formulaire simplifié : pas de référence à taper. Même nom qu'un produit déjà en stock = réapprovisionnement, sinon référence créée toute seule
    if (!ref && nom && !editingId && pfSimpleOn()) {
      const same = state.products.find(p => String(p.nom || '').trim().toLowerCase() === nom.toLowerCase());
      ref = same ? same.ref : suggRef(nom);
    }
    const codeBarre = document.getElementById('p-barcode').value.trim();
    const fournisseur = document.getElementById('p-fournisseur').value.trim();
    const categorie = document.getElementById('p-categorie').value.trim();
    const emplacement = document.getElementById('p-emplacement').value.trim();
    const stockInput = Number(document.getElementById('p-stock').value) || 0;
    const unite = document.getElementById('p-unite').value.trim() || 'unité';
    const prixAchat = Number(document.getElementById('p-prixachat').value) || 0;
    const prixVente = Number(document.getElementById('p-prixvente').value) || 0;
    const seuil = Number(document.getElementById('p-seuil').value) || 0;
    // Date d'expiration : envoyée seulement quand la fonction est ouverte (sinon la colonne n'existe peut-être pas encore dans la base)
    const expVal = expOn() ? (document.getElementById('p-expiration').value || '') : '';

    if (!ref) { toast('La référence est obligatoire.'); return; }
    if (!nom) { toast('Le nom est obligatoire.'); return; }
    if (!state.db) { toast('Connexion non disponible — réessaie dans un instant.'); return; }

    // 🏷️ Prix par lot (en test) : vide = pas de lot ; sinon au moins 2 pièces et moins cher qu'à la pièce
    let lotVals = null;
    if (lotOn()) {
      const lqs = document.getElementById('p-lotqte').value.trim(), lps = document.getElementById('p-lotprix').value.trim();
      if (lqs === '' && lps === '') lotVals = { lotQte: null, lotPrix: null };
      else {
        const lq = Math.floor(Number(lqs) || 0), lp = Math.round(Number(lps) || 0);
        if (lq < 2 || !(lp > 0)) { pfShowBlock(['🏷️ ' + tr('Prix par lot incomplet') + ' : ' + tr('ex. 3 pour 100')], lq < 2 ? 'p-lotqte' : 'p-lotprix'); return; }
        if (prixVente > 0 && lp >= lq * prixVente) { pfShowBlock(['🏷️ ' + tr('Le prix du lot doit être moins cher') + ' : ' + lq + ' × ' + euros(prixVente) + ' = ' + euros(lq * prixVente)], 'p-lotprix'); return; }
        lotVals = { lotQte: lq, lotPrix: lp };
      }
    }

    // Nouveau produit : la quantité est obligatoire (en test sur le compte de test, 05/12/2026)
    if (pfQteOn() && !editingId && !state.products.find(p => p.ref === ref)) {
      const sv = String(document.getElementById('p-stock').value || '').trim();
      if (sv === '' || !(Number(sv.replace(',', '.')) > 0)) { pfShowBlock(['🔢 ' + tr('Il manque la quantité') + ' : ' + tr('tu en as combien ?')], 'p-stock'); return; }
    }

    // Contrôle anti-erreur (test) : erreur manifeste = bloqué ; cas douteux = confirmation
    if (pfCheckOn()) {
      let fin = { stock: stockInput, prixAchat, prixVente };
      if (!editingId) {
        const ex = state.products.find(p => p.ref === ref);
        if (ex) fin = {
          stock: (Number(ex.stock) || 0) + stockInput,
          prixAchat: document.getElementById('p-prixachat').value !== '' ? prixAchat : Number(ex.prixAchat) || 0,
          prixVente: document.getElementById('p-prixvente').value !== '' ? prixVente : Number(ex.prixVente) || 0,
        };
      }
      const pb = pfProblems(fin, unite);
      if (pb.block.length) { pfShowBlock(pb.block, pb.field); return; }
      pfShowBlock([]);
      if (pb.warn.length && !confirm('⚠️ ' + nom + '\n\n' + pb.warn.join('\n\n') + '\n\n' + tr("OK = c'est juste, enregistrer\nAnnuler = je corrige"))) return;
    }

    try {
      if (editingId) {
        // Mode édition : remplace tous les champs, y compris le stock en valeur exacte.
        // Le stock n'est jamais écrasé : on applique seulement la différence avec ce qui était affiché,
        // pour ne pas effacer une vente faite pendant que le formulaire était ouvert.
        await state.db.doc('produits/' + editingId).update({ ref, nom, codeBarre, fournisseur, categorie, emplacement, unite, prixAchat, prixVente, seuil, ...(expOn() ? { dateExpiration: expVal || null } : {}), ...(lotVals || {}) });
        const dStock = stockInput - editingStock;
        if (dStock !== 0) {
          const ed = state.products.find(x => x.id === editingId) || {};
          try {
            const nv = await adjustStock(editingId, dStock);
            logMovement({ productId: editingId, ref, nom, quantite: Math.abs(dStock), ancienStock: nv - dStock, nouveauStock: nv, unite: unite || ed.unite || 'unité', source: 'manuel', note: 'Modification de la fiche produit' }).catch(() => {});
          } catch (e) { console.error(e); toast(`"${nom}" mis à jour, mais le stock n'a pas pu être corrigé (stock insuffisant ?).`); resetProductForm(); return; }
        }
        toast(`"${nom}" mis à jour.`);
        resetProductForm();
        return;
      }

      const existing = state.products.find(p => p.ref === ref);
      if (existing) {
        const updates = {};
        if (unite && unite !== existing.unite) updates.unite = unite;
        if (document.getElementById('p-prixachat').value !== '' && prixAchat !== existing.prixAchat) updates.prixAchat = prixAchat;
        if (document.getElementById('p-prixvente').value !== '' && prixVente !== existing.prixVente) updates.prixVente = prixVente;
        if (document.getElementById('p-seuil').value !== '' && seuil !== existing.seuil) updates.seuil = seuil;
        if (codeBarre && codeBarre !== existing.codeBarre) updates.codeBarre = codeBarre;
        if (fournisseur && fournisseur !== existing.fournisseur) updates.fournisseur = fournisseur;
        if (categorie && categorie !== existing.categorie) updates.categorie = categorie;
        if (emplacement && emplacement !== existing.emplacement) updates.emplacement = emplacement;
        // Réappro avec une date : on garde la date la plus proche tant qu'il reste de l'ancien stock (ce sont ces articles qui expirent en premier)
        if (expVal && expVal !== expDate(existing)) {
          const old = expDate(existing);
          if (!old || !(Number(existing.stock) > 0) || expVal < old) updates.dateExpiration = expVal;
          else toast(`Date d'expiration gardée au ${expFmt(existing)} : l'ancien stock expire avant le nouveau.`);
        }
        if (lotVals && lotVals.lotQte && (lotVals.lotQte !== Number(existing.lotQte) || lotVals.lotPrix !== Number(existing.lotPrix))) Object.assign(updates, lotVals);
        if (Object.keys(updates).length) await state.db.doc('produits/' + existing.id).update(updates);
        // Réappro : ajout atomique côté base (une vente en même temps n'est jamais effacée)
        let newStock = Number(existing.stock) || 0;
        if (stockInput !== 0) {
          newStock = await adjustStock(existing.id, stockInput);
          logMovement({ productId: existing.id, ref: existing.ref, nom: existing.nom, quantite: stockInput, ancienStock: newStock - stockInput, nouveauStock: newStock, unite: updates.unite || existing.unite || 'unité', source: 'manuel' }).catch(() => {});
        }
        toast(`Stock mis à jour : ${existing.nom} — ${newStock - stockInput} + ${stockInput} = ${newStock} ${updates.unite || existing.unite || 'unité'}.`);
      } else {
        if (state.products.length >= 3000) toast("Catalogue proche de 3000 références — pense à archiver les articles inactifs.");
        const id = 'p-' + ref.toLowerCase().replace(/[^a-z0-9_.-]/g, '-').slice(0, 60) + '-' + Date.now().toString(36);
        await state.db.doc('produits/' + id).set({ ref, nom, codeBarre, fournisseur, categorie, emplacement, stock: stockInput, unite, prixAchat, prixVente, seuil, ...(expVal ? { dateExpiration: expVal } : {}), ...(lotVals && lotVals.lotQte ? lotVals : {}), createdAt: Date.now() });
        if (pfConfOn()) { resetProductForm(); pfConfirmAjout({ nom, stock: stockInput, unite, prixVente }); return; }
        toast('Produit ajouté au catalogue.');
      }
      resetProductForm();
    } catch (err) {
      console.error(err);
      toast("Erreur lors de l'opération.");
    }
  });




  // ================= Contrôle anti-erreur à l'ajout / la modification (pour tous depuis le 29/11/2026) =================
  // Erreurs manifestes (bloquées) : pas de prix de vente, vente à perte, vente > 5 × l'achat, stock d'un produit > 20 millions FCFA.
  // Cas douteux (à confirmer) : vente entre 2 et 5 × l'achat, stock d'un produit entre 5 et 20 millions FCFA.
  // Les seuils sont en FCFA et convertis pour les autres monnaies (valeurs approchées).
  const PF_RATE = { XOF: 1, GNF: 14.3, GMD: 0.12, MRU: 0.066 };
  function pfCheckOn() { return true; }
  function pfQteOn() { return !!window.BB_TEST; }   // quantité obligatoire pour un nouveau produit : en test   // ouvert à tous les commerçants (29/11/2026)
  function pfRate() { try { return PF_RATE[curCode()] || 1; } catch (e) { return 1; } }
  function pfNb(n) { return Math.round(Number(n) || 0).toLocaleString('fr-FR'); }
  function pfProblems(p, unite) {
    const a = Number(p.prixAchat) || 0, v = Number(p.prixVente) || 0, s = Number(p.stock) || 0, r = pfRate();
    const u = String(unite || p.unite || '').trim() || tr('pièce');
    const block = [], warn = []; let field = null;
    if (!(v > 0)) { block.push('🏷️ ' + tr('Il manque le prix de vente') + ' : ' + tr('combien tu vends 1') + ' ' + u + ' ?'); field = field || 'p-prixvente'; }
    else if (a > 0 && a > v) { block.push('🔴 ' + tr('Tu vendrais à perte') + ' : ' + tr('acheté') + ' ' + euros(a) + ', ' + tr('vendu') + ' ' + euros(v) + '. ' + tr('Les 2 prix doivent être pour 1') + ' ' + u + ' (' + tr('pas le prix du carton ou du sac') + ').'); field = field || 'p-prixachat'; }
    else if (a > 0 && v > 5 * a) { block.push('🔴 ' + tr('Prix impossible') + ' : ' + tr('acheté') + ' ' + euros(a) + ', ' + tr('vendu') + ' ' + euros(v) + ' (' + Math.round(v / a) + ' ' + tr('fois plus cher') + '). ' + tr("Tu as sûrement mélangé le prix d'un carton et celui d'une pièce.")); field = field || 'p-prixvente'; }
    else if (a > 0 && v > 2 * a) warn.push('📈 ' + tr('Tu le vends') + ' ' + (Math.round(v / a * 10) / 10).toLocaleString('fr-FR') + ' ' + tr("fois le prix d'achat") + ' (' + euros(a) + ' → ' + euros(v) + '). ' + tr('Les 2 prix sont bien pour 1') + ' ' + u + ' ?');
    const val = s * (a > 0 ? a : v);
    if (val > 20e6 * r) { block.push('🔴 ' + tr('Quantité à vérifier') + ' : ' + pfNb(s) + ' ' + u + ' × ' + euros(a > 0 ? a : v) + ' = ' + euros(val) + '. ' + tr("C'est beaucoup trop pour un seul produit.")); field = field || 'p-stock'; }
    else if (val > 5e6 * r) warn.push('📦 ' + tr('Ce produit représente') + ' ' + euros(val) + ' ' + tr('de stock') + ' (' + pfNb(s) + ' ' + u + '). ' + tr("C'est bien ça ?"));
    return { block, warn, field };
  }
  function pfShowBlock(msgs, field) {
    let box = document.getElementById('pfBlockBox');
    const btn = document.getElementById('btnAddProduct');
    if (!msgs || !msgs.length) { if (box) box.style.display = 'none'; return; }
    if (!box) { if (!btn) return; box = document.createElement('div'); box.id = 'pfBlockBox'; box.className = 'achat-warn'; box.style.margin = '10px 0'; (btn.parentElement || btn).insertAdjacentElement('beforebegin', box); }   // au-dessus de la rangée de boutons (pleine largeur)
    box.innerHTML = '<b>✋ ' + escapeHtml(tr('Impossible d\'enregistrer : corrige d\'abord')) + '</b>' + msgs.map(m => '<div style="margin-top:6px">' + escapeHtml(m) + '</div>').join('');
    box.style.display = '';
    toast(tr('Corrige l\'erreur avant d\'enregistrer.'));
    const f = field && document.getElementById(field);
    if (f) { try { f.focus(); f.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {} }
  }
  // Produits déjà enregistrés avec une erreur manifeste (carte de l'Accueil) — hors « sans prix » et « perte », déjà signalés
  function pfBadProducts() {
    if (!pfCheckOn()) return { fou: [], gros: [] };
    const r = pfRate(), fou = [], gros = [];
    (state.products || []).forEach(p => {
      const a = Number(p.prixAchat) || 0, v = Number(p.prixVente) || 0, s = Number(p.stock) || 0;
      if (a > 0 && v > 5 * a) fou.push(p);
      if (s * (a > 0 ? a : v) > 20e6 * r) gros.push(p);
    });
    return { fou, gros };
  }

  // ================= Formulaire « Ajouter un produit » simplifié (pour tous) =================
  // 4 questions visibles (produit, combien, achat, vente) ; tout le reste rangé dans « ➕ Plus de détails ».
  function pfSimpleOn() { return true; }   // ouvert à tous les commerçants (26/11/2026)
  function pfSimpleApply() {
    if (!pfSimpleOn() || document.getElementById('pfMore')) return;
    const card = document.getElementById('p-nom').closest('.card'); if (!card) return;
    const box = (id) => { const el = document.getElementById(id); return el ? el.closest('.field-grid > div') : null; };
    const grids = card.querySelectorAll('.field-grid');
    // Nouvelle grille « essentiel » : nom, quantité, prix d'achat, prix de vente
    const main = document.createElement('div'); main.className = 'field-grid pf-main';
    ['p-nom', 'p-stock'].forEach(id => { const b = box(id); if (b) main.appendChild(b); });
    // Date d'expiration sur la même ligne que « Tu en as combien ? »
    const expB = document.getElementById('p-exp-box'); if (expB) main.appendChild(expB);
    ['p-prixachat', 'p-prixvente'].forEach(id => { const b = box(id); if (b) main.appendChild(b); });
    grids[0].before(main);
    // Le reste dans un bloc repliable
    const more = document.createElement('details'); more.id = 'pfMore'; more.className = 'pf-more';
    more.innerHTML = '<summary>➕ ' + tr('Plus de détails') + ' <span class="muted">(' + tr('code-barres, catégorie, unité, fournisseur…') + ')</span></summary>';
    const rest = document.createElement('div'); rest.className = 'field-grid';
    ['p-barcode', 'p-unite', 'p-categorie', 'p-fournisseur', 'p-emplacement', 'p-seuil', 'p-lotqte', 'p-ref'].forEach(id => { const b = box(id); if (b) rest.appendChild(b); });
    more.appendChild(rest); main.after(more);
    grids.forEach(g => { if (!g.children.length) g.remove(); });
    // Questions simples + exemples
    const lab = (id, t) => { const el = document.getElementById(id); const l = el && el.closest('div').querySelector('label'); if (l) l.innerHTML = t; };
    lab('p-nom', '📦 ' + tr("C'est quoi le produit ?"));
    lab('p-stock', '🔢 ' + tr('Tu en as combien ?'));
    lab('p-prixachat', '💰 ' + tr("Tu l'achètes à combien ?") + ' <span class="muted pf-u">(' + tr('1 pièce') + ')</span>');
    lab('p-prixvente', '🏷️ ' + tr('Tu le vends à combien ?') + ' <span class="muted pf-u">(' + tr('1 pièce') + ')</span>');
    { const l = document.querySelector('#p-exp-box label'); if (l) l.innerHTML = '📅 ' + tr("Date d'expiration") + ' <span class="muted pf-u">(' + tr('facultatif') + ')</span>'; }
    const ph = (id, t) => { const el = document.getElementById(id); if (el) el.placeholder = t; };
    ph('p-nom', tr('Ex. : Riz 25 kg, huile 1 L, savon…'));
    ['p-stock', 'p-prixachat', 'p-prixvente'].forEach(id => { const el = document.getElementById(id); if (el && el.value === '0') el.value = ''; });
    ph('p-stock', tr('Ex. : 10')); ph('p-prixachat', tr('Ex. : 12 000')); ph('p-prixvente', tr('Ex. : 14 000'));
    const r = document.getElementById('p-ref'); if (r) r.placeholder = tr('Créée toute seule si tu la laisses vide');
    const h = card.querySelector('.hint-text'); if (h && !h.id) h.style.display = 'none';
    const btn = document.getElementById('btnAddProduct'); if (btn) btn.classList.add('pf-big');
    const h2 = card.querySelector('.row-head h2'); if (h2) h2.textContent = '➕ ' + tr('Ajouter un produit');
    const nb = box('p-nom'); if (nb) nb.style.gridColumn = '1 / -1';
    // En modification : on ouvre « Plus de détails » s'il y a quelque chose dedans
  }
  function pfMoreOpenIfFilled() {
    const more = document.getElementById('pfMore'); if (!more) return;
    const filled = ['p-barcode', 'p-categorie', 'p-fournisseur', 'p-emplacement'].some(id => { const el = document.getElementById(id); return el && el.value.trim(); });
    if (filled) more.open = true;
  }

  // Appliqué dès l'ouverture de l'appli, pour tout le monde
  try { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { pfSimpleApply(); pfCartonApply(); } catch (e) { console.error(e); } }); else { pfSimpleApply(); pfCartonApply(); } } catch (e) { console.error(e); }

  // ===== « Acheté en carton / boîte » (pour tous) =====
  // Ex. Ousmane : 1 boîte de Nescafé = 150 sachets, vendus 50 F le sachet.
  // Le commerçant tape cartons × pièces × prix du carton → l'appli remplit « Tu en as combien ? » (en pièces) et le prix d'achat d'1 pièce.
  function pfCartonApply() {
    if (document.getElementById('pfCarton')) return;
    const main = document.querySelector('.pf-main'); if (!main) return;
    const d = document.createElement('details'); d.id = 'pfCarton'; d.className = 'pf-more pf-carton';
    d.innerHTML = '<summary>📦 ' + tr('Tu l\'achètes en carton / boîte ?') + ' <span class="muted">(' + tr('vendu au sachet, à la pièce') + ')</span></summary>'
      + '<div class="field-grid pf-cgrid">'
      + '<div><label>' + tr('Combien de cartons ?') + '</label><input id="pfcN" type="number" min="0" step="any" inputmode="decimal" placeholder="' + tr('Ex. : 2') + '"></div>'
      + '<div><label>' + tr('Pièces dans 1 carton') + '</label><input id="pfcP" type="number" min="1" step="1" inputmode="numeric" placeholder="' + tr('Ex. : 150 sachets') + '"></div>'
      + '<div><label>' + tr('Prix d\'achat d\'1 carton') + '</label><input id="pfcA" type="number" min="0" step="1" inputmode="numeric" placeholder="' + tr('Ex. : 6 000') + '"></div>'
      + '</div><div class="pf-det" id="pfcRes"></div>';
    main.after(d);
    const calc = () => {
      const n = Number(document.getElementById('pfcN').value) || 0, pc = Number(document.getElementById('pfcP').value) || 0, a = Number(document.getElementById('pfcA').value) || 0;
      const res = document.getElementById('pfcRes'); res.innerHTML = '';
      if (pc > 0 && n > 0) document.getElementById('p-stock').value = Math.round(n * pc * 100) / 100;
      if (pc > 0 && a > 0) document.getElementById('p-prixachat').value = Math.round(a / pc);
      if (pc > 0 && (n > 0 || a > 0)) {
        const u = document.getElementById('p-unite'); if (u && (!u.value.trim() || u.value.trim() === 'unité')) u.value = 'sachet';
        res.innerHTML = '= <b>' + (n > 0 ? Math.round(n * pc * 100) / 100 : '?') + '</b> ' + escapeHtml(tr('pièces en stock')) + (a > 0 ? ' · ' + escapeHtml(tr('achat')) + ' <b>' + euros(Math.round(a / pc)) + '</b> / ' + escapeHtml(tr('pièce')) : '') + ' ✅';
      }
      try { if (typeof achatHint === 'function') achatHint(); } catch (e) {}
    };
    ['pfcN', 'pfcP', 'pfcA'].forEach(id => document.getElementById(id).addEventListener('input', calc));
  }
  function pfCartonReset() { ['pfcN', 'pfcP', 'pfcA'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; }); const r = document.getElementById('pfcRes'); if (r) r.innerHTML = ''; const d = document.getElementById('pfCarton'); if (d) d.open = false; }


  // ================= Vraie confirmation après l'ajout d'un produit (en test sur le compte de test, 06/12/2026) =================
  // Grand écran vert « ✅ Produit ajouté » avec le résumé, puis deux choix : ajouter un autre produit, ou vendre maintenant.
  function pfConfOn() { return true; }   // ouvert à tous les commerçants (06/12/2026)
  // Écran avec les 2 boutons (Ajouter un autre / Vendre maintenant) : gardé pour plus tard (06/12/2026), on montre pour l'instant un écran de validation de 2 secondes
  const PF_CONF_BOUTONS = false;
  function pfConfirmAjout(p) {
    try {
      const old = document.getElementById('pfConfAjout'); if (old) old.remove();
      const box = document.createElement('div');
      box.id = 'pfConfAjout'; box.className = 'pf-conf'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
      const n = Number(p.stock) || 0, u = p.unite || 'unité';
      const qte = n.toLocaleString('fr-FR') + ' ' + (n > 1 && /^(pièce|unité|boîte|carton|sac|sachet|bouteille|paquet|portion|bidon|pot|boule|tablette|rouleau)$/i.test(u) ? u + 's' : u);
      box.innerHTML = '<div class="pf-conf-carte">'
        + '<div class="pf-conf-rond">✅</div>'
        + '<div class="pf-conf-titre">' + escapeHtml(tr('Produit ajouté')) + '</div>'
        + '<div class="pf-conf-resume"><b>' + escapeHtml(p.nom) + '</b>'
        + '<div><span>📦 ' + escapeHtml(tr('En stock')) + '</span><span>' + escapeHtml(qte) + '</span></div>'
        + '<div><span>💰 ' + escapeHtml(tr('Prix de vente')) + '</span><span>' + escapeHtml(euros(p.prixVente)) + '</span></div></div>'
        + (PF_CONF_BOUTONS
          ? '<button type="button" class="pf-conf-btn pf-conf-autre">➕ ' + escapeHtml(tr('Ajouter un autre produit')) + '</button>'
            + '<button type="button" class="pf-conf-btn pf-conf-vendre">🛒 ' + escapeHtml(tr('Vendre maintenant')) + '</button>'
          : '')
        + '</div>';
      const fermer = () => { clearTimeout(pfConfirmAjout._h); box.remove(); };
      if (PF_CONF_BOUTONS) {
        box.querySelector('.pf-conf-autre').addEventListener('click', () => {
          fermer();
          const f = document.getElementById('p-nom'); if (f) { try { f.scrollIntoView({ block: 'center' }); f.focus(); } catch (e) {} }
        });
        box.querySelector('.pf-conf-vendre').addEventListener('click', () => {
          fermer();
          const b = document.querySelector('nav.tabs button[data-tab="ventes"]'); if (b) b.click();
        });
        box.addEventListener('click', (e) => { if (e.target === box) fermer(); });
      } else {
        // Version simple : l'écran de validation disparaît tout seul après 2 secondes (un toucher le ferme plus tôt)
        box.classList.add('pf-conf-court');
        box.addEventListener('click', fermer);
        clearTimeout(pfConfirmAjout._h);
        pfConfirmAjout._h = setTimeout(fermer, 2000);
      }
      document.body.appendChild(box);
      if (PF_CONF_BOUTONS) { try { box.querySelector('.pf-conf-autre').focus(); } catch (e) {} }
    } catch (e) { console.error(e); toast('Produit ajouté au catalogue.'); }
  }
