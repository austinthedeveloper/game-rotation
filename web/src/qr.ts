// Makes QR codes for short links: up to 106 letters, at the lightest error correction. Follows ISO 18004.
const SIZES = [[19, 7], [34, 10], [55, 15], [80, 20], [108, 26]]; // [data, correction] bytes for versions 1 to 5

const EXP: number[] = [];
for (let i = 0, x = 1; i < 255; i++) { EXP.push(x); x <<= 1; if (x > 255) x ^= 0x11d; }
const LOG = new Map(EXP.map((v, i) => [v, i]));
const times = (a: number, b: number) => (a && b ? EXP[(LOG.get(a)! + LOG.get(b)!) % 255] : 0);

/** Reed-Solomon correction bytes. */
function correction(data: number[], count: number) {
  let poly = [1];
  for (let i = 0; i < count; i++) poly = [...poly, 0].map((c, j) => c ^ times(poly[j - 1] ?? 0, EXP[i]));
  const rest = [...data, ...Array<number>(count).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    poly.forEach((c, j) => { rest[i + j] ^= times(c, lead); });
  }
  return rest.slice(data.length);
}

/** Returns rows of true (dark) and false. */
export function qr(text: string) {
  const bytes = [...new TextEncoder().encode(text)];
  const version = SIZES.findIndex(([data]) => bytes.length + 2 <= data) + 1;
  if (!version) throw new Error('Too long for a QR code');
  const [room, extra] = SIZES[version - 1];
  let bits = `0100${bytes.length.toString(2).padStart(8, '0')}${bytes.map((b) => b.toString(2).padStart(8, '0')).join('')}0000`;
  const data = bits.match(/.{8}/g)!.map((b) => parseInt(b, 2));
  for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad);
  bits = [...data, ...correction(data, extra)].map((b) => b.toString(2).padStart(8, '0')).join('');

  const size = 17 + version * 4;
  const grid = Array.from({ length: size }, () => Array<boolean | null>(size).fill(null));
  const put = (r: number, c: number, dark: boolean) => { if (grid[r]?.[c] !== undefined) grid[r][c] = dark; };
  const square = (r: number, c: number, reach: number, dark: (ring: number) => boolean) => {
    for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) put(r + y, c + x, dark(Math.max(Math.abs(x), Math.abs(y))));
  };
  for (const [r, c] of [[3, 3], [3, size - 4], [size - 4, 3]]) square(r, c, 4, (d) => d < 2 || d === 3);
  if (version > 1) square(size - 7, size - 7, 2, (d) => d !== 1);
  for (let i = 8; i < size - 8; i++) grid[6][i] = grid[i][6] = i % 2 === 0;
  // which correction and mask: always the lightest and mask 0, with its own check bits
  const format = [...'111011111000100'].map((b) => b === '1');
  for (let i = 0; i < 15; i++) {
    const [r1, c1] = i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8];
    const [r2, c2] = i < 7 ? [size - 1 - i, 8] : [8, size - 15 + i];
    put(r1, c1, format[i]);
    put(r2, c2, format[i]);
  }
  grid[size - 8][8] = true;

  let next = 0;
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right--; // skip the dotted line
    for (let i = 0; i < size; i++) {
      const r = up ? size - 1 - i : i;
      for (const c of [right, right - 1]) if (grid[r][c] === null) grid[r][c] = (bits[next++] === '1') !== ((r + c) % 2 === 0);
    }
  }
  return grid;
}

/** The code as an SVG, with the quiet border scanners need. */
export function qrImage(text: string) {
  const grid = qr(text);
  const size = grid.length + 8;
  const path = grid.flatMap((row, r) => row.map((dark, c) => (dark ? `M${c + 4} ${r + 4}h1v1h-1z` : ''))).join('');
  return `<svg viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code for ${text}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${size}v${size}H0z"/><path d="${path}"/></svg>`;
}
