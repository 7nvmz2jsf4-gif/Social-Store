// ====== CONFIG ======
const NOM_BOUTIQUE = "Dr Family";
const SOUS_NOM = "Boutique officielle";
const PSEUDO_TELEGRAM = "social04sav";
const MIN_LIVRAISON = 50;
const FRAIS_LIVRAISON = 4.90;
const LOGO = "logo.png";
const URL_BOT = "https://social-bot.f4bp9h484k.workers.dev";

// ====== TELEGRAM ======
const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
  tg.ready(); tg.expand();
  tg.setHeaderColor("#020408"); tg.setBackgroundColor("#020408");
}

// ====== STATE ======
const app = document.getElementById("app");
let produits = [];
let panier = lire("panier", []);
let favoris = lire("favoris", []);
let infos = lire("infos", { ville: "", dept: "", tel: "", surPlace: false, heure: "" });
let promoActive = null;
let screen = "store";
let modeListe = "tous";
let categorieActive = null;
let produitCourant = null;
let choix = 0;
let quantiteDetail = 1;
let indexCarte = 0;
let enMouvement = false;
let history = [];
let inscriptionOk = false;

function lire(k, def){ try{ const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; }catch(e){ return def; } }
function ecrire(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }

// ====== UTILS ======
function esc(t){ const d = document.createElement("div"); d.textContent = t == null ? "" : t; return d.innerHTML; }
function optionsDe(p){ return Array.isArray(p.options) && p.options.length ? p.options : [{ prix: p.prix || "", poids: "" }]; }
function nombre(prix){ return parseFloat(String(prix).replace(",", ".").replace(/[^0-9.]/g, "")) || 0; }
function euros(n){ return n.toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " €"; }
function nbArticles(){ return panier.reduce((s, l) => s + l.qte, 0); }
function sousTotal(){ return panier.reduce((s, l) => s + nombre(l.prix) * l.qte, 0); }
function reductionPromo(){ return promoActive ? Math.min(promoActive.reduction, sousTotal()) : 0; }
function fraisLivraison(){ return infos.surPlace ? 0 : (panier.length ? FRAIS_LIVRAISON : 0); }
function totalPanier(){ return Math.max(0, sousTotal() - reductionPromo() + fraisLivraison()); }
function alerte(msg){ if (tg && tg.showAlert) tg.showAlert(msg); else alert(msg); }
function haptique(type){
  try {
    if (!tg || !tg.HapticFeedback) return;
    if (type === "touche") tg.HapticFeedback.impactOccurred("light");
    else tg.HapticFeedback.notificationOccurred(type);
  } catch (e) {}
}
function listeActive(){
  if (modeListe === "favoris") return produits.filter(p => favoris.includes(p.id));
  if (modeListe === "nouveautes") return produits.filter(p => p.nouveau === true);
  if (modeListe === "categorie" && categorieActive) return produits.filter(p => (p.categorie || "Autres").toLowerCase() === categorieActive.toLowerCase());
  return produits;
}
function categoriesUniques(){
  const set = new Set(produits.map(p => p.categorie || "Autres"));
  return [...set];
}

// ====== NAVIGATION ======
function go(name, opts = {}){
  if (screen === name && !opts.force) return;
  history.push({ screen, produitCourant });
  screen = name;
  render();
}
function back(){
  const prev = history.pop();
  if (prev) { screen = prev.screen; produitCourant = prev.produitCourant || null; render(); }
  else render();
}
function bindBackButton(){
  if (!tg || !tg.BackButton) return;
  if (screen === "store" || screen === "profil") tg.BackButton.hide();
  else tg.BackButton.show();
}
if (tg) tg.BackButton.onClick(back);

function render(){
  document.querySelectorAll(".screen").forEach(el => el.classList.remove("visible"));
  bindBackButton();
  if (screen === "store") renderStore();
  else if (screen === "detail") renderDetail();
  else if (screen === "cart") renderCart();
  else if (screen === "profil") renderProfil();
}

// ====== STORE ======
function headerStore(){
  return `
    <header class="store-head">
      <div class="logo-box">
        <img src="${LOGO}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
        <div class="logo-fallback" style="display:none">
          <span class="l1">${esc(NOM_BOUTIQUE)}</span>
          <span class="l2">${esc(SOUS_NOM)}</span>
        </div>
      </div>
      <button class="icon-btn" id="btnSearch" aria-label="Rechercher">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      </button>
      <button class="icon-btn" id="btnCart" aria-label="Panier">
        <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
        ${nbArticles() ? `<span class="badge-count">${nbArticles()}</span>` : ""}
      </button>
    </header>`;
}

