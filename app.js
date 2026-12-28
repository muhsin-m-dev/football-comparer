let player1Id = null;
let player2Id = null;
let player1Name = null;
let player2Name = null;
let lastComparison = null;

const API_BASE = "http://127.0.0.1:8000";
const ALL_COMPETITIONS_MODE = "all-2022-2024";
const SHARED_LEAGUE_MODE = "shared-league";
const ALL_SEASONS = [2022, 2023, 2024];

function getSelectedMode() {
  const modeSelect = document.getElementById("mode-select");
  return modeSelect ? modeSelect.value : ALL_COMPETITIONS_MODE;
}

function updateModeControls() {
  const seasonGroup = document.getElementById("season-group");
  if (seasonGroup) {
    seasonGroup.hidden = getSelectedMode() !== SHARED_LEAGUE_MODE;
  }
}

function showStatus(message, isError = false) {
  const statusEl = document.getElementById("status-message");
  statusEl.textContent = message;
  statusEl.className = isError ? "error" : "";
}

function fetchJson(url) {
  return fetch(url)
    .catch(() => {
      throw new Error("Cannot reach backend server. Make sure uvicorn is running on port 8000.");
    })
    .then(response =>
      response.json()
        .catch(() => ({}))
        .then(data => {
          if (!response.ok) {
            throw new Error(data.detail || "Request failed (HTTP " + response.status + ").");
          }
          if (data.errors && !Array.isArray(data.errors) && Object.keys(data.errors).length > 0) {
            throw new Error(Object.values(data.errors).join("; "));
          }
          return data;
        })
    );
}

function searchPlayer(playerNumber) {
  const input = document.getElementById("search" + playerNumber);
  const searchText = input.value.trim();
  const resultsDiv = document.getElementById("results" + playerNumber);

  if (searchText.length < 3) {
    resultsDiv.innerHTML = "";
    showStatus("Enter at least 3 characters to search.", true);
    return;
  }

  const button = document.querySelector("#player" + playerNumber + "-box button");
  if (button) {
    button.disabled = true;
  }
  resultsDiv.innerHTML = "";
  showStatus("Searching for " + searchText + "...");

  fetchJson(API_BASE + "/search?player=" + encodeURIComponent(searchText))
    .then(data => {
      const items = Array.isArray(data.response) ? data.response : [];
      if (items.length === 0) {
        const emptyMsg = document.createElement("div");
        emptyMsg.className = "empty-message";
        emptyMsg.textContent = "No players found for \"" + searchText + "\".";
        resultsDiv.appendChild(emptyMsg);
        showStatus("No players found.", true);
        return;
      }

      showStatus("");
      items.forEach(item => {
        if (!item || !item.player) {
          return;
        }
        const player = item.player;
        const div = document.createElement("div");
        div.className = "result-item";
        div.textContent = player.name + " (" + (player.nationality || "Unknown") + ")";
        div.onclick = function() {
          savePlayer(playerNumber, player.id, player.name);
        };
        resultsDiv.appendChild(div);
      });
    })
    .catch(err => {
      showStatus(err.message || "Search failed.", true);
    })
    .finally(() => {
      if (button) {
        button.disabled = false;
      }
    });
}

function savePlayer(playerNumber, id, name) {
  if (player1Id !== null && player2Id !== null) {
    showStatus("Two players are already saved. Click Reset to choose different players.", true);
    return;
  }

  if (id === player1Id || id === player2Id) {
    showStatus(name + " is already saved. Choose a different player.", true);
    return;
  }

  if (playerNumber === 1 && player1Id !== null) {
    showStatus("Player 1 is already saved. Click Reset to change players.", true);
    return;
  }

  if (playerNumber === 2 && player2Id !== null) {
    showStatus("Player 2 is already saved. Click Reset to change players.", true);
    return;
  }

  if (playerNumber === 1) {
    player1Id = id;
    player1Name = name;
  } else {
    player2Id = id;
    player2Name = name;
  }

  document.getElementById("saved" + playerNumber).textContent = "Saved: " + name;
  document.getElementById("results" + playerNumber).innerHTML = "";

  if (player1Id !== null && player2Id !== null) {
    showStatus("Both players saved. Click Shoot & Compare.");
  } else {
    showStatus("");
  }
}

