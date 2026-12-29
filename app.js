// ====== CONFIG ======
const NOM_BOUTIQUE = "Dr Family";
const SOUS_NOM = "Boutique officielle";
const PSEUDO_TELEGRAM = "social04sav";
const MIN_LIVRAISON = 50;
const LOGO = "logemedecinfamily.PNG";
const URL_BOT = "https://social-bot.f4bp9h484k.workers.dev";
// ====================

const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  tg.setHeaderColor("#020609");
  tg.setBackgroundColor("#020609");
}
const app = document.getElementById("app");

// ====== STATE ======
let produits = [];
let panier = [];
let vue = "accueil";
let produitCourant = null;
let choix = 0;
let favoris = JSON.parse(localStorage.getItem("favoris") || "[]");
let infos = { ville: "", dept: "", tel: "", heureOn: false, heure: "", surPlace: false, autoPlace: false };
let promoCode = "";
let promoType = "";
let promoValue = 0;
let indexCarte = 0;
let enMouvement = false;

// ====== UTILS ======
function esc(t){ const d = document.createElement("div"); d.textContent = t == null ? "" : t; return d.innerHTML; }
function optionsDe(p){ if (Array.isArray(p.options) && p.options.length) return p.options; return [{ prix: p.prix || "", poids: "" }]; }
function nombre(prix){ return parseFloat(String(prix).replace(",", ".").replace(/[^0-9.]/g, "")) || 0; }
function euros(n){ return n.toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €"; }
function nbArticles(){ return panier.reduce((s, l) => s + l.qte, 0); }
function totalPanier(){ return panier.reduce((s, l) => s + nombre(l.prix) * l.qte, 0); }
function calculPromoReduction(){
  if (!promoCode) return 0;
  const t = totalPanier();
  let r = promoType === "pct" ? t * promoValue / 100 : Math.min(promoValue, t);
  return Math.round(r * 100) / 100;
}
function totalApresPromo(){ return Math.max(0, Math.round((totalPanier() - calculPromoReduction()) * 100) / 100); }
function alerte(msg){ if (tg && tg.showAlert) tg.showAlert(msg); else alert(msg); }
function haptique(type){
  try {
    if (!tg || !tg.HapticFeedback) return;
    if (type === "touche") tg.HapticFeedback.impactOccurred("light");
    else tg.HapticFeedback.notificationOccurred(type);
  } catch (e) {}
}
function htmlLogo(){
  return `<img class="brand-logo" src="${LOGO}" alt="${esc(NOM_BOUTIQUE)}" onerror="this.outerHTML='<div class=&quot;brand-text&quot;><div class=&quot;b1&quot;>${esc(NOM_BOUTIQUE)}</div><div class=&quot;b2&quot;>${esc(SOUS_NOM)}</div></div>'">`;
}

// ====== STORE ======
function afficherAccueil(){
  vue = "accueil";
  if (tg && tg.BackButton) tg.BackButton.hide();
  const hero = produits[0];

  app.innerHTML = `
    <div class="vue visible" id="vue-accueil">
      <header class="store-header">
        <div class="brand">${htmlLogo()}</div>
        <button class="icon-btn" id="btnSearch" aria-label="Recherche">
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        </button>
        <button class="icon-btn" id="btnPanier" aria-label="Panier">
          <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
          ${nbArticles() ? `<span class="badge-cart">${nbArticles()}</span>` : ""}
        </button>
      </header>

      <nav class="cats">
        <button class="cat-pill actif" data-cat="all">Produits</button>
        <button class="cat-pill" data-cat="new">Nouveautés</button>
        <button class="cat-pill" data-cat="fav">Favoris</button>
      </nav>

      ${hero ? `
      <div class="promo glass">
        <div class="promo-txt">
          <span class="badge-new">Nouveau</span>
          <div class="promo-titre">Nouvelle Collection</div>
          <div class="promo-sub">Découvre nos produits</div>
          <button class="btn-discover" id="heroDecouvrir">
            Découvrir
            <svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>
          </button>
        </div>
        <div class="promo-img">
          <img src="${esc(hero.image)}" alt="" onerror="this.style.opacity='.2'">
        </div>
      </div>
      <div class="banner-dots"><span class="actif"></span><span></span><span></span></div>
      ` : ""}

      <div class="section-head">
        <h2>Nos produits</h2>
        <button class="voir-tout" id="voirTout">
          Tout voir
          <svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>
        </button>
      </div>

      <div class="deck-zone"><div class="deck" id="deck"></div></div>
      <div class="deck-nav">
        <button class="deck-arrow" id="prev" aria-label="Précédent"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
        <button class="deck-arrow" id="next" aria-label="Suivant"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      </div>
      <div class="deck-points" id="points"></div>
    </div>`;

  bindStoreEvents(hero);
  indexCarte = 0;
  renderDeck();
}

function bindStoreEvents(hero){
  document.getElementById("btnPanier").onclick = afficherPanier;
  document.getElementById("btnSearch").onclick = afficherRecherche;
  const hd = document.getElementById("heroDecouvrir");
  if (hd) hd.onclick = () => { if (hero) afficherFiche(hero.id); };
  document.getElementById("voirTout").onclick = () => {
    const d = document.querySelector(".deck-zone");
    if (d) d.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  document.getElementById("prev").onclick = precedent;
  document.getElementById("next").onclick = suivant;
  document.querySelectorAll(".cat-pill").forEach(b => {
    b.onclick = () => {
      document.querySelectorAll(".cat-pill").forEach(x => x.classList.remove("actif"));
      b.classList.add("actif");
      const cat = b.dataset.cat;
      if (cat === "fav") afficherFavoris();
      else { indexCarte = 0; renderDeck(); }
    };
  });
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

  if (points) points.innerHTML = produits.map((_, i) => `<span class="${i === indexCarte ? "actif" : ""}"></span>`).join("");

  deck.querySelectorAll(".card-plus").forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    afficherFiche(Number(b.dataset.id));
  });
  deck.querySelectorAll(".card-fav").forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    const id = Number(b.dataset.id);
    if (favoris.includes(id)) favoris = favoris.filter(x => x !== id);
    else favoris.push(id);
    localStorage.setItem("favoris", JSON.stringify(favoris));
    b.classList.toggle("actif", favoris.includes(id));
    haptique("touche");
  });

  const activeEl = deck.querySelector(".carte.active");
  if (activeEl) activerSwipe(activeEl);
}

