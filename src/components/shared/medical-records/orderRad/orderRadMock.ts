import type { ActiveOrder, RiwayatOrder } from "./orderRadShared";

export const ACTIVE_ORDERS_MOCK: Record<string, ActiveOrder[]> = {
  "RM-2025-005": [
    {
      id: "ao-rad-1",
      noOrder: "RAD/2026/04/0218",
      tanggal: "14 April 2026",
      jam: "09:50",
      dokter: "dr. Hendra Wijaya, Sp.EM",
      status: "Diproses",
      catatan: "CITO — evaluasi edema paru",
      items: [
        { id: "roi-1", kode: "RAD-XR001", nama: "Foto Thorax PA", modalitas: "X-Ray", waktuTunggu: "30–60 mnt" },
        { id: "roi-2", kode: "RAD-CT001", nama: "CT Scan Kepala Non-Kontras", modalitas: "CT Scan", waktuTunggu: "1–2 jam" },
      ],
    },
  ],
  "RM-2025-012": [
    {
      id: "ao-rad-2",
      noOrder: "RAD/2026/04/0205",
      tanggal: "14 April 2026",
      jam: "11:30",
      dokter: "dr. Hendra Wijaya, Sp.EM",
      status: "Menunggu",
      items: [
        { id: "roi-3", kode: "RAD-US006", nama: "USG FAST (Trauma)", modalitas: "USG", waktuTunggu: "30 mnt" },
      ],
    },
  ],
  "RM-2025-003": [
    {
      id: "ao-rad-ri-1",
      noOrder: "RAD/2026/05/0341",
      tanggal: "7 Mei 2026",
      jam: "08:15",
      dokter: "dr. Anisa Putri, Sp.JP",
      status: "Selesai",
      catatan: "Evaluasi kardiomegali — hari perawatan ke-3",
      items: [
        { id: "roi-ri-1", kode: "RAD-XR001", nama: "Foto Thorax PA", modalitas: "X-Ray", waktuTunggu: "30–60 mnt" },
      ],
    },
  ],
};

