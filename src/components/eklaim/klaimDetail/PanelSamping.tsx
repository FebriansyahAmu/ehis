"use client";

// Kolom samping detail klaim: kesiapan final (gerbang EKL-FR-F2/F3 — tiap syarat dengan tautan
// perbaikan), tenggat pengajuan bulan layanan, episode kunjungan (IGD → rawat inap = 1 SEP) beserta
// Encounter SATUSEHAT tiap kunjungan, dan status pengiriman ke pusat data Kemenkes & BPJS.
// `polos` = tanpa kartu & judul h3 — dipakai di dalam Sheet pratinjau klaim (worklist), supaya tidak
// ada kartu di dalam panel.
// Komponen shadcn: Card · Badge · Button (DaftarSyarat).

import { useId, type ReactNode } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import CopyValueButton from "@/components/shared/CopyValueButton";
import type { EpisodeKunjunganDTO, KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { labelBulan, tglKalender, waktu } from "../shared/klaimLabel";
import { BadgeNada, DaftarSyarat, KARTU, Tenggat } from "../shared/klaimUi";

const UNIT: Record<EpisodeKunjunganDTO["unit"], string> = { IGD: "IGD", RawatJalan: "Rawat jalan", RawatInap: "Rawat inap" };

const KIRIM: Record<KlaimDetailDTO["kirim"]["status"], { label: string; tone: "slate" | "amber" | "emerald" | "rose" }> = {
  belum: { label: "Belum dikirim", tone: "slate" },
  antre: { label: "Dalam antrean kirim", tone: "amber" },
  ditahan: { label: "Antrean ditahan", tone: "rose" },
  terkirim: { label: "Terkirim", tone: "emerald" },
  gagal: { label: "Gagal dikirim", tone: "rose" },
};

function Bagian({ judul, polos, children }: { judul: string; polos: boolean; children: ReactNode }) {
  const id = useId();
  const Judul = polos ? "h3" : "h2";
  const isi = (
    <section aria-labelledby={id} className={polos ? "flex flex-col gap-2.5" : "flex flex-col gap-2.5 px-4 py-3.5"}>
      <Judul id={id} className="text-xs font-semibold">
        {judul}
      </Judul>
      {children}
    </section>
  );
  return polos ? isi : <Card className={KARTU}>{isi}</Card>;
}

export default function PanelSamping({ klaim, polos = false }: { klaim: KlaimDetailDTO; polos?: boolean }) {
  const { kesiapan, kirim } = klaim;
  const kurang = kesiapan.syarat.filter((s) => s.status === "kurang").length;
  const p = polos;

  return (
    <div className={polos ? "flex flex-col gap-5" : "flex flex-col gap-3"}>
      <Bagian polos={p} judul="Kesiapan final klaim">
        <BadgeNada tone={kesiapan.bisaFinal ? "emerald" : "amber"} titik className="w-fit">
          {kesiapan.bisaFinal ? "Semua syarat terpenuhi" : `${kurang} syarat belum terpenuhi`}
        </BadgeNada>
        <DaftarSyarat syarat={kesiapan.syarat} />
        {kesiapan.gerbangSeb === "peringatan" && (
          <p className="border-t border-slate-100 pt-2 text-[11px] text-muted-foreground">
            Syarat RME (TTE, NIK Dukcapil, SATUSEHAT) masih peringatan untuk bulan layanan{" "}
            {labelBulan(klaim.tenggat.bulanLayanan)} dan baru memblokir final mulai bulan layanan Juni 2027.
          </p>
        )}
      </Bagian>

      <Bagian polos={p} judul="Tenggat pengajuan">
        <Tenggat tenggat={klaim.tenggat} />
        <p className="text-[11px] text-muted-foreground tabular-nums">Kedaluwarsa {tglKalender(klaim.tenggat.kedaluwarsa)}</p>
      </Bagian>

      <Bagian polos={p} judul={klaim.episode.length > 1 ? "Episode (1 SEP)" : "Kunjungan"}>
        <ol className="flex flex-col gap-2">
          {klaim.episode.map((e) => (
            <li key={e.kunjunganId} className="flex flex-col gap-0.5 rounded-lg bg-slate-50 px-2.5 py-2">
              <span className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                {UNIT[e.unit]}
                {e.peran === "pra_admisi" && <BadgeNada tone="slate">Pra-admisi</BadgeNada>}
              </span>
              {e.ruangan && <span className="text-[11px] text-muted-foreground">{e.ruangan}</span>}
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {waktu(e.masukAt)} – {e.keluarAt ? waktu(e.keluarAt) : "masih dirawat"}
              </span>
              {e.encounter.status === "terkirim" && e.encounter.id ? (
                <span className="flex min-w-0 items-center gap-0.5 text-[11px] text-emerald-900">
                  <span className="shrink-0 text-muted-foreground">Encounter</span>
                  <span className="min-w-0 truncate font-medium tabular-nums" title={e.encounter.id}>
                    {e.encounter.id}
                  </span>
                  <CopyValueButton value={e.encounter.id} label={`Encounter SATUSEHAT ${UNIT[e.unit]}`} />
                </span>
              ) : (
                <span className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-amber-900">
                  Encounter belum terkirim ke SATUSEHAT
                  <Link href="/ehis-fhir/kunjungan" className="font-medium text-amber-950 underline-offset-2 hover:underline">
                    Kirim<span className="sr-only"> Encounter {UNIT[e.unit]}</span>
                  </Link>
                </span>
              )}
            </li>
          ))}
        </ol>
      </Bagian>

      <Bagian polos={p} judul="Pengiriman">
        <BadgeNada tone={KIRIM[kirim.status].tone} className="w-fit">
          {KIRIM[kirim.status].label}
        </BadgeNada>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
          <dt className="text-muted-foreground">Kemenkes</dt>
          <dd className="tabular-nums">{kirim.kemkesAt ? waktu(kirim.kemkesAt) : "—"}</dd>
          <dt className="text-muted-foreground">BPJS</dt>
          <dd className="tabular-nums">{kirim.bpjsAt ? waktu(kirim.bpjsAt) : "—"}</dd>
        </dl>
        {kirim.keterangan && <p className="text-[11px] text-muted-foreground">{kirim.keterangan}</p>}
      </Bagian>
    </div>
  );
}
