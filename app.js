// ====== RÉGLAGES ======
const TITRE = "Ma boutique";
const SOUS_TITRE = "Touche un produit pour voir le détail";
const PSEUDO_TELEGRAM = "ton_pseudo"; // sans le @
// ======================

const tg = window.Telegram && window.Telegram.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const app = document.getElementById("app");
let produits = [];

function esc(texte) {
  const d = document.createElement("div");
  d.textContent = texte;
  return d.innerHTML;
}

function afficherListe() {
  if (tg) {
    tg.BackButton.hide();
    tg.MainButton.hide();
  }
  window.scrollTo(0, 0);

  if (produits.length === 0) {
    app.innerHTML = '<p class="vide">Aucun produit pour le moment.</p>';
    return;
  }

  app.innerHTML =
    `<h1>${esc(TITRE)}</h1><p class="sous-titre">${esc(SOUS_TITRE)}</p>` +
    '<div class="grille">' +
    produits
      .map(
        (p) => `
      <div class="carte" data-id="${p.id}">
        <img class="photo" src="${esc(p.image)}" alt="${esc(p.nom)}" loading="lazy">
        <div class="infos">
          <div class="nom">${esc(p.nom)}</div>
          <div class="prix">${esc(p.prix)}</div>
        </div>
      </div>`
      )
      .join("") +
    "</div>";

  app.querySelectorAll(".carte").forEach((c) => {
    c.addEventListener("click", () => afficherDetail(Number(c.dataset.id)));
  });
}

function afficherDetail(id) {
  const p = produits.find((x) => x.id === id);
  if (!p) return;
  window.scrollTo(0, 0);

  app.innerHTML = `
    <div class="detail">
      <img class="photo" src="${esc(p.image)}" alt="${esc(p.nom)}">
      <h1>${esc(p.nom)}</h1>
      <div class="prix">${esc(p.prix)}</div>
      <p>${esc(p.description)}</p>
    </div>`;

  if (tg) {
    tg.BackButton.show();
    tg.MainButton.setText("Contacter le vendeur");
    tg.MainButton.show();
  }
}

function contacter() {
  const lien = "https://t.me/" + PSEUDO_TELEGRAM;
  if (tg) tg.openTelegramLink(lien);
  else window.open(lien, "_blank");
}

if (tg) {
  tg.BackButton.onClick(afficherListe);
  tg.MainButton.onClick(contacter);
}

fetch("products.json")
  .then((r) => r.json())
  .then((data) => {
    produits = data;
    afficherListe();
  })
  .catch(() => {
    app.innerHTML = '<p class="vide">Impossible de charger les produits.</p>';
  });
