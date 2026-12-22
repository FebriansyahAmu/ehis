"use client";

// ANT6 — Padanan kode poli RS ↔ kode poli BPJS (HFIS). Kode yang berbeda disorot karena itulah yang
// sering salah kirim. Data masih contoh (refMock) sampai WS `ref/poli` tersambung.

import { useId, useState } from "react";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/bpjs/shared/CopyButton";
import { KepalaKartu, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, KolomSaring, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { POLI_HFIS_MAP, type PoliHfisRef } from "@/lib/antrean/refMock";

type Saring = "semua" | "beda" | "nonaktif";

const COCOK: Record<Saring, (p: PoliHfisRef) => boolean> = {
  semua: () => true,
  beda: (p) => p.rsKode !== p.bpjsKode,
  nonaktif: (p) => !p.aktif,
};

export function PoliHfisTab() {
  const id = useId();
  const [q, setQ] = useState("");
  const [saring, setSaring] = useState<Saring>("semua");
  const kata = q.trim().toLowerCase();
  const rows = POLI_HFIS_MAP.filter((p) => COCOK[saring](p) && (!kata || `${p.rsKode} ${p.rsNama} ${p.bpjsKode} ${p.bpjsNama}`.toLowerCase().includes(kata)));
  const jumlah = (s: Saring) => POLI_HFIS_MAP.filter(COCOK[s]).length;

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Padanan kode poli" deskripsi="Kode BPJS dipakai saat mengirim antrean ke Antrol">
          <BadgeNada tone="slate">Data contoh</BadgeNada>
        </KepalaKartu>
        <div className="flex flex-wrap items-center gap-2 px-4">
          <SegmenFilter<Saring>
            label="Saring poli"
            value={saring}
            onChange={setSaring}
            opsi={[
              { value: "semua", label: "Semua", jumlah: jumlah("semua") },
              { value: "beda", label: "Kode berbeda", jumlah: jumlah("beda") },
              { value: "nonaktif", label: "Nonaktif", jumlah: jumlah("nonaktif") },
            ]}
          />
          <KolomSaring id={`${id}-cari`} value={q} onChange={setQ} label="Cari poli" placeholder="Nama atau kode poli" />
        </div>
        {rows.length === 0 ? (
          <SaringKosong
            pesan={saring === "nonaktif" && !kata ? "Semua poli aktif di HFIS." : "Tidak ada poli yang cocok."}
            onReset={() => {
              setSaring("semua");
              setQ("");
            }}
          />
        ) : (
          <div role="region" tabIndex={0} aria-labelledby={`${id}-judul`} className="@container relative overflow-x-auto outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">
                    Poli rumah sakit
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Poli BPJS
                  </th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const beda = p.rsKode !== p.bpjsKode;
                  return (
                    <tr key={p.rsKode} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                      <th scope="row" className="px-4 py-2 font-medium">
                        {p.rsNama}
                        <span className="block text-[11px] font-normal text-muted-foreground tabular-nums">{p.rsKode}</span>
                      </th>
                      <td className="px-3 py-2">
                        {p.bpjsNama}
                        <span className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                          <span className="font-semibold text-foreground">{p.bpjsKode}</span>
                          <CopyButton value={p.bpjsKode} label={`kode BPJS ${p.rsNama}`} />
                          {beda && <BadgeNada tone="amber">Beda dari kode RS</BadgeNada>}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-right">
                        <BadgeNada tone={p.aktif ? "emerald" : "slate"} titik>
                          {p.aktif ? "Aktif" : "Nonaktif"}
                        </BadgeNada>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Card>
  );
}
