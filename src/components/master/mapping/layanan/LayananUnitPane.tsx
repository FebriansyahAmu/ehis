"use client";

import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { DialogKonfirmasi } from "@/components/antrean/shared/antreanUi";
import { useCan } from "@/components/auth/Can";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMedia } from "@/hooks/useMedia";
import { kelompokkan, ringkas, ruanganDipakai, saringBaris } from "@/lib/master/layananUnit/tampilan";
import { jumlahSel, type PerubahanLayananInput } from "@/lib/schemas/master/layananUnit/matriks";
import { sembunyikan } from "../kolom/kolomRuangan";
import { PanelKolom } from "../kolom/PanelKolom";
import { AlatLayanan, type TampilanLayanan } from "./AlatLayanan";
import { HasilLayanan } from "./HasilLayanan";
import { KerangkaLayanan } from "./KeadaanLayanan";
import { KepalaLayanan, type JenisFokus } from "./KepalaLayanan";
import { useMatriksLayanan, type MatriksLayanan } from "./useMatriksLayanan";

const LEPAS_PERLU_KONFIRMASI = 10;
const LAYAR_LEBAR = "(min-width: 96rem)";
const LAYAR_SEDANG = "(min-width: 64rem)";
const KARTU = "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm";

export default function LayananUnitPane() {
  const { matriks, galat, muat, ...aksi } = useMatriksLayanan();
  return (
    <div data-accent="emerald" className="flex min-w-0 flex-1 flex-col gap-3 pb-6 text-foreground lg:min-h-0 lg:pb-0">
      <GalatMuatan sebutan="Layanan unit" adaData={matriks !== null} galat={galat} onUlang={() => void muat()} />
      {matriks ? <IsiLayanan matriks={matriks} {...aksi} /> : !galat && <KerangkaLayanan />}
    </div>
  );
}

type Aksi = Pick<ReturnType<typeof useMatriksLayanan>, "sibuk" | "ubah" | "terakhir" | "urungkan">;

