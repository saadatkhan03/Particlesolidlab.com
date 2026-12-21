"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import chapters from "./transcripts.json";
import s from "./series.module.css";

type Language = "en" | "zh";
const base = "/im3d/tutorials/";
const files = "https://github.com/saadatkhan03/Particlesolidlab.com/releases/download/im3d-tutorials-v1/";
const number = (i: number) => String(i + 1).padStart(2, "0");
const poster = (i: number, lang: Language) => base + "covers/" + number(i) + (lang === "zh" ? "-zh" : "") + ".jpg";
const stamp = (v: number) => Math.floor(v / 60) + ":" + String(Math.floor(v % 60)).padStart(2, "0");
const episodes = [
  {
    en: ["Invisible radiation damage", "Where do gold ions stop in iron? Follow a schematic collision cascade and ask whether implantation and displacement peak at the same depth."],
    zh: ["看不见的辐照损伤", "通过碰撞级联示意图，跟随一颗金离子进入铁基体。金离子注入峰和原子位移峰会出现在同一深度吗？"],
  },
  {
    en: ["Your first simulation", "Set up a 100 keV gold beam and a pure iron target in Config.in. Run IM3D, check the log and convert depth bins to nanometres."],
    zh: ["第一次 IM3D 模拟", "在 Config.in 中设置 100 keV 金离子束和纯铁靶。运行模拟，检查日志，将网格编号换算成深度。"],
  },
  {
    en: ["One sphere in iron", "Use constructive solid geometry (CSG) to place an Fe–Ni–Al precipitate with a radius of 7 nm in iron. Compare a recorded ion path with the depth profile."],
    zh: ["铁基体中的一个球", "用构造实体几何（CSG）在铁中放置一个半径为 7 nm 的铁镍铝析出相，对比入射离子轨迹和深度分布。"],
  },
  {
    en: ["Building a PLY2 mesh", "Turn twelve sets of centre coordinates into a mesh. Read the vertex and face records, then check the spacing and enclosed volume."],
    zh: ["制作 PLY2 网格", "从 12 组球心坐标生成析出相网格，逐行读懂顶点和三角面记录，检查间距和网格包围的体积。"],
  },
  {
    en: ["Connecting files to materials", "Import two surfaces with FETM. Match file1.ply2 and file2.ply2 to the material definitions in Config.in, then verify the triangle counts."],
    zh: ["从网格文件到材料", "使用 FETM 导入两个表面。对照 Config.in 中的材料定义，检查 file1.ply2 和 file2.ply2 的材料编号与三角面数。"],
  },
  {
    en: ["A full microstructure", "Compare particle sizes and volume fractions. Inspect the mesh and archived results for 100,000 gold ions incident on iron containing 4,981 precipitates."],
    zh: ["真实微观结构的辐照模拟", "比较不同粒径和体积分数的结构，查看含 4,981 个析出相的铁基体网格和 10 万个入射金离子的模拟结果。"],
  },
  {
    en: ["Where the damage peaks", "Map electronic and phonon energy from CFG files. Sum each layer and compare the displacement and implantation peaks in the same specimen."],
    zh: ["损伤峰在哪里？", "根据 CFG 文件绘制电子和声子能量沉积的三维分布，逐层求和，比较同一靶区的原子位移峰与金离子注入峰。"],
  },
];

const packs = [
  { range: "01–03", file: "01-03-Bulk-CSG.zip", size: "24.9 MB", en: ["Bulk iron and CSG", "Two input files, recorded results, plots and analysis scripts."], zh: ["块体铁与 CSG", "两个算例的输入文件、原始结果、图表和分析脚本。"] },
  { range: "04–05", file: "04-05-Two-Meshes.zip", size: "16 KB", en: ["Two PLY2 meshes", "Rebuild the iron box and twelve precipitates with the supplied Python script."], zh: ["两个 PLY2 网格", "使用配套 Python 脚本重建铁基体和 12 个析出相。"] },
  { range: "06–07", file: "06-07-FeNiAl.zip", size: "48.5 MB", en: ["Fe–Ni–Al simulation", "The archived mesh, beam settings, CFG results and depth profiles."], zh: ["铁镍铝模拟数据", "存档网格、束流参数、CFG 文件和深度分布结果。"] },
];

function matchingTime(i: number, source: Language, target: Language, time: number) {
  const a = chapters[i][source], b = chapters[i][target];
  const row = a.reduce((n, line, j) => Number(line[0]) <= time ? j : n, 0);
  const from = Number(a[row][0]), to = Number(b[row][0]);
  const oldEnd = Number(a[row+1]?.[0] ?? chapters[i].duration[source]);
  const newEnd = Number(b[row+1]?.[0] ?? chapters[i].duration[target]);
  return to + (time-from) / (oldEnd-from) * (newEnd-to);
}

