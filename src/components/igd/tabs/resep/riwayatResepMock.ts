import type { IsianObat } from "@/components/shared/resep/isianResep";

export type StatusRiwayat = "Selesai" | "Diproses" | "Dikembalikan";

export interface RiwayatResepItem extends IsianObat {
  id: string;
}

export interface RiwayatResep {
  id: string;
  tanggal: string;
  noResep: string;
  dokter: string;
  unit: string;
  status: StatusRiwayat;
  items: RiwayatResepItem[];
}

export const RIWAYAT_MOCK: Record<string, RiwayatResep[]> = {
  "RM-2025-005": [
    {
      id: "rw-1",
      tanggal: "10 April 2026",
      noResep: "RES/2026/04/0189",
      dokter: "dr. Hendra Wijaya, Sp.EM",
      unit: "Poli Jantung",
      status: "Selesai",
      items: [
        {
          id: "rwi-1",
          namaObat: "Aspirin 100mg",
          kodeObat: "FAR-001",
          dosis: "100 mg",
          signa: "1×1",
          jumlah: 30,
          rute: "Oral",
          aturanPakai: "PC (Sesudah Makan)",
          keterangan: "",
          kategori: "Reguler",
        },
        {
          id: "rwi-2",
          namaObat: "Atorvastatin 20mg",
          kodeObat: "FAR-005",
          dosis: "20 mg",
          signa: "1×1",
          jumlah: 30,
          rute: "Oral",
          aturanPakai: "Malam Hari",
          keterangan: "Minum malam",
          kategori: "Reguler",
        },
        {
          id: "rwi-3",
          namaObat: "Amlodipine 5mg",
          kodeObat: "FAR-008",
          dosis: "5 mg",
          signa: "1×1",
          jumlah: 30,
          rute: "Oral",
          aturanPakai: "Terlepas dari Makan",
          keterangan: "",
          kategori: "Reguler",
        },
      ],
    },
    {
      id: "rw-2",
      tanggal: "25 Maret 2026",
      noResep: "RES/2026/03/0442",
      dokter: "dr. Anisa Putri, Sp.PD",
      unit: "Rawat Jalan",
      status: "Selesai",
      items: [
        {
          id: "rwi-4",
          namaObat: "Metformin 500mg",
          kodeObat: "FAR-007",
          dosis: "500 mg",
          signa: "3×1",
          jumlah: 60,
          rute: "Oral",
          aturanPakai: "PC (Sesudah Makan)",
          keterangan: "Mulai dosis rendah",
          kategori: "Reguler",
        },
        {
          id: "rwi-5",
          namaObat: "Omeprazole 20mg",
          kodeObat: "FAR-009",
          dosis: "20 mg",
          signa: "1×1",
          jumlah: 30,
          rute: "Oral",
          aturanPakai: "AC (Sebelum Makan)",
          keterangan: "",
          kategori: "Reguler",
        },
        {
          id: "rwi-6",
          namaObat: "Furosemide 40mg",
          kodeObat: "FAR-012",
          dosis: "40 mg",
          signa: "1×1",
          jumlah: 14,
          rute: "Oral",
          aturanPakai: "AC (Sebelum Makan)",
          keterangan: "Pantau tekanan",
          kategori: "Reguler",
        },
      ],
    },
    {
      id: "rw-3",
      tanggal: "12 Februari 2026",
      noResep: "RES/2026/02/0091",
      dokter: "dr. Anisa Putri, Sp.PD",
      unit: "IGD",
      status: "Selesai",
      items: [
        {
          id: "rwi-7",
          namaObat: "Clopidogrel 75mg",
          kodeObat: "FAR-004",
          dosis: "75 mg",
          signa: "1×1",
          jumlah: 30,
          rute: "Oral",
          aturanPakai: "PC (Sesudah Makan)",
          keterangan: "",
          kategori: "Reguler",
        },
        {
          id: "rwi-8",
          namaObat: "Morfin 10mg/mL Inj",
          kodeObat: "FAR-016",
          dosis: "10 mg/mL",
          signa: "PRN",
          jumlah: 3,
          rute: "IV Bolus",
          aturanPakai: "Terlepas dari Makan",
          keterangan: "Titrasi 2-4mg",
          kategori: "Narkotika",
        },
      ],
    },
  ],
  "RM-2025-012": [
    {
      id: "rw-4",
      tanggal: "8 April 2026",
      noResep: "RES/2026/04/0155",
      dokter: "dr. Hendra Wijaya, Sp.EM",
      unit: "Rawat Jalan",
      status: "Selesai",
      items: [
        {
          id: "rwi-9",
          namaObat: "Metformin 500mg",
          kodeObat: "FAR-007",
          dosis: "500 mg",
          signa: "2×1",
          jumlah: 60,
          rute: "Oral",
          aturanPakai: "PC (Sesudah Makan)",
          keterangan: "",
          kategori: "Reguler",
        },
        {
          id: "rwi-10",
          namaObat: "Omeprazole 20mg",
          kodeObat: "FAR-009",
          dosis: "20 mg",
          signa: "1×1",
          jumlah: 30,
          rute: "Oral",
          aturanPakai: "AC (Sebelum Makan)",
          keterangan: "",
          kategori: "Reguler",
        },
      ],
    },
  ],
};
