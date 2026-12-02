/** How many bytes each of the three smallest sizes holds, and how many more mend it, at medium strength. */
const SIZES = [[16, 10], [28, 16], [44, 26]];
/** Medium strength and the checkerboard mask, as they are written beside the corners. */
const FORMAT = 0x5412;

function times(a: number, b: number) {
  let product = 0;
  for (let i = 7; i >= 0; i--) {
    product = (product << 1) ^ ((product >> 7) * 0x11d);
    if ((b >> i) & 1) product ^= a;
  }
  return product;
}

/** The bytes that let a reader mend what it misreads. */
function mending(data: number[], count: number) {
  let divisor = [1];
  for (let i = 0, root = 1; i < count; i++, root = times(root, 2)) {
    const next = [...divisor, 0];
    divisor.forEach((value, at) => (next[at + 1] ^= times(value, root)));
    divisor = next;
  }
  const rest = [...data, ...new Array<number>(count).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    divisor.forEach((value, at) => (rest[i + at] ^= times(value, lead)));
  }
  return rest.slice(data.length);
}

/** A QR code for up to 42 characters of plain text: its size in squares, and its data as a path. */
export function qr(text: string) {
  const bytes = Array.from(new TextEncoder().encode(text));
  const version = SIZES.findIndex(([room]) => bytes.length + 2 <= room);
  if (version < 0) throw new Error("Too long for this QR code");
  const [room, extra] = SIZES[version];
  const size = 21 + version * 4;

  let bits = "0100" + [bytes.length, ...bytes].map((byte) => byte.toString(2).padStart(8, "0")).join("") + "0000";
  for (let i = 0; bits.length < room * 8; i++) bits += i % 2 ? "00010001" : "11101100";
  const data = Array.from({ length: room }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  const stream = [...data, ...mending(data, extra)];

  const on: (boolean | undefined)[][] = Array.from({ length: size }, () => new Array(size).fill(undefined));
  const set = (x: number, y: number, value: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) on[y][x] = value;
  };
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const target = (cx: number, cy: number, reach: number) => {
    for (let y = -reach; y <= reach; y++) for (let x = -reach; x <= reach; x++) {
      const ring = Math.max(Math.abs(x), Math.abs(y));
      set(cx + x, cy + y, reach === 2 ? ring !== 1 : ring !== 2 && ring !== 4);
    }
  };
  if (version) target(size - 7, size - 7, 2);
  target(3, 3, 4);
  target(size - 4, 3, 4);
  target(3, size - 4, 4);
  for (let i = 0; i < 15; i++) {
    const bit = ((FORMAT >> i) & 1) === 1;
    if (i < 6) set(8, i, bit);
    else if (i < 8) set(8, i + 1, bit);
    else if (i === 8) set(7, 8, bit);
    else set(14 - i, 8, bit);
    if (i < 8) set(size - 1 - i, 8, bit);
    else set(8, size - 15 + i, bit);
  }
  set(8, size - 8, true);

  // Two columns at a time from the right, up and then down.
  let at = 0;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const y = ((right + 1) & 2) === 0 ? size - 1 - step : step;
      for (const x of [right, right - 1]) {
        if (on[y][x] !== undefined) continue;
        const bit = (stream[at >> 3] >> (7 - (at & 7))) & 1;
        at += 1;
        on[y][x] = (bit === 1) !== ((x + y) % 2 === 0);
      }
    }
  }
  let path = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let run = 0;
    while (on[y][x + run]) run += 1;
    if (run) path += `M${x} ${y}h${run}v1h-${run}z`;
    x += run;
  }
  return { size, path };
}
