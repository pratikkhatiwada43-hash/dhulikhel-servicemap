from pathlib import Path
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import json

app = FastAPI(title="Dhulikhel ServiceMap API", version="5.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_DIR = Path(__file__).resolve().parent / "data"

ALLOWED_LAYERS = {
    "boundary": "dhulikhel_boundary.geojson",
    "wards": "wards.geojson",
    "hospitals": "hospitals.geojson",
    "schools": "schools.geojson",
    "gov_offices": "gov_offices.geojson",
    "parks": "parks.geojson",
    "roads": "roads.geojson",
}

@app.get("/health")
def health():
    return {"status": "ok", "data_dir": str(DATA_DIR)}

@app.get("/layers/{layer_name}")
def get_layer(layer_name: str):
    filename = ALLOWED_LAYERS.get(layer_name)
    if not filename:
        raise HTTPException(status_code=404, detail="Unknown layer")
    file_path = DATA_DIR / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail=f"Missing file: {filename}")
    with file_path.open("r", encoding="utf-8") as f:
        return json.load(f)
