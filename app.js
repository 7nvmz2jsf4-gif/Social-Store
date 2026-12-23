// ====== RÉGLAGES ======
const TITRE = "Social Club Store";
const SOUS_TITRE = "Clique sur un produit pour en savoir plus";
const PSEUDO_TELEGRAM = "social04sav"; // sans le @
const MIN_LIVRAISON = 50; // € minimum pour avoir accès à la livraison
const LOGO = "logo.jpg.PNG"; // nom exact du fichier logo dans le repo
const URL_BOT = "https://social-bot.f4bp9h484k.workers.dev"; // adresse du bot (vérifie le code d'accès)
const LOGO_GIF = "logo.gif"; // logo animé : envoie un fichier « logo.gif » dans le repo et il remplace le logo partout
const VERSION_GIF = 1; // change ce numéro quand tu remplaces le GIF par un autre (évite l'ancienne version en mémoire)
const LOGO_CODE = LOGO; // logo de l'écran du code : mets ici le nom exact de ton GIF, par exemple "logo.gif"
// ======================

const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
  tg.setHeaderColor("#000000");
  tg.setBackgroundColor("#000000");
  tg.MainButton.setParams({ color: "#a855f7", text_color: "#ffffff" });
}

const app = document.getElementById("app");
let produits = [];
let panier = []; // { id, nom, prix, poids, qte }
let vue = "liste";
let produitCourant = null;
let choix = 0;
let infos = { ville: "", dept: "", tel: "", heureOn: false, heure: "", surPlace: false, autoPlace: false };

// Logo : le GIF s'il existe dans le repo, sinon l'image fixe
function htmlLogo(classe, repli) {
  return (
    "<img" + (classe ? ' class="' + classe + '"' : "") +
    ' src="' + LOGO_GIF + "?v=" + VERSION_GIF + '" alt="logo"' +
    ' onerror="this.onerror=null;this.src=\'' + repli + '\'">'
  );
}

function esc(texte) {
  const d = document.createElement("div");
  d.textContent = texte == null ? "" : texte;
  return d.innerHTML;
}

function optionsDe(p) {
  if (Array.isArray(p.options) && p.options.length) return p.options;
  return [{ prix: p.prix || "", poids: "" }];
}

function nombre(prix) {
  return parseFloat(String(prix).replace(",", ".").replace(/[^0-9.]/g, "")) || 0;
}

function euros(n) {
  return (
    n.toLocaleString("fr-FR", {
      minimumFractionDigits: n % 1 ? 2 : 0,
      maximumFractionDigits: 2,
    }) + " €"
  );
}

function nbArticles() {
  return panier.reduce((s, l) => s + l.qte, 0);
}

function totalPanier() {
  return panier.reduce((s, l) => s + nombre(l.prix) * l.qte, 0);
}

// Bouton principal en bas : bouton HTML (style verre) à la place du bouton natif Telegram
const btnPrincipal = document.createElement("button");
btnPrincipal.className = "bouton-glass";
btnPrincipal.addEventListener("click", () => {
  if (tg && tg.HapticFeedback) tg.HapticFeedback.impactOccurred("light");
  actionPrincipale();
});
document.body.appendChild(btnPrincipal);

function bouton(texte) {
  if (texte) {
    btnPrincipal.textContent = texte;
    btnPrincipal.classList.add("visible");
  } else {
    btnPrincipal.classList.remove("visible");
  }
}

function alerte(msg) {
  if (tg && tg.showAlert) tg.showAlert(msg);
  else alert(msg);
}

function noteLivraison() {
  if (totalPanier() >= MIN_LIVRAISON) return "";
  return '<p class="note-liv">Total minimal de commandes pour la livraison : ' + MIN_LIVRAISON + "€</p>";
}

// Créneaux heure par heure, uniquement dans le futur et sur la journée en cours
function creneaux() {
  const now = new Date();
  const t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1, 0, 0, 0);
  const liste = [];
  while (t.getDate() === now.getDate()) {
    liste.push(String(t.getHours()).padStart(2, "0") + ":00");
    t.setHours(t.getHours() + 1);
  }
  return liste;
}

