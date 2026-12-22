const searchInput = document.querySelector("#searchInput");
const filterButtons = document.querySelectorAll("[data-filter]");
const emptyState = document.querySelector("#emptyState");
const catalogGrid = document.querySelector("#catalogGrid");
const resultCount = document.querySelector("#resultCount");
const hero = document.querySelector(".hero");
const catalogSection = document.querySelector("#catalogo");
const aboutSection = document.querySelector(".about-section");
const detailPage = document.querySelector("#detailPage");

const detailBackdrop = document.querySelector("#detailBackdrop");
const detailPoster = document.querySelector("#detailPoster");
const detailType = document.querySelector("#detailType");
const detailTitle = document.querySelector("#detailTitle");
const detailMeta = document.querySelector("#detailMeta");
const detailDescription = document.querySelector("#detailDescription");
const detailStatus = document.querySelector("#detailStatus");
const watchButton = document.querySelector("#watchButton");
const episodeSection = document.querySelector("#episodesSection");
const episodeList = document.querySelector("#episodeList");
const playerPage = document.querySelector("#playerPage");
const playerTitle = document.querySelector("#playerTitle");
const mediaPlayer = document.querySelector("#mediaPlayer");
const sourceSelect = document.querySelector("#sourceSelect");
const playerStatus = document.querySelector("#playerStatus");
const videoMessage = document.querySelector("#videoMessage");

let activeTitle = null;
let availableStreams = [];
let bufferSession = 0;
let waitingForBuffer = false;
const BUFFER_TARGET = 0.30;

function getBufferedSeconds() {
  const duration = mediaPlayer.duration;
  if (!Number.isFinite(duration) || duration <= 0 || !mediaPlayer.buffered.length) return 0;

  for (let index = 0; index < mediaPlayer.buffered.length; index++) {
    const start = mediaPlayer.buffered.start(index);
    const end = mediaPlayer.buffered.end(index);
    if (start <= 0.5) return Math.max(0, end - start);
  }
  return 0;
}

function updateBufferProgress() {
  if (!waitingForBuffer) return;

  const duration = mediaPlayer.duration;
  if (!Number.isFinite(duration) || duration <= 0) {
    playerStatus.textContent = "Preparando vídeo... aguardando informações da duração.";
    return;
  }

  const bufferedSeconds = getBufferedSeconds();
  const targetSeconds = duration * BUFFER_TARGET;
  const percent = Math.min(100, Math.floor((bufferedSeconds / targetSeconds) * 100));
  const bufferedPercent = Math.min(100, Math.floor((bufferedSeconds / duration) * 100));

  playerStatus.textContent =
    `Preparando reprodução: ${bufferedPercent}% carregado. Meta: 30% (${percent}% da meta).`;

  if (bufferedSeconds >= targetSeconds) {
    waitingForBuffer = false;
    playerStatus.textContent = "Buffer inicial concluído. Iniciando reprodução...";
    const session = bufferSession;
    mediaPlayer.play().catch(() => {
      if (session === bufferSession) {
        playerStatus.textContent = "Buffer pronto. Pressione Play para iniciar a reprodução.";
      }
    });
  }
}

mediaPlayer.addEventListener("loadedmetadata", updateBufferProgress);
mediaPlayer.addEventListener("progress", updateBufferProgress);
mediaPlayer.addEventListener("timeupdate", updateBufferProgress);
mediaPlayer.addEventListener("playing", () => {
  waitingForBuffer = false;
  playerStatus.textContent = "Reproduzindo.";
});
mediaPlayer.addEventListener("waiting", () => {
  if (!waitingForBuffer) playerStatus.textContent = "Aguardando dados da fonte...";
});
mediaPlayer.addEventListener("stalled", () => {
  if (waitingForBuffer) {
    playerStatus.textContent = "A fonte pausou o envio de dados. O pré-carregamento será retomado quando houver novos dados.";
  } else {
    playerStatus.textContent = "A fonte está demorando para enviar dados.";
  }
});

document.querySelector("#year").textContent = new Date().getFullYear();

let activeFilter = "movie";
let catalogItems = [];
let activeSearch = "";
let detailRequest = 0;

const typeLabels = {
  movie: "Filme",
  series: "Série",
  anime: "Anime"
};

function setView(view) {
  const showingDetails = view === "details";
  const showingPlayer = view === "player";
  hero.hidden = showingDetails || showingPlayer;
  catalogSection.hidden = showingDetails || showingPlayer;
  aboutSection.hidden = showingDetails || showingPlayer;
  detailPage.hidden = !showingDetails;
  playerPage.hidden = !showingPlayer;
  window.scrollTo({ top: 0, behavior: "instant" });
}