function carteHtml(p, role){
  const estActive = role === "active";
  const opts = optionsDe(p);
  const badge = estActive ? "En stock" : "En stock";
  return `
    <div class="carte ${role}" data-id="${p.id}">
      <div class="card-badge">${badge}</div>
      <button class="card-fav ${favoris.includes(p.id) ? "actif" : ""}" data-id="${p.id}" aria-label="Favori">
        <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.7 5c2 0 3.6 1.1 4.6 2.6H12c1-1.5 2.6-2.6 4.6-2.6 3.5 0 5.7 3.4 4.2 6.8C19.5 16.4 12 21 12 21z"/></svg>
      </button>
      <div class="card-photo">
        <img src="${esc(p.image)}" alt="${esc(p.nom)}" onerror="this.style.opacity='.3'">
      </div>
      <div class="card-info">
        <div>
          <div class="name">${esc(p.nom)}</div>
          <div class="price">${esc(opts[0].prix)}</div>
        </div>
        <button class="card-plus" data-id="${p.id}" aria-label="Voir">+</button>
      </div>
    </div>`;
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
    dx = 0; dxPrecedent = 0; vitesse = 0;
    tPrecedent = performance.now();
    el.setPointerCapture?.(pid);
  };

  el.onpointermove = (e) => {
    if (!drag || e.pointerId !== pid) return;
    const x = e.clientX - startX;
    const y = e.clientY - startY;
    if (axe === null){
      if (Math.abs(x) > 8 || Math.abs(y) > 8){
        axe = Math.abs(x) > Math.abs(y) ? "h" : "v";
        if (axe === "h") el.classList.add("drag");
      }
    }
    if (axe === "v"){ annuler(); return; }
    if (axe !== "h") return;
    e.preventDefault?.();

    let dxA = x;
    const abs = Math.abs(x);
    if (abs > RUBBER_LIMIT){
      const s = Math.sign(x);
      dxA = s * (RUBBER_LIMIT + (abs - RUBBER_LIMIT) * RUBBER_FACTOR);
    }
    dx = dxA;

    const now = performance.now();
    const dt = now - tPrecedent;
    if (dt > 0){ vitesse = (dx - dxPrecedent) / dt; dxPrecedent = dx; tPrecedent = now; }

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

    // Tap (pas de mouvement significatif)
    if (axe === null){
      drag = false;
      el.classList.remove("drag");
      try { el.releasePointerCapture?.(pid); } catch(_){}
      el.style.transform = "";
      el.style.opacity = "";
      const id = Number(el.dataset.id);
      if (id) afficherFiche(id);
      return;
    }

    if (axe !== "h"){ annuler(); return; }
    drag = false;
    el.classList.remove("drag");
    try { el.releasePointerCapture?.(pid); } catch(_){}

    const absDx = Math.abs(dx);
    const doitSortir = absDx > SEUIL_SORTIE || Math.abs(vitesse) > VITESSE_SORTIE;

    if (doitSortir){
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
        else indexCarte = (indexCarte - 1 + produits.length) % produits.length;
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
  activeEl.style.transform = ""; activeEl.style.opacity = "";
  activeEl.classList.add("sortie-gauche");
  haptique("touche");
  setTimeout(() => { indexCarte = (indexCarte + 1) % produits.length; renderDeck(); enMouvement = false; }, 460);
}

function precedent(){
  if (enMouvement) return;
  const activeEl = document.querySelector(".carte.active");
  if (!activeEl){ indexCarte = (indexCarte - 1 + produits.length) % produits.length; renderDeck(); return; }
  document.querySelectorAll(".carte.gauche, .carte.droite")
    .forEach(c => c.classList.add("hidden-pendant-sortie"));
  enMouvement = true;
  activeEl.style.transform = ""; activeEl.style.opacity = "";
  activeEl.classList.add("sortie-droite");
  haptique("touche");
  setTimeout(() => { indexCarte = (indexCarte - 1 + produits.length) % produits.length; renderDeck(); enMouvement = false; }, 460);
}

function afficherFavoris(){
  const favs = produits.filter(p => favoris.includes(p.id));
  if (!favs.length){
    app.innerHTML = `
      <div class="vue visible">
        <header class="cart-header">
          <button class="icon-btn" id="btnRetourFavoris" aria-label="Retour">
            <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>
          </button>
          <h1>Favoris</h1>
          <div></div>
        </header>
        <p class="vide">Aucun favori pour l'instant.</p>
      </div>`;
    document.getElementById("btnRetourFavoris").onclick = afficherAccueil;
    return;
  }
  const tmp = produits;
  produits = favs;
  indexCarte = 0;
  afficherAccueil();
  produits = tmp;
}

// ====== DETAIL ======
function afficherFiche(id){
  const p = produits.find(x => x.id === id);
  if (!p) return;
  produitCourant = p; choix = 0; vue = "fiche";
  if (tg && tg.BackButton) tg.BackButton.show();
  const opts = optionsDe(p);
  const estFav = favoris.includes(p.id);

  app.innerHTML = `
    <div class="vue visible with-cta" id="vue-fiche">
      <header class="detail-header">
        <button class="icon-btn" id="btnRetourFiche" aria-label="Retour">
          <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div></div>
        <button class="icon-btn" id="btnFavFiche" aria-label="Favori">
          <svg viewBox="0 0 24 24" style="fill:${estFav ? "var(--rose)" : "none"};stroke:${estFav ? "var(--rose)" : "#fff"}"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.7 5c2 0 3.6 1.1 4.6 2.6H12c1-1.5 2.6-2.6 4.6-2.6 3.5 0 5.7 3.4 4.2 6.8C19.5 16.4 12 21 12 21z"/></svg>
        </button>
        <button class="icon-btn" id="btnShare" aria-label="Partager">
          <svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>
        </button>
      </header>

      <div class="detail-card glass">
        <span class="badge-new">Nouveau</span>
        <div class="detail-photo">
          <img src="${esc(p.image)}" alt="${esc(p.nom)}" onerror="this.style.opacity='.3'">
        </div>
        <div class="detail-name">${esc(p.nom)}</div>
        <div class="detail-price" id="detailPrix">${esc(opts[0].prix)}</div>
        <div class="detail-options">
          ${opts.map((o, i) => `
            <button class="detail-option${i === 0 ? " actif" : ""}" data-i="${i}">
              <span class="op">${esc(o.prix)}</span>
              ${o.poids ? `<span class="ow">${esc(o.poids)}</span>` : ""}
            </button>`).join("")}
        </div>
        <div class="detail-qty">
          <button data-a="moins" aria-label="Moins">−</button>
          <span id="detailQty">1</span>
          <button data-a="plus" aria-label="Plus">+</button>
        </div>
      </div>

      <div class="detail-tabs glass-soft" role="tablist">
        <button class="detail-tab actif" data-tab="desc">Description</button>
        <button class="detail-tab" data-tab="details">Détails</button>
        <button class="detail-tab" data-tab="avis">Avis</button>
      </div>
      <div class="detail-content" id="detailContent">${esc(p.description || "Pas de description.")}</div>
    </div>
    <div class="bottom-cta">
      <button class="cta-btn" id="btnAjouter">
        <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
        Ajouter au panier
      </button>
    </div>`;

  bindDetailEvents(p);
}

function bindDetailEvents(p){
  const opts = optionsDe(p);
  let qty = 1;

  document.getElementById("btnRetourFiche").onclick = afficherAccueil;

  const favBtn = document.getElementById("btnFavFiche");
  favBtn.onclick = () => {
    if (favoris.includes(p.id)) favoris = favoris.filter(x => x !== p.id);
    else favoris.push(p.id);
    localStorage.setItem("favoris", JSON.stringify(favoris));
    const s = favBtn.querySelector("svg");
    const on = favoris.includes(p.id);
    s.style.fill = on ? "var(--rose)" : "none";
    s.style.stroke = on ? "var(--rose)" : "#fff";
    haptique("touche");
  };

  document.getElementById("btnShare").onclick = () => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent(p.nom)}`;
    if (tg && tg.openTelegramLink) tg.openTelegramLink(url);
    else window.open(url, "_blank");
  };

  document.querySelectorAll(".detail-option").forEach(b => {
    b.onclick = () => {
      document.querySelectorAll(".detail-option").forEach(x => x.classList.remove("actif"));
      b.classList.add("actif");
      choix = Number(b.dataset.i);
      document.getElementById("detailPrix").textContent = opts[choix].prix;
      haptique("touche");
    };
  });

  document.querySelectorAll(".detail-qty button").forEach(b => {
    b.onclick = () => {
      if (b.dataset.a === "plus") qty++;
      else qty = Math.max(1, qty - 1);
      document.getElementById("detailQty").textContent = qty;
      haptique("touche");
    };
  });

  document.querySelectorAll(".detail-tab").forEach(b => {
    b.onclick = () => {
      document.querySelectorAll(".detail-tab").forEach(x => x.classList.remove("actif"));
      b.classList.add("actif");
      const tab = b.dataset.tab;
      const c = document.getElementById("detailContent");
      if (tab === "desc") c.textContent = p.description || "Pas de description.";
      else if (tab === "details") c.innerHTML = `<p>Options disponibles :</p><ul>${opts.map(o => `<li>${esc(o.prix)}${o.poids ? " — " + esc(o.poids) : ""}</li>`).join("")}</ul>`;
      else c.textContent = "Aucun avis pour le moment.";
    };
  });

  document.getElementById("btnAjouter").onclick = () => {
    const o = opts[choix];
    const ligne = panier.find(l => l.id === p.id && l.poids === o.poids);
    if (ligne) ligne.qte += qty;
    else panier.push({ id: p.id, nom: p.nom, image: p.image, prix: o.prix, poids: o.poids, qte: qty });
    haptique("success");
    afficherPanier();
  };
}

// ====== CART ======
function afficherPanier(){
  vue = "panier";
  if (tg && tg.BackButton) tg.BackButton.show();

  if (!panier.length){
    app.innerHTML = `
      <div class="vue visible" id="vue-panier">
        <header class="cart-header">
          <button class="icon-btn" id="btnRetourPanier" aria-label="Retour">
            <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>
          </button>
          <h1>Mon panier</h1>
          <button class="icon-btn" aria-label="Plus">
            <svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
          </button>
        </header>
        <p class="vide">Ton panier est vide.</p>
      </div>`;
    document.getElementById("btnRetourPanier").onclick = afficherAccueil;
    return;
  }

  const total = totalPanier();
  const reduction = calculPromoReduction();
  const totalFinal = totalApresPromo();
  const livraisonTxt = infos.surPlace ? "Retrait" : (total >= MIN_LIVRAISON ? "Offerte" : "Min. " + euros(MIN_LIVRAISON));

  app.innerHTML = `
    <div class="vue visible with-cta" id="vue-panier">
      <header class="cart-header">
        <button class="icon-btn" id="btnRetourPanier" aria-label="Retour">
          <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <h1>Mon panier</h1>
        <button class="icon-btn" aria-label="Plus">
          <svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
        </button>
      </header>

      <div class="cart-items" id="cartItems">
        ${panier.map((l, i) => cartItemHtml(l, i)).join("")}
      </div>

      <div class="setting-row glass-soft" id="deliveryRow">
        <svg viewBox="0 0 24 24"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg>
        <div class="setting-text">
          <div class="s-label">${infos.surPlace ? "Retrait en boutique" : "Livraison à domicile"}</div>
          <div class="s-value">Toucher pour changer</div>
        </div>
        <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
      </div>

      ${!infos.surPlace ? `
      <div class="address-fields">
        <div class="field">
          <svg viewBox="0 0 24 24"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
          <input id="ville" type="text" placeholder="Adresse complète" value="${esc(infos.ville)}">
        </div>
        <div class="field">
          <svg viewBox="0 0 24 24"><path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/></svg>
          <input id="dept" type="text" placeholder="Ville / Département" value="${esc(infos.dept)}">
        </div>
        <div class="field">
          <svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>
          <input id="tel" type="tel" placeholder="Numéro de téléphone" value="${esc(infos.tel)}">
        </div>
      </div>` : ""}

      <div class="setting-row glass-soft" id="promoRow">
        <svg viewBox="0 0 24 24"><path d="M20 12a2 2 0 0 1-2-2V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3a2 2 0 0 1 2-2z"/><path d="M9 7v10" stroke-dasharray="2 2"/></svg>
        <div class="setting-text">
          <div class="s-label">Code promo</div>
          <div class="s-value" id="promoValue">${promoCode ? promoCode + " (−" + euros(reduction) + ")" : "Ajouter un code"}</div>
        </div>
        <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
      </div>

      <div class="summary glass" id="summary">
        <div class="summary-row">
          <span>Sous-total</span>
          <span id="sumSubtotal">${euros(total)}</span>
        </div>
        <div class="summary-row" id="sumReducRow" style="display:${reduction > 0 ? "flex" : "none"}">
          <span>Réduction</span>
          <span class="neg" id="sumReduc">−${euros(reduction)}</span>
        </div>
        <div class="summary-row">
          <span>Livraison</span>
          <span id="sumDelivery">${livraisonTxt}</span>
        </div>
        <div class="summary-row total">
          <b>Total</b>
          <span id="sumTotal">${euros(totalFinal)}</span>
        </div>
      </div>
    </div>
    <div class="bottom-cta">
      <button class="cta-btn" id="btnValider">
        <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
        Valider ma commande
      </button>
    </div>`;

  bindCartEvents();
}

function cartItemHtml(l, i){
  return `
    <div class="cart-item glass-soft">
      <div class="cart-item-thumb">
        <img src="${esc(l.image)}" alt="" onerror="this.style.opacity='.3'">
      </div>
      <div class="cart-item-info">
        <div class="cart-item-name">${esc(l.nom)}</div>
        ${l.poids ? `<div class="cart-item-variant">${esc(l.poids)}</div>` : ""}
        <div class="cart-item-price">${esc(l.prix)}</div>
      </div>
      <div class="cart-item-qty">
        <button data-a="moins" data-i="${i}" aria-label="Moins">−</button>
        <span data-qty="${i}">${l.qte}</span>
        <button data-a="plus" data-i="${i}" aria-label="Plus">+</button>
      </div>
      <button class="cart-item-remove" data-i="${i}" aria-label="Supprimer">×</button>
    </div>`;
}

function bindCartEvents(){
  document.getElementById("btnRetourPanier").onclick = afficherAccueil;

  document.querySelectorAll(".cart-item-qty button").forEach(b => {
    b.onclick = () => {
      const i = Number(b.dataset.i);
      if (b.dataset.a === "plus") panier[i].qte++;
      else panier[i].qte--;
      if (panier[i].qte <= 0){ panier.splice(i, 1); afficherPanier(); return; }
      const sp = document.querySelector(`[data-qty="${i}"]`);
      if (sp) sp.textContent = panier[i].qte;
      updateCartTotals();
      haptique("touche");
    };
  });

  document.querySelectorAll(".cart-item-remove").forEach(b => {
    b.onclick = () => {
      panier.splice(Number(b.dataset.i), 1);
      afficherPanier();
      haptique("touche");
    };
  });

  document.getElementById("deliveryRow").onclick = () => {
    infos.surPlace = !infos.surPlace;
    afficherPanier();
    haptique("touche");
  };

  ["ville", "dept", "tel"].forEach(k => {
    const el = document.getElementById(k);
    if (el) el.oninput = () => { infos[k] = el.value; };
  });

  document.getElementById("promoRow").onclick = async () => {
    const code = prompt("Code promo (vide pour retirer)");
    if (code === null) return;
    if (!code.trim()){ promoCode = ""; promoType = ""; promoValue = 0; afficherPanier(); return; }
    try {
      const r = await fetch(URL_BOT + "/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim().toUpperCase(), montant: totalPanier(), commit: false })
      });
      const j = await r.json();
      if (j.ok){
        promoCode = j.code; promoType = j.type; promoValue = j.value;
        afficherPanier();
        haptique("success");
      } else alerte(j.erreur || "Code invalide");
    } catch (e) { alerte("Impossible de vérifier le code pour l'instant."); }
  };

  document.getElementById("btnValider").onclick = envoyerCommande;
}

function updateCartTotals(){
  const total = totalPanier();
  const reduction = calculPromoReduction();
  const totalFinal = totalApresPromo();
  const sub = document.getElementById("sumSubtotal");
  const sum = document.getElementById("sumTotal");
  const del = document.getElementById("sumDelivery");
  const redRow = document.getElementById("sumReducRow");
  const red = document.getElementById("sumReduc");
  if (sub) sub.textContent = euros(total);
  if (sum) sum.textContent = euros(totalFinal);
  if (del) del.textContent = infos.surPlace ? "Retrait" : (total >= MIN_LIVRAISON ? "Offerte" : "Min. " + euros(MIN_LIVRAISON));
  if (redRow) redRow.style.display = reduction > 0 ? "flex" : "none";
  if (red) red.textContent = "−" + euros(reduction);
}

// ====== SEARCH ======
function afficherRecherche(){
  const overlay = document.createElement("div");
  overlay.className = "search-overlay";
  overlay.innerHTML = `
    <div class="search-bar">
      <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <input type="text" id="searchInput" placeholder="Rechercher un produit..." autocomplete="off">
      <button class="icon-btn" id="closeSearch" aria-label="Fermer">
        <svg viewBox="0 0 24 24"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="search-results" id="searchResults"></div>`;
  document.body.appendChild(overlay);

  const input = overlay.querySelector("#searchInput");
  const results = overlay.querySelector("#searchResults");

  function filter(q){
    const ql = q.toLowerCase().trim();
    if (!ql){ results.innerHTML = ""; return; }
    const found = produits.filter(p =>
      (p.nom || "").toLowerCase().includes(ql) ||
      (p.description || "").toLowerCase().includes(ql)
    );
    if (!found.length){
      results.innerHTML = `<p class="vide">Aucun produit trouvé</p>`;
      return;
    }
    results.innerHTML = found.map(p => `
      <div class="search-result" data-id="${p.id}">
        <img src="${esc(p.image)}" alt="" onerror="this.style.opacity='.3'">
        <div class="sr-name">${esc(p.nom)}</div>
        <div class="sr-price">${esc(optionsDe(p)[0].prix)}</div>
      </div>`).join("");
    results.querySelectorAll(".search-result").forEach(r => {
      r.onclick = () => { overlay.remove(); afficherFiche(Number(r.dataset.id)); };
    });
  }

  input.oninput = () => filter(input.value);
  input.focus(); // synchrone : iOS accepte dans le contexte du geste
  overlay.querySelector("#closeSearch").onclick = () => overlay.remove();
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
}

// ====== ORDER ======
async function envoyerCommande(){
  if (!infos.surPlace){
    if (totalPanier() < MIN_LIVRAISON) return alerte(`La livraison commence à ${euros(MIN_LIVRAISON)}. Choisis « Retrait en boutique ».`);
    if (!infos.ville.trim() || !infos.dept.trim() || !infos.tel.trim()) return alerte("Merci de remplir adresse, ville/département et téléphone.");
  }
  const lignes = panier.map(l => `- ${l.qte} x ${l.nom} (${l.poids}) : ${euros(nombre(l.prix) * l.qte)}`);
  let texte = `Bonjour, je souhaite commander :\n${lignes.join("\n")}\nSous-total : ${euros(totalPanier())}`;
  const reduction = calculPromoReduction();
  if (promoCode && reduction > 0) texte += `\nCode promo : ${promoCode} (−${euros(reduction)})`;
  texte += `\nTotal : ${euros(totalApresPromo())}`;
  if (infos.surPlace) texte += "\n\nRetrait en boutique : oui";
  else texte += `\n\nAdresse : ${infos.ville.trim()}\nVille / Département : ${infos.dept.trim()}\nTéléphone : ${infos.tel.trim()}` + (infos.heure ? `\nCréneau : ${infos.heure}` : "");

  // Consommation du code promo côté serveur (non bloquant)
  if (promoCode && reduction > 0){
    try {
      await fetch(URL_BOT + "/promo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: promoCode, montant: totalPanier(), commit: true })
      });
    } catch (e) { /* silencieux : la commande part quand même */ }
  }

  const lien = `https://t.me/${PSEUDO_TELEGRAM}?text=${encodeURIComponent(texte)}`;
  if (tg) tg.openTelegramLink(lien); else window.open(lien, "_blank");
}

