"use client";

import { useRef, useState } from "react";
import { UserCheck } from "lucide-react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { Ambil } from "@/hooks/useMuat";
import { galatMedan } from "@/lib/api/galatMedan";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { PilihPetugasKedua } from "./PilihPetugasKedua";

const TANPA_GALAT: ReturnType<typeof galatMedan> = {};

export function KonfirmasiPetugasKedua({ id, label, ket, kosong, galat, ambil, konfirmasi, bukti, onBukti }: {
  id: string;
  label: string;
  ket: string;
  kosong: string;
  galat: string | null;
  ambil: Ambil<PetugasPilihanDTO[]>;
  konfirmasi: (input: KonfirmasiPetugasInput) => Promise<BuktiPetugasDTO>;
  bukti: BuktiPetugasDTO | null;
  onBukti: (bukti: BuktiPetugasDTO | null) => void;
}) {
  const wadah = useRef<HTMLDivElement>(null);
  const [pegawaiId, setPegawaiId] = useState("");
  const [sandi, setSandi] = useState("");
  const [memeriksa, setMemeriksa] = useState(false);
  const [ditolak, setDitolak] = useState(TANPA_GALAT);
  const [gagal, setGagal] = useState<string | null>(null);

  async function periksa() {
    if (memeriksa) return;
    setGagal(null);
    if (!pegawaiId || !sandi) {
      setDitolak(pegawaiId ? { sandi: "Isi kata sandinya" } : { pegawaiId: "Pilih petugasnya" });
      return;
    }
    setMemeriksa(true);
    try {
      onBukti(await konfirmasi({ pegawaiId, sandi }));
      setDitolak(TANPA_GALAT);
      wadah.current?.focus();
    } catch (e) {
      const medan = galatMedan(e);
      setDitolak(medan);
      if (!medan.pegawaiId && !medan.sandi) setGagal(pesanGalat(e));
    } finally {
      setSandi("");
      setMemeriksa(false);
    }
  }

  return (
    <div ref={wadah} tabIndex={-1} className="@container min-w-0 rounded-lg bg-slate-50 p-3 outline-none">
      {bukti ? (
        <div role="status" className="flex flex-wrap items-center gap-2 text-xs">
          <UserCheck aria-hidden="true" className="size-4 shrink-0 text-emerald-700" />
          <p className="min-w-0 flex-1 text-slate-800">
            <span className="font-semibold text-slate-900">{bukti.nama}</span> ({bukti.profesi}) sudah mengonfirmasi
          </p>
          <Button type="button" size="xs" variant="ghost" className={SENTUH} onClick={() => onBukti(null)}>Ganti petugas</Button>
        </div>
      ) : (
        <div className="grid gap-3 @lg:grid-cols-2">
          <PilihPetugasKedua
            id={id}
            label={label}
            ket={ket}
            kosong={kosong}
            galat={ditolak.pegawaiId ?? galat}
            nilai={pegawaiId}
            ambil={ambil}
            onPilih={(v) => {
              setPegawaiId(v);
              setDitolak(TANPA_GALAT);
            }}
          />
          <Medan id={`${id}-sandi`} label="Kata sandi akunnya" galat={ditolak.sandi} ket="Diketik sendiri oleh petugas itu, tidak disimpan">
            {(atribut) => (
              <span className="flex gap-1.5">
                <Input
                  {...atribut}
                  type="password"
                  autoComplete="new-password"
                  value={sandi}
                  onChange={(e) => setSandi(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    void periksa();
                  }}
                  className="h-8 bg-white text-xs md:text-xs"
                />
                <Button type="button" size="sm" variant="outline" aria-disabled={memeriksa} onClick={() => void periksa()} className="h-8 bg-white text-xs">
                  {memeriksa && <Spinner aria-hidden="true" />}Konfirmasi
                </Button>
              </span>
            )}
          </Medan>
        </div>
      )}
      <p role="alert" className="mt-2 text-[11px] text-rose-700 empty:hidden">{gagal}</p>
    </div>
  );
}
