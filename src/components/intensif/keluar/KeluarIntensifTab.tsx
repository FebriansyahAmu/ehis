"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { UUID_RE } from "@/components/shared/medical-records/ventilator/ventilatorUi";
import { Skeleton } from "@/components/ui/skeleton";
import { useBerkala } from "@/hooks/useBerkala";
import { useMuat } from "@/hooks/useMuat";
import { getKeluarIntensif } from "@/lib/api/intensif/keluar";
import { kekurangan } from "@/lib/intensif/keluar";
import { emitRecordChange } from "@/lib/realtime/recordBus";
import type { KeluarIntensifDTO } from "@/lib/schemas/intensif/keluar";
import { KeluarLain } from "./KeluarLain";
import { KepalaKeluar, type CaraKeluar } from "./KepalaKeluar";
import { LangkahKeluar } from "./LangkahKeluar";
import { LangkahKesiapan } from "./LangkahKesiapan";
import { LangkahLembar } from "./LangkahLembar";
import { LangkahObat } from "./LangkahObat";
import { LangkahSerah } from "./LangkahSerah";
import { LangkahTujuan } from "./LangkahTujuan";
import { langkahBerikut, susunLangkah, type KunciLangkah } from "./susunLangkah";
import type { BukaTab } from "./tabTujuan";

const SEGARKAN_MS = 30_000;

interface Props {
  kunjunganId: string;
  onBukaTab: BukaTab;
}

export function KeluarIntensifTab(props: Props) {
  return UUID_RE.test(props.kunjunganId) ? <IsiTab {...props} /> : <Catatan>Keluar dari ruangan intensif hanya tersedia untuk kunjungan yang terdaftar.</Catatan>;
}

function IsiTab({ kunjunganId, onBukaTab }: Props) {
  const { data, galat, muat, segarkan } = useMuat(useCallback(async (signal: AbortSignal, lama: KeluarIntensifDTO | null, latar: boolean) => {
    const berikut = await getKeluarIntensif(kunjunganId, signal, latar);
    if (lama && lama.tempat?.nama !== berikut.tempat?.nama) emitRecordChange(kunjunganId, "lokasi");
    return berikut;
  }, [kunjunganId]));
  const [cara, setCara] = useState<CaraKeluar>("Pindah");
  useBerkala(segarkan, SEGARKAN_MS);

  if (!data) {
    return galat
      ? <GalatSederhana judul="Halaman ini tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />
      : <Skeleton aria-label="Memuat data keluar intensif" className="h-96 rounded-xl" />;
  }

  const { tempat, syarat, mutasi } = data;
  if (!tempat) return <Catatan>Pasien tidak sedang di ruangan intensif.</Catatan>;
  const pindah = mutasi.pending?.keluarIntensif ? mutasi.pending : null;

  return (
    <div data-accent="emerald" className="@container flex flex-col gap-4 text-foreground">
      {galat && <GalatSederhana judul="Data terbaru tidak bisa dimuat" pesan={galat} onUlang={() => void muat()} />}
      <KepalaKeluar tempat={tempat} kurang={kekurangan(syarat)} pindah={pindah} cara={cara} onCara={setCara} />
      {cara === "Pindah" || pindah
        ? <DaftarLangkah kunjunganId={kunjunganId} state={data} muat={muat} onBukaTab={onBukaTab} />
        : <KeluarLain cara={cara} onBukaTab={onBukaTab} />}
    </div>
  );
}

function DaftarLangkah({ kunjunganId, state, muat, onBukaTab }: Props & { state: KeluarIntensifDTO; muat: () => Promise<void> }) {
  const [terbuka, setTerbuka] = useState<KunciLangkah | "tutup" | null>(null);
  const [tersimpan, setTersimpan] = useState<KunciLangkah | null>(null);
  const { mutasi, penilaian, syarat, perluAlasanMalam } = state;
  const pindah = mutasi.pending?.keluarIntensif ? mutasi.pending : null;
  const langkah = susunLangkah(syarat, pindah);
  if (terbuka === null || langkah.some((l) => l.kunci === terbuka && l.terkunci)) setTerbuka(langkahBerikut(langkah, tersimpan) ?? "tutup");

  const sesudah = (kunci: KunciLangkah) => async () => {
    await muat();
    setTersimpan(kunci);
    setTerbuka(null);
  };

  const isi: Record<KunciLangkah, ReactNode> = {
    kesiapan: <LangkahKesiapan kunjunganId={kunjunganId} penilaian={penilaian} onTersimpan={sesudah("kesiapan")} />,
    tujuan: <LangkahTujuan kunjunganId={kunjunganId} mutasi={mutasi} onTersimpan={sesudah("tujuan")} onBukaTab={onBukaTab} />,
    obat: <LangkahObat kunjunganId={kunjunganId} state={state} onTersimpan={sesudah("obat")} onMuatUlang={muat} onBukaTab={onBukaTab} />,
    lembar: pindah && <LangkahLembar kunjunganId={kunjunganId} pindah={pindah} terapi={state} terkini={langkah.some((l) => l.kunci === "lembar" && l.selesai)} onTersimpan={sesudah("lembar")} onTutup={() => setTerbuka("tutup")} />,
    serah: pindah && <LangkahSerah kunjunganId={kunjunganId} unit={mutasi.unit} pindah={pindah} kurang={kekurangan(syarat)} perluAlasanMalam={perluAlasanMalam} onMuatUlang={muat} />,
  };

  return (
    <ol className="flex flex-col gap-3">
      {langkah.map((l, i) => (
        <LangkahKeluar key={l.kunci} langkah={l} terakhir={i === langkah.length - 1} terbuka={terbuka === l.kunci} onBuka={(buka) => setTerbuka(buka ? l.kunci : "tutup")}>
          {isi[l.kunci]}
        </LangkahKeluar>
      ))}
    </ol>
  );
}