type Quality = "auto" | "360" | "720" | "1080";
type Playback = {
  url: string;
  time: number;
  play: boolean;
  captions: boolean;
  speed: number;
  volume: number;
  muted: boolean;
};
function playlistFor(index: number, language: Language, quality: Quality) {
  return base + "streams/" + number(index) + "-" + language + "/" +
    (quality === "auto" ? "master.m3u8" : quality + "/index.m3u8");
}

export default function SeriesPlayer() {
  const [lang, setLang] = useState<Language>("en");
  const [i, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  const [quality, setQuality] = useState<Quality>("auto");
  const [request, setRequest] = useState<Playback | null>(null);
  const [failed, setFailed] = useState(false);
  const [height, setHeight] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const english = lang === "en";
  const t = (en: string, zh: string) => english ? en : zh;
  const playlist = playlistFor(i, lang, quality);
  const activated = request?.url === playlist;
  const vtt = base + "captions/" + number(i) + "-" + lang + ".vtt";
  const currentPack = packs[i < 3 ? 0 : i < 5 ? 1 : 2];
  const explorer = base + "explore.html?lang=" + lang;
  const languageName = t("English", "中文");

  useEffect(() => {
    const readLocation = () => {
      const params = new URLSearchParams(window.location.search);
      const episode = Number(params.get("ep"));
      setIndex(Number.isInteger(episode) && episode >= 1 && episode <= episodes.length ? episode - 1 : 0);
      setLang(params.get("lang") === "zh" ? "zh" : "en");
      setRequest(null);
      setHeight(0);
      setFailed(false);
    };
    readLocation();
    window.addEventListener("popstate", readLocation);
    return () => window.removeEventListener("popstate", readLocation);
  }, []);

  function choose(next: number, language: Language, play: boolean, time = 0, resolution = quality) {
    const el = video.current;
    if (!el) return;
    const url = playlistFor(next, language, resolution);
    if (url === playlist && activated && !failed && el.readyState >= 1) {
      el.currentTime = time;
      if (play) void el.play().catch(() => {});
    } else {
      const captions = Array.from(el.textTracks).some(track =>
        (track.kind === "captions" || track.kind === "subtitles") && track.mode === "showing"
      );
      setRequest(play || activated ? {
        url, play, time, captions, speed: el.playbackRate, muted: el.muted, volume: el.volume,
      } : null);
      el.pause();
      setFailed(false);
      setHeight(0);
      setQuality(resolution);
      setIndex(next);
      setLang(language);
      if (next !== i || language !== lang) {
        window.history.replaceState(window.history.state, "", "?ep=" + (next + 1) + "&lang=" + language);
      }
    }
    if (play && el.getBoundingClientRect().top < 50) el.scrollIntoView({ block: "start" });
  }

  function changeTrack(language: Language, resolution: Quality) {
    const el = video.current;
    if (!el || (lang === language && resolution === quality)) return;
    const position = el.ended ? 0 : el.readyState ? el.currentTime : request?.time ?? 0;
    const time = lang === language ? position : matchingTime(i, lang, language, position);
    const play = el.readyState ? !el.paused && !el.ended : !!request?.play;
    choose(i, language, play, time, resolution);
  }

  // No playlist or media is requested until a viewer starts a lesson.
  useEffect(() => {
    const el = video.current;
    if (!el || !request) return;
    const { url, play, time, speed, captions, muted, volume } = request;
    let disposed = false;
    let engine: import("hls.js").default | undefined;
    const error = () => { if (!disposed) setFailed(true); };
    const seek = () => {
      if (time > 0) el.currentTime = Number.isFinite(el.duration) ? Math.min(time, el.duration) : time;
      el.playbackRate = speed;
    };
    const showCaptions = () => {
      const track = el.querySelector("track")?.track;
      if (captions && track) track.mode = "showing";
    };
    el.muted = muted;
    el.volume = volume;
    el.addEventListener("loadedmetadata", seek, { once: true });
    el.addEventListener("loadeddata", showCaptions, { once: true });
    el.addEventListener("error", error);
    async function attach(target: HTMLVideoElement) {
      const Hls = await import("hls.js/light").then(module => module.default).catch(() => null);
      if (disposed) return;
      if (Hls?.isSupported()) {
        engine = new Hls({
          startPosition: time,
          startLevel: 0,
          maxBufferLength: 20,
          maxMaxBufferLength: 35,
          backBufferLength: 20,
        });
        engine.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) error(); });
        engine.loadSource(url);
        engine.attachMedia(target);
      } else if (target.canPlayType("application/vnd.apple.mpegurl")) {
        target.preload = "auto";
        target.src = url;
      } else {
        return error();
      }
      if (play && !disposed) {
        try { await target.play(); }
        catch (ex) {
          // Native controls stay available if the browser requires a second tap.
          if (!(ex instanceof DOMException && ["NotAllowedError", "AbortError"].includes(ex.name))) error();
        }
      }
    }
    void attach(el).catch(error);
    return () => {
      disposed = true;
      el.removeEventListener("loadedmetadata", seek);
      el.removeEventListener("loadeddata", showCaptions);
      el.removeEventListener("error", error);
      engine?.destroy();
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [request]);

  return (
    <section className={s.course} lang={english ? "en" : "zh-CN"}>
      <header className={s.heading}>
        <div>
          <p className="eyebrow">{t("Primary radiation damage", "初级辐照损伤")}</p>
          <h1>{t("IM3D video tutorials", "IM3D 视频教程")}</h1>
        </div>
        <div className={s.languages} role="group" aria-label={t("Narration language", "解说语言")}>
          <button lang="en" aria-pressed={english} onClick={() => changeTrack("en", quality)}>English</button>
          <button lang="zh-CN" aria-pressed={!english} onClick={() => changeTrack("zh", quality)}>中文</button>
        </div>
      </header>
      <div className={s.layout}>
        <div className={s.lesson}>
          <div className={s.screen} onContextMenu={event => event.preventDefault()}>
            <video ref={video} key={playlist} className={s.film} controls={activated} playsInline
              controlsList="nodownload" draggable={false} preload="none"
              poster={poster(i,lang)} aria-label={episodes[i][lang][0]}
              onLoadedData={event => setHeight(event.currentTarget.videoHeight)}
              onResize={event => setHeight(event.currentTarget.videoHeight)}
              onPlaying={event => {setHeight(event.currentTarget.videoHeight);setFailed(false);}}
              onEnded={() => {if (auto && i < 6) choose(i+1,lang,true);}}>
              <track kind="captions" srcLang={t("en","zh-CN")} src={vtt} label={languageName} />
            </video>
            {activated && height === 0 && !failed && (
              <span className={s.loading} role="status">{t("Loading lesson…", "正在加载视频…")}</span>
            )}
            {!activated && (
              <button className={s.start} onClick={() => choose(i,lang,true)}
                aria-label={t("Play ","播放") + episodes[i][lang][0]}>
                <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                  <circle cx="32" cy="32" r="30" fill="#061626" fillOpacity=".88" stroke="#ffffff80" />
                  <path d="M26 19.5L46 32 26 44.5Z" fill="white" stroke="white" strokeWidth="3" strokeLinejoin="round" />
                </svg>
              </button>
            )}
          </div>
          {failed && <p className={s.error} role="alert">
            {t("Playback interrupted. Try a lower quality or ", "播放中断。请降低画质或")}
            <button onClick={() => choose(i, lang, true, video.current?.currentTime || request?.time || 0)}>
              {t("retry", "重试")}
            </button>
          </p>}
          <div className={s.tools}>
            <span>{t("Episode ","第 ")}{number(i)}{t(""," 集")} &nbsp; / &nbsp; {stamp(chapters[i].duration[lang])}</span>
            <label className={s.quality}>
              {t("Quality", "画质")}
              <select value={quality} onChange={event => changeTrack(lang, event.target.value as Quality)}>
                <option value="auto">{t("Auto","自动")}{height && quality === "auto" ? " · " + height + "p" : ""}</option>
                <option value="1080">1080p</option>
                <option value="720">720p</option>
                <option value="360">360p</option>
              </select>
            </label>
            <a href={vtt} download>{t("Captions", "字幕")} ↓</a>
          </div>
          <div aria-live="polite">
            <h2>{episodes[i][lang][0]}</h2>
            <p>{episodes[i][lang][1]}</p>
          </div>
          <div className={s.links}>
            <a href={files + currentPack.file}>{t("Example files", "配套算例")} · {currentPack.size} ↓</a>
            {i < 6 ? <button onClick={() => choose(i+1,lang,true)}>{t("Next lesson", "下一集")} →</button> :
              <a href={explorer}>{t("Explore the results", "查看模拟结果")} →</a>}
          </div>
          <details key={playlist+"-transcript"} className={s.transcript}>
            <summary>{t("Transcript · Select a line to replay a step", "逐句讲稿 · 点击语句重播相应步骤")}</summary>
            <div>
              {chapters[i][lang].map(([start, line]) => (
                <button key={start} onClick={() => choose(i,lang,true,Number(start))}>
                  <span>{stamp(Number(start))}</span>{line}
                </button>
              ))}
            </div>
          </details>
        </div>
        <nav className={s.playlist} aria-label={t("Episodes", "全部课程")}>
          <div className={s.navTitle}>
            <strong>{t("7 lessons · 13:32", "共 7 集 · 12:21")}</strong>
            <label><input type="checkbox" checked={auto} onChange={event => setAuto(event.target.checked)} /> {t("Play next", "自动连播")}</label>
          </div>
          {episodes.map((item, j) => (
            <button className={s.episode} key={j} aria-current={i === j ? "true" : undefined} onClick={() => choose(j,lang,true)}>
              <Image src={poster(j,lang)} width={100} height={56} alt="" unoptimized />
              <span><small>{number(j)} &nbsp; / &nbsp; {stamp(chapters[j].duration[lang])}</small>{item[lang][0]}</span>
            </button>
          ))}
        </nav>
      </div>
      <ResultsPanel key={lang} language={lang} url={explorer} />
      <h2>{t("Practice files", "练习文件")}</h2>
      <div className={s.packs}>
        {packs.map(pack => (
          <a href={files+pack.file} key={pack.file}>
            <small>{t("Episodes","集数")} {pack.range} &nbsp; · &nbsp; ZIP {pack.size} ↓</small>
            <h3>{pack[lang][0]}</h3><p>{pack[lang][1]}</p>
          </a>
        ))}
      </div>
      <p className={s.note}>{t("The examples include results you can inspect without installing IM3D. To run a new calculation, use a compatible IM3D build and its matching data tables. The two-mesh exercise tests geometry import only. In that exercise, file1.ply2 describes the iron matrix. In the archived run, iron is the substrate and file1.ply2 describes the precipitates. Check the material IDs in each Config.in. Both language editions use synthetic narration.", "配套文件包含可直接查看的模拟结果。重新计算需要兼容的 IM3D 程序和配套数据表。双网格算例仅演示几何导入，其中 file1.ply2 描述铁基体。存档算例以铁为衬底，file1.ply2 描述析出相。请核对各自 Config.in 中的材料编号。中英文版本均使用合成语音。")}</p>
    </section>
  );
}