function resetPlayers() {
  player1Id = null;
  player2Id = null;
  player1Name = null;
  player2Name = null;
  lastComparison = null;

  document.getElementById("search1").value = "";
  document.getElementById("search2").value = "";
  document.getElementById("results1").innerHTML = "";
  document.getElementById("results2").innerHTML = "";
  document.getElementById("saved1").textContent = "";
  document.getElementById("saved2").textContent = "";

  const output = document.getElementById("comparison-output");
  output.innerHTML = "";
  const placeholder = document.createElement("div");
  placeholder.className = "goal-placeholder";
  const title = document.createElement("p");
  title.className = "placeholder-title";
  title.textContent = "Empty Net — Beat the Keeper";
  const sub = document.createElement("p");
  sub.className = "placeholder-sub";
  sub.textContent = "Save two players above and hit Shoot & Compare to launch their stats past the keeper and inside the goal.";
  placeholder.appendChild(title);
  placeholder.appendChild(sub);
  output.appendChild(placeholder);

  const goalArena = document.getElementById("goal-arena");
  if (goalArena) {
    goalArena.classList.remove("goal-scored");
  }

  showStatus("Selections reset.");
}

function sumNullable(entries, getter) {
  let hasValue = false;
  let total = 0;

  entries.forEach(entry => {
    const val = getter(entry);
    if (typeof val === "number" && !Number.isNaN(val)) {
      hasValue = true;
      total += val;
    }
  });

  return hasValue ? total : null;
}

function formatStat(value) {
  return value === null || value === undefined || value === "" ? "—" : String(value);
}

function aggregateStatsEntries(entries, teamSeparator = " / ") {
  const teams = [];
  const positions = [];

  entries.forEach(entry => {
    const teamName = entry && entry.team && entry.team.name;
    if (teamName && !teams.includes(teamName)) {
      teams.push(teamName);
    }
    const position = entry && entry.games && entry.games.position;
    if (position && !positions.includes(position)) {
      positions.push(position);
    }
  });

  return {
    team: teams.length ? teams.join(teamSeparator) : null,
    position: positions.length ? positions.join(" / ") : null,
    appearances: sumNullable(entries, e => e && e.games && e.games.appearences),
    minutes: sumNullable(entries, e => e && e.games && e.games.minutes),
    goals: sumNullable(entries, e => e && e.goals && e.goals.total),
    assists: sumNullable(entries, e => e && e.goals && e.goals.assists),
    yellowCards: sumNullable(entries, e => e && e.cards && e.cards.yellow),
    redCards: sumNullable(entries, e => e && e.cards && e.cards.red)
  };
}

function aggregateLeagueStats(statsList, leagueId) {
  const entries = statsList.filter(s => s && s.league && s.league.id === leagueId);
  return aggregateStatsEntries(entries, " / ");
}

