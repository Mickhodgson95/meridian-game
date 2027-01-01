function connected(g, i, near, own) {
  const distance = new Map([[i, 0]]);
  for (const [x, d] of distance)
    for (const y of near[x])
      if (own(y) && !distance.has(y)) distance.set(y, d + 1);
  return [...distance.keys()]
    .slice(1)
    .sort(
      (a, b) => distance.get(a) - distance.get(b) || g.a[b] - g.a[a] || a - b,
    );
}
export function availableAttackers(g, i) {
  return g.a[i] - 1;
}

// Shared by the optimistic board and the authoritative game engine.
export function limits(g, p, i, auto, partner, near) {
  const h = g.phase,
    setup = h === "Setup",
    deploy = h === "Deploy",
    occupy = h === "Occupy";
  const own = (x) =>
    Number.isInteger(x) && x >= 0 && x < near.length && g.o[x] === p;
  if (
    !own(i) ||
    !(setup
      ? !g.ready.includes(p)
      : g.turn === p && (deploy || occupy || h === "Fortify"))
  )
    throw Error("Troop adjustment unavailable");
  let sources = [];
  if (occupy) {
    if (i !== g.pair[1]) throw Error("Select the conquered territory");
    sources = [g.pair[0]];
  } else if (partner != null) {
    if (
      h !== "Fortify" ||
      partner === i ||
      !connected(g, i, near, own).includes(partner)
    )
      throw Error("No friendly route");
    sources = [partner];
    if (g.fort && (g.fort.from !== partner || g.fort.to !== i))
      throw Error("Only one fortification per turn");
  } else if (h === "Fortify") throw Error("Choose a source");
  else if (setup && auto === true) {
    sources = connected(g, i, near, own);
  }
  const pool = setup || deploy ? g.pool : 0;
  const refund = setup ? g.a[i] - 1 : deploy ? (g.placed?.[i] ?? 0) : 0;
  const min =
    h === "Fortify"
      ? (g.fort?.base ?? g.a[i])
      : setup || sources.length
        ? 1
        : g.a[i] - refund;
  const max = g.a[i] + pool + sources.reduce((n, x) => n + g.a[x] - 1, 0);
  return { min, max, pool, sources, refund };
}
export function adjust(g, p, { i, total, auto, partner }, near) {
  const { min, max, pool, sources, refund } = limits(
    g,
    p,
    i,
    auto,
    partner,
    near,
  );
  if (!Number.isSafeInteger(total) || total < min || total > max)
    throw Error("Troop total outside available range");
  let delta = total - g.a[i];
  if (g.phase === "Fortify" && delta) {
    g.fort ??= { from: partner, to: i, base: g.a[i] };
    g.canResumeAttack = false;
  }
  if (g.phase === "Setup" || g.phase === "Deploy") {
    const placed = Math.max(-refund, Math.min(pool, delta));
    g.pool -= placed;
    delta -= placed;
    if (g.phase === "Deploy") {
      g.placed ??= {};
      g.placed[i] = (g.placed[i] ?? 0) + placed;
    }
  }
  for (const x of sources) {
    if (!delta) break;
    const moved = Math.min(delta, g.a[x] - 1);
    g.a[x] -= moved;
    delta -= moved;
  }
  g.a[i] = total;
}
