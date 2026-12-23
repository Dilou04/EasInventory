import '../styles.css'

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <div class="top-bar">
    <a href="/index.html"><button>Retour à l'accueil</button></a>
    <button id = "new-inventory">Nouvel inventaire</button>
    <input type = "text" id = "txt-search" placeholder = "Recherche de produit ...">
  </div>
  
  <select id = "select-lieu-filter">
    <option value= "">Tous les lieux</option>
  </select>

  <table class ="inventory-table">
    <thead>
      <tr>
        <th>Nom du produit</th>
        <th>Lieu</th>
        <th>Quantité</th>
      </tr>
    </thead>
    <tbody id= "inventory-body"></tbody>
  </table>

  <dialog id = "modal-inventory">
    <h2>Nouvel Inventaire </h2>
    <p>Saisissez la quantité comptée pour chaque produit. Laissez vide un produit que vous n'avez pas compté.</p>
    <p id = "msg-inventory" role= "alert"></p>
    
    <div class= "inventory-scroll">
      <table class="inventory-table">
        <thead>
          <tr>
            <th>Nom du produit</th>
            <th>Lieu</th>
            <th>En stock</th>
            <th>Quantité comptée</th>
            <th>Écart</th>
          </tr>
        </thead>
        <tbody id="inventory-count-body"></tbody>
      </table>
    </div>

    <div class="inventory-actions">
      <button id="btn-inventory-validate">Valider inventaire </button>
      <button id="btn-inventory-cancel">Annuler</button>
      <button id= "btn-inventory-close">Fermer</button>
    </div>
  </dialog>
