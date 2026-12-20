// GridRipple — DIS04 synthetic grid model (client-side JSON only).
// 14 nodes: power, water, telecom, critical facilities.
// Coordinates are in the schematic viewBox (0 0 1140 700), laid out top-down
// so the cascade flows from sources (row 0) toward facilities (row 4).

export const VIEW = { w: 1140, h: 700 };
export const NODE_W = 176;
export const NODE_H = 72;

export const STATUS = {
  OPERATIONAL: { key: "OPERATIONAL", color: "#2ea043", label: "Operational" },
  BACKUP: { key: "BACKUP", color: "#d29922", label: "Backup" },
  DEGRADED: { key: "DEGRADED", color: "#db6d28", label: "Degraded" },
  OFFLINE: { key: "OFFLINE", color: "#f85149", label: "Offline" },
};

export const TYPES = {
  PWR: { code: "PWR", label: "Power" },
  WTR: { code: "WTR", label: "Water" },
  COM: { code: "COM", label: "Telecom" },
  MED: { code: "MED", label: "Hospital" },
  SHL: { code: "SHL", label: "Shelter" },
  CMD: { code: "CMD", label: "Command" },
};

// Row bands (top-down): sources, primary feeders, plants, distribution, facilities.
const COL = { c1: 60, c2: 340, c3: 620, c4: 900 };
const ROW = { r0: 24, r1: 164, r2: 304, r3: 444, r4: 584 };

export const NODES = [
  {
    id: "PW-01", type: "PWR", name: "Substation A",
    x: COL.c1, y: ROW.r0, deps: [], minInputs: 0,
    battery: 0, criticality: 5, population: 41200,
  },
  {
    id: "PW-02", type: "PWR", name: "Substation B",
    x: COL.c4, y: ROW.r0, deps: [], minInputs: 0,
    battery: 0, criticality: 5, population: 33500,
  },
  {
    id: "PW-03", type: "PWR", name: "Feeder North",
    x: COL.c1, y: ROW.r1, deps: ["PW-01"], minInputs: 1,
    battery: 1, criticality: 3, population: 18900,
  },
  {
    id: "WT-01", type: "WTR", name: "Treatment Plant",
    x: COL.c2, y: ROW.r1, deps: ["PW-01"], minInputs: 1,
    battery: 8, criticality: 4, population: 96000,
  },
  {
    id: "TL-01", type: "COM", name: "Fiber Ring Hub",
    x: COL.c2, y: ROW.r2, deps: ["PW-01", "PW-03"], minInputs: 1,
    battery: 5, criticality: 4, population: 58000,
  },
  {
    id: "WT-02", type: "WTR", name: "Pump Station 4",
    x: COL.c3, y: ROW.r2, deps: ["WT-01", "PW-02"], minInputs: 1,
    battery: 4, criticality: 3, population: 27400,
  },
  {
    id: "SH-01", type: "SHL", name: "Northgate Shelter",
    x: COL.c1, y: ROW.r3, deps: ["PW-03", "WT-02"], minInputs: 1,
    battery: 8, criticality: 4, population: 850,
  },
  {
    id: "TL-03", type: "COM", name: "Central Exchange",
    x: COL.c2, y: ROW.r3, deps: ["TL-01", "PW-02"], minInputs: 1,
    battery: 6, criticality: 4, population: 74500,
  },
  {
    id: "WT-03", type: "WTR", name: "Reservoir Tower",
    x: COL.c3, y: ROW.r3, deps: ["WT-02"], minInputs: 1,
    battery: 2, criticality: 2, population: 22800,
  },
  {
    id: "TL-02", type: "COM", name: "Cell Tower Ridge",
    x: COL.c4, y: ROW.r3, deps: ["TL-01"], minInputs: 1,
    battery: 3, criticality: 2, population: 18600,
  },
  {
    id: "CS-01", type: "CMD", name: "Emergency Ops Center",
    x: COL.c1, y: ROW.r4, deps: ["PW-01", "TL-03", "WT-01"], minInputs: 2,
    battery: 12, criticality: 5, population: 0,
  },
  {
    id: "HM-01", type: "MED", name: "St. Mirren General",
    x: COL.c2, y: ROW.r4, deps: ["PW-01", "TL-03", "WT-01"], minInputs: 2,
    battery: 10, criticality: 5, population: 62000,
  },
  {
    id: "SH-02", type: "SHL", name: "Harbor Shelter",
    x: COL.c3, y: ROW.r4, deps: ["PW-02", "WT-03", "TL-03"], minInputs: 2,
    battery: 6, criticality: 4, population: 620,
  },
  {
    id: "HM-02", type: "MED", name: "Riverside Clinic",
    x: COL.c4, y: ROW.r4, deps: ["PW-02", "TL-02"], minInputs: 1,
    battery: 4, criticality: 4, population: 24500,
  },
];

export const SCENARIOS = [
  { id: "subA", label: "Substation A fault", seeds: ["PW-01"] },
  { id: "storm", label: "Storm + fiber cut", seeds: ["TL-01", "PW-03"] },
  { id: "water", label: "Water main break", seeds: ["WT-02"] },
];

export const DEFAULT_SCENARIO = "subA";
export const DEFAULT_HOURS = 6;

export const nodeById = Object.fromEntries(NODES.map((n) => [n.id, n]));
