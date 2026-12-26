"use client";

import { useRef, useState } from "react";
import { UserCheck } from "lucide-react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { Ambil } from "@/hooks/useMuat";
import { galatMedan } from "@/lib/api/galatMedan";
import { galatPin } from "@/lib/auth/pin";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { IsianRahasia } from "./IsianRahasia";
import { PilihPetugasKedua } from "./PilihPetugasKedua";

const TANPA_GALAT: ReturnType<typeof galatMedan> = {};
const KOSONG = { pin: "", sandi: "" };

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
  const [petugas, setPetugas] = useState<PetugasPilihanDTO | null>(null);
  const [membuat, setMembuat] = useState(false);
  const [{ pin, sandi }, setIsian] = useState(KOSONG);
  const [memeriksa, setMemeriksa] = useState(false);
  const [ditolak, setDitolak] = useState(TANPA_GALAT);
  const [gagal, setGagal] = useState<string | null>(null);

  function ulangi(buatBaru: boolean) {
    setMembuat(buatBaru);
    setIsian(KOSONG);
    setDitolak(TANPA_GALAT);
    setGagal(null);
  }

  function galatIsian(): ReturnType<typeof galatMedan> | null {
    if (!petugas) return { pegawaiId: "Pilih petugasnya" };
    if (membuat && !sandi) return { sandi: "Isi kata sandi akun" };
    const salah = membuat ? galatPin(pin) : pin ? null : "Isi PIN petugas itu";
    return salah ? { pin: salah } : null;
  }

  async function periksa() {
    if (memeriksa) return;
    setGagal(null);
    const kurang = galatIsian();
    if (kurang || !petugas) {
      setDitolak(kurang ?? TANPA_GALAT);
      return;
    }
    setMemeriksa(true);
    try {
      onBukti(await konfirmasi({ pegawaiId: petugas.pegawaiId, pin, ...(membuat && { sandi }) }));
      setDitolak(TANPA_GALAT);
      setMembuat(false);
      wadah.current?.focus();
    } catch (e) {
      const medan = galatMedan(e);
      setDitolak(medan);
      if (!medan.pegawaiId && !medan.pin && !medan.sandi) setGagal(pesanGalat(e));
    } finally {
      setIsian(KOSONG);
      setMemeriksa(false);
    }
  }

  const tombol = (
    <Button type="button" size="sm" variant="outline" aria-disabled={memeriksa} onClick={() => void periksa()} className="h-8 bg-white text-xs">
      {memeriksa && <Spinner aria-hidden="true" />}{membuat ? "Buat PIN dan konfirmasi" : "Konfirmasi"}
    </Button>
  );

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
            nilai={petugas?.pegawaiId ?? ""}
            ambil={ambil}
            onPilih={(dipilih) => {
              setPetugas(dipilih);
              ulangi(!dipilih.punyaPin);
            }}
          />
          {membuat && (
            <IsianRahasia
              id={`${id}-sandi`}
              label="Kata sandi akunnya"
              jenis="sandi"
              nilai={sandi}
              galat={ditolak.sandi}
              ket="Hanya untuk membuat PIN, diketik sendiri oleh petugas itu"
              onUbah={(v) => setIsian((i) => ({ ...i, sandi: v }))}
            />
          )}
          <div className={membuat ? "space-y-1.5 @lg:col-span-2" : "space-y-1.5"}>
            <IsianRahasia
              id={`${id}-pin`}
              label={membuat ? "PIN baru, 6 angka" : "PIN petugas itu"}
              jenis="pin"
              nilai={pin}
              galat={ditolak.pin}
              ket={membuat ? "Dipakai untuk konfirmasi berikutnya. Jangan angka berurutan atau tanggal lahir" : "Diketik sendiri oleh petugas itu"}
              onUbah={(v) => setIsian((i) => ({ ...i, pin: v }))}
              onEnter={() => void periksa()}
            >
              {tombol}
            </IsianRahasia>
            {petugas && (
              <Button type="button" size="xs" variant="link" className="h-auto px-0 text-[11px] text-slate-700" onClick={() => ulangi(!membuat)}>
                {membuat ? "Pakai PIN yang sudah ada" : "Lupa PIN, buat yang baru"}
              </Button>
            )}
          </div>
        </div>
      )}
      <p role="alert" className="mt-2 text-[11px] text-rose-700 empty:hidden">{gagal}</p>
    </div>
  );
}
