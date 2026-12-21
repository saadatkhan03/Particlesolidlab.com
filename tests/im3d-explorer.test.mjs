import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const root = new URL("../public/im3d/tutorials/", import.meta.url);
const html = readFileSync(new URL("explore.html", root), "utf8");
const profiles = JSON.parse(html.match(/const profiles=(\[.*\])\.map\(row/)[1]);

test("IM3D can show the four profiles and first slice without a network request", () => {
  assert.ok(Buffer.byteLength(html) < 100_000);
  assert.deepEqual(profiles.map(p => p.indexOf(Math.max(...p)) + 0.5), [9.5, 15.5, 7.5, 9.5]);
  const first = Buffer.from(html.match(/const firstCounts="([^"]+)"/)[1], "base64");
  assert.equal(first.length, 20_000);
  let total = 0;
  for (let i = 0; i < first.length; i += 2) total += first.readUInt16LE(i) >> 3;
  assert.equal(total, 6_992_390);
});

test("Every nonempty slice matches the archived IM3D profile for its bin", () => {
  // Each bitmap stores one bit per cell. The following 12-byte records
  // hold the two counts and two unsigned 40-bit energies in micro-eV.
  const first = Buffer.from(html.match(/const firstCounts="([^"]+)"/)[1], "base64");
  for (let z = 0; z < profiles[0].length; z++) {
    const expected = profiles.map(p => p[z]);
    if (expected.every(x => x === 0)) continue;
    const data = readFileSync(new URL("slices-v1/" + String(z).padStart(3, "0") + ".bin", root));
    let pos = 1250;
    const totals = [0, 0, 0, 0];
    for (let j = 0; j < 10_000; j++) {
      const occupied = data[j >> 3] & (1 << (j & 7));
      const counts = occupied ? data.readUInt16LE(pos) : 0;
      if (z === 9) assert.equal(counts, first.readUInt16LE(2 * j));
      if (!occupied) continue;
      totals[0] += counts >> 3;
      totals[1] += counts & 7;
      totals[2] += data.readUIntLE(pos + 2, 5);
      totals[3] += data.readUIntLE(pos + 7, 5);
      pos += 12;
    }
    assert.equal(pos, data.length, "byte count for bin " + z);
    assert.deepEqual(totals.slice(0, 2), expected.slice(0, 2));
    // Rounding of the archived energy profiles is at most two micro-eV.
    for (const k of [2, 3]) assert.ok(Math.abs(totals[k] - expected[k]) <= 2, "energy for bin " + z);
  }
});
