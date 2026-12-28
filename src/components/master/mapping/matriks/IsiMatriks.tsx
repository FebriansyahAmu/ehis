import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { DialogKonfirmasi } from "@/components/antrean/shared/antreanUi";
import { useCan } from "@/components/auth/Can";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useMedia } from "@/hooks/useMedia";
import { kelompokkan, ringkas, ruanganDipakai, saringBaris } from "@/lib/master/matriks/tampilan";
import { jumlahSel, type PerubahanMatriks } from "@/lib/schemas/master/matriks/matriks";
import { sembunyikan } from "../kolom/kolomRuangan";
import { PanelKolom } from "../kolom/PanelKolom";
import { AlatMatriks, type TampilanMatriks } from "./AlatMatriks";
import { HasilMatriks } from "./HasilMatriks";
import { KepalaPane, type JenisFokus } from "./KepalaPane";
import { useSebutan } from "./sebutan";
import { KOLOM_LAPANG } from "./tabel/gaya";
import type { Matriks, useMatriks } from "./useMatriks";

const LEPAS_PERLU_KONFIRMASI = 10;
const LAYAR_LEBAR = "(min-width: 96rem)";
const LAYAR_SEDANG = "(min-width: 64rem)";
const KARTU = "overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm";

type Aksi = Pick<ReturnType<typeof useMatriks>, "sibuk" | "ubah" | "terakhir" | "urungkan">;

export function IsiMatriks({ matriks, sibuk, ubah, terakhir, urungkan }: { matriks: Matriks } & Aksi) {
  const { ruangan, baris, peta } = matriks;
  const sebutan = useSebutan();
  const bisaUbah = useCan()("master.mapping", "update");
  const lebar = useMedia(LAYAR_LEBAR);
  const sedang = useMedia(LAYAR_SEDANG);
  const [kata, setKata] = useState("");
  const [kategori, setKategori] = useState<string | null>(null);
  const [fokus, setFokus] = useState<{ jenis: JenisFokus; ids: ReadonlySet<string> } | null>(null);
  const [tersembunyi, setTersembunyi] = useState<ReadonlySet<string>>(new Set());
  const [pilihanTampilan, setPilihanTampilan] = useState<TampilanMatriks | null>(null);
  const [panelTetap, setPanelTetap] = useState(true);
  const [panelLaci, setPanelLaci] = useState(false);
  const [dilepas, setDilepas] = useState<PerubahanMatriks | null>(null);
  const kataDicari = useDeferredValue(kata);
  const tampilan = pilihanTampilan ?? (sedang ? "matriks" : "ruangan");
  const kolomDiatur = tampilan === "matriks" && ruangan.length > KOLOM_LAPANG;

  const ringkasan = useMemo(() => ringkas(baris, ruangan, peta), [baris, ruangan, peta]);
  const semuaKelompok = useMemo(() => kelompokkan(baris), [baris]);
  const kelompok = useMemo(
    () => kelompokkan(saringBaris(baris, { kata: kataDicari, kategori, hanya: fokus?.jenis === "baris" ? fokus.ids : null })),
    [baris, kataDicari, kategori, fokus],
  );
  const berlaku = useMemo(() => ruanganDipakai(ruangan, kelompok), [ruangan, kelompok]);
  const kolom = useMemo(() => {
    const terpilih = fokus?.jenis === "ruangan" ? berlaku.filter((r) => fokus.ids.has(r.id)) : berlaku;
    return kolomDiatur ? terpilih.filter((r) => !tersembunyi.has(r.kode)) : terpilih;
  }, [berlaku, fokus, kolomDiatur, tersembunyi]);
  const jumlahPerKode = useMemo(() => new Map(ruangan.map((r) => [r.kode, ringkasan.perRuangan.get(r.id) ?? 0])), [ruangan, ringkasan]);

  const minta = useCallback(
    (perubahan: PerubahanMatriks | null) => {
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

  const panel = { kolom: ruangan, jumlah: jumlahPerKode, satuan: sebutan.baris, tersembunyi, onUbah: setTersembunyi };
  const tombolKolom = {
    tampil: kolom.length,
    total: ruangan.length,
    terbuka: lebar ? panelTetap : panelLaci,
    onBuka: () => (lebar ? setPanelTetap((v) => !v) : setPanelLaci(true)),
  };

  return (
    <>
      <KepalaPane baris={baris.length} ruangan={ruangan.length} ringkasan={ringkasan} fokus={fokus?.jenis ?? null} onFokus={pilihFokus} />
      <div className="flex min-w-0 flex-1 gap-3 pas-layar:min-h-0">
        {kolomDiatur && lebar && panelTetap && (
          <div className="relative min-h-96 w-64 shrink-0 pas-layar:min-h-0">
            <PanelKolom {...panel} className={`${KARTU} absolute inset-0`} />
          </div>
        )}
        <section aria-label={`Pemetaan ${sebutan.baris}`} className={`${KARTU} flex min-w-0 flex-1 flex-col`}>
          <AlatMatriks
            kata={kata}
            onKata={setKata}
            kategori={kategori}
            onKategori={setKategori}
            pilihanKategori={semuaKelompok}
            jumlahBaris={baris.length}
            tampilan={tampilan}
            onTampilan={setPilihanTampilan}
            kolom={kolomDiatur ? tombolKolom : null}
            menyaring={menyaring}
            onHapusSaringan={hapusSaringan}
            bisaUbah={bisaUbah}
            sibuk={sibuk}
            terakhir={terakhir}
            onUrungkan={urungkan}
          />
          <HasilMatriks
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

      <Sheet open={kolomDiatur && panelLaci && !lebar} onOpenChange={setPanelLaci}>
        <SheetContent data-accent="emerald" side="left" className="w-80 max-w-[85vw] gap-0 border-0">
          <SheetHeader className="p-4 pb-2">
            <SheetTitle className="text-sm">Atur kolom</SheetTitle>
            <SheetDescription className="text-xs">Pilih {sebutan.ruangan} yang tampil di matriks</SheetDescription>
          </SheetHeader>
          <PanelKolom {...panel} className="flex-1" />
        </SheetContent>
      </Sheet>

      <DialogKonfirmasi
        open={dilepas !== null}
        onOpenChange={(buka) => !buka && setDilepas(null)}
        judul={`Lepas ${dilepas ? jumlahSel(dilepas.baris) : 0} tautan?`}
        deskripsi={`${sebutan.lepas} Anda bisa mengurungkannya sesudah ini.`}
        aksi="Lepas tautan"
        bahaya
        onSetuju={() => dilepas && void ubah(dilepas)}
      />
    </>
  );
}