function optionsHeure() {
  const liste = creneaux();
  if (!liste.includes(infos.heure)) infos.heure = "";
  if (liste.length === 0) return '<option value="">Plus de créneau aujourd\'hui</option>';
  return (
    '<option value="">Choisis une heure</option>' +
    liste
      .map((h) => '<option value="' + h + '"' + (h === infos.heure ? " selected" : "") + ">" + h.replace(":", "h") + "</option>")
      .join("")
  );
}

// Médias d'un produit : p.medias si présent, sinon la photo de couverture
function mediasDe(p) {
  if (Array.isArray(p.medias) && p.medias.length) return p.medias;
  return p.image ? [{ type: "image", src: p.image }] : [];
}

function htmlMedia(m, i, p) {
  const src = esc(encodeURI(m.src));
  if (m.type === "video") {
    return (
      '<div class="slide"><video class="media" src="' + src + '" poster="' + esc(encodeURI(p.image || "")) +
      '" autoplay muted loop playsinline webkit-playsinline preload="' + (i === 0 ? "auto" : "none") + '"></video></div>'
    );
  }
  return '<div class="slide"><img class="media" src="' + src + '" alt=""' + (i > 0 ? ' loading="lazy"' : "") + "></div>";
}

function htmlGalerie(p) {
  const ms = mediasDe(p);
  if (!ms.length) return "";
  const points =
    ms.length > 1
      ? '<div class="points">' + ms.map((m, i) => "<span" + (i === 0 ? ' class="actif"' : "") + "></span>").join("") + "</div>"
      : "";
  return '<div class="galerie"><div class="rail">' + ms.map((m, i) => htmlMedia(m, i, p)).join("") + "</div>" + points + "</div>";
}

// Vidéos qui se lancent toutes seules (sans son), se mettent en pause hors écran ; points qui suivent le défilement
function initialiserGalerie() {
  const rail = app.querySelector(".rail");
  if (!rail) return;
  rail.querySelectorAll("video").forEach((v) => {
    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute("playsinline", "");
    const pr = v.play();
    if (pr && pr.catch) pr.catch(() => {});
  });
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entrees) => {
        entrees.forEach((e) => {
          const v = e.target.querySelector("video");
          if (!v) return;
          if (e.isIntersecting) {
            const pr = v.play();
            if (pr && pr.catch) pr.catch(() => {});
          } else v.pause();
        });
      },
      { root: rail, threshold: 0.6 }
    );
    rail.querySelectorAll(".slide").forEach((s) => obs.observe(s));
  }
  const points = app.querySelectorAll(".points span");
  rail.addEventListener(
    "scroll",
    () => {
      const i = Math.round(rail.scrollLeft / (rail.clientWidth || 1));
      points.forEach((d, k) => d.classList.toggle("actif", k === i));
    },
    { passive: true }
  );
}

// Page d'accueil : si le produit a une vidéo, la carte la joue (sans son) ; sinon la photo de couverture
function premiereVideo(p) {
  return (Array.isArray(p.medias) ? p.medias : []).find((m) => m.type === "video");
}

function htmlVignette(p) {
  const v = premiereVideo(p);
  if (v) {
    return (
      '<video class="photo" src="' + esc(encodeURI(v.src)) + '" poster="' + esc(encodeURI(p.image || "")) +
      '" muted loop playsinline webkit-playsinline preload="none"></video>'
    );
  }
  return '<img class="photo" src="' + esc(p.image) + '" alt="' + esc(p.nom) + '" loading="lazy">';
}

// Seules les vidéos visibles à l'écran tournent (économise batterie et données)
function activerVideosListe() {
  const videos = app.querySelectorAll(".carte video");
  videos.forEach((v) => {
    v.muted = true;
    v.defaultMuted = true;
    v.setAttribute("playsinline", "");
  });
  const lire = (v) => {
    const pr = v.play();
    if (pr && pr.catch) pr.catch(() => {});
  };
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver(
      (entrees) => {
        entrees.forEach((e) => {
          if (e.isIntersecting) lire(e.target);
          else e.target.pause();
        });
      },
      { threshold: 0.4 }
    );
    videos.forEach((v) => obs.observe(v));
  } else {
    videos.forEach(lire);
  }
}

