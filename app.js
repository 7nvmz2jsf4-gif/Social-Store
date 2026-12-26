// ====== RÉGLAGES ======
const NOM_BOUTIQUE = "Dr Family";
const SOUS_NOM = "Boutique officielle";
const PSEUDO_TELEGRAM = "social04sav";
const MIN_LIVRAISON = 50;
const LOGO = "logo.png";
const URL_BOT = "https://social-bot.f4bp9h484k.workers.dev";
// ======================

const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  tg.setHeaderColor("#020609");
  tg.setBackgroundColor("#020609");
}

const app = document.getElementById("app");
let produits = [];
let panier = [];
let vue = "accueil";
let produitCourant = null;
let choix = 0;
let favoris = JSON.parse(localStorage.getItem("favoris") || "[]");
let infos = { ville: "", dept: "", tel: "", heureOn: false, heure: "", surPlace: false, autoPlace: false };

function esc(t){
  const d = document.createElement("div");
  d.textContent = t == null ? "" : t;
  return d.innerHTML;
}

function optionsDe(p){
  if (Array.isArray(p.options) && p.options.length) return p.options;
  return [{ prix: p.prix || "", poids: "" }];
}

function nombre(prix){
  return parseFloat(String(prix).replace(",", ".").replace(/[^0-9.]/g, "")) || 0;
}

function euros(n){
  return n.toLocaleString("fr-FR", {
    minimumFractionDigits: n % 1 ? 2 : 0,
    maximumFractionDigits: 2,
  }) + " €";
}

function nbArticles(){
  return panier.reduce((s, l) => s + l.qte, 0);
}

function totalPanier(){
  return panier.reduce((s, l) => s + nombre(l.prix) * l.qte, 0);
}

function alerte(msg){
  if (tg && tg.showAlert) tg.showAlert(msg);
  else alert(msg);
}

function htmlLogo(){
  return `<img src="${LOGO}" alt="logo" onerror="this.style.display='none'">`;
}

function haptique(type){
  try {
    if (!tg || !tg.HapticFeedback) return;
    if (type === "touche") tg.HapticFeedback.impactOccurred("light");
    else tg.HapticFeedback.notificationOccurred(type);
  } catch (e) {}
}

let indexCarte = 0;
let enMouvement = false;

// ---------- HEADER ----------
function headerHtml(avecRecherche, avecRetour){
  return `
    <div class="top">
      ${avecRetour
        ? `<button class="btn-rond" id="btnRetour"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>`
        : `<div class="logo-box">${htmlLogo()}</div>`}
      <div></div>
      ${avecRecherche
        ? `<button class="btn-rond" id="btnRecherche" aria-label="Recherche"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button>`
        : `<div></div>`}
      <button class="btn-rond" id="btnPanier">
        <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
        ${nbArticles() ? `<span class="badge">${nbArticles()}</span>` : ""}
      </button>
    </div>`;
}

// ---------- ACCUEIL ----------
function afficherAccueil(){
  vue = "accueil";
  if (tg) tg.BackButton.hide();

  const hero = produits[0] || null;
  const heroImg = hero ? hero.image : "coming-soon.png.PNG";
  const heroNom = hero ? hero.nom : "Nouveauté";

  app.innerHTML = `
    <div class="vue visible">
      ${headerHtml(true, false)}

      <div class="hero">
        <div class="hero-txt">
          <span class="hero-badge">Nouveau</span>
          <div class="hero-titre">${esc(heroNom)}</div>
          <div class="hero-sous">Légende. Encore.</div>
          <button class="hero-btn" id="heroDecouvrir">Découvrir <svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></button>
        </div>
        <div class="hero-visuel">
          <img src="${esc(heroImg)}" alt="">
        </div>
      </div>
      <div class="hero-dots"><span class="actif"></span><span></span><span></span><span></span></div>

      <div class="sec-head">
        <h2>Nos produits</h2>
        <span class="voir-tout" id="voirTout">Voir tout <svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></span>
      </div>

      <div class="deck-zone"><div class="deck" id="deck"></div></div>

      <div class="fleches">
        <button class="fleche" id="prev"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
        <button class="fleche" id="next"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      </div>
      <div class="points" id="points"></div>

      <div class="categories">
        <button class="capsule actif"><svg viewBox="0 0 24 24"><path d="M12 3s4 4 4 8a4 4 0 1 1-8 0c0-4 4-8 4-8z"/></svg> Populaires</button>
      </div>

      <div class="promo">
        <div class="promo-txt">
          <b>-10% sur ta première commande</b>
          <span>Bienvenue dans la famille.</span>
        </div>
        <div class="promo-visuel">
          <img src="coming-soon.png.PNG" alt="">
          <button class="promo-btn"><svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></button>
        </div>
      </div>

      ${barreBasHtml("accueil")}
    </div>`;

  bindHeader();
  document.getElementById("heroDecouvrir").onclick = () => { if (hero) afficherFiche(hero.id); };
  document.getElementById("voirTout").onclick = () => { indexCarte = 0; renderDeck(); };
  document.getElementById("prev").onclick = precedent;
  document.getElementById("next").onclick = suivant;

  indexCarte = 0;
  renderDeck();
  bindBarreBas();
}

