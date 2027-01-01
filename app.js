import { tradeValue, tradeOptions } from "./cards.js";
import { adjust, limits, availableAttackers } from "./troops.js?v=rules-2";
import { drawBoard, cardArt } from "./board.js?v=defense-1";
import { sites, near, zones, bonus } from "./map.js?v=photo-1";
navigator.serviceWorker?.register("./sw.js");
const $ = (s) => document.querySelector(s),
  main = $("main"),
  dialog = $("dialog"),
  tip = $("aside"),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
const btn = (op, t, hot = false) =>
  `<button type=button data-op="${op}" class="${hot ? "hot" : ""}">${t}</button>`;
let g,
  code,
  who,
  rooms,
  canTest = false,
  testRev = null,
  prev = "",
  busy = false,
  i,
  j,
  zoom = 1,
  scroll = [0, 0],
  timer,
  selected = [],
  draft = "",
  chat = false,
  version = 0;
const color = (p) =>
    p < 0
      ? "#748892"
      : ["#0047E1", "#D50000", "#252525", "#008A32", "#6500B5", "#FFEA00"][
          g.names.length === 2 ? (p === g.p ? 1 : 0) : g.colors[p]
        ],
  title = (x) => sites[x]?.[0],
  mine = () => g.turn === g.p;
function flash(t) {
  let o = $("output");
  o.textContent = t;
  o.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (o.hidden = true), 3500);
}
let edits = [],
  saving = null;
function flush() {
  if (saving) return saving;
  saving = (async () => {
    while (edits.length) await request("adjust", { c: edits.splice(0, 64) });
  })().finally(() => (saving = null));
  return saving;
}
// A single mould for all player colours. Transparent shading follows currentColor.
const soldierSymbol = `<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
<linearGradient id="mould">
 <stop stop-opacity=".48"/><stop offset=".22" stop-opacity=".05"/>
 <stop offset=".38" stop-color="white" stop-opacity=".24"/>
 <stop offset=".63" stop-color="white" stop-opacity="0"/>
 <stop offset="1" stop-opacity=".44"/>
</linearGradient>
<radialGradient id="helmet" cx=".52" cy=".24" r=".76">
 <stop stop-color="white" stop-opacity=".6"/><stop offset=".38" stop-color="white" stop-opacity=".08"/>
 <stop offset=".78" stop-opacity=".07"/><stop offset="1" stop-opacity=".48"/>
</radialGradient>
<symbol id="reserve-piece" viewBox="0 0 44 128">
<g fill="currentColor" stroke="#140800" stroke-opacity=".32" stroke-width=".65" stroke-linejoin="round">
${[
  "M30 36Q42 34 43 40V51Q43 57 35 56Z",
  "M12 70L24 72 19 112H12L13 90Z",
  "M22 72L34 70 33 91 34 112H27Z",
  "M12 111H19V125Q16 128 5 127Q4 124 7 122L11 119Z",
  "M27 111H34L35 119 40 122Q42 123 42 127L28 126Z",
  "M11 111H20V113H11ZM27 111H35V113H27Z",
  "M19 20L18 23 16 25 17.5 26Q16 31 21 30V36H29V28L32 21Z",
  "M13 36L21 32H29L36 37 32 59 36 74Q24 77 10 74L14 58Z",
  "M14 36Q10 36 10 46L9 49 5 45 3 50Q11 63 15 53Z",
  "M33 36Q38 36 38 44L40 57 39 69 34 68 33 57Q29 40 33 36Z",
  "M34 68L32 74Q32 76 34 74L33 78Q38 79 39 69Z",
  "M34 66L40 67 39 71 34 70Z",
  "M29 35L32 36 28 59 25 59Z",
  "M15 36L18 35 31 57 28 59Z",
  "M19 31L23 34 22 37 18 34ZM24 34L29 31 31 34 25 37Z",
  "M12 57H34V63H12Z",
  "M11 56H19L18 64H10ZM27 56H34L35 64H27Z",
  "M1 2Q2 -1 4 2L9 59 10 65 15 85Q13 87 7 87L6 66Z",
  "M1 10L5 9 5 12 1 13ZM2 24L7 23 7 25 2 26Z",
  "M2 45Q2 40 7 41Q11 42 9 47L5 48 5 51Q1 50 2 45Z",
]
  .map(
    (d) => `<path d="${d}"/><path d="${d}" fill="url(#mould)" stroke="none"/>`,
  )
  .join("")}
<path d="M13 20Q12 19 16 17Q24 5 32 15L35 22Q40 27 28 24L17 22Z"/>
<path d="M13 20Q12 19 16 17Q24 5 32 15L35 22Q40 27 28 24L17 22Z" fill="url(#helmet)"/>
<path d="M14 20Q23 18 36 24M4 44L8 43M4 46L8 45M21 58H25V62H21ZM8 84L14 83M6 125H18M29 124L40 125" stroke="white" stroke-opacity=".36" fill="none"/>
</g></symbol></defs></svg>`;
function soldiers(count) {
  return '<svg class="soldier" aria-hidden="true" viewBox="0 0 44 128"><use href="#reserve-piece"/></svg>'.repeat(
    count,
  );
}
function casualties() {
  if (!g || ["Setup", "Roll", "Lobby"].includes(g.phase)) return "";
  const count = (mine() ? g.casualties : g.defenseLosses?.[g.p]) ?? 0;
  return `<div class="casualties"><strong aria-live="polite">Casualties: ${count}</strong><div style="color:${color(g.p)}">${soldiers(count)}</div></div>`;
}
function reserve() {
  return `<div class="reserves" style="color:${color(g.p)}">
 <div id="remaining" role="img"></div></div>`;
}
function controls(x, partner) {
  return `<div class="troop-editor"><label for="total">${title(x)} · troops</label>
 <div class="row">${btn("less", "−")}<input id="total" type="text" readonly autocomplete="off" value="${g.a[x]}" data-id="${x}" data-partner="${partner ?? ""}">${btn("more", "+")}</div>
</div>`;
}
function updateControls() {
  const remaining = $("#remaining");
  if (remaining) {
    remaining.setAttribute("aria-label", g.pool + " troops in reserve");
    // Keep the stepper stationary when a row of soldiers disappears.
    remaining.style.minHeight =
      Math.min(
        190,
        Math.max(remaining.clientHeight, 46 * Math.ceil(g.pool / 10) - 5, 0),
      ) + "px";
    remaining.innerHTML = soldiers(g.pool);
  }
  const field = $("#total");
  if (!field) return;
  const x = +field.dataset.id,
    partner = field.dataset.partner === "" ? null : +field.dataset.partner;
  const r = limits(g, g.p, x, true, partner, near);
  if ($("#sourceCount")) $("#sourceCount").textContent = g.a[partner];
  field.value = String(g.a[x]);
  field.min = r.min;
  field.max = r.max;
  $('[data-op="less"]').disabled = g.a[x] <= r.min;
  $('[data-op="more"]').disabled = g.a[x] >= r.max;
  if ($("#advanceTroops")) $("#advanceTroops").hidden = !!g.pool;
}
function changeTotal(total) {
  const f = $("#total");
  if (!f) return;
  const x = +f.dataset.id;
  if (
    (busy && !saving) ||
    !Number.isSafeInteger(total) ||
    total < +f.min ||
    total > +f.max
  ) {
    f.value = g.a[x];
    return;
  }
  f.value = total;
  if (total === g.a[x]) return;
  const edit = {
    i: x,
    total,
    auto: true,
    partner: f.dataset.partner === "" ? null : +f.dataset.partner,
  };
  adjust(g, g.p, edit, near);
  if (g.phase === "Fortify") {
    g.canResumeAttack = false;
    $('[data-op="resumeAttack"]')?.remove();
  }
  for (const node of document.querySelectorAll(".node[data-x]"))
    node.querySelector("text").textContent = g.a[node.dataset.x] ?? "?";
  updateControls();
  edits.push(edit);
  flush();
}
document.addEventListener("input", (e) => {
  if (e.target.id === "msg") draft = e.target.value;
});
let repeating;
function releaseStep() {
  clearTimeout(repeating);
  repeating = undefined;
}
function step(button) {
  const field = $("#total");
  if (field && button.isConnected && !button.disabled)
    changeTotal(
      g.a[+field.dataset.id] + (button.dataset.op === "more" ? 1 : -1),
    );
}
document.addEventListener("pointerdown", (e) => {
  const button = e.target.closest('[data-op="more"],[data-op="less"]');
  if (!button || button.disabled || !e.isPrimary || e.button !== 0) return;
  releaseStep();
  button.setPointerCapture(e.pointerId);
  button.addEventListener("lostpointercapture", releaseStep, { once: true });
  // One press can draw from reserves or connected territories, never both.
  const reserveOnly =
    button.dataset.op === "more" &&
    (g.phase === "Setup" || g.phase === "Deploy") &&
    g.pool > 0;
  step(button);
  const repeat = () => {
    if (
      (reserveOnly && !g.pool) ||
      !button.isConnected ||
      button.disabled ||
      !button.hasPointerCapture(e.pointerId)
    )
      return releaseStep();
    step(button);
    repeating = setTimeout(repeat, 95);
  };
  repeating = setTimeout(repeat, 380);
});
for (const event of ["pointerup", "pointercancel", "blur"])
  window.addEventListener(event, releaseStep);
