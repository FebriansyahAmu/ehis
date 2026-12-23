import type { Metadata } from "next";
import AntrianBerandaPage from "@/components/antrean/beranda/AntrianBerandaPage";
import { hariIni } from "@/lib/antrean/aturan/tanggal";
import { systemClock } from "@/lib/core/clock";

export const metadata: Metadata = { title: "Beranda — Antrean" };

export default function EhisAntrianBeranda() {
  return <AntrianBerandaPage hariIniServer={hariIni(systemClock.now())} />;
}
