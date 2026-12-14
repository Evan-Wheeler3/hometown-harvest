/** Run-length encoding for map layers: [value, count, value, count, ...]. */
export function rleEncode(data: ArrayLike<number>): number[] {
  const out: number[] = [];
  let i = 0;
  while (i < data.length) {
    const v = data[i];
    let n = 1;
    while (i + n < data.length && data[i + n] === v) n++;
    out.push(v, n);
    i += n;
  }
  return out;
}

export function rleDecodeInto<T extends Uint8Array | Uint16Array>(rle: number[], target: T): T {
  let p = 0;
  for (let i = 0; i < rle.length; i += 2) {
    const v = rle[i];
    const n = rle[i + 1];
    target.fill(v, p, p + n);
    p += n;
  }
  if (p !== target.length) throw new Error(`RLE length mismatch: decoded ${p}, expected ${target.length}`);
  return target;
}