function makeMeta(label, value) {
  if (!value) return;
  const item = document.createElement("span");
  item.textContent = value;
  item.setAttribute("aria-label", label);
  detailMeta.append(item);
}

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
    const card = document.createElement("button");
    card.className = "catalog-card";
    card.type = "button";
    card.setAttribute("aria-label", `Ver detalhes de ${item.title}`);
    card.addEventListener("click", () => openDetails(item.type || activeFilter, item.id));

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

    const playMark = document.createElement("span");
    playMark.className = "poster-play";
    playMark.setAttribute("aria-hidden", "true");
    playMark.innerHTML = '<svg viewBox="0 0 24 24"><path d="m8 5 12 7-12 7z"/></svg>';
    poster.append(playMark);

    const info = document.createElement("div");
    info.className = "card-info";
    const title = document.createElement("h3");
    title.textContent = item.title;
    const meta = document.createElement("p");
    meta.textContent = typeLabels[item.type] || "Título";
    info.append(title, meta);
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

async function openDetails(type, id) {
  if (!id || !typeLabels[type]) return;
  const requestId = ++detailRequest;
  activeTitle = { type, id, meta: null };
  const hash = `#title=${encodeURIComponent(type)}/${encodeURIComponent(id)}`;
  if (window.location.hash !== hash) history.pushState(null, "", hash);

  setView("details");
  detailType.textContent = typeLabels[type].toLocaleUpperCase("pt-BR");
  detailTitle.textContent = "Carregando...";
  detailDescription.textContent = "Buscando informações do título...";
  detailMeta.replaceChildren();
  detailStatus.textContent = "";
  detailPoster.hidden = true;
  detailBackdrop.style.backgroundImage = "";
  watchButton.disabled = true;
  watchButton.textContent = "Reprodução em breve";
  episodeSection.hidden = true;
  episodeList.replaceChildren();

  try {
    const params = new URLSearchParams({ type, id });
    const response = await fetch(`/api/meta?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível carregar os detalhes.");
    if (requestId !== detailRequest) return;

    const meta = data.meta || {};
    activeTitle = { type, id, meta };
    watchButton.disabled = false;
    watchButton.textContent = "▶ Assistir";
    detailTitle.textContent = meta.name || "Título sem nome";
    detailDescription.textContent = meta.description || "Este título ainda não possui uma sinopse disponível.";
    makeMeta("Ano", meta.year);
    makeMeta("Duração", meta.runtime);
    makeMeta("Nota", meta.imdbRating ? `★ ${meta.imdbRating}` : "");
    if (Array.isArray(meta.genres) && meta.genres.length) {
      makeMeta("Gêneros", meta.genres.slice(0, 3).join(" · "));
    }

    const poster = meta.poster;
    if (poster) {
      detailPoster.src = poster;
      detailPoster.alt = `Pôster de ${meta.name || "título"}`;
      detailPoster.hidden = false;
      detailPoster.onerror = () => { detailPoster.hidden = true; };
    }

    const background = meta.background || meta.poster;
    if (background) {
      detailBackdrop.style.backgroundImage =
        `linear-gradient(90deg, #090b10 0%, rgba(9,11,16,.78) 48%, rgba(9,11,16,.25) 100%), linear-gradient(0deg, #090b10 0%, transparent 70%), url("${background.replaceAll('"', '%22')}")`;
    }

    if (type === "series" || type === "anime") {
      const videos = Array.isArray(meta.videos) ? meta.videos : [];
      if (videos.length) {
        episodeSection.hidden = false;
        videos.forEach((video) => {
          const row = document.createElement("button");
          row.type = "button";
          row.className = "episode-row";
          row.addEventListener("click", () => startPlayback(type, video.id || id, video.title || video.name || meta.name));
          const number = document.createElement("span");
          number.className = "episode-number";
          number.textContent = video.episode ? `E${video.episode}` : "EP";
          const title = document.createElement("div");
          title.className = "episode-info";
          const heading = document.createElement("h3");
          heading.textContent = video.title || video.name || "Episódio";
          const subtitle = document.createElement("p");
          subtitle.textContent = video.season ? `Temporada ${video.season}` : "Episódio disponível no catálogo";
          title.append(heading, subtitle);
          row.append(number, title);
          episodeList.append(row);
        });
      }
    }

    detailStatus.textContent = "Detalhes carregados. A reprodução será conectada na próxima etapa.";
  } catch (error) {
    if (requestId !== detailRequest) return;
    console.error(error);
    detailTitle.textContent = "Detalhes indisponíveis";
    detailDescription.textContent = error.message;
    detailStatus.textContent = "O catálogo encontrou este título, mas a fonte não retornou seus metadados.";
  }
}


async function startPlayback(type, id, title) {
  if (!id) return;
  bufferSession++;
  waitingForBuffer = false;
  playerTitle.textContent = title || "Reprodução";
  playerStatus.textContent = "Buscando fontes compatíveis...";
  videoMessage.hidden = true;
  sourceSelect.replaceChildren();
  availableStreams = [];
  mediaPlayer.pause();
  mediaPlayer.removeAttribute("src");
  mediaPlayer.load();
  setView("player");

  try {
    const params = new URLSearchParams({ type, id });
    const response = await fetch(`/api/streams?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Não foi possível buscar fontes.");
    availableStreams = (Array.isArray(data.streams) ? data.streams : []).filter((stream) =>
      stream && typeof stream.url === "string" && stream.url.startsWith("https://")
      && stream.behaviorHints?.notWebReady !== true
    );

    if (!availableStreams.length) {
      throw new Error("Nenhuma fonte compatível com reprodução no navegador foi encontrada.");
    }

    availableStreams.forEach((stream, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = stream.title || stream.name || `Fonte ${index + 1}`;
      sourceSelect.append(option);
    });

    playerStatus.textContent = `${availableStreams.length} fonte(s) compatível(is) encontrada(s).`;
    loadSelectedStream();
  } catch (error) {
    console.error(error);
    playerStatus.textContent = error.message;
    videoMessage.textContent = error.message;
    videoMessage.hidden = false;
  }
}

function loadSelectedStream() {
  const index = Number(sourceSelect.value || 0);
  const stream = availableStreams[index];
  if (!stream) return;

  bufferSession++;
  waitingForBuffer = true;
  mediaPlayer.pause();
  mediaPlayer.preload = "auto";
  mediaPlayer.src = stream.url;
  mediaPlayer.load();
  playerStatus.textContent = "Conectando à fonte e preparando o pré-buffer de 30%...";
  videoMessage.hidden = true;
  updateBufferProgress();
}

watchButton.addEventListener("click", () => {
  if (activeTitle) startPlayback(activeTitle.type, activeTitle.id, activeTitle.meta?.name);
});

sourceSelect.addEventListener("change", loadSelectedStream);
mediaPlayer.addEventListener("error", () => {
  waitingForBuffer = false;
  playerStatus.textContent = "O navegador não conseguiu carregar esta fonte. Tente outra qualidade ou formato.";
});
document.querySelector("#backToDetails").addEventListener("click", () => {
  mediaPlayer.pause();
  setView("details");
});


function returnToCatalog() {
  detailRequest++;
  if (window.location.hash.startsWith("#title=")) {
    history.pushState(null, "", window.location.pathname + window.location.search);
  }
  setView("catalog");
}

document.querySelector("#backToCatalog").addEventListener("click", returnToCatalog);
document.querySelector("#detailBackButton").addEventListener("click", returnToCatalog);

document.querySelectorAll("[data-filter-link]").forEach((link) => {
  link.addEventListener("click", () => {
    activeFilter = link.dataset.filterLink;
    filterButtons.forEach((item) => item.classList.toggle("selected", item.dataset.filter === activeFilter));
    activeSearch = "";
    searchInput.value = "";
    setView("catalog");
    loadCatalog();
  });
});

document.querySelector("[data-home-link]").addEventListener("click", () => {
  if (window.location.hash.startsWith("#title=")) {
    history.pushState(null, "", window.location.pathname + window.location.search);
  }
  setView("catalog");
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((item) => item.classList.toggle("selected", item === button));
    activeSearch = "";
    searchInput.value = "";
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

window.addEventListener("popstate", () => {
  const match = window.location.hash.match(/^#title=([^/]+)\/(.+)$/);
  if (match) {
    openDetails(decodeURIComponent(match[1]), decodeURIComponent(match[2]));
  } else {
    setView("catalog");
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "/" && document.activeElement !== searchInput) {
    event.preventDefault();
    searchInput.focus();
  }
  if (event.key === "Escape" && !detailPage.hidden) returnToCatalog();
});

const initialTitle = window.location.hash.match(/^#title=([^/]+)\/(.+)$/);
if (initialTitle) {
  openDetails(decodeURIComponent(initialTitle[1]), decodeURIComponent(initialTitle[2]));
} else {
  loadCatalog();
}
