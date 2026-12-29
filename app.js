import { sites, near, zones, bonus } from "./map.js";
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
      : ["#c2f27c", "#ff876f", "#67caff", "#d0a3ff", "#ffc05c", "#57efce"][
          g.colors[p]
        ],
  title = (x) => sites[x]?.[0],
  card = (x) =>
    x >= 42
      ? "★ Wild"
      : ["Infantry", "Cavalry", "Artillery"][x % 3] + " · " + title(x),
  mine = () => g.turn === g.p;
function flash(t) {
  let o = $("output");
  o.textContent = t;
  o.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (o.hidden = true), 3500);
}
async function request(op = "sync", data = {}) {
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
      draft = "";
      $("#msg").value = "";
    }
    let signature = JSON.stringify(v);
    if (op === "sync" && signature === prev) return;
    let old = g,
      oldCode = code;
    if (v.rooms) {
      canTest = v.canTest;
      testRev = v.testRev;
    }
    ({ who, code, g, rooms } = v);
    if (oldCode !== code) {
      if ($(".map")) $(".map").remove();
      zoom = innerWidth < 700 ? 2.5 : 1;
      scroll = [0, 0];
      chat = false;
      dialog.close();
      draft = "";
    }
    if (
      old?.p !== g?.p ||
      old?.phase !== g?.phase ||
      old?.round !== g?.round ||
      oldCode !== code
    ) {
      i = j = undefined;
      selected = [];
      if (!chat) dialog.close();
    }
    if (op === "move" || op === "place") i = j = undefined;
    if (!g || !old || oldCode !== code || g.rev !== old.rev) render();
    if (chat) feed();
    prev = signature;
  } catch (e) {
    if (id !== version) return;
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
  if ($(".map")) scroll = [$(".map").scrollLeft, $(".map").scrollTop];
  main.innerHTML = `<header><img src="./192.png"><strong>RISK</strong><nav>${who ? (g ? btn("home", "My games") + btn("chatOpen", "Group chat") + btn("rules", "Rules") : who + btn("logout", "Sign out")) : ""}</nav></header>`;
  if (!who) {
    main.innerHTML += `<div class=hero><div class=globe><small>World command &nbsp; / &nbsp; 02–06 players</small><h1>Take the map.<br>Hold the world.</h1></div><section><small>Command access</small><h2>Online multiplayer</h2><form id=auth>${pending ? '<label for=user>Choose your player name</label><input id=user required maxlength=18 minlength=3 placeholder="3–18 letters, digits, _ or -"><button class=hot>Start playing</button>' : '<label for=email>Email address</label><input id=email type=email autocomplete=email placeholder="you@example.com" required><button class=hot>Email me a sign-in link</button>'}</form>${pending ? btn("logout", "Sign out") : ""}<p id=notice role=status>${pending ? "Other players see this name. Your email stays private." : "New or returning player? Use the same email on any device. No password needed."}</p></section></div>`;
    return;
  }
  if (!g) {
    main.innerHTML += `<div class=hero><div class=globe><small>Command centre / ${who}</small><h1>My games</h1>${btn("create", "＋ Create game", true)} ${canTest ? btn("test", "Test Game") + (testRev != null ? " " + btn("resumeTest", "Resume test") : "") : ""}</div><section><h2>Join a game</h2><div class=row><input id=code placeholder="Room code" maxlength=10>${btn("join", "Join")}</div><small>Saved rooms · ${rooms.length}</small>${rooms.map((r) => btn("open-" + r.code, (r.mine ? "<span class=dot></span>" : "") + r.code + " · " + r.phase + "<small>" + r.names.join(", ") + "</small>").replace('class=""', 'class="room"')).join("") || "<p>Your games will appear here.</p>"}</section></div>`;
    return;
  }
  let { names, phase: h, p, turn, ready, rev } = g;
  main.innerHTML += `<div class=row>${code === "TEST" ? "<small>Test · Playing as " + names[p] + "</small>" + btn("switchSeat", "Switch player") : "<small>Room " + code + " / Game " + (g.round + 1) + "</small>" + btn("copy", "Copy code")}<div class=right></div>${h === "Lobby" ? "" : btn("cards", "Cards · " + g.cards[p].length) + btn("new", "New game" + (g.votes.length ? " · " + g.votes.length : ""))}</div>`;
  if (h === "Lobby") {
    main.innerHTML += `<div class=hero><div class=globe><small>Invite with code</small><h1>${code}</h1></div><section><h2>Lobby · ${names.length}/6</h2>${names.map((n, x) => "<p>" + n + (x ? "" : " · Host") + "</p>").join("")}${p ? "Waiting for the host" : names.length > 1 ? btn("start", "Assign territories", true) : "Waiting for another player"}</section></div>`;
    return;
  }
  let active = !["Roll", "Setup", "Victory"].includes(h);
  main.innerHTML += `<div class="row bar">${names.map((n, x) => `<button class=player data-p="${x}" style="--c:${color(x)}">${active && turn === x && mine() ? "<span class=dot></span>" : ""}${n}${x === p ? " (you)" : ""} ${h === "Setup" ? (ready.includes(x) ? "✓" : "…") : active && !g.o.includes(x) ? " · out" : turn === x ? "◀" : ""}</button>`).join("")}</div>
${h === "Victory" ? "<section class=globe><small>World secured</small><h1>" + names[turn] + " wins</h1>" + btn("new", "New game", true) + "</section>" : ""}
<div class=grid><div><div class=map></div><div class="row tools">${btn("minus", "−") + btn("fit", "Fit") + btn("plus", "＋")}<small>Drag to pan · Hold a name for intel</small></div></div><section class=panel></section></div>`;
  board();
  panel();
}
function board() {
  const xy = (x) => [
      600 + (sites[x][1] * 10) / 3,
      300 - (sites[x][2] * 10) / 3,
    ],
    m = $(".map");
  m.innerHTML = `<svg width="${zoom * 100}%" viewBox="0 0 1200 500"><image href="./atlas.svg" width="1200" height="500"/>${sites
    .map((s, x) =>
      s
        .slice(4)
        .map((y) => {
          let [a, b] = xy(x),
            [c, d] = xy(y);
          return `<path d="${x === 0 && y === 32 ? "M" + a + " " + b + "H0M" + c + " " + d + "H1200" : "M" + a + " " + b + "L" + c + " " + d}" stroke="${[x, y].includes(i) ? "#efffaa" : "#91a9ae"}" stroke-dasharray="5 4" stroke-width="2"/>`;
        })
        .join(""),
    )
    .join("")}