function barreBasHtml(actif){
  const items = [
    { k:"accueil", lbl:"Accueil", ico:`<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>` },
    { k:"categories", lbl:"Catégories", ico:`<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>` },
    { k:"favoris", lbl:"Favoris", ico:`<path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.7 5c2 0 3.6 1.1 4.6 2.6H12c1-1.5 2.6-2.6 4.6-2.6 3.5 0 5.7 3.4 4.2 6.8C19.5 16.4 12 21 12 21z"/>` },
    { k:"profil", lbl:"Profil", ico:`<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>` },
  ];
  return `<nav class="barre-bas">
    ${items.map(it=>`
      <button class="bb ${it.k===actif?"actif":""}" data-b="${it.k}">
        <svg viewBox="0 0 24 24">${it.ico}</svg>
        <span>${it.lbl}</span>
      </button>`).join("")}
  </nav>`;
}

function bindBarreBas(){
  document.querySelectorAll(".barre-bas .bb").forEach(b=>{
    b.onclick = () => {
      const k = b.dataset.b;
      if (k === "accueil") afficherAccueil();
      if (k === "favoris") afficherFavoris();
      if (k === "categories") afficherAccueil();
    };
  });
}

function bindHeader(){
  const bp = document.getElementById("btnPanier");
  if (bp) bp.onclick = afficherPanier;

  const br = document.getElementById("btnRetour");
  if (br) br.onclick = afficherAccueil;

  const bs = document.getElementById("btnRecherche");
  if (bs) bs.onclick = () => {
    const q = prompt("Rechercher un produit");
    if (q) {
      const found = produits.find(p => p.nom.toLowerCase().includes(q.toLowerCase()));
      if (found) afficherFiche(found.id);
      else alerte("Aucun produit trouvé.");
    }
  };
}

// ---------- DECK ----------
function carteHtml(p, role){
  const estActive = role === "active";
  return `
    <div class="carte ${role}" data-id="${p.id}">

      <svg class="vagues-carte" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="cvc1-${p.id}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#087BFF" stop-opacity=".85"/>
            <stop offset="50%" stop-color="#00DFFF" stop-opacity=".65"/>
            <stop offset="100%" stop-color="#C000FF" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="cvc2-${p.id}" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stop-color="#00FFC2" stop-opacity=".8"/>
            <stop offset="55%" stop-color="#00DFFF" stop-opacity=".55"/>
            <stop offset="100%" stop-color="#C000FF" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="cvc3-${p.id}" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#C000FF" stop-opacity=".8"/>
            <stop offset="55%" stop-color="#087BFF" stop-opacity=".5"/>
            <stop offset="100%" stop-color="#00FFC2" stop-opacity="0"/>
          </linearGradient>
          <filter id="cvf-${p.id}" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="18"/>
          </filter>
        </defs>

        <g class="vc1" filter="url(#cvf-${p.id})">
          <path d="M-40,180 C60,120 160,240 260,180 C340,130 420,200 460,170 L460,460 L-40,460 Z" fill="url(#cvc1-${p.id})"/>
        </g>
        <g class="vc2" filter="url(#cvf-${p.id})">
          <path d="M-40,260 C80,200 180,320 300,250 C380,205 440,260 460,240 L460,460 L-40,460 Z" fill="url(#cvc2-${p.id})"/>
        </g>
        <g class="vc3" filter="url(#cvf-${p.id})">
          <path d="M-40,80 C70,40 180,140 290,90 C370,55 430,110 460,90 L460,220 C340,210 240,270 130,220 C40,180 -40,220 -40,220 Z" fill="url(#cvc3-${p.id})"/>
        </g>
      </svg>

      ${estActive ? `<div class="badge-dispo">En stock</div>` : ""}
      <button class="coeur ${favoris.includes(p.id) ? "actif" : ""}" data-id="${p.id}">
        <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.7 5c2 0 3.6 1.1 4.6 2.6H12c1-1.5 2.6-2.6 4.6-2.6 3.5 0 5.7 3.4 4.2 6.8C19.5 16.4 12 21 12 21z"/></svg>
      </button>

      <div class="photo-wrap">
        <div class="photo-halo"></div>
        <img class="photo" src="${esc(p.image)}" alt="${esc(p.nom)}" loading="lazy">
      </div>

      <div class="infos">
        <div>
          <div class="nom">${esc(p.nom)}</div>
          <div class="prix">dès ${esc(optionsDe(p)[0].prix)}</div>
        </div>
        <button class="btn-plus" data-id="${p.id}">+</button>
      </div>
    </div>`;
}

