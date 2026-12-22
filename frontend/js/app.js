const searchInput = document.querySelector("#searchInput");
const filterButtons = document.querySelectorAll("[data-filter]");
const emptyState = document.querySelector("#emptyState");
const catalogGrid = document.querySelector("#catalogGrid");
const resultCount = document.querySelector("#resultCount");

document.querySelector("#year").textContent = new Date().getFullYear();

let activeFilter = "movie";
let catalogItems = [];
let activeSearch = "";

function renderCatalog() {
  const query = searchInput.value.trim().toLocaleLowerCase("pt-BR");
  const filtered = catalogItems.filter((item) =>
    item.title.toLocaleLowerCase("pt-BR").includes(query)
  );

  catalogGrid.replaceChildren();
  emptyState.hidden = filtered.length > 0;

  if (catalogItems.length === 0) {
    resultCount.textContent = "Nenhum título encontrado";
    return;
  }

  resultCount.textContent = `${filtered.length} título(s)`;
  filtered.forEach((item) => {
    const card = document.createElement("article");
    card.className = "catalog-card";
    const poster = document.createElement("div");
    poster.className = "poster";

    if (item.poster) {
      const image = document.createElement("img");
      image.src = item.poster;
      image.alt = `Pôster de ${item.title}`;
      image.loading = "lazy";
      image.onerror = () => {
        image.remove();
        poster.textContent = item.title.slice(0, 1).toUpperCase();
      };
      poster.append(image);
    } else {
      poster.textContent = item.title.slice(0, 1).toUpperCase();
    }

    const info = document.createElement("div");
    info.className = "card-info";
    const title = document.createElement("h3");
    title.textContent = item.title;
    const meta = document.createElement("p");
    meta.textContent = item.type === "series" ? "Série" : item.type === "anime" ? "Anime" : "Filme";
    info.append(title, meta);

    if (item.description) {
      const description = document.createElement("p");
      description.className = "card-description";
      description.textContent = item.description;
      info.append(description);
    }

    card.append(poster, info);
    catalogGrid.append(card);
  });
}

async function loadCatalog() {
  resultCount.textContent = "Carregando catálogo...";
  emptyState.hidden = true;
  const params = new URLSearchParams({ type: activeFilter });
  if (activeSearch) params.set("search", activeSearch);

  try {
    const response = await fetch(`/api/catalog?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Falha ao carregar catálogo");
    catalogItems = Array.isArray(data.items) ? data.items : [];
    renderCatalog();
  } catch (error) {
    console.error(error);
    catalogItems = [];
    emptyState.hidden = false;
    resultCount.textContent = "Falha na conexão com o catálogo";
  }
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((item) => item.classList.toggle("selected", item === button));
    loadCatalog();
  });
});

searchInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    activeSearch = searchInput.value.trim();
    loadCatalog();
  }
});
searchInput.addEventListener("search", () => {
  activeSearch = searchInput.value.trim();
  loadCatalog();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== searchInput) {
    event.preventDefault();
    searchInput.focus();
  }
});

loadCatalog();
