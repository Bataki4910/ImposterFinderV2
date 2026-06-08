/* ==========================================================
   ROOM LISTENER
========================================================== */

function startRoomListener() {
  const roomRef = ref(db, `rooms/${GAME.roomCode}`);

  onValue(roomRef, (snap) => {
    if (!snap.exists()) return;

    GAME.roomData = snap.val();

    renderPlayers();
    updatePhaseUI();
  });
}

/* ==========================================================
   PLAYER RENDER
========================================================== */

function renderPlayers() {
  const wrap = document.getElementById("playerList");

  if (!wrap) return;

  wrap.innerHTML = "";

  const players = GAME.roomData.players || {};

  Object.values(players).forEach(player => {

    const card = document.createElement("div");

    card.className = "player-card";

    card.innerHTML = `
      <div class="player-avatar">
        ${player.avatar || "👤"}
      </div>

      <div class="player-info">
        <div class="player-name">
          ${player.name}
        </div>

        <div class="player-status">
          ${
            player.isEliminated
              ? "❌ Eliminated"
              : "🟢 Alive"
          }
        </div>
      </div>

      ${
        GAME.isHost
          ? `
          <button
            class="imposter-btn"
            onclick="toggleImposter('${player.id}')"
          >
            ${
              player.isImposter
                ? "👑 Imposter"
                : "Assign"
            }
          </button>
        `
          : ""
      }
    `;

    wrap.appendChild(card);
  });
}

/* ==========================================================
   HOST ASSIGN IMPOSTER
========================================================== */

window.toggleImposter = async function(playerId) {

  if (!GAME.isHost) return;

  const player =
    GAME.roomData.players[playerId];

  await update(
    ref(db, `rooms/${GAME.roomCode}/players/${playerId}`),
    {
      isImposter: !player.isImposter
    }
  );
};

/* ==========================================================
   START ROUND
========================================================== */

window.startRound = async function() {

  if (!GAME.isHost) return;

  const mainWord =
    document.getElementById("mainWord")
      .value
      .trim();

  const imposterWord =
    document.getElementById("imposterWord")
      .value
      .trim();

  if (!mainWord || !imposterWord) {
    alert("Enter both words");
    return;
  }

  await update(
    ref(db, `rooms/${GAME.roomCode}`),
    {
      phase: "clue",
      mainWord,
      imposterWord,
      round:
        (GAME.roomData.round || 0) + 1
    }
  );
};

/* ==========================================================
   PHASE UI
========================================================== */

function updatePhaseUI() {

  const phase = GAME.roomData.phase;

  hideAllPhases();

  switch (phase) {

    case "lobby":
      show("lobbyScreen");
      break;

    case "clue":
      show("clueScreen");
      loadSecretWord();
      break;

    case "discussion":
      show("discussionScreen");
      renderClues();
      break;

    case "voting":
      show("votingScreen");
      renderVotingOptions();
      startVotingTimer();
      break;

    case "result":
      show("resultScreen");
      renderResults();
      break;
  }
}

/* ==========================================================
   SECRET WORD
========================================================== */

function loadSecretWord() {

  const player =
    GAME.roomData.players[GAME.playerId];

  const word =
    player.isImposter
      ? GAME.roomData.imposterWord
      : GAME.roomData.mainWord;

  document.getElementById(
    "secretWord"
  ).innerText = word;
}

/* ==========================================================
   SUBMIT CLUE
========================================================== */

window.submitClue = async function() {

  const clue =
    document.getElementById("clueInput")
      .value
      .trim();

  if (!clue) return;

  await update(
    ref(
      db,
      `rooms/${GAME.roomCode}/players/${GAME.playerId}`
    ),
    {
      clue
    }
  );

  document.getElementById(
    "clueInput"
  ).value = "";

  showToast("Clue Submitted");
};

/* ==========================================================
   RENDER CLUES
========================================================== */

function renderClues() {

  const wrap =
    document.getElementById("clueBoard");

  wrap.innerHTML = "";

  Object.values(
    GAME.roomData.players
  ).forEach(player => {

    const card =
      document.createElement("div");

    card.className = "clue-card";

    card.innerHTML = `
      <h3>${player.name}</h3>
      <p>${player.clue || "..."}</p>
    `;

    wrap.appendChild(card);
  });
}

/* ==========================================================
   HOST FORCE VOTING
========================================================== */

window.forceVoting = async function() {

  if (!GAME.isHost) return;

  await update(
    ref(db, `rooms/${GAME.roomCode}`),
    {
      phase: "voting",
      votingEnds:
        Date.now() + 60000
    }
  );
};

/* ==========================================================
   VOTING UI
========================================================== */

function renderVotingOptions() {

  const wrap =
    document.getElementById("voteList");

  wrap.innerHTML = "";

  const players =
    GAME.roomData.players || {};

  Object.values(players).forEach(player => {

    if (player.isEliminated) return;
    if (player.id === GAME.playerId) return;

    const btn =
      document.createElement("button");

    btn.className = "vote-btn";

    btn.innerHTML = `
      <span>${player.avatar}</span>
      <span>${player.name}</span>
    `;

    btn.onclick = () =>
      submitVote(player.id);

    wrap.appendChild(btn);
  });
}