document.addEventListener("visibilitychange", releaseStep);
function die(n) {
  const pips = ["", "5", "37", "357", "1379", "13579", "134679"][n];
  return (
    '<span class="die" role="img" aria-label="' +
    n +
    '">' +
    [...pips]
      .map(
        (k) =>
          '<i style="grid-area:' +
          Math.ceil(k / 3) +
          " / " +
          (((k - 1) % 3) + 1) +
          '"></i>',
      )
      .join("") +
    "</span>"
  );
}
async function request(op = "sync", data = {}) {
  if (saving && op !== "adjust" && !data.refresh) {
    if (op === "sync" && !Object.hasOwn(data, "code")) return;
    const previous = g;
    await saving;
    if (g !== previous) return;
  }
  if (busy && op !== "sync") return;
  if (op !== "sync") busy = true;
  let id = ++version;
  try {
    if (op === "logout") {
      await signOut(auth);
      return;
    }
    const endpoint =
      "https://kvjmzvhgyiswqvmpynrk.supabase.co/functions/v1/meridian";
    const access = await auth.currentUser.getIdToken();
    const send = async (payload) =>
      (
        await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-meridian": access,
          },
          body: JSON.stringify(payload),
        })
      ).json();
    let v = await send({ op, code, rev: g?.rev, ...data });
    if (id !== version) return;
    if (v.pending) {
      pending = true;
      render();
      return;
    }
    if (v.who) pending = false;
    if (invite && v.rooms && v.who) {
      const room = invite;
      const existing = v.rooms.some((r) => r.code === room);
      busy = true;
      try {
        const joined = await send({
          op: existing ? "sync" : "join",
          code: room,
        });
        if (id !== version) return;
        if (joined.g) v = { ...joined, canTest: v.canTest, testRev: v.testRev };
        else flash(joined.error || "Could not join room " + room);
      } catch {
        flash("Could not join. Try room code " + room);
      } finally {
        busy = false;
      }
      invite = null;
      history.replaceState(null, "", location.pathname);
    }
    if (v.error) throw Error(v.error);
    let signature = JSON.stringify(v);
    if (op === "sync" && signature === prev) return;
    if (op === "adjust") {
      g.rev = v.g.rev;
      prev = signature;
      if (
        !edits.length &&
        (g.phase !== v.g.phase || JSON.stringify(g.a) !== JSON.stringify(v.g.a))
      ) {
        g = v.g;
        render();
      }
      return;
    }
    let old = g,
      oldCode = code;
    if (v.rooms) {
      canTest = v.canTest;
      testRev = v.testRev;
    }
    ({ who, code, g, rooms } = v);
    if (oldCode !== code) {
      if ($(".map")) $(".map").remove();
      zoom = mobileZoom.matches && innerWidth < 700 ? 2.5 : 1;
      scroll = [0, 0];
      chat = false;
      dialog.close();
      draft = "";
    }
    // A first roll after conquest confirms occupation and starts the next battle.
    // Consecutive wins change the occupied pair without changing the phase.
    const newConquest =
      old?.phase === "Occupy" &&
      g?.phase === "Occupy" &&
      (old.pair[0] !== g.pair[0] || old.pair[1] !== g.pair[1]);
    const nextBattle =
      op === "attack" &&
      old?.phase === "Occupy" &&
      g?.phase === "Attack" &&
      oldCode === code &&
      old.round === g.round &&
      old.p === g.p &&
      mine() &&
      i != null &&
      g.o[i] === g.p;
    if (
      newConquest ||
      old?.p !== g?.p ||
      old?.phase !== g?.phase ||
      old?.round !== g?.round ||
      oldCode !== code
    ) {
      if (!nextBattle) i = j = undefined;
      selected = [];
      dialog.close();
    }
    if (op === "place") i = j = undefined;
    if (!g || !old || oldCode !== code || g.rev !== old.rev) render();
    if (
      g?.phase === "Victory" &&
      (old?.phase !== "Victory" || oldCode !== code || old.round !== g.round)
    )
      celebrate();
    if (chat) feed();
    prev = signature;
    return true;
  } catch (e) {
    if (id !== version) return;
    if (op === "adjust") {
      edits = [];
      prev = "";
      busy = false;
      i = j = undefined;
      g.rev = -1;
      flash("Troop changes could not be saved. Refreshing board.");
      await request("sync", { code, refresh: true });
      return;
    }
    if (!who && !pending) {
      render();
      $("#notice").textContent =
        "Unable to load your account. Reload to retry or request a new link.";
    }
    flash(e.message);
  } finally {
    if (op !== "sync") busy = false;
  }
}
// Wait for a slow sync instead of repeatedly invalidating its response.
async function poll() {
  try {
    if (who && !busy && !document.hidden) await request();
  } finally {
    setTimeout(
      poll,
      g && !mine() && ["Attack", "Occupy"].includes(g.phase) ? 950 : 2200,
    );
  }
}
setTimeout(poll, 2200);
function render() {
  const previousFeed = chat && $(".feed");
  const reading =
    previousFeed &&
    previousFeed.scrollHeight -
      previousFeed.clientHeight -
      previousFeed.scrollTop >
      40
      ? previousFeed.scrollTop
      : null;
  const focusChat = chat && document.activeElement?.id === "msg";
  const cursor = focusChat ? $("#msg").selectionStart : null;
  if ($(".map")) scroll = [$(".map").scrollLeft, $(".map").scrollTop];
  const roomInfo = !g
    ? ""
    : code === "TEST"
      ? "<small>Test · Playing as " +
        g.names[g.p] +
        "</small>" +
        btn("switchSeat", "Switch player")
      : "<small>Room " +
        code +
        " / Game " +
        (g.round + 1) +
        "</small>" +
        btn("copy", "Copy code");
  const newGame =
    g && g.phase !== "Lobby"
      ? btn("new", "New game" + (g.votes.length ? " · " + g.votes.length : ""))
      : "";
  main.innerHTML = `${soldierSymbol}<header><div class="identity"><img src="./192.png"><strong>RISK</strong>${roomInfo}</div>${casualties()}<nav>${who ? (g ? btn("home", "My games") + newGame + btn("chatOpen", "Chat") + btn("rules", "Rules") : who + btn("share", "Share") + btn("logout", "Sign out")) : ""}</nav></header>`;
  if (!who) {
    main.innerHTML += `<div class=hero><div class=globe><small>World command &nbsp; / &nbsp; 02–06 players</small><h1>Take the map.<br>Hold the world.</h1></div><section><small>Command access</small><h2>Online multiplayer</h2><form id=auth>${pending ? '<label for=user>Choose your player name</label><input id=user required maxlength=18 minlength=3 placeholder="3–18 letters, digits, _ or -"><button class=hot>Start playing</button>' : '<label for=email>Email address</label><input id=email type=email autocomplete=email placeholder="you@example.com" required><button class=hot>Email me a sign-in link</button>'}</form>${pending ? btn("logout", "Sign out") : ""}<p id=notice role=status>${pending ? "Other players see this name. Your email stays private." : "New or returning player? Use the same email on any device. No password needed."}</p></section></div>`;
    return;
  }
  if (!g) {
    main.innerHTML += `<div class=hero><div class=globe><small>Command centre / ${who}</small><h1>My games</h1>${btn("create", "＋ Create game", true)} ${canTest ? btn("test", "Test Game") + (testRev != null ? " " + btn("resumeTest", "Resume test") : "") : ""}</div><section><h2>Join a game</h2><div class=row><input id=code placeholder="Room code" maxlength=10>${btn("join", "Join")}</div><small>Saved rooms · ${rooms.length}</small>${rooms.map((r) => btn("open-" + r.code, (r.mine ? "<span class=dot></span>" : "") + r.code + " · " + r.phase + "<small>" + r.names.join(", ") + "</small>").replace('class=""', 'class="room"')).join("") || "<p>Your games will appear here.</p>"}</section></div>`;
    return;
  }
  let { names, phase: h, p, turn, ready, rev } = g;
  if (h === "Lobby") {
    main.innerHTML += `<div class=hero><div class=globe><small>Invite with code</small><h1>${code}</h1>${btn("invite", "Invite", true)}</div><div class="sidebar"><section class="gameTools"><h2>Lobby · ${names.length}/6</h2>${names.map((n, x) => "<p>" + n + (x ? "" : " · Host") + "</p>").join("")}${p ? "Waiting for the host" : names.length > 1 ? btn("start", "Assign territories", true) : "Waiting for another player"}</section></div></div>`;
    sidebar(focusChat, cursor);
    if (reading !== null) $(".feed").scrollTop = reading;
    return;
  }
  let active = !["Roll", "Setup", "Victory"].includes(h);
  const players = `<div class="row bar">${names.map((n, x) => `<button class=player aria-current="${active && turn === x}" data-p="${x}" style="--c:${color(x)}">${active && turn === x && mine() ? "<span class=dot></span>" : ""}${n}${x === p ? " (you)" : ""} ${h === "Setup" ? (ready.includes(x) ? "✓" : "…") : active && !g.o.includes(x) ? " · out" : turn === x ? "◀" : ""}</button>`).join("")}</div> `;
  main.innerHTML += `
<div class=grid><div class="gameTools">${players}<section class=panel></section><section class=hand></section></div><div class=boardArea><div class=map></div><div class="row tools">${btn("minus", "−") + btn("fit", "Fit") + btn("plus", "＋")}<small>Drag to pan · Hold a name for intel</small></div></div><div class="sidebar"></div></div>`;
  board();
  panel();
  cards();
  sidebar(focusChat, cursor);
  if (reading !== null) $(".feed").scrollTop = reading;
}
const mobileZoom = matchMedia("(pointer: coarse)");
mobileZoom.addEventListener("change", () => {
  zoom = 1;
  scroll = [0, 0];
  if ($(".map")) board();
});
function watchedAttack() {
  return !mine() && ["Attack", "Occupy"].includes(g.phase) && g.dice
    ? g.dice.slice(2, 4)
    : null;
}
function board() {
  const m = $(".map");
  const attacking = i != null && (g.phase === "Attack" || g.phase === "Occupy");
  const targets = attacking
    ? new Set(
        mine() && availableAttackers(g, i) > 0
          ? near[i].filter((x) => g.o[x] !== g.p && (j == null || x === j))
          : [],
      )
    : null;
  const watching = watchedAttack();
  m.innerHTML = watching
    ? drawBoard(
        sites,
        g,
        color,
        watching[0],
        watching[1],
        zoom,
        new Set([watching[1]]),
        true,
      )
    : drawBoard(sites, g, color, i, j, zoom, targets);
  highlightBonus();
  m.scrollTo(...scroll);
  let start;
  m.onpointerdown = (e) => {
    start = [
      e.clientX,
      e.clientY,
      m.scrollLeft,
      m.scrollTop,
      e.target.closest("[data-x]"),
    ];
    m.setPointerCapture(e.pointerId);
  };
  m.onpointermove = (e) => {
    if (start)
      m.scrollTo(
        start[2] + start[0] - e.clientX,
        start[3] + start[1] - e.clientY,
      );
  };
  m.onpointercancel = () => (start = null);
  m.onpointerup = (e) => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 7)
      start[4] ? pick(+start[4].dataset.x) : clearSelection();
    start = null;
  };
}
function scale(f) {
  if (!mobileZoom.matches) return;
  const m = $(".map"),
    x = m.clientWidth / 2,
    y = m.clientHeight / 2;
  let z = Math.min(6, Math.max(1, zoom * f));
  scroll = [
    ((m.scrollLeft + x) * z) / zoom - x,
    ((m.scrollTop + y) * z) / zoom - y,
  ];
  zoom = z;
  board();
}
async function fortify() {
  const room = code,
    round = g.round,
    player = g.p;
  if (g.phase === "Occupy") await request("move", { k: 0 });
  if (
    code === room &&
    g?.phase === "Attack" &&
    g.round === round &&
    g.p === player &&
    mine()
  )
    return request("advance");
}
function clearSelection() {
  if (i == null || !["Attack", "Occupy", "Fortify"].includes(g?.phase)) return;
  i = j = undefined;
  board();
  panel();
  $("output").hidden = true;
}
function pick(x) {
  let own = g.o[x] === g.p;
  const occupying = g.phase === "Occupy" && mine();
  if (g.phase === "Fortify" && mine()) {
    if (!own) return clearSelection();
    if (g.fort) {
      if (x !== g.fort.from && x !== g.fort.to)
        return flash("Only one fortification per turn");
      i = g.fort.from;
      j = g.fort.to;
    } else if (i == null || j != null) {
      i = x;
      j = undefined;
    } else if (x === i) return clearSelection();
    else {
      try {
        limits(g, g.p, x, false, i, near);
      } catch {
        return flash("No friendly route");
      }
      j = x;
    }
  } else if (
    (g.phase === "Attack" || occupying) &&
    !own &&
    i != null &&
    near[i].includes(x)
  ) {
    j = x;
  } else {
    i = own ? x : undefined;
    j = undefined;
  }
  scroll = [$(".map").scrollLeft, $(".map").scrollTop];
  board();
  panel();
  flash(
    title(x) +
      " · " +
      zones[sites[x][3]] +
      " · " +
      (g.names[g.o[x]] ?? "Hidden"),
  );
}
function panel() {
  releaseStep();
  let { phase: h, p, turn, names, pool, dice } = g;
  if (h === "Occupy" && mine() && j != null) h = "Attack";
  const count = (x) => title(x) + " (" + g.a[x] + ")";
  let a =
    i != null
      ? "<h3>" + count(i) + (j != null ? " → " + count(j) : "") + "</h3>"
      : "";
  let t =
    "<small>" +
    names[turn] +
    " · " +
    (mine() ? "Your turn" : "On turn") +
    "</small><h2>" +
    h +
    "</h2>";
  if (h === "Roll")
    t =
      "<h2>Roll for " +
      title(g.left[0]) +
      "</h2><p>" +
      g.last +
      "</p>" +
      (g.rolling.includes(p) && !g.rolls.includes(String(p))
        ? btn("roll", "Roll die", true)
        : "Waiting for rolls");
  else if (h === "Setup")
    t =
      "<h2>Hidden deployment</h2><p>" +
      g.last +
      "</p>" +
      (g.ready.includes(p)
        ? "Ready · Waiting for others"
        : reserve() +
          (a ? controls(i) : "") +
          '<div id="advanceTroops" ' +
          (pool ? "hidden" : "") +
          ">" +
          btn("ready", "Ready", true) +
          "</div>");
  else if (h === "Victory") t = "Campaign complete";
  else if (mine()) {
    if (h === "Deploy")
      t +=
        reserve() +
        (a ? controls(i) : "") +
        '<div id="advanceTroops" ' +
        (pool ? "hidden" : "") +
        ">" +
        btn("advance", "Begin attacks", true) +
        "</div>";
    if (h === "Attack") {
      const support = i == null ? null : availableAttackers(g, i);
      t +=
        btn("fortify", "Move to fortification", true) +
        a +
        (j != null
          ? Array.from({ length: Math.min(3, support) }, (_, x) =>
              btn("dice-" + (x + 1), "Roll " + (x + 1), true),
            ).join("") ||
            "<p>Choose another source with at least two troops.</p>"
          : "");
    }
    if (h === "Occupy")
      t +=
        (i == null ? controls(g.pair[1]) : a) +
        "<hr>" +
        btn("fortify", "Move to fortification", true);
    if (h === "Fortify")
      t +=
        (i == null
          ? ""
          : `<h3>${title(i)} (<span id="sourceCount">${g.a[i]}</span>)</h3>`) +
        (j == null ? "" : controls(j, i)) +
        "<hr>" +
        (g.canResumeAttack ? btn("resumeAttack", "Back to attacks") : "") +
        btn("end", "End turn", true);
  }
  const watching = watchedAttack();
  if (watching)
    t += `<h3 class="battlePath"><span style="--owner:${color(g.o[watching[0]])}">${title(watching[0])}</span> → <span style="--owner:${color(g.o[watching[1]])}">${title(watching[1])}</span></h3>`;
  if (dice && h !== "Fortify")
    t +=
      '<div class="results">' +
      dice
        .slice(0, 2)
        .map(
          (roll, x) =>
            '<div class="diceRow ' +
            (x ? "defense" : "attack") +
            '"><span>' +
            (x ? "Defense" : "Attack") +
            "</span>" +
            roll.map(die).join("") +
            "</div>",
        )
        .join("") +
      "</div>";
  $(".panel").innerHTML = t;
  updateControls();
}
function onBackdrop(e) {
  if (e.target !== dialog) return false;
  const box = dialog.getBoundingClientRect();
  return (
    e.clientX < box.left ||
    e.clientX >= box.right ||
    e.clientY < box.top ||
    e.clientY >= box.bottom
  );
}
let backdropPress = false;
dialog.addEventListener("pointerdown", (e) => {
  backdropPress = onBackdrop(e);
});
dialog.addEventListener("click", (e) => {
  if (backdropPress && onBackdrop(e)) {
    e.stopPropagation();
    dialog.close();
  }
  backdropPress = false;
});
function celebrate() {
  popup(
    `<div class="victory"><h2>${esc(g.names[g.turn])} Wins!</h2>${btn("new", "New game", true)}</div>`,
  );
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const sky = document.createElement("div");
  sky.className = "fireworks";
  sky.setAttribute("aria-hidden", "true");
  dialog.append(sky);
  const colors = ["#ffe495", "#76edff", "#ff9281", "#c1f879"];
  for (let burst = 0; burst < 6; burst++) {
    const x = [24, 76, 48, 16, 82, 56][burst],
      y = [30, 25, 14, 65, 68, 78][burst];
    for (let n = 0; n < 28; n++) {
      const spark = document.createElement("i");
      spark.style.cssText = `left:${x}%;top:${y}%;color:${colors[burst % 4]}`;
      sky.append(spark);
      const angle = (n * Math.PI) / 14,
        r = (0.08 + Math.random() * 0.12) * Math.min(innerWidth, innerHeight);
      spark.animate(
        [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const d = r * t * (2 - t);
          return {
            transform: `translate(${Math.cos(angle) * d}px,${Math.sin(angle) * d + 60 * t * t}px) scale(${1 - t * 0.7})`,
            opacity: 1 - t * t,
          };
        }),
        { duration: 1050, delay: burst * 230 },
      );
    }
  }
  setTimeout(() => sky.remove(), 2250);
}
function popup(html) {
  backdropPress = false;
  dialog.innerHTML = btn("close", "Close") + html;
  dialog.showModal();
}
function sidebar(focus = false, cursor = null) {
  const side = $(".sidebar");
  if (!side) return;
  const toggle = $('[data-op="chatOpen"]');
  toggle.setAttribute("aria-expanded", String(chat));
  toggle.setAttribute("aria-controls", "roomChat");
  if (side.closest(".grid")) {
    side.hidden = !chat;
    side.parentElement.classList.toggle("withChat", chat);
  }
  if (!$("#roomChat"))
    side.insertAdjacentHTML(
      "beforeend",
      `<section id="roomChat"><div class="row"><h2>Chat</h2>${btn("chatBack", "Close")}</div><div class="feed" role="log" aria-label="Room messages"></div><form id="chatForm"><input id="msg" maxlength="400" aria-label="Message the room" placeholder="Message the room" required autocomplete="off"><button class="hot">Send</button></form></section>`,
    );
  $("#roomChat").hidden = !chat;
  if (chat) {
    feed();
    const field = $("#msg");
    field.value = draft;
    if (focus) {
      field.focus({ preventScroll: true });
      if (cursor != null) field.setSelectionRange(cursor, cursor);
      if (cursor == null) side.scrollIntoView({ block: "nearest" });
    }
  }
}
function feed() {
  const f = $(".feed");
  if (!f || !chat) return;
  const self = g.names[g.p];
  const others = g.names.filter((n) => n !== self);
  const palette = ["#7dbaff", "#80d5a3", "#f4a0c7", "#bca7ff", "#7fd9e6"];
  const html =
    g.chat
      .map(
        ([n, m]) =>
          `<p class="chat-message${n === self ? " own-message" : ""}"><b style="color:${n === self ? "#ffcf42" : palette[others.indexOf(n)] || "#ddd"}">${esc(n)}</b><span>${esc(m)}</span></p>`,
      )
      .join("") || "<p>No messages yet.</p>";
  if (f._messages === html) return;
  f._messages = html;
  const follow = f.scrollHeight - f.scrollTop - f.clientHeight < 40;
  f.innerHTML = html;
  if (follow) f.scrollTop = f.scrollHeight;
}
function highlightBonus() {
  document.querySelectorAll(".bonusMarker").forEach((el) => el.remove());
  document
    .querySelectorAll(".bonusLand")
    .forEach((el) => el.classList.remove("bonusLand"));
  if (!mine() || g.phase !== "Deploy" || g.extra || !tradeValue(selected))
    return [];
  const owned = selected.filter(
    (x) => g.cards[g.p].includes(x) && g.o[x] === g.p,
  );
  if (!selected.every((x) => g.cards[g.p].includes(x))) return [];
  for (const x of owned) {
    $(`.land[data-x="${x}"]`).classList.add("bonusLand");
    $(`.node[data-x="${x}"]`).insertAdjacentHTML(
      "beforeend",
      `<g class="bonusMarker" pointer-events="none">
    <circle r="20" fill="none" stroke="#14222c" stroke-width="7"/>
    <circle r="20" fill="none" stroke="#c1f879" stroke-width="4"/>
    <rect x="-16" y="-40" width="32" height="21" rx="7" fill="#c1f879" stroke="#14222c" stroke-width="2"/>
    <text y="-24" font-size="15" font-weight="900" fill="#10212b">+2</text></g>`,
    );
  }
  return owned;
}
function cardFace(x) {
  return `<strong>${x >= 42 ? "Wild" : title(x)}</strong>${cardArt(x, sites)}<span>${x >= 42 ? "Any unit" : ["Infantry", "Cavalry", "Artillery"][x % 3]}</span>`;
}
function cards() {
  const tray = $(".hand"),
    hand = g.cards[g.p],
    redeem = mine() && g.phase === "Deploy";
  selected = redeem ? selected.filter((x) => hand.includes(x)) : [];
  const owned = highlightBonus();
  tray.hidden = !hand.length;
  if (!hand.length) return;
  const options = redeem ? tradeOptions(hand, selected) : new Set();
  tray.classList.toggle("trading", redeem);
  const bonus = tradeValue(selected);
  let action = "";
  if (redeem && bonus) {
    action = owned.length
      ? owned
          .map((x) =>
            btn(
              "trade-" + x,
              "Redeem +" + bonus + " · +2 on " + title(x),
              true,
            ),
          )
          .join("")
      : btn("trade-44", "Redeem +" + bonus, true);
  }
  const offset = tray.querySelector(".deck")?.scrollLeft ?? 0;
  tray.innerHTML = `<div class="row"><strong>My cards · ${hand.length}</strong><small>${redeem ? selected.length + " / 3 selected" : ""}</small></div>
 <div class="deck">${hand.map((x) => `<button class="gameCard" data-op="card-${x}" aria-pressed="${selected.includes(x)}" ${options.has(x) ? "" : "disabled"}>${cardFace(x)}</button>`).join("")}</div>
 <div class="redeem" aria-live="polite">${action}</div>
`;
  tray.querySelector(".deck").scrollLeft = offset;
}
document.addEventListener("keydown", (e) => {
  if (e.repeat && e.key === "Enter" && e.target.closest('[data-op="more"]')) {
    e.preventDefault();
    return;
  }
  if (e.key !== "Escape" || e.isComposing) return;
  e.preventDefault();
  releaseStep();
  if (dialog.open) dialog.close();
  tip.hidden = true;
  $("output").hidden = true;
  document.activeElement?.blur();
  window.getSelection()?.removeAllRanges();
  i = j = undefined;
  selected = [];
  chat = false;
  sidebar();
  if ($(".map")) {
    scroll = [$(".map").scrollLeft, $(".map").scrollTop];
    board();
    panel();
    cards();
  }
});
let chatQueue = Promise.resolve(),
  sendingChat,
  rolling = false;
