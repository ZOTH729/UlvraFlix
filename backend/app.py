import json
import os
import re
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
CONTENT_TYPES = {"movie", "series", "anime"}


def fetch_json(url):
    req = Request(url, headers={"User-Agent": "UlvraFlix/0.2"})
    with urlopen(req, timeout=20) as response:
        return json.loads(response.read().decode("utf-8"))


def fetch_catalog(content_type, catalog_id, extra=None):
    url = f"{FENIXFLIX_BASE_URL}/catalog/{content_type}/{catalog_id}.json"
    if extra:
        url = f"{url}?{urlencode(extra)}"
    payload = fetch_json(url)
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


def fetch_meta(content_type, item_id):
    url = f"{FENIXFLIX_BASE_URL}/meta/{content_type}/{item_id}.json"
    payload = fetch_json(url)
    meta = payload.get("meta")
    if not isinstance(meta, dict):
        raise ValueError("Metadados não encontrados para este título.")
    return meta


def fetch_streams(content_type, item_id):
    url = f"{FENIXFLIX_BASE_URL}/stream/{content_type}/{item_id}.json"
    payload = fetch_json(url)
    streams = payload.get("streams", [])
    if not isinstance(streams, list):
        raise ValueError("Formato de fontes inválido.")

    playable = []
    for stream in streams:
        if not isinstance(stream, dict):
            continue
        hints = stream.get("behaviorHints") or {}
        if hints.get("notWebReady") is True:
            continue

        media_url = stream.get("url")
        if not isinstance(media_url, str):
            continue
        if not media_url.startswith("https://"):
            continue

        playable.append({
            "name": stream.get("name") or "Fonte",
            "title": stream.get("title") or stream.get("name") or "Fonte disponível",
            "url": media_url,
            "behaviorHints": {
                "notWebReady": False,
                "noProxy": hints.get("noProxy") is True,
            },
            "subtitles": stream.get("subtitles", []),
        })

    return playable


@app.get("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.get("/api/health")
def health():
    return jsonify({"name": "UlvraFlix", "status": "online", "stage": "title-details"})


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
        items = fetch_catalog(content_type, catalog_id, extra)
        return jsonify({"items": items, "source": "fenixflix", "type": content_type, "section": section})
    except (HTTPError, URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError) as exc:
        app.logger.warning("Falha ao consultar FenixFlix: %s", exc)
        return jsonify({"error": "Não foi possível consultar o catálogo FenixFlix.", "items": []}), 502


@app.get("/api/meta")
def meta():
    content_type = request.args.get("type", "").lower()
    item_id = request.args.get("id", "").strip()

    if content_type not in CONTENT_TYPES:
        return jsonify({"error": "Tipo de conteúdo inválido."}), 400
    if not item_id or not re.fullmatch(r"[A-Za-z0-9._-]+", item_id):
        return jsonify({"error": "ID do título inválido."}), 400

    try:
        return jsonify({"meta": fetch_meta(content_type, item_id), "source": "fenixflix"})
    except HTTPError as exc:
        if exc.code == 404:
            return jsonify({"error": "Detalhes não encontrados para este título."}), 404
        app.logger.warning("Falha HTTP ao consultar detalhes: %s", exc)
        return jsonify({"error": "Não foi possível consultar os detalhes."}), 502
    except (URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError) as exc:
        app.logger.warning("Falha ao consultar detalhes FenixFlix: %s", exc)
        return jsonify({"error": "Não foi possível consultar os detalhes."}), 502


@app.get("/api/streams")
def streams():
    content_type = request.args.get("type", "").lower()
    item_id = request.args.get("id", "").strip()

    if content_type not in CONTENT_TYPES:
        return jsonify({"error": "Tipo de conteúdo inválido."}), 400
    if not item_id or not re.fullmatch(r"[A-Za-z0-9._-]+", item_id):
        return jsonify({"error": "ID do título inválido."}), 400

    try:
        available = fetch_streams(content_type, item_id)
        return jsonify({"streams": available, "source": "fenixflix"})
    except HTTPError as exc:
        if exc.code == 404:
            return jsonify({"error": "Nenhuma fonte encontrada para este título.", "streams": []}), 404
        app.logger.warning("Falha HTTP ao consultar fontes: %s", exc)
        return jsonify({"error": "Não foi possível consultar as fontes de reprodução.", "streams": []}), 502
    except (URLError, TimeoutError, OSError, ValueError, json.JSONDecodeError) as exc:
        app.logger.warning("Falha ao consultar fontes FenixFlix: %s", exc)
        return jsonify({"error": "Não foi possível consultar as fontes de reprodução.", "streams": []}), 502


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "9393")), debug=False)
