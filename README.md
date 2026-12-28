# Football Player Comparer

Compare two football players side by side for the same season and competition using FastAPI, plain HTML/CSS/JS, and [API-Football](https://www.api-football.com/).

## Screenshot

_Add a screenshot from your browser as `screenshot.png` and embed it here with `![Football Player Comparer](screenshot.png)`._

## Features

- Search players via FastAPI proxy (`/search`) without exposing your API key in the browser.
- Save exactly two players (blocks duplicates and a third player; includes Reset).
- Compare stats side by side for the **same season and shared competition** (`/stats`), combining mid-season transfers within the same league.
- Interactive 3D-style pitch flow (kick-off strike, mid-air Player 1, defender-dribble Player 2, and stats inside the goal behind a diving goalkeeper) built with pure HTML/CSS/JS and local assets.
- Handles empty results, missing/`null` stats (`—`), API errors, rate limits, and plan/season errors.

## Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/muhsin-m-dev/football-comparer.git
   cd football-comparer
   ```

2. Create and activate a virtual environment:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```
   On Windows (PowerShell):
   ```powershell
   venv\Scripts\Activate.ps1
   ```

3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure your API key:
   ```bash
   cp .env.example .env
   ```
   Open `.env` and set `API_FOOTBALL_KEY` to your API-Football key.

5. Start the backend:
   ```bash
   uvicorn main:app --reload
   ```

6. Open `index.html` in your browser, search and save two players, choose a season, and click **Compare**.

## API-Football Free Plan Notes

- Quota: **100 requests/day**.
- Seasons available on the Free plan: **2022–2024** (selecting a restricted season such as `2025` returns a clear error message).
- Both players must share at least one competition in the selected season to compare stats within the same scope.
