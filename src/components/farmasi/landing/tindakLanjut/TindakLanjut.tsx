import { useState, type ReactNode } from "react";
import { CheckCircle2, ChevronRight, PackageOpen, Siren, type LucideIcon } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useFokusAsal } from "@/hooks/useFokusAsal";
import { gantiObatTroli } from "@/lib/api/farmasi/penggantian";
import { periksaPengembalian } from "@/lib/api/pengembalian/pengembalian";
import { kirimPasti, perluMuatUlang } from "@/lib/draf/kirimPasti";
import type { PengembalianMasukDTO, PeriksaPengembalianInput } from "@/lib/schemas/pengembalian/pengembalian";
import type { PenggantianBody, TroliPerluDigantiDTO } from "@/lib/schemas/resep/penggantian";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { TandaObat } from "../../TandaObat";
import { DialogGantiTroli } from "./DialogGantiTroli";
import { DialogPeriksaKembali } from "./DialogPeriksaKembali";
import { useTindakLanjut } from "./useTindakLanjut";

type Daftar = "troli" | "kembali";

type Dikerjakan = { jenis: "troli"; troli: TroliPerluDigantiDTO } | { jenis: "kembali"; dokumen: PengembalianMasukDTO };

const ISI: Record<Daftar, { ikon: LucideIcon; label: (n: number) => string; judul: string; ket: string; kosong: string }> = {
  troli: {
    ikon: Siren,
    label: (n) => `${n} obat troli perlu diganti`,
    judul: "Obat troli yang perlu diganti",
    ket: "Dipakai pasien dari troli emergensi atau persediaan ruangan sebelum Farmasi menyerahkan obatnya.",
    kosong: "Semua obat troli sudah diganti",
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

export function TindakLanjut({ bisaUbah }: { bisaUbah: boolean }) {
  const { data, galat, muat, ganti } = useTindakLanjut();
  const [dibuka, setDibuka] = useState<Daftar | null>(null);
  const [dikerjakan, setDikerjakan] = useState<Dikerjakan | null>(null);
  const [selesai, setSelesai] = useState<string | null>(null);
  const fokusAsal = useFokusAsal();
  const jumlah: Record<Daftar, number> = { troli: data?.troli.length ?? 0, kembali: data?.pengembalian.length ?? 0 };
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

  async function gantiTroli({ resepItemId, namaObat, ruangan }: TroliPerluDigantiDTO, isian: PenggantianBody) {
    const troli = await atauSegarkan(kirimPasti(`ganti-troli:${resepItemId}`, isian, (kiriman, id) => gantiObatTroli(resepItemId, kiriman, id)));
    if (data && ganti({ ...data, troli })) void muat();
    setSelesai(`${namaObat}${ruangan ? ` di ${ruangan}` : ""} sudah diganti`);
  }

  async function periksa({ id, namaPasien }: PengembalianMasukDTO, isian: PeriksaPengembalianInput) {
    await atauSegarkan(periksaPengembalian(id, isian));
    setSelesai(`Pengembalian ${namaPasien} sudah diterima`);
    await muat();
  }

  return (
    <>
      {galat && <GalatMuatan sebutan="Obat troli dan pengembalian obat" adaData={!!data} galat={galat} onUlang={() => void muat()} />}
      {jumlah.troli + jumlah.kembali > 0 && (
        <ul aria-label="Perlu ditindaklanjuti" className="grid gap-2 @2xl:grid-cols-2">
          {(["troli", "kembali"] as const).filter((d) => jumlah[d] > 0).map((d) => {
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
                {dibuka === "troli" && data?.troli.map((t) => (
                  <Baris
                    key={t.resepItemId}
                    judul={`${t.jumlah} ${t.satuan} ${t.namaObat}`}
                    tanda={<TandaObat isNarPsi={t.narkotika} />}
                    ket={[t.ruangan, `${t.namaPasien} (${t.noRM})`, t.dariObatPasien ? "obat pasien sudah diserahkan" : t.depo].filter(Boolean).join(" · ")}
                    aksi="Ganti"
                    onAksi={bisaUbah ? () => setDikerjakan({ jenis: "troli", troli: t }) : undefined}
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
      {dikerjakan?.jenis === "kembali" && (
        <DialogPeriksaKembali dokumen={dikerjakan.dokumen} onPeriksa={(isian) => periksa(dikerjakan.dokumen, isian)} onTutup={() => setDikerjakan(null)} />
      )}
    </>
  );
}