function renderStore(){
  const liste = listeActive();
  const hero = liste[0] || produits[0];
  const pills = [
    { k: "tous", l: "Produits" },
    { k: "categories", l: "Catégories" },
    { k: "nouveautes", l: "Nouveautés" },
    { k: "favoris", l: "Favoris" },
  ];
  const actifK = modeListe === "categorie" ? "categories" : modeListe;
  app.innerHTML = `
    <div class="screen visible" id="scr-store">
      ${headerStore()}
      <div class="cat-row" id="catRow">
        ${pills.map(p => `<button class="cat-pill ${p.k === actifK ? "actif" : ""}" data-k="${p.k}">${p.l}</button>`).join("")}
      </div>
      ${modeListe === "categorie" ? `
        <div class="cat-row" id="catSubRow">
          ${categoriesUniques().map(c => `<button class="cat-pill ${categorieActive === c ? "actif" : ""}" data-c="${esc(c)}">${esc(c)}</button>`).join("")}
        </div>
      ` : ""}
      ${hero ? `
        <div class="banner glass">
          <div class="banner-txt">
            <h2><span>Nouvelle</span><span>Collection</span></h2>
            <p>Découvre nos nouveautés</p>
            <button class="banner-btn" id="heroDiscover">Découvrir <svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></button>
          </div>
          <div class="banner-img"><img src="${esc(hero.image)}" alt=""></div>
        </div>
        <div class="dots"><span class="actif"></span><span></span><span></span></div>
      ` : ""}
      <div class="section-head">
        <h2>Nos produits</h2>
        <span class="link" id="voirTout">Tout voir <svg viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg></span>
      </div>
      <div class="deck-zone"><div class="deck" id="deck"></div></div>
      ${bottomNav(modeListe === "favoris" ? "favs" : modeListe === "categorie" ? "cats" : "store")}
    </div>`;

  document.getElementById("btnCart").onclick = () => go("cart");
  document.getElementById("btnSearch").onclick = () => {
    const q = prompt("Rechercher un produit");
    if (q) {
      const f = produits.find(p => p.nom.toLowerCase().includes(q.toLowerCase()));
      if (f) { produitCourant = f; go("detail"); }
      else alerte("Aucun produit trouvé.");
    }
  };
  document.getElementById("catRow").querySelectorAll(".cat-pill").forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (k === "categories") { modeListe = "categorie"; categorieActive = categoriesUniques()[0] || null; }
    else { modeListe = k; categorieActive = null; }
    indexCarte = 0;
    renderStore();
  });
  const sub = document.getElementById("catSubRow");
  if (sub) sub.querySelectorAll(".cat-pill").forEach(b => b.onclick = () => {
    categorieActive = b.dataset.c;
    indexCarte = 0;
    renderStore();
  });
  const hd = document.getElementById("heroDiscover");
  if (hd && hero) hd.onclick = () => { produitCourant = hero; go("detail"); };
  document.getElementById("voirTout").onclick = () => { modeListe = "tous"; categorieActive = null; indexCarte = 0; renderStore(); };
  bindBottomNav();
  indexCarte = Math.min(indexCarte, Math.max(0, liste.length - 1));
  renderDeck();
}

function bottomNav(actif){
  const items = [
    { k: "store", lbl: "Accueil", ico: `<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>` },
    { k: "cats", lbl: "Catégories", ico: `<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>` },
    { k: "favs", lbl: "Favoris", ico: `<path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.7 5c2 0 3.6 1.1 4.6 2.6H12c1-1.5 2.6-2.6 4.6-2.6 3.5 0 5.7 3.4 4.2 6.8C19.5 16.4 12 21 12 21z"/>` },
    { k: "profil", lbl: "Profil", ico: `<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>` },
  ];
  return `<nav class="bottom-nav">${items.map(it => `
    <button class="nav-item ${it.k === actif ? "actif" : ""}" data-k="${it.k}">
      <svg viewBox="0 0 24 24">${it.ico}</svg>
      <span>${it.lbl}</span>
    </button>`).join("")}</nav>`;
}

function bindBottomNav(){
  document.querySelectorAll(".bottom-nav .nav-item").forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (k === "store") { modeListe = "tous"; categorieActive = null; go("store"); }
    else if (k === "cats") { modeListe = "categorie"; categorieActive = categoriesUniques()[0] || null; go("store"); }
    else if (k === "favs") { modeListe = "favoris"; categorieActive = null; go("store"); }
    else if (k === "profil") go("profil");
  });
}

