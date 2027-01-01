"use client";

import { useCallback, useState } from "react";
import { BadgeCheck, HeartPulse, PencilLine, Printer } from "lucide-react";
import { Catatan, TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { CetakBatasTerapi } from "@/components/cetakan/batasTerapi/CetakBatasTerapi";
import type { PasienFormulir } from "@/components/cetakan/batasTerapi/LembarBatasTerapi";
import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { UUID_RE } from "@/components/shared/medical-records/ventilator/ventilatorUi";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { getBatasTerapi, putuskanBatasTerapi } from "@/lib/api/batasTerapi/batasTerapi";
import { penetapanAsal } from "@/lib/batas-terapi/berlaku";
import type { IzinUbah } from "@/lib/batas-terapi/izin";
import { ARTI_STATUS, tanpaResusitasi } from "@/lib/batas-terapi/status";
import { kirimPasti, perluMuatUlang } from "@/lib/draf/kirimPasti";
import { MAKS_URAIAN, type BatasTerapiDTO, type PutuskanBatasInput } from "@/lib/schemas/batasTerapi/batasTerapi";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { DialogTinjau } from "./DialogTinjau";
import { FormKeputusan } from "./FormKeputusan";
import { DRAF_BATAS_TERAPI } from "./isianBatas";
import { KartuStatus } from "./KartuStatus";
import { PertemuanKeluarga } from "./PertemuanKeluarga";
import { RiwayatKeputusan } from "./RiwayatKeputusan";

const JEDA_MS = 60_000;

const KET_IZIN: Record<Exclude<IzinUbah, "Semua">, string> = {
  Cabut: "Kunjungan IGD ini sudah selesai. Sampai pasien diterima di bangsal, statusnya hanya bisa dikembalikan ke resusitasi penuh.",
  Tidak: "Kunjungan ini sudah selesai, jadi statusnya hanya bisa dilihat di sini.",
};

interface Props {
  kunjunganId: string;
  pasien: PasienFormulir;
}

export function BatasTerapiTab({ kunjunganId, pasien }: Props) {
  return UUID_RE.test(kunjunganId)
    ? <IsiTab kunjunganId={kunjunganId} pasien={pasien} />
    : <Catatan>Status resusitasi hanya tersedia untuk kunjungan yang terdaftar.</Catatan>;
}

function IsiTab({ kunjunganId, pasien }: Props) {
  const { data, galat, muat, segarkan, ganti } = useMuat(useCallback(
    (signal: AbortSignal, _lama: BatasTerapiDTO | null, latar: boolean) => getBatasTerapi(kunjunganId, signal, latar),
    [kunjunganId],
  ));
  const [form, setForm] = useState<"draf" | "klik" | null>(() => (DRAF_BATAS_TERAPI.baca(kunjunganId) ? "draf" : null));
  const [dialog, setDialog] = useState<"tinjau" | "cabut" | "cetak" | null>(null);
  useBerkala(segarkan, JEDA_MS);

  if (!data) {
    return galat
      ? <GalatSederhana judul="Status resusitasi tidak bisa dimuat. Selama belum terlihat, resusitasi tetap dilakukan" pesan={galat} onUlang={() => void muat()} />
      : <Skeleton aria-label="Memuat status resusitasi" className="h-72 rounded-xl" />;
  }

  const { berlaku, izin, bisaMencabut, riwayat } = data;
  const pemutus = izin === "Semua" ? data.dokterSendiri : null;
  const dibatasi = berlaku && tanpaResusitasi(berlaku.status) ? berlaku : null;
  const mengisi = form !== null && pemutus !== null;
  const tutup = () => setDialog(null);

  const putuskan = (input: PutuskanBatasInput) =>
    kirimPasti(`batas-terapi:${kunjunganId}`, input, (isi, id) => putuskanBatasTerapi(kunjunganId, isi, id));

  function pasang(tersimpan: BatasTerapiDTO, judul: string) {
    if (ganti(tersimpan)) void muat();
    setForm(null);
    if (tersimpan.berlaku) toast.success(judul, ARTI_STATUS[tersimpan.berlaku.status].label);
  }

  async function putuskanLangsung(input: PutuskanBatasInput, judul: string) {
    try {
      pasang(await putuskan(input), judul);
    } catch (e) {
      if (perluMuatUlang(e)) void muat();
      throw e;
    }
  }

  const tombol = (
    <div className="flex flex-wrap items-center gap-1.5">
      {pemutus && !mengisi && (
        <Button type="button" size="xs" variant={dibatasi ? "outline" : "default"} onClick={() => setForm("klik")} className={cn(SENTUH, dibatasi ? "bg-white" : TOMBOL_UTAMA)}>
          <PencilLine aria-hidden="true" /> {berlaku ? "Ubah" : "Tetapkan status"}
        </Button>
      )}
      {dibatasi && pemutus && data.ringkas.tinjau && !mengisi && (
        <Button type="button" size="xs" onClick={() => setDialog("tinjau")} className={cn(SENTUH, TOMBOL_UTAMA)}><BadgeCheck aria-hidden="true" /> Tetap berlaku</Button>
      )}
      {dibatasi && (
        <Button type="button" size="xs" variant="outline" onClick={() => setDialog("cetak")} className={cn(SENTUH, "bg-white")}><Printer aria-hidden="true" /> Cetak formulir</Button>
      )}
      {dibatasi && bisaMencabut && izin !== "Tidak" && !mengisi && (
        <Button type="button" size="xs" variant="outline" onClick={() => setDialog("cabut")} className={cn(SENTUH, "bg-white text-emerald-800")}><HeartPulse aria-hidden="true" /> Kembali ke resusitasi penuh</Button>
      )}
    </div>
  );

  return (
    <div data-accent="emerald" className="@container flex flex-col gap-4 text-foreground">
      {galat && <GalatSederhana judul="Status terbaru tidak bisa dimuat. Yang tampil mungkin sudah berubah" pesan={galat} onUlang={() => void muat()} />}
      <KartuStatus state={data} aksi={tombol} />
      {izin !== "Semua" && <Catatan>{KET_IZIN[izin]}</Catatan>}
      {izin === "Semua" && !pemutus && !berlaku && <Catatan>Status resusitasi ditetapkan dokter dari akunnya sendiri.</Catatan>}
      {mengisi && (
        <FormKeputusan
          key={berlaku?.id ?? "baru"}
          kunjunganId={kunjunganId}
          state={data}
          pemutus={pemutus}
          fokus={form === "klik"}
          onPutuskan={putuskan}
          onTersimpan={(tersimpan) => pasang(tersimpan, "Status resusitasi ditetapkan")}
          onMuatUlang={muat}
          onTutup={() => setForm(null)}
        />
      )}
      <PertemuanKeluarga kunjunganId={kunjunganId} terkunci={izin !== "Semua"} />
      <RiwayatKeputusan riwayat={riwayat} />

      {dialog === "tinjau" && berlaku && (
        <DialogTinjau
          status={ARTI_STATUS[berlaku.status].label}
          onKirim={(catatan) => putuskanLangsung({ aksi: "Tinjau", menggantikan: berlaku.id, catatan }, "Hasil tinjauan tersimpan")}
          onTutup={tutup}
        />
      )}
      {dialog === "cabut" && berlaku && (
        <DialogAlasan
          judul="Kembali ke resusitasi penuh?"
          deskripsi="Berlaku sekarang juga. Bila jantung atau napas pasien berhenti, RJP dan bantuan hidup lain diberikan. Keputusan sebelumnya tetap tersimpan di riwayat."
          simpan="Kembali ke resusitasi penuh"
          maks={MAKS_URAIAN}
          onKirim={(alasan) => putuskanLangsung({ aksi: "Cabut", menggantikan: berlaku.id, alasan }, "Kembali ke resusitasi penuh")}
          onTutup={tutup}
        />
      )}
      {dialog === "cetak" && dibatasi && (
        <CetakBatasTerapi pasien={pasien} keputusan={penetapanAsal(riwayat, dibatasi)} tinjauan={dibatasi.aksi === "Tinjau" ? dibatasi : null} onTutup={tutup} />
      )}
    </div>
  );
}
