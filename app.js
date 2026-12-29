import { tradeValue, tradeOptions } from "./cards.js";
import { adjust, limits, attackSupport } from "./troops.js?v=hand-1";
import { drawBoard, cardArt } from "./board.js?v=attack-view-1";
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
          g.colors[p]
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
let source,
  edits = [],
  saving = null;
function flush() {
  if (saving) return saving;
  saving = (async () => {
    while (edits.length) await request("adjust", { c: edits.splice(0, 64) });
  })().finally(() => (saving = null));
  return saving;
}
function reserve() {
  return `<div class="reserves" style="color:${color(g.p)}">
 <svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
 <g id="reserve-piece" fill="currentColor">
 <path d="M2 53v-3l2-1h16l2 1v3zM6 48l2-3 1-13-3-1 2-10-2-2-1-4 2-1 2 3 1-4 2-1v-1l-2-2-1-5 7-1 1 5-1 1-1 3 3 3 1 9-2 1 2 7-3 1 1 12 3 2v1h-6l-2-14-1 14z"/>
 <path d="M8 5Q3 -1 8 0l3 5zM7 9h10v1H7zM18 13h3l1 2v9h-3zM2 0l2 8 4 26-2 1L2 9z"/>
 <path d="M9 15l7 12M9 26h8" fill="none" stroke="#10212b" stroke-width="1.1"/></g>
 </defs></svg>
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
    remaining.innerHTML =
      '<svg class="soldier" aria-hidden="true" viewBox="0 0 24 54"><use href="#reserve-piece"/></svg>'.repeat(
        g.pool,
      );
  }
  const field = $("#total");
  if (!field) return;
  const x = +field.dataset.id,
    partner = field.dataset.partner === "" ? null : +field.dataset.partner;
  const r = limits(g, g.p, x, true, partner, near);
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
    if (v.error) throw Error(v.error);
    if (op === "chat") {
      if (draft === data.message) {
        draft = "";
        if ($("#msg")) $("#msg").value = "";
      }
    }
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
    // Keep the next battle selected when the server confirms occupation.
    const nextBattle =
      op === "move" &&
      old?.phase === "Occupy" &&
      g?.phase === "Attack" &&
      oldCode === code &&
      old.round === g.round &&
      old.p === g.p &&
      mine() &&
      i != null &&
      g.o[i] === g.p;
    if (
      old?.p !== g?.p ||
      old?.phase !== g?.phase ||
      old?.round !== g?.round ||
      oldCode !== code
    ) {
      source = undefined;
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
setInterval(() => {
  if (who && !busy && !document.hidden) request();
}, 2200);
function render() {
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
  main.innerHTML = `<header><img src="./192.png"><strong>RISK</strong>${roomInfo}<nav>${who ? (g ? btn("home", "My games") + newGame + btn("chatOpen", "Chat") + btn("rules", "Rules") : who + btn("logout", "Sign out")) : ""}</nav></header>`;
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
    main.innerHTML += `<div class=hero><div class=globe><small>Invite with code</small><h1>${code}</h1></div><div class="sidebar"><section class="gameTools"><h2>Lobby · ${names.length}/6</h2>${names.map((n, x) => "<p>" + n + (x ? "" : " · Host") + "</p>").join("")}${p ? "Waiting for the host" : names.length > 1 ? btn("start", "Assign territories", true) : "Waiting for another player"}</section></div></div>`;
    sidebar(focusChat, cursor);
    return;
  }
  let active = !["Roll", "Setup", "Victory"].includes(h);
  const players = `<div class="row bar">${names.map((n, x) => `<button class=player data-p="${x}" style="--c:${color(x)}">${active && turn === x && mine() ? "<span class=dot></span>" : ""}${n}${x === p ? " (you)" : ""} ${h === "Setup" ? (ready.includes(x) ? "✓" : "…") : active && !g.o.includes(x) ? " · out" : turn === x ? "◀" : ""}</button>`).join("")}</div> `;
  main.innerHTML += `
<div class=grid><div class="gameTools">${players}<section class=panel></section><section class=hand></section></div><div class=boardArea><div class=map></div><div class="row tools">${btn("minus", "−") + btn("fit", "Fit") + btn("plus", "＋")}<small>Drag to pan · Hold a name for intel</small></div></div><div class="sidebar"></div></div>`;
  board();
  panel();
  cards();
  sidebar(focusChat, cursor);
}
const mobileZoom = matchMedia("(pointer: coarse)");
mobileZoom.addEventListener("change", () => {
  zoom = 1;
  scroll = [0, 0];
  if ($(".map")) board();
});
function board() {
  const m = $(".map");
  const attacking = i != null && (g.phase === "Attack" || g.phase === "Occupy");
  const targets = attacking
    ? new Set(
        mine() && attackSupport(g, i, true, near).available > 0
          ? near[i].filter((x) => g.o[x] !== g.p && (j == null || x === j))
          : [],
      )
    : null;
  m.innerHTML = drawBoard(sites, g, color, i, j, zoom, targets);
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
      start[4] ? pick(+start[4].dataset.x) : clearBattle();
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
function clearBattle() {
  if (i == null || !["Attack", "Occupy"].includes(g?.phase)) return;
  i = j = undefined;
  board();
  panel();
  $("output").hidden = true;
}
function pick(x) {
  let own = g.o[x] === g.p;
  if (g.phase === "Fortify" && source != null) {
    try {
      limits(g, g.p, x, false, source, near);
    } catch {
      source = undefined;
    }
  }
  const occupying = g.phase === "Occupy" && mine();
  if (
    (g.phase === "Attack" || occupying) &&
    !own &&
    i != null &&
    near[i].includes(x)
  ) {
    j = x;
    if (occupying) request("move", { k: 0 });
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
      const support = i == null ? null : attackSupport(g, i, true, near);
      t +=
        a +
        (j != null
          ? Array.from({ length: Math.min(3, support.available) }, (_, x) =>
              btn("dice-" + (x + 1), "Roll " + (x + 1), true),
            ).join("") ||
            "<p>Choose another source with at least two troops.</p>"
          : "") +
        "<hr>" +
        btn("fortify", "Move to fortification", true);
    }
    if (h === "Occupy")
      t +=
        (i == null ? controls(g.pair[1]) : a) +
        "<hr>" +
        btn("fortify", "Move to fortification", true);
    if (h === "Fortify")
      t +=
        (source != null && i == null
          ? "<p>Source · " +
            count(source) +
            ". Select a connected destination.</p>" +
            btn("clearSource", "Cancel source selection")
          : "") +
        "<p>Select a territory to adjust its troops. To transfer from a specific territory, select it as your source first.</p>" +
        (i == null
          ? ""
          : (source != null ? "<p>Source · " + title(source) + "</p>" : "") +
            controls(i, source) +
            (source != null
              ? btn("clearSource", "Cancel source selection")
              : btn("setSource", "Use as source"))) +
        "<hr>" +
        btn("end", "End turn", true);
  }
  if (dice)
    t +=
      '<div class="results"><small>Last roll · ' +
      title(dice[2]) +
      " → " +
      title(dice[3]) +
      "</small>" +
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
  const html =
    g.chat
      .map(([n, m]) => "<div><b>" + esc(n) + "</b> " + esc(m) + "</div>")
      .join("") || "<p>No messages yet.</p>";
  if (f.innerHTML === html) return;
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
  source = i = j = undefined;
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
document.onsubmit = (e) => {
  e.preventDefault();
  if (e.target.id === "auth") emailLogin();
  else request("chat", { message: $("#msg").value });
};
document.onclick = (e) => {
  let op = e.target.closest("[data-op]")?.dataset.op;
  if (!op) {
    if (
      !e.target.closest(
        ".map,button,input,textarea,select,label,a,dialog,[contenteditable]",
      )
    )
      clearBattle();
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
  if (op === "close") return dialog.close();
  if (op === "rules")
    return popup(
      "<h2>World command</h2><p>Control all 42 sites. Shared borders and dotted sea routes allow attacks. Select a territory to see its links, including Alaska to Kamchatka across the map edge. Higher rolls win pairwise, defender wins ties. Leave one troop behind. Capture at least once to draw one card at turn end if available.</p><p>Deploy at least 3 or one per 3 sites rounded down. Whole regions add troops.</p>" +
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
      "<h2>Start another game?</h2><p>Everyone still playing must agree. After victory all players vote. A new game replaces this board.</p><p>Approved by " +
        (g.votes.map((x) => g.names[x]).join(", ") || "nobody yet") +
        "</p>" +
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
  if (op === "setSource" || op === "clearSource") {
    source = op === "setSource" ? i : undefined;
    if (source != null) i = undefined;
    panel();
    board();
    return;
  }
  if (op === "plus" || op === "minus" || op === "fit")
    return scale(op === "fit" ? 0 : op === "plus" ? 1.35 : 1 / 1.35);
  if (act === "dice") return request("attack", { i, j, k: x, auto: true });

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
    g.a.reduce((a, v, i) => a + (g.o[i] === p ? v : 0), 0) +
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
      url: "https://mickhodgson95.github.io/meridian-game/",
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
