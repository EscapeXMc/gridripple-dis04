// GridRipple propagation engine.
// Failure waves (Wave 0 -> 1 -> ...), backup battery drain over elapsed hours,
// and a ranked First-to-Repair list. Pure functions, deterministic, 14 nodes.

import { NODES, nodeById } from "../data/mockGrid.js";

const INF = Infinity;

/* ---------- graph ---------- */

function buildIndex(nodes) {
  const dependents = Object.fromEntries(nodes.map((n) => [n.id, []]));
  const downstream = Object.fromEntries(nodes.map((n) => [n.id, 0]));
  for (const n of nodes) {
    for (const d of n.deps) dependents[d].push(n.id);
  }
  // transitive dependents
  for (const n of nodes) {
    const seen = new Set();
    const stack = [...dependents[n.id]];
    while (stack.length) {
      const id = stack.pop();
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...dependents[id]);
    }
    downstream[n.id] = seen.size;
  }
  // topological order (Kahn)
  const indeg = Object.fromEntries(nodes.map((n) => [n.id, n.deps.length]));
  const queue = nodes.filter((n) => indeg[n.id] === 0).map((n) => n.id);
  const order = [];
  while (queue.length) {
    const id = queue.shift();
    order.push(id);
    for (const child of dependents[id]) {
      if (--indeg[child] === 0) queue.push(child);
    }
  }
  return { dependents, downstream, order };
}

/* ---------- timing ----------
 * A node supplies until it is OFFLINE. Each input has an offline time.
 * alive(T) = inputs still supplying at T.
 *   alive === n            -> OPERATIONAL
 *   alive >= minInputs     -> DEGRADED   (lost inputs, still running)
 *   alive <  minInputs     -> BACKUP until offlineTime = backupStart + battery
 * Seeds are direct faults: OFFLINE at T+00.0h.
 */

function computeTimes(nodes, order, seeds) {
  const seedSet = new Set(seeds);
  const t = {};
  for (const id of order) {
    const n = nodeById[id];
    if (seedSet.has(id)) {
      t[id] = { eventTime: 0, backupStart: 0, offlineTime: 0, everOffline: true };
      continue;
    }
    if (n.deps.length === 0) {
      t[id] = { eventTime: INF, backupStart: INF, offlineTime: INF, everOffline: false };
      continue;
    }
    const times = n.deps.map((d) => t[d].offlineTime).sort((a, b) => a - b);
    const eventTime = times[0];
    const backupStart = times[n.deps.length - n.minInputs];
    t[id] = {
      eventTime,
      backupStart: backupStart === undefined ? INF : backupStart,
      offlineTime: (backupStart === undefined ? INF : backupStart) + n.battery,
      everOffline: true,
    };
  }
  return t;
}

// Wave = structural depth of impact: 0 for seeds, else 1 + nearest failing input.
function computeWaves(nodes, order, seeds, times) {
  const seedSet = new Set(seeds);
  const wave = {};
  for (const id of order) {
    if (seedSet.has(id)) {
      wave[id] = 0;
      continue;
    }
    const n = nodeById[id];
    let w = null;
    for (const d of n.deps) {
      if (times[d].offlineTime < INF && wave[d] !== null && wave[d] !== undefined) {
        w = w === null ? wave[d] + 1 : Math.min(w, wave[d] + 1);
      }
    }
    wave[id] = w;
  }
  return wave;
}

function statusAt(n, times, hours, isSeed) {
  if (isSeed) return "OFFLINE";
  if (n.deps.length === 0) return "OPERATIONAL";
  const T = hours;
  const alive = n.deps.filter((d) => times.inputOffline[d] > T).length;
  if (alive === n.deps.length) return "OPERATIONAL";
  if (alive >= n.minInputs) return "DEGRADED";
  return times.offlineTime <= T ? "OFFLINE" : "BACKUP";
}

/* ---------- public API ---------- */

