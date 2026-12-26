import { useState, type ReactNode } from "react";
import { CheckCircle2, ChevronRight, PackageOpen, PackagePlus, Siren, type LucideIcon } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useFokusAsal } from "@/hooks/useFokusAsal";
import { gantiObatTroli, tarikObatTroli } from "@/lib/api/farmasi/penggantian";
import { periksaPengembalian } from "@/lib/api/pengembalian/pengembalian";
import { rp } from "@/lib/billing/rupiah";
import { kirimPasti, perluMuatUlang } from "@/lib/draf/kirimPasti";
import type { NotaTerbitDTO } from "@/lib/schemas/billing/notaKoreksi";
import type { PengembalianMasukDTO, PeriksaPengembalianInput } from "@/lib/schemas/pengembalian/pengembalian";
import type { IsiTroliDTO, PenarikanBody, PenggantianBody, TroliBerlebihDTO, TroliPerluDigantiDTO } from "@/lib/schemas/resep/penggantian";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { TandaObat } from "../../TandaObat";
import { DialogGantiTroli } from "./DialogGantiTroli";
import { DialogPeriksaKembali } from "./DialogPeriksaKembali";
import { DialogTarikTroli } from "./DialogTarikTroli";
import { useTindakLanjut } from "./useTindakLanjut";

const DAFTAR = ["troli", "lebih", "kembali"] as const;
type Daftar = (typeof DAFTAR)[number];

type Dikerjakan =
  | { jenis: "troli"; troli: TroliPerluDigantiDTO }
  | { jenis: "lebih"; troli: TroliBerlebihDTO }
  | { jenis: "kembali"; dokumen: PengembalianMasukDTO };

const ISI: Record<Daftar, { ikon: LucideIcon; label: (n: number) => string; judul: string; ket: string; kosong: string }> = {
  troli: {
    ikon: Siren,
    label: (n) => `${n} obat troli perlu diganti`,
    judul: "Obat troli yang perlu diganti",
    ket: "Dipakai pasien dari troli emergensi atau persediaan ruangan sebelum Farmasi menyerahkan obatnya.",
    kosong: "Semua obat troli sudah diganti",
  },
  lebih: {
    ikon: PackagePlus,
    label: (n) => `${n} isi troli berlebih`,
    judul: "Isi troli yang berlebih",
    ket: "Catatan pemakaiannya dibetulkan perawat sesudah trolinya diisi kembali.",
    kosong: "Tidak ada isi troli yang berlebih",
  },
  kembali: {
    ikon: PackageOpen,
    label: (n) => `${n} pengembalian obat menunggu diperiksa`,
    judul: "Pengembalian obat dari ruangan",
    ket: "Hitung dan periksa obatnya. Obat yang utuh masuk stok depo dan mengurangi tagihan pasien.",
    kosong: "Tidak ada pengembalian yang menunggu",
  },
};

function Baris({ judul, tanda, ket, aksi, onAksi }: { judul: string; tanda?: ReactNode; ket: string; aksi: string; onAksi?: () => void }) {
  return (
    <li className="flex items-start gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-900">{judul}{tanda}</p>
        <p className="text-[11px]/relaxed text-slate-600 tabular-nums">{ket}</p>
      </div>
      {onAksi && (
        <Button type="button" variant="outline" size="xs" onClick={onAksi} aria-label={`${aksi} ${judul}`} className={cn(SENTUH, "shrink-0 bg-white")}>{aksi}</Button>
      )}
    </li>
  );
}

const kunciTroli = ({ resepItemId, tempatId }: { resepItemId: string; tempatId: string | null }) => `${resepItemId}|${tempatId ?? ""}`;

const tempatTroli = ({ tempat, ruangan }: TroliPerluDigantiDTO | TroliBerlebihDTO): string => tempat ?? ruangan ?? "";

const ketTroli = (t: TroliPerluDigantiDTO | TroliBerlebihDTO, akhir: string): string =>
  [t.tempat, t.ruangan, `${t.namaPasien} (${t.noRM})`, akhir].filter(Boolean).join(" · ");

function akibatTagihan(nota: NotaTerbitDTO | null): string {
  if (!nota) return "";
  const kembali = nota.lebihBayar > 0 ? ` Ada kelebihan bayar ${rp(nota.lebihBayar)}, arahkan pasien atau keluarganya ke Kasir.` : "";
  return `. Tagihannya sudah final, jadi dikurangi ${rp(nota.total)} lewat nota koreksi ${nota.nomor}.${kembali}`;
}