function afficherListe() {
  vue = "liste";
  if (tg) tg.BackButton.hide();
  bouton(panier.length ? "Voir le panier (" + nbArticles() + ")" : null);
  window.scrollTo(0, 0);

  if (produits.length === 0) {
    app.innerHTML = '<p class="vide">Aucun produit pour le moment.</p>';
    return;
  }

  app.innerHTML =
    '<div class="pilule" id="pilule"><div class="fond"></div>' + htmlLogo("", LOGO) + "</div>" +
    '<h1 class="titre-gta">' + esc(TITRE) + "</h1>" +
    '<p class="sous-titre">' + esc(SOUS_TITRE) + "</p>" +
    '<div class="grille">' +
    produits
      .map(
        (p) => `
      <div class="carte" data-id="${p.id}">
        ${htmlVignette(p)}
        <div class="infos">
          <div class="nom">${esc(p.nom)}</div>
          <div class="prix">dès ${esc(optionsDe(p)[0].prix)}</div>
        </div>
      </div>`
      )
      .join("") +
    "</div>";

  app.querySelectorAll(".carte").forEach((c) => {
    c.addEventListener("click", () => afficherDetail(Number(c.dataset.id)));
  });

  activerVideosListe();
}

function afficherDetail(id) {
  const p = produits.find((x) => x.id === id);
  if (!p) return;
  const opts = optionsDe(p);
  vue = "detail";
  produitCourant = p;
  choix = 0;
  window.scrollTo(0, 0);

  app.innerHTML = `
    <div class="detail">
      ${htmlGalerie(p)}
      <h1>${esc(p.nom)}</h1>
      <div class="prix" id="prix-choisi">${esc(opts[0].prix)}</div>
      <div class="options">
        ${opts
          .map(
            (o, i) => `
          <button class="option${i === 0 ? " actif" : ""}" data-i="${i}">
            <span class="o-prix">${esc(o.prix)}</span>
            <span class="o-poids">${esc(o.poids)}</span>
          </button>`
          )
          .join("")}
      </div>
      <p>${esc(p.description)}</p>
    </div>`;

  app.querySelectorAll(".option").forEach((b) => {
    b.addEventListener("click", () => {
      app.querySelectorAll(".option").forEach((x) => x.classList.remove("actif"));
      b.classList.add("actif");
      choix = Number(b.dataset.i);
      document.getElementById("prix-choisi").textContent = opts[choix].prix;
    });
  });

  initialiserGalerie();

  if (tg) tg.BackButton.show();
  bouton("Ajouter au panier");
}

function ajouterAuPanier() {
  const p = produitCourant;
  const o = optionsDe(p)[choix];
  const ligne = panier.find((l) => l.id === p.id && l.poids === o.poids);
  if (ligne) ligne.qte++;
  else panier.push({ id: p.id, nom: p.nom, prix: o.prix, poids: o.poids, qte: 1 });
  if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred("success");
  afficherListe();
}

