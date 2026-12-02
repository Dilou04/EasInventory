import '../styles.css'

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <div class="top-bar">
    <a href="/index.html"><button>Retour à l'accueil</button></a>
    <button id = "new-inventory">Nouvel inventaire</button>
    <input type = "text" id = "txt-search" placeholder = "Recherche de produit ...">
  </div>
<dialog id = "modal-inventory">
  <h2>Nouvel Inventaire </h2>
  <p>Indique les quantités réellement présentes en stocks.</p>

  <div class = "inventory-modal-content">
    <table>
      <thead>
        <tr>
          <th>Produits</th>
          <th>Lieu</th>
          <th> Stock théorique</th>
          <th>Quantité comptée</th>
        </tr>
      </thead>
    <tbody id ="inventory-count-body"></tbody>
    </table>
  </div>

  <div class="inventory-modal-buttons">
    <button id="btn-inventory-validate">Valider inventaire </button>
    <button id="btn-inventory-cancel">Annuler</button>
  </div>
</dialog>
`

const URL_API = "http://localhost:3000";
let allProduct: any[] = [];

// ---------------------------------
// Ajout des lignes de l'inventaire 
// ---------------------------------

function creerCellule(texte: string) {
  const td = document.createElement("td");
  td.textContent = texte;
  return td;
}

// -------------------------------------------------------------------------------
// Fonction qui permet l'affichage dans le tableau des cellules créer juste avant
// -------------------------------------------------------------------------------

function displayInventory(product: any[]) {
  const body = document.querySelector<HTMLElement>('#inventory-body');
  if (!body) {
    return;
  }
  body.innerHTML = '';

  if (product.length === 0) {
    const tr = document.createElement("tr");
    const td = creerCellule("tr");
    td.colSpan = 3;
    tr.appendChild(td);
    body.appendChild(tr);
    return;
  }

  for (const p of product) {
    const tr = document.createElement("tr");

    tr.appendChild(creerCellule(p.nom));
    tr.appendChild(creerCellule(p.lieu ?? "-"));
    tr.appendChild(creerCellule(p.quantite !== null ? String(p.quantite) : "-"));

    body.appendChild(tr);
  }
}

// ----------------------------------------------------------------------------
// Fonction qui applique la recherche et qui filtres selon le lieu selectionné
// ----------------------------------------------------------------------------

function appliquerFiltres() {
  const recherche = document.querySelector<HTMLInputElement>('#txt-search');
  const filtresLieu = document.querySelector<HTMLSelectElement>('#select-lieu-filter');
  if (!recherche || !filtresLieu) {
    return;
  }

  const texte = recherche.value.toLowerCase().trim();
  const lieu = filtresLieu.value;

  const resultat = allProduct.filter(p =>
    p.nom.toLowerCase().includes(texte) &&
    (lieu === "" || String(p.id_lieu) === lieu)
  );
  displayInventory(resultat);
}

// --------------------------------------------------
// Fonction qui récupère les produits sur le serveur 
// --------------------------------------------------

async function fetchInventory() {
  const reponse = await fetch(`${URL_API}/produits`);
  if (!reponse.ok) {
    console.error("Impossible de charger les produits");
    return;
  }
  allProduct = await reponse.json();
  appliquerFiltres();
}

// ------------------------------------------------------
// Fonction qui rempli la liste des lieux dans le filtre
// ------------------------------------------------------

async function chargerFiltreLieu() {
  const select = document.querySelector<HTMLSelectElement>('#select-lieu-filter');
  if (!select) {
    return;
  }

  const reponse = await fetch(`${URL_API}/lieux`);
  if (!reponse.ok) {
    return;
  }
  const lieux = await reponse.json();

  for (const l of lieux) {
    const option = document.createElement("option");
    option.value = l.id_lieu;
    option.textContent = l.nom;
    select.appendChild(option);
  }
}

// ------------------------------------------------
// Fonction qui connecte la recherche et le filtre
// ------------------------------------------------

function initFiltre() {
  document.querySelector<HTMLInputElement>('#txt-search')?.addEventListener("input", appliquerFiltres);
  document.querySelector<HTMLSelectElement>('#select-lieu-filter')?.addEventListener("change", appliquerFiltres);

}

// -------------------------------------------------
// Fonction qui gère le pop up du nouvel inventaire
// -------------------------------------------------

function initInventoryPopUp() {
  const btnNew = document.querySelector<HTMLButtonElement>('#new-inventory');
  const btnValidate = document.querySelector<HTMLButtonElement>('#btn-inventory-validate');
  const btnCancel = document.querySelector<HTMLButtonElement>('#btn-inventory-cancel');
  const modal = document.querySelector<HTMLDialogElement>('#modal-inventory');
  const tbody = document.querySelector<HTMLTableSectionElement>('#inventory-count-body')
  if (!btnNew || !btnValidate || !btnCancel || !modal || !tbody) {
    console.error("Un élément du pop up est introuvable");
    return;
  }

  // Ouvre le nouvel inventaire
  btnNew.addEventListener("click", () => {
    tbody.innerHTML ="";

    for (const p of allProduct){
      const tr = document.createElement("tr");
      tr.appendChild(creerCellule(p.nom));
      tr.appendChild(creerCellule(p.lieu ?? '-'));
      tr.appendChild(creerCellule(p.quantite !== null ? String(p.quantite) : '-'));

      const tdQuantite = document.createElement("td");
      const input = document.createElement("input");

      input.type = "number";
      input.min = "0";
      input.step = "1";
      input.placeholder = "Quantité comptée";
      input.classList.add("input-quantite-inventaire");

      tdQuantite.appendChild(input);
      tr.appendChild(tdQuantite);
      tbody.appendChild(tr);
    };
    modal.showModal();
  });

  btnValidate.addEventListener("click", () => {
    const inputs = tbody.querySelectorAll<HTMLInputElement>(".input-quantite-inventaire");
    const quantites: number[] = [];

    for (const input of inputs){
      if(input.value.trim() === "" || !Number.isInteger(Number(input.value)) || Number(input.value) < 0){
        alert("Merci de renseigner une quantité entière positive pour chaque produits");
        input.focus();
        return;
      }
      quantites.push(Number(input.value));
    }
    allProduct.forEach((p, index) => {
      p.quantite = quantites[index];
    });
    appliquerFiltres();
    modal.close()
    alert("Inventaire validé !")
  })



  // "Annuler" on demande confirmation et on quitte ensuite
  btnCancel.addEventListener("click", () => {
    if (!confirm("Annuler l'inventaire en cours ?")) {
      return;
    }
    modal.close();
  });
}

initFiltre();
initInventoryPopUp();
chargerFiltreLieu();
fetchInventory();