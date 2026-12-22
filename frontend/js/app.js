const searchInput = document.querySelector("#searchInput");
const filterButtons = document.querySelectorAll("[data-filter]");
const emptyState = document.querySelector("#emptyState");
const catalogGrid = document.querySelector("#catalogGrid");
const resultCount = document.querySelector("#resultCount");

document.querySelector("#year").textContent = new Date().getFullYear();

let activeFilter = "all";
let catalogItems = [];

function renderCatalog() {
  const query = searchInput.value.trim().toLocaleLowerCase("pt-BR");
  const filtered = catalogItems.filter((item) => {
    const matchesType = activeFilter === "all" || item.type === activeFilter;
    const matchesQuery = item.title.toLocaleLowerCase("pt-BR").includes(query);
    return matchesType && matchesQuery;
  });

  catalogGrid.replaceChildren();
  emptyState.hidden = filtered.length > 0;

  if (catalogItems.length === 0) {
    resultCount.textContent = "Catálogo em preparação";
    return;
  }

  resultCount.textContent = `${filtered.length} título(s)`;
  filtered.forEach((item) => {
    const card = document.createElement("article");
    card.className = "catalog-card";
    const poster = document.createElement("div");
    poster.className = "poster";
    poster.textContent = item.title.slice(0, 1).toUpperCase();
    const info = document.createElement("div");
    info.className = "card-info";
    const title = document.createElement("h3");
    title.textContent = item.title;
    const meta = document.createElement("p");
    meta.textContent = item.type === "series" ? "Série" : "Filme";
    info.append(title, meta);
    card.append(poster, info);
    catalogGrid.append(card);
  });
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((item) => item.classList.toggle("selected", item === button));
    renderCatalog();
  });
});

searchInput.addEventListener("input", renderCatalog);

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== searchInput) {
    event.preventDefault();
    searchInput.focus();
  }
});

async function loadCatalog() {
  try {
    const response = await fetch("/api/catalog");
    if (!response.ok) throw new Error("Falha ao carregar catálogo");
    const data = await response.json();
    catalogItems = Array.isArray(data.items) ? data.items : [];
  } catch (error) {
    console.error(error);
    resultCount.textContent = "Não foi possível carregar o catálogo";
  }
  renderCatalog();
}

loadCatalog();