function afficherPanier(maj) {
  vue = "panier";
  if (tg) tg.BackButton.show();
  if (!maj) window.scrollTo(0, 0);

  if (panier.length === 0) {
    bouton(null);
    app.innerHTML = '<h1>Panier</h1><p class="vide">Ton panier est vide.</p>';
    return;
  }

  // En dessous du minimum : retrait sur place uniquement
  if (totalPanier() < MIN_LIVRAISON) {
    if (!infos.surPlace) infos.autoPlace = true;
    infos.surPlace = true;
    infos.heureOn = false;
  } else if (infos.autoPlace) {
    infos.surPlace = false;
    infos.autoPlace = false;
  }

  app.innerHTML =
    "<h1>Panier</h1>" +
    panier
      .map(
        (l, i) => `
      <div class="ligne">
        <div>
          <div class="nom">${esc(l.nom)}</div>
          <div class="l-poids">${esc(l.poids)} · ${esc(l.prix)}</div>
        </div>
        <div class="qte">
          <button data-a="moins" data-i="${i}">−</button>
          <span>${l.qte}</span>
          <button data-a="plus" data-i="${i}">+</button>
        </div>
      </div>`
      )
      .join("") +
    '<div class="total"><span>Total</span><span>' + euros(totalPanier()) + "</span></div>" +
    noteLivraison() +
    `<div class="form">
  <input id="ville" type="text" placeholder="Adresse" autocomplete="street-address">
  <input id="dept" type="text" placeholder="Département" inputmode="numeric">
  <input id="tel" type="tel" placeholder="Numéro de téléphone" autocomplete="tel">
</div>
<div class="coches">
  <label class="coche"><input type="checkbox" id="heure-on"><span>Heure précise</span></label>
  <label class="coche"><input type="checkbox" id="sur-place"><span>Sur place</span></label>
</div>
<select id="heure" class="champ-heure">${optionsHeure()}</select>`;

  ["ville", "dept", "tel"].forEach((k) => {
    const champ = document.getElementById(k);
    champ.value = infos[k];
    champ.addEventListener("input", () => { infos[k] = champ.value; });
  });

  const livraisonOk = totalPanier() >= MIN_LIVRAISON;
  const cHeure = document.getElementById("heure-on");
  const cPlace = document.getElementById("sur-place");
  const selHeure = document.getElementById("heure");
  const blocForm = app.querySelector(".form");

  // "Sur place" : adresse, département, téléphone et heure deviennent inutiles
  function majChamps() {
    blocForm.classList.toggle("inactif", infos.surPlace);
    blocForm.querySelectorAll("input").forEach((i) => { i.disabled = infos.surPlace; });
    selHeure.style.display = infos.heureOn && !infos.surPlace ? "block" : "none";
  }

  cHeure.checked = infos.heureOn;
  cPlace.checked = infos.surPlace;
  cHeure.disabled = !livraisonOk;
  cPlace.disabled = !livraisonOk;
  majChamps();

  // On ne peut choisir que l'un des deux : "Heure précise" ou "Sur place"
  cHeure.addEventListener("change", () => {
    infos.heureOn = cHeure.checked;
    if (infos.heureOn) {
      infos.surPlace = false;
      infos.autoPlace = false;
      cPlace.checked = false;
    }
    majChamps();
  });
  cPlace.addEventListener("change", () => {
    infos.surPlace = cPlace.checked;
    infos.autoPlace = false;
    if (infos.surPlace) {
      infos.heureOn = false;
      cHeure.checked = false;
    }
    majChamps();
  });
  selHeure.addEventListener("change", () => { infos.heure = selHeure.value; });

  app.querySelectorAll(".qte button").forEach((b) => {
    b.addEventListener("click", () => {
      const i = Number(b.dataset.i);
      if (b.dataset.a === "plus") panier[i].qte++;
      else {
        panier[i].qte--;
        if (panier[i].qte <= 0) panier.splice(i, 1);
      }
      afficherPanier(true);
    });
  });

  bouton("Envoyer ma commande");
}

function envoyerCommande() {
  const place = infos.surPlace;

  if (!place) {
    if (totalPanier() < MIN_LIVRAISON) {
      alerte("La livraison commence à " + euros(MIN_LIVRAISON) + ". En dessous, choisis « Sur place ».");
      return;
    }
    if (!infos.ville.trim() || !infos.dept.trim() || !infos.tel.trim()) {
      alerte("Merci de remplir ton adresse, ton département et ton numéro de téléphone.");
      return;
    }
    if (infos.heureOn) {
      if (!infos.heure) {
        alerte("Choisis une heure ou décoche « Heure précise ».");
        return;
      }
      if (!creneaux().includes(infos.heure)) {
        alerte("Cette heure est déjà passée, choisis-en une autre.");
        infos.heure = "";
        afficherPanier(true);
        return;
      }
    }
  }

  const lignes = panier.map(
    (l) => "- " + l.qte + " x " + l.nom + " (" + l.poids + ") : " + euros(nombre(l.prix) * l.qte)
  );
  let texte =
    "Bonjour, je souhaite commander :\n" +
    lignes.join("\n") +
    "\nTotal : " +
    euros(totalPanier());

  if (place) {
    texte += "\n\nSur place : oui";
  } else {
    texte +=
      "\n\nAdresse : " + infos.ville.trim() +
      "\nDépartement : " + infos.dept.trim() +
      "\nTéléphone : " + infos.tel.trim() +
      (infos.heureOn ? "\nHeure : " + infos.heure.replace(":", "h") : "");
  }

  const lien = "https://t.me/" + PSEUDO_TELEGRAM + "?text=" + encodeURIComponent(texte);
  if (tg) tg.openTelegramLink(lien);
  else window.open(lien, "_blank");
}