export function TindakLanjut({ bisaUbah }: { bisaUbah: boolean }) {
  const { data, galat, muat, ganti } = useTindakLanjut();
  const [dibuka, setDibuka] = useState<Daftar | null>(null);
  const [dikerjakan, setDikerjakan] = useState<Dikerjakan | null>(null);
  const [selesai, setSelesai] = useState<string | null>(null);
  const fokusAsal = useFokusAsal();
  const jumlah: Record<Daftar, number> = {
    troli: data?.troli.perluDiganti.length ?? 0,
    lebih: data?.troli.berlebih.length ?? 0,
    kembali: data?.pengembalian.length ?? 0,
  };
  const ada = DAFTAR.filter((d) => jumlah[d] > 0);
  const isi = dibuka && ISI[dibuka];

  function bukaDaftar(daftar: Daftar) {
    setSelesai(null);
    setDibuka(daftar);
  }

  async function atauSegarkan<T>(kirim: Promise<T>): Promise<T> {
    try {
      return await kirim;
    } catch (e) {
      if (perluMuatUlang(e)) void muat();
      throw e;
    }
  }

  function pasangTroli(troli: IsiTroliDTO, pesan: string) {
    if (data && ganti({ ...data, troli })) void muat();
    setSelesai(pesan);
  }

  async function gantiTroli(t: TroliPerluDigantiDTO, isian: PenggantianBody) {
    const kirim = (kiriman: PenggantianBody, id: string) => gantiObatTroli(t.resepItemId, kiriman, id);
    pasangTroli(await atauSegarkan(kirimPasti(`ganti-troli:${kunciTroli(t)}`, isian, kirim)), `${t.namaObat} di ${tempatTroli(t) || "ruangan"} sudah diganti`);
  }

  async function tarikTroli(t: TroliBerlebihDTO, isian: PenarikanBody) {
    const kirim = (kiriman: PenarikanBody, id: string) => tarikObatTroli(t.resepItemId, kiriman, id);
    pasangTroli(await atauSegarkan(kirimPasti(`tarik-troli:${kunciTroli(t)}`, isian, kirim)), `Isi ${t.namaObat} di ${tempatTroli(t) || "ruangan"} sudah dibetulkan`);
  }

  async function periksa({ id, namaPasien }: PengembalianMasukDTO, isian: PeriksaPengembalianInput) {
    const { nota } = await atauSegarkan(periksaPengembalian(id, isian));
    setSelesai(`Pengembalian ${namaPasien} sudah diterima${akibatTagihan(nota)}`);
    await muat();
  }

  return (
    <>
      {galat && <GalatMuatan sebutan="Obat troli dan pengembalian obat" adaData={!!data} galat={galat} onUlang={() => void muat()} />}
      {ada.length > 0 && (
        <ul aria-label="Perlu ditindaklanjuti" className="grid gap-2 @2xl:grid-cols-2">
          {ada.map((d) => {
            const { ikon: Ikon, label } = ISI[d];
            return (
              <li key={d}>
                <Button
                  type="button" variant="ghost" onClick={() => bukaDaftar(d)}
                  className="h-auto w-full justify-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-medium whitespace-normal text-amber-950 hover:bg-amber-100 hover:text-amber-950"
                >
                  <Ikon aria-hidden="true" className="size-4 shrink-0 text-amber-700" />
                  <span className="min-w-0 flex-1 text-left tabular-nums">{label(jumlah[d])}</span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-amber-700" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={dibuka !== null} onOpenChange={(buka) => { if (!buka) setDibuka(null); }}>
        <SheetContent {...fokusAsal} data-accent="emerald" className="w-full gap-0 overflow-y-auto sm:max-w-md">
          {isi && dibuka && (
            <>
              <SheetHeader className="border-b border-slate-100">
                <SheetTitle className="text-sm">{isi.judul}</SheetTitle>
                <SheetDescription className="text-xs/relaxed">{isi.ket}</SheetDescription>
              </SheetHeader>
              <div role="status" className="text-xs">
                {selesai && (
                  <p className="flex items-start gap-2 bg-emerald-50 px-4 py-2.5 font-medium text-emerald-900">
                    <CheckCircle2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />{selesai}
                  </p>
                )}
                {jumlah[dibuka] === 0 && <p className="px-4 py-10 text-center text-slate-600">{isi.kosong}</p>}
              </div>
              <ul className="divide-y divide-slate-100 px-4">
                {dibuka === "troli" && data?.troli.perluDiganti.map((t) => (
                  <Baris
                    key={kunciTroli(t)}
                    judul={`${t.jumlah} ${t.satuan} ${t.namaObat}`}
                    tanda={<TandaObat isNarPsi={t.narkotika} />}
                    ket={ketTroli(t, t.dariObatPasien ? "obat pasien sudah diserahkan" : t.depo)}
                    aksi="Ganti"
                    onAksi={bisaUbah ? () => setDikerjakan({ jenis: "troli", troli: t }) : undefined}
                  />
                ))}
                {dibuka === "lebih" && data?.troli.berlebih.map((t) => (
                  <Baris
                    key={kunciTroli(t)}
                    judul={`${t.namaObat} lebih ${t.jumlah} ${t.satuan}`}
                    tanda={<TandaObat isNarPsi={t.narkotika} />}
                    ket={ketTroli(t, t.depo)}
                    aksi="Betulkan"
                    onAksi={bisaUbah ? () => setDikerjakan({ jenis: "lebih", troli: t }) : undefined}
                  />
                ))}
                {dibuka === "kembali" && data?.pengembalian.map((d) => (
                  <Baris
                    key={d.id}
                    judul={d.namaPasien}
                    tanda={<TandaObat isHAM={d.items.some((i) => i.isHAM)} isNarPsi={d.items.some((i) => i.isNarPsi)} />}
                    ket={[d.noRM, d.ruangan, `${d.items.length} obat`, `${d.penyerah}, ${waktuSingkat(d.createdAt)}`].filter(Boolean).join(" · ")}
                    aksi="Periksa"
                    onAksi={bisaUbah ? () => setDikerjakan({ jenis: "kembali", dokumen: d }) : undefined}
                  />
                ))}
              </ul>
            </>
          )}
        </SheetContent>
      </Sheet>

      {dikerjakan?.jenis === "troli" && (
        <DialogGantiTroli troli={dikerjakan.troli} onGanti={(isian) => gantiTroli(dikerjakan.troli, isian)} onTutup={() => setDikerjakan(null)} />
      )}
      {dikerjakan?.jenis === "lebih" && (
        <DialogTarikTroli troli={dikerjakan.troli} onTarik={(isian) => tarikTroli(dikerjakan.troli, isian)} onTutup={() => setDikerjakan(null)} />
      )}
      {dikerjakan?.jenis === "kembali" && (
        <DialogPeriksaKembali dokumen={dikerjakan.dokumen} onPeriksa={(isian) => periksa(dikerjakan.dokumen, isian)} onTutup={() => setDikerjakan(null)} />
      )}
    </>
  );
}
