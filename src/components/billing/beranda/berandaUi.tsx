"use client";

// Potongan UI Beranda Billing. Kartu tanpa garis, badge bernada, bilah <progress> dan grup tombol
// saring DIPAKAI ULANG dari UI bersama V-Claim (pola yang sama dengan Beranda BPJS & Antrean) —
// diekspor ulang dari satu titik agar modul billing tak tersebar mengimpor jalur BPJS.
// Galat muat data (alert + "Coba lagi") dari komponen bersama shared/GalatMuat.

export { BadgeNada, KARTU, Meter, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
export { GalatIzin, GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