function renderDeck(){
  const deck = document.getElementById("deck");
  const points = document.getElementById("points");
  if (!deck) return;
  if (!produits.length){
    deck.innerHTML = `<p class="vide">Aucun produit pour le moment.</p>`;
    if (points) points.innerHTML = "";
    return;
  }
  const total = produits.length;
  const actif = produits[indexCarte];
  const gauche = produits[(indexCarte - 1 + total) % total];
  const droite = produits[(indexCarte + 1) % total];

  deck.innerHTML =
    (total > 2 ? carteHtml(droite, "droite") : "") +
    (total > 1 ? carteHtml(gauche, "gauche") : "") +
    carteHtml(actif, "active");

  if (points) points.innerHTML = produits.map((_,i)=>`<span class="${i===indexCarte?"actif":""}"></span>`).join("");

  deck.querySelectorAll(".btn-plus").forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    afficherFiche(Number(b.dataset.id));
  });
  deck.querySelectorAll(".coeur").forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    const id = Number(b.dataset.id);
    if (favoris.includes(id)) favoris = favoris.filter(x => x !== id);
    else favoris.push(id);
    localStorage.setItem("favoris", JSON.stringify(favoris));
    b.classList.toggle("actif", favoris.includes(id));
  });

  const activeEl = deck.querySelector(".carte.active");
  if (activeEl) activerSwipe(activeEl);
}