function actionPrincipale() {
  if (vue === "liste") afficherPanier(false);
  else if (vue === "detail") ajouterAuPanier();
  else if (vue === "panier") envoyerCommande();
}

if (tg) {
  tg.BackButton.onClick(afficherListe);
}

/* ---------- Code d'accès à l'entrée de la boutique ---------- */

const CLE_JETON = "acces_jeton";
const CLE_ACTIF = "acces_actif";
const LETTRES_TOUCHES = { 2: "ABC", 3: "DEF", 4: "GHI", 5: "JKL", 6: "MNO", 7: "PQRS", 8: "TUV", 9: "WXYZ" };

function lireLocal(cle) {
  try {
    return localStorage.getItem(cle);
  } catch (e) {
    return null;
  }
}

function ecrireLocal(cle, valeur) {
  try {
    if (valeur === null) localStorage.removeItem(cle);
    else localStorage.setItem(cle, valeur);
  } catch (e) {}
}

async function appelAcces(methode, corps) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const minuteur = setTimeout(() => {
    if (ctrl) ctrl.abort();
  }, 8000);
  try {
    const r = await fetch(URL_BOT + "/acces", {
      method: methode,
      headers: corps ? { "Content-Type": "application/json" } : undefined,
      body: corps ? JSON.stringify(corps) : undefined,
      signal: ctrl ? ctrl.signal : undefined,
    });
    return await r.json();
  } finally {
    clearTimeout(minuteur);
  }
}

function haptique(type) {
  try {
    if (!tg || !tg.HapticFeedback) return;
    if (type === "touche") tg.HapticFeedback.impactOccurred("light");
    else tg.HapticFeedback.notificationOccurred(type);
  } catch (e) {}
}

function retirerOverlay() {
  const ancien = document.getElementById("acces");
  if (ancien && ancien.remove) ancien.remove();
}

function creerOverlay(html) {
  retirerOverlay();
  const ov = document.createElement("div");
  ov.id = "acces";
  ov.className = "acces";
  ov.innerHTML = html;
  document.body.appendChild(ov);
  return ov;
}

function htmlClavier() {
  const touche = (n) =>
    '<button type="button" class="touche" data-k="' + n + '"><span class="chiffre">' + n +
    '</span><span class="lettres">' + (LETTRES_TOUCHES[n] || "") + "</span></button>";
  return (
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map(touche).join("") +
    '<span class="touche vide"></span>' + touche(0) +
    '<button type="button" class="touche eff" data-k="eff" aria-label="Effacer">⌫</button>'
  );
}