// ====== DECK ======
function carteHtml(p, role){
  const actif = role === "active";
  const estFav = favoris.includes(p.id);
  return `
    <div class="card glass ${role}" data-id="${p.id}">
      ${actif ? `<div class="card-badge">En stock</div>` : ""}
      <button class="card-heart ${estFav ? "actif" : ""}" data-id="${p.id}" aria-label="Favori">
        <svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.7 5c2 0 3.6 1.1 4.6 2.6H12c1-1.5 2.6-2.6 4.6-2.6 3.5 0 5.7 3.4 4.2 6.8C19.5 16.4 12 21 12 21z"/></svg>
      </button>
      <div class="card-img"><img src="${esc(p.image)}" alt="${esc(p.nom)}" loading="lazy"></div>
      <div class="card-info">
        <div>
          <div class="card-name">${esc(p.nom)}</div>
          <div class="card-price">${esc(optionsDe(p)[0].prix)}</div>
        </div>
        <button class="card-plus" data-id="${p.id}" aria-label="Voir">+</button>
      </div>
    </div>`;
}

function renderDeck(){
  const deck = document.getElementById("deck");
  if (!deck) return;
  const liste = listeActive();
  if (!liste.length){
    deck.innerHTML = `<p class="vide">Aucun produit à afficher.</p>`;
    return;
  }
  const total = liste.length;
  indexCarte = ((indexCarte % total) + total) % total;
  const actif = liste[indexCarte];
  const gauche = liste[(indexCarte - 1 + total) % total];
  const droite = liste[(indexCarte + 1) % total];

  deck.innerHTML =
    (total > 2 ? carteHtml(droite, "droite") : "") +
    (total > 1 ? carteHtml(gauche, "gauche") : "") +
    carteHtml(actif, "active");

  deck.querySelectorAll(".card-plus").forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    produitCourant = produits.find(x => x.id === Number(b.dataset.id));
    if (produitCourant) go("detail");
  });
  deck.querySelectorAll(".card-heart").forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    const id = Number(b.dataset.id);
    if (favoris.includes(id)) favoris = favoris.filter(x => x !== id);
    else favoris.push(id);
    ecrire("favoris", favoris);
    haptique("touche");
    b.classList.toggle("actif", favoris.includes(id));
  });
  const activeEl = deck.querySelector(".card.active");
  if (activeEl) {
    activeEl.addEventListener("click", (e) => {
      if (e.target.closest(".card-heart, .card-plus")) return;
      produitCourant = produits.find(x => x.id === Number(activeEl.dataset.id));
      if (produitCourant) go("detail");
    });
    activerSwipe(activeEl);
  }
}

function activerSwipe(el){
  let sx = 0, sy = 0, dx = 0, pid = null, axe = null, drag = false;
  let tPrec = 0, dxPrec = 0, vit = 0;
  const RUBBER = 100, FACT = 0.35, SEUIL = 80, VIT = 0.55;

  el.onpointerdown = (e) => {
    if (enMouvement) return;
    drag = true; pid = e.pointerId; axe = null;
    sx = e.clientX; sy = e.clientY; dx = 0; dxPrec = 0; vit = 0; tPrec = performance.now();
    el.setPointerCapture?.(pid);
  };
  el.onpointermove = (e) => {
    if (!drag || e.pointerId !== pid) return;
    const x = e.clientX - sx, y = e.clientY - sy;
    if (axe === null) {
      if (Math.abs(x) > 8 || Math.abs(y) > 8) axe = Math.abs(x) > Math.abs(y) ? "h" : "v";
      if (axe === "h") el.classList.add("drag");
    }
    if (axe === "v") { annuler(); return; }
    if (axe !== "h") return;
    e.preventDefault?.();
    let d = x;
    const a = Math.abs(x);
    if (a > RUBBER) d = Math.sign(x) * (RUBBER + (a - RUBBER) * FACT);
    dx = d;
    const now = performance.now();
    const dt = now - tPrec;
    if (dt > 0) { vit = (dx - dxPrec) / dt; dxPrec = dx; tPrec = now; }
    const rotY = -dx * 0.10;
    const op = Math.max(0.35, 1 - Math.abs(dx) / 420);
    const sc = 1 - Math.min(.10, Math.abs(dx) / 1600);
    el.style.transform = `translate3d(${dx}px,0,0) rotateY(${rotY}deg) scale(${sc})`;
    el.style.opacity = op;
  };
  const annuler = () => {
    drag = false; el.classList.remove("drag");
    try { el.releasePointerCapture?.(pid); } catch(_){}
    el.style.transform = ""; el.style.opacity = "";
    el.style.transition = "transform .38s cubic-bezier(.22,.61,.36,1), opacity .38s";
    setTimeout(() => el.style.transition = "", 380);
  };
  const fin = () => {
    if (!drag) return;
    if (axe !== "h") { annuler(); return; }
    drag = false; el.classList.remove("drag");
    try { el.releasePointerCapture?.(pid); } catch(_){}
    const abs = Math.abs(dx);
    const sort = abs > SEUIL || Math.abs(vit) > VIT;
    if (sort) {
      const sens = (dx !== 0 ? Math.sign(dx) : Math.sign(vit)) || 1;
      document.querySelectorAll(".card.gauche, .card.droite").forEach(c => c.classList.add("hidden-pendant"));
      el.style.transform = ""; el.style.opacity = "";
      el.classList.add(sens > 0 ? "sortie-droite" : "sortie-gauche");
      enMouvement = true; haptique("touche");
      setTimeout(() => {
        const l = listeActive().length || 1;
        indexCarte = (indexCarte + (sens > 0 ? 1 : -1) + l) % l;
        renderDeck(); enMouvement = false;
      }, 460);
    } else annuler();
  };
  el.onpointerup = fin;
  el.onpointercancel = fin;
}