// ====== ACCESS CODE (inchangé) ======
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

// ====== LOADING ======
function prechargerImages(liste){
  return new Promise(resolve => {
    let restants = liste.length;
    if (!restants) return resolve();
    liste.forEach(p => {
      const img = new Image();
      img.onload = img.onerror = () => { restants--; if (restants === 0) resolve(); };
      img.src = p.image;
    });
  });
}

function chargerBoutique(){
  fetch("products.json?t=" + Date.now())
    .then(r => r.json())
    .then(data => {
      produits = data;
      prechargerImages(produits).then(() => afficherAccueil());
    })
    .catch(e => {
      app.innerHTML = `<p class="vide">Impossible de charger les produits.<br><small>${esc(e && e.message)}</small></p>`;
    });
}

if (tg && tg.BackButton) tg.BackButton.onClick(afficherAccueil);
verifierAcces().then(ouvert => { if (ouvert) chargerBoutique(); });


// ====== SWIPE V2 (à coller tout à la fin de app.js) ======
var deckListe = [];
(function(){
  const s = document.createElement("style");
  s.textContent = `
    .deck-zone,.deck .carte{touch-action:pan-y !important}
    .deck .carte{-webkit-backdrop-filter:none !important;backdrop-filter:none !important;filter:none !important;
      transition:transform .3s ease-out,opacity .3s ease-out !important}
    .deck .carte.drag{transition:none !important}
    .deck .carte.dessous{z-index:1;opacity:0;transform:scale(.94)}`;
  document.head.appendChild(s);
})();

