import os
import requests
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

API_KEY = os.getenv("API_FOOTBALL_KEY")
BASE_URL = "https://v3.football.api-sports.io"


def api_get(path: str, params: dict) -> dict:
    if not API_KEY:
        raise HTTPException(
            status_code=500,
            detail="API_FOOTBALL_KEY is missing. Add it to your .env file.",
        )

    headers = {"x-apisports-key": API_KEY}
    try:
        response = requests.get(
            f"{BASE_URL}{path}", headers=headers, params=params, timeout=10
        )
    except requests.Timeout:
        raise HTTPException(
            status_code=504,
            detail="API-Football request timed out. Please try again.",
        )
    except requests.RequestException:
        raise HTTPException(
            status_code=502,
            detail="Could not reach API-Football. Check your internet connection.",
        )

    if response.status_code == 429:
        raise HTTPException(
            status_code=429,
            detail="API-Football rate limit reached. Wait a moment and try again.",
        )
    if response.status_code in (401, 403):
        raise HTTPException(
            status_code=502,
            detail="API-Football rejected the API key. Check API_FOOTBALL_KEY in .env.",
        )
    if response.status_code >= 400:
        raise HTTPException(
            status_code=502,
            detail=f"API-Football returned HTTP {response.status_code}.",
        )

    try:
        data = response.json()
    except ValueError:
        raise HTTPException(
            status_code=502,
            detail="Received an invalid response from API-Football.",
        )

    errors = data.get("errors")
    if isinstance(errors, dict) and errors:
        message = "; ".join(str(v) for v in errors.values())
        keys = {k.lower() for k in errors.keys()}
        if "requests" in keys or "ratelimit" in keys:
            status_code = 429
        elif "plan" in keys or "season" in keys:
            status_code = 403
        elif "token" in keys or "key" in keys:
            status_code = 502
        else:
            status_code = 400
        raise HTTPException(status_code=status_code, detail=message)
    if isinstance(errors, list) and errors:
        raise HTTPException(
            status_code=502,
            detail="; ".join(str(v) for v in errors),
        )

    return data


@app.get("/search")
def search_player(player: str = Query(..., description="Player name to search")):
    query = player.strip()
    if len(query) < 3:
        raise HTTPException(
            status_code=400,
            detail="Enter at least 3 characters to search.",
        )
    return api_get("/players/profiles", {"search": query})


@app.get("/stats")
def player_stats(
    player_id: int = Query(..., gt=0),
    season: int = Query(2023, ge=2008, le=2030),
):
    return api_get("/players", {"id": player_id, "season": season})
