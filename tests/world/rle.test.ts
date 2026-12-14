import { describe, expect, it } from 'vitest';
import { rleDecodeInto, rleEncode } from '../../src/world/rle.ts';

describe('rle', () => {
  it('round-trips', () => {
    const data = new Uint8Array([0, 0, 0, 5, 5, 1, 0, 0]);
    const enc = rleEncode(data);
    expect(enc).toEqual([0, 3, 5, 2, 1, 1, 0, 2]);
    expect([...rleDecodeInto(enc, new Uint8Array(8))]).toEqual([...data]);
  });
  it('rejects length mismatches', () => {
    expect(() => rleDecodeInto([1, 3], new Uint8Array(4))).toThrow();
  });
});
