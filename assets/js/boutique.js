/* Boutique Cata cosmétique : panier, commande Amana/NITA, suivi par coches, espace vendeuse.
   Démonstration sans serveur : tout est gardé dans le navigateur (localStorage). La vraie version
   enverra les mêmes données à un serveur, sans changer les écrans. */
(() => {
  'use strict';
  const C = window.CATA;
  const CLE = 'cata-boutique-v1';
  const corps = document.body;
  const BASE = corps.dataset.base || '';
  const PAGE = corps.dataset.page || '';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => (n == null || isNaN(n) ? '' : new Intl.NumberFormat('fr-FR').format(Math.round(n)).replace(/[   ]/g, ' ') + ' F CFA');
  const lienProduit = (p) => p.ajoute ? `${BASE}boutique.html?voir=${encodeURIComponent(p.id)}` : `${BASE}produit/${p.id}.html`;
  const img = (src) => !src ? '' : (src.startsWith('data:') || src.startsWith('http') ? src : BASE + src);

  /* ---------- Données ---------- */
  let etat;
  const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(etat)); return true; } catch { toast('Mémoire du téléphone pleine : la photo est trop lourde.'); return false; } };
  function charger() {
    etat = lire();
    etat.panier ||= [];
    etat.produits ||= {};      // modifications faites dans l'espace : { id: { prix, rupture, cache } }
    etat.ajoutes ||= [];       // produits ajoutés depuis l'espace
    etat.reglages = { ...C.reglages, ...(etat.reglages || {}) };
    etat.prochain ||= 1048;
    if (!Array.isArray(etat.commandes)) { etat.commandes = exemples(); sauver(); }
    if (!Array.isArray(etat.demandes)) { etat.demandes = demandesExemple(); etat.transferts = transfertsExemple(); sauver(); }
    etat.transferts ||= [];
  }
  window.addEventListener('storage', (e) => { if (e.key === CLE) { const avant = (etat.commandes || []).length; charger(); rafraichir(avant); } });

  const tousProduits = () => [...C.produits, ...etat.ajoutes].map((p) => ({ ...p, ...(etat.produits[p.id] || {}) }));
  const produit = (id) => tousProduits().find((p) => p.id === id);
  const visibles = () => tousProduits().filter((p) => !p.cache);
  charger();

  /* ---------- Commandes d'exemple (affichées comme telles dans l'espace) ---------- */
  function exemples() {
    const ps = C.produits.filter((p) => p.prix);
    if (!ps.length) return [];
    const maintenant = Date.now(), min = 60000;
    const gens = [
      ['Hadiza M.', 'niamey', 'Koira Kano', 'derrière la pharmacie', 'nita', 'recue', 3],
      ['Aïchatou I.', 'niamey', 'Yantala', 'près du marché', 'amana', 'recue', 9],
      ['Mariama A.', 'niger', 'Maradi', 'gare Rimbo', 'nita', 'recue', 17],
      ['Zeinabou H.', 'niamey', 'Lazaret', 'à côté de la mosquée', 'amana', 'recue', 34],
      ['Rahila S.', 'niamey', 'Plateau', 'immeuble bleu', 'nita', 'payee', 75],
      ['Balkissa A.', 'niger', 'Zinder', 'gare Rimbo', 'amana', 'payee', 128],
      ['Fati O.', 'niamey', 'Dar Es Salam', 'boutique Alheri', 'nita', 'route', 190],
      ['Safiatou B.', 'niamey', 'Talladjé', 'face au CEG', 'amana', 'livree', 1300],
      ['Nana H.', 'niamey', 'Bobiel', 'près du château d’eau', 'nita', 'livree', 1460],
    ];
    const ordre = ['recue', 'payee', 'route', 'livree'];
    return gens.map((g, i) => {
      const [nom, mode, lieu, repere, moyen, statut, ilya] = g;
      const lignes = [{ id: ps[i % ps.length].id, qte: 1 + (i % 2) }];
      if (i % 3 === 0 && ps.length > 1) lignes.push({ id: ps[(i + 2) % ps.length].id, qte: 1 });
      const date = maintenant - ilya * min;
      const histo = ordre.slice(0, ordre.indexOf(statut) + 1).map((s, k) => ({ statut: s, date: date + k * 40 * min }));
      const z = (C.reglages.zones || []).find((x) => x.id === mode) || {};
      return {
        num: 'CATA-' + (1039 + i), date, exemple: true,
        client: { nom, tel: '+227 90 00 00 ' + String(11 + i * 7).padStart(2, '0') },
        livraison: mode === 'niamey' ? { mode, zone: z.nom, quartier: lieu, repere } : { mode, zone: z.nom, ville: lieu, compagnie: repere.replace('gare ', ''), destinataire: nom },
        paiement: { moyen, code: (moyen === 'nita' ? 'NT' : 'AM') + (734120 + i * 3917).toString(36).toUpperCase() + (i + 2) },
        lignes: lignes.map((l) => ({ ...l, nom: produit(l.id)?.nom, prix: produit(l.id)?.prix })),
        frais: z.frais || 0,
        concours: { nom: i === 2 ? 'Aïssa A.' : nom, ville: mode === 'niamey' ? 'Niamey' : lieu },
        statut, historique: histo,
      };
    }).map((c) => ({ ...c, total: c.lignes.reduce((s, l) => s + (l.prix || 0) * l.qte, 0) + (c.frais || 0) }));
  }

  /* ---------- Demandes notées par l'assistante (exemples de démonstration) ---------- */
  function demandesExemple() {
    const ps = C.produits.slice(0, 6); const t = Date.now(), h = 3600000; const out = [];
    const poids = [14, 11, 9, 7, 5, 4];
    ps.forEach((p, i) => { for (let k = 0; k < poids[i]; k++) out.push({ type: k % 3 ? 'produit' : 'prix', produit: p.nom, detail: `Demande sur ${p.nom}`, date: t - (k + i) * h, exemple: true }); });
    [['Livraison à Agadez', 'expedition', 6], ['Paiement par Airtel Money', 'autre', 5], ['Parfum pour homme', 'produit', 4]].forEach(([d, type, n]) => {
      for (let k = 0; k < n; k++) out.push({ type, produit: type === 'produit' ? d : null, detail: d, produit_absent: type === 'produit', date: t - k * 2 * h, exemple: true });
    });
    return out;
  }
  function transfertsExemple() {
    const t = Date.now(), m = 60000;
    return [
      { raison: 'paiement', resume: 'Dit avoir envoyé 15 000 F par NITA il y a une heure, demande si c’est reçu (commande CATA-1041).', date: t - 12 * m, exemple: true },
      { raison: 'sante', resume: 'Enceinte de 5 mois, demande si elle peut utiliser la crème pour les taches.', date: t - 47 * m, exemple: true },
      { raison: 'gros_volume', resume: 'Revendeuse à Tahoua, veut 30 pots : demande ton prix de gros.', date: t - 130 * m, exemple: true },
    ];
  }

  /* ---------- Petits outils d'interface ---------- */
  function toast(t) {
    let z = $('#toast');
    if (!z) { z = document.createElement('div'); z.id = 'toast'; z.setAttribute('role', 'status'); z.setAttribute('aria-live', 'polite'); document.body.append(z); }
    z.textContent = t; z.classList.add('vu'); clearTimeout(toast.t); toast.t = setTimeout(() => z.classList.remove('vu'), 3200);
  }
  const ilYa = (d) => {
    const m = Math.round((Date.now() - d) / 60000);
    if (m < 1) return 'à l’instant'; if (m < 60) return `il y a ${m} min`;
    const h = Math.round(m / 60); if (h < 24) return `il y a ${h} h`;
    return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' à ' + new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  };
  const heure = (d) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const TEL = C.telephone || '';
  const STATUTS = {
    attente: { court: 'Dépôt attendu', long: 'Commande enregistrée, dépôt attendu', aide: 'Fais ton dépôt NITA ou Amana, puis ajoute son code ci-dessous.' },
    recue: { court: 'À vérifier', long: 'Commande reçue', aide: 'Cata cherche ton dépôt.' },
    payee: { court: 'Payée', long: 'Dépôt retrouvé', aide: 'Ta commande est en préparation.' },
    route: { court: 'En route', long: 'En route', aide: 'Le livreur ou le car est en chemin.' },
    livree: { court: 'Livrée', long: 'Livrée', aide: 'Merci pour ta confiance.' },
    annulee: { court: 'Introuvable', long: 'Dépôt introuvable', aide: `Cata ne retrouve pas ce dépôt. Corrige le code ci-dessous ou appelle-la au ${TEL} avec la photo de ton reçu.` },
  };
  const ORDRE = ['recue', 'payee', 'route', 'livree'];
  const coche = (double) => `<svg class="coche${double ? ' double' : ''}" viewBox="0 0 ${double ? 22 : 16} 12" aria-hidden="true"><path d="M1 6.5 5 10.5 14.5 1"/>${double ? '<path d="M8.6 9.4 9.7 10.5 19.2 1"/>' : ''}</svg>`;
  // Formulaire pour ajouter ou corriger le code du dépôt (commande enregistrée sans code, ou dépôt introuvable).
  const formCode = (c) => ['attente', 'annulee'].includes(c.statut) ? `<form class="formulaire ajout-code" data-form-code-depot="${esc(c.num)}"><div class="champ"><label for="code-depot">Code ou référence du dépôt</label><input id="code-depot" name="code" required minlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(c.paiement.code || '')}"></div><button class="bouton bouton-plein" type="submit">Envoyer le code à Cata</button></form>` : '';
  function brancherFormCode(zone, apres) {
    const f = $('[data-form-code-depot]', zone); if (!f) return;
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (!f.reportValidity()) return;
      const c = etat.commandes.find((x) => x.num === f.dataset.formCodeDepot); if (!c) return;
      c.paiement.code = f.elements.code.value.trim().toUpperCase(); c.statut = 'recue';
      c.historique = [{ statut: 'recue', date: Date.now() }]; sauver();
      toast('Code envoyé : Cata cherche ton dépôt.'); apres(c);
    });
  }
  function piste(c) {
    if (c.statut === 'attente') return `<ol class="piste"><li class="fait actuel"><b>${coche(false)} Commande enregistrée</b><span>${heure(c.date)}</span><em>${esc(STATUTS.attente.aide)}</em></li><li><b>${coche(true)} Dépôt retrouvé</b></li><li><b>${coche(true)} En route</b></li><li><b>${coche(true)} Livrée</b></li></ol>`;
    if (c.statut === 'annulee') return `<ol class="piste annulee"><li class="fait"><b>${coche(false)} Commande reçue</b></li><li class="alerte"><b>Dépôt introuvable</b><span>${esc(STATUTS.annulee.aide)}</span></li></ol>`;
    const rang = ORDRE.indexOf(c.statut);
    return `<ol class="piste">${ORDRE.map((s, i) => {
      const h = (c.historique || []).find((x) => x.statut === s);
      return `<li class="${i <= rang ? 'fait' : ''}${i === rang ? ' actuel' : ''}"><b>${coche(i > 0)} ${STATUTS[s].long}</b>${h ? `<span>${heure(h.date)}</span>` : ''}${i === rang ? `<em>${esc(STATUTS[s].aide)}</em>` : ''}</li>`;
    }).join('')}</ol>`;
  }

  /* ---------- Jeu-concours : inscription automatique dès le seuil d'achats payés ---------- */
  const JEU = () => C.concours || {};
  const cleNom = (n) => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const montantProduits = (c) => c.lignes.reduce((s, l) => s + (l.prix || 0) * l.qte, 0);
  const PAYEES = ['payee', 'route', 'livree'];
  // Seules les commandes passées pendant le jeu comptent. En démonstration, toutes comptent pour montrer la liste.
  const pendantLeJeu = (c) => { const j = JEU(); if (C.demo || !j.debutISO) return true; const d = new Date(c.date); const deb = new Date(j.debutISO + 'T00:00:00'), fin = new Date(j.finISO + 'T23:59:59'); return d >= deb && d <= fin; };
  function participantes() {
    const g = {};
    etat.commandes.forEach((c) => {
      const k = cleNom(c.concours?.nom); if (!k || !pendantLeJeu(c)) return;
      const p = (g[k] ||= { nom: c.concours.nom, tel: c.client.tel, ville: c.concours.ville, paye: 0, attente: 0, commandes: [], exemple: true });
      if (PAYEES.includes(c.statut)) p.paye += montantProduits(c); else if (c.statut === 'recue') p.attente += montantProduits(c);
      p.commandes.push(c.num); p.exemple = p.exemple && !!c.exemple;
    });
    const s = JEU().seuil || 15000;
    return Object.values(g).map((p) => ({ ...p, inscrite: p.paye >= s, bientot: p.paye < s && p.paye + p.attente >= s }));
  }
  function statutTirage(nom, montant) {
    const j = JEU(); if (!j.actif) return '';
    const s = j.seuil || 15000;
    const k = cleNom(nom); const p = k ? participantes().find((x) => cleNom(x.nom) === k) : null;
    if (p?.inscrite) return `<b>${esc(p.nom)} est déjà inscrite au tirage.</b> Un nom compte une seule fois : tu peux commander au nom d’une proche pour l’inscrire aussi.`;
    const tot = (p ? p.paye + p.attente : 0) + montant;
    if (tot >= s) return `<b>Cette commande t’inscrit au tirage du ${esc(j.tirage)}</b> : ${esc(j.lot)}. Ton nom est ajouté dès que Cata a vérifié ton paiement.`;
    return `Encore <b>${fmt(s - tot)}</b> de produits (hors livraison) pour être inscrite au tirage du ${esc(j.tirage)} : ${esc(j.lot)}.`;
  }
  function noteTirage(c) {
    const j = JEU(); if (!j.actif || !c.concours?.nom) return '';
    const p = participantes().find((x) => cleNom(x.nom) === cleNom(c.concours.nom)); const s = j.seuil || 15000;
    if (p?.inscrite) return `<p class="tirage">${coche(true)}<span><b>${esc(p.nom)}</b> est inscrite au tirage du ${esc(j.tirage)}.</span></p>`;
    if (p?.bientot) return `<p class="tirage">${coche(false)}<span><b>${esc(p.nom)}</b> sera inscrite au tirage du ${esc(j.tirage)} dès que Cata aura vérifié le paiement.</span></p>`;
    return `<p class="tirage tirage-pas"><span>Encore ${fmt(s - (p ? p.paye + p.attente : 0))} de produits (hors livraison) pour être inscrite au tirage du ${esc(j.tirage)}.</span></p>`;
  }
  function telechargerCSV(nomFichier, lignes) {
    const csv = '﻿' + lignes.map((l) => l.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = nomFichier; a.click();
  }

  /* ---------- Panier ---------- */
  const lignesPanier = () => etat.panier.map((l) => ({ ...l, p: produit(l.id) })).filter((l) => l.p && l.p.prix && !l.p.cache);
  const totalPanier = () => lignesPanier().reduce((s, l) => s + l.p.prix * l.qte, 0);
  const nbArticles = () => lignesPanier().reduce((s, l) => s + l.qte, 0);
  function ajouter(id, q = 1) {
    const p = produit(id);
    if (!p || p.rupture || !p.prix) { toast(p?.rupture ? 'Ce produit est en rupture pour le moment.' : 'Prix pas encore fixé par Cata.'); return false; }
    const l = etat.panier.find((x) => x.id === id);
    if (l) l.qte = Math.min(20, l.qte + q); else etat.panier.push({ id, qte: q });
    sauver(); majPanier(true);
    toast(`${p.nom} ajouté au panier`);
    return true;
  }
  function majPanier(bond) {
    const n = nbArticles();
    $$('[data-panier-nombre]').forEach((e) => { e.textContent = n; e.hidden = !n; if (bond) { e.classList.remove('bond'); void e.offsetWidth; e.classList.add('bond'); } });
    const barre = $('[data-barre-panier]');
    if (barre) {
      const cacher = !n || ['panier', 'commande', 'confirmation'].includes(PAGE) || PAGE.startsWith('espace');
      barre.hidden = cacher;
      const t = $('[data-barre-texte]', barre); if (t) t.textContent = `${n} article${n > 1 ? 's' : ''} · ${fmt(totalPanier())}`;
      corps.classList.toggle('avec-barre', !cacher);
    }
  }

  /* ---------- Prix, ruptures et bandeau venus de l'espace ---------- */
  function appliquerReglages() {
    $$('[data-produit]').forEach((el) => {
      const p = produit(el.dataset.produit); if (!p) return;
      el.hidden = !!p.cache;
      $$('[data-prix]', el).forEach((x) => { x.textContent = p.prix ? fmt(p.prix) : 'Prix à demander'; });
      $$('[data-etat]', el).forEach((x) => { x.hidden = !p.rupture; x.textContent = 'Rupture'; });
      $$('[data-ajouter], [data-ajouter-fiche], [data-commander-fiche]', el).forEach((b) => { b.disabled = !!p.rupture || !p.prix; });
    });
    const r = etat.reglages;
    $$('[data-bandeau]').forEach((b) => { b.hidden = !r.bandeau; const t = $('[data-bandeau-texte]', b); if (t) t.textContent = r.bandeau || ''; });
    $$('[data-reglage]').forEach((e) => { const v = e.dataset.reglage.split('.').reduce((o, k) => o?.[k], r); if (v != null && v !== '') e.textContent = typeof v === 'number' ? fmt(v) : v; });
    $$('[data-ferme]').forEach((e) => { e.hidden = r.ouvert !== false; });
  }

  /* ---------- Carte produit (pour les produits ajoutés et la recherche) ---------- */
  function carte(p) {
    return `<article class="carte" data-produit="${esc(p.id)}" data-categorie="${esc(p.categorie)}" data-besoins="${esc((p.besoins || []).join(' '))}" data-nom="${esc((p.nom + ' ' + (p.marque || '')).toLowerCase())}">
      <a class="carte-image" href="${lienProduit(p)}">${p.images?.[0] ? `<img src="${img(p.images[0])}" alt="${esc(p.nom)}" loading="lazy" width="600" height="600">` : '<span class="sans-photo">Photo à venir</span>'}<span class="etiquette" data-etat hidden>Rupture</span></a>
      <h3><a href="${lienProduit(p)}">${esc(p.nom)}</a></h3>
      <p class="carte-ligne"><span class="prix" data-prix>${p.prix ? fmt(p.prix) : 'Prix à demander'}</span><button class="ajout" type="button" data-ajouter="${esc(p.id)}" aria-label="Ajouter ${esc(p.nom)} au panier"><span aria-hidden="true">+</span></button></p>
    </article>`;
  }

  /* ---------- Boutique : filtres et recherche ---------- */
  function pageBoutique() {
    const grille = $('[data-grille]'); if (!grille) return;
    etat.ajoutes.forEach((p) => { if (!$(`[data-produit="${CSS.escape(p.id)}"]`, grille)) grille.insertAdjacentHTML('afterbegin', carte(p)); });
    const champ = $('[data-recherche]'), vide = $('[data-vide]');
    let filtre = new URLSearchParams(location.search).get('besoin') ? 'besoin:' + new URLSearchParams(location.search).get('besoin') : (new URLSearchParams(location.search).get('rayon') ? 'categorie:' + new URLSearchParams(location.search).get('rayon') : 'tout');
    const appliquer = () => {
      const q = (champ?.value || '').trim().toLowerCase();
      let n = 0;
      $$('[data-produit]', grille).forEach((c) => {
        const p = produit(c.dataset.produit);
        const [k, v] = filtre.split(':');
        const okF = filtre === 'tout' || (k === 'categorie' && c.dataset.categorie === v) || (k === 'besoin' && c.dataset.besoins.split(' ').includes(v));
        const okQ = !q || c.dataset.nom.includes(q);
        c.hidden = !(okF && okQ) || !!p?.cache; if (!c.hidden) n++;
      });
      if (vide) vide.hidden = n > 0;
      $$('[data-filtre]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filtre === filtre)));
      const compte = $('[data-compte]'); if (compte) compte.textContent = `${n} produit${n > 1 ? 's' : ''}`;
    };
    $$('[data-filtre]').forEach((b) => b.addEventListener('click', () => { filtre = b.dataset.filtre; appliquer(); }));
    champ?.addEventListener('input', appliquer);
    appliquer();
    grille.addEventListener('click', (e) => { const a = e.target.closest('a[href*="?voir="]'); if (a) { e.preventDefault(); ouvrirNouveau(new URL(a.href).searchParams.get('voir')); } });
    const voir = new URLSearchParams(location.search).get('voir'); if (voir) ouvrirNouveau(voir);
  }

  /* ---------- Fiche produit ---------- */
  // Fiche d'un produit ajouté par Cata dans son espace : ouverte en fenêtre dans la boutique (boutique.html?voir=id).
  const ficheHTML = (p) => `<section class="fiche fiche-mini" data-fiche="${esc(p.id)}" data-produit="${esc(p.id)}"><div class="galerie">${p.images?.[0] ? `<img src="${img(p.images[0])}" alt="${esc(p.nom)}">` : '<span class="sans-photo">Photo à venir</span>'}</div>
    <div class="fiche-texte"><p class="rayon">Nouveau · ${esc((C.categories.find((c) => c.id === p.categorie) || {}).nom || '')}</p><h2>${esc(p.nom)}</h2><p class="prix-fiche"><span data-prix>${fmt(p.prix)}</span> <span class="etiquette" data-etat hidden>Rupture</span></p>
    ${p.effets?.length ? `<p class="bulle bulle-cata">${esc(p.effets.join(' '))}</p>` : ''}
    ${quantiteHTML()}<div class="fiche-actions"><button class="bouton" type="button" data-ajouter-fiche="${esc(p.id)}">Ajouter au panier</button><button class="bouton bouton-plein" type="button" data-commander-fiche="${esc(p.id)}">Commander maintenant</button></div></div></section>`;
  function ouvrirNouveau(id) {
    const p = produit(id); if (!p) return;
    const d = document.createElement('dialog'); d.className = 'dialogue-fiche';
    d.innerHTML = `<button class="fermer-x" type="button" aria-label="Fermer">×</button>${ficheHTML(p)}`;
    document.body.append(d); d.showModal(); appliquerReglages(); brancherFiche($('[data-fiche]', d));
    $('.fermer-x', d).addEventListener('click', () => { d.close(); d.remove(); });
  }
  function pageProduit() { brancherFiche($('[data-fiche]')); }
  function brancherFiche(fiche) {
    if (!fiche) return;
    const id = fiche.dataset.fiche;
    const qte = () => Number($('[data-qte-valeur]', fiche)?.textContent || 1);
    $$('[data-qte-moins], [data-qte-plus]', fiche).forEach((b) => b.addEventListener('click', () => {
      const v = $('[data-qte-valeur]', fiche); const n = Math.max(1, Math.min(20, qte() + (b.hasAttribute('data-qte-plus') ? 1 : -1)));
      v.textContent = n; $('[data-qte-moins]', fiche).disabled = n <= 1;
    }));
    $('[data-ajouter-fiche]', fiche)?.addEventListener('click', () => ajouter(id, qte()));
    $('[data-commander-fiche]', fiche)?.addEventListener('click', () => { if (ajouter(id, qte())) location.href = BASE + 'commande.html'; });
    $$('[data-vignette]', fiche).forEach((v) => v.addEventListener('click', () => {
      const grand = $('[data-image-grande]', fiche); if (grand) { grand.src = v.dataset.vignette; }
      $$('[data-vignette]', fiche).forEach((x) => x.setAttribute('aria-pressed', String(x === v)));
    }));
  }
  const quantiteHTML = () => `<div class="quantite" role="group" aria-label="Quantité"><button type="button" data-qte-moins aria-label="Une de moins" disabled>−</button><span data-qte-valeur aria-live="polite">1</span><button type="button" data-qte-plus aria-label="Une de plus">+</button></div>`;

  /* ---------- Panier (page) ---------- */
  function pagePanier() {
    const zone = $('[data-panier-liste]'); if (!zone) return;
    // Lien préparé par l'assistante : panier.html?ajout=id:qte,id:qte
    const ajout = new URLSearchParams(location.search).get('ajout');
    if (ajout) {
      let n = 0;
      ajout.split(',').forEach((x) => { const [id, q] = x.split(':'); const p = produit(id); if (p && p.prix && !p.rupture) { const l = etat.panier.find((y) => y.id === id); const qte = Math.max(1, Math.min(20, Number(q) || 1)); if (l) l.qte = qte; else etat.panier.push({ id, qte }); n++; } });
      sauver(); history.replaceState(null, '', location.pathname);
      if (n) toast('L’assistante a préparé ton panier.');
    }
    const dessiner = () => {
      const ls = lignesPanier();
      $('[data-panier-vide]').hidden = ls.length > 0;
      $('[data-panier-plein]').hidden = ls.length === 0;
      zone.innerHTML = ls.map((l) => `<li class="ligne" data-ligne="${esc(l.id)}">
        <a href="${lienProduit(l.p)}" class="ligne-image">${l.p.images?.[0] ? `<img src="${img(l.p.images[0])}" alt="" width="96" height="96">` : ''}</a>
        <div><a href="${lienProduit(l.p)}" class="ligne-nom">${esc(l.p.nom)}</a><p class="ligne-prix">${fmt(l.p.prix)}</p>
        <div class="quantite petite" role="group" aria-label="Quantité de ${esc(l.p.nom)}"><button type="button" data-moins="${esc(l.id)}" aria-label="Une de moins">−</button><span>${l.qte}</span><button type="button" data-plus="${esc(l.id)}" aria-label="Une de plus">+</button></div></div>
        <p class="ligne-total">${fmt(l.p.prix * l.qte)}<button type="button" class="lien-retirer" data-retirer="${esc(l.id)}">Retirer</button></p></li>`).join('');
      $('[data-panier-total]').textContent = fmt(totalPanier());
      majPanier();
    };
    zone.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const id = b.dataset.moins || b.dataset.plus || b.dataset.retirer; const l = etat.panier.find((x) => x.id === id); if (!l) return;
      if (b.dataset.plus) l.qte = Math.min(20, l.qte + 1);
      if (b.dataset.moins) l.qte -= 1;
      if (b.dataset.retirer || l.qte < 1) etat.panier = etat.panier.filter((x) => x.id !== id);
      sauver(); dessiner();
    });
    dessiner();
  }

  /* ---------- Commande ---------- */
  function pageCommande() {
    const form = $('[data-form-commande]'); if (!form) return;
    const recap = $('[data-recap]');
    const r = etat.reglages;
    if (r.ouvert === false) { form.hidden = true; $('[data-commande-fermee]').hidden = false; return; }
    if (!lignesPanier().length) { form.hidden = true; $('[data-commande-vide]').hidden = false; return; }
    const zones = r.zones || C.reglages.zones || [];
    const zone = () => zones.find((z) => z.id === form.elements.mode.value) || zones[0] || { id: 'niamey', nom: 'Niamey', champs: 'niamey' };
    const frais = () => zone().frais || 0;
    const total = () => totalPanier() + frais();
    const dessiner = () => {
      const z = zone(), moyen = form.elements.moyen.value;
      $$('[data-si-mode]', form).forEach((g) => { const on = g.dataset.siMode === z.champs; g.hidden = !on; $$('input, select, textarea', g).forEach((i) => { i.disabled = !on; }); });
      const tirage = $('[data-tirage]', form);
      if (tirage) { const t = statutTirage(form.elements.nom.value, totalPanier()); tirage.hidden = !t; if (t) tirage.innerHTML = t; }
      $$('[data-si-moyen]', form).forEach((z) => { z.hidden = z.dataset.siMoyen !== moyen; });
      $$('[data-montant]', form).forEach((m) => { m.textContent = fmt(total()); });
      const compte = moyen ? r[moyen] : null;
      $$('[data-compte-nom]', form).forEach((e) => { e.textContent = compte?.nom || 'Catalina André'; });
      $$('[data-compte-numero]', form).forEach((e) => { e.textContent = compte?.numero || ''; });
      const zc = $('[data-zone-code]', form); zc.hidden = !moyen; $$('input', zc).forEach((i) => { i.disabled = !moyen; });
      if (recap) recap.innerHTML = lignesPanier().map((l) => `<li><span>${l.qte} × ${esc(l.p.nom)}</span><b>${fmt(l.p.prix * l.qte)}</b></li>`).join('')
        + `<li class="frais"><span>Livraison : ${esc(z.nom)}</span><b>${z.frais ? fmt(z.frais) : esc(z.fraisTexte || 'à confirmer')}</b></li>`
        + `<li class="total"><span>À envoyer</span><b>${fmt(total())}</b></li>`;
    };
    form.addEventListener('change', dessiner);
    form.elements.nom.addEventListener('input', () => { const t = $('[data-tirage]', form); if (t && !t.hidden) t.innerHTML = statutTirage(form.elements.nom.value, totalPanier()); });
    $('[data-photo-recu]', form)?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0]; const ap = $('[data-photo-apercu]', form);
      form.dataset.recu = f ? await reduire(f, 900) : ''; if (ap) { ap.hidden = !f; ap.src = form.dataset.recu || ''; }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      const d = Object.fromEntries(new FormData(form));
      const tel = (d.tel || '').replace(/\s+/g, ' ').trim();
      const z = zone();
      const c = {
        num: 'CATA-' + etat.prochain++, date: Date.now(), ici: true,
        client: { nom: d.nom.trim(), tel, whatsapp: (d.whatsapp || '').trim() },
        livraison: z.champs === 'niamey' ? { mode: z.id, zone: z.nom, quartier: d.quartier.trim(), repere: (d.repere || '').trim() } : { mode: z.id, zone: z.nom, ville: d.ville.trim(), compagnie: (d.compagnie || '').trim(), destinataire: (d.destinataire || '').trim() },
        concours: { nom: (d.nom_tirage || d.nom).trim(), ville: z.champs === 'niamey' ? 'Niamey' : d.ville.trim() },
        paiement: { moyen: d.moyen, code: d.code.trim().toUpperCase(), recu: form.dataset.recu || '' },
        lignes: lignesPanier().map((l) => ({ id: l.id, nom: l.p.nom, prix: l.p.prix, qte: l.qte })),
        frais: frais(), note: (d.note || '').trim(),
        statut: d.code?.trim() ? 'recue' : 'attente', historique: [{ statut: d.code?.trim() ? 'recue' : 'attente', date: Date.now() }],
      };
      c.total = c.lignes.reduce((s, l) => s + l.prix * l.qte, 0) + c.frais;
      etat.commandes.unshift(c); etat.panier = [];
      if (!sauver()) { c.paiement.recu = ''; etat.commandes[0] = c; sauver(); }
      try { sessionStorage.setItem('cata-derniere', c.num); localStorage.setItem('cata-tel', tel); } catch {}
      location.href = `${BASE}confirmation.html?n=${encodeURIComponent(c.num)}`;
    });
    try { const t = localStorage.getItem('cata-tel'); if (t && !form.elements.tel.value) form.elements.tel.value = t; } catch {}
    dessiner();
  }
  function reduire(fichier, max) {
    return new Promise((ok) => {
      const lecteur = new FileReader();
      lecteur.onload = () => { const im = new Image(); im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height)); const cv = document.createElement('canvas');
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        ok(cv.toDataURL('image/jpeg', 0.72)); }; im.onerror = () => ok(''); im.src = lecteur.result; };
      lecteur.onerror = () => ok(''); lecteur.readAsDataURL(fichier);
    });
  }

  /* ---------- Confirmation ---------- */
  function pageConfirmation() {
    const zone = $('[data-recu]'); if (!zone) return;
    const n = new URLSearchParams(location.search).get('n') || (() => { try { return sessionStorage.getItem('cata-derniere'); } catch { return null; } })();
    const c = etat.commandes.find((x) => x.num === n);
    if (!c) { zone.innerHTML = `<p class="vide-texte">Aucune commande à afficher ici. <a href="${BASE}suivi.html">Retrouver une commande</a></p>`; return; }
    const moyen = (C.moyens.find((m) => m.id === c.paiement.moyen) || {}).nom || c.paiement.moyen;
    const compte = etat.reglages[c.paiement.moyen] || {};
    const dessiner = (c) => {
      zone.innerHTML = `<p class="recu-tete">${coche(false)} ${c.statut === 'attente' ? 'Commande enregistrée' : 'Commande reçue'}</p>
      <p class="recu-num">${esc(c.num)}</p>
      <p class="recu-aide">Garde ce numéro : il te sert à suivre ta commande, sans écrire à Cata.</p>
      ${C.demo ? '<p class="avertissement-demo">Démonstration : n’envoie pas d’argent. Cette commande reste sur ce téléphone.</p>' : ''}
      <dl class="recu-detail"><div><dt>Dépôt ${esc(moyen)}</dt><dd>${esc(compte.nom || '')} ${esc(compte.numero || '')}</dd></div><div><dt>Code du dépôt</dt><dd class="code">${esc(c.paiement.code || 'pas encore donné')}</dd></div>
      <div><dt>Montant</dt><dd>${fmt(c.total)}</dd></div><div><dt>${c.livraison.mode === 'niamey' ? 'Livraison' : 'Envoi'}</dt><dd>${esc(c.livraison.mode === 'niamey' ? `Niamey, ${c.livraison.quartier}` : `${c.livraison.ville}${c.livraison.compagnie ? ', ' + c.livraison.compagnie : ''}`)}</dd></div></dl>
      ${piste(c)}${formCode(c)}${noteTirage(c)}`;
      brancherFormCode(zone, dessiner);
    };
    dessiner(c);
    const lien = $('[data-lien-suivi]'); if (lien) lien.href = `${BASE}suivi.html?n=${encodeURIComponent(c.num)}`;
  }

  /* ---------- Suivi ---------- */
  function pageSuivi() {
    const form = $('[data-form-suivi]'), res = $('[data-suivi-resultat]'); if (!form || !res) return;
    const chercher = (num, fin) => etat.commandes.find((c) => c.num.toUpperCase() === num.trim().toUpperCase().replace(/^(\d)/, 'CATA-$1') && (!fin || c.client.tel.replace(/\D/g, '').endsWith(fin.replace(/\D/g, ''))));
    const montrer = (c) => {
      res.hidden = false;
      res.innerHTML = c ? `<h2>${esc(c.num)}</h2><p class="suivi-statut statut-${c.statut}">${esc(STATUTS[c.statut].long)}</p>${piste(c)}${formCode(c)}${noteTirage(c)}
        <ul class="recap">${c.lignes.map((l) => `<li><span>${l.qte} × ${esc(l.nom)}</span><b>${fmt(l.prix * l.qte)}</b></li>`).join('')}<li class="total"><span>Total</span><b>${fmt(c.total)}</b></li></ul>`
        : `<p class="vide-texte">Aucune commande avec ce numéro et ce téléphone. Vérifie le numéro écrit sur ta confirmation (il commence par CATA-) et les 4 derniers chiffres du numéro joignable donné à la commande.</p>`;
      if (c) { brancherFormCode(res, montrer); res.focus(); }
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!form.reportValidity()) return; montrer(chercher(form.elements.num.value, form.elements.fin.value)); });
    const n = new URLSearchParams(location.search).get('n');
    if (n) { form.elements.num.value = n; const c = etat.commandes.find((x) => x.num === n); if (c) montrer(c); }
    const mes = $('[data-mes-commandes]');
    if (mes) {
      const ici = etat.commandes.filter((c) => c.ici);
      mes.closest('section').hidden = !ici.length;
      mes.innerHTML = ici.map((c) => `<li><a href="?n=${encodeURIComponent(c.num)}"><b>${esc(c.num)}</b><span>${ilYa(c.date)} · ${fmt(c.total)}</span><span class="pastille statut-${c.statut}">${esc(STATUTS[c.statut].court)}</span></a></li>`).join('');
    }
  }

  /* ---------- Espace vendeuse ---------- */
  const SESSION = 'cata-espace';
  function porteEspace() {
    const ouvert = (() => { try { return sessionStorage.getItem(SESSION) === 'oui'; } catch { return false; } })();
    const porte = $('[data-porte]'), contenu = $('[data-espace]');
    if (!porte || !contenu) return false;
    porte.hidden = ouvert; contenu.hidden = !ouvert;
    if (!ouvert) {
      const f = $('[data-form-code]', porte);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        if (f.elements.code.value.trim() === String(etat.reglages.code || C.reglages.code)) { try { sessionStorage.setItem(SESSION, 'oui'); } catch {} location.reload(); }
        else { toast('Code incorrect.'); f.elements.code.select(); }
      });
    }
    const sortir = $('[data-sortir]');
    if (sortir) sortir.hidden = !ouvert; // rien à fermer tant que l'espace n'est pas ouvert
    sortir?.addEventListener('click', () => { try { sessionStorage.removeItem(SESSION); } catch {} location.reload(); });
    return ouvert;
  }

  function messageWhatsApp(c) {
    const pre = c.client.nom.split(' ')[0];
    const t = {
      attente: `Bonjour ${pre}, c’est Cata 💙 J’ai bien ta commande ${c.num}. Quand ton dépôt NITA ou Amana est fait, ajoute son code dans le suivi de ta commande.`,
      recue: `Bonjour ${pre}, c’est Cata 💙 J’ai bien reçu ta commande ${c.num}. Je cherche ton dépôt et je reviens vers toi.`,
      payee: `Bonjour ${pre}, c’est Cata 💙 Ton paiement pour la commande ${c.num} est bien reçu. Je prépare ton colis.`,
      route: `Bonjour ${pre}, c’est Cata 💙 Ta commande ${c.num} est en route. Garde ton téléphone allumé.`,
      livree: `Bonjour ${pre}, c’est Cata 💙 Merci pour ta commande ${c.num}. À très vite !`,
      annulee: `Bonjour ${pre}, c’est Cata 💙 Je ne trouve pas ton transfert pour la commande ${c.num} (code ${c.paiement.code}). Peux-tu vérifier le code ?`,
    }[c.statut];
    const num = (c.client.whatsapp || c.client.tel).replace(/\D/g, '');
    return `https://wa.me/${num.length === 8 ? '227' + num : num}?text=${encodeURIComponent(t)}`;
  }

  let filtreCommandes = 'recue';
  function pageEspaceCommandes() {
    const liste = $('[data-liste-commandes]'); if (!liste) return;
    const recherche = $('[data-recherche-commande]');
    const dessiner = () => {
      const cs = etat.commandes;
      const aujourd = new Date(); aujourd.setHours(0, 0, 0, 0);
      const compte = (s) => cs.filter((c) => c.statut === s || (s === 'recue' && c.statut === 'attente')).length;
      $$('[data-compteur]').forEach((e) => { e.textContent = compte(e.dataset.compteur); });
      $$('[data-onglet]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.onglet === filtreCommandes)));
      const encaisse = cs.filter((c) => c.statut !== 'recue' && c.statut !== 'annulee' && (c.historique.find((h) => h.statut === 'payee')?.date || 0) >= aujourd.getTime()).reduce((s, c) => s + c.total, 0);
      const e = $('[data-encaisse]'); if (e) e.textContent = fmt(encaisse);
      const q = (recherche?.value || '').trim().toLowerCase();
      const vues = cs.filter((c) => (q ? [c.num, c.client.nom, c.client.tel, c.paiement.code].join(' ').toLowerCase().includes(q) : (filtreCommandes === 'tout' || c.statut === filtreCommandes || (filtreCommandes === 'recue' && c.statut === 'attente'))));
      liste.innerHTML = vues.length ? vues.map(carteCommande).join('') : `<li class="vide-texte">Rien ici pour le moment.</li>`;
      const vide = cs.filter((c) => c.statut === 'recue').length;
      document.title = (vide ? `(${vide}) ` : '') + 'Mes commandes · Cata cosmétique';
    };
    pageEspaceCommandes.dessiner = dessiner;
    $$('[data-onglet]').forEach((b) => b.addEventListener('click', () => { filtreCommandes = b.dataset.onglet; if (recherche) recherche.value = ''; dessiner(); }));
    recherche?.addEventListener('input', dessiner);
    liste.addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]'); if (!b) return;
      const c = etat.commandes.find((x) => x.num === b.dataset.num); if (!c) return;
      const a = b.dataset.action;
      if (a === 'whatsapp') {
        if (c.exemple) { e.preventDefault(); toast('Commande d’exemple : sur une vraie commande, WhatsApp s’ouvre avec ce message prêt.'); }
        return;
      }
      if (a === 'recu') { const v = $('[data-visionneuse]'); if (v) { $('img', v).src = c.paiement.recu; v.showModal(); } return; }
      const vers = { verifier: 'payee', introuvable: 'annulee', route: 'route', livree: 'livree', reprendre: 'recue' }[a];
      if (!vers) return;
      c.statut = vers; c.historique = (c.historique || []).filter((h) => h.statut !== vers && (vers !== 'recue' || h.statut === 'recue')); c.historique.push({ statut: vers, date: Date.now() });
      if (vers === 'recue') c.historique = [{ statut: 'recue', date: c.date }];
      sauver(); dessiner();
      toast({ payee: `${c.num} : dépôt retrouvé. La cliente voit les deux coches bleues.`, annulee: `${c.num} : marquée dépôt introuvable.`, route: `${c.num} : en route.`, livree: `${c.num} : livrée.`, recue: `${c.num} : remise à vérifier.` }[vers]);
    });
    $('[data-preparer]')?.addEventListener('click', () => {
      const tot = {};
      etat.commandes.filter((c) => c.statut === 'payee').forEach((c) => c.lignes.forEach((l) => { tot[l.nom] = (tot[l.nom] || 0) + l.qte; }));
      const d = $('[data-dialogue-preparer]'); const ul = $('ul', d);
      ul.innerHTML = Object.keys(tot).length ? Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([n, q]) => `<li><b>${q}</b> ${esc(n)}</li>`).join('') : '<li>Aucune commande payée à préparer.</li>';
      d.showModal();
    });
    $('[data-exporter]')?.addEventListener('click', () => {
      const lignes = [['Numéro', 'Date', 'Cliente', 'Téléphone', 'Livraison', 'Articles', 'Total (F CFA)', 'Moyen', 'Code de transfert', 'Statut']]
        .concat(etat.commandes.map((c) => [c.num, heure(c.date), c.client.nom, c.client.tel, c.livraison.mode === 'niamey' ? `Niamey, ${c.livraison.quartier}, ${c.livraison.repere}` : `${c.livraison.zone || ''} ${c.livraison.ville}, ${c.livraison.compagnie}, ${c.livraison.destinataire || ''}`, c.lignes.map((l) => `${l.qte} x ${l.nom}`).join(' + '), c.total, c.paiement.moyen.toUpperCase(), c.paiement.code, STATUTS[c.statut].court]));
      telechargerCSV(`commandes-cata-${new Date().toISOString().slice(0, 10)}.csv`, lignes);
      toast('Fichier des commandes téléchargé (s’ouvre dans Excel).');
    });
    $$('dialog [data-fermer]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
    dessiner();
    setInterval(dessiner, 60000);
  }
  function carteCommande(c) {
    const moyen = (C.moyens.find((m) => m.id === c.paiement.moyen) || {}).nom || c.paiement.moyen;
    const lieu = c.livraison.mode === 'niamey' ? `Niamey · ${c.livraison.quartier}${c.livraison.repere ? ', ' + c.livraison.repere : ''}` : `Expédition · ${c.livraison.ville}${c.livraison.compagnie ? ' (' + c.livraison.compagnie + ')' : ''}`;
    const actions = {
      attente: '',
      recue: `<button class="bouton bouton-plein" data-action="verifier" data-num="${c.num}">${coche(true)} Dépôt retrouvé</button><button class="bouton bouton-discret" data-action="introuvable" data-num="${c.num}">Introuvable</button>`,
      payee: `<button class="bouton bouton-plein" data-action="route" data-num="${c.num}">Remise au livreur</button>`,
      route: `<button class="bouton bouton-plein" data-action="livree" data-num="${c.num}">Livrée</button>`,
      livree: '',
      annulee: `<button class="bouton bouton-discret" data-action="reprendre" data-num="${c.num}">Remettre à vérifier</button>`,
    }[c.statut];
    return `<li class="commande statut-${c.statut}${c.ici ? ' nouvelle' : ''}">
      <div class="commande-tete"><b>${esc(c.num)}</b><span>${ilYa(c.date)}</span><span class="pastille statut-${c.statut}">${STATUTS[c.statut].court}</span>${c.exemple ? '<span class="exemple">exemple</span>' : ''}</div>
      <p class="commande-client"><b>${esc(c.client.nom)}</b> · ${esc(c.client.tel)}</p>
      <p class="commande-lieu">${esc(lieu)}</p>
      <p class="commande-articles">${c.lignes.map((l) => `${l.qte} × ${esc(l.nom)}`).join('<br>')}</p>
      <div class="commande-paiement"><span>${esc(moyen)}</span><span class="code" title="Code de transfert à retrouver dans ton historique ${esc(moyen)}">${esc(c.paiement.code)}</span><b>${fmt(c.total)}</b>${c.paiement.recu ? `<button class="lien" type="button" data-action="recu" data-num="${c.num}">Voir la capture</button>` : ''}</div>
      ${c.note ? `<p class="commande-note">« ${esc(c.note)} »</p>` : ''}
      <div class="commande-actions">${actions}<a class="bouton bouton-whatsapp" data-action="whatsapp" data-num="${c.num}" href="${c.exemple ? '#' : messageWhatsApp(c)}" target="_blank" rel="noopener"${c.exemple ? ' data-bouton-ok' : ''}>WhatsApp</a></div>
    </li>`;
  }

  function pageEspaceProduits() {
    const liste = $('[data-liste-produits]'); if (!liste) return;
    const dessiner = () => {
      liste.innerHTML = tousProduits().map((p) => `<li class="produit-ligne${p.cache ? ' cache' : ''}" data-id="${esc(p.id)}">
        ${p.images?.[0] ? `<img src="${img(p.images[0])}" alt="" width="64" height="64">` : '<span class="sans-photo mini">?</span>'}
        <div><b>${esc(p.nom)}</b><label class="prix-champ">Prix <input type="number" inputmode="numeric" min="0" step="250" value="${p.prix ?? ''}" data-champ-prix aria-label="Prix de ${esc(p.nom)} en F CFA"> F</label></div>
        <div class="bascules"><label><input type="checkbox" data-champ-rupture ${p.rupture ? 'checked' : ''}> Rupture</label><label><input type="checkbox" data-champ-cache ${p.cache ? 'checked' : ''}> Caché</label></div></li>`).join('');
    };
    liste.addEventListener('change', (e) => {
      const li = e.target.closest('[data-id]'); if (!li) return; const id = li.dataset.id;
      const m = (etat.produits[id] ||= {});
      if (e.target.matches('[data-champ-prix]')) m.prix = e.target.value === '' ? null : Number(e.target.value);
      if (e.target.matches('[data-champ-rupture]')) m.rupture = e.target.checked;
      if (e.target.matches('[data-champ-cache]')) { m.cache = e.target.checked; li.classList.toggle('cache', m.cache); }
      sauver(); toast('Enregistré. La boutique est à jour.');
    });
    const f = $('[data-form-ajout]');
    f?.elements.photo?.addEventListener('change', async (e) => { const fi = e.target.files?.[0]; f.dataset.photo = fi ? await reduire(fi, 700) : ''; const ap = $('[data-ajout-apercu]', f); if (ap) { ap.hidden = !fi; ap.src = f.dataset.photo; } });
    f?.addEventListener('submit', (e) => {
      e.preventDefault(); if (!f.reportValidity()) return;
      const d = Object.fromEntries(new FormData(f));
      const id = 'ajout-' + Date.now().toString(36);
      etat.ajoutes.unshift({ id, ajoute: true, nom: d.nom.trim(), prix: Number(d.prix), categorie: d.categorie, besoins: [], effets: d.effets ? [d.effets.trim()] : [], images: f.dataset.photo ? [f.dataset.photo] : [] });
      if (!sauver()) { etat.ajoutes.shift(); return; }
      f.reset(); f.dataset.photo = ''; const ap = $('[data-ajout-apercu]', f); if (ap) ap.hidden = true;
      dessiner(); toast('Produit ajouté : il est déjà dans la boutique.');
    });
    dessiner();
  }

  function pageEspaceReglages() {
    const f = $('[data-form-reglages]'); if (!f) return;
    const r = etat.reglages;
    const remplir = () => {
      f.elements.amana_nom.value = r.amana?.nom || ''; f.elements.amana_numero.value = r.amana?.numero || '';
      f.elements.nita_nom.value = r.nita?.nom || ''; f.elements.nita_numero.value = r.nita?.numero || '';
      f.elements.fraisNiamey.value = r.fraisNiamey ?? ''; f.elements.bandeau.value = r.bandeau || '';
      f.elements.ouvert.checked = r.ouvert !== false; f.elements.code.value = r.code || '';
    };
    f.addEventListener('submit', (e) => {
      e.preventDefault(); if (!f.reportValidity()) return;
      const d = new FormData(f);
      etat.reglages = { ...r, amana: { nom: d.get('amana_nom').trim(), numero: d.get('amana_numero').trim() }, nita: { nom: d.get('nita_nom').trim(), numero: d.get('nita_numero').trim() },
        fraisNiamey: d.get('fraisNiamey') === '' ? null : Number(d.get('fraisNiamey')), bandeau: d.get('bandeau').trim(), ouvert: f.elements.ouvert.checked, code: d.get('code').trim() || r.code };
      sauver(); toast('Réglages enregistrés. La boutique est à jour.');
    });
    $('[data-remettre]')?.addEventListener('click', () => {
      const d = $('[data-dialogue-remettre]'); d.showModal();
    });
    $('[data-confirmer-remettre]')?.addEventListener('click', () => { try { localStorage.removeItem(CLE); } catch {} location.reload(); });
    $$('dialog [data-fermer]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
    remplir();
  }

  /* ---------- Assistante (démonstration branchée sur /api/discuter) ---------- */
  function pageAssistante() {
    const form = $('[data-form-assistante]'), fil = $('[data-fil]'); if (!form || !fil) return;
    const cfg = C.assistant || {};
    const url = cfg.url || '/api/discuter';
    const cle = new URLSearchParams(location.search).get('cle') || cfg.cle || '';
    const histo = [];
    const lien = (t) => esc(t).replace(/(https?:\/\/[^\s<]+|(?:\/|\.\.\/)?(?:panier|suivi|produit\/[\w-]+|boutique|commande)\.html[^\s<]*)/g, (u) => {
      const href = /^https?:/.test(u) ? u : BASE + u.replace(/^\.?\.?\//, '');
      return `<a href="${href}">${/panier\.html/.test(u) ? 'Ouvrir mon panier préparé' : /suivi\.html/.test(u) ? 'Suivre ma commande' : /produit\//.test(u) ? 'Voir le produit' : u}</a>`;
    });
    const bulle = (qui, html) => { const p = document.createElement('p'); p.className = 'bulle ' + qui; p.innerHTML = html; fil.append(p); fil.scrollTop = fil.scrollHeight; return p; };
    const etatTxt = $('[data-etat-assistante]');
    async function envoyer(texte) {
      texte = texte.trim(); if (!texte) return;
      bulle('moi', esc(texte)); histo.push({ role: 'user', content: texte.slice(0, 500) });
      const attente = bulle('elle', '<span class="ecrit" aria-label="L’assistante écrit"><i></i><i></i><i></i></span>');
      form.elements.message.value = ''; form.querySelector('button').disabled = true; if (etatTxt) etatTxt.textContent = 'écrit…';
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cle, messages: histo.slice(-20) }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.erreur || d.message || (r.status === 429 ? 'Trop de messages d’un coup, attends un peu.' : 'L’assistante n’est pas joignable pour le moment.'));
        attente.innerHTML = lien(d.reponse || '…');
        histo.push({ role: 'assistant', content: String(d.reponse || '').slice(0, 600) });
        const now = Date.now();
        (d.demandes || []).forEach((x) => etat.demandes.push({ ...x, date: now }));
        (d.transferts || []).forEach((x) => etat.transferts.unshift({ ...x, date: now }));
        if ((d.demandes || []).length || (d.transferts || []).length) sauver();
        if ((d.transferts || []).length) bulle('systeme', 'Conversation passée à Cata : elle la voit dans son espace.').className = 'systeme';
      } catch (e) {
        attente.className = 'systeme'; attente.textContent = e.message || 'L’assistante n’est pas joignable pour le moment.';
        histo.pop();
      } finally { form.querySelector('button').disabled = false; if (etatTxt) etatTxt.textContent = 'répond en quelques secondes'; form.elements.message.focus(); }
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); envoyer(form.elements.message.value); });
    $$('[data-suggestions] button').forEach((b) => b.addEventListener('click', () => envoyer(b.textContent)));
    const pid = new URLSearchParams(location.search).get('produit'); const p = pid && produit(pid);
    if (p) form.elements.message.value = `Bonjour, j’ai une question sur ${p.nom}`;
    // Sans serveur d'IA (aperçu statique), on montre un exemple de conversation au lieu d'une discussion qui échouerait.
    const exemple = $('[data-exemple]');
    const horsLigne = () => { fil.hidden = true; if (exemple) exemple.hidden = false; form.hidden = true; const s = $('[data-suggestions]'); if (s) s.hidden = true; if (etatTxt) etatTxt.textContent = 'exemple de conversation'; };
    // L'assistante n'est interrogée que si elle est déclarée branchée (catalogue : assistant.actif) ; sinon, l'exemple.
    if (!cfg.actif) horsLigne();
    else fetch(BASE + 'api/sante').then((r) => r.ok ? r.json() : null).then((d) => { if (!d?.iaConfiguree) horsLigne(); }).catch(horsLigne);
  }

  function pageEspaceDemandes() {
    const top = $('[data-demandes-top]'); if (!top) return;
    const groupes = {};
    etat.demandes.forEach((d) => { const k = (d.produit || d.detail || '').trim(); if (!k) return; (groupes[k] ||= { n: 0, absent: false, types: new Set(), exemple: true }); const g = groupes[k]; g.n++; g.absent ||= !!d.produit_absent; g.types.add(d.type); g.exemple &&= !!d.exemple; });
    const lignes = Object.entries(groupes).sort((a, b) => b[1].n - a[1].n);
    const nomType = { produit: 'produit', prix: 'prix', livraison: 'livraison', expedition: 'expédition', reclamation: 'réclamation', autre: 'autre' };
    top.innerHTML = lignes.length ? lignes.slice(0, 15).map(([k, g]) => `<li class="${g.absent ? 'absent' : ''}"><b>${g.n}</b><strong>${esc(k)}</strong><span>${[...g.types].map((t) => nomType[t] || t).join(', ')}${g.absent ? ' · tu ne l’as pas en boutique' : ''}${g.exemple ? ' · exemple' : ''}</span></li>`).join('') : '<li>Aucune demande pour le moment.</li>';
    $('[data-total-demandes]').textContent = etat.demandes.length;
    $('[data-total-absents]').textContent = lignes.filter(([, g]) => g.absent).length;
    $('[data-total-transferts]').textContent = etat.transferts.length;
    const raisons = { paiement: 'Paiement', reclamation: 'Réclamation', gros_volume: 'Grosse commande', sante: 'Santé, prudence', autre: 'Autre' };
    $('[data-transferts]').innerHTML = etat.transferts.length ? etat.transferts.map((t) => `<li><b>${esc((raisons[t.raison] || t.raison || '').slice(0, 1))}</b><strong>${esc(raisons[t.raison] || t.raison)}</strong><span>${esc(t.resume)} · ${ilYa(t.date)}${t.exemple ? ' · exemple' : ''}</span></li>`).join('') : '<li>Rien à traiter.</li>';
  }

  /* ---------- Espace : participantes du jeu-concours et tirage ---------- */
  function pageEspaceConcours() {
    const liste = $('[data-participantes]'); if (!liste) return;
    const ps = participantes().sort((a, b) => b.paye - a.paye);
    const ins = ps.filter((p) => p.inscrite);
    $('[data-nb-inscrites]').textContent = ins.length;
    $('[data-nb-bientot]').textContent = ps.filter((p) => p.bientot).length;
    $('[data-nb-presque]').textContent = ps.filter((p) => !p.inscrite && !p.bientot).length;
    const recherche = $('[data-recherche-participante]');
    const dessiner = () => {
      const q = cleNom(recherche?.value);
      const vues = ps.filter((p) => !q || cleNom(`${p.nom} ${p.tel} ${p.ville}`).includes(q));
      liste.innerHTML = vues.length ? vues.map((p) => `<li class="${p.inscrite ? 'inscrite' : ''}"><b>${coche(p.inscrite)}</b><strong>${esc(p.nom)}</strong><span>${esc(p.tel)} · ${esc(p.ville || '')} · ${fmt(p.paye)} payés${p.attente ? ' + ' + fmt(p.attente) + ' à vérifier' : ''}${p.inscrite ? ' · inscrite' : p.bientot ? ' · inscrite dès la vérification' : ''}${p.exemple ? ' · exemple' : ''}</span></li>`).join('') : '<li>Personne pour le moment.</li>';
    };
    recherche?.addEventListener('input', dessiner); dessiner();
    $('[data-exporter-tirage]')?.addEventListener('click', () => {
      telechargerCSV('participantes-tirage-cata.csv', [['Nom inscrit', 'Téléphone', 'Ville', 'Achats payés (F CFA)', 'Commandes']].concat(ins.map((p) => [p.nom, p.tel, p.ville, p.paye, p.commandes.join(' ')])));
      toast('Liste des inscrites téléchargée.');
    });
    const d = $('[data-dialogue-tirage]');
    $('[data-tirer]')?.addEventListener('click', () => {
      if (!ins.length) { toast('Aucune inscrite pour le moment.'); return; }
      const nomEl = $('[data-nom-tire]', d), det = $('[data-detail-tire]', d);
      d.classList.remove('gagnante'); det.textContent = ''; d.showModal();
      const finale = ins[crypto.getRandomValues(new Uint32Array(1))[0] % ins.length];
      const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
      let k = 0; const tours = calme ? 0 : 24;
      const tick = () => {
        if (k < tours) { nomEl.textContent = ins[Math.floor(Math.random() * ins.length)].nom; k++; setTimeout(tick, 50 + k * 10); return; }
        nomEl.textContent = finale.nom; det.textContent = `${finale.tel} · ${finale.ville}`; d.classList.add('gagnante');
      };
      tick();
    });
    $$('dialog [data-fermer]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  }

  /* ---------- Rafraîchir quand une commande arrive d'un autre onglet ---------- */
  function rafraichir(avant) {
    appliquerReglages(); majPanier();
    if (PAGE === 'espace-commandes' && pageEspaceCommandes.dessiner) {
      pageEspaceCommandes.dessiner();
      const apres = etat.commandes.length;
      if (apres > avant) { const c = etat.commandes[0]; toast(`Nouvelle commande ${c.num} · ${fmt(c.total)}`); }
    }
  }

  /* ---------- Menu et boutons communs ---------- */
  function communs() {
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ajouter]'); if (b) { e.preventDefault(); ajouter(b.dataset.ajouter); }
    });
    const bouton = $('[data-menu]'), menu = $('#menu');
    bouton?.addEventListener('click', () => {
      const o = bouton.getAttribute('aria-expanded') !== 'true'; bouton.setAttribute('aria-expanded', String(o));
      // Le menu s'ouvre juste sous l'en-tête, quelle que soit la hauteur des bandeaux au-dessus.
      if (o) menu.style.top = Math.max(0, $('.entete').getBoundingClientRect().bottom) + 'px';
      menu.classList.toggle('ouvert', o); corps.classList.toggle('menu-ouvert', o);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu?.classList.contains('ouvert')) bouton.click(); });
  }

  communs();
  appliquerReglages();
  majPanier();
  ({ boutique: pageBoutique, produit: pageProduit, panier: pagePanier, commande: pageCommande, confirmation: pageConfirmation, suivi: pageSuivi, assistante: pageAssistante }[PAGE] || (() => {}))();
  if (PAGE.startsWith('espace') && porteEspace()) {
    ({ 'espace-commandes': pageEspaceCommandes, 'espace-produits': pageEspaceProduits, 'espace-reglages': pageEspaceReglages, 'espace-demandes': pageEspaceDemandes, 'espace-concours': pageEspaceConcours }[PAGE] || (() => {}))();
  }
})();