${sites.map((s, x) => `<g class=node data-x="${x}" transform="translate(${xy(x)})"><circle r="16" fill="${color(g.o[x])}" stroke="${[i, j].includes(x) ? "white" : "#09151d"}" stroke-width="3"/><text y="5" text-anchor="middle" font-size="15" font-weight="800">${g.a[x] ?? "?"}</text><text y="29" fill="white" stroke="#09151d" paint-order="stroke" stroke-width="3" font-size="12" text-anchor="middle">${s[0]}</text></g>`).join("")}</svg>`;
  m.scrollTo(...scroll);
  m.onwheel = (e) => {
    e.preventDefault();
    scale(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.offsetX, e.offsetY, e);
  };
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
    if (
      start &&
      start[4] &&
      Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 7
    )
      pick(+start[4].dataset.x);
    start = null;
  };
}
function scale(f, x, y, e) {
  let m = $(".map"),
    r = m.getBoundingClientRect();
  x = e ? e.clientX - r.left : m.clientWidth / 2;
  y = e ? e.clientY - r.top : m.clientHeight / 2;
  let z = Math.min(6, Math.max(1, zoom * f));
  scroll = [
    ((m.scrollLeft + x) * z) / zoom - x,
    ((m.scrollTop + y) * z) / zoom - y,
  ];
  zoom = z;
  board();
}
function pick(x) {
  let own = g.o[x] === g.p;
  if (g.phase === "Fortify" && own && i != null && i !== x && j == null) j = x;
  else if (g.phase === "Attack" && !own && i != null && near[i].includes(x))
    j = x;
  else {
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
  let { phase: h, p, turn, names, pool, dice } = g;
  let amount = (max, val = 1) =>
    `<input aria-label="Armies" type=number id=k min=0 max=${max} value=${val}>` +
    btn("max", "Max");
  let a =
    i != null
      ? "<h3>" + title(i) + (j != null ? " → " + title(j) : "") + "</h3>"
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
        : "<p>" +
          pool +
          " remaining. Select your territories to adjust troops.</p>" +
          a +
          (a
            ? amount(Math.max(pool, g.a[i] - 1)) +
              btn("place", "Add") +
              btn("remove", "Remove")
            : "") +
          (!pool ? btn("ready", "Ready", true) : ""));
  else if (h === "Victory") t = "Campaign complete";
  else if (mine()) {
    if (h === "Deploy")
      t +=
        "<p>Place " +
        pool +
        " troops. Trade sets via Cards.</p>" +
        a +
        (pool
          ? a
            ? amount(pool) + btn("place", "Place", true)
            : "Choose a friendly territory"
          : btn("advance", "Begin attacks", true));
    if (h === "Attack")
      t +=
        "<p>Select your source, then a linked opponent. Defense rolls automatically.</p>" +
        a +
        (j != null
          ? Array.from({ length: Math.min(3, g.a[i] - 1) }, (_, x) =>
              btn("dice-" + (x + 1), "Roll " + (x + 1), true),
            ).join("") || "Need more troops"
          : "") +
        "<hr>" +
        btn("advance", "Finish attacks");
    if (h === "Occupy")
      t +=
        "<p>One troop moved into " +
        title(g.pair[1]) +
        ". Add more?</p>" +
        amount(g.a[g.pair[0]] - 1, 0) +
        btn("move", "Confirm", true);
    if (h === "Fortify")
      t +=
        "<p>Choose two connected friendly territories. Repeat as needed.</p>" +
        a +
        (j != null ? amount(g.a[i] - 1) + btn("move", "Move") : "") +
        "<hr>" +
        btn("end", "End turn", true);
  }
  if (dice)
    t +=
      "<small>" +
      title(dice[2]) +
      " → " +
      title(dice[3]) +
      "</small>" +
      dice
        .slice(0, 2)
        .map(
          (d, x) =>
            (x ? "Defense" : "Attack") +
            ' <b style="font-size:24px">' +
            d.map((v) => String.fromCodePoint(9855 + v)).join(" ") +
            "</b>",
        )
        .join("<br>");
  $(".panel").innerHTML = t;
}
function popup(html) {
  dialog.innerHTML = btn("close", "Close") + html;
  dialog.showModal();
}
function feed() {
  let f = $(".feed");
  if (f) {
    f.innerHTML = g.chat
      .map(([n, m]) => "<div><b>" + n + "</b> " + esc(m) + "</div>")
      .join("");
    f.scrollTop = f.scrollHeight;
  }
}
function cards() {
  let owned = selected.filter((x) => g.o[x] === g.p);
  popup(
    "<h2>My cards</h2><p>Infantry 4 · Cavalry 6 · Artillery 8 · Mixed 10. Select three during deployment. Wilds fill any slot.</p>" +
      g.cards[g.p]
        .map((x) =>
          btn(
            "card-" + x,
            (selected.includes(x) ? "✓ " : "") + card(x),
            selected.includes(x),
          ),
        )
        .join(" ") +
      (mine() && g.phase === "Deploy" && selected.length === 3
        ? "<hr>" +
          (owned.length && !g.extra
            ? owned
                .map((x) => btn("trade-" + x, "Trade +2 on " + title(x), true))
                .join("")
            : btn("trade-44", "Trade", true))
        : ""),
  );
}
dialog.onclose = () => (chat = false);
document.onsubmit = (e) => {
  e.preventDefault();
  if (e.target.id === "auth") emailLogin();
  else request("chat", { message: $("#msg").value });
};
document.onclick = (e) => {
  let op = e.target.closest("[data-op]")?.dataset.op;
  if (!op) return;
  let [act, num] = op.split("-"),
    x = +num,
    k = Number($("#k")?.value);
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
      "<h2>World command</h2><p>Control all 42 sites. Lines show attack routes, including Alaska to Siberia across the map edge. Higher rolls win pairwise, defender wins ties. Leave one troop behind. Capture at least once to draw one card at turn end if available.</p><p>Deploy at least 3 or one per 3 sites rounded down. Whole regions add troops.</p>" +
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
  if (op === "chatOpen") {
    chat = true;
    popup(
      '<h2>Group chat</h2><div class=feed></div><form><input id=msg maxlength=400 placeholder="Message the room" required><button class=hot>Send</button></form>',
    );
    feed();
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
  if (op === "cards") {
    selected = [];
    return cards();
  }
  if (act === "card") {
    selected = selected.includes(x)
      ? selected.filter((a) => a !== x)
      : [...selected.slice(-2), x];
    return cards();
  }
  if (act === "trade") {
    dialog.close();
    return request("trade", { i: x, c: selected });
  }
  if (op === "vote" || op === "cancel") dialog.close();
  if (op === "max") return ($("#k").value = $("#k").max);
  if (op === "plus" || op === "minus" || op === "fit")
    return scale(op === "fit" ? 0 : op === "plus" ? 1.35 : 1 / 1.35);
  if (act === "dice") return request("attack", { i, j, k: x });
  if (op === "remove") return request("place", { i, k: -k });
  request(op, { i, j, k });
};
document.onpointerdown = (e) => {
  let el = e.target.closest("[data-p]");
  if (!el || ["Roll", "Setup"].includes(g.phase)) return;
  let p = +el.dataset.p;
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
    g.cards[p].map(card).join("<br>");
  tip.hidden = false;
};
document.onpointerup =
  document.onpointercancel =
  window.onblur =
    () => (tip.hidden = true);
document.oncontextmenu = (e) => {
  if (e.target.closest(".player")) e.preventDefault();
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
