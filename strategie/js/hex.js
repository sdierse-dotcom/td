// Hex-Mathematik: spitze Oberseite, "odd-r"-Versatz (ungerade Reihen nach rechts verschoben)

export const SQ3 = Math.sqrt(3);

// Reihenfolge: O, NO, NW, W, SW, SO
export const DIRS = [
  [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]],
  [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]],
];
// Eckpunkte (Index) der Kante zur jeweiligen Nachbarrichtung
export const EDGE = [[0, 1], [5, 0], [4, 5], [3, 4], [2, 3], [1, 2]];

export function neighbors(c, r, W, H) {
  const out = [];
  for (const [dc, dr] of DIRS[r & 1]) {
    const nc = c + dc, nr = r + dr;
    if (nc >= 0 && nr >= 0 && nc < W && nr < H) out.push([nc, nr]);
  }
  return out;
}

export function toCube(c, r) {
  const q = c - (r - (r & 1)) / 2;
  return [q, r, -q - r];
}

export function dist(c1, r1, c2, r2) {
  const a = toCube(c1, r1), b = toCube(c2, r2);
  return (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2])) / 2;
}

export function center(c, r, S) {
  return [S * SQ3 * (c + 0.5 * (r & 1)), S * 1.5 * r];
}

export function fromPixel(x, y, S) {
  const q = (SQ3 / 3 * x - y / 3) / S, r = (2 / 3 * y) / S, s = -q - r;
  let rq = Math.round(q), rr = Math.round(r);
  const rs = Math.round(s);
  const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - s);
  if (dq > dr && dq > ds) rq = -rr - rs;
  else if (dr > ds) rr = -rq - rs;
  return [rq + (rr - (rr & 1)) / 2, rr];
}

export function corners(x, y, S) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 180 * (60 * i - 30);
    pts.push([x + S * Math.cos(a), y + S * Math.sin(a)]);
  }
  return pts;
}
