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

export default function SeriesPlayer() {
  const [lang, setLang] = useState<Language>("en");
  const [i, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  const [failed, setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const pending = useRef({ time: 0, play: false, captions: false, speed: 1 });
  const english = lang === "en";
  const t = (en: string, zh: string) => english ? en : zh;
  const filename = "im3d-" + number(i) + "-" + lang + ".mp4";
  const mp4 = base + "media/" + filename;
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
    };
    readLocation();
    window.addEventListener("popstate", readLocation);
    return () => window.removeEventListener("popstate", readLocation);
  }, []);

  function choose(next: number, language: Language, play: boolean, time = 0) {
    const el = video.current;
    if (!el) return;
    if (next === i && language === lang) {
      el.currentTime = time;
      if (play) void el.play().catch(() => {});
    } else {
      pending.current = {
        time, play, speed: el.playbackRate,
        captions: Array.from(el.textTracks).some(track =>
          (track.kind === "captions" || track.kind === "subtitles") && track.mode === "showing"
        ),
      };
      el.pause();
      setFailed(false);
      setIndex(next);
      setLang(language);
      window.history.replaceState(window.history.state, "", "?ep=" + (next + 1) + "&lang=" + language);
    }
    if (play && el.getBoundingClientRect().top < 50) el.scrollIntoView({ block: "start" });
  }

  function switchLanguage(to: Language) {
    const el = video.current;
    if (!el || lang === to) return;
    const time = el.ended ? 0 : matchingTime(i, lang, to, el.currentTime);
    choose(i, to, !el.paused && !el.ended, time);
  }

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const { time, play, captions, speed } = pending.current;
    el.playbackRate = speed;
    const seek = () => {
      if (time > 0) el.currentTime = Math.min(time, el.duration);
    };
    // WebKit can reset the external track while loading embedded MP4 subtitles.
    const restoreCaptions = () => {
      const track = el.querySelector("track")?.track;
      if (captions && track) track.mode = "showing";
    };
    if (el.readyState >= 2) restoreCaptions();
    else el.addEventListener("loadeddata", restoreCaptions, { once: true });
    if (el.readyState > 0) seek();
    else {
      el.addEventListener("loadedmetadata", seek, { once: true });
      if (time > 0) el.preload = "metadata";
    }
    if (play) void el.play().catch(() => {});
    return () => {
      el.removeEventListener("loadedmetadata", seek);
      el.removeEventListener("loadeddata", restoreCaptions);
    };
  }, [mp4]);

  return (
    <section className={s.course} lang={english ? "en" : "zh-CN"}>
      <header className={s.heading}>
        <div>
          <p className="eyebrow">{t("Primary radiation damage", "初级辐照损伤")}</p>
          <h1>{t("IM3D video tutorials", "IM3D 视频教程")}</h1>
        </div>
        <div className={s.languages} role="group" aria-label={t("Narration language", "解说语言")}>
          <button lang="en" aria-pressed={english} onClick={() => switchLanguage("en")}>English</button>
          <button lang="zh-CN" aria-pressed={!english} onClick={() => switchLanguage("zh")}>中文</button>
        </div>
      </header>
      <div className={s.layout}>
        <div className={s.lesson}>
          <video ref={video} key={mp4} className={s.film} src={mp4} controls playsInline
            preload="none" poster={poster(i,lang)} aria-label={episodes[i][lang][0]}
            onError={({ currentTarget }) => {
              if (currentTarget.src === files + filename) setFailed(true);
              else currentTarget.src = files + filename;
            }} onPlaying={() => setFailed(false)}
            onEnded={() => {if (auto && i < 6) choose(i+1,lang,true);}}>
            <track kind="captions" srcLang={t("en","zh-CN")} src={vtt} label={languageName} />
          </video>
          {failed && <p className={s.error} role="alert">{t("If playback is unavailable, download the MP4 below.", "如果无法在线播放，请下载下方的 MP4 文件。")}</p>}
          <div className={s.tools}>
            <span>{t("Episode ","第 ")}{number(i)}{t(""," 集")} &nbsp; / &nbsp; {stamp(chapters[i].duration[lang])}</span>
            <a href={files + filename} download>{t("Download MP4", "下载 MP4")} ↓</a>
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
          <details key={mp4+"-transcript"} className={s.transcript}>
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
      <aside className={s.explore}>
        <div>
          <p className="eyebrow">{t("Interactive results", "交互式结果")}</p>
          <h2>{t("Where does the damage peak?", "辐照损伤的峰值在哪里？")}</h2>
          <p>{t("Pick a point on a depth profile to inspect the corresponding slice of the Fe–Ni–Al simulation. Compare implantation, displacements and the two energy channels.", "选择深度曲线上的任意位置，查看铁镍铝模拟中对应的切片，比较注入离子、原子位移与两个能量通道。")}</p>
        </div>
        <a className="button button-primary" href={explorer}>{t("Explore the data", "探索模拟数据")} →</a>
      </aside>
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
