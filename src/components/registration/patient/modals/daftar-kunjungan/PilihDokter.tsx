"use client";

// DPJP = dokter yang DITUGASKAN ke ruangan/poli terpilih (master.PenugasanRuangan) — kartu avatar
// inisial + nama + spesialis. Admisi dari SPRI: dokter yang ditetapkan SPRI diberi lencana, dan
// memilih dokter lain memunculkan peringatan (tidak memblokir).

import { useState, type ReactNode } from "react";
import { ClipboardList, ShieldCheck, TriangleAlert, UserX } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { MEDAN_INPUT } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import type { DokterListItemDTO } from "@/lib/api/dokter";
import { cn } from "@/lib/ui/utils";
import { GagalMuat, GrupKartu, KartuOpsi, TandaPilih, inisialDokter } from "./daftarShared";
import type { SpriDpjpHint } from "./config";

const BATAS_SARING = 6;

const normNama = (s: string) => s.toLowerCase().replace(/[.,]/g, "").replace(/\s+/g, " ").trim();
export function namaSama(a: string, b: string): boolean {
  const x = normNama(a);
  const y = normNama(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
}

export function PilihDokter({
  id, wajib, galat, lokasiTerpilih, namaLokasi, data, memuat, gagal, onUlang, value, onChange, spri,
}: {
  id: string;
  wajib?: boolean;
  galat?: string;
  /** Ruangan/poli sudah dipilih? Belum → petunjuk, bukan daftar. */
  lokasiTerpilih: boolean;
  namaLokasi: string;
  data: DokterListItemDTO[] | null;
  memuat: boolean;
  gagal: boolean;
  onUlang: () => void;
  value: string;
  onChange: (id: string, nama: string) => void;
  spri?: SpriDpjpHint;
}) {
  const [cari, setCari] = useState("");
  const label = "Dokter penanggung jawab (DPJP)";

  let isi: ReactNode = null;
  if (!lokasiTerpilih) {
    isi = (
      <p className="rounded-lg border border-dashed border-slate-300 px-3 py-2.5 text-xs text-muted-foreground">
        Pilih {namaLokasi} dulu — daftar dokter mengikuti penugasan ruangan.
      </p>
    );
  } else if (memuat) {
    isi = (
      <div aria-busy="true" aria-label="Memuat dokter" className="grid gap-2 @md:grid-cols-2 @3xl:grid-cols-3">
        {[0, 1].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
      </div>
    );
  } else if (gagal) {
    isi = <GagalMuat pesan="Daftar dokter gagal dimuat." onUlang={onUlang} />;
  } else if (!data || data.length === 0) {
    isi = (
      <Catatan nada="amber" ikon={UserX}>
        Belum ada dokter yang ditugaskan ke {namaLokasi} ini. Atur di Master › Mapping Hub › SDM Assignment
        {wajib ? "." : " — DPJP bisa ditetapkan kemudian."}
      </Catatan>
    );
  }

  const expected = spri?.nama?.trim() ?? "";
  const terpilih = data?.find((d) => d.id === value);
  const cocokSpri = !!(expected && terpilih && namaSama(terpilih.namaTampil, expected));
  const bedaSpri = !!(expected && terpilih && !cocokSpri);

  const q = cari.trim().toLowerCase();
  const tampil = (data ?? []).filter(
    (d) => !q || d.id === value || d.namaTampil.toLowerCase().includes(q) || d.spesialisLabel.toLowerCase().includes(q),
  );

  return (
    <div className="flex flex-col gap-2">
      {isi ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-[11px] font-medium text-slate-600">{label}</p>
          {isi}
          {galat && <p className="text-[11px] text-rose-700">{galat}</p>}
        </div>
      ) : (
        <GrupKartu
          id={id}
          label={label}
          wajib={wajib}
          galat={galat}
          hint={`${data!.length} dokter bertugas di ${namaLokasi} ini.`}
          value={value}
          onChange={(v) => onChange(v, data!.find((d) => d.id === v)?.namaTampil ?? "")}
          className="@md:grid-cols-2 @3xl:grid-cols-3"
          aksi={
            data!.length > BATAS_SARING && (
              <div className="@lg:max-w-xs">
                <label htmlFor={`${id}-saring`} className="sr-only">Cari dokter</label>
                <Input
                  id={`${id}-saring`}
                  type="search"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari nama / spesialis…"
                  autoComplete="off"
                  className={cn(MEDAN_INPUT, "h-8")}
                />
              </div>
            )
          }
        >
          {tampil.map((d) => {
            const dariSpri = !!expected && namaSama(d.namaTampil, expected);
            return (
              <KartuOpsi key={d.id} value={d.id}>
                <span
                  aria-hidden="true"
                  className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-[10px] font-semibold text-slate-600 ring-1 ring-slate-200 group-data-[state=checked]/opsi:bg-emerald-600 group-data-[state=checked]/opsi:text-white group-data-[state=checked]/opsi:ring-emerald-600"
                >
                  {inisialDokter(d.namaTampil)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-slate-900">{d.namaTampil}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted-foreground">
                    {d.spesialisLabel}
                    {dariSpri && (
                      <span className="rounded bg-white px-1 py-px text-[10px] font-medium text-emerald-800 ring-1 ring-emerald-200 ring-inset">
                        DPJP SPRI
                      </span>
                    )}
                  </span>
                </span>
                <TandaPilih />
              </KartuOpsi>
            );
          })}
          {tampil.length === 0 && (
            <p className="col-span-full rounded-lg bg-slate-50 px-3 py-2 text-xs text-muted-foreground">
              Tidak ada dokter yang cocok dengan “{cari.trim()}”.
            </p>
          )}
        </GrupKartu>
      )}

      {expected && (
        <Catatan
          nada={bedaSpri ? "amber" : cocokSpri ? "emerald" : "slate"}
          ikon={bedaSpri ? TriangleAlert : cocokSpri ? ShieldCheck : ClipboardList}
          judul={bedaSpri ? "DPJP berbeda dari SPRI" : cocokSpri ? "DPJP sesuai SPRI" : "DPJP ditetapkan SPRI"}
        >
          SPRI menetapkan <span className="font-semibold">{expected}</span>
          {spri?.smf ? ` · SMF ${spri.smf}` : ""}
          {bedaSpri && <> — Anda memilih <span className="font-semibold">{terpilih!.namaTampil}</span>. Pastikan perubahan ini disengaja.</>}
        </Catatan>
      )}
    </div>
  );
}
