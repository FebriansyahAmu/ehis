"use client";

// Check-in Mobile JKN: masukkan kode booking, lalu periksa datanya (Periksa.tsx).

import { useState } from "react";
import { Search } from "lucide-react";
import { normalKode } from "@/lib/antrean/apm/isian";
import type { HasilBooking } from "@/lib/antrean/apm/tiket";
import { Layar } from "../Layar";
import { fokusGalat, IsianKiosk } from "../papan/IsianKiosk";

/** Sesudah sekian kali tidak ditemukan, pasien diarahkan ke petugas. */
const BATAS_GAGAL = 3;

const pesan = (h: HasilBooking, gagal: number): string => {
  switch (h.jenis) {
    case "tidakDitemukan":
      return gagal >= BATAS_GAGAL
        ? "Kode booking masih tidak ditemukan. Tunjukkan kode Anda ke petugas loket admisi."
        : "Kode booking tidak ditemukan. Periksa lagi huruf dan angkanya.";
    case "tanggalLain": return `Booking ini untuk ${h.tanggal}. Check-in hanya bisa pada hari pemeriksaan.`;
    case "batal": return "Booking ini sudah dibatalkan. Ambil nomor antrean baru di layar awal.";
    case "selesai": return "Kunjungan untuk kode ini sudah selesai.";
    default: return "";
  }
};

export function LayarBooking({ kode, onIsi, onPeriksa, onKembali }: {
  kode: string;
  onIsi: (kode: string) => void;
  /** Memeriksa kode; layar berpindah sendiri bila kodenya bisa dipakai. */
  onPeriksa: (kode: string) => HasilBooking;
  onKembali: () => void;
}) {
  const [galat, setGalat] = useState<string>();
  const [gagal, setGagal] = useState(0);

  const kirim = () => {
    const hasil = kode ? onPeriksa(kode) : null;
    const kali = hasil?.jenis === "tidakDitemukan" ? gagal + 1 : gagal;
    const g = hasil ? pesan(hasil, kali) : "Masukkan kode booking Anda.";
    if (!g) return;
    setGalat(g);
    setGagal(kali);
    fokusGalat({ kode: g }, ["kode"]);
  };

  return (
    <Layar judul="Check-in Mobile JKN" ket="Masukkan kode booking dari aplikasi Mobile JKN." papan="bawah" onKembali={onKembali} onKirim={kirim} utama={{ label: "Periksa kode", ikon: <Search aria-hidden /> }}>
      <div className="max-w-2xl">
        <IsianKiosk
          id="kode" label="Kode booking" tata="kode" pertama nilai={kode} galat={galat}
          onUbah={(v) => { setGalat(undefined); onIsi(normalKode(v).slice(0, 20)); }}
          ket="Kode ada di rincian antrean pada aplikasi. Tidak perlu mengetik spasi atau tanda hubung."
          className="h-18 text-3xl font-medium tracking-wider md:text-3xl"
        />
      </div>
    </Layar>
  );
}