function activerSwipe(el){
  let startX = 0, startY = 0, dx = 0;
  let drag = false, axe = null, pid = null;
  let tPrecedent = 0, dxPrecedent = 0, vitesse = 0;

  const RUBBER_LIMIT = 110;
  const RUBBER_FACTOR = 0.35;
  const SEUIL_SORTIE = 90;
  const VITESSE_SORTIE = 0.55;

  el.onpointerdown = (e) => {
    if (enMouvement) return;
    drag = true; pid = e.pointerId; axe = null;
    startX = e.clientX; startY = e.clientY;
    dx = 0;
    dxPrecedent = 0; vitesse = 0;
    tPrecedent = performance.now();
    el.setPointerCapture?.(pid);
    e.preventDefault?.();
  };

  el.onpointermove = (e) => {
    if (!drag || e.pointerId !== pid) return;
    const x = e.clientX - startX;
    const y = e.clientY - startY;

    if (axe === null) {
      if (Math.abs(x) > 8 || Math.abs(y) > 8) {
        axe = Math.abs(x) > Math.abs(y) ? "h" : "v";
        if (axe === "h") el.classList.add("drag");
      }
    }
    if (axe === "v") { annuler(); return; }
    if (axe !== "h") return;

    e.preventDefault?.();

    let dxApplique = x;
    const abs = Math.abs(x);
    if (abs > RUBBER_LIMIT) {
      const signe = Math.sign(x);
      dxApplique = signe * (RUBBER_LIMIT + (abs - RUBBER_LIMIT) * RUBBER_FACTOR);
    }
    dx = dxApplique;

    const now = performance.now();
    const dt = now - tPrecedent;
    if (dt > 0) {
      vitesse = (dx - dxPrecedent) / dt;
      dxPrecedent = dx;
      tPrecedent = now;
    }

    const rotY = -dx * 0.10;
    const op = Math.max(0.35, 1 - Math.abs(dx) / 420);
    const sc = 1 - Math.min(.10, Math.abs(dx) / 1600);
    el.style.transform = `translate3d(${dx}px, 0px, 0px) rotateY(${rotY}deg) scale(${sc})`;
    el.style.opacity = op;
  };

  const annuler = () => {
    drag = false;
    el.classList.remove("drag");
    try { el.releasePointerCapture?.(pid); } catch(_){}
    el.style.transform = "";
    el.style.opacity = "";
    el.style.transition = "transform .38s cubic-bezier(.22,.61,.36,1), opacity .38s cubic-bezier(.22,.61,.36,1)";
    setTimeout(() => { el.style.transition = ""; }, 380);
  };

  const fin = () => {
    if (!drag) return;
    if (axe !== "h") { annuler(); return; }
    drag = false;
    el.classList.remove("drag");
    try { el.releasePointerCapture?.(pid); } catch(_){}

    const absDx = Math.abs(dx);
    const doitSortir = absDx > SEUIL_SORTIE || Math.abs(vitesse) > VITESSE_SORTIE;

    if (doitSortir) {
      const sens = (dx !== 0 ? Math.sign(dx) : Math.sign(vitesse)) || 1;

      document.querySelectorAll(".carte.gauche, .carte.droite")
        .forEach(c => c.classList.add("hidden-pendant-sortie"));

      el.style.transform = "";
      el.style.opacity = "";
      el.classList.add(sens > 0 ? "sortie-droite" : "sortie-gauche");
      enMouvement = true;
      haptique("touche");

      setTimeout(() => {
        if (sens > 0) indexCarte = (indexCarte + 1) % produits.length;
        else          indexCarte = (indexCarte - 1 + produits.length) % produits.length;
        renderDeck();
        enMouvement = false;
      }, 460);
    } else {
      el.style.transform = "";
      el.style.opacity = "";
      el.style.transition = "transform .38s cubic-bezier(.22,.61,.36,1), opacity .38s cubic-bezier(.22,.61,.36,1)";
      setTimeout(() => { el.style.transition = ""; }, 380);
    }
  };

  el.onpointerup = fin;
  el.onpointercancel = fin;
}

function suivant(){
  if (enMouvement) return;
  const activeEl = document.querySelector(".carte.active");
  if (!activeEl){ indexCarte = (indexCarte + 1) % produits.length; renderDeck(); return; }

  document.querySelectorAll(".carte.gauche, .carte.droite")
    .forEach(c => c.classList.add("hidden-pendant-sortie"));

  enMouvement = true;
  activeEl.style.transform = ""; activeEl.style.opacity = ""; activeEl.style.filter = "";
  activeEl.classList.add("sortie-gauche");
  haptique("touche");

  setTimeout(() => {
    indexCarte = (indexCarte + 1) % produits.length;
    renderDeck();
    enMouvement = false;
  }, 460);
}

function precedent(){
  if (enMouvement) return;
  const activeEl = document.querySelector(".carte.active");
  if (!activeEl){ indexCarte = (indexCarte - 1 + produits.length) % produits.length; renderDeck(); return; }

  document.querySelectorAll(".carte.gauche, .carte.droite")
    .forEach(c => c.classList.add("hidden-pendant-sortie"));

  enMouvement = true;
  activeEl.style.transform = ""; activeEl.style.opacity = ""; activeEl.style.filter = "";
  activeEl.classList.add("sortie-droite");
  haptique("touche");

  setTimeout(() => {
    indexCarte = (indexCarte - 1 + produits.length) % produits.length;
    renderDeck();
    enMouvement = false;
  }, 460);
}

function afficherFavoris(){
  const favs = produits.filter(p => favoris.includes(p.id));
  if (!favs.length){
    app.innerHTML = `<div class="vue visible"><p class="vide">Aucun favori pour l'instant.</p></div>`;
    return;
  }
  const tmp = produits;
  produits = favs;
  indexCarte = 0;
  afficherAccueil();
  produits = tmp;
}

