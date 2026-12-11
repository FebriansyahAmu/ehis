"use client";

// Seksi 1 — Tindakan & pemberi informasi. Tindakan dicari dari katalog yang ter-assign ruangan
// (boleh nama sendiri bila di luar katalog); dokter pelaksana dari roster dokter ruangan (boleh nama
// lain). Pemberi informasi bawaan = dokter pelaksana (PMK 290/2008: dokter yang merawat / anggota tim).

import { useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PilihReferensi } from "@/components/shared/medical-records/rujukanKeluar/PilihReferensi";
import type { TindakanTersediaDTO } from "@/lib/api/master/tindakanTersedia";
import type { FieldIc } from "@/lib/informed-consent/aturanIc";
import { Bidang, Galat, Seksi, idField, idGalat } from "./icUi";
import type { IsianIc } from "./icForm";

export interface SeksiTindakanProps {
  idDasar: string;
  isian: IsianIc;
  ubah: (patch: Partial<IsianIc>, field?: FieldIc) => void;
  galat: Partial<Record<FieldIc, string>>;
  katalog: TindakanTersediaDTO[];
  dokter: string[];
}

const label = (k: string) => k.replace(/_/g, " ");

export function SeksiTindakan({ idDasar, isian, ubah, galat, katalog, dokter }: SeksiTindakanProps) {
  const muatTindakan = useCallback(async (q: string) => {
    const kata = q.toLowerCase();
    return katalog
      .filter((t) => !kata || `${t.nama} ${t.kode}`.toLowerCase().includes(kata))
      .slice(0, 40)
      .map((t) => ({ kode: t.kode, nama: t.nama }));
  }, [katalog]);

  const muatDokter = useCallback(async (q: string) => {
    const kata = q.toLowerCase();
    return dokter.filter((d) => !kata || d.toLowerCase().includes(kata)).map((d) => ({ kode: "", nama: d }));
  }, [dokter]);

  const gTindakan = galat.tindakan;
  const gDokter = galat.dokter;
  const kategori = isian.tindakan.kategori;

  return (
    <Seksi nomor={1} judul="Tindakan & pemberi informasi" ket="Tindakan yang dimintakan persetujuan dan dokter yang menjelaskannya.">
      <div className="grid gap-3 @2xl:grid-cols-2">
        <Bidang
          label="Tindakan kedokteran" wajib htmlFor={idField(idDasar, "tindakan")}
          petunjuk={isian.tindakan.nama
            ? (isian.tindakan.id ? `Dari katalog ruangan${kategori ? ` · ${label(kategori)}` : ""}` : "Nama sendiri (di luar katalog ruangan)")
            : "Cari dari katalog ruangan atau ketik nama tindakan."}
          galat={<Galat id={idGalat(idDasar, "tindakan")} pesan={gTindakan} />}
        >
          <PilihReferensi
            id={idField(idDasar, "tindakan")}
            value={isian.tindakan.nama ? { kode: katalog.find((t) => t.id === isian.tindakan.id)?.kode ?? "", nama: isian.tindakan.nama } : null}
            onChange={(v) => {
              const t = v ? katalog.find((x) => x.nama === v.nama && x.kode === v.kode) : undefined;
              const nama = v?.nama ?? "";
              const butir = isian.informasi.tindakan;
              ubah({
                tindakan: t ? { id: t.id, nama: t.nama, kategori: t.kategori } : { nama },
                // Isi butir "Tindakan kedokteran" otomatis bila masih kosong / sama dengan pilihan lama.
                ...(!butir.isi.trim() || butir.isi === isian.tindakan.nama
                  ? { informasi: { ...isian.informasi, tindakan: { isi: nama, dipahami: false } } }
                  : {}),
              }, "tindakan");
            }}
            muat={muatTindakan}
            kunciMuat={String(katalog.length)}
            bebas
            placeholder="Pilih tindakan…"
            cariPlaceholder="Cari nama atau kode tindakan…"
            invalid={!!gTindakan}
            describedBy={gTindakan ? idGalat(idDasar, "tindakan") : undefined}
          />
        </Bidang>

        <Bidang
          label="Dokter pelaksana" wajib htmlFor={idField(idDasar, "dokter")}
          petunjuk={dokter.length ? "Dokter yang ditugaskan di ruangan ini." : "Belum ada dokter ditugaskan di ruangan — ketik nama dokter."}
          galat={<Galat id={idGalat(idDasar, "dokter")} pesan={gDokter} />}
        >
          <PilihReferensi
            id={idField(idDasar, "dokter")}
            value={isian.dokterPelaksana ? { kode: "", nama: isian.dokterPelaksana } : null}
            onChange={(v) => ubah({ dokterPelaksana: v?.nama ?? "" }, "dokter")}
            muat={muatDokter}
            kunciMuat={String(dokter.length)}
            bebas
            placeholder="Pilih dokter…"
            cariPlaceholder="Cari nama dokter…"
            invalid={!!gDokter}
            describedBy={gDokter ? idGalat(idDasar, "dokter") : undefined}
          />
        </Bidang>
      </div>

      <div className="flex flex-col gap-2 rounded-lg bg-slate-50 px-3 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor={`${idDasar}-pemberi-sama`} className="text-[12px] font-medium text-slate-700">
            Pemberi informasi sama dengan dokter pelaksana
          </Label>
          <Switch
            id={`${idDasar}-pemberi-sama`}
            checked={isian.pemberiSama}
            onCheckedChange={(v) => ubah({ pemberiSama: v })}
          />
        </div>
        {!isian.pemberiSama && (
          <Bidang label="Nama pemberi informasi" htmlFor={`${idDasar}-pemberi`} petunjuk="Dokter lain dalam tim yang menjelaskan kepada pasien/keluarga.">
            <Input
              id={`${idDasar}-pemberi`}
              value={isian.pemberiInformasi}
              onChange={(e) => ubah({ pemberiInformasi: e.target.value })}
              placeholder="dr. …"
              className="h-8 bg-white text-xs"
            />
          </Bidang>
        )}
      </div>
    </Seksi>
  );
}
