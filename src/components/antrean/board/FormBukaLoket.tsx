import { useId, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { DoorClosed, DoorOpen } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSession } from "@/contexts/SessionContext";
import { cn } from "@/lib/ui/utils";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { LoketDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import type { SaringJenisPasien, SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { TombolAksi } from "./TombolAksi";
import { ITEM_SELECT, JENIS_SESI, PEMICU_SELECT } from "./boardShared";

const TEKS: Record<LayananLoket, { tanpaPos: string; grid: string }> = {
  Admisi: {
    tanpaPos: "Belum ada pos antrean. Minta admin menambahkannya di pengaturan antrean.",
    grid: "sm:grid-cols-2 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]",
  },
  Farmasi: {
    tanpaPos: "Belum ada pos farmasi. Minta admin menambahkannya di pengaturan antrean.",
    grid: "sm:grid-cols-[repeat(2,minmax(0,1fr))_auto]",
  },
};

interface Props {
  layanan: LayananLoket;
  pos: PosDTO[];
  sesi: SesiLoketDTO[];
  berjalan: boolean;
  judulRef: RefObject<HTMLHeadingElement | null>;
  pilihPosRef: RefObject<HTMLButtonElement | null>;
  onBuka: (loketId: string, jenis: SaringJenisPasien) => void;
}

export function FormBukaLoket({ layanan, pos: daftarPos, sesi, berjalan, judulRef, pilihPosRef, onBuka }: Props) {
  const id = useId();
  const petugas = useSession().session?.namaTampil ?? "akun Anda";
  const [posId, setPosId] = useState("");
  const [loketId, setLoketId] = useState("");
  const [jenis, setJenis] = useState<SaringJenisPasien>("Semua");

  const pemakai = new Map(sesi.map((s) => [s.loket.id, s.petugas]));
  const pos = daftarPos.find((p) => p.id === posId) ?? daftarPos[0];
  const kosong = pos?.loket.filter((l) => !pemakai.has(l.id)) ?? [];
  const loket = kosong.find((l) => l.id === loketId) ?? kosong[0];
  const teks = TEKS[layanan];
  const catatan = catatanLoket(teks.tanpaPos, pos, loket);

  function kirim(e: FormEvent) {
    e.preventDefault();
    if (loket && !berjalan) onBuka(loket.id, jenis);
  }

  return (
    <Card className={KARTU}>
      <form onSubmit={kirim} aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <DoorClosed className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 id={`${id}-judul`} ref={judulRef} tabIndex={-1} className="text-sm font-semibold outline-none">
              Loket belum dibuka
            </h2>
            <p className="text-xs text-muted-foreground">
              Pilih tempat Anda bertugas. Pasien baru bisa dipanggil setelah loket dibuka atas nama{" "}
              <span className="font-medium text-foreground">{petugas}</span>.
            </p>
          </div>
        </div>

        <div className={cn("grid grid-cols-1 items-end gap-3", teks.grid)}>
          <Kolom id={`${id}-pos`} label="Pos antrean">
            <Select value={pos?.id ?? ""} onValueChange={setPosId}>
              <SelectTrigger id={`${id}-pos`} ref={pilihPosRef} size="sm" className={PEMICU_SELECT}>
                <SelectValue placeholder="Belum ada pos" />
              </SelectTrigger>
              <SelectContent position="popper">
                {daftarPos.map((p) => (
                  <SelectItem key={p.id} value={p.id} className={ITEM_SELECT}>
                    {p.nama}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Kolom>

          <Kolom id={`${id}-loket`} label="Loket">
            <Select value={loket?.id ?? ""} onValueChange={setLoketId}>
              <SelectTrigger
                id={`${id}-loket`}
                size="sm"
                className={PEMICU_SELECT}
                aria-describedby={catatan ? `${id}-catatan` : undefined}
              >
                <SelectValue placeholder="Tidak ada loket kosong" />
              </SelectTrigger>
              <SelectContent position="popper">
                {pos?.loket.map((l) => (
                  <SelectItem key={l.id} value={l.id} disabled={pemakai.has(l.id)} className={ITEM_SELECT}>
                    <span>
                      {l.nama}{" "}
                      <span className="text-muted-foreground">
                        {ketLoket(l, pemakai.get(l.id))}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Kolom>

          {layanan === "Admisi" && (
            <Kolom id={`${id}-jenis`} label="Jenis pasien">
              <Select value={jenis} onValueChange={(v) => setJenis(v as SaringJenisPasien)}>
                <SelectTrigger id={`${id}-jenis`} size="sm" className={PEMICU_SELECT}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {Object.entries(JENIS_SESI).map(([nilai, label]) => (
                    <SelectItem key={nilai} value={nilai} className={ITEM_SELECT}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Kolom>
          )}

          <TombolAksi type="submit" size="sm" gaya="utama" ikon={DoorOpen} berjalan={berjalan} terkunci={!loket} className="h-8 text-xs">
            Buka loket
          </TombolAksi>
        </div>
        {catatan && (
          <p id={`${id}-catatan`} className="text-[11px] text-amber-800">
            {catatan}
          </p>
        )}
      </form>
    </Card>
  );
}

function ketLoket({ huruf }: LoketDTO, pemakai: string | undefined): string {
  if (pemakai) return `dipakai ${pemakai}`;
  return huruf ? `nomor ${huruf}` : "tersedia";
}

function catatanLoket(tanpaPos: string, pos: PosDTO | undefined, loket: LoketDTO | undefined): string | null {
  if (!pos) return tanpaPos;
  if (pos.loket.length === 0) return "Pos ini belum punya loket.";
  if (!loket) return "Semua loket di pos ini sedang dipakai.";
  return loket.huruf && !loket.terimaNomor ? `${loket.nama} tidak menerima nomor baru dari anjungan.` : null;
}

function Kolom({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-[11px] font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}