function renderDeck(){
  const deck = document.getElementById("deck");
  if (!deck) return;
  deckListe = produits; // garde la bonne liste (utile pour les favoris)
  enMouvement = false;
  if (!deckListe.length){ deck.innerHTML = `<p class="vide">Aucun produit pour le moment.</p>`; majPoints(); return; }
  indexCarte = indexCarte % deckListe.length;
  deck.innerHTML = carteHtml(deckListe[indexCarte], "active");
  majPoints();
  brancherCarte(deck.querySelector(".carte"));
}

function majPoints(){
  const p = document.getElementById("points");
  if (p) p.innerHTML = deckListe.map((_, i) => `<span class="${i === indexCarte ? "actif" : ""}"></span>`).join("");
}

// Prépare la carte suivante (pas = 1) ou précédente (pas = -1) sous la pile
function carteDessous(pas){
  const deck = document.getElementById("deck");
  const n = deckListe.length;
  let c = deck.querySelector(".carte.dessous");
  if (c && Number(c.dataset.pas) === pas) return c;
  if (c) c.remove();
  if (n < 2) return null;
  deck.insertAdjacentHTML("afterbegin", carteHtml(deckListe[(indexCarte + pas + n) % n], "dessous"));
  c = deck.firstElementChild;
  c.dataset.pas = pas;
  return c;
}