function buildComparisonTable(p1Name, p2Name, rows) {
  const table = document.createElement("table");
  table.className = "comparison-table";

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  ["Stat", p1Name, p2Name].forEach(text => {
    const th = document.createElement("th");
    th.textContent = text;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  rows.forEach(([label, val1, val2, mode]) => {
    const tr = document.createElement("tr");

    const labelTd = document.createElement("td");
    labelTd.textContent = label;
    tr.appendChild(labelTd);

    const td1 = document.createElement("td");
    td1.textContent = formatStat(val1);
    const td2 = document.createElement("td");
    td2.textContent = formatStat(val2);

    if (typeof val1 === "number" && typeof val2 === "number" && val1 !== val2) {
      if (mode === "high") {
        (val1 > val2 ? td1 : td2).classList.add("winner");
      } else if (mode === "low") {
        (val1 < val2 ? td1 : td2).classList.add("winner");
      }
    }

    tr.appendChild(td1);
    tr.appendChild(td2);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);

  return table;
}

function getLeagueNames(statsList) {
  const names = [];
  statsList.forEach(entry => {
    const name = entry && entry.league && entry.league.name;
    if (name && !names.includes(name)) {
      names.push(name);
    }
  });
  return names;
}

function getSharedLeagues(p1Stats, p2Stats) {
  const p2LeagueIds = new Set(
    p2Stats.filter(s => s && s.league && s.league.id != null).map(s => s.league.id)
  );
  const seen = new Set();
  const shared = [];

  p1Stats.forEach(entry => {
    if (!entry || !entry.league || entry.league.id == null) {
      return;
    }
    const id = entry.league.id;
    if (!p2LeagueIds.has(id) || seen.has(id)) {
      return;
    }
    seen.add(id);

    const p1Agg = aggregateLeagueStats(p1Stats, id);
    const p2Agg = aggregateLeagueStats(p2Stats, id);
    const combinedApps = (p1Agg.appearances || 0) + (p2Agg.appearances || 0);

    shared.push({
      id: id,
      name: entry.league.name || "League " + id,
      combinedApps: combinedApps
    });
  });

  shared.sort((a, b) => b.combinedApps - a.combinedApps || a.name.localeCompare(b.name));
  return shared;
}

function renderAllCompetitionsComparison() {
  if (!lastComparison || lastComparison.mode !== ALL_COMPETITIONS_MODE) {
    return;
  }

  const output = document.getElementById("comparison-output");
  output.innerHTML = "";

  const { seasons, p1DisplayName, p2DisplayName, p1Stats, p2Stats, p1MissingSeasons, p2MissingSeasons } = lastComparison;

  const scopeBar = document.createElement("div");
  scopeBar.className = "scope-bar";

  const heading = document.createElement("h3");
  heading.textContent = "All competitions, 2022–2024";
  scopeBar.appendChild(heading);

  const rangeBadge = document.createElement("span");
  rangeBadge.className = "scope-range";
  rangeBadge.textContent = "Seasons " + seasons.join(", ");
  scopeBar.appendChild(rangeBadge);

  output.appendChild(scopeBar);

  const p1Agg = aggregateStatsEntries(p1Stats, ", ");
  const p2Agg = aggregateStatsEntries(p2Stats, ", ");

  const rows = [
    ["Clubs", p1Agg.team, p2Agg.team, "none"],
    ["Position", p1Agg.position, p2Agg.position, "none"],
    ["Appearances", p1Agg.appearances, p2Agg.appearances, "high"],
    ["Minutes", p1Agg.minutes, p2Agg.minutes, "high"],
    ["Goals", p1Agg.goals, p2Agg.goals, "high"],
    ["Assists", p1Agg.assists, p2Agg.assists, "high"],
    ["Yellow Cards", p1Agg.yellowCards, p2Agg.yellowCards, "low"],
    ["Red Cards", p1Agg.redCards, p2Agg.redCards, "low"]
  ];

  output.appendChild(buildComparisonTable(p1DisplayName, p2DisplayName, rows));

  const noteParts = [
    "Summed across all competitions returned for seasons 2022, 2023, and 2024."
  ];
  if (p1MissingSeasons.length > 0) {
    noteParts.push("No stats returned for " + p1DisplayName + ": " + p1MissingSeasons.join(", ") + ".");
  }
  if (p2MissingSeasons.length > 0) {
    noteParts.push("No stats returned for " + p2DisplayName + ": " + p2MissingSeasons.join(", ") + ".");
  }

  const note = document.createElement("p");
  note.className = "scope-note";
  note.textContent = noteParts.join(" ");
  output.appendChild(note);
}

function renderComparison(selectedLeagueId) {
  if (!lastComparison) {
    return;
  }

  if (lastComparison.mode === ALL_COMPETITIONS_MODE) {
    renderAllCompetitionsComparison();
    return;
  }

  const output = document.getElementById("comparison-output");
  output.innerHTML = "";

  const { season, p1, p2, sharedLeagues } = lastComparison;
  const p1Stats = p1.statistics || [];
  const p2Stats = p2.statistics || [];
  const p1Name = (p1.player && p1.player.name) || player1Name || "Player 1";
  const p2Name = (p2.player && p2.player.name) || player2Name || "Player 2";

  if (sharedLeagues.length === 0) {
    const msg = document.createElement("p");
    msg.textContent =
      "No shared league found for season " + season + ". Both players must share a competition to compare the same scope.";
    output.appendChild(msg);

    const p1Leagues = document.createElement("p");
    p1Leagues.textContent = p1Name + ": " + (getLeagueNames(p1Stats).join(", ") || "None");
    output.appendChild(p1Leagues);

    const p2Leagues = document.createElement("p");
    p2Leagues.textContent = p2Name + ": " + (getLeagueNames(p2Stats).join(", ") || "None");
    output.appendChild(p2Leagues);
    return;
  }

  const activeLeague =
    sharedLeagues.find(league => league.id === selectedLeagueId) || sharedLeagues[0];

  const scopeBar = document.createElement("div");
  scopeBar.className = "scope-bar";

  const heading = document.createElement("h3");
  heading.textContent = activeLeague.name + " — Season " + season;
  scopeBar.appendChild(heading);

  if (sharedLeagues.length > 1) {
    const label = document.createElement("label");
    label.setAttribute("for", "league-select");
    label.textContent = "Competition: ";

    const select = document.createElement("select");
    select.id = "league-select";
    sharedLeagues.forEach(league => {
      const option = document.createElement("option");
      option.value = String(league.id);
      option.textContent = league.name;
      if (league.id === activeLeague.id) {
        option.selected = true;
      }
      select.appendChild(option);
    });
    select.onchange = function() {
      renderComparison(Number(this.value));
    };

    label.appendChild(select);
    scopeBar.appendChild(label);
  }

  output.appendChild(scopeBar);

  const p1Agg = aggregateLeagueStats(p1Stats, activeLeague.id);
  const p2Agg = aggregateLeagueStats(p2Stats, activeLeague.id);

  const rows = [
    ["Club", p1Agg.team, p2Agg.team, "none"],
    ["Position", p1Agg.position, p2Agg.position, "none"],
    ["Appearances", p1Agg.appearances, p2Agg.appearances, "high"],
    ["Minutes", p1Agg.minutes, p2Agg.minutes, "high"],
    ["Goals", p1Agg.goals, p2Agg.goals, "high"],
    ["Assists", p1Agg.assists, p2Agg.assists, "high"],
    ["Yellow Cards", p1Agg.yellowCards, p2Agg.yellowCards, "low"],
    ["Red Cards", p1Agg.redCards, p2Agg.redCards, "low"]
  ];

  output.appendChild(buildComparisonTable(p1Name, p2Name, rows));
}

function fetchPlayerSeason(playerId, season, label) {
  return fetchJson(
    API_BASE + "/stats?player_id=" + encodeURIComponent(playerId) + "&season=" + encodeURIComponent(season)
  )
    .then(data => {
      if (!data || !Array.isArray(data.response)) {
        throw new Error("Invalid stats response.");
      }
      return data.response[0] || null;
    })
    .catch(err => {
      const detail = err && err.message ? err.message : "Request failed.";
      throw new Error("Failed to load " + label + " (" + season + "): " + detail);
    });
}

function compareAllCompetitions(compareBtn) {
  const label1 = player1Name || "Player 1";
  const label2 = player2Name || "Player 2";
  const goalArena = document.getElementById("goal-arena");

  if (goalArena) {
    goalArena.classList.remove("goal-scored");
  }
  showStatus("Loading all competitions for seasons 2022–2024 (6 requests)...");
  document.getElementById("comparison-output").innerHTML = "";

  const requests = [
    ...ALL_SEASONS.map(season => fetchPlayerSeason(player1Id, season, label1)),
    ...ALL_SEASONS.map(season => fetchPlayerSeason(player2Id, season, label2))
  ];

  Promise.all(requests)
    .then(results => {
      const p1Results = results.slice(0, ALL_SEASONS.length);
      const p2Results = results.slice(ALL_SEASONS.length);

      const p1Stats = [];
      const p2Stats = [];
      const p1MissingSeasons = [];
      const p2MissingSeasons = [];
      let p1DisplayName = label1;
      let p2DisplayName = label2;

      ALL_SEASONS.forEach((season, idx) => {
        const entry1 = p1Results[idx];
        const stats1 = entry1 && Array.isArray(entry1.statistics) ? entry1.statistics : [];
        if (entry1 && entry1.player && entry1.player.name) {
          p1DisplayName = entry1.player.name;
        }
        if (stats1.length === 0) {
          p1MissingSeasons.push(season);
        } else {
          p1Stats.push(...stats1);
        }

        const entry2 = p2Results[idx];
        const stats2 = entry2 && Array.isArray(entry2.statistics) ? entry2.statistics : [];
        if (entry2 && entry2.player && entry2.player.name) {
          p2DisplayName = entry2.player.name;
        }
        if (stats2.length === 0) {
          p2MissingSeasons.push(season);
        } else {
          p2Stats.push(...stats2);
        }
      });

      if (p1Stats.length === 0 || p2Stats.length === 0) {
        lastComparison = null;
        showStatus("No competition stats returned for one or both players across 2022–2024.", true);
        return;
      }

      lastComparison = {
        mode: ALL_COMPETITIONS_MODE,
        seasons: ALL_SEASONS,
        p1DisplayName,
        p2DisplayName,
        p1Stats,
        p2Stats,
        p1MissingSeasons,
        p2MissingSeasons
      };

      showStatus("");
      renderAllCompetitionsComparison();
      triggerGoalShot();
    })
    .catch(err => {
      lastComparison = null;
      document.getElementById("comparison-output").innerHTML = "";
      if (goalArena) {
        goalArena.classList.remove("goal-scored");
      }
      showStatus((err && err.message ? err.message : "Failed to load player stats.") + " No totals shown.", true);
    })
    .finally(() => {
      if (compareBtn) {
        compareBtn.disabled = false;
      }
    });
}

function compareStats() {
  if (player1Id === null || player2Id === null) {
    showStatus("Please search and save both players first.", true);
    return;
  }

  const compareBtn = document.getElementById("compare-btn");
  if (compareBtn) {
    compareBtn.disabled = true;
  }

  if (getSelectedMode() === ALL_COMPETITIONS_MODE) {
    compareAllCompetitions(compareBtn);
    return;
  }

  const season = document.getElementById("season-select").value;
  const label1 = player1Name || "Player 1";
  const label2 = player2Name || "Player 2";
  const goalArena = document.getElementById("goal-arena");

  if (goalArena) {
    goalArena.classList.remove("goal-scored");
  }
  showStatus("Loading season " + season + " stats...");
  document.getElementById("comparison-output").innerHTML = "";

  Promise.all([
    fetchPlayerSeason(player1Id, season, label1),
    fetchPlayerSeason(player2Id, season, label2)
  ])
    .then(results => {
      const p1 = results[0];
      const p2 = results[1];

      if (!p1 || !p2) {
        lastComparison = null;
        showStatus("Stats not available for one or both players in season " + season + ".", true);
        return;
      }

      const p1Stats = Array.isArray(p1.statistics) ? p1.statistics : [];
      const p2Stats = Array.isArray(p2.statistics) ? p2.statistics : [];

      if (p1Stats.length === 0 || p2Stats.length === 0) {
        lastComparison = null;
        showStatus("No competition stats returned for one or both players in season " + season + ".", true);
        return;
      }

      const sharedLeagues = getSharedLeagues(p1Stats, p2Stats);
      lastComparison = { mode: SHARED_LEAGUE_MODE, season, p1, p2, sharedLeagues };

      if (sharedLeagues.length > 0) {
        showStatus("");
        renderComparison(sharedLeagues[0].id);
        triggerGoalShot();
      } else {
        showStatus("No shared competition found for season " + season + ".", true);
        renderComparison(null);
      }
    })
    .catch(err => {
      lastComparison = null;
      showStatus(err.message || "Failed to load player stats.", true);
    })
    .finally(() => {
      if (compareBtn) {
        compareBtn.disabled = false;
      }
    });
}

/* =========================================================
   3D PITCH INTERACTIVITY (PURE CSS/JS, ZERO DEPENDENCIES)
   ========================================================= */
function triggerKickBurst() {
  const ballRig = document.getElementById("ball-rig");
  const heroBackdrop = document.getElementById("hero-backdrop");
  if (ballRig) {
    ballRig.classList.remove("kick-burst");
    void ballRig.offsetWidth;
    ballRig.classList.add("kick-burst");
  }
  if (heroBackdrop) {
    heroBackdrop.classList.remove("kick-impact");
    void heroBackdrop.offsetWidth;
    heroBackdrop.classList.add("kick-impact");
  }
}

function triggerGoalShot() {
  const goalArena = document.getElementById("goal-arena");
  const ballRig = document.getElementById("ball-rig");
  const goalStage = document.getElementById("stage-goal");

  if (goalStage) {
    goalStage.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  if (ballRig) {
    ballRig.classList.remove("shooting-goal");
    void ballRig.offsetWidth;
    ballRig.classList.add("shooting-goal");
  }

  if (goalArena) {
    goalArena.classList.remove("goal-scored");
    void goalArena.offsetWidth;
    goalArena.classList.add("goal-scored");
  }
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function interpolateKeyframes(frames, progress) {
  if (progress <= frames[0].p) {
    return frames[0];
  }
  for (let i = 0; i < frames.length - 1; i++) {
    const start = frames[i];
    const end = frames[i + 1];
    if (progress <= end.p) {
      const localT = (progress - start.p) / (end.p - start.p);
      return {
        x: lerp(start.x, end.x, localT),
        y: lerp(start.y, end.y, localT),
        scale: lerp(start.scale, end.scale, localT),
        lift: lerp(start.lift, end.lift, localT),
        rotate: lerp(start.rotate, end.rotate, localT),
        shadowScale: lerp(start.shadowScale, end.shadowScale, localT)
      };
    }
  }
  return frames[frames.length - 1];
}

const BALL_KEYFRAMES = [
  // Stage 1: Kick-off center foreground
  { p: 0.0, x: 50, y: 74, scale: 1.05, lift: 0, rotate: 0, shadowScale: 1.05 },
  // Stage 2: Mid-air arc beside Player 1
  { p: 0.34, x: 74, y: 44, scale: 1.18, lift: -56, rotate: 280, shadowScale: 0.58 },
  // Stage 3: Swinging past defender beside Player 2
  { p: 0.67, x: 28, y: 50, scale: 0.96, lift: -18, rotate: 540, shadowScale: 0.85 },
  // Stage 4: Curving past keeper into the goal post
  { p: 1.0, x: 50, y: 24, scale: 0.62, lift: -10, rotate: 900, shadowScale: 0.45 }
];

function initPitchScene() {
  const ballRig = document.getElementById("ball-rig");
  const ballBody = document.getElementById("ball-body");
  const ballShadow = document.getElementById("ball-shadow");
  const pitchPlane = document.getElementById("pitch-plane");
  const navDots = Array.from(document.querySelectorAll(".nav-dot"));
  const sections = Array.from(document.querySelectorAll(".pitch-section"));
  const replayBtn = document.getElementById("replay-kick-btn");

  if (!ballRig || !ballBody || !ballShadow || !pitchPlane) {
    return;
  }

  let ticking = false;

  function updatePitchScene() {
    ticking = false;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    const kf = interpolateKeyframes(BALL_KEYFRAMES, progress);

    ballRig.style.left = kf.x + "%";
    ballRig.style.top = kf.y + "%";
    ballRig.style.transform = "translate(-50%, -50%) scale(" + kf.scale.toFixed(3) + ")";

    if (!ballRig.classList.contains("kick-burst") && !ballRig.classList.contains("shooting-goal")) {
      ballBody.style.transform = "translateY(" + kf.lift.toFixed(1) + "px) rotate(" + kf.rotate.toFixed(1) + "deg)";
    }

    ballShadow.style.transform = "translateX(-50%) scale(" + kf.shadowScale.toFixed(3) + ")";
    ballShadow.style.opacity = Math.max(0.22, kf.shadowScale * 0.72).toFixed(2);

    const pitchShift = progress * 95;
    pitchPlane.style.transform =
      "translateX(-50%) rotateX(" + (64 - progress * 6).toFixed(2) + "deg) translateY(" + pitchShift.toFixed(1) + "px)";

    // Update active side dot
    let activeIdx = 0;
    const midY = window.scrollY + window.innerHeight * 0.45;
    sections.forEach((sec, idx) => {
      if (midY >= sec.offsetTop) {
        activeIdx = idx;
      }
    });
    navDots.forEach((dot, idx) => {
      dot.classList.toggle("active", idx === activeIdx);
    });
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updatePitchScene);
    }
  }

  ballRig.addEventListener("animationend", function() {
    ballRig.classList.remove("kick-burst", "shooting-goal");
    updatePitchScene();
  });

  if (replayBtn) {
    replayBtn.addEventListener("click", triggerKickBurst);
  }

  // Subtle 3D mouse tilt on desktop cards
  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!prefersReduced) {
    document.querySelectorAll(".card-3d").forEach(card => {
      card.addEventListener("mousemove", function(e) {
        const rect = card.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / rect.width - 0.5;
        const relY = (e.clientY - rect.top) / rect.height - 0.5;
        const rotY = relX * 8;
        const rotX = -relY * 8;
        card.style.transform =
          "perspective(900px) rotateX(" + rotX.toFixed(2) + "deg) rotateY(" + rotY.toFixed(2) + "deg)";
      });
      card.addEventListener("mouseleave", function() {
        card.style.transform = "";
      });
    });

    // Entry kick animation
    triggerKickBurst();
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  updatePitchScene();
}

function initControls() {
  const modeSelect = document.getElementById("mode-select");
  if (modeSelect) {
    modeSelect.addEventListener("change", function() {
      updateModeControls();
      if (player1Id !== null && player2Id !== null) {
        showStatus("Comparison mode updated. Click Shoot & Compare.");
      }
    });
  }
  updateModeControls();
}

document.addEventListener("DOMContentLoaded", function() {
  initControls();
  initPitchScene();
});