export function propagate({ nodes = NODES, seeds = [], hours = 0 }) {
  const { dependents, downstream, order } = buildIndex(nodes);
  const times = computeTimes(nodes, order, seeds);
  const wave = computeWaves(nodes, order, seeds, times);

  const seedSet = new Set(seeds);
  const states = {};
  const counts = { OPERATIONAL: 0, BACKUP: 0, DEGRADED: 0, OFFLINE: 0 };
  let populationOffline = 0;
  let criticalOffline = 0;
  let affected = 0;

  for (const n of nodes) {
    const t = times[n.id];
    const inputOffline = Object.fromEntries(n.deps.map((d) => [d, times[d].offlineTime]));
    const st = statusAt(n, { ...t, inputOffline }, hours, seedSet.has(n.id));
    const remaining = st === "BACKUP" ? Math.max(0, t.offlineTime - hours) : st === "OFFLINE" ? 0 : n.battery;
    const pct = n.battery > 0 ? Math.min(1, remaining / n.battery) : null;
    const alive = n.deps.length === 0 ? n.deps.length : n.deps.filter((d) => times[d].offlineTime > hours).length;

    states[n.id] = {
      id: n.id,
      status: st,
      wave: wave[n.id],
      eventTime: t.eventTime,
      offlineTime: t.offlineTime,
      remaining,
      pct,
      alive,
      total: n.deps.length,
      downstream: downstream[n.id],
      criticality: n.criticality,
      population: n.population,
    };

    counts[st] += 1;
    if (st === "OFFLINE") {
      populationOffline += n.population;
      if (n.type === "MED" || n.type === "SHL" || n.type === "CMD") criticalOffline += 1;
    }
    if (st !== "OPERATIONAL") affected += 1;
  }

  // Cascade timeline: waves with the nodes they carry
  const byWave = new Map();
  for (const n of nodes) {
    const w = states[n.id].wave;
    if (w === null || w === undefined) continue;
    if (!byWave.has(w)) byWave.set(w, []);
    byWave.get(w).push(n.id);
  }
  const waves = [...byWave.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([w, ids]) => {
      const firstEvent = Math.min(...ids.map((id) => states[id].eventTime));
      return { wave: w, ids, firstEvent, live: hours >= firstEvent };
    });

  // First-to-repair: everything off the grid or running on reserve, ranked by
  // criticality x reach; ties break toward the node with the least reserve left.
  const repair = nodes
    .filter((n) => states[n.id].status === "OFFLINE" || states[n.id].status === "BACKUP")
    .map((n) => ({
      id: n.id,
      name: n.name,
      type: n.type,
      status: states[n.id].status,
      score: n.criticality * (1 + downstream[n.id]),
      remaining: states[n.id].remaining,
      downstream: downstream[n.id],
    }))
    .sort((a, b) =>
      b.score - a.score ||
      (a.status === b.status ? 0 : a.status === "OFFLINE" ? -1 : 1) ||
      a.remaining - b.remaining ||
      a.id.localeCompare(b.id)
    );

  const criticalTotal = nodes.filter((n) => n.type === "MED" || n.type === "SHL" || n.type === "CMD").length;

  return {
    states,
    waves,
    repair,
    downstream,
    impact: {
      counts,
      affected,
      populationOffline,
      criticalOffline,
      criticalTotal,
      total: nodes.length,
    },
  };
}

/* ---------- schematic edge routing ----------
 * Top-down Manhattan route: out of the source's bottom, across the lane below
 * its row, down the channel to the left of the target's column, across the lane
 * above the target's row, into the target's top. Lanes and channels carry a
 * small per-edge offset so parallel runs never sit on top of each other.
 */

const laneOffsets = [-15, -5, 5, 15];
const channelOffsets = [-6, 0, 6];

export function routeEdges(nodes, edges) {
  const cols = [...new Set(nodes.map((n) => n.x))].sort((a, b) => a - b);
  const rows = [...new Set(nodes.map((n) => n.y))].sort((a, b) => a - b);
  const colCenter = cols.map((x) => x + 88);
  // left channel of column i: midpoint between previous column's right edge and this column
  const leftChannel = cols.map((x, i) =>
    i === 0 ? x - 30 : Math.round((x + (cols[i - 1] + 176)) / 2)
  );
  const laneBelow = rows.slice(0, -1).map((y, i) => Math.round((y + 72 + rows[i + 1]) / 2));
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  return edges.map((e, i) => {
    const a = byId[e.from];
    const b = byId[e.to];
    const ra = rows.indexOf(a.y);
    const rb = rows.indexOf(b.y);
    const cb = cols.indexOf(b.x);
    const ax = colCenter[cols.indexOf(a.x)];
    const bx = colCenter[cb];
    const aBottom = a.y + 72;
    const bTop = b.y;
    const lo = laneOffsets[i % laneOffsets.length];
    const co = channelOffsets[i % channelOffsets.length];

    let pts;
    if (rb === ra + 1) {
      const lane = laneBelow[ra] + lo;
      pts = ax === bx
        ? [[ax, aBottom], [ax, bTop]]
        : [[ax, aBottom], [ax, lane], [bx, lane], [bx, bTop]];
    } else {
      const laneA = laneBelow[ra] + lo;
      const laneB = laneBelow[rb - 1] + lo;
      const ch = leftChannel[cb] + co;
      pts = [[ax, aBottom], [ax, laneA], [ch, laneA], [ch, laneB], [bx, laneB], [bx, bTop]];
      if (ax === bx && ch === bx) pts = [[ax, aBottom], [ax, bTop]];
    }

    const d = pts.map((p, k) => `${k === 0 ? "M" : "L"} ${p[0]} ${p[1]}`).join(" ");
    return { ...e, d, key: `${e.from}>${e.to}` };
  });
}

export const EDGE_LIST = NODES.flatMap((n) => n.deps.map((d) => ({ from: d, to: n.id })));

export function edgeState(edge, states) {
  const src = states[edge.from];
  if (!src) return "normal";
  if (src.status === "OFFLINE") return "failed";
  if (src.status === "BACKUP") return "reserve";
  return "normal";
}
