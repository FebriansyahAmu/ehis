import { useId, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import { cariPasienDarurat, type PasienDaruratDTO } from "@/lib/api/akses/akses";
import { alamatRekam, HALAMAN_AREA } from "@/lib/kunjungan/alamatRekam";

interface Props {
  nilai: string;
  galat?: string;
  onPilih: (kunjunganId: string) => void;
}

const ketTempat = ({ noRm, area, ruangan }: PasienDaruratDTO): string => [noRm, ruangan ?? HALAMAN_AREA[area].label].join(" · ");

function SudahBisaDibuka({ pasien }: { pasien: PasienDaruratDTO }) {
  return (
    <li className="flex flex-wrap items-center gap-2 rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-slate-200">
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-slate-900">{pasien.nama}</span>
        <span className="block text-[11px] text-slate-600 tabular-nums">{ketTempat(pasien)}. Anda sudah bisa membukanya.</span>
      </span>
      <Button asChild variant="outline" size="xs" className={SENTUH}>
        <Link href={alamatRekam(pasien.area, pasien.kunjunganId)}>Buka rekam medis</Link>
      </Button>
    </li>
  );
}

export function PilihPasienDarurat({ nilai, galat, onPilih }: Props) {
  const uid = useId();
  const [noRm, setNoRm] = useState("");
  const [hasil, setHasil] = useState<PasienDaruratDTO[] | null>(null);
  const { memproses, galat: galatCari, jalankan } = useAksi();
  const perluAkses = hasil?.filter(({ bisaDibuka }) => !bisaDibuka) ?? [];
  const sudahBisa = hasil?.filter(({ bisaDibuka }) => bisaDibuka) ?? [];

  function cari() {
    const dicari = noRm.trim();
    if (!dicari) return;
    void jalankan(async () => {
      const ditemukan = await cariPasienDarurat(dicari);
      const terkunci = ditemukan.filter(({ bisaDibuka }) => !bisaDibuka);
      setHasil(ditemukan);
      onPilih(terkunci.length === 1 ? terkunci[0].kunjunganId : "");
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <Medan id={`${uid}-rm`} label="No. RM pasien" galat={galatCari ?? galat} ket="Tulis lengkap. Yang muncul hanya pasien yang sedang dirawat.">
        {(atribut) => (
          <div className="flex items-center gap-1.5">
            <Input
              {...atribut}
              autoFocus
              autoComplete="off"
              maxLength={32}
              value={noRm}
              onChange={(e) => {
                setNoRm(e.target.value);
                setHasil(null);
                onPilih("");
              }}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || hasil) return;
                e.preventDefault();
                cari();
              }}
              className="h-8 bg-white text-xs tabular-nums md:text-xs"
            />
            <Button type="button" variant="outline" size="xs" onClick={cari} aria-disabled={memproses} className={SENTUH}>
              {memproses ? <Spinner aria-hidden="true" /> : <Search aria-hidden="true" />} Cari
            </Button>
          </div>
        )}
      </Medan>
      <div role="status" className="flex flex-col gap-1.5">
        {hasil?.length === 0 && <p className="text-xs text-slate-600">Tidak ada pasien dengan No. RM ini yang sedang dirawat.</p>}
        {perluAkses.length > 0 && (
          <RadioGroup aria-label="Pasien yang akan dibuka" value={nilai} onValueChange={onPilih} className="gap-1.5">
            {perluAkses.map((pasien) => (
              <Label
                key={pasien.kunjunganId}
                htmlFor={`${uid}-${pasien.kunjunganId}`}
                className="relative flex cursor-pointer items-center gap-2.5 rounded-lg bg-white px-3 py-2 text-xs font-normal ring-1 ring-slate-200 ring-inset hover:bg-slate-50 has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-emerald-600"
              >
                <RadioGroupItem id={`${uid}-${pasien.kunjunganId}`} value={pasien.kunjunganId} />
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900">{pasien.nama}</span>
                  <span className="block text-[11px] text-slate-600 tabular-nums">{ketTempat(pasien)}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>
        )}
        {sudahBisa.length > 0 && <ul className="flex flex-col gap-1.5">{sudahBisa.map((pasien) => <SudahBisaDibuka key={pasien.kunjunganId} pasien={pasien} />)}</ul>}
      </div>
    </div>
  );
}
