# Football Player Comparer

A lightweight web app to search and compare two football players side by side using a **FastAPI** proxy, plain **HTML/CSS/JS**, and [API-Football](https://www.api-football.com/).

## Screenshots

### 1. Kick Off
![Kick Off hero screen](screenshots/01-kickoff.jpg)

### 2. Player 1 — Mid-Air Flight
![Player 1 search screen](screenshots/02-player-1.jpg)

### 3. Player 2 — Past the Defender & Mode Selection
![Player 2 selection and comparison controls](screenshots/03-player-2.jpg)

### 4. Goal — All Competitions, 2022–2024 Comparison
![All competitions 2022–2024 stats comparison inside the goal frame](screenshots/04-goal-stats.jpg)

## Features

- **Server-side API key proxy** — searches and stat lookups go through FastAPI (`/search`, `/stats`), so your API key stays in `.env` and is never exposed in the browser.
- **Two-player selection guardrails** — blocks duplicate picks and a third player, requires at least 3 characters to search, and includes a **Reset** button.
- **Two comparison modes**:
  - **All competitions, 2022–2024** *(default)* — fetches seasons 2022, 2023, and 2024 for both players, sums stats across every competition, and lists all unique clubs. Notes any season where the API returns no recorded stats, and fails with an error instead of showing partial totals if any season request fails.
  - **Shared league (single season)** — compares both players within the same season and shared competition (with a competition dropdown when multiple overlap), combining mid-season transfers within the same league.
- **Side-by-side stat highlights** — compares **Clubs / Club**, **Position**, **Appearances**, **Minutes**, **Goals**, **Assists**, **Yellow Cards**, and **Red Cards**. Highlights the better value (higher for appearances, minutes, goals, and assists; lower for yellow and red cards) and displays `—` for missing/`null` values.
- **Interactive 4-stage pitch UI** — built with zero frontend dependencies and local assets, moving through:
  1. **Kick Off** — full-bleed night-stadium hero with strike replay.
  2. **Player 1** — mid-air flight stage for selecting your first player.
  3. **Player 2** — defender-dribble stage for selecting your rival and picking the comparison mode/season.
  4. **Goal** — stat comparison table rendered inside the goal frame behind a diving goalkeeper, with `prefers-reduced-motion` support.
- **Error handling** — handles unreachable servers, request timeouts, rate limits (`429`), invalid API keys, restricted plan/season errors (`403`), empty results, and malformed responses.

## How It Works

```text
Browser (index.html + app.js)
        │  GET /search?player=...
        │  GET /stats?player_id=...&season=...
        ▼
FastAPI Backend (main.py on 127.0.0.1:8000)
        │  Adds x-apisports-key from .env
        ▼
API-Football v3 (v3.football.api-sports.io)
```

> Visiting `http://127.0.0.1:8000/` directly returns `{"detail":"Not Found"}` because the backend only exposes API endpoints (`/search`, `/stats`, and Swagger docs at `/docs`). Open `index.html` in your browser to use the app.

## Setup

1. **Clone the repository**
   ```bash
   git clone https://github.com/muhsin-m-dev/football-comparer.git
   cd football-comparer
   ```

2. **Create and activate a virtual environment**
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```
   On Windows (PowerShell):
   ```powershell
   venv\Scripts\Activate.ps1
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure your API key**
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set `API_FOOTBALL_KEY` to your API-Football key.

5. **Start the backend**
   ```bash
   uvicorn main:app --reload
   ```
   The API runs at `http://127.0.0.1:8000` (interactive docs at `http://127.0.0.1:8000/docs`).

6. **Open the frontend**
   Open `index.html` in your browser (double-click it, paste `file:///path/to/football-comparer/index.html`, or run `xdg-open index.html` on Linux).

7. **Compare players**
   Search and save two players, keep the default **All competitions, 2022–2024** mode (or switch to **Shared league (single season)** and choose a season), and click **Shoot & Compare**.

## API Endpoints

| Endpoint | Parameters | Description |
| --- | --- | --- |
| `GET /search` | `player` (string, min 3 chars) | Proxies `/players/profiles` on API-Football to search players by name. |
| `GET /stats` | `player_id` (int > 0), `season` (int, 2008–2030, default `2023`) | Proxies `/players` on API-Football to fetch a player's competition stats for a season. |

## Project Structure

```text
football-comparer/
├── main.py            # FastAPI proxy (/search, /stats) and error mapping
├── requirements.txt   # Python dependencies (fastapi, uvicorn, requests, python-dotenv)
├── .env.example       # Environment variable template for API_FOOTBALL_KEY
├── index.html         # 4-stage pitch layout and comparison controls
├── app.js             # Player search/selection, stat aggregation, error handling, pitch animations
├── style.css          # 3D-style night-stadium styling, goal frame, responsive layout
├── assets/
│   ├── kickoff-striker.jpg
│   ├── dribble-defender.jpg
│   └── goalkeeper-dive.jpg
└── screenshots/
    ├── 01-kickoff.jpg
    ├── 02-player-1.jpg
    ├── 03-player-2.jpg
    └── 04-goal-stats.jpg
```

## API-Football Free Plan Notes

- **Quota:** 100 requests/day
  - **All competitions, 2022–2024** uses **6 requests** per comparison (3 seasons × 2 players).
  - **Shared league (single season)** uses **2 requests** per comparison (1 season × 2 players).
- **Available seasons:** **2022–2024** on the Free plan (requesting restricted seasons returns a clear error message).
- **Shared-competition requirement:** applies only to **Shared league (single season)** mode — both players must share at least one competition in that season.
- **No partial totals:** in **All competitions, 2022–2024** mode, if any of the 6 season requests fails (e.g., rate limit or timeout), the app displays an error instead of showing incomplete totals.