// ---------- FICHE PRODUIT ----------
function afficherFiche(id){
  const p = produits.find(x => x.id === id);
  if (!p) return;
  produitCourant = p; choix = 0; vue = "fiche";
  if (tg) tg.BackButton.show();
  const opts = optionsDe(p);
  app.innerHTML = `
    <div class="vue visible">
      <div class="fiche">
        <button class="fiche-retour" id="retourFiche"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
        <img class="fiche-photo" src="${esc(p.image)}" alt="${esc(p.nom)}">
        <div class="fiche-contenu">
          <div class="fiche-nom">${esc(p.nom)}</div>
          <div class="fiche-prix" id="prixAffiche">${esc(opts[0].prix)}</div>
          <div class="options">
            ${opts.map((o,i)=>`<button class="option${i===0?" actif":""}" data-i="${i}"><span class="op">${esc(o.prix)}</span><span class="ow">${esc(o.poids)}</span></button>`).join("")}
          </div>
          <div class="fiche-desc">${esc(p.description)}</div>
          <button class="btn-ajouter" id="btnAjouter">Ajouter au panier</button>
        </div>
      </div>
    </div>`;
  document.getElementById("retourFiche").onclick = afficherAccueil;
  app.querySelectorAll(".option").forEach(b => b.onclick = () => {
    app.querySelectorAll(".option").forEach(x => x.classList.remove("actif"));
    b.classList.add("actif");
    choix = Number(b.dataset.i);
    document.getElementById("prixAffiche").textContent = opts[choix].prix;
  });
  document.getElementById("btnAjouter").onclick = () => {
    const o = opts[choix];
    const ligne = panier.find(l => l.id === p.id && l.poids === o.poids);
    if (ligne) ligne.qte++;
    else panier.push({ id: p.id, nom: p.nom, image: p.image, prix: o.prix, poids: o.poids, qte: 1 });
    haptique("success");
    afficherPanier();
  };
}

// ---------- PANIER ----------
function afficherPanier(){
  vue = "panier";
  if (tg) tg.BackButton.show();
  const header = `
    <div class="p-header">
      <button class="p-btn" id="retourPanier"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
      <div class="p-brand"><div class="b1"><span class="feuille">🌿</span>${NOM_BOUTIQUE}</div><div class="b2">${SOUS_NOM}</div></div>
      <button class="p-btn"><svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg></button>
    </div>`;
  if (!panier.length){
    app.innerHTML = `<div class="vue visible">${header}<p class="vide">Ton panier est vide.</p></div>`;
    document.getElementById("retourPanier").onclick = afficherAccueil;
    return;
  }
  const total = totalPanier();
  app.innerHTML = `
    <div class="vue visible">
      ${header}
      <div class="p-titre">
        <div class="ico"><svg viewBox="0 0 24 24"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg></div>
        <h1>Mon panier</h1>
      </div>
      ${panier.map((l,i)=>`
        <div class="carte-ligne">
          <img class="vignette" src="${esc(l.image)}" alt="">
          <div class="l-info">
            <div class="l-nom">${esc(l.nom)}</div>
            <div class="l-poids">${esc(l.poids)}</div>
            <div class="l-prix">${esc(l.prix)}</div>
          </div>
          <div class="qte">
            <button data-a="moins" data-i="${i}">−</button>
            <span>${l.qte}</span>
            <button data-a="plus" data-i="${i}">+</button>
          </div>
        </div>`).join("")}
      <div class="bloc-total">
        <div class="l1"><b>Total</b><span>${euros(total)}</span></div>
        <div class="l2">Commande minimale pour la livraison : ${MIN_LIVRAISON} €</div>
      </div>
      <div class="sec-titre">
        <svg viewBox="0 0 24 24"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
        Informations de livraison
      </div>
      <div class="champ"><svg viewBox="0 0 24 24"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><input id="ville" type="text" placeholder="Adresse complète" value="${esc(infos.ville)}"></div>
      <div class="champ"><svg viewBox="0 0 24 24"><path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/></svg><input id="dept" type="text" placeholder="Ville / Département" value="${esc(infos.dept)}"></div>
      <div class="champ"><svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg><input id="tel" type="tel" placeholder="Numéro de téléphone" value="${esc(infos.tel)}"></div>
      <div class="choix2">
        <button class="choix ${!infos.surPlace?"actif":""}" id="btnLivraison">
          <svg viewBox="0 0 24 24"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg>
          Livraison
          ${!infos.surPlace?`<span class="rond">✓</span>`:""}
        </button>
        <button class="choix ${infos.surPlace?"actif":""}" id="btnRetrait">
          <svg viewBox="0 0 24 24"><path d="M5 8h14l-1 11H6L5 8z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>
          Retrait en boutique
        </button>
      </div>
      <button class="creneau" id="btnCreneau">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
        Créneau de livraison (facultatif)
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
      </button>
      <button class="btn-valider" id="btnValider">Valider ma commande <svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></button>
    </div>`;
  document.getElementById("retourPanier").onclick = afficherAccueil;
  ["ville","dept","tel"].forEach(k=>{
    const el = document.getElementById(k);
    if (el) el.oninput = () => { infos[k] = el.value; };
  });
  document.getElementById("btnLivraison").onclick = () => { infos.surPlace = false; infos.autoPlace = false; afficherPanier(); };
  document.getElementById("btnRetrait").onclick = () => { infos.surPlace = true; infos.autoPlace = false; afficherPanier(); };
  document.getElementById("btnCreneau").onclick = () => {
    const h = prompt("Créneau souhaité (ex: 18h00)");
    if (h) infos.heure = h;
  };
  app.querySelectorAll(".qte button").forEach(b => b.onclick = () => {
    const i = Number(b.dataset.i);
    if (b.dataset.a === "plus") panier[i].qte++;
    else { panier[i].qte--; if (panier[i].qte <= 0) panier.splice(i,1); }
    afficherPanier();
  });
  document.getElementById("btnValider").onclick = envoyerCommande;
}

