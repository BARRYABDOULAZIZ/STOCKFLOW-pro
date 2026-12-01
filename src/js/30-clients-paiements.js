  // ================= Clients / Paiements =================
  let editingClientId = null;
  let selectedClientId = null;

  function clientStats(clientId) {
    const factures = state.invoices.filter(i => i.clientId === clientId && !i.annulee);
    const totalFacture = factures.reduce((s, i) => s + (Number(i.total) || 0), 0);
    const totalPaye = factures.reduce((s, i) => s + (Number(i.montantPaye) || 0), 0);
    const reste = totalFacture - totalPaye;
    return { totalFacture, totalPaye, reste, factures };
  }

  function renderClients() {
    const body = document.getElementById('clBody');
    const empty = document.getElementById('clEmpty');
    body.innerHTML = '';

    let detteTotale = 0, avecDette = 0;

    if (state.clients.length === 0) {
      empty.style.display = 'block';
    } else {
      empty.style.display = 'none';
      state.clients.slice().sort((a, b) => (a.nom || '').localeCompare(b.nom || '')).forEach(c => {
        const { totalFacture, reste } = clientStats(c.id);
        if (reste > 0) { detteTotale += reste; avecDette++; }
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${escapeHtml(c.nom)}</td>
          <td class="muted">${escapeHtml(c.telephone || '—')}</td>
          <td class="num-cell">${euros(totalFacture)}</td>
          <td class="num-cell ${reste > 0 ? 'margin-neg' : 'margin-pos'}">${euros(reste)}${avanceOn() && clientAvance(c.id) > 0 ? `<div class="av-mini">💰 +${euros(clientAvance(c.id))}</div>` : ''}</td>
          <td class="num-cell" style="white-space:nowrap;">
            <button class="ghost" data-view-cl="${c.id}" style="padding:6px 10px; font-size:12px;">Voir</button>
            <button class="icon-btn" data-edit-cl="${c.id}" title="Modifier" style="opacity:0.6;">✎</button>
            <button class="icon-btn" data-del-cl="${c.id}" title="Supprimer">✕</button>
          </td>
        `;
        body.appendChild(tr);
      });
    }

    document.getElementById('clCount').textContent = state.clients.length;
    document.getElementById('clDetteTotale').textContent = euros(detteTotale);
    document.getElementById('clAvecDette').textContent = avecDette;

    body.querySelectorAll('[data-view-cl]').forEach(b => b.addEventListener('click', () => openClientDetail(b.dataset.viewCl)));
    body.querySelectorAll('[data-edit-cl]').forEach(b => b.addEventListener('click', () => startEditClient(b.dataset.editCl)));
    body.querySelectorAll('[data-del-cl]').forEach(b => b.addEventListener('click', () => deleteClient(b.dataset.delCl)));

    if (selectedClientId) renderClientDetail();
  }

  function resetClientForm() {
    editingClientId = null;
    ['cl-nom', 'cl-tel', 'cl-adresse'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('clFormTitle').textContent = 'Ajouter un client';
    document.getElementById('btnAddClient').textContent = 'Ajouter le client';
    document.getElementById('btnCancelClEdit').style.display = 'none';
  }

  function startEditClient(id) {
    const c = state.clients.find(x => x.id === id);
    if (!c) return;
    editingClientId = id;
    document.getElementById('cl-nom').value = c.nom || '';
    document.getElementById('cl-tel').value = c.telephone || '';
    document.getElementById('cl-adresse').value = c.adresse || '';
    document.getElementById('clFormTitle').textContent = `Modifier "${c.nom}"`;
    document.getElementById('btnAddClient').textContent = 'Enregistrer les modifications';
    document.getElementById('btnCancelClEdit').style.display = 'inline-block';
    document.querySelector('#panel-clients .card').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  document.getElementById('btnCancelClEdit').addEventListener('click', resetClientForm);

  document.getElementById('btnAddClient').addEventListener('click', async () => {
    const nom = document.getElementById('cl-nom').value.trim();
    const telephone = document.getElementById('cl-tel').value.trim();
    const adresse = document.getElementById('cl-adresse').value.trim();
    if (!nom) { toast('Le nom du client est obligatoire.'); return; }
    if (!state.db) { toast('Connexion non disponible.'); return; }

    try {
      if (editingClientId) {
        await state.db.doc('clients/' + editingClientId).update({ nom, telephone, adresse });
        toast(`"${nom}" mis à jour.`);
      } else {
        const id = 'cl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
        await state.db.doc('clients/' + id).set({ nom, telephone, adresse, createdAt: Date.now() });
        toast('Client ajouté.');
      }
      resetClientForm();
    } catch (err) {
      console.error(err);
      toast("Erreur lors de l'opération.");
    }
  });

  async function deleteClient(id) {
    if (!state.db) return;
    const c = state.clients.find(x => x.id === id);
    if (!confirm(`Supprimer le client "${c ? c.nom : ''}" ? Son historique de factures restera enregistré mais ne sera plus rattaché.`)) return;
    try {
      await state.db.doc('clients/' + id).delete();
      if (selectedClientId === id) { selectedClientId = null; document.getElementById('clDetailCard').style.display = 'none'; }
      if (editingClientId === id) resetClientForm();
      toast('Client supprimé.');
    } catch (err) { console.error(err); toast('Erreur lors de la suppression.'); }
  }

  function openClientDetail(id) {
    selectedClientId = id;
    document.getElementById('clDetailCard').style.display = 'block';
    renderClientDetail();
    document.getElementById('clDetailCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  document.getElementById('btnCloseClDetail').addEventListener('click', () => {
    selectedClientId = null;
    document.getElementById('clDetailCard').style.display = 'none';
  });

  function renderClientDetail() {
    const c = state.clients.find(x => x.id === selectedClientId);
    if (!c) { document.getElementById('clDetailCard').style.display = 'none'; return; }

    document.getElementById('cld-nom').textContent = c.nom;
    document.getElementById('cld-tel').textContent = c.telephone || '—';
    document.getElementById('cld-adresse').textContent = c.adresse || '—';

    const { totalFacture, totalPaye, reste, factures } = clientStats(c.id);
    document.getElementById('cld-facture').textContent = euros(totalFacture);
    document.getElementById('cld-paye').textContent = euros(totalPaye);
    document.getElementById('cld-reste').textContent = euros(reste);
    // 💰 Avance du client
    const avBox = document.getElementById('cldAvanceBox');
    if (avBox) {
      avBox.style.display = avanceOn() ? '' : 'none';
      if (avanceOn()) {
        const av = clientAvance(c.id);
        document.getElementById('cld-avance').textContent = euros(av);
        avBox.classList.toggle('has', av > 0);
        document.getElementById('btnAvDettes').style.display = av > 0 && reste > 0 ? '' : 'none';
        document.getElementById('btnAvRendre').style.display = av > 0 ? '' : 'none';
        const ad = document.getElementById('cld-av-date'); if (ad && !ad.value) ad.value = todayStr();
      }
    }

    // Sélecteur de facture pour le paiement — seulement celles avec un reste à payer
    const select = document.getElementById('cld-facture-select');
    const withBalance = factures.filter(i => (Number(i.total) || 0) - (Number(i.montantPaye) || 0) > 0);
    select.innerHTML = withBalance.length === 0
      ? '<option value="">Aucune facture avec un solde dû</option>'
      : withBalance.slice().sort((a, b) => (b.num || 0) - (a.num || 0)).map(i => {
          const r = (Number(i.total) || 0) - (Number(i.montantPaye) || 0);
          return `<option value="${i.id}">${numFac(i)} — reste ${euros(r)}</option>`;
        }).join('');

    // Liste des factures
    const fBody = document.getElementById('cld-factures');
    const fEmpty = document.getElementById('cld-factures-empty');
    if (factures.length === 0) { fBody.innerHTML = ''; fEmpty.style.display = 'block'; }
    else {
      fEmpty.style.display = 'none';
      fBody.innerHTML = factures.slice().sort((a, b) => (b.num || 0) - (a.num || 0)).map(i => {
        const p = Number(i.montantPaye) || 0;
        const r = (Number(i.total) || 0) - p;
        return `<tr><td>${numFac(i)}${badgeDette(i)}</td><td class="muted">${escapeHtml(i.date || '')}</td><td class="num-cell">${euros(i.total)}</td><td class="num-cell">${euros(p)}</td><td class="num-cell ${r > 0 ? 'margin-neg' : 'margin-pos'}">${euros(r)}</td></tr>`;
      }).join('');
    }

    // Historique des paiements
    const payments = state.paiements.filter(p => p.clientId === c.id);
    const pBody = document.getElementById('cld-paiements');
    const pEmpty = document.getElementById('cld-paiements-empty');
    if (payments.length === 0) { pBody.innerHTML = ''; pEmpty.style.display = 'block'; }
    else {
      pEmpty.style.display = 'none';
      pBody.innerHTML = payments.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).map(p => {
        const inv = state.invoices.find(i => i.id === p.factureId);
        const quoi = inv ? numFac(inv) : p.factureId === AVANCE_FID ? (Number(p.montant) >= 0 ? '💰 Avance reçue' : '↩️ Avance rendue') : '—';
        return `<tr><td class="muted">${escapeHtml(p.date || '')}</td><td>${quoi}</td><td class="num-cell">${euros(p.montant)}</td><td class="muted">${escapeHtml(p.mode === AVANCE_MODE ? '💰 Payé avec l\'avance' : (p.mode || ''))}</td></tr>`;
      }).join('');
    }

    document.getElementById('cld-date').value = document.getElementById('cld-date').value || todayStr();
    const dd = document.getElementById('cld-dette-date'); if (dd && !dd.value) dd.value = todayStr();
  }

  // ---- Ancienne dette (cahier de crédit d'avant BoromBoutik) ----
  document.getElementById('btnAddDette').addEventListener('click', async () => {
    if (!selectedClientId) return;
    const c = state.clients.find(x => x.id === selectedClientId);
    if (!c) return;
    const role = state.currentUser && state.currentUser.role;
    if (role !== 'proprietaire' && role !== 'admin') { toast('Seul le propriétaire ou l\'admin peut ajouter une ancienne dette.'); return; }
    if (typeof aboReadOnly === 'function' && aboReadOnly()) { toast('🔒 ' + ABO_RO_MSG); return; }
    const montant = Math.round(Number(document.getElementById('cld-dette-montant').value) || 0);
    if (montant <= 0) { toast('Indique le montant que ce client doit.'); return; }
    const date = document.getElementById('cld-dette-date').value || todayStr();
    if (date > todayStr()) { toast('La date de la dette ne peut pas être dans le futur.'); return; }
    const echeance = document.getElementById('cld-dette-echeance').value;
    const note = (document.getElementById('cld-dette-note').value || '').trim();
    if (!state.db) { toast('Connexion non disponible.'); return; }
    if (!confirm(`Ajouter une ancienne dette de ${euros(montant)} pour ${c.nom} ?`)) return;
    const btn = document.getElementById('btnAddDette'); btn.disabled = true;
    try {
      const num = (state.invoices.reduce((m, i) => Math.max(m, Number(i.num) || 0), 0)) + 1;
      const id = 'fac-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      const doc = {
        num, date, client: c.nom, clientId: c.id,
        lignes: [{ ref: '', nom: 'Ancienne dette' + (note ? ' — ' + note : ''), qte: 1, prix: montant, unite: '', matched: false, productId: null, dette: true }],
        total: montant, montantPaye: 0, createdAt: Date.now(), annulee: false,
        operateur: state.currentUser ? `${state.currentUser.nom} (${ROLE_LABEL[state.currentUser.role]})` : '',
      };
      if (echeance) doc.echeance = echeance;
      await state.db.collection('factures').doc(id).set(doc);
      if (typeof logAction === 'function') logAction('ANCIENNE_DETTE', `Ancienne dette ajoutée : ${c.nom} — ${euros(montant)}${note ? ' (' + note + ')' : ''}`);
      ['cld-dette-montant', 'cld-dette-echeance', 'cld-dette-note'].forEach(k => { document.getElementById(k).value = ''; });
      document.getElementById('cldDetteBox').open = false;
      toast(`📒 Ancienne dette ajoutée : ${c.nom} doit ${euros(montant)}.`);
    } catch (err) {
      console.error(err);
      toast("Erreur lors de l'enregistrement : " + (err.message || err));
    } finally { btn.disabled = false; }
  });

  document.getElementById('btnAddPaiement').addEventListener('click', async () => {
    if (!selectedClientId) return;
    const c = state.clients.find(x => x.id === selectedClientId);
    if (!c) return;
    const factureId = document.getElementById('cld-facture-select').value;
    const montant = Number(document.getElementById('cld-montant').value) || 0;
    const mode = document.getElementById('cld-mode').value;
    const date = document.getElementById('cld-date').value || todayStr();

    if (!factureId) { toast('Choisis la facture concernée par ce paiement.'); return; }
    if (montant <= 0) { toast('Le montant doit être supérieur à 0.'); return; }
    if (!state.db) { toast('Connexion non disponible.'); return; }

    const inv = state.invoices.find(i => i.id === factureId);
    if (!inv) { toast('Facture introuvable.'); return; }
    const resteDu = Math.max(0, (Number(inv.total) || 0) - (Number(inv.montantPaye) || 0));
    if (resteDu <= 0) { toast('Cette facture est déjà entièrement payée.'); return; }
    if (montant > resteDu) { toast(`Le paiement (${euros(montant)}) dépasse le reste dû sur cette facture (${euros(resteDu)}). Indique au maximum ${euros(resteDu)}.`); return; }
    const nouveauPaye = (Number(inv.montantPaye) || 0) + montant;

    try {
      const id = 'pa-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      await state.db.doc('paiements/' + id).set({ factureId, clientId: c.id, montant, mode, date, operateur: state.currentUser ? state.currentUser.nom : '', createdAt: Date.now() });
      await state.db.doc('factures/' + factureId).update({ montantPaye: nouveauPaye });
      document.getElementById('cld-montant').value = '0';
      toast('Paiement enregistré.');
    } catch (err) {
      console.error(err);
      toast("Erreur lors de l'enregistrement : " + (err.message || err));
    }
  });



  // ================= 💰 Avance client =================
  function avClient() { return selectedClientId && state.clients.find(x => x.id === selectedClientId); }
  const avWho = () => state.currentUser ? state.currentUser.nom : '';
  const avNewId = () => 'pa-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  function avRecu(c, montant, mode, date, solde) {
    const shop = (state.commerce && state.commerce.nom) || 'la boutique';
    return `Bonjour ${c.nom} 👋\n\n🧾 Reçu de ${shop} : nous avons bien reçu ${euros(montant)} d'avance (${mode}), le ${frDate(date)}.\n\n💰 Ton avance disponible : ${euros(solde)}.\nTes prochains achats seront payés avec, et nous te dirons ce qui reste.\n\nMerci pour ta confiance 🙏`;
  }
  document.getElementById('btnAvRecue').addEventListener('click', async () => {
    const c = avClient(); if (!c) return;
    if (typeof aboReadOnly === 'function' && aboReadOnly()) { toast('🔒 ' + ABO_RO_MSG); return; }
    const montant = Math.round(Number(document.getElementById('cld-av-montant').value) || 0);
    if (montant <= 0) { toast('Indique le montant que le client t\'a donné.'); return; }
    const mode = document.getElementById('cld-av-mode').value, date = document.getElementById('cld-av-date').value || todayStr();
    if (date > todayStr()) { toast('La date ne peut pas être dans le futur.'); return; }
    if (!state.db) { toast('Connexion non disponible.'); return; }
    if (!confirm(`${c.nom} te laisse ${euros(montant)} d'avance (${mode}) ?\n\nL'argent entre dans ta caisse aujourd'hui, et ses prochaines factures seront payées avec.`)) return;
    const btn = document.getElementById('btnAvRecue'); btn.disabled = true;
    try {
      await state.db.doc('paiements/' + avNewId()).set({ factureId: AVANCE_FID, clientId: c.id, montant, mode, date, operateur: avWho(), createdAt: Date.now() });
      if (typeof logAction === 'function') logAction('AVANCE_RECUE', `Avance reçue : ${c.nom} — ${euros(montant)} (${mode})`);
      document.getElementById('cld-av-montant').value = '';
      const solde = clientAvance(c.id) || montant;
      toast(`💰 Avance enregistrée : ${c.nom} a ${euros(solde)} d'avance.`);
      if (confirm('Envoyer le reçu au client par WhatsApp ?')) aiOpenWa(c.telephone, avRecu(c, montant, mode, date, solde), c.nom);
    } catch (err) { console.error(err); toast("Erreur lors de l'enregistrement : " + (err.message || err)); }
    finally { btn.disabled = false; }
  });
  document.getElementById('btnAvRendre').addEventListener('click', async () => {
    const c = avClient(); if (!c) return;
    const role = state.currentUser && state.currentUser.role;
    if (role !== 'proprietaire' && role !== 'admin') { toast('Seul le propriétaire ou l\'admin peut rendre une avance.'); return; }
    const av = clientAvance(c.id);
    let montant = Math.round(Number(document.getElementById('cld-av-montant').value) || 0);
    if (montant <= 0) montant = av;
    if (montant > av) { toast(`Tu ne peux pas rendre plus que l'avance (${euros(av)}).`); return; }
    const mode = document.getElementById('cld-av-mode').value, date = document.getElementById('cld-av-date').value || todayStr();
    if (!confirm(`Rendre ${euros(montant)} à ${c.nom} (${mode}) ?\n\nIl lui restera ${euros(av - montant)} d'avance.`)) return;
    try {
      await state.db.doc('paiements/' + avNewId()).set({ factureId: AVANCE_FID, clientId: c.id, montant: -montant, mode, date, operateur: avWho(), createdAt: Date.now() });
      if (typeof logAction === 'function') logAction('AVANCE_RENDUE', `Avance rendue : ${c.nom} — ${euros(montant)} (${mode})`);
      document.getElementById('cld-av-montant').value = '';
      toast(`↩️ ${euros(montant)} rendus à ${c.nom}.`);
    } catch (err) { console.error(err); toast("Erreur lors de l'enregistrement : " + (err.message || err)); }
  });
  document.getElementById('btnAvDettes').addEventListener('click', async () => {
    const c = avClient(); if (!c) return;
    let av = clientAvance(c.id);
    const dues = clientStats(c.id).factures.filter(i => (Number(i.total) || 0) - (Number(i.montantPaye) || 0) > 0)
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) || (Number(a.num) || 0) - (Number(b.num) || 0));
    const totalDu = dues.reduce((s, i) => s + (Number(i.total) || 0) - (Number(i.montantPaye) || 0), 0);
    const aPayer = Math.min(av, totalDu);
    if (aPayer <= 0) return;
    if (!confirm(`Payer ${euros(aPayer)} des dettes de ${c.nom} avec son avance ?\n\nLes plus anciennes factures sont payées d'abord. Il restera ${euros(av - aPayer)} d'avance${totalDu > aPayer ? ' et ' + euros(totalDu - aPayer) + ' de dette' : ''}.`)) return;
    try {
      const date = todayStr();
      for (const inv of dues) {
        if (av <= 0) break;
        const r = (Number(inv.total) || 0) - (Number(inv.montantPaye) || 0);
        const part = Math.min(av, r);
        await state.db.doc('paiements/' + avNewId()).set({ factureId: inv.id, clientId: c.id, montant: part, mode: AVANCE_MODE, date, operateur: avWho(), createdAt: Date.now() });
        await state.db.doc('factures/' + inv.id).update({ montantPaye: (Number(inv.montantPaye) || 0) + part });
        av -= part;
      }
      if (typeof logAction === 'function') logAction('AVANCE_DETTES', `Dettes payées avec l'avance : ${c.nom} — ${euros(aPayer)}`);
      toast(`🧾 ${euros(aPayer)} de dettes payées avec l'avance.`);
    } catch (err) { console.error(err); toast("Erreur lors de l'enregistrement : " + (err.message || err)); }
  });