/* ==========================================================
   SUBMIT VOTE
========================================================== */

async function submitVote(targetId) {

  await update(
    ref(
      db,
      `rooms/${GAME.roomCode}/players/${GAME.playerId}`
    ),
    {
      vote: targetId
    }
  );

  showToast("Vote Submitted");

  document
    .querySelectorAll(".vote-btn")
    .forEach(btn => {
      btn.disabled = true;
    });
}

/* ==========================================================
   SKIP VOTE
========================================================== */

window.skipVote = async function() {

  await update(
    ref(
      db,
      `rooms/${GAME.roomCode}/players/${GAME.playerId}`
    ),
    {
      vote: "SKIP"
    }
  );

  showToast("Vote Skipped");
};

/* ==========================================================
   TIMER
========================================================== */

let votingTimer = null;

function startVotingTimer() {

  clearInterval(votingTimer);

  const timer =
    document.getElementById("timer");

  votingTimer = setInterval(() => {

    const remaining =
      Math.floor(
        (
          GAME.roomData.votingEnds -
          Date.now()
        ) / 1000
      );

    timer.innerText =
      Math.max(remaining, 0);

    if (remaining <= 0) {

      clearInterval(votingTimer);

      autoSkipIfNeeded();

      if (GAME.isHost) {
        calculateVotes();
      }
    }

  }, 1000);
}

/* ==========================================================
   AUTO SKIP
========================================================== */

async function autoSkipIfNeeded() {

  const me =
    GAME.roomData.players[GAME.playerId];

  if (me.vote) return;

  await update(
    ref(
      db,
      `rooms/${GAME.roomCode}/players/${GAME.playerId}`
    ),
    {
      vote: "SKIP"
    }
  );
}

/* ==========================================================
   CALCULATE VOTES
========================================================== */

async function calculateVotes() {

  const players =
    GAME.roomData.players;

  const tally = {};

  Object.values(players).forEach(player => {

    if (player.isEliminated) return;

    const vote =
      player.vote || "SKIP";

    tally[vote] =
      (tally[vote] || 0) + 1;
  });

  let highest = 0;
  let eliminated = null;

  Object.keys(tally).forEach(id => {

    if (id === "SKIP") return;

    if (tally[id] > highest) {

      highest = tally[id];
      eliminated = id;
    }
  });

  if (eliminated) {

    await update(
      ref(
        db,
        `rooms/${GAME.roomCode}/players/${eliminated}`
      ),
      {
        isEliminated: true
      }
    );
  }

  await update(
    ref(db, `rooms/${GAME.roomCode}`),
    {
      phase: "result",
      eliminatedPlayer: eliminated || ""
    }
  );
}

/* ==========================================================
   RESULTS
========================================================== */

function renderResults() {

  const resultBox =
    document.getElementById("resultBox");

  const eliminated =
    GAME.roomData.eliminatedPlayer;

  if (!eliminated) {

    resultBox.innerHTML = `
      <h2>⚖️ No Elimination</h2>
    `;

    return;
  }

  const player =
    GAME.roomData.players[eliminated];

  resultBox.innerHTML = `
    <h2>💀 ${player.name}</h2>

    <p>
      ${
        player.isImposter
          ? "🚨 IMPOSTER FOUND"
          : "✅ Innocent Player"
      }
    </p>
  `;

  checkWinner();
}

/* ==========================================================
   WINNER CHECK
========================================================== */

async function checkWinner() {

  const players =
    Object.values(
      GAME.roomData.players
    );

  const alive =
    players.filter(
      p => !p.isEliminated
    );

  const imposters =
    alive.filter(
      p => p.isImposter
    );

  const normals =
    alive.filter(
      p => !p.isImposter
    );

  if (imposters.length === 0) {

    await update(
      ref(db, `rooms/${GAME.roomCode}`),
      {
        phase: "gameover",
        winner: "Players"
      }
    );

    return;
  }

  if (
    imposters.length >=
    normals.length
  ) {

    await update(
      ref(db, `rooms/${GAME.roomCode}`),
      {
        phase: "gameover",
        winner: "Imposters"
      }
    );
  }
}

/* ==========================================================
   GAME OVER
========================================================== */

function renderGameOver() {

  const winner =
    GAME.roomData.winner;

  document.getElementById(
    "winnerTitle"
  ).innerText =
    winner + " Win";

  if (winner === "Players") {

    playVictorySound();

  } else {

    playSuspenseSound();
  }
}

/* ==========================================================
   NEXT ROUND
========================================================== */

window.nextRound = async function() {

  if (!GAME.isHost) return;

  const updates = {};

  Object.keys(
    GAME.roomData.players
  ).forEach(id => {

    updates[
      `players/${id}/vote`
    ] = null;

    updates[
      `players/${id}/clue`
    ] = "";

    updates[
      `players/${id}/isImposter`
    ] = false;
  });

  updates.phase = "lobby";

  updates.eliminatedPlayer = "";

  await update(
    ref(db, `rooms/${GAME.roomCode}`),
    updates
  );
};