function ResultsPanel({ language, url }: { language: Language; url: string }) {
  const chinese = language === "zh";
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [selected, setSelected] = useState("");

  useEffect(() => {
    const viewer = frame.current;
    if (!viewer) return;
    let size: ResizeObserver | undefined;
    let selection: MutationObserver | undefined;
    function connect() {
      size?.disconnect();
      selection?.disconnect();
      const doc = viewer?.contentDocument;
      const content = doc?.querySelector("main");
      const slider = doc?.querySelector<HTMLInputElement>("#slider");
      const value = doc?.querySelector("#z");
      if (!doc || !content || !slider || !value || !value.textContent) return;
      function fit() {
        if (viewer && content) viewer.style.height = Math.ceil(content.getBoundingClientRect().height) + 2 + "px";
      }
      function update() {
        const channel = doc?.querySelector('#channels [aria-pressed="true"]')?.id;
        if (channel && slider) setSelected("&channel=" + encodeURIComponent(channel) + "&bin=" + slider.value);
      }
      fit();
      update();
      setLoaded(true);
      if (typeof ResizeObserver !== "undefined") {
        size = new ResizeObserver(fit);
        size.observe(content);
      }
      selection = new MutationObserver(update);
      selection.observe(value, { childList: true, subtree: true, characterData: true });
    }
    viewer.addEventListener("load", connect);
    connect();
    return () => {
      viewer.removeEventListener("load", connect);
      size?.disconnect();
      selection?.disconnect();
    };
  }, []);

  return (
    <aside className={s.explore} id="interactive-results">
      <a className={s.openResults} href={url + selected}>
        <div>
          <p className="eyebrow">{chinese ? "交互式结果" : "Interactive results"}</p>
          <h2>{chinese ? "辐照损伤的峰值在哪里？" : "Where does the damage peak?"}</h2>
          <p>{chinese
            ? "在这次铁镍铝模拟中，原子离位峰位于 9.5 nm，金离子注入峰位于 15.5 nm。点选深度曲线查看对应截面，也可以比较电子和声子的能量沉积。"
            : "In this Fe–Ni–Al simulation, displacements peak at 9.5 nm and implanted gold peaks at 15.5 nm. Select a depth on the graph to inspect its slice, or compare the two energy channels."}</p>
        </div>
        <span className="button button-primary">{chinese ? "打开完整视图" : "Open full view"} →</span>
      </a>
      <div className={s.resultBody}>
        {!loaded && <div className={s.loadingResult} role="status">
          {chinese ? "正在加载深度曲线和截面图…" : "Loading the depth profile and slice…"}
          <a href={url}>{chinese ? "打开模拟结果" : "Open the results"} →</a>
        </div>}
        <iframe ref={frame} title={chinese ? "铁镍铝模拟的深度曲线和截面" : "Fe–Ni–Al depth profiles and X–Y slices"}
          className={s.resultFrame} loading="lazy" src={url + "&embed=1"} />
      </div>
    </aside>
  );
}