function envoyerCommande(){
  if (!infos.surPlace){
    if (totalPanier() < MIN_LIVRAISON) return alerte(`La livraison commence à ${euros(MIN_LIVRAISON)}. Choisis « Retrait en boutique ».`);
    if (!infos.ville.trim() || !infos.dept.trim() || !infos.tel.trim()) return alerte("Merci de remplir adresse, ville/département et téléphone.");
  }
  const lignes = panier.map(l => `- ${l.qte} x ${l.nom} (${l.poids}) : ${euros(nombre(l.prix)*l.qte)}`);
  let texte = `Bonjour, je souhaite commander :\n${lignes.join("\n")}\nTotal : ${euros(totalPanier())}`;
  if (infos.surPlace) texte += "\n\nRetrait en boutique : oui";
  else texte += `\n\nAdresse : ${infos.ville.trim()}\nVille / Département : ${infos.dept.trim()}\nTéléphone : ${infos.tel.trim()}` + (infos.heure ? `\nCréneau : ${infos.heure}` : "");
  const lien = `https://t.me/${PSEUDO_TELEGRAM}?text=${encodeURIComponent(texte)}`;
  if (tg) tg.openTelegramLink(lien); else window.open(lien, "_blank");
}

// ---------- CODE D'ACCÈS ----------
const CLE_JETON = "acces_jeton";
const CLE_ACTIF = "acces_actif";
const LETTRES = {2:"ABC",3:"DEF",4:"GHI",5:"JKL",6:"MNO",7:"PQRS",8:"TUV",9:"WXYZ"};

function lireLocal(c){try{return localStorage.getItem(c)}catch(e){return null}}
function ecrireLocal(c,v){try{if(v===null)localStorage.removeItem(c);else localStorage.setItem(c,v)}catch(e){}}

async function appelAcces(methode, corps){
  const ctrl = new AbortController();
  const min = setTimeout(()=>ctrl.abort(), 8000);
  try {
    const r = await fetch(URL_BOT + "/acces", {method:methode, headers:corps?{"Content-Type":"application/json"}:undefined, body:corps?JSON.stringify(corps):undefined, signal:ctrl.signal});
    return await r.json();
  } finally { clearTimeout(min); }
}