export const RIWAYAT_RAD_MOCK: Record<string, RiwayatOrder[]> = {
  "RM-2025-005": [
    {
      id: "rr-1",
      noOrder: "RAD/2026/02/0114",
      tanggal: "12 Februari 2026",
      jam: "10:45",
      dokter: "dr. Hendra Wijaya, Sp.EM",
      unit: "IGD",
      status: "Selesai",
      items: [
        { id: "rri-1", kode: "RAD-XR001", nama: "Foto Thorax PA", modalitas: "X-Ray", waktuTunggu: "30–60 mnt" },
        { id: "rri-2", kode: "RAD-XR010", nama: "Foto Skull AP + Lateral", modalitas: "X-Ray", waktuTunggu: "30 mnt" },
      ],
      hasil: [
        {
          modalitas: "X-Ray",
          proyeksi: "PA",
          temuan:
            "Jantung: kardiomegali (CTR ± 0.58). Aorta: elongasi ringan. Trakea: deviasi minimal ke kanan. Hilus: melebar bilateral. Kedua paru: tampak infiltrat difus di zona bawah bilateral, kesan edema paru. Sinus kostofrenikus bilateral tumpul (efusi pleura minimal bilateral). Diafragma: mendatar.",
          kesan:
            "Kardiomegali dengan gambaran edema paru dan efusi pleura minimal bilateral. Curiga gagal jantung kongestif.",
          radiolog: "dr. Purnomo, Sp.Rad",
          tanggalBaca: "12 Feb 2026, 12:30",
        },
        {
          modalitas: "X-Ray",
          proyeksi: "AP + Lateral",
          temuan:
            "Tulang-tulang kepala: intak, tidak tampak fraktur. Jaringan lunak: tidak tampak pembengkakan. Sinus paranasalis: dalam batas normal.",
          kesan: "Tidak tampak kelainan pada foto kepala.",
          radiolog: "dr. Purnomo, Sp.Rad",
          tanggalBaca: "12 Feb 2026, 12:35",
        },
      ],
    },
    {
      id: "rr-2",
      noOrder: "RAD/2026/01/0058",
      tanggal: "5 Januari 2026",
      jam: "14:20",
      dokter: "dr. Anisa Putri, Sp.PD",
      unit: "Poli Penyakit Dalam",
      status: "Selesai",
      items: [
        { id: "rri-3", kode: "RAD-CT001", nama: "CT Scan Kepala Non-Kontras", modalitas: "CT Scan", waktuTunggu: "1–2 jam" },
      ],
      hasil: [
        {
          modalitas: "CT Scan",
          temuan:
            "Parenkim otak: tidak tampak lesi hiperdens (perdarahan intrakranial). Tidak tampak lesi hipodens (infark). Sistem ventrikel: tidak melebar, tidak ada midline shift. Sulci kortikal: tidak melebar. Fossa posterior: serebelum normal. Tulang kepala: intak.",
          kesan:
            "CT Scan Kepala Non-Kontras dalam batas normal. Tidak tampak perdarahan intrakranial maupun infark akut.",
          radiolog: "dr. Rini Susanti, Sp.Rad",
          tanggalBaca: "5 Jan 2026, 16:00",
        },
      ],
    },
  ],
  "RM-2025-012": [
    {
      id: "rr-3",
      noOrder: "RAD/2026/04/0099",
      tanggal: "8 April 2026",
      jam: "08:30",
      dokter: "dr. Dewi Kusuma, Sp.JP",
      unit: "Poli Jantung",
      status: "Selesai",
      items: [
        { id: "rri-4", kode: "RAD-XR001", nama: "Foto Thorax PA", modalitas: "X-Ray", waktuTunggu: "30–60 mnt" },
        { id: "rri-5", kode: "RAD-US007", nama: "Echocardiografi", modalitas: "USG", waktuTunggu: "2–3 jam" },
      ],
      hasil: [
        {
          modalitas: "X-Ray",
          proyeksi: "PA",
          temuan:
            "Jantung: CTR ± 0.54, batas jantung kiri melebar ke lateral. Aorta: tidak tampak elongasi bermakna. Paru: corakan vaskular meningkat, tidak tampak infiltrat. Sinus kostofrenikus bilateral tajam.",
          kesan: "Kardiomegali ringan. Tidak tampak tanda bendungan paru.",
          radiolog: "dr. Purnomo, Sp.Rad",
          tanggalBaca: "8 Apr 2026, 09:15",
        },
        {
          modalitas: "USG",
          temuan:
            "LV: dilatasi ringan (LVEDD 58 mm), hipokinesis dinding inferior. EF 42% (Simpson biplane). LA: dilatasi ringan. Katup: MR ringan, tidak ada stenosis bermakna. Perikardium: tidak ada efusi.",
          kesan:
            "Disfungsi sistolik LV ringan-sedang (EF 42%), LV dan LA dilatasi ringan. Hipokinesis dinding inferior, pertimbangkan iskemia. MR ringan.",
          radiolog: "dr. Kartika, Sp.JP (Ekokardiografi)",
          tanggalBaca: "8 Apr 2026, 11:00",
        },
      ],
    },
  ],
  "RM-2025-003": [
    {
      id: "rr-ri-1",
      noOrder: "RAD/2026/05/0312",
      tanggal: "5 Mei 2026",
      jam: "07:30",
      dokter: "dr. Anisa Putri, Sp.JP",
      unit: "Rawat Inap",
      status: "Selesai",
      items: [
        { id: "rri-ri-1", kode: "RAD-XR001", nama: "Foto Thorax PA", modalitas: "X-Ray", waktuTunggu: "30–60 mnt" },
        { id: "rri-ri-2", kode: "RAD-US007", nama: "Echocardiografi", modalitas: "USG", waktuTunggu: "2–3 jam" },
      ],
      hasil: [
        {
          modalitas: "X-Ray",
          proyeksi: "PA",
          temuan:
            "Jantung: kardiomegali (CTR ± 0.62). Aorta: elongasi ringan. Kedua paru: infiltrat di zona bawah bilateral berkurang dibanding foto sebelumnya, masih tampak haziness di basis. Sinus kostofrenikus bilateral masih tumpul minimal. Diafragma: mendatar.",
          kesan:
            "Kardiomegali dengan perbaikan gambaran edema paru dibanding foto sebelumnya. Efusi pleura bilateral minimal, kesan residual.",
          radiolog: "dr. Purnomo, Sp.Rad",
          tanggalBaca: "5 Mei 2026, 09:00",
        },
        {
          modalitas: "USG",
          temuan:
            "LV: dilatasi sedang (LVEDD 62 mm), hipokinesis global. EF 28% (Simpson biplane). LA: dilatasi sedang (LAD 46 mm). Katup: MR sedang (regurgitasi jet ke LA), TR ringan. IVC: dilatasi (20 mm), kolapsibilitas < 50% — kesan tekanan vena sentral meningkat. Perikardium: efusi minimal.",
          kesan:
            "Disfungsi sistolik LV berat (EF 28%), dilatasi LV dan LA. MR sedang. Peningkatan tekanan pengisian LV konsisten dengan GJK dekompensata.",
          radiolog: "dr. Kartika, Sp.JP (Ekokardiografi)",
          tanggalBaca: "5 Mei 2026, 11:30",
        },
      ],
    },
    {
      id: "rr-ri-2",
      noOrder: "RAD/2026/03/0188",
      tanggal: "20 Maret 2026",
      jam: "10:00",
      dokter: "dr. Anisa Putri, Sp.JP",
      unit: "Poli Jantung",
      status: "Selesai",
      items: [
        { id: "rri-ri-3", kode: "RAD-XR001", nama: "Foto Thorax PA", modalitas: "X-Ray", waktuTunggu: "30–60 mnt" },
      ],
      hasil: [
        {
          modalitas: "X-Ray",
          proyeksi: "PA",
          temuan:
            "Jantung: CTR ± 0.60, pembesaran LV dan LA. Aorta: elongasi ringan. Paru: corakan vaskular meningkat, tidak tampak infiltrat aktif. Sinus kostofrenikus bilateral tajam.",
          kesan:
            "Kardiomegali dengan pembesaran LV dan LA. Tidak tampak tanda bendungan paru aktif saat ini.",
          radiolog: "dr. Purnomo, Sp.Rad",
          tanggalBaca: "20 Mar 2026, 11:45",
        },
      ],
    },
  ],
};
