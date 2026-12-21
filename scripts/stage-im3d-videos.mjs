// The existing site is a static export. Keep HLS fragments on a dedicated
// branch, out of main, source ZIPs and Releases. Never stage the MP4 masters.
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const repository = "https://github.com/saadatkhan03/Particlesolidlab.com.git";
const branch = "im3d-streams-v1";
const revision = "90621727fb11b53e4b719d5fa807cc17c7fd80f9";
const destination = "out/im3d/tutorials/streams";
const local = process.env.IM3D_STREAM_DIR;

async function checkStreams(root) {
  const expected = new Set();
  for (const language of ["en", "zh"]) {
    for (let i = 1; i <= 7; i++) {
      const id = "0" + i + "-" + language;
      const master = id + "/master.m3u8";
      const choices = await readFile(join(root, master), "utf8");
      expected.add(master);
      let timeline;
      for (const height of [360, 720, 1080]) {
        const path = id + "/" + height + "/";
        if (!choices.includes(height + "/index.m3u8")) throw Error("Missing quality in " + master);
        const data = await readFile(join(root, path, "index.m3u8"), "utf8");
        const segments = data.match(/^s\d{3}\.m4s$/gm) ?? [];
        const durations = data.match(/^#EXTINF:.+$/gm) ?? [];
        if (!data.includes("#EXT-X-ENDLIST") || !data.includes('URI="init.m4s"') ||
            segments.length < 2 || durations.length !== segments.length ||
            (timeline && timeline !== durations.join())) throw Error("Invalid stream " + path);
        timeline = durations.join();
        for (const name of ["index.m3u8", "init.m4s", ...segments]) expected.add(path + name);
      }
    }
  }
  const entries = await readdir(root, { recursive: true, withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) continue;
    const file = join(entry.parentPath, entry.name).slice(root.length + 1);
    if (!entry.isFile() || !expected.delete(file)) throw Error("Unexpected media file " + file);
  }
  if (expected.size) throw Error("Missing stream files " + [...expected].slice(0, 3).join());
  console.log("Verified 14 adaptive playlists and 42 aligned video streams");
}

if (local || process.env.GITHUB_ACTIONS === "true") {
  const temp = await mkdtemp(join(tmpdir(), "im3d-streams-"));
  try {
    let source = local;
    if (!source) {
      execFileSync("git", ["clone", "--quiet", "--no-tags", "--single-branch",
        "--depth", "1", "--branch", branch, repository, temp], { stdio: "inherit" });
      const head = execFileSync("git", ["-C", temp, "rev-parse", "HEAD"], { encoding: "utf8" });
      if (head.trim() !== revision) throw Error("Unexpected IM3D stream revision");
      source = join(temp, "streams");
    }
    await checkStreams(resolve(source));
    await cp(source, destination, { recursive: true });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
