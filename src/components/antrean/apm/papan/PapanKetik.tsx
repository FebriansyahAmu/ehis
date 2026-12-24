"use client";

import type { ReactNode } from "react";
import { Delete } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/ui/utils";
import { usePapan } from "./konteks";

const HURUF = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
const ANGKA_BARIS = "1234567890";

/** Tombol papan ketik: bekerja saat jari menyentuh dan tidak merebut fokus dari isian. */
function Tuts({ onTekan, label, className, children }: { onTekan: () => void; label?: string; className?: string; children: ReactNode }) {
  return (
    <Button
      type="button"
      variant="outline"
      tabIndex={-1}
      aria-label={label}
      onPointerDown={(e) => { if (e.button === 0) onTekan(); }}
      onMouseDown={(e) => e.preventDefault()}
      // detail 0 = ditekan lewat keyboard atau pembaca layar, bukan sentuhan (sudah diproses di atas).
      onClick={(e) => { if (e.detail === 0) onTekan(); }}
      className={cn(
        "h-13 min-w-0 flex-1 touch-manipulation rounded-xl px-0 text-xl font-medium select-none has-[>svg]:px-0",
        "active:scale-95 active:border-primary active:bg-primary active:text-primary-foreground motion-reduce:active:scale-100 [&_svg]:size-6",
        className,
      )}
    >
      {children}
    </Button>
  );
}

function Baris({ tuts, children }: { tuts: string; children?: ReactNode }) {
  const { tekan } = usePapan();
  return (
    <div className="flex justify-center gap-2">
      {[...tuts].map((t) => (
        <Tuts key={t} onTekan={() => tekan(t)} className="max-w-18">{t}</Tuts>
      ))}
      {children}
    </div>
  );
}

function PapanAngka({ besar }: { besar: boolean }) {
  const { tekan, hapus, kosongkan } = usePapan();
  const tinggi = besar ? "h-16 text-2xl" : undefined;
  return (
    <div className={cn("mx-auto grid w-full grid-cols-3 gap-2", besar ? "max-w-sm gap-3" : "max-w-md")}>
      {[..."123456789"].map((t) => <Tuts key={t} onTekan={() => tekan(t)} className={tinggi}>{t}</Tuts>)}
      <Tuts onTekan={kosongkan} className={cn(tinggi, "bg-transparent text-base shadow-none")}>Kosongkan</Tuts>
      <Tuts onTekan={() => tekan("0")} className={tinggi}>0</Tuts>
      <Tuts onTekan={hapus} label="Hapus satu angka" className={cn(tinggi, "bg-transparent shadow-none")}><Delete aria-hidden /></Tuts>
    </div>
  );
}

function PapanHuruf({ denganAngka }: { denganAngka: boolean }) {
  const { tekan, hapus, kosongkan } = usePapan();
  const [atas, tengah, bawah] = HURUF;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-2">
      {denganAngka && <Baris tuts={ANGKA_BARIS} />}
      <Baris tuts={atas} />
      <Baris tuts={tengah} />
      <Baris tuts={bawah}>
        <Tuts onTekan={hapus} label="Hapus satu huruf" className="max-w-32 bg-transparent shadow-none"><Delete aria-hidden /></Tuts>
        <Tuts onTekan={kosongkan} className="max-w-32 bg-transparent text-base shadow-none">Kosongkan</Tuts>
      </Baris>
      {!denganAngka && (
        <div className="flex justify-center">
          <Tuts onTekan={() => tekan(" ")} className="max-w-md text-base">
            Spasi
          </Tuts>
        </div>
      )}
    </div>
  );
}

/** Papan ketik di layar; tata letaknya mengikuti isian yang sedang dipakai. */
export function PapanKetik({ besar = false }: { besar?: boolean }) {
  const { tata } = usePapan();
  return (
    <div role="group" aria-label="Papan ketik di layar">
      {tata === "angka" ? <PapanAngka besar={besar} /> : <PapanHuruf denganAngka={tata === "kode"} />}
    </div>
  );
}
