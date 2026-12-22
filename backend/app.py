import json
import os
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from flask import Flask, jsonify, request, send_from_directory

ROOT_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = ROOT_DIR / "frontend"
FENIXFLIX_BASE_URL = os.getenv(
    "FENIXFLIX_BASE_URL",
    "https://fenixflix.fenixhub.online/qualities=4k,1080p,720p,sd%7Caudio=dublado,legendado%7Ccatalogs=populares_movie,populares_series,recentes_movie,recentes_series,sazonal_movie,episodios_novos%7Cfallback=1",
).rstrip("/")

app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="")

CATALOGS = {
    "movie": {"popular": "populares_fenix", "recent": "recentes_servidor", "seasonal": "sazonal_fenix", "search": "busca_fenix"},
    "series": {"popular": "populares_fenix", "recent": "recentes_servidor", "new_episodes": "episodios_novos", "search": "busca_fenix"},
    "anime": {"popular": "populares_fenix", "search": "busca_fenix"},
}


def fetch_catalog(content_type, catalog_id, extra=None):
    url = f"{FENIXFLIX_BASE_URL}/catalog/{content_type}/{catalog_id}.json"
    if extra:
        url = f"{url}?{urlencode(extra)}"
    req = Request(url, headers={"User-Agent": "UlvraFlix/0.1"})
    with urlopen(req, timeout=15) as response:
        payload = json.loads(response.read().decode("utf-8"))

    metas = payload.get("metas", [])
    if not isinstance(metas, list):
        raise ValueError("Formato de catálogo inválido.")

    return [{
        "id": item.get("id"),
        "type": item.get("type", content_type),
        "title": item.get("name", "Sem título"),
        "poster": item.get("poster"),
        "description": item.get("description", ""),
    } for item in metas if isinstance(item, dict)]


@app.get("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/api/health")
def health():
    return jsonify({"name": "UlvraFlix", "status": "online", "stage": "fenixflix-catalog"})


@app.get("/api/catalog")
def catalog():
    content_type = request.args.get("type", "movie").lower()
    section = request.args.get("section", "popular").lower()
    search = request.args.get("search", "").strip()
    skip = request.args.get("skip", "0")

    if content_type not in CATALOGS:
        return jsonify({"error": "Tipo de conteúdo inválido."}), 400

    if search:
        catalog_id, extra = CATALOGS[content_type]["search"], {"search": search}
    else:
        catalog_id = CATALOGS[content_type].get(section)
        extra = {"skip": skip} if skip.isdigit() and int(skip) > 0 else {}

    if not catalog_id:
        return jsonify({"error": "Seção não disponível para este tipo."}), 400

    try:
        return jsonify({"items": fetch_catalog(content_type, catalog_id, extra), "source": "fenixflix", "type": content_type, "section": section})
    except (HTTPError, URLError, TimeoutError, ValueError, json.JSONDecodeError) as exc:
        app.logger.warning("Falha ao consultar FenixFlix: %s", exc)
        return jsonify({"error": "Não foi possível consultar o catálogo FenixFlix.", "items": []}), 502


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=9393, debug=True)
