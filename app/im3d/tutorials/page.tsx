import type { Metadata } from "next";
import { Breadcrumbs } from "../../components/site-shell";
import SeriesPlayer from "./series-player";

export const metadata: Metadata = {
  title: "IM3D tutorials · Primary radiation damage",
  description:
    "Learn IM3D in seven short videos in English and Mandarin. Run a bulk iron calculation, build CSG and FETM geometries and plot primary radiation damage in Fe–Ni–Al.",
  alternates: { canonical: "/im3d/tutorials/" },
  openGraph: {
    title: "IM3D video tutorials · Particle Solid Lab",
    description: "Seven bilingual lessons with simulation files and an interactive depth profile.",
    url: "/im3d/tutorials/",
    images: [{ url: "/im3d/tutorials/covers/01.jpg", width: 1280, height: 720 }],
  },
};

export default function Tutorials() {
  return (
    <div className="shell">
      <Breadcrumbs items={[
        { label: "Research", href: "/research" },
        { label: "IM3D", href: "/im3d" },
        { label: "Video tutorials" },
      ]} />
      <SeriesPlayer />
    </div>
  );
}