async function rollAttack(k) {
  if (rolling || i == null || j == null) return;
  const from = i,
    to = j,
    room = code,
    player = g.p,
    round = g.round;
  rolling = true;
  try {
    if (sendingChat) await sendingChat;
    if (
      room !== code ||
      !g ||
      player !== g.p ||
      round !== g.round ||
      !mine() ||
      from !== i ||
      to !== j ||
      !["Attack", "Occupy"].includes(g.phase)
    )
      return;
    if (busy && !saving)
      return flash("Please wait for the current action to finish.");
    await request("attack", { i: from, j: to, k });
  } finally {
    rolling = false;
  }
}
function submitChat(field) {
  const message = field.value;
  if (!message.trim()) return;
  const room = code,
    player = g.names[g.p],
    account = who;
  const sameRoom = () =>
    code === room && account === who && g?.names[g.p] === player;
  // Clear synchronously. A response must never clear a newer draft.
  draft = field.value = "";
  chatQueue = chatQueue.then(async () => {
    while (sameRoom() && (busy || saving))
      await new Promise((resolve) => setTimeout(resolve, 50));
    if (!sameRoom()) return;
    sendingChat = request("chat", { message });
    const sent = await sendingChat;
    sendingChat = null;
    if (!sent && sameRoom() && !draft) {
      draft = message;
      if ($("#msg")) $("#msg").value = draft;
    }
  });
}
document.onsubmit = (e) => {
  e.preventDefault();
  if (e.target.id === "auth") emailLogin();
  else if (e.target.id === "chatForm") submitChat($("#msg"));
};
document.onclick = (e) => {
  let op = e.target.closest("[data-op]")?.dataset.op;
  if (!op) {
    if (
      !e.target.closest(
        ".map,button,input,textarea,select,label,a,dialog,[contenteditable]",
      )
    )
      clearSelection();
    return;
  }
  let [act, num] = op.split("-"),
    x = +num,
    k = 0;
  if (op === "test" && canTest)
    return popup(
      "<h2>Test Game</h2><p>You control every player. Turns switch automatically. This game saves separately.</p>" +
        (testRev == null
          ? ""
          : "<p>Choosing a player count replaces your saved test game.</p>") +
        [2, 3, 4, 5, 6]
          .map((n) => btn("simulate-" + n, n + " players"))
          .join(" "),
    );
  if (op === "resumeTest") return request("sync", { code: "TEST" });
  if (act === "simulate") {
    dialog.close();
    return request("testStart", { count: x, replaceRev: testRev });
  }
  if (op === "switchSeat")
    return popup(
      "<h2>Switch player</h2>" +
        g.names.map((n, p) => btn("seat-" + p, n, p === g.p)).join(" "),
    );
  if (act === "seat") {
    dialog.close();
    return request("seat", { i: x });
  }
  if (act === "open") return request("sync", { code: num });
  if (op === "home") {
    prev = "";
    return request("sync", { code: null });
  }
  if (op === "join")
    return request(op, { code: $("#code").value.trim().toUpperCase() });
  if (op === "copy")
    return navigator.clipboard.writeText(code).then(() => flash("Code copied"));
  if (op === "share" || op === "invite")
    return shareMenu(op === "invite" ? code : null);
  if (op === "close") return dialog.close();
  if (
    op === "advance" &&
    g.phase === "Deploy" &&
    tradeOptions(g.cards[g.p], []).size
  ) {
    return popup(
      "<h2>Begin attacks without redeeming cards?</h2><p>You have a valid set. If you begin attacks now, you’ll have to wait until your next turn to redeem it.</p>" +
        '<div class="row">' +
        btn("reviewCards", "Back to cards", true) +
        btn("skipCards", "Begin attacks anyway") +
        "</div>",
    );
  }
  if (op === "reviewCards") {
    dialog.close();
    $(".hand").scrollIntoView({ block: "nearest" });
    return;
  }
  if (op === "skipCards") {
    dialog.close();
    if (g.phase === "Deploy" && mine() && !g.pool) return request("advance");
    return;
  }
  if (op === "rules")
    return popup(
      "<h2>World command</h2><p>Control all 42 sites. Shared borders and dotted sea routes allow attacks. Deploy only new reinforcements. Attack using only armies in the attacking territory. Roll up to three dice, one per available attacker. Higher rolls win pairwise, defender wins ties. Leave one troop behind. After conquest, move one or more surviving troops into the new territory, regardless of the dice rolled. Fortify once per turn from one territory to another along a friendly route. Adjust the amount with + and − until you end your turn. Capture at least once to draw one card at turn end if available.</p><p>Deploy at least 3 or one per 3 sites rounded down. Whole regions add troops.</p>" +
        zones
          .map(
            (z, i) =>
              z +
              " +" +
              bonus[i] +
              "<p>" +
              sites
                .filter((s) => s[3] === i)
                .map((s) => s[0])
                .join(", ") +
              "</p>",
          )
          .join(""),
    );
  if (op === "chatOpen" || op === "chatBack") {
    chat = !chat;
    sidebar(chat);
    return;
  }
  if (op === "new")
    return popup(
      "<h2>Start another game?</h2>" +
        (g.phase === "Victory" || g.o.includes(g.p)
          ? btn("vote", "Approve", true) + btn("cancel", "Decline")
          : "Spectating"),
    );

  if (act === "card") {
    if (
      !mine() ||
      g.phase !== "Deploy" ||
      !tradeOptions(g.cards[g.p], selected).has(x)
    )
      return;
    selected = selected.includes(x)
      ? selected.filter((a) => a !== x)
      : [...selected, x];
    return cards();
  }
  if (act === "trade") {
    return request("trade", { i: x, c: selected });
  }
  if (op === "vote" || op === "cancel") dialog.close();

  if (op === "more" || op === "less") {
    if (e.detail === 0) step(e.target.closest("button"));
    return;
  }
  if (op === "fortify") return fortify();
  if (op === "plus" || op === "minus" || op === "fit")
    return scale(op === "fit" ? 0 : op === "plus" ? 1.35 : 1 / 1.35);
  if (act === "dice") return rollAttack(x);

  request(op, { i, j, k });
};
document.onpointerdown = (e) => {
  let el = e.target.closest("[data-p]");
  if (!el || ["Roll", "Setup"].includes(g.phase)) return;
  let p = +el.dataset.p;
  const matches = tradeOptions(g.cards[p], []);
  tip.innerHTML =
    "<h2>" +
    g.names[p] +
    "</h2>" +
    g.o.filter((x) => x === p).length +
    " territories · " +
    g.a.reduce((a, v, i) => a + (g.o[i] === p ? Math.max(0, v - 1) : 0), 0) +
    " armies<small>" +
    g.cards[p].length +
    " cards</small>" +
    `<div class="deck">${g.cards[p].map((x) => `<div class="gameCard${matches.has(x) ? " inSet" : ""}">${cardFace(x)}</div>`).join("")}</div>`;
  tip.hidden = false;
};
document.onpointerup =
  document.onpointercancel =
  window.onblur =
    () => (tip.hidden = true);