// La carte du dessus part du côté choisi (-1 gauche, 1 droite)
function partir(el, cote, pas){
  if (enMouvement || deckListe.length < 2) return;
  enMouvement = true;
  const dessous = carteDessous(pas);
  void dessous.offsetWidth;
  el.classList.remove("drag");
  el.style.transform = `translate3d(${cote * 130}%,0,0) rotate(${cote * 14}deg)`;
  el.style.opacity = "0";
  dessous.style.opacity = "1";
  dessous.style.transform = "scale(1)";
  haptique("touche");
  setTimeout(() => {
    if (!dessous.isConnected){ enMouvement = false; return; }
    indexCarte = (indexCarte + pas + deckListe.length) % deckListe.length;
    el.remove();
    dessous.className = "carte active";
    dessous.style.opacity = dessous.style.transform = "";
    majPoints();
    brancherCarte(dessous);
    enMouvement = false;
  }, 300);
}

function brancherCarte(el){
  el.querySelector(".card-plus").onclick = () => afficherFiche(Number(el.dataset.id));
  const fav = el.querySelector(".card-fav");
  fav.onclick = () => {
    const id = Number(el.dataset.id);
    favoris = favoris.includes(id) ? favoris.filter(x => x !== id) : [...favoris, id];
    localStorage.setItem("favoris", JSON.stringify(favoris));
    fav.classList.toggle("actif", favoris.includes(id));
    haptique("touche");
  };

  let x0 = 0, y0 = 0, dx = 0, t0 = 0, pid = null, axe = null;
  const remettre = () => {
    el.classList.remove("drag");
    el.style.transform = el.style.opacity = "";
    const d = document.querySelector(".carte.dessous");
    if (d) d.style.opacity = "0";
  };

  el.onpointerdown = (e) => {
    if (enMouvement || e.target.closest("button")) return;
    pid = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; axe = null;
    t0 = performance.now();
    el.setPointerCapture?.(pid);
  };
  el.onpointermove = (e) => {
    if (e.pointerId !== pid) return;
    const x = e.clientX - x0, y = e.clientY - y0;
    if (!axe && Math.hypot(x, y) > 8) axe = Math.abs(x) > Math.abs(y) ? "h" : "v";
    if (axe !== "h") return;
    dx = x;
    el.classList.add("drag");
    el.style.transform = `translate3d(${dx}px,0,0) rotate(${dx / 22}deg)`;
    const d = carteDessous(1);
    if (d) d.style.opacity = Math.min(1, Math.abs(dx) / 160);
  };
  el.onpointerup = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (!axe) return afficherFiche(Number(el.dataset.id));
    const vite = Math.abs(dx) / (performance.now() - t0) > 0.5 && Math.abs(dx) > 30;
    if (axe === "h" && deckListe.length > 1 && (Math.abs(dx) > 90 || vite)) partir(el, Math.sign(dx), 1);
    else remettre();
  };
  el.onpointercancel = () => { pid = null; remettre(); };
}

