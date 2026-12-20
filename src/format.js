export const fmtClock = (h) => {
  const safe = Math.max(0, h);
  const hh = Math.floor(safe);
  const tenths = Math.round((safe - hh) * 10);
  return `T+${String(hh).padStart(2, "0")}.${tenths}h`;
};

export const fmtRes = (h, hasBattery) => {
  if (!hasBattery) return "—";
  const hh = Math.floor(h);
  const tenths = Math.round((h - hh) * 10);
  return `${String(hh).padStart(2, "0")}.${tenths}h`;
};

export const fmtNum = (n) => n.toLocaleString("en-US");
