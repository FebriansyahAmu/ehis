"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { searchPatients, type PatientDTO } from "@/lib/api/patients";
import { infoDariNik } from "@/lib/pasien/nik";
import { cn } from "@/lib/ui/utils";
import { MEDAN_INPUT, Medan, SENTUH } from "./pasienBaruShared";
import { formatUmur, keTeksTanggal } from "./pasienBaruTypes";

export interface CekNik {
  nik: string;
  status: "cek" | "baru" | "ada" | "galat";
  pasien?: PatientDTO;
}

type SaranNik = NonNullable<ReturnType<typeof infoDariNik>>;

export function useCekNik(nik: string, aktif = true): CekNik | null {
  const [hasil, setHasil] = useState<CekNik | null>(null);
  useEffect(() => {
    if (!aktif || !/^\d{16}$/.test(nik)) return;
    const ac = new AbortController();
    const t = window.setTimeout(() => {
      setHasil({ nik, status: "cek" });
      searchPatients({ q: nik, by: "nik", limit: 1 }, ac.signal)
        .then(({ items }) => !ac.signal.aborted && setHasil({ nik, status: items[0] ? "ada" : "baru", pasien: items[0] }))
        .catch(() => !ac.signal.aborted && setHasil({ nik, status: "galat" }));
    }, 250);
    return () => {
      window.clearTimeout(t);
      ac.abort();
    };
  }, [nik, aktif]);
  return hasil && hasil.nik === nik && aktif ? hasil : null;
}

function StatusCek({ nik, cek, teksBaru }: { nik: string; cek: CekNik | null; teksBaru: string }) {
  if (cek?.status === "cek") {
    return (
      <>
        <Spinner aria-hidden="true" className="size-3" /> Memeriksa NIK…
      </>
    );
  }
  if (cek?.status === "baru") return <span className="text-emerald-800">{teksBaru}</span>;
  if (cek?.status === "galat") return "NIK belum bisa dicek. Data ganda tetap dicegah saat disimpan";
  return `${nik.length}/16 digit`;
}

export function MedanNik({
  id, nik, cek, teksBaru, wajib, galat, onChange,
}: {
  id: string;
  nik: string;
  cek: CekNik | null;
  teksBaru: string;
  wajib?: boolean;
  galat?: string;
  onChange: (nik: string) => void;
}) {
  return (
    <Medan
      id={id}
      label="NIK"
      wajib={wajib}
      galat={galat}
      hint={
        <span role="status" className="flex items-center gap-1.5 tabular-nums">
          <StatusCek nik={nik} cek={cek} teksBaru={teksBaru} />
        </span>
      }
    >
      {(desc, salah) => (
        <Input
          id={id}
          value={nik}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 16))}
          inputMode="numeric"
          maxLength={16}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          aria-invalid={salah}
          aria-describedby={desc}
          className={cn(MEDAN_INPUT, "tracking-wide tabular-nums")}
        />
      )}
    </Medan>
  );
}

export function TemuanNik({
  nik, cek, arahanGanda, tanggalLahir, gender, onIsi,
}: {
  nik: string;
  cek: CekNik | null;
  arahanGanda: string;
  tanggalLahir: string;
  gender: string;
  onIsi: (saran: SaranNik) => void;
}) {
  if (cek?.status === "ada" && cek.pasien) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
        <p className="min-w-0 flex-1 basis-56">
          <span className="font-semibold">NIK ini sudah terdaftar</span> atas nama {cek.pasien.nama} ·{" "}
          <span className="tabular-nums">RM {cek.pasien.noRm}</span>. {arahanGanda}
        </p>
        <Button asChild variant="secondary" size="xs" className={cn("bg-white", SENTUH)}>
          <Link href={`/ehis-registration/pasien/${cek.pasien.id}`}>
            Buka pasien
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );
  }

  const saran = infoDariNik(nik);
  if (!saran || (saran.tanggalLahir === tanggalLahir && saran.gender === gender)) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
      <WandSparkles aria-hidden="true" className="size-3.5 text-emerald-700" />
      <span className="min-w-0 flex-1 tabular-nums">
        NIK menyiratkan lahir {keTeksTanggal(saran.tanggalLahir)} ({formatUmur(saran.tanggalLahir)}) · {saran.gender === "P" ? "perempuan" : "laki-laki"}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        onClick={() => onIsi(saran)}
        className={cn("text-emerald-800 hover:bg-emerald-50", SENTUH)}
      >
        Isi dari NIK
      </Button>
    </div>
  );
}