function ecranCode(longueur){
  return new Promise(resolve => {
    let saisie = "", bloque = false;
    const html = `
      <div class="acces" id="acces">
        <div class="acces-bloc">
          <img class="acces-logo" src="${LOGO}" alt="logo" onerror="this.style.display='none'">
          <p class="acces-titre">Entre ton code</p>
          <div class="acces-points">${"<span class='pt'></span>".repeat(longueur)}</div>
          <p class="acces-msg"></p>
          <div class="acces-clavier">
            ${[1,2,3,4,5,6,7,8,9].map(n=>`
              <button type="button" class="touche" data-k="${n}">
                <span class="chiffre">${n}</span>
                <span class="lettres">${LETTRES[n]||""}</span>
              </button>`).join("")}
            <span class="touche vide"></span>
            <button type="button" class="touche" data-k="0"><span class="chiffre">0</span><span class="lettres"></span></button>
            <button type="button" class="touche eff" data-k="eff" aria-label="Effacer">⌫</button>
          </div>
        </div>
      </div>`;
    document.body.insertAdjacentHTML("beforeend", html);
    const ov = document.getElementById("acces");
    const points = ov.querySelectorAll(".pt");
    const msg = ov.querySelector(".acces-msg");
    const grille = ov.querySelector(".acces-points");
    const maj = () => points.forEach((p,i)=>p.classList.toggle("plein", i<saisie.length));

    async function valider(){
      bloque = true;
      let r;
      try { r = await appelAcces("POST", { code: saisie, initData: tg && tg.initData ? tg.initData : "" }); }
      catch(e){ msg.textContent = "Connexion impossible, réessaie."; saisie=""; maj(); bloque=false; return; }
      if (r && r.ok){
        ecrireLocal(CLE_JETON, r.jeton || null);
        haptique("success");
        ov.remove();
        resolve(true);
        return;
      }
      haptique("error");
      grille.classList.add("secoue");
      setTimeout(()=>grille.classList.remove("secoue"), 500);
      saisie = ""; maj();
      if (r && r.verrouille){
        msg.textContent = "Trop d'essais. Réessaie dans " + (r.minutes||15) + " min.";
        ov.classList.add("verrou");
        setTimeout(()=>{ ov.classList.remove("verrou"); bloque=false; }, 30000);
        return;
      }
      msg.textContent = "Code incorrect" + (r && typeof r.restant==="number" ? " — " + r.restant + " essai(s) restant(s)" : "");
      bloque = false;
    }
    function appuyer(k){
      if (bloque) return;
      haptique("touche");
      msg.textContent = "";
      if (k === "eff") saisie = saisie.slice(0,-1);
      else if (saisie.length < longueur) saisie += k;
      maj();
      if (saisie.length === longueur) valider();
    }
    ov.querySelectorAll("[data-k]").forEach(b=>b.onclick=()=>appuyer(b.dataset.k));
    document.addEventListener("keydown", function f(e){
      if (!document.getElementById("acces")) { document.removeEventListener("keydown", f); return; }
      if (/^\d$/.test(e.key)) appuyer(e.key);
      else if (e.key === "Backspace") appuyer("eff");
    });
  });
}

function ecranErreurAcces(){
  return new Promise(resolve=>{
    document.body.insertAdjacentHTML("beforeend", `
      <div class="acces" id="acces">
        <div class="acces-bloc">
          <img class="acces-logo" src="${LOGO}" alt="logo" onerror="this.style.display='none'">
          <p class="acces-titre">Connexion impossible</p>
          <p class="acces-msg">Vérifie ta connexion puis réessaie.</p>
          <button class="acces-reessayer">Réessayer</button>
        </div>
      </div>`);
    document.querySelector(".acces-reessayer").onclick = async ()=>{
      document.getElementById("acces").remove();
      resolve(await verifierAcces());
    };
  });
}

async function verifierAcces(){
  let info;
  try { info = await appelAcces("GET"); }
  catch(e){ return lireLocal(CLE_ACTIF)==="1" ? ecranErreurAcces() : true; }
  ecrireLocal(CLE_ACTIF, info&&info.actif?"1":"0");
  if (!info || !info.actif){ ecrireLocal(CLE_JETON,null); return true; }
  const jeton = lireLocal(CLE_JETON);
  if (jeton){
    try { const r = await appelAcces("POST", {jeton}); if (r&&r.ok) return true; ecrireLocal(CLE_JETON,null); }
    catch(e){ return ecranErreurAcces(); }
  }
  return ecranCode(info.longueur || 4);
}

// ---------- CHARGEMENT ----------
function chargerBoutique(){
  fetch("products.json?t="+Date.now())
    .then(r=>r.json())
    .then(data=>{ produits = data; afficherAccueil(); })
    .catch(e=>{ app.innerHTML = `<p class="vide">Impossible de charger les produits.<br><small>${esc(e&&e.message)}</small></p>`; });
}

if (tg) tg.BackButton.onClick(afficherAccueil);

verifierAcces().then(ouvert => { if (ouvert) chargerBoutique(); });
