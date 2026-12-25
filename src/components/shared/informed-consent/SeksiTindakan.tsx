"use client";

import { useCallback } from "react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import type { DaftarDokter } from "@/components/shared/dokter/useDokterKunjungan";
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
  dokter: DaftarDokter;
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

  const gTindakan = galat.tindakan;
  const gDokter = galat.dokter;
  const gPemberi = galat.pemberi;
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
          galat={<Galat id={idGalat(idDasar, "dokter")} pesan={gDokter} />}
        >
          <PilihDokter
            id={idField(idDasar, "dokter")}
            daftar={dokter}
            pegawaiId={isian.dokterPelaksanaId}
            nama={isian.dokterPelaksana}
            onPilih={(d) => ubah({ dokterPelaksana: d.nama, dokterPelaksanaId: d.pegawaiId }, "dokter")}
            salah={!!gDokter}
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
          <Bidang
            label="Pemberi informasi" wajib htmlFor={idField(idDasar, "pemberi")}
            petunjuk="Dokter lain dalam tim yang menjelaskan kepada pasien atau keluarga."
            galat={<Galat id={idGalat(idDasar, "pemberi")} pesan={gPemberi} />}
          >
            <PilihDokter
              id={idField(idDasar, "pemberi")}
              daftar={dokter}
              pegawaiId={isian.pemberiInformasiId}
              nama={isian.pemberiInformasi}
              onPilih={(d) => ubah({ pemberiInformasi: d.nama, pemberiInformasiId: d.pegawaiId }, "pemberi")}
              salah={!!gPemberi}
              describedBy={gPemberi ? idGalat(idDasar, "pemberi") : undefined}
            />
          </Bidang>
        )}
      </div>
    </Seksi>
  );
}
