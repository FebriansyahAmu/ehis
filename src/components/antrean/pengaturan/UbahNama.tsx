import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Check, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { AWALAN_FARMASI, formatNomor, rapikanHuruf } from "@/lib/antrean/loketAntrean";
import { hanyaUbahan } from "@/lib/core/ubahan";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";

interface HurufStruk {
  nilai: string;
  akibat: (huruf: string) => string | null;
}

interface Isian {
  nama: string;
  huruf: string;
}

interface Props {
  nilai: string;
  label: string;
  huruf?: HurufStruk;
  terkunci?: boolean;
  onSimpan: (ubahan: Partial<Isian>) => Promise<string | null>;
  children: ReactNode;
  aksi?: ReactNode;
}

type Galat = { di: keyof Isian; pesan: string };

function periksa({ nama, huruf }: Isian, denganHuruf: boolean): Galat | null {
  if (denganHuruf && huruf === "") return { di: "huruf", pesan: "Isi 1 atau 2 huruf untuk nomor struk" };
  if (huruf === AWALAN_FARMASI) return { di: "huruf", pesan: `${AWALAN_FARMASI} dipakai nomor farmasi, pilih huruf lain` };
  if (nama === "") return { di: "nama", pesan: "Nama tidak boleh kosong" };
  return null;
}

function IsianNama({ nilai, label, huruf, onSimpan, onTutup }: Omit<Props, "children" | "aksi" | "terkunci"> & { onTutup: () => void }) {
  const id = useId();
  const refHuruf = useRef<HTMLInputElement>(null);
  const refNama = useRef<HTMLInputElement>(null);
  const [awal] = useState<Isian>({ nama: nilai, huruf: huruf?.nilai ?? "" });
  const [isian, setIsian] = useState(awal);
  const [galat, setGalat] = useState<Galat | null>(null);
  const [mengirim, setMengirim] = useState(false);
  const akibat = huruf && isian.huruf !== awal.huruf ? huruf.akibat(isian.huruf) : null;

  function ubah(ubahan: Partial<Isian>) {
    setIsian((lama) => ({ ...lama, ...ubahan }));
    setGalat(null);
  }

  async function simpan() {
    if (mengirim) return;
    const rapi = { ...isian, nama: isian.nama.trim() };
    const salah = periksa(rapi, huruf !== undefined);
    if (salah) {
      setGalat(salah);
      (salah.di === "huruf" ? refHuruf : refNama).current?.focus();
      return;
    }
    const ubahan = hanyaUbahan(awal, rapi);
    if (Object.keys(ubahan).length === 0) return onTutup();
    setMengirim(true);
    const pesan = await onSimpan(ubahan);
    setMengirim(false);
    if (pesan) setGalat({ di: "nama", pesan });
    else onTutup();
  }

  function batal() {
    if (!mengirim) onTutup();
  }

  const batalEsc = (e: KeyboardEvent) => {
    if (e.key === "Escape") batal();
  };
  const ketId = `${id}-ket`;

  return (
    <form
      noValidate
      className="flex min-w-0 flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        void simpan();
      }}
    >
      <div className="flex items-center gap-1">
        {huruf && (
          <Input
            ref={refHuruf}
            value={isian.huruf}
            aria-label="Huruf nomor struk"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={galat?.di === "huruf" || undefined}
            aria-describedby={ketId}
            onFocus={(e) => e.target.select()}
            onChange={(e) => ubah({ huruf: rapikanHuruf(e.target.value) })}
            onKeyDown={batalEsc}
            className={cn(MEDAN_INPUT, "h-7 w-10 shrink-0 px-1 text-center font-semibold")}
          />
        )}
        <Input
          ref={refNama}
          autoFocus
          value={isian.nama}
          aria-label={label}
          maxLength={60}
          autoComplete="off"
          aria-invalid={galat?.di === "nama" || undefined}
          aria-describedby={ketId}
          onFocus={(e) => e.target.select()}
          onChange={(e) => ubah({ nama: e.target.value })}
          onKeyDown={batalEsc}
          className={cn(MEDAN_INPUT, "h-7 min-w-0 flex-1")}
        />
        <Button
          type="submit"
          variant="ghost"
          size="icon-xs"
          aria-disabled={mengirim}
          className={cn(SENTUH, "text-emerald-700")}
        >
          {mengirim ? <Spinner /> : <Check aria-hidden="true" />}
          <span className="sr-only">Simpan {label}</span>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-disabled={mengirim}
          className={cn(SENTUH, "text-muted-foreground")}
          onClick={batal}
        >
          <X aria-hidden="true" />
          <span className="sr-only">Batal mengubah {label}</span>
        </Button>
      </div>
      <p
        id={ketId}
        aria-live="polite"
        className={cn("text-[11px] tabular-nums empty:hidden", galat ? "text-rose-700" : "text-muted-foreground")}
      >
        {galat?.pesan}
        {!galat && isian.huruf && `Struk ${formatNomor(isian.huruf, 1)}, ${formatNomor(isian.huruf, 2)}, dst. `}
        {!galat && akibat}
      </p>
    </form>
  );
}

export function UbahNama({ nilai, label, huruf, terkunci = false, onSimpan, children, aksi }: Props) {
  const pensil = useRef<HTMLButtonElement>(null);
  const [mengubah, setMengubah] = useState(false);

  function tutup() {
    setMengubah(false);
    requestAnimationFrame(() => pensil.current?.focus());
  }

  if (mengubah) return <IsianNama nilai={nilai} label={label} huruf={huruf} onSimpan={onSimpan} onTutup={tutup} />;

  return (
    <div className="flex min-w-0 items-center gap-1">
      <div className="min-w-0 flex-1">{children}</div>
      {!terkunci && (
        <Button
          ref={pensil}
          type="button"
          variant="ghost"
          size="icon-xs"
          className={cn(SENTUH, "text-muted-foreground")}
          onClick={() => setMengubah(true)}
        >
          <Pencil aria-hidden="true" />
          <span className="sr-only">Ubah {label}</span>
        </Button>
      )}
      {aksi}
    </div>
  );
}