// ====== DÉTAIL ======
let tabActif = "description";
const VARIANT_COLORS = [
  "linear-gradient(135deg,#E0F7FA 0%,#00E5FF 100%)",
  "linear-gradient(135deg,#9CA3AF,#4B5563)",
  "linear-gradient(135deg,#A855F7,#EC4899)",
  "linear-gradient(135deg,#FBBF24,#F97316)",
];

function renderDetail(){
  const p = produitCourant;
  if (!p){ go("store"); return; }
  const opts = optionsDe(p);
  const estFav = favoris.includes(p.id);
  const rating = p.rating || (3.5 + ((p.id || 0) % 15) / 10);
  const nbAvis = p.avis || (100 + ((p.id || 0) * 137) % 5000);
  const estNouveau = p.nouveau === true;

  app.innerHTML = `
    <div class="screen visible" id="scr-detail">
      <div class="detail-head">
        <button class="icon-btn" id="dBack" aria-label="Retour">
          <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>
        </button>
        <div></div>
        <button class="icon-btn" id="dFav" aria-label="Favori">
          <svg viewBox="0 0 24 24" style="${estFav ? "fill:#FF4FB8;stroke:#FF4FB8" : ""}"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.7 5c2 0 3.6 1.1 4.6 2.6H12c1-1.5 2.6-2.6 4.6-2.6 3.5 0 5.7 3.4 4.2 6.8C19.5 16.4 12 21 12 21z"/></svg>
        </button>
        <button class="icon-btn" id="dShare" aria-label="Partager">
          <svg viewBox="0 0 24 24"><path d="M12 3v13"/><path d="M7 8l5-5 5 5"/><path d="M5 15v5h14v-5"/></svg>
        </button>
      </div>
      <div class="detail-card glass">
        ${estNouveau ? `<div class="detail-badge">Nouveau</div>` : ""}
        <div class="detail-img"><img src="${esc(p.image)}" alt="${esc(p.nom)}"></div>
        <div class="detail-name">${esc(p.nom)}</div>
        <div class="detail-price-row">
          <div class="detail-price" id="prixAffiche">${esc(opts[0].prix)}</div>
          <div class="qty-pill">
            <button id="qtyMoins">−</button>
            <span id="qtyVal">1</span>
            <button id="qtyPlus">+</button>
          </div>
        </div>
        <div class="detail-rating">
          <svg viewBox="0 0 24 24"><path d="M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1z"/></svg>
          ${rating.toFixed(1).replace(".", ",")} (${nbAvis.toLocaleString("fr-FR")} avis)
        </div>
        <div class="detail-variants" id="variants">
          ${opts.map((o, i) => `
            <button class="variant-dot ${i === choix ? "actif" : ""}" data-i="${i}"
              style="background:${VARIANT_COLORS[i % VARIANT_COLORS.length]}"
              title="${esc(o.poids || o.prix)}"></button>
          `).join("")}
        </div>
      </div>
      <div class="tabs">
        <button class="tab ${tabActif === "description" ? "actif" : ""}" data-t="description">Description</button>
        <button class="tab ${tabActif === "details" ? "actif" : ""}" data-t="details">Détails</button>
        <button class="tab ${tabActif === "avis" ? "actif" : ""}" data-t="avis">Avis</button>
      </div>
      <div class="tab-content" id="tabContent"></div>
      <button class="cta-btn" id="btnAjouter">
        <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
        Ajouter au panier
      </button>
    </div>`;

  quantiteDetail = 1;
  choix = 0;

  const tc = document.getElementById("tabContent");
  function setTab(t){
    tabActif = t;
    document.querySelectorAll(".tab").forEach(x => x.classList.toggle("actif", x.dataset.t === t));
    if (t === "description") tc.innerHTML = `<p>${esc(p.description || "Aucune description.")}</p>`;
    else if (t === "details") tc.innerHTML = opts.map(o => `<p><b>${esc(o.poids || "—")}</b> — ${esc(o.prix)}</p>`).join("") || "<p>—</p>";
    else tc.innerHTML = `<p>★ ${rating.toFixed(1).replace(".", ",")} / 5 — ${nbAvis.toLocaleString("fr-FR")} avis vérifiés.</p>`;
  }
  setTab(tabActif);
  document.querySelectorAll(".tab").forEach(b => b.onclick = () => setTab(b.dataset.t));

  document.querySelectorAll(".variant-dot").forEach(b => b.onclick = () => {
    choix = Number(b.dataset.i);
    document.querySelectorAll(".variant-dot").forEach(x => x.classList.toggle("actif", Number(x.dataset.i) === choix));
    document.getElementById("prixAffiche").textContent = opts[choix].prix;
    haptique("touche");
  });

  document.getElementById("qtyMoins").onclick = () => {
    if (quantiteDetail > 1) { quantiteDetail--; document.getElementById("qtyVal").textContent = quantiteDetail; haptique("touche"); }
  };
  document.getElementById("qtyPlus").onclick = () => {
    if (quantiteDetail < 99) { quantiteDetail++; document.getElementById("qtyVal").textContent = quantiteDetail; haptique("touche"); }
  };

  document.getElementById("dBack").onclick = back;
  document.getElementById("dFav").onclick = (e) => {
    if (favoris.includes(p.id)) favoris = favoris.filter(x => x !== p.id);
    else favoris.push(p.id);
    ecrire("favoris", favoris);
    const svg = e.currentTarget.querySelector("svg");
    const on = favoris.includes(p.id);
    svg.style.fill = on ? "#FF4FB8" : "none";
    svg.style.stroke = on ? "#FF4FB8" : "#fff";
    haptique("touche");
  };
  document.getElementById("dShare").onclick = () => {
    const url = `https://t.me/${PSEUDO_TELEGRAM}`;
    if (tg && tg.openTelegramLink) tg.openTelegramLink(url); else window.open(url, "_blank");
  };
  document.getElementById("btnAjouter").onclick = () => {
    const o = opts[choix];
    const ligne = panier.find(l => l.id === p.id && l.poids === o.poids);
    if (ligne) ligne.qte += quantiteDetail;
    else panier.push({ id: p.id, nom: p.nom, image: p.image, prix: o.prix, poids: o.poids, qte: quantiteDetail });
    ecrire("panier", panier);
    haptique("success");
    go("cart");
  };
}