function suivant(){
  const el = document.querySelector(".carte.active");
  if (el) partir(el, -1, 1);
}
function precedent(){
  const el = document.querySelector(".carte.active");
  if (el) partir(el, 1, -1);
}

function afficherFavoris(){
  const tous = produits;
  produits = tous.filter(p => favoris.includes(p.id));
  indexCarte = 0;
  renderDeck();
  if (!produits.length)
    document.getElementById("deck").innerHTML = `<p class="vide">Aucun favori pour l'instant.</p>`;
  produits = tous;
  document.querySelector(".deck-zone").scrollIntoView({ behavior: "smooth", block: "center" });
}

// ====== NOUVEAUTÉ À LA CARTE ======
var minuteurNouveau;
const bindAvant = bindStoreEvents;
bindStoreEvents = function(hero){
  bindAvant(hero);
  clearInterval(minuteurNouveau);
  const bloc = document.querySelector(".promo");
  if (!bloc) return;
  const recents = [...produits].sort((a, b) => b.id - a.id).slice(0, 3);
  const img = bloc.querySelector(".promo-img img");
  const points = document.querySelector(".banner-dots");
  bloc.querySelector(".promo-titre").textContent = "Nouveauté à la Carte";
  let i = 0;
  const montrer = () => {
    const p = recents[i];
    img.src = p.image;
    bloc.querySelector(".promo-sub").textContent = p.nom;
    document.getElementById("heroDecouvrir").onclick = () => afficherFiche(p.id);
    points.innerHTML = recents.map((_, n) => `<span class="${n === i ? "actif" : ""}"></span>`).join("");
  };
  montrer();
  if (recents.length > 1)
    minuteurNouveau = setInterval(() => { i = (i + 1) % recents.length; montrer(); }, 4000);
};