// Clavier à chiffres ; la promesse se termine quand le bon code est saisi
function ecranCode(longueur) {
  return new Promise((resolve) => {
    let saisie = "";
    let bloque = false;
    const ov = creerOverlay(
      '<div class="acces-bloc">' +
        htmlLogo("acces-logo", LOGO_CODE) +
        '<p class="acces-titre">Entre ton code</p>' +
        '<div class="acces-points">' + '<span class="pt"></span>'.repeat(longueur) + "</div>" +
        '<p class="acces-msg"></p>' +
        '<div class="acces-clavier">' + htmlClavier() + "</div></div>"
    );
    const points = ov.querySelectorAll(".pt");
    const msg = ov.querySelector(".acces-msg");
    const grille = ov.querySelector(".acces-points");
    const maj = () => points.forEach((p, i) => p.classList.toggle("plein", i < saisie.length));

    const fermer = () => {
      document.removeEventListener("keydown", auClavier);
      retirerOverlay();
    };

    async function valider() {
      bloque = true;
      let r;
      try {
        r = await appelAcces("POST", { code: saisie, initData: tg && tg.initData ? tg.initData : "" });
      } catch (e) {
        msg.textContent = "Connexion impossible, réessaie.";
        saisie = "";
        maj();
        bloque = false;
        return;
      }
      if (r && r.ok) {
        ecrireLocal(CLE_JETON, r.jeton || null);
        haptique("success");
        fermer();
        resolve(true);
        return;
      }
      haptique("error");
      grille.classList.add("secoue");
      setTimeout(() => grille.classList.remove("secoue"), 500);
      saisie = "";
      maj();
      if (r && r.verrouille) {
        msg.textContent = "Trop d'essais. Réessaie dans " + (r.minutes || 15) + " min.";
        ov.classList.add("verrou");
        setTimeout(() => {
          ov.classList.remove("verrou");
          bloque = false;
        }, 30000);
        return;
      }
      msg.textContent = "Code incorrect" + (r && typeof r.restant === "number" ? " — " + r.restant + " essai(s) restant(s)" : "");
      bloque = false;
    }

    function appuyer(k) {
      if (bloque) return;
      haptique("touche");
      msg.textContent = "";
      if (k === "eff") saisie = saisie.slice(0, -1);
      else if (saisie.length < longueur) saisie += k;
      maj();
      if (saisie.length === longueur) valider();
    }

    function auClavier(e) {
      if (/^\d$/.test(e.key)) appuyer(e.key);
      else if (e.key === "Backspace") appuyer("eff");
    }

    ov.querySelectorAll("[data-k]").forEach((b) => {
      b.addEventListener("click", () => appuyer(b.dataset.k));
      b.addEventListener("touchstart", () => b.classList.add("press"), { passive: true });
      b.addEventListener("touchend", () => b.classList.remove("press"), { passive: true });
      b.addEventListener("touchcancel", () => b.classList.remove("press"), { passive: true });
    });
    document.addEventListener("keydown", auClavier);
  });
}

function ecranErreurAcces() {
  return new Promise((resolve) => {
    const ov = creerOverlay(
      '<div class="acces-bloc">' + htmlLogo("acces-logo", LOGO_CODE) +
        '<p class="acces-titre">Connexion impossible</p>' +
        '<p class="acces-msg">Vérifie ta connexion puis réessaie.</p>' +
        '<button type="button" class="acces-reessayer">Réessayer</button></div>'
    );
    ov.querySelector(".acces-reessayer").addEventListener("click", async () => {
      retirerOverlay();
      resolve(await verifierAcces());
    });
  });
}

// true = la boutique peut s'afficher
async function verifierAcces() {
  let info;
  try {
    info = await appelAcces("GET");
  } catch (e) {
    // Bot injoignable : si on sait que la boutique est protégée on attend, sinon on ouvre
    return lireLocal(CLE_ACTIF) === "1" ? ecranErreurAcces() : true;
  }
  ecrireLocal(CLE_ACTIF, info && info.actif ? "1" : "0");
  if (!info || !info.actif) {
    ecrireLocal(CLE_JETON, null);
    return true;
  }
  const jeton = lireLocal(CLE_JETON);
  if (jeton) {
    try {
      const r = await appelAcces("POST", { jeton });
      if (r && r.ok) return true;
      ecrireLocal(CLE_JETON, null);
    } catch (e) {
      return ecranErreurAcces();
    }
  }
  return ecranCode(info.longueur || 4);
}

// Le logo rétrécit en douceur pendant le scroll (valeur --p de 0 à 1)
let rafEnCours = false;
window.addEventListener(
  "scroll",
  () => {
    if (rafEnCours) return;
    rafEnCours = true;
    requestAnimationFrame(() => {
      rafEnCours = false;
      const el = document.getElementById("pilule");
      if (el) el.style.setProperty("--p", Math.min(Math.max(window.scrollY / 110, 0), 1));
    });
  },
  { passive: true }
);

function chargerBoutique() {
  fetch("products.json?t=" + Date.now())
    .then((r) => r.json())
    .then((data) => {
      produits = data;
      afficherListe();
    })
    .catch((e) => {
      app.innerHTML =
        '<p class="vide">Impossible de charger les produits.<br><small>' +
        esc(e && e.message) +
        "</small></p>";
    });
}

verifierAcces().then((ouvert) => {
  if (ouvert) chargerBoutique();
});