`

const URL_API = "http://localhost:3000";
let allProduct: any[] = [];

//Garde les quantité saisie en mémoire si l'inventaire à été fermé 
const comptes = new Map<string, string>();

type LigneInventaire = {cle: string, id_produit: number, id_lieu : number, nom: string, theorique: number | null; compte: number};

// Le stock est enregistrer per produit et par lieu
const cleStock = (p: any) : string => `${p.id_produit} - ${p.id_lieu}`;

// Seul les produit rangé dans un lieu de stockage peuvent être comptés
const produitsACompter = () : any[] => allProduct.filter(p => p.id_lieu !== null &&p.id_lieu !== undefined);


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
    const td = creerCellule("Aucun produit");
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

// -----------------------------------------------------------------------
// Inventaire : liste à compter, écart, lecture et mise à jour des stocks
// -----------------------------------------------------------------------

function calculerEcart(theorique: number | null | undefined, saisie: string): number | null{
  if(saisie.trim() === "" || theorique === null || theorique === undefined){
    return null;
  }
  const compte = Number(saisie);
  if(!Number.isInteger(compte) || compte < 0){
    return null;
  }
  return compte - theorique;
}

function majEcart(td: HTMLTableCellElement, theorique: number | null | undefined, saisie: string){
  const ecart = calculerEcart(theorique, saisie);
  td.textContent = ecart === null ? "": (ecart > 0 ? `+${ecart}` : String(ecart));
  td.className = ecart === null || ecart === 0 ? "": (ecart > 0 ? "ecart-positif" : "ecart-negatif");
}

function construireListeInventaire(){
  const body = document.querySelector<HTMLElement>('#inventory-count-body');
  if (!body){
    return;
  }
  body.innerHTML = "";

  const aCompter = produitsACompter();
  if(aCompter.length === 0){
    const tr = document.createElement('tr');
    const td = creerCellule("Aucun produit à compter.");
    td.colSpan = 5;
    tr.appendChild(td);
    body.appendChild(tr);
    return;
  }
  for(const p of aCompter){
    const cle = cleStock(p);
    const tr = document.createElement('tr');

    tr.appendChild(creerCellule(p.nom));
    tr.appendChild(creerCellule(p.lieu ?? "-"));
    tr.appendChild(creerCellule(p.quantite !== null && p.quantite !== undefined ? String(p.quantite) : "-"));

    const tdSaisie = document.createElement('td');
    const input = document.createElement('input');
    input.type = "number";
    input.min = "0";
    input.step = "1";
    input.value = comptes.get(cle) ?? "";
    tdSaisie.appendChild(input);
    tr.appendChild(tdSaisie);

    const tdEcart = creerCellule("");
    majEcart(tdEcart, p.quantite, input.value);
    tr.appendChild(tdEcart);

    input.addEventListener("input", () =>{
      comptes.set(cle, input.value);
      majEcart(tdEcart, p.quantite, input.value);
    })

    body.appendChild(tr);
  }
}

// Lit les quantités saisies : renvoie les lignes comptées, le nombre de produits non comptés et une éventuelle erreur
function lireComptes(): { lignes: LigneInventaire[]; nonComptes: number; erreur: string }{
  const lignes: LigneInventaire[] = [];
  let nonComptes = 0;

  for (const p of produitsACompter()){
    const cle = cleStock(p)
    const saisie = (comptes.get(cle) ?? "").trim();
    if (saisie === ""){
      nonComptes++;
      continue;
    }
    const compte = Number(saisie);
    if (!Number.isInteger(compte) || compte < 0){
      return { lignes: [], nonComptes, erreur: `Quantité invalide pour « ${p.nom} » : entrez un nombre entier positif ou nul.` };
    }
    lignes.push({ cle, id_produit: p.id_produit, id_lieu: p.id_lieu, nom: p.nom, theorique: p.quantite ?? null, compte });
  }
  return { lignes, nonComptes, erreur: "" };
}

// Met a jour le stock des produits dans la bdd
async function mettreAJourStock(id_produit: number, id_lieu: number, quantite: number){
  let reponse: Response;
  try {
    reponse = await fetch(`${URL_API}/stocks`, {
      method: "PUT",
      headers: {"Content-type": "application/json"},
      body: JSON.stringify({id_produit, id_lieu, quantite})
    })
  }
  catch{
    throw new Error("API injoignable ou requête bloqué");
  }
  if(!reponse.ok){
    const erreur = await reponse.json().catch(() => null);
    throw new Error(erreur?.error ?? `Erreur ${reponse.status}`)
  }
}

//Enregistre l'inventraire dans la bdd

async function enregistrerInventaire(lignes: {id_produit: number; perte: number}[]){
  const reponse = await fetch (`${URL_API}/inventory`, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({
      nom: `Inventaire du ${new Date().toLocaleDateString("fr-FR")}`, lignes
    })
  })
  if (!reponse.ok){
    const erreur = await reponse.json().catch(() => null);
    throw new Error(erreur?.error ?? `Erreur ${reponse.status}`);
  }
}

// Bouton "Valider l'inventaire" : met à jour les stocks puis recharge le tableau de la page
async function validerInventaire(modal: HTMLDialogElement){
  const message = document.querySelector<HTMLElement>('#msg-inventory');
  const bouton = document.querySelector<HTMLButtonElement>('#btn-inventory-validate');
  if (!message || !bouton){
    return;
  }
  message.textContent = "";

  const { lignes, nonComptes, erreur } = lireComptes();
  if (erreur){
    message.textContent = erreur;
    return;
  }
  if (lignes.length === 0){
    message.textContent = "Aucune quantité saisie.";
    return;
  }

   // Seuls les produits dont la quantité comptée diffère du stock enregistré sont mis à jour
  const modifies = lignes.filter(l => l.compte !== l.theorique);
  let question = `${modifies.length} produit(s) à mettre à jour, ${lignes.length - modifies.length} inchangé(s).`;
  if (nonComptes > 0){
    question += `\n${nonComptes} produit(s) non comptés resteront inchangés.`;
  }
  if (!confirm(`${question}\nMettre à jour les stocks ?`)){
    return;
  }

  bouton.disabled = true;
  const echecs = new Map<string, string>(); //cle du produit -> raison de l'echec
  await Promise.all(modifies.map(async (l) => {
    try{
      await mettreAJourStock(l.id_produit, l.id_lieu, l.compte);
    }
    catch(err){
      echecs.set(l.cle, err instanceof Error ? err.message : "Erreur inconnue");
    }
  }));

  if(echecs.size === 0){
    const pertesParProduit = new Map<number, number>();
    for(const l of lignes){
      const pertes = l.theorique !== null && l.compte < l.theorique ? l.theorique- l.compte : 0;
      pertesParProduit.set(l.id_produit, (pertesParProduit.get(l.id_produit) ?? 0) + pertes);
    }
    const lignesPertes = [...pertesParProduit].map(([id_produit, perte]) => ({id_produit, perte}));
    try{
      await enregistrerInventaire(lignesPertes);
    }
    catch(err){
      console.error("Impossible d'enregistrer l'inventaire", err);
      alert(`Stock mis à jour, mais inventaire non enregistrer : ${err instanceof Error ? err.message : "erreur inconnue"}`);
    }
  }

  // Les produits traités sortent de la saisie, ceux en échec restent pour un nouvel essai
  for (const l of lignes){
    if (!echecs.has(l.cle)){
      comptes.delete(l.cle);
    }
  }

  // Recharge les produits : le tableau de la page affiche les nouveaux stocks
  try{
    await fetchInventory();
  }
  catch{
    console.error("Impossible de recharger les produits");
  }
  construireListeInventaire();
  bouton.disabled = false;

  if (echecs.size > 0){
    const noms = lignes.filter(l => echecs.has(l.cle)).map(l => l.nom).join(", ");
    const raison = [...echecs.values()][0];
    message.textContent = `Mise à jour impossible pour : ${noms} (${raison})`;
    return;
  }
  modal.close();
  alert(`Inventaire validé : ${modifies.length} stock(s) mis à jour.`);
}

// -------------------------------------------------
// Fonction qui gère le pop up du nouvel inventaire
// -------------------------------------------------

function initInventoryPopUp(){
  const btnNew = document.querySelector<HTMLButtonElement>('#new-inventory');
  const btnValidate = document.querySelector<HTMLButtonElement>('#btn-inventory-validate');
  const btnCancel = document.querySelector<HTMLButtonElement>('#btn-inventory-cancel');
  const btnClose = document.querySelector<HTMLButtonElement>('#btn-inventory-close');
  const modal = document.querySelector<HTMLDialogElement>('#modal-inventory');
  if (!btnNew || !btnValidate || !btnCancel || !btnClose || !modal){
    console.error("initInventoryPopup : un élément du pop up est introuvable");
    return;
  }

  // "Nouvel inventaire" construit la liste des produits à compter puis ouvre le pop up
  btnNew.addEventListener("click", () => {
    const message = document.querySelector<HTMLElement>('#msg-inventory');
    if (message){
      message.textContent = "";
    }
    construireListeInventaire();
    modal.showModal();
  });

  // "Valider" met à jour les stocks avec les quantités comptées
  btnValidate.addEventListener("click", () => {
    validerInventaire(modal);
  });

  // "Fermer" garde les quantités déjà saisies pour la prochaine ouverture
  btnClose.addEventListener("click", () => {
    modal.close();
  });

  // "Annuler" on demande confirmation, on efface la saisie et on quitte ensuite
  btnCancel.addEventListener("click", () => {
    if (!confirm("Annuler l'inventaire et quitter ?")){
      return;
    }
    comptes.clear();
    modal.close();
    window.location.href = "/index.html";
  });
}

initFiltre();
initInventoryPopUp();
chargerFiltreLieu();
fetchInventory();