// ====== NOUVEAUTÉS EN GRILLE ======
const styleGrille = document.createElement("style");
styleGrille.textContent = `
  .grille{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding-bottom:20px}
  .tuile{display:flex;flex-direction:column;gap:6px;padding:8px;border-radius:20px;
    color:#fff;text-align:left;font:inherit;cursor:pointer;min-width:0;
    background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18)}
  .tuile img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px}
  .tuile b{font-size:14px;padding:0 4px}
  .tuile span{font-size:15px;font-weight:800;color:#00F0E0;padding:0 4px}`;
document.head.appendChild(styleGrille);

const bindAvantGrille = bindStoreEvents;
bindStoreEvents = function(hero){
  bindAvantGrille(hero);
  const zone = document.querySelector(".deck-zone");
  const grille = document.createElement("div");
  grille.className = "grille";
  grille.style.display = "none";
  zone.before(grille);

  document.querySelectorAll(".cat-pill").forEach(b => b.addEventListener("click", () => {
    const nouveau = b.dataset.cat === "new";
    grille.style.display = nouveau ? "grid" : "none";
    [zone, document.querySelector(".deck-nav"), document.getElementById("points")]
      .forEach(el => el.style.display = nouveau ? "none" : "");
    document.querySelector(".section-head h2").textContent = nouveau ? "Nouveautés" : "Nos produits";
    if (!nouveau) return;
    grille.innerHTML = [...produits].sort((x, y) => y.id - x.id).slice(0, 8).map(p => `
      <button class="tuile" data-id="${p.id}">
        <img src="${esc(p.image)}" alt="">
        <b>${esc(p.nom)}</b>
        <span>${esc(optionsDe(p)[0].prix)}</span>
      </button>`).join("");
    grille.querySelectorAll(".tuile").forEach(t => t.onclick = () => afficherFiche(Number(t.dataset.id)));
  }));
};


// ====== AVIS PRODUITS ======
const styleAvis = document.createElement("style");
styleAvis.textContent = `
  .avis-form,.avis-un{display:flex;flex-direction:column;gap:8px;padding:12px;margin-bottom:10px;
    border-radius:18px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18)}
  .etoiles button{background:none;border:0;font-size:30px;color:rgba(255,255,255,.3);padding:0 4px}
  .etoiles button.on{color:#ffd23f}
  .avis-form textarea{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.18);
    border-radius:12px;padding:10px;font:inherit;font-size:16px;resize:none}
  .avis-envoi{height:44px;border-radius:999px;color:#fff;font:inherit;font-weight:600;
    background:rgba(0,240,224,.15);border:1px solid #00F0E0}`;
document.head.appendChild(styleAvis);

function htmlAvis(a){
  return `<div class="avis-un"><b>${esc(a.n)} <span style="color:#ffd23f">${"★".repeat(a.s)}</span></b>${a.c ? `<div>${esc(a.c)}</div>` : ""}</div>`;
}

