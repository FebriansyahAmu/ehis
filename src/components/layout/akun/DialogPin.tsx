"use client";

import { useState } from "react";
import { DialogIsian } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { IsianRahasia } from "@/components/shared/petugas/IsianRahasia";
import { useMuat } from "@/hooks/useMuat";
import { galatMedan } from "@/lib/api/galatMedan";
import { aturPin, getStatusPin } from "@/lib/api/pin/pin";
import { galatPin } from "@/lib/auth/pin";
import { tanggalKalender, localYmd } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";

const KOSONG = { sandi: "", pin: "", ulang: "" };
type Medan = keyof typeof KOSONG;

const galatIsian = ({ sandi, pin, ulang }: typeof KOSONG): Partial<Record<Medan, string>> | null => {
  if (!sandi) return { sandi: "Isi kata sandi akun Anda" };
  const salah = galatPin(pin);
  if (salah) return { pin: salah };
  return pin === ulang ? null : { ulang: "Belum sama dengan PIN di atas" };
};

export function DialogPin({ onTutup }: { onTutup: () => void }) {
  const { data } = useMuat(getStatusPin);
  const [isian, setIsian] = useState(KOSONG);
  const [galat, setGalat] = useState<Partial<Record<Medan, string>>>({});

  async function kirim(): Promise<string | null> {
    try {
      await aturPin({ sandi: isian.sandi, pin: isian.pin });
      toast.success("PIN disimpan", "Pakai PIN ini saat diminta mengonfirmasi obat");
      return null;
    } catch (e) {
      const medan = galatMedan(e);
      setGalat(medan);
      return medan.pin || medan.sandi ? "PIN belum disimpan. Periksa isian yang ditandai" : pesanGalat(e);
    }
  }

  function simpan() {
    const kurang = galatIsian(isian);
    setGalat(kurang ?? {});
    return kurang ? null : kirim();
  }

  const medan = (nama: Medan) => ({
    id: `pin-${nama}`,
    nilai: isian[nama],
    galat: galat[nama],
    onUbah: (v: string) => {
      setIsian((i) => ({ ...i, [nama]: v }));
      setGalat((g) => ({ ...g, [nama]: undefined }));
    },
  });

  return (
    <DialogIsian
      buka
      onBuka={(buka) => !buka && onTutup()}
      judul="PIN konfirmasi"
      deskripsi={data?.diaturAt
        ? `PIN Anda dibuat ${tanggalKalender(localYmd(data.diaturAt))}. PIN baru menggantikan yang lama.`
        : "PIN dipakai saat Anda menjadi petugas kedua atau menerima obat di komputer rekan, jadi kata sandi tidak perlu diketik di sana."}
      simpan="Simpan PIN"
      onSimpan={simpan}
    >
      <IsianRahasia {...medan("sandi")} jenis="sandi" label="Kata sandi akun Anda" />
      <div className="grid gap-3 sm:grid-cols-2">
        <IsianRahasia {...medan("pin")} jenis="pin" label="PIN baru, 6 angka" ket="Bukan angka berurutan atau tanggal lahir" />
        <IsianRahasia {...medan("ulang")} jenis="pin" label="Ulangi PIN baru" />
      </div>
    </DialogIsian>
  );
}