document.oncontextmenu = (e) => {
  if (e.target.closest(".player,.troop-editor button")) e.preventDefault();
};
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  onAuthStateChanged,
  signOut,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js";
const auth = getAuth(initializeApp(firebaseConfig, "meridian"));
let pending = false;
const appUrl = "https://mickhodgson95.github.io/meridian-game/";
const roomUrl = (room) => (room ? appUrl + "?invite=" + room : appUrl);
const inviteParam = new URLSearchParams(location.search)
  .get("invite")
  ?.toUpperCase();
let invite = /^[A-F0-9]{10}$/.test(inviteParam || "") ? inviteParam : null;
async function shareMenu(room) {
  const url = roomUrl(room),
    title = room ? "Join my Risk game" : "Play Risk";
  popup(`<h2>${room ? "Invite players" : "Share Risk"}</h2>
 ${room ? `<p>Room <b>${room}</b> · Anyone with this link can join while the lobby is open.</p>` : ""}
 <div id="qr" style="text-align:center"></div>
 <input id="shareUrl" aria-label="Share link" readonly style="width:100%;margin:12px 0" value="${url}">
 <div class="row"><button id="copyLink">Copy link</button>
 ${navigator.share ? '<button id="nativeShare" class="hot">Share…</button>' : ""}
 <a style="color:var(--lime)" href="mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}">Email</a>
 <a style="color:var(--lime)" href="sms:?body=${encodeURIComponent(url)}">Text</a></div>
 <div id="shareStatus" role="status"></div>`);
  const field = $("#shareUrl"),
    status = $("#shareStatus"),
    qr = $("#qr");
  field.onclick = () => field.select();
  $("#copyLink").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = "Link copied.";
    } catch {
      field.select();
      status.textContent = "Copy the selected link.";
    }
  };
  if ($("#nativeShare"))
    $("#nativeShare").onclick = async () => {
      try {
        await navigator.share({ title, text: title, url });
      } catch (err) {
        if (err.name !== "AbortError")
          status.textContent = "Use Copy link to share.";
      }
    };
  try {
    const { default: makeQR } = await import("./qr.js");
    const matrix = makeQR(0, "M");
    matrix.addData(url);
    matrix.make();
    qr.innerHTML = matrix.createSvgTag(5, 20);
    qr.firstChild.style = "max-width:100%;height:auto";
  } catch {
    qr.textContent = "QR code unavailable. Use the link below.";
  }
}
const emailKey = "meridian.email";
let link = isSignInWithEmailLink(auth, location.href) ? location.href : null;
if (link) history.replaceState(null, "", location.pathname);
async function emailLogin() {
  const button = $("#auth button"),
    msg = $("#notice");
  button.disabled = true;
  try {
    if (pending) {
      await request("profile", { name: $("#user").value });
      return;
    }
    const email = $("#email").value.trim();
    if (link) {
      const currentLink = link;
      link = null;
      try {
        await signInWithEmailLink(auth, email, currentLink);
      } catch (error) {
        link = currentLink;
        throw error;
      }
      localStorage.removeItem(emailKey);
      return;
    }
    await sendSignInLinkToEmail(auth, email, {
      url: roomUrl(invite),
      handleCodeInApp: true,
    });
    localStorage.setItem(emailKey, email);
    msg.textContent =
      "Check your inbox. Open the link on this device to stay signed in.";
  } catch (e) {
    msg.textContent =
      e.code === "auth/quota-exceeded"
        ? "Daily email limit reached. Please try tomorrow."
        : link
          ? "Check the email address or reload to request a fresh link."
          : "Could not send the link. Please try again later.";
  } finally {
    button.disabled = false;
  }
}
async function start() {
  await setPersistence(auth, browserLocalPersistence);
  await auth.authStateReady();
  if (link) {
    const email = localStorage.getItem(emailKey);
    if (email) {
      try {
        await signInWithEmailLink(auth, email, link);
        link = null;
        localStorage.removeItem(emailKey);
      } catch {
        localStorage.removeItem(emailKey);
      }
    }
    if (link) {
      render();
      $("#auth button").textContent = "Finish sign-in";
      $("#notice").textContent =
        "Enter the email address that received this link. Reload to request a new link.";
    }
  }
  onAuthStateChanged(auth, (user) => {
    if (link) return;
    link = null;
    chat = false;
    busy = false;
    version++;
    prev = "";
    pending = false;
    edits = [];
    draft = "";
    who = g = code = undefined;
    dialog.close();
    tip.hidden = true;
    if (user) request();
    else render();
  });
}
start().catch(() => {
  render();
  $("#notice").textContent = "Enable browser storage and reload to sign in.";
});