async function montrerAvis(p){
  const c = document.getElementById("detailContent");
  c.innerHTML = `
    <div class="avis-form">
      <div class="etoiles">${[1,2,3,4,5].map(n => `<button type="button" data-n="${n}">★</button>`).join("")}</div>
      <textarea rows="3" maxlength="200" placeholder="Ton avis..."></textarea>
      <button type="button" class="avis-envoi">Publier mon avis</button>
    </div>
    <div class="avis-liste">Chargement...</div>`;
  const liste = c.querySelector(".avis-liste");
  const etoiles = c.querySelectorAll(".etoiles button");
  const envoi = c.querySelector(".avis-envoi");
  let note = 0;
  etoiles.forEach(b => b.onclick = () => {
    note = Number(b.dataset.n);
    etoiles.forEach(x => x.classList.toggle("on", Number(x.dataset.n) <= note));
    haptique("touche");
  });
  envoi.onclick = async () => {
    if (!note) return alerte("Choisis une note.");
    envoi.disabled = true;
    try {
      const r = await fetch(URL_BOT + "/avis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, note, texte: c.querySelector("textarea").value, initData: tg ? tg.initData : "" })
      });
      const j = await r.json();
      if (!j.ok) { alerte(j.erreur || "Envoi impossible."); envoi.disabled = false; return; }
      if (!liste.querySelector(".avis-un")) liste.innerHTML = "";
      liste.insertAdjacentHTML("afterbegin", htmlAvis(j.avis));
      c.querySelector(".avis-form").remove();
      haptique("success");
    } catch (e) { alerte("Envoi impossible."); envoi.disabled = false; }
  };
  try {
    const j = await (await fetch(URL_BOT + "/avis?id=" + p.id)).json();
    if (liste.querySelector(".avis-un")) return;
    liste.innerHTML = j.liste.length ? j.liste.map(htmlAvis).join("") : "Aucun avis pour le moment.";
  } catch (e) { liste.textContent = "Impossible de charger les avis."; }
}

const bindDetailAvant = bindDetailEvents;
bindDetailEvents = function(p){
  bindDetailAvant(p);
  document.querySelector('.detail-tab[data-tab="avis"]').addEventListener("click", () => montrerAvis(p));
};


// ====== AVIS PRODUITS ======
/*
const styleAvis = document.createElement("style");
styleAvis.textContent = `
  .avis-form,.avis-un{display:flex;flex-direction:column;gap:8px;padding:12px;margin-bottom:10px;
    border-radius:18px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.18)}
  .etoiles button{background:none;border:0;font-size:30px;color:rgba(255,255,255,.3);padding:0 4px}
  .etoiles button.on{color:#ffd23f}
  .avis-form textarea{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.18);
    border-radius:12px;padding:10px;font:inherit;font-size:16px;resize:none}
  .avis-envoi{height:44px;border-radius:999px;color:#fff;font:inherit;font-weight:600;
    background:rgba(0,240,224,.15);border:1px solid #00F0E0}`;
document.head.appendChild(styleAvis);

function htmlAvis(a){
  return `<div class="avis-un"><b>${esc(a.n)} <span style="color:#ffd23f">${"★".repeat(a.s)}</span></b>${a.c ? `<div>${esc(a.c)}</div>` : ""}</div>`;
}

async function montrerAvis(p){
  const c = document.getElementById("detailContent");
  c.innerHTML = `
    <div class="avis-form">
      <div class="etoiles">${[1,2,3,4,5].map(n => `<button type="button" data-n="${n}">★</button>`).join("")}</div>
      <textarea rows="3" maxlength="200" placeholder="Ton avis..."></textarea>
      <button type="button" class="avis-envoi">Publier mon avis</button>
    </div>
    <div class="avis-liste">Chargement...</div>`;
  const liste = c.querySelector(".avis-liste");
  const etoiles = c.querySelectorAll(".etoiles button");
  const envoi = c.querySelector(".avis-envoi");
  let note = 0;
  etoiles.forEach(b => b.onclick = () => {
    note = Number(b.dataset.n);
    etoiles.forEach(x => x.classList.toggle("on", Number(x.dataset.n) <= note));
    haptique("touche");
  });
  envoi.onclick = async () => {
    if (!note) return alerte("Choisis une note.");
    envoi.disabled = true;
    try {
      const r = await fetch(URL_BOT + "/promo?avis=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, note, texte: c.querySelector("textarea").value, initData: tg ? tg.initData : "" })
      });
      const j = await r.json();
      if (!j.ok) { alerte(j.erreur || "Envoi impossible."); envoi.disabled = false; return; }
      if (!liste.querySelector(".avis-un")) liste.innerHTML = "";
      liste.insertAdjacentHTML("afterbegin", htmlAvis(j.avis));
      c.querySelector(".avis-form").remove();
      haptique("success");
    } catch (e) { alerte("Envoi impossible."); envoi.disabled = false; }
  };
  try {
    const j = await (await fetch(URL_BOT + "/promo?avis=1&id=" + p.id)).json();
    if (liste.querySelector(".avis-un")) return;
    liste.innerHTML = j.liste.length ? j.liste.map(htmlAvis).join("") : "Aucun avis pour le moment.";
  } catch (e) { liste.textContent = "Impossible de charger les avis."; }
}

const bindDetailAvant = bindDetailEvents;
bindDetailEvents = function(p){
  bindDetailAvant(p);
  document.querySelector('.detail-tab[data-tab="avis"]').addEventListener("click", () => montrerAvis(p));
};
const fetchAvant = window.fetch;
window.fetch = (u, o) => fetchAvant(typeof u === "string"
  ? u.replace("/avis?id=", "/promo?avis=1&id=").replace(/\/avis$/, "/promo?avis=1")
  : u, o);
*/
