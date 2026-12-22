from pathlib import Path

from flask import Flask, jsonify, send_from_directory

ROOT_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = ROOT_DIR / "frontend"

app = Flask(__name__, static_folder=str(FRONTEND_DIR), static_url_path="")

@app.get("/")
def index():
    return send_from_directory(FRONTEND_DIR, "index.html")

@app.get("/api/health")
def health():
    return jsonify({
        "name": "UlvraFlix",
        "status": "online",
        "stage": "foundation"
    })

@app.get("/api/catalog")
def catalog():
    # Catálogo temporário para desenvolver a interface.
    # Será substituído pelo adaptador do provedor após validar seu manifesto.
    return jsonify({"items": [], "source": "demo"})

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=9393, debug=True)
