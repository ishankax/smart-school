// XP and levels, worked out from game points (the server sends the all-time total).
export const xpOf = (points) => (Number(points) || 0) * 10;

// Level n starts at 50*n*(n-1) XP: 100 for level 2, 300 for 3, 600 for 4, 4500 for 10.
export function levelFor(xp) {
  let level = 1;
  while (50 * (level + 1) * level <= xp) level++;
  const from = 50 * level * (level - 1), to = 50 * (level + 1) * level;
  return { level, from, to, pct: Math.floor(((xp - from) * 100) / (to - from)) };
}
