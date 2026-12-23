import '../styles.css'
import Chart from 'chart.js/auto'

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
<aside class="sidebar" id ="sidebar">
    <div class="sidebar-header">
        <button id="toggle-btn">☰</button>
        <span class= "logo"> EasInventory</span>
    </div>
    <nav>
        <a href="/" class="nav-link">🏠<span> Accueil</span></a>
        <a href="/stock.html" class="nav-link">🏷️<span> Produits </span></a>
        <a href="/inventaire.html" class="nav-link">🗂️<span> Inventaire </span></a>
    </nav>
</aside>

<main class ="content">
    <h1 class="titre">Bonjour</h1>
    <section class="stats">
        <div class="carte">
            <span class="valeur" id="stat-stock">...</span>
            <span class="label">Produits en stock</span>
        </div>
    
        <div class="carte">
            <span class="valeur valeur-perte" id="stat-pertes">...</span>
            <span class="label">Produits perdus au dernier inventaire</span>
            <select id="select-produit-pertes">
                <option value="">Tous les produits</option>
            </select>
            <small id="stat-date"></small>
        </div>
        
        <div class="carte">
            <span class="valeur valeur-perte" id="stat-euros">...</span>
            <span class="label">Pertes en euros (dernier inventaire)</span>
        </div>
    </section>

    <section class="graphique">
        <h2>Pertes en euros par mois</h2>
        <div class="graphique-zone"><canvas id="graph-pertes"></canvas></div>
        <p id="graph-vide"></p>
    </section>
</main>

`

const sidebar = document.getElementById("sidebar") as HTMLElement;
const toggleBtn = document.getElementById("toggle-btn") as HTMLElement;
const current = window.location.pathname.replace(/index\.html$/, "");
const URL_API = "http://localhost:3000";

type ProduitPerte = {id_produit: number; nom: string; perte: number; euros: number};
let dernierInventaire: {date: string | null; pertes: number| null; euros: number | null; produits: ProduitPerte[]} | null = null;
let graphique: Chart | null = null;

const formatEuros = (n:number) => n.toLocaleString("fr-FR", {style: "currency", currency: "EUR"});

//Total d'unités en stock
async function chargerStock(){
    const elStock = document.getElementById("stat-stock")!;
    try {
        const reponse = await fetch(`${URL_API}/produits`);
        const produits: any[] = await reponse.json();
        const total = produits.reduce((somme, p) => somme + Number(p.quantite ?? 0), 0);
        elStock.textContent = String(total);
    }
    catch{
        elStock.textContent= "-";
    }
}

function afficherPertes(){
    const elPertes = document.getElementById("stat-pertes")!;
    const select = document.getElementById("select-produit-pertes") as HTMLSelectElement;

    if(!dernierInventaire || dernierInventaire.pertes === null || dernierInventaire.pertes === undefined){
        elPertes.textContent = "-";
        return; 
    }
    if (select.value === ""){
        elPertes.textContent = String(dernierInventaire.pertes);
    }
    else{
        const p = dernierInventaire.produits.find(x => String(x.id_produit) === select.value);
        elPertes.textContent = String(p?.perte ?? 0);
    }
}

//Pertes du dernier inventaire (nombres + prix + liste de produits)
async function chargerPertes(){
    const elDate = document.getElementById("stat-date")!;
    const elEuros = document.getElementById("stat-euros")!;
    const select = document.getElementById("select-produit-pertes") as HTMLSelectElement;

    try{
        const reponse = await fetch(`${URL_API}/inventory/dernier`);
        if(!reponse.ok){
            throw new Error(`Erreur ${reponse.status}`);
        }
        dernierInventaire = await reponse.json();
        
        if (!dernierInventaire || dernierInventaire.pertes === null || dernierInventaire.pertes === undefined){
            elDate.textContent = "Aucun inventaire effectué";
            elEuros.textContent = "-";
        }
        else {
            elDate.textContent = `Inventaire du ${new Date(dernierInventaire.date!).toLocaleDateString("fr-FR")}`;
            elEuros.textContent = formatEuros(dernierInventaire.euros ?? 0);
            select.options.length = 1; //Garde seulement tout les produits
            for (const p of dernierInventaire.produits){
                const option = document.createElement("option");
                option.value = String(p.id_produit);
                option.textContent = p.nom;
                select.appendChild(option);
            }
            select.disabled = dernierInventaire.produits.length === 0;
            if (dernierInventaire.produits.length === 0){
                elDate.textContent += " (détail par produit indisponible)";
            }
        }
    }
    catch{
        elDate.textContent = "Impossible de charger les pertes"
        elEuros.textContent = "-";
    }
    afficherPertes();
}

//Diagramme des pertes en euros par mois
async function chargerGraphique(){
    const vide = document.getElementById("graph-vide")!;
    try{
        const reponse = await fetch(`${URL_API}/stats/pertes-mensuelles`);
        if(!reponse.ok){
            throw new Error(`Erreur ${reponse.status}`);
        }
        const donnees: {mois: string; euros: number}[] = await reponse.json();
        if (donnees.length === 0){
            vide.textContent = "Aucun inventaire enregistré pour le moment.";
            return;
        }

        graphique?.destroy();
        graphique = new Chart(document.getElementById("graph-pertes") as HTMLCanvasElement, {
            type: "bar",
            data: {
                labels: donnees.map(d => new Date(`${d.mois}-01`).toLocaleDateString("fr-FR", {month: "short", year: "numeric"})),
                datasets: [{
                    label: "Pertes(€)",
                    data: donnees.map(d => Math.round(d.euros * 100)/100),
                    backgroundColor: '#b37b39'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {legend: {display: false}},
                scales:{
                    x: {ticks: {color: "#f8fafc"}, grid: {color: "#3d342f"}},
                    y: {beginAtZero: true, ticks : {color: "#f8fafc", callback: (v) => `${v} €`}, grid: {color: "#3d342f"}}
                }
            }
        })
    }
    catch{
        vide.textContent = "Impossible de charger le graphique.";
    }
}

document.getElementById("select-produit-pertes")!.addEventListener("change", afficherPertes);

toggleBtn.addEventListener("click", () => {
    sidebar.classList.toggle("collapsed");
})

document.querySelectorAll<HTMLAnchorElement>(".nav-link").forEach((link) => {
    const target = link.pathname.replace(/index\.html$/, "");
    link.classList.toggle("active", target === current);
});


chargerStock();
chargerPertes();
chargerGraphique();