// ====== PANIER ======
function renderCart(){
  const head = `
    <div class="cart-head">
      <button class="icon-btn" id="cBack" aria-label="Retour">
        <svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>
      </button>
      <h1>Mon panier</h1>
      <button class="icon-btn" id="cMenu" aria-label="Plus">
        <svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>
      </button>
    </div>`;

  if (!panier.length){
    app.innerHTML = `<div class="screen visible" id="scr-cart">${head}<p class="vide">Ton panier est vide.</p></div>`;
    document.getElementById("cBack").onclick = () => go("store");
    document.getElementById("cMenu").onclick = () => go("store");
    return;
  }

  app.innerHTML = `
    <div class="screen visible" id="scr-cart">
      ${head}
      <div class="cart-list">
        ${panier.map((l, i) => `
          <div class="cart-item glass">
            <div class="cart-thumb-wrap">
              <img class="cart-thumb" src="${esc(l.image)}" alt="">
            </div>
            <div class="cart-info">
              <div class="cart-name">${esc(l.nom)}</div>
              <div class="cart-variant">${esc(l.poids || "")}</div>
              <div class="cart-price">${esc(l.prix)}</div>
            </div>
            <div class="cart-actions">
              <button class="cart-del" data-i="${i}" aria-label="Supprimer">×</button>
              <div class="qty">
                <button data-i="${i}" data-a="moins">−</button>
                <span>${l.qte}</span>
                <button data-i="${i}" data-a="plus">+</button>
              </div>
            </div>
          </div>`).join("")}
      </div>
      <div class="cart-row glass-soft" id="rowLivraison">
        <svg viewBox="0 0 24 24"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg>
        <div class="cart-row-text">
          <b>${infos.surPlace ? "Retrait en boutique" : "Livraison"}</b>
          <span>${infos.surPlace ? "Gratuit" : "À domicile ou en point relais · " + euros(FRAIS_LIVRAISON)}</span>
        </div>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
      </div>
      <div class="cart-row glass-soft" id="rowPromo">
        <svg viewBox="0 0 24 24"><path d="M3 12l9-9h9v9l-9 9z"/><circle cx="16" cy="8" r="1.5"/></svg>
        <div class="cart-row-text">
          <b>${promoActive ? "Code : " + esc(promoActive.code) : "Code promo"}</b>
          <span>${promoActive ? "−" + euros(promoActive.reduction) + " appliqués" : "Ajouter un code"}</span>
        </div>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>
      </div>
      <div class="cart-summary glass">
        <div class="summary-row"><span>Sous-total</span><span>${euros(sousTotal())}</span></div>
        ${promoActive ? `<div class="summary-row summary-discount"><span>Réduction (${esc(promoActive.code)})</span><span>−${euros(reductionPromo())}</span></div>` : ""}
        <div class="summary-row"><span>Livraison</span><span>${infos.surPlace ? "Gratuit" : euros(fraisLivraison())}</span></div>
        <div class="summary-row total"><span>Total</span><span>${euros(totalPanier())}</span></div>
      </div>
      <button class="cta-btn" id="btnCheckout">
        <svg viewBox="0 0 24 24"><path d="M6 7h12l-1 12H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
        Valider ma commande
      </button>
    </div>`;

  document.getElementById("cBack").onclick = back;
  document.getElementById("cMenu").onclick = () => go("store");

  document.querySelectorAll(".qty button").forEach(b => b.onclick = () => {
    const i = Number(b.dataset.i);
    if (b.dataset.a === "plus") panier[i].qte++;
    else { panier[i].qte--; if (panier[i].qte <= 0) panier.splice(i, 1); }
    ecrire("panier", panier);
    haptique("touche");
    renderCart();
  });
  document.querySelectorAll(".cart-del").forEach(b => b.onclick = () => {
    panier.splice(Number(b.dataset.i), 1);
    ecrire("panier", panier);
    haptique("touche");
    renderCart();
  });
  document.getElementById("rowLivraison").onclick = () => {
    infos.surPlace = !infos.surPlace;
    ecrire("infos", infos);
    renderCart();
  };
  document.getElementById("rowPromo").onclick = () => openPromoModal();
  document.getElementById("btnCheckout").onclick = validerCommande;
}

