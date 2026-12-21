// GitHub release downloads use application/octet-stream. Stage the original
// files on Pages for inline playback, keeping the videos out of Git history.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const source = "https://github.com/saadatkhan03/Particlesolidlab.com/releases/download/im3d-tutorials-v1/";
const target = "out/im3d/tutorials/media";
const directory = process.env.IM3D_VIDEO_DIR;

async function stage(file, expected) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      let data;
      if (directory) data = await readFile(join(directory, file));
      else {
        const response = await fetch(source + file, { signal: AbortSignal.timeout(120000) });
        if (!response.ok) throw new Error("HTTP " + response.status);
        data = Buffer.from(await response.arrayBuffer());
      }
      if (createHash("sha256").update(data).digest("hex") !== expected)
        throw new Error("Checksum mismatch for " + file);
      await writeFile(join(target, file), data);
      console.log("Verified", file);
      return;
    } catch (error) {
      if (directory || attempt === 4) throw error;
      await sleep(1500 * attempt);
    }
  }
}

if (directory || process.env.GITHUB_ACTIONS === "true") {
  await mkdir(target, { recursive: true });
  const manifest = await readFile(new URL("./im3d-videos.sha256", import.meta.url), "utf8");
  const entries = manifest.trim().split(/\r?\n/);
  if (entries.length !== 14) throw new Error("Expected seven IM3D episodes in both languages");
  for (const line of entries) {
    const [expected, file] = line.split(/\s+/);
    if (!/^im3d-0[1-7]-(en|zh)\.mp4$/.test(file)) throw new Error("Invalid filename");
    await stage(file, expected);
  }
}
