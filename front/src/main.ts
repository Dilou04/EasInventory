import '../styles.css'
document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
<aside class="sidebar" id ="sidebar">
    <div class="sidebar-header">
        <button id="toggle-btn">☰</button>
        <span class= "logo"> EasInventory</span>
    </div>
    <nav>
        <a href="/" class="nav-link">🏠<span> Accueil</span></a>
        <a href="/stock.html" class="nav-link">📦<span> Produits </span></a>
        <a href="/inventaire.html" class="nav-link">📋<span> Inventaire </span></a>
    </nav>
</aside>
`

const sidebar = document.getElementById("sidebar") as HTMLElement;
const toggleBtn = document.getElementById("toggle-btn") as HTMLElement;
const current = window.location.pathname.replace(/index\.html$/, "");

toggleBtn.addEventListener("click", () => {
    sidebar.classList.toggle("collapsed");
})

document.querySelectorAll<HTMLAnchorElement>(".nav-link").forEach((link) => {
    const target = link.pathname.replace(/index\.html$/, "");
    link.classList.toggle("active", target === current);
});