// ====== MODAL PROMO ======
function openPromoModal(){
  const back = document.createElement("div");
  back.className = "modal-backdrop";
  back.innerHTML = `
    <div class="modal glass">
      <h3>Code promo</h3>
      <input id="promoInput" type="text" placeholder="Ex : BIENVENUE10" value="${promoActive ? esc(promoActive.code) : ""}" maxlength="30">
      <div class="modal-msg" id="promoMsg"></div>
      <div class="modal-actions">
        <button class="modal-btn" id="promoCancel">Annuler</button>
        <button class="modal-btn primary" id="promoOk">Appliquer</button>
      </div>
    </div>`;
  document.body.appendChild(back);
  requestAnimationFrame(() => back.classList.add("visible"));

  const input = back.querySelector("#promoInput");
  const msg = back.querySelector("#promoMsg");
  const fermer = () => { back.classList.remove("visible"); setTimeout(() => back.remove(), 220); };

  back.querySelector("#promoCancel").onclick = fermer;
  back.onclick = (e) => { if (e.target === back) fermer(); };
  back.querySelector("#promoOk").onclick = async () => {
    const code = input.value.trim().toUpperCase();
    if (!code) { msg.textContent = "Entre un code"; msg.className = "modal-msg err"; return; }
    msg.textContent = "Vérification…"; msg.className = "modal-msg";
    try {
      const r = await fetch(URL_BOT + "/promo", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ code, montant: sousTotal(), commit: false })
      });
      const j = await r.json();
      if (j.ok) {
        promoActive = { code: j.code, reduction: j.reduction, type: j.type, value: j.value };
        msg.textContent = "Code appliqué : −" + euros(j.reduction);
        msg.className = "modal-msg ok";
        haptique("success");
        setTimeout(() => { fermer(); renderCart(); }, 700);
      } else {
        msg.textContent = j.erreur || "Code invalide";
        msg.className = "modal-msg err";
        haptique("error");
      }
    } catch (e) {
      msg.textContent = "Erreur réseau";
      msg.className = "modal-msg err";
    }
  };
}

// ====== VALIDATION ======
async function validerCommande(){
  if (!infos.surPlace){
    if (sousTotal() < MIN_LIVRAISON) return alerte(`La livraison commence à ${euros(MIN_LIVRAISON)}. Choisis « Retrait en boutique » ou ajoute des articles.`);
    if (!infos.ville.trim() || !infos.dept.trim() || !infos.tel.trim()) return alerte("Merci de remplir adresse, ville/département et téléphone (dans Profil).");
  }
  if (promoActive) {
    try {
      await fetch(URL_BOT + "/promo", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ code: promoActive.code, montant: sousTotal(), commit: true })
      });
    } catch (e) {}
  }
  const lignes = panier.map(l => `- ${l.qte} × ${l.nom} (${l.poids}) : ${euros(nombre(l.prix) * l.qte)}`);
  let texte = `Bonjour, je souhaite commander :\n${lignes.join("\n")}\nSous-total : ${euros(sousTotal())}`;
  if (promoActive) texte += `\nCode promo : ${promoActive.code} (−${euros(reductionPromo())})`;
  texte += `\nLivraison : ${infos.surPlace ? "Retrait en boutique" : euros(fraisLivraison())}`;
  texte += `\nTotal : ${euros(totalPanier())}`;
  if (infos.surPlace) texte += "\n\nRetrait en boutique : oui";
  else texte += `\n\nAdresse : ${infos.ville.trim()}\nVille / Département : ${infos.dept.trim()}\nTéléphone : ${infos.tel.trim()}` + (infos.heure ? `\nCréneau : ${infos.heure}` : "");
  const lien = `https://t.me/${PSEUDO_TELEGRAM}?text=${encodeURIComponent(texte)}`;
  if (tg) tg.openTelegramLink(lien); else window.open(lien, "_blank");
}