function IsiLayanan({ matriks, sibuk, ubah, terakhir, urungkan }: { matriks: MatriksLayanan } & Aksi) {
  const { ruangan, baris, peta } = matriks;
  const bisaUbah = useCan()("master.mapping", "update");
  const lebar = useMedia(LAYAR_LEBAR);
  const sedang = useMedia(LAYAR_SEDANG);
  const [kata, setKata] = useState("");
  const [kategori, setKategori] = useState<string | null>(null);
  const [fokus, setFokus] = useState<{ jenis: JenisFokus; ids: ReadonlySet<string> } | null>(null);
  const [tersembunyi, setTersembunyi] = useState<ReadonlySet<string>>(new Set());
  const [pilihanTampilan, setPilihanTampilan] = useState<TampilanLayanan | null>(null);
  const [panelTetap, setPanelTetap] = useState(true);
  const [panelLaci, setPanelLaci] = useState(false);
  const [dilepas, setDilepas] = useState<PerubahanLayananInput | null>(null);
  const kataDicari = useDeferredValue(kata);
  const tampilan = pilihanTampilan ?? (sedang ? "matriks" : "ruangan");

  const ringkasan = useMemo(() => ringkas(baris, ruangan, peta), [baris, ruangan, peta]);
  const semuaKelompok = useMemo(() => kelompokkan(baris), [baris]);
  const kelompok = useMemo(
    () => kelompokkan(saringBaris(baris, { kata: kataDicari, kategori, hanya: fokus?.jenis === "baris" ? fokus.ids : null })),
    [baris, kataDicari, kategori, fokus],
  );
  const berlaku = useMemo(() => ruanganDipakai(ruangan, kelompok), [ruangan, kelompok]);
  const kolom = useMemo(() => {
    const terpilih = fokus?.jenis === "ruangan" ? berlaku.filter((r) => fokus.ids.has(r.id)) : berlaku;
    return tampilan === "matriks" ? terpilih.filter((r) => !tersembunyi.has(r.kode)) : terpilih;
  }, [berlaku, fokus, tampilan, tersembunyi]);
  const jumlahPerKode = useMemo(() => new Map(ruangan.map((r) => [r.kode, ringkasan.perRuangan.get(r.id) ?? 0])), [ruangan, ringkasan]);

  const minta = useCallback(
    (perubahan: PerubahanLayananInput | null) => {
      if (!perubahan) return;
      if (!perubahan.boleh && jumlahSel(perubahan.baris) >= LEPAS_PERLU_KONFIRMASI) setDilepas(perubahan);
      else void ubah(perubahan);
    },
    [ubah],
  );

  const menyaring = kata.trim() !== "" || kategori !== null || fokus !== null;
  const saringan = [kataDicari.trim(), kategori, fokus?.jenis].filter(Boolean).join("|");

  const pilihFokus = (jenis: JenisFokus) => {
    if (fokus?.jenis === jenis) {
      setFokus(null);
      return;
    }
    const ids = new Set(jenis === "baris" ? ringkasan.barisKosong : ringkasan.ruanganKosong);
    setFokus({ jenis, ids });
    if (jenis === "ruangan") setTersembunyi((lama) => sembunyikan(lama, ruangan.filter((r) => ids.has(r.id)).map((r) => r.kode), false));
  };
  const hapusSaringan = () => {
    setKata("");
    setKategori(null);
    setFokus(null);
  };
  const tampilkanKolom = () => {
    setTersembunyi(new Set());
    setFokus(null);
  };

  const panel = { kolom: ruangan, jumlah: jumlahPerKode, satuan: "layanan", tersembunyi, onUbah: setTersembunyi };
  const adaPanelTetap = tampilan === "matriks" && lebar && panelTetap;

  return (
    <>
      <KepalaLayanan layanan={baris.length} ruangan={ruangan.length} ringkasan={ringkasan} fokus={fokus?.jenis ?? null} onFokus={pilihFokus} />
      <div className="flex min-w-0 flex-1 gap-3 lg:min-h-0">
        {adaPanelTetap && <PanelKolom {...panel} className={`${KARTU} w-64 shrink-0`} />}
        <section aria-label="Pemetaan layanan" className={`${KARTU} flex min-w-0 flex-1 flex-col`}>
          <AlatLayanan
            kata={kata}
            onKata={setKata}
            kategori={kategori}
            onKategori={setKategori}
            pilihanKategori={semuaKelompok}
            jumlahLayanan={baris.length}
            tampilan={tampilan}
            onTampilan={setPilihanTampilan}
            kolom={
              tampilan === "matriks"
                ? { tampil: kolom.length, total: ruangan.length, terbuka: lebar ? panelTetap : panelLaci, onBuka: () => (lebar ? setPanelTetap((v) => !v) : setPanelLaci(true)) }
                : null
            }
            menyaring={menyaring}
            onHapusSaringan={hapusSaringan}
            bisaUbah={bisaUbah}
            sibuk={sibuk}
            terakhir={terakhir}
            onUrungkan={urungkan}
          />
          <HasilLayanan
            matriks={matriks}
            tampilan={tampilan}
            kelompok={kelompok}
            kolom={kolom}
            jumlah={ringkasan.perRuangan}
            saringan={saringan}
            onHapusSaringan={hapusSaringan}
            onTampilkanKolom={tampilkanKolom}
            onUbah={bisaUbah ? minta : undefined}
          />
        </section>
      </div>

      <Sheet open={panelLaci && !lebar} onOpenChange={setPanelLaci}>
        <SheetContent data-accent="emerald" side="left" className="w-80 max-w-[85vw] gap-0 border-0">
          <SheetHeader className="p-4 pb-2">
            <SheetTitle className="text-sm">Atur kolom</SheetTitle>
            <SheetDescription className="text-xs">Pilih ruangan yang tampil di matriks</SheetDescription>
          </SheetHeader>
          <PanelKolom {...panel} className="flex-1" />
        </SheetContent>
      </Sheet>

      <DialogKonfirmasi
        open={dilepas !== null}
        onOpenChange={(buka) => !buka && setDilepas(null)}
        judul={`Lepas ${dilepas ? jumlahSel(dilepas.baris) : 0} tautan?`}
        deskripsi="Layanan ini tidak lagi tercatat dikerjakan di ruangan tersebut. Anda bisa mengurungkannya sesudah ini."
        aksi="Lepas tautan"
        bahaya
        onSetuju={() => dilepas && void ubah(dilepas)}
      />
    </>
  );
}
