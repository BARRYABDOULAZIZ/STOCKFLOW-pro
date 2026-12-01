  // ================= Saisie par photo (test) : étagère → produits, facture fournisseur → réassort =================
  let pfMode = 'facture', pfRows = [], pfMeta = {}, pfBusy = false;
  const pfNorm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  function pfMatch(nom) {
    const a = new Set(pfNorm(nom).split(' ').filter(w => w.length > 1));
    if (!a.size) return '';
    let best = '', score = 0;
    (state.products || []).forEach(p => {
      const b = new Set(pfNorm(p.nom).split(' ').filter(w => w.length > 1));
      if (!b.size) return;
      let common = 0; a.forEach(w => { if (b.has(w)) common++; });
      const s = common / Math.max(a.size, b.size);
      if (s > score) { score = s; best = p.id; }
    });
    return score >= 0.6 ? best : '';
  }
  function pfResize(file) {
    return new Promise((resolve, reject) => {
      const rd = new FileReader();
      rd.onerror = () => reject(new Error('Lecture impossible'));
      rd.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Image illisible'));
        img.onload = () => {
          // Photo réduite (1280 px, JPEG) puis compressée jusqu'à ~350 Ko : les photos de téléphone (4-12 Mo) sont refusées en route sinon
          const r = Math.min(1280 / img.width, 1280 / img.height, 1);
          const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
          const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
          let q = 0.72, data = c.toDataURL('image/jpeg', q).split(',')[1];
          while (data.length > 470000 && q > 0.35) { q -= 0.1; data = c.toDataURL('image/jpeg', q).split(',')[1]; }
          resolve({ mime: 'image/jpeg', data });
        };
        img.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }
  // ---- Vente au détail (pour tous) : pièces par carton, prix d'achat et de vente à la pièce ----
  const pfDetailOn = () => pfMode === 'facture';
  // Nombre de pièces écrit dans la désignation : « 4x25 » → 100, « ×150 » → 150 ; sinon 1 (le commerçant corrige)
  function pfPieces(nom) {
    const t = String(nom || '').replace(/×/g, 'x');
    let m = t.match(/(\d+)\s*x\s*(\d+)/i); if (m) return Number(m[1]) * Number(m[2]);
    m = t.match(/(?:^|\s)x\s*(\d+)/i); if (m) return Number(m[1]);
    return 1;
  }
  const pfPcs = (r) => (pfDetailOn() && Number(r.pieces) > 1) ? Number(r.pieces) : 1;
  // ---- Facture en devise étrangère : ¥, $, €, AED → monnaie du commerce ----
  const pfDevOn = () => pfMode === 'facture';   // ouvert à tous les commerçants (01/12/2026)
  const PF_DEV = { CNY: { sym: '¥', nom: 'Yuan chinois (¥ / RMB)' }, USD: { sym: '$', nom: 'Dollar ($)' }, EUR: { sym: '€', nom: 'Euro (€)', fixe: 655.957 }, AED: { sym: 'AED', nom: 'Dirham (Dubaï)' } };
  let pfConv = { dev: '', taux: 0, frais: 0 };
  const pfLs = (k, v) => { try { if (v === undefined) return localStorage.getItem('bb_pf_' + k); localStorage.setItem('bb_pf_' + k, String(v)); } catch (e) {} return null; };
  function pfDevNorm(d) {
    const t = String(d || '').toUpperCase().replace(/\s/g, '');
    if (!t) return '';
    if (/CNY|RMB|YUAN|¥|元|CN¥/.test(t)) return 'CNY';
    if (/USD|US\$|DOLLAR|^\$$/.test(t)) return 'USD';
    if (/EUR|€/.test(t)) return 'EUR';
    if (/AED|DIRHAM|DHS/.test(t)) return 'AED';
    return '';   // XOF, FCFA, GNF… = monnaie du commerce : pas de conversion
  }
  function pfConvSet(dev) {
    pfConv.dev = PF_DEV[dev] ? dev : '';
    const t = Number(pfLs('taux_' + pfConv.dev)) || 0;
    pfConv.taux = pfConv.dev ? (t > 0 ? t : (curCode() === 'XOF' && PF_DEV[pfConv.dev].fixe) || 0) : 0;
    pfConv.frais = Number(pfLs('frais')) || 0;
  }
  // 🧮 Total des frais de l'arrivage ÷ total de toutes les factures (converti) = % à mettre sur chaque facture
  function pfCalcPct(fraisTot, factTot) {
    const base = Number(factTot) * (Number(pfConv.taux) || 0);
    if (!(Number(fraisTot) > 0) || !(base > 0)) return null;
    return Math.round(Number(fraisTot) / base * 1000) / 10;
  }
  const pfConvOn = () => pfDevOn() && !!pfConv.dev && pfConv.taux > 0;
  const pfConvPa = (v) => v == null ? null : (pfConvOn() ? Number(v) * pfConv.taux * (1 + (Number(pfConv.frais) || 0) / 100) : Number(v));
  const pfPaUnit = (r) => r.prixAchat == null ? null : Math.round(pfConvPa(r.prixAchat) / pfPcs(r));
  function pfConvBar() {
    if (!pfDevOn()) return '';
    const d = pfConv.dev, sym = d ? PF_DEV[d].sym : curSym();
    const opt = (v, t) => `<option value="${v}"${v === d ? ' selected' : ''}>${escapeHtml(t)}</option>`;
    return `<div class="pf-conv"><label>💱 ${escapeHtml(tr('Devise de la facture'))}
      <select data-pfc="dev">${opt('', curSym() + ' (' + tr('pas de conversion') + ')')}${Object.keys(PF_DEV).map(k => opt(k, PF_DEV[k].nom)).join('')}</select></label>
      ${d ? `<label>1 ${escapeHtml(sym)} = <input type="number" min="0" step="any" data-pfc="taux" value="${pfConv.taux || ''}" placeholder="${d === 'CNY' ? 'ex. 85' : d === 'USD' ? 'ex. 600' : d === 'AED' ? 'ex. 165' : ''}"> ${escapeHtml(curSym())}</label>
      <label>+ ${escapeHtml(tr('frais (transport, douane)'))} <input type="number" min="0" step="any" data-pfc="frais" value="${pfConv.frais || ''}" placeholder="0"> %</label>
      <button type="button" class="ghost pf-calc-btn" data-pfc-act="calc">🧮 ${escapeHtml(tr('Calculer mon %'))}</button>
      <div class="pf-calc" style="display:none;">
        <p class="hint-text" style="margin:0 0 6px;">${escapeHtml(tr('Tu connais le total de tes frais pour tout l\'arrivage ? L\'appli trouve le % à mettre sur chaque facture.'))}</p>
        <label>${escapeHtml(tr('Total de mes frais'))} <input type="number" min="0" step="any" data-pfc-c="frais" value="${Number(pfLs('calc_frais')) || ''}" placeholder="ex. 5000000"> ${escapeHtml(curSym())}</label>
        <label>${escapeHtml(tr('Total de toutes mes factures'))} <input type="number" min="0" step="any" data-pfc-c="tot" value="${Number(pfLs('calc_tot_' + d)) || (pfMeta.total ? Math.round(pfMeta.total) : '')}" placeholder="ex. 200000"> ${escapeHtml(sym)}</label>
        <div class="pf-calc-res hint-text" style="margin:4px 0;"></div>
        <button type="button" class="primary" data-pfc-act="ok">✅ ${escapeHtml(tr('Mettre ce %'))}</button>
      </div>
      <p class="hint-text pf-conv-st" style="margin:4px 0 0;">${pfConvOn() ? '✅ ' + escapeHtml(tr('Les prix d\'achat sont convertis en')) + ' ' + escapeHtml(curSym()) + (pfConv.frais ? ' ' + escapeHtml(tr('avec les frais')) : '') + '.' : '⚠️ ' + escapeHtml(tr('Écris ton taux : combien tu paies 1')) + ' ' + escapeHtml(sym) + ' ' + escapeHtml(tr('chez ton agent ?'))}</p>` : ''}
    </div>`;
  }
  const pfPvAuto = (r) => { const pa = pfPaUnit(r); return pa ? Math.max(25, Math.round(pa * 1.15 / 25) * 25) : null; };
  function pfDetailTxt(r) {
    const n = pfPcs(r);
    const cv = pfConvOn();
    if (n <= 1) { const p1 = cv ? pfPaUnit(r) : null; return p1 ? '💰 <b>' + escapeHtml(tr('Prix d\'achat')) + ' : ' + euros(p1) + '</b>' + (pfConv.frais ? ' <span class="muted">(' + escapeHtml(tr('frais compris')) + ')</span>' : '') : ''; }
    const pa = pfPaUnit(r);
    return '= <b>' + (Number(r.quantite) || 0) * n + '</b> ' + escapeHtml(tr('pièces')) + (pa ? (cv ? '<br>💰 <b>' + escapeHtml(tr('Prix d\'achat')) + ' : ' + euros(pa) + ' / ' + escapeHtml(tr('pièce')) + '</b>' + (pfConv.frais ? ' <span class="muted">(' + escapeHtml(tr('frais compris')) + ')</span>' : '') : ' · ' + escapeHtml(tr('achat')) + ' ' + euros(pa) + ' / ' + escapeHtml(tr('pièce'))) : '');
  }
  // Prix de vente obligatoire pour les nouveaux produits de la photo de facture
  function pfPrixObligOn() { return true; }   // ouvert à tous les commerçants (30/11/2026)
  function pfStatus(html) { const s = document.getElementById('pfStatus'); if (s) s.innerHTML = html; }
  function pfRender() {
    const box = document.getElementById('pfReview');
    if (!pfRows.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
    const isF = pfMode === 'facture';
    const opts = (sel) => '<option value="">➕ ' + escapeHtml(tr('Nouveau produit')) + '</option>' + (state.products || []).slice().sort((x, y) => (x.nom || '').localeCompare(y.nom || '')).map(p => `<option value="${escapeHtml(p.id)}"${p.id === sel ? ' selected' : ''}>${escapeHtml(p.nom)}</option>`).join('');
    const head = isF && (pfMeta.fournisseur || pfMeta.date) ? `<p style="margin:0 0 8px;">🚚 <b>${escapeHtml(pfMeta.fournisseur || '?')}</b>${pfMeta.date ? ' · 📅 ' + escapeHtml(pfMeta.date) : ''}${pfMeta.total ? ' · ' + tr('Total') + ' ' + (pfDevOn() && pfConv.dev ? Math.round(pfMeta.total).toLocaleString('fr-FR') + ' ' + escapeHtml(PF_DEV[pfConv.dev].sym) : euros(pfMeta.total)) : ''}</p>` : '';
    const det = pfDetailOn();
    const perte = (r) => isF && Number(r.prixVente) > 0 && Number(pfPaUnit(r)) > Number(r.prixVente);
    box.innerHTML = head + (isF ? pfConvBar() : '') + (det ? `<p class="hint-text" style="margin:0 0 8px;">🛒 ${tr('Tu vends à la pièce ? Écris combien de pièces il y a dans 1 carton/pack, et ton prix de vente pour 1 pièce. L\'appli calcule le reste.')}</p>` : '') + `<div class="pf-scroll"><table><thead><tr><th></th><th>${tr('Produit')}</th><th>${tr('Quantité')}</th><th>${tr('Unité')}</th>${det ? `<th>${tr('Pièces dans 1 carton')}</th>` : ''}${isF ? `<th>${det ? tr('Prix d\'achat du carton') : tr('Prix d\'achat')}${pfDevOn() && pfConv.dev ? ' (' + escapeHtml(PF_DEV[pfConv.dev].sym) + ')' : ''}</th>` : ''}${isF && pfConvOn() ? `<th class="pf-cfa">${escapeHtml(tr('Prix d\'achat en'))} ${escapeHtml(curSym())}${det ? ' (' + escapeHtml(tr('1 pièce')) + ')' : ''}</th>` : ''}<th>${det ? tr('Prix de vente d\'1 pièce') : tr('Prix de vente')}</th><th>${tr('Dans le catalogue')}</th></tr></thead><tbody>` +
      pfRows.map((r, i) => `<tr data-pfi="${i}"${perte(r) ? ' class="pf-perte"' : (r.sansPrix && !(Number(r.prixVente) > 0) ? ' class="pf-sansprix"' : '')}>
        <td><input type="checkbox" data-pf-k="on" ${r.on ? 'checked' : ''} style="width:auto; min-width:0;"></td>
        <td class="pf-n"><input data-pf-k="nom" value="${escapeHtml(r.nom)}">${r.doute ? `<div class="pf-doute">⚠️ ${tr('Chiffres à vérifier')}</div>` : ''}${det ? `<div class="pf-det" data-pf-det="${i}">${pfDetailTxt(r)}</div>` : ''}${perte(r) ? `<div class="pf-doute">⚠️ ${tr('Prix de vente plus bas que le prix d\'achat : tu vas vendre à perte')}</div>` : ''}${r.sansPrix && !r.matchId && !(Number(r.prixVente) > 0) ? `<div class="pf-doute">💰 ${tr('Prix de vente obligatoire')}</div>` : ''}${!isF && r.matchId ? `<div class="pf-doute">${tr('Déjà dans le catalogue : coché = le stock devient la quantité comptée')}</div>` : ''}</td>
        <td><input type="number" min="0" step="any" data-pf-k="quantite" value="${escapeHtml(String(r.quantite))}"></td>
        <td><input data-pf-k="unite" value="${escapeHtml(r.unite)}"></td>
        ${det ? `<td><input type="number" min="1" step="1" data-pf-k="pieces" value="${escapeHtml(String(r.pieces || 1))}"></td>` : ''}
        ${isF ? `<td><input type="number" min="0" step="any" data-pf-k="prixAchat" value="${r.prixAchat == null ? '' : escapeHtml(String(r.prixAchat))}"></td>` : ''}
        ${isF && pfConvOn() ? `<td class="pf-cfa" data-pf-cfa><b>${pfPaUnit(r) == null ? '—' : euros(pfPaUnit(r))}</b></td>` : ''}
        <td><input type="number" min="0" step="1" data-pf-k="prixVente" value="${r.prixVente == null ? '' : escapeHtml(String(r.prixVente))}" placeholder="?"></td>
        <td><select data-pf-k="matchId">${opts(r.matchId)}</select></td></tr>`).join('') +
      `</tbody></table></div>
      <p class="hint-text">${isF ? tr('Le prix de vente proposé pour un nouveau produit = prix d\'achat + 15 %, à vérifier.') : tr('Les quantités sont comptées sur la photo : vérifie-les avant d\'enregistrer.')}</p>
      <div style="display:flex; gap:8px; flex-wrap:wrap;"><button type="button" class="primary" id="pfSave">✅ ${tr('Enregistrer dans mon stock')} (${pfRows.filter(r => r.on).length})</button><button type="button" class="ghost" id="pfCancel">${tr('Annuler')}</button></div>`;
    box.style.display = 'block';
  }
  async function pfAnalyse(files) {
    if (pfBusy || !files.length) return;
    if (!needOnline('la saisie par photo')) return;
    pfBusy = true; pfRows = []; pfRender();
    document.querySelectorAll('.pf-big').forEach(b => b.disabled = true);
    // Chargement : on montre l'étape en cours et les secondes qui passent, pour que le commerçant sache que ça avance
    const t0 = Date.now(); let step = '';
    const sec = () => Math.round((Date.now() - t0) / 1000);
    const showStep = () => {
      const s = sec();
      const extra = s >= 45 ? tr('Réseau lent : encore un peu de patience, ne ferme pas l\'appli.') : s >= 20 ? tr('Une longue facture peut prendre jusqu\'à 40 secondes.') : '';
      pfStatus('<span class="bel-dots" style="display:inline-block;"></span> ' + escapeHtml(step) + ' <b>' + s + ' s</b>' + (extra ? '<br><span class="muted">' + escapeHtml(extra) + '</span>' : ''));
    };
    step = '📷 ' + tr('Préparation de la photo…'); showStep();
    const tick = setInterval(showStep, 1000);
    try {
      const images = [];
      for (const f of [...files].slice(0, 3)) images.push(await pfResize(f));
      const catalogue = (state.products || []).slice(0, 400).map(p => p.nom).join(' ; ');
      step = '📤🧠 ' + tr(pfMode === 'facture' ? 'Envoi de la photo et lecture de la facture…' : 'Bel regarde ton étagère…'); showStep();
      const { data, error } = await supabaseClient.functions.invoke('ask-ai', { body: { vision: pfMode, images, catalogue, devise: curSym(), lang: UI_LANG, ...(pfDevOn() ? { devises: true } : {}) } });
      clearInterval(tick);
      if (error || !data || !data.resultat) {
        let msg = error && error.name === 'FunctionsFetchError' ? 'La photo n\'a pas pu être envoyée (réseau faible ou photo trop lourde). Réessaie avec une seule photo.' : 'La lecture de la photo n\'est pas encore activée.';
        try { const j = error && error.context && typeof error.context.json === 'function' && await error.context.json(); if (j && j.error && !/Question vide/.test(j.error)) msg = j.error; } catch (e) {}
        console.error('Photo', error && error.name, error && error.message);
        throw new Error(msg);
      }
      const R = data.resultat;
      if (pfMode === 'facture') {
        pfMeta = { fournisseur: R.fournisseur || '', date: R.date || '', total: Number(R.total) || 0 };
        pfConvSet(pfDevOn() ? pfDevNorm(R.devise_facture || R.devise) : '');
        pfRows = (R.lignes || []).map(l => {
          const q = Number(l.quantite) || 0, pa = l.prix_achat != null ? Math.round(Number(l.prix_achat)) : (l.total && q ? Math.round(l.total / q) : null);
          const matchId = pfMatch(l.nom), ex = matchId && state.products.find(p => p.id === matchId);
          const row = { on: q > 0, nom: String(l.nom || '').trim(), quantite: q, unite: String(l.unite || (ex && ex.unite) || 'unité'), prixAchat: pa, prixVente: ex ? Number(ex.prixVente) || null : (pa ? Math.round(pa * 1.15 / 25) * 25 : null), matchId, doute: !!l.doute, pieces: pfPieces(l.nom), pvAuto: !ex };
          if (pfDetailOn() && row.pvAuto) row.prixVente = pfPvAuto(row);
          return row;
        }).filter(r => r.nom);
      } else {
        pfMeta = {};
        pfRows = (R.produits || []).map(p => {
          const matchId = pfMatch(p.nom);
          return { on: !matchId && (Number(p.confiance) || 0) >= 0.4, nom: String(p.nom || '').trim(), quantite: Math.max(0, Math.round(Number(p.quantite) || 0)), unite: String(p.unite || 'pièce'), categorie: String(p.categorie || ''), prixAchat: null, prixVente: p.prix_vente != null ? Math.round(Number(p.prix_vente)) : null, matchId, doute: (Number(p.confiance) || 0) < 0.6 };
        }).filter(r => r.nom);
      }
      pfStatus(pfRows.length ? '✅ ' + escapeHtml(tr('Vérifie la liste, corrige si besoin, puis enregistre.')) + ' (' + pfRows.length + ') · <span class="muted">' + escapeHtml(tr('lue en')) + ' ' + sec() + ' s' + (data.modele ? ' · ' + escapeHtml(String(data.modele).replace(/^gemini-/, '')) : '') + '</span>' + (data.restant != null ? '<br><span class="muted">📸 ' + escapeHtml(tr('Photos restantes aujourd\'hui :')) + ' ' + Number(data.restant) + '/' + Number(data.limite_jour || 6) + '</span>' : '') : '😕 ' + escapeHtml(tr('Aucun produit trouvé. Reprends la photo de plus près, avec plus de lumière.')));
      pfRender();
    } catch (e) {
      clearInterval(tick);
      pfStatus('😕 ' + escapeHtml(isNetErr(e) ? tr('Pas de connexion internet.') : (e.message || 'Erreur')) + ' <span class="muted">(' + sec() + ' s)</span>');
    } finally {
      clearInterval(tick);
      pfBusy = false; document.querySelectorAll('.pf-big').forEach(b => b.disabled = false);
      document.getElementById('pfFile').value = '';
    }
  }
  // ---- Anti-doublon : empreinte d'une facture fournisseur (fournisseur + date + total, et liste des lignes) ----
  function pfHash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); }
  function pfSignature(rows) {
    const f = pfNorm(pfMeta.fournisseur || ''), d = String(pfMeta.date || '').trim(), t = Math.round(Number(pfMeta.total) || 0);
    const meta = (f && (d || t)) ? 'm' + pfHash(f + '|' + d + '|' + t) : '';
    const lines = rows.map(r => pfNorm(r.nom) + ':' + (Number(r.quantite) || 0)).sort().join(';');
    return { meta, lines: lines ? 'l' + pfHash(lines) : '' };
  }
  function pfDejaEnregistree(sig) {
    const keys = [sig.meta, sig.lines].filter(Boolean).map(k => '[' + k + ']');
    if (!keys.length) return null;
    return (state.movements || []).filter(m => m.source === 'photo facture' && m.note && keys.some(k => String(m.note).includes(k)))
      .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))[0] || null;
  }

  async function pfSave() {
    const rows = pfRows.filter(r => r.on && r.nom && Number(r.quantite) >= 0);
    if (!rows.length) { toast(tr('Coche au moins un produit.')); return; }
    if (!state.db) { toast('Connexion non disponible — réessaie dans un instant.'); return; }
    // Prix de vente obligatoire pour un NOUVEAU produit
    if (pfPrixObligOn()) {
      const sansPrix = rows.filter(r => !r.matchId && !(Number(r.prixVente) > 0));
      if (sansPrix.length) {
        pfRows.forEach(r => { r.sansPrix = sansPrix.includes(r); });
        pfRender();
        const first = document.querySelector('#pfReview tr.pf-sansprix input[data-pf-k="prixVente"]');
        if (first) { try { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); first.focus(); } catch (e) {} }
        pfStatus('💰 ' + escapeHtml(tr('Mets le prix de vente de :')) + ' <b>' + sansPrix.map(r => escapeHtml(r.nom)).join(', ') + '</b>');
        toast(tr('Mets le prix de vente avant d\'enregistrer.'));
        return;
      }
    }
    if (pfDevOn() && pfConv.dev && !(pfConv.taux > 0)) {
      pfStatus('💱 ' + escapeHtml(tr('Écris ton taux : combien tu paies 1')) + ' ' + escapeHtml(PF_DEV[pfConv.dev].sym) + ' ' + escapeHtml(tr('chez ton agent ?')));
      const ti = document.querySelector('#pfReview [data-pfc="taux"]'); if (ti) { try { ti.scrollIntoView({ block: 'center' }); ti.focus(); } catch (e) {} }
      toast(tr('Écris le taux de change avant d\'enregistrer.'));
      return;
    }
    const btn = document.getElementById('pfSave'); if (btn) btn.disabled = true;
    const isF = pfMode === 'facture', fournisseur = isF ? (pfMeta.fournisseur || '') : '';
    let pfNote = '';
    if (isF) {
      const sig = pfSignature(rows);
      const deja = pfDejaEnregistree(sig);
      if (deja) {
        const quand = deja.createdAt ? new Date(Number(deja.createdAt)).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : (deja.date || '');
        const msg = `⚠️ Cette facture semble DÉJÀ enregistrée${quand ? ' (le ' + quand + (deja.operateur ? ', par ' + deja.operateur : '') + ')' : ''}.\n\nSi tu continues, la marchandise sera ajoutée DEUX FOIS au stock.\n\nContinuer quand même ?`;
        if (!confirm(msg)) { if (btn) btn.disabled = false; toast('Facture non enregistrée (doublon évité).'); return; }
      }
      pfNote = 'Facture photo' + (fournisseur ? ' · ' + fournisseur : '') + (pfMeta.date ? ' · ' + pfMeta.date : '') + (pfMeta.total ? ' · total ' + Math.round(pfMeta.total) + (pfConvOn() ? ' ' + PF_DEV[pfConv.dev].sym : '') : '') + (pfConvOn() ? ' · 1 ' + PF_DEV[pfConv.dev].sym + ' = ' + pfConv.taux + ' ' + curSym() + (pfConv.frais ? ' + ' + pfConv.frais + ' % frais' : '') : '') + ' ' + [sig.meta, sig.lines].filter(Boolean).map(k => '[' + k + ']').join('');
    }
    let crees = 0, maj = 0;
    const refs = new Set((state.products || []).map(p => p.ref));
    try {
      for (const r0 of rows) {
        // Vente au détail : 2 cartons de 60 = 120 pièces, prix d'achat ramené à 1 pièce
        const n = isF ? pfPcs(r0) : 1;
        // Prix d'achat dans la monnaie du commerce (converti si la facture est en ¥, $, €…)
        const r = n > 1 ? { ...r0, quantite: (Number(r0.quantite) || 0) * n, prixAchat: pfPaUnit(r0), unite: tr('pièce') } : { ...r0, prixAchat: isF ? pfPaUnit(r0) : r0.prixAchat };
        const q = Number(r.quantite) || 0;
        const ex = r.matchId && state.products.find(p => p.id === r.matchId);
        if (ex) {
          const vu = Number(ex.stock) || 0, delta = isF ? q : q - vu;   // facture : on ajoute ; étagère : on corrige vers le compté
          const up = {};
          if (isF && r.prixAchat) up.prixAchat = Number(r.prixAchat);
          if (r.prixVente && Number(r.prixVente) !== Number(ex.prixVente)) up.prixVente = Number(r.prixVente);
          if (fournisseur && !ex.fournisseur) up.fournisseur = fournisseur;
          if (Object.keys(up).length) await state.db.doc('produits/' + ex.id).update(up);
          let nouveau = vu;
          if (delta !== 0) nouveau = await adjustStock(ex.id, delta);   // atomique côté base
          const ancien = nouveau - delta;
          if (delta !== 0) logMovement({ productId: ex.id, ref: ex.ref, nom: ex.nom, quantite: nouveau - ancien, ancienStock: ancien, nouveauStock: nouveau, unite: ex.unite || r.unite, source: isF ? 'photo facture' : 'photo étagère', note: pfNote || undefined }).catch(() => {});
          maj++;
        } else {
          let base = 'PH-' + pfNorm(r.nom).toUpperCase().replace(/ /g, '-').slice(0, 18), ref = base, n = 2;
          while (refs.has(ref)) ref = base + '-' + (n++);
          refs.add(ref);
          const id = 'p-' + ref.toLowerCase().replace(/[^a-z0-9_.-]/g, '-').slice(0, 60) + '-' + Date.now().toString(36);
          await state.db.doc('produits/' + id).set({ ref, nom: r.nom, codeBarre: '', fournisseur, categorie: r.categorie || '', emplacement: '', stock: q, unite: r.unite || 'unité', prixAchat: Number(r.prixAchat) || 0, prixVente: Number(r.prixVente) || 0, seuil: Math.max(1, Math.round(q * 0.2)), createdAt: Date.now() });
          if (q > 0) logMovement({ productId: id, ref, nom: r.nom, quantite: q, ancienStock: 0, nouveauStock: q, unite: r.unite || 'unité', source: isF ? 'photo facture' : 'photo étagère', note: pfNote || undefined }).catch(() => {});
          crees++;
        }
      }
      try { logAction('SAISIE_PHOTO', `${isF ? 'Facture' : 'Étagère'} : ${crees} produit(s) créé(s), ${maj} mis à jour${fournisseur ? ' — ' + fournisseur : ''}`); } catch (e) {}
      pfRows = []; pfRender();
      pfStatus('🎉 ' + escapeHtml(`${crees} ${tr('produit(s) créé(s)')}, ${maj} ${tr('mis à jour')}.`) + (isF ? '' : ' 💡 ' + escapeHtml(tr('Ajoute les prix d\'achat pour voir ton vrai bénéfice.'))));
      toast('📸 ' + crees + ' + ' + maj);
    } catch (e) {
      console.error(e); toast("Erreur lors de l'opération.");
      if (btn) btn.disabled = false;
    }
  }
  (function pfInit() {
    const card = document.getElementById('photoFillCard'); if (!card) return;
    const file = document.getElementById('pfFile');
    card.querySelectorAll('[data-pf]').forEach(b => b.addEventListener('click', () => { pfMode = b.dataset.pf; file.click(); }));
    file.addEventListener('change', () => pfAnalyse(file.files || []));
    const rev = document.getElementById('pfReview');
    // Barre de conversion : on recalcule sans tout redessiner (le curseur reste dans la case)
    const pfConvMaj = () => {
      pfRows.forEach((r, i) => {
        if (r.pvAuto) r.prixVente = pfPvAuto(r);
        const tr0 = rev.querySelector(`[data-pfi="${i}"]`); if (!tr0) return;
        const pv = tr0.querySelector('[data-pf-k="prixVente"]'); if (pv && r.pvAuto) pv.value = r.prixVente == null ? '' : r.prixVente;
        const d = tr0.querySelector('[data-pf-det]'); if (d) d.innerHTML = pfDetailTxt(r);
        const cf = tr0.querySelector('[data-pf-cfa]'); if (cf) cf.innerHTML = '<b>' + (pfPaUnit(r) == null ? '—' : euros(pfPaUnit(r))) + '</b>';
        tr0.classList.toggle('pf-perte', Number(r.prixVente) > 0 && Number(pfPaUnit(r)) > Number(r.prixVente));
      });
      const h = rev.querySelector('.pf-conv .pf-conv-st');
      if (h) h.innerHTML = pfConvOn() ? '✅ ' + escapeHtml(tr('Les prix d\'achat sont convertis en')) + ' ' + escapeHtml(curSym()) + (pfConv.frais ? ' ' + escapeHtml(tr('avec les frais')) : '') + '.' : '⚠️ ' + escapeHtml(tr('Écris ton taux : combien tu paies 1')) + ' ' + escapeHtml(PF_DEV[pfConv.dev] ? PF_DEV[pfConv.dev].sym : '') + ' ' + escapeHtml(tr('chez ton agent ?'));
    };
    rev.addEventListener('input', (e) => {
      if (e.target.dataset.pfcC) {
        const box = e.target.closest('.pf-calc'), res = box && box.querySelector('.pf-calc-res');
        const fr = box.querySelector('[data-pfc-c="frais"]').value, tt = box.querySelector('[data-pfc-c="tot"]').value;
        const pct = pfCalcPct(fr, tt);
        if (res) res.innerHTML = !(pfConv.taux > 0) ? '⚠️ ' + escapeHtml(tr('Écris d\'abord ton taux (1 ¥ = combien ?)')) : pct == null ? '' : '= <b>' + Number(tt).toLocaleString('fr-FR') + ' ' + escapeHtml(PF_DEV[pfConv.dev].sym) + ' × ' + pfConv.taux + ' = ' + Math.round(Number(tt) * pfConv.taux).toLocaleString('fr-FR') + ' ' + escapeHtml(curSym()) + '</b> ' + escapeHtml(tr('de marchandises')) + ' → ' + escapeHtml(tr('frais')) + ' <b>+' + pct + ' %</b>';
        return;
      }
      const c = e.target.dataset.pfc;
      if (c === 'taux' || c === 'frais') {
        const v = Number(e.target.value) || 0;
        const avant = pfConvOn();
        if (c === 'taux') { pfConv.taux = v; if (pfConv.dev && v > 0) pfLs('taux_' + pfConv.dev, v); }
        else { pfConv.frais = v; pfLs('frais', v); }
        if (avant !== pfConvOn()) {   // la colonne « Prix d'achat en F CFA » apparaît ou disparaît
          pfRows.forEach(r => { if (r.pvAuto) r.prixVente = pfPvAuto(r); });
          pfRender();
          const i = rev.querySelector('[data-pfc="' + c + '"]'); if (i) { try { i.focus(); const L = i.value.length; i.setSelectionRange && i.type !== 'number' && i.setSelectionRange(L, L); } catch (er) {} }
          return;
        }
        pfConvMaj(); return;
      }
      const tr0 = e.target.closest('[data-pfi]'), k = e.target.dataset.pfK; if (!tr0 || !k) return;
      const r = pfRows[Number(tr0.dataset.pfi)]; if (!r) return;
      if (k === 'on') r.on = e.target.checked;
      else if (k === 'quantite' || k === 'prixAchat' || k === 'prixVente' || k === 'pieces') r[k] = e.target.value === '' ? null : Number(e.target.value);
      else r[k] = e.target.value;
      if (pfDetailOn()) {
        if (k === 'prixVente') r.pvAuto = false;
        if ((k === 'pieces' || k === 'prixAchat') && r.pvAuto) { r.prixVente = pfPvAuto(r); const pv = tr0.querySelector('[data-pf-k="prixVente"]'); if (pv) pv.value = r.prixVente == null ? '' : r.prixVente; }
        const d = tr0.querySelector('[data-pf-det]'); if (d) d.innerHTML = pfDetailTxt(r);
        const cf = tr0.querySelector('[data-pf-cfa]'); if (cf) cf.innerHTML = '<b>' + (pfPaUnit(r) == null ? '—' : euros(pfPaUnit(r))) + '</b>';
        const bad = Number(r.prixVente) > 0 && Number(pfPaUnit(r)) > Number(r.prixVente); tr0.classList.toggle('pf-perte', bad);
      }
      if (k === 'on' || k === 'matchId') pfRender();
    });
    rev.addEventListener('change', (e) => { if (e.target.dataset.pfc === 'dev') { pfConvSet(e.target.value); pfRows.forEach(r => { if (r.pvAuto) r.prixVente = pfPvAuto(r); }); pfRender(); return; } if (e.target.dataset.pfK === 'on' || e.target.dataset.pfK === 'matchId') { const tr0 = e.target.closest('[data-pfi]'); const r = tr0 && pfRows[Number(tr0.dataset.pfi)]; if (r) { r[e.target.dataset.pfK] = e.target.dataset.pfK === 'on' ? e.target.checked : e.target.value; pfRender(); } } });
    rev.addEventListener('click', (e) => {
      const act = e.target.dataset && e.target.dataset.pfcAct; if (!act) return;
      const box = rev.querySelector('.pf-calc'); if (!box) return;
      if (act === 'calc') { box.style.display = box.style.display === 'none' ? '' : 'none'; const i = box.querySelector('[data-pfc-c="frais"]'); if (i && box.style.display === '') { try { i.focus(); } catch (er) {} i.dispatchEvent(new Event('input', { bubbles: true })); } return; }
      if (act === 'ok') {
        const fr = box.querySelector('[data-pfc-c="frais"]').value, tt = box.querySelector('[data-pfc-c="tot"]').value;
        const pct = pfCalcPct(fr, tt);
        if (pct == null) { toast(!(pfConv.taux > 0) ? tr('Écris d\'abord ton taux (1 ¥ = combien ?)') : tr('Remplis les deux totaux.')); return; }
        pfLs('calc_frais', fr); pfLs('calc_tot_' + pfConv.dev, tt);
        const fi = rev.querySelector('[data-pfc="frais"]'); if (fi) { fi.value = pct; fi.dispatchEvent(new Event('input', { bubbles: true })); }
        box.style.display = 'none'; toast('🧮 ' + tr('Frais') + ' +' + pct + ' %');
      }
    });
    rev.addEventListener('click', (e) => { if (e.target.id === 'pfSave') pfSave(); if (e.target.id === 'pfCancel') { pfRows = []; pfRender(); pfStatus(''); } });
  })();