// ====== PROFIL ======
function renderProfil(){
  const u = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  const nom = u ? (u.first_name || "") + (u.last_name ? " " + u.last_name : "") : "Invité";
  const initiales = nom.trim().split(" ").map(x => x[0]).join("").slice(0, 2).toUpperCase() || "?";
  app.innerHTML = `
    <div class="screen visible" id="scr-profil">
      <div class="profil">
        <div class="profil-head">
          <div class="profil-avatar">${esc(initiales)}</div>
          <div>
            <div class="profil-name">${esc(nom)}</div>
            <div class="profil-sub">${u && u.username ? "@" + esc(u.username) : "Client fidèle"}</div>
          </div>
        </div>
        <div class="profil-block glass">
          <div class="profil-row" id="rowNotif">
            <svg viewBox="0 0 24 24"><path d="M18 16V11a6 6 0 0 0-12 0v5l-2 2v1h16v-1z"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>
            <div class="profil-row-text">
              ${inscriptionOk ? "Notifications activées" : "Activer les notifications"}
              <small>${inscriptionOk ? "Tu recevras les annonces" : "Recevoir les annonces et promos"}</small>
            </div>
          </div>
          <div class="profil-row" id="rowInfos">
            <svg viewBox="0 0 24 24"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
            <div class="profil-row-text">
              Infos de livraison
              <small>${infos.ville ? esc(infos.ville) : "À renseigner"}</small>
            </div>
          </div>
          <div class="profil-row" id="rowStop">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/></svg>
            <div class="profil-row-text">
              Ne plus recevoir les annonces
              <small>Envoie /stop au bot</small>
            </div>
          </div>
        </div>
        <div class="profil-block glass">
          <div class="profil-row" id="rowReset">
            <svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/></svg>
            <div class="profil-row-text">
              Vider le panier
              <small>${nbArticles()} article(s)</small>
            </div>
          </div>
        </div>
      </div>
      ${bottomNav("profil")}
    </div>`;

  bindBottomNav();
  document.getElementById("rowNotif").onclick = async () => {
    await signalerInscription(true);
    haptique("success");
    renderProfil();
  };
  document.getElementById("rowInfos").onclick = () => {
    const v = prompt("Adresse complète", infos.ville || "");
    if (v !== null) infos.ville = v;
    const d = prompt("Ville / Département", infos.dept || "");
    if (d !== null) infos.dept = d;
    const t = prompt("Téléphone", infos.tel || "");
    if (t !== null) infos.tel = t;
    ecrire("infos", infos);
    renderProfil();
  };
  document.getElementById("rowStop").onclick = () => {
    if (tg && tg.openTelegramLink) tg.openTelegramLink(`https://t.me/${PSEUDO_TELEGRAM}?text=${encodeURIComponent("/stop")}`);
  };
  document.getElementById("rowReset").onclick = () => {
    if (!panier.length) return;
    if (confirm("Vider le panier ?")) {
      panier = [];
      ecrire("panier", panier);
      promoActive = null;
      renderProfil();
    }
  };
}

// ====== INSCRIPTION ======
async function signalerInscription(explicite){
  if (!tg || !tg.initData) return;
  try {
    const r = await fetch(URL_BOT + "/inscrire", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({ initData: tg.initData, explicite: !!explicite })
    });
    const j = await r.json();
    if (j.ok && j.inscrit) inscriptionOk = true;
  } catch (e) {}
}

