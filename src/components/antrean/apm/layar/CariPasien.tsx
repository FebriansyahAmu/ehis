"use client";

import { useState } from "react";
import { ArrowRight, CircleAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { hanyaAngka, lahirDariKetikan, maskTanggal, tanggalDariData } from "@/lib/antrean/apm/isian";
import { getAllMergedPatients } from "@/lib/registration/registrationStore";
import type { PatientMaster } from "@/lib/data";
import { Layar } from "../Layar";
import { fokusGalat, IsianKiosk } from "../papan/IsianKiosk";
import type { Isian } from "../apmState";

interface Props {
  isian: Isian;
  onIsi: (isian: Partial<Isian>) => void;
  onKetemu: (p: PatientMaster) => void;
  onPasienBaru: () => void;
  onKembali: () => void;
}

/** Satu-satunya layar ketik pasien lama. Nomor saja tidak cukup: tanggal lahir harus cocok sebelum data dibuka. */
export function CariPasien({ isian, onIsi, onKetemu, onPasienBaru, onKembali }: Props) {
  const [galat, setGalat] = useState<{ kunci?: string; lahir?: string }>({});
  const [takCocok, setTakCocok] = useState(false);

  const cari = () => {
    const lahir = lahirDariKetikan(isian.lahir, new Date());
    const g = {
      kunci: isian.kunci.length < 4 ? "Masukkan salah satu nomor Anda." : undefined,
      lahir: lahir ? undefined : "Masukkan tanggal lahir lengkap, contoh 17/08/1965.",
    };
    setGalat(g);
    setTakCocok(false);
    if (g.kunci || g.lahir) return fokusGalat(g, ["kunci", "lahir"]);
    const p = getAllMergedPatients().find((x) => [x.nik, x.noRM, x.penjamin.nomor ?? ""].some((n) => hanyaAngka(n) === isian.kunci));
    if (p && tanggalDariData(p.tanggalLahir) === lahir) onKetemu(p);
    else setTakCocok(true);
  };

  const isi = (ubah: Partial<Isian>) => {
    onIsi(ubah);
    setTakCocok(false);
    setGalat((g) => ({ ...g, ...Object.fromEntries(Object.keys(ubah).map((k) => [k, undefined])) }));
  };

  return (
    <Layar judul="Cari data Anda" ket="Dua data ini dicocokkan agar data Anda tidak terbuka oleh orang lain." papan="samping" onKembali={onKembali} onKirim={cari} utama={{ label: "Lanjut", ikon: <ArrowRight aria-hidden /> }}>
      <FieldGroup className="gap-5">
        {takCocok && (
          <Alert variant="destructive" className="rounded-xl text-base">
            <CircleAlert aria-hidden />
            <AlertTitle className="line-clamp-none">Data tidak cocok</AlertTitle>
            <AlertDescription className="text-base text-foreground *:data-[slot=button]:mt-2">
              Periksa lagi nomor dan tanggal lahir Anda, atau minta bantuan petugas.
              <Button type="button" variant="outline" className="h-12 rounded-xl px-4 text-base" onClick={onPasienBaru}>Saya belum pernah berobat di sini</Button>
            </AlertDescription>
          </Alert>
        )}
        <IsianKiosk
          id="kunci" label="Nomor rekam medis, NIK, atau kartu BPJS" tata="angka" pertama
          nilai={isian.kunci} onUbah={(v) => isi({ kunci: hanyaAngka(v).slice(0, 16) })}
          ket={takCocok ? undefined : "Pakai salah satu saja, cukup angkanya."} galat={galat.kunci}
        />
        <IsianKiosk
          id="lahir" label="Tanggal lahir" tata="angka" contoh="HH/BB/TTTT"
          nilai={isian.lahir} onUbah={(v) => isi({ lahir: maskTanggal(v) })}
          ket={takCocok ? undefined : "Hari, bulan, lalu tahun. Garis miring muncul sendiri."} galat={galat.lahir}
        />
      </FieldGroup>
    </Layar>
  );
}
