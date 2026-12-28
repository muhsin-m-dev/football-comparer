let player1Id = null;
let player2Id = null;
let lastComparison = null;

function searchPlayer(playerNumber) {
  let searchText = document.getElementById("search" + playerNumber).value;

  fetch("http://127.0.0.1:8000/search?player=" + searchText)
    .then(response => response.json())
    .then(data => {
      let resultsDiv = document.getElementById("results" + playerNumber);
      resultsDiv.innerHTML = "";

      data.response.forEach(item => {
        let player = item.player;
        let div = document.createElement("div");
        div.className = "result-item";
        div.textContent = player.name + " (" + player.nationality + ")";
        div.onclick = function() {
          savePlayer(playerNumber, player.id, player.name);
        };
        resultsDiv.appendChild(div);
      });
    });
}

function showStatus(message) {
  document.getElementById("status-message").textContent = message;
}

function savePlayer(playerNumber, id, name) {
  if (player1Id !== null && player2Id !== null) {
    showStatus("Two players are already saved. Click Reset to choose different players.");
    return;
  }

  if (id === player1Id || id === player2Id) {
    showStatus(name + " is already saved. Choose a different player.");
    return;
  }

  if (playerNumber === 1 && player1Id !== null) {
    showStatus("Player 1 is already saved. Click Reset to change players.");
    return;
  }

  if (playerNumber === 2 && player2Id !== null) {
    showStatus("Player 2 is already saved. Click Reset to change players.");
    return;
  }

  if (playerNumber === 1) {
    player1Id = id;
  } else {
    player2Id = id;
  }

  document.getElementById("saved" + playerNumber).textContent = "Saved: " + name;
  document.getElementById("results" + playerNumber).innerHTML = "";

  if (player1Id !== null && player2Id !== null) {
    showStatus("Both players saved. Click Compare.");
  } else {
    showStatus("");
  }
}

function resetPlayers() {
  player1Id = null;
  player2Id = null;
  lastComparison = null;

  document.getElementById("search1").value = "";
  document.getElementById("search2").value = "";
  document.getElementById("results1").innerHTML = "";
  document.getElementById("results2").innerHTML = "";
  document.getElementById("saved1").textContent = "";
  document.getElementById("saved2").textContent = "";
  document.getElementById("comparison-output").innerHTML = "";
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

function aggregateLeagueStats(statsList, leagueId) {
  const entries = statsList.filter(s => s && s.league && s.league.id === leagueId);
  const teams = [];
  const positions = [];

  entries.forEach(entry => {
    const teamName = entry.team && entry.team.name;
    if (teamName && !teams.includes(teamName)) {
      teams.push(teamName);
    }
    const position = entry.games && entry.games.position;
    if (position && !positions.includes(position)) {
      positions.push(position);
    }
  });

  return {
    team: teams.length ? teams.join(" / ") : null,
    position: positions.length ? positions.join(" / ") : null,
    appearances: sumNullable(entries, e => e.games && e.games.appearences),
    minutes: sumNullable(entries, e => e.games && e.games.minutes),
    goals: sumNullable(entries, e => e.goals && e.goals.total),
    assists: sumNullable(entries, e => e.goals && e.goals.assists),
    yellowCards: sumNullable(entries, e => e.cards && e.cards.yellow),
    redCards: sumNullable(entries, e => e.cards && e.cards.red)
  };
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

function renderComparison(selectedLeagueId) {
  if (!lastComparison) {
    return;
  }

  const output = document.getElementById("comparison-output");
  output.innerHTML = "";

  const { season, p1, p2, sharedLeagues } = lastComparison;
  const p1Stats = p1.statistics || [];
  const p2Stats = p2.statistics || [];
  const p1Name = (p1.player && p1.player.name) || "Player 1";
  const p2Name = (p2.player && p2.player.name) || "Player 2";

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
    ["Club", p1Agg.team, p2Agg.team],
    ["Position", p1Agg.position, p2Agg.position],
    ["Appearances", p1Agg.appearances, p2Agg.appearances],
    ["Minutes", p1Agg.minutes, p2Agg.minutes],
    ["Goals", p1Agg.goals, p2Agg.goals],
    ["Assists", p1Agg.assists, p2Agg.assists],
    ["Yellow Cards", p1Agg.yellowCards, p2Agg.yellowCards],
    ["Red Cards", p1Agg.redCards, p2Agg.redCards]
  ];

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
  rows.forEach(([label, val1, val2]) => {
    const tr = document.createElement("tr");
    [label, formatStat(val1), formatStat(val2)].forEach(text => {
      const td = document.createElement("td");
      td.textContent = text;
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);

  output.appendChild(table);
}

function compareStats() {
  if (player1Id === null || player2Id === null) {
    showStatus("Please search and save both players first.");
    return;
  }

  const season = document.getElementById("season-select").value;
  showStatus("Loading season " + season + " stats...");
  document.getElementById("comparison-output").innerHTML = "";

  Promise.all([
    fetch("http://127.0.0.1:8000/stats?player_id=" + encodeURIComponent(player1Id) + "&season=" + encodeURIComponent(season)).then(res => res.json()),
    fetch("http://127.0.0.1:8000/stats?player_id=" + encodeURIComponent(player2Id) + "&season=" + encodeURIComponent(season)).then(res => res.json())
  ]).then(results => {
    const p1 = results[0] && results[0].response && results[0].response[0];
    const p2 = results[1] && results[1].response && results[1].response[0];

    if (!p1 || !p2) {
      lastComparison = null;
      showStatus("Stats not available for one or both players in season " + season + ".");
      return;
    }

    const sharedLeagues = getSharedLeagues(p1.statistics || [], p2.statistics || []);
    lastComparison = { season, p1, p2, sharedLeagues };

    if (sharedLeagues.length > 0) {
      showStatus("");
      renderComparison(sharedLeagues[0].id);
    } else {
      showStatus("No shared competition found for season " + season + ".");
      renderComparison(null);
    }
  });
}