// ====== AUTH ======
const CLE_JETON = "acces_jeton";
const CLE_ACTIF = "acces_actif";
const LETTRES = {2:"ABC",3:"DEF",4:"GHI",5:"JKL",6:"MNO",7:"PQRS",8:"TUV",9:"WXYZ"};
function lireLocal(c){try{return localStorage.getItem(c)}catch(e){return null}}
function ecrireLocal(c,v){try{if(v===null)localStorage.removeItem(c);else localStorage.setItem(c,v)}catch(e){}}
async function appelAcces(methode, corps){
  const ctrl = new AbortController();
  const min = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(URL_BOT + "/acces", { method: methode, headers: corps ? {"Content-Type":"application/json"} : undefined, body: corps ? JSON.stringify(corps) : undefined, signal: ctrl.signal });
    return await r.json();
  } finally { clearTimeout(min); }
}
function ecranCode(longueur){
  return new Promise(resolve => {
    let saisie = "", bloque = false;
    document.body.insertAdjacentHTML("beforeend", `
      <div class="acces" id="acces">
        <div class="acces-bloc">
          <img class="acces-logo" src="${LOGO}" alt="" onerror="this.style.display='none'">
          <p class="acces-titre">Entre ton code</p>
          <div class="acces-points">${"<span class='pt'></span>".repeat(longueur)}</div>
          <p class="acces-msg"></p>
          <div class="acces-clavier">
            ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" class="touche" data-k="${n}"><span class="chiffre">${n}</span><span class="lettres">${LETTRES[n] || ""}</span></button>`).join("")}
            <span class="touche vide"></span>
            <button type="button" class="touche" data-k="0"><span class="chiffre">0</span><span class="lettres"></span></button>
            <button type="button" class="touche eff" data-k="eff">⌫</button>
          </div>
        </div>
      </div>`);
    const ov = document.getElementById("acces");
    const points = ov.querySelectorAll(".pt");
    const msg = ov.querySelector(".acces-msg");
    const grille = ov.querySelector(".acces-points");
    const maj = () => points.forEach((p, i) => p.classList.toggle("plein", i < saisie.length));
    async function valider(){
      bloque = true;
      let r;
      try { r = await appelAcces("POST", { code: saisie, initData: tg && tg.initData ? tg.initData : "" }); }
      catch(e){ msg.textContent = "Connexion impossible, réessaie."; saisie = ""; maj(); bloque = false; return; }
      if (r && r.ok){ ecrireLocal(CLE_JETON, r.jeton || null); haptique("success"); ov.remove(); resolve(true); return; }
      haptique("error");
      grille.classList.add("secoue"); setTimeout(() => grille.classList.remove("secoue"), 500);
      saisie = ""; maj();
      if (r && r.verrouille){
        msg.textContent = "Trop d'essais. Réessaie dans " + (r.minutes || 15) + " min.";
        ov.classList.add("verrou");
        setTimeout(() => { ov.classList.remove("verrou"); bloque = false; }, 30000);
        return;
      }
      msg.textContent = "Code incorrect" + (r && typeof r.restant === "number" ? " — " + r.restant + " essai(s) restant(s)" : "");
      bloque = false;
    }
    function appuyer(k){
      if (bloque) return;
      haptique("touche");
      msg.textContent = "";
      if (k === "eff") saisie = saisie.slice(0, -1);
      else if (saisie.length < longueur) saisie += k;
      maj();
      if (saisie.length === longueur) valider();
    }
    ov.querySelectorAll("[data-k]").forEach(b => b.onclick = () => appuyer(b.dataset.k));
    document.addEventListener("keydown", function f(e){
      if (!document.getElementById("acces")) { document.removeEventListener("keydown", f); return; }
      if (/^\d$/.test(e.key)) appuyer(e.key);
      else if (e.key === "Backspace") appuyer("eff");
    });
  });
}
function ecranErreurAcces(){
  return new Promise(resolve => {
    document.body.insertAdjacentHTML("beforeend", `
      <div class="acces" id="acces">
        <div class="acces-bloc">
          <img class="acces-logo" src="${LOGO}" alt="" onerror="this.style.display='none'">
          <p class="acces-titre">Connexion impossible</p>
          <p class="acces-msg">Vérifie ta connexion puis réessaie.</p>
          <button class="acces-reessayer">Réessayer</button>
        </div>
      </div>`);
    document.querySelector(".acces-reessayer").onclick = async () => {
      document.getElementById("acces").remove();
      const ok = await verifierAcces();
      if (ok) resolve(true);
    };
  });
}
async function verifierAcces(){
  let info;
  try { info = await appelAcces("GET"); }
  catch(e){ return lireLocal(CLE_ACTIF) === "1" ? ecranErreurAcces() : true; }
  ecrireLocal(CLE_ACTIF, info && info.actif ? "1" : "0");
  if (!info || !info.actif){ ecrireLocal(CLE_JETON, null); return true; }
  const jeton = lireLocal(CLE_JETON);
  if (jeton){
    try { const r = await appelAcces("POST", { jeton }); if (r && r.ok) return true; ecrireLocal(CLE_JETON, null); }
    catch(e){ return ecranErreurAcces(); }
  }
  return ecranCode(info.longueur || 4);
}

// ====== CHARGEMENT ======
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
      prechargerImages(produits).then(() => {
        renderStore();
        signalerInscription(false);
      });
    })
    .catch(e => {
      app.innerHTML = `<p class="vide">Impossible de charger les produits.<br><small>${esc(e && e.message)}</small></p>`;
    });
}

verifierAcces().then(ouvert => { if (ouvert) chargerBoutique(); });
