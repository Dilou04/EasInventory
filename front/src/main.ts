import '../styles.css'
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

<main class= "content">
    <h1 class= "titre"> Bonjour </h1>
    <section class = "stats">
        <div class="carte">
            <span class="valeur" id="stat-stock">...</span>
            <span class="label"> Produits en stock</span>
        </div>

        <div class="carte">
            <span class="valeur-perte" id="stat-pertes">...</span>
            <span class="label"> Produit perdus depuis le dernier inventaire </span>
            <small id="stat-date"></small>
        </div>
    </section>
</main>

`

const sidebar = document.getElementById("sidebar") as HTMLElement;
const toggleBtn = document.getElementById("toggle-btn") as HTMLElement;
const current = window.location.pathname.replace(/index\.html$/, "");
const URL_API = "http://localhost:3000";

async function chargerStats(){
    const elStock = document.getElementById("stat-stock")!;
    const elPertes = document.getElementById("stat-pertes")!;
    const elDate = document.getElementById("stat-date")!;

    //TOtal de unités en stock
    try{
        const reponse = await fetch(`${URL_API}/produits`);
        const produits: any[] = await reponse.json();
        const total = produits.reduce((somme, p ) => somme + Number(p.quantite ?? 0), 0);
        elStock.textContent = String(total);
    }
    catch{
        elStock.textContent= "-";
    }

    //Pertes du dernier inventaire
    try{
        const reponse = await fetch(`${URL_API}/inventory/dernier`);
        const dernier = await reponse.json();
        if(dernier.pertes === null){
            elPertes.textContent = "-";
            elDate.textContent = "Aucun inventaire effectué";
        }
        else{
            elPertes.textContent = String(dernier.pertes);
            elDate.textContent = `Inventaire du ${new Date(dernier.date).toLocaleDateString("fr-FR")}`;
        }
    }
    catch{
        elPertes.textContent = "-"
    }
}

toggleBtn.addEventListener("click", () => {
    sidebar.classList.toggle("collapsed");
})

document.querySelectorAll<HTMLAnchorElement>(".nav-link").forEach((link) => {
    const target = link.pathname.replace(/index\.html$/, "");
    link.classList.toggle("active", target === current);
});

chargerStats()