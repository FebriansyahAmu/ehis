import { ROLE_CFG, type UserRole } from "@/lib/pengguna/peran";

// ── Types ─────────────────────────────────────────────────

export type CrudAction = "read" | "create" | "update" | "delete" | "export";

export interface PermissionLeaf {
  key: string;
  label: string;
  actions: CrudAction[];
}

export interface PermissionModule {
  key: string;
  label: string;
  icon?: string;
  /** Sub-modul / sub-tab leaves */
  leaves: PermissionLeaf[];
}

/**
 * Map[roleId][leafKey] → array of granted actions
 */
export type RBACMap = Record<UserRole, Record<string, CrudAction[]>>;

// ── Permission Tree ──────────────────────────────────────

export const PERMISSION_TREE: PermissionModule[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    leaves: [
      { key: "dashboard.view",        label: "Dashboard Operasional",        actions: ["read"] },
    ],
  },
  {
    key: "clinical",
    label: "Klinis",
    leaves: [
      { key: "clinical.igd",          label: "IGD",                          actions: ["read", "create", "update", "delete"] },
      { key: "clinical.ri",           label: "Rawat Inap",                   actions: ["read", "create", "update", "delete"] },
      { key: "clinical.intensif",     label: "Perawatan Intensif",           actions: ["read", "create", "update"] },
      { key: "clinical.rj",           label: "Rawat Jalan",                  actions: ["read", "create", "update", "delete"] },
      { key: "clinical.rekammedis",   label: "Rekam Medis (Asesmen/Anamnesis/Observasi)", actions: ["read", "create", "update", "delete"] },
      { key: "clinical.cppt",         label: "CPPT (SOAP)",                  actions: ["read", "create", "update", "delete"] },
      { key: "clinical.diagnosa",     label: "Diagnosa (ICD-10)",            actions: ["read", "create", "update", "delete"] },
      // Prosedur ICD-9-CM dipisah dari clinical.diagnosa → bisa diberikan ke Perawat (input ICD-9)
      // tanpa membuka hak tulis diagnosis ICD-10. Tak ada "update" (endpoint hanya add/delete).
      { key: "clinical.prosedur",     label: "Prosedur (ICD-9-CM)",          actions: ["read", "create", "delete"] },
      { key: "clinical.tindakan",     label: "Tindakan / Order",             actions: ["read", "create", "update", "delete"] },
      // Informed Consent (PMK 290) — immutable (add/delete only), tanpa "update".
      { key: "clinical.consent",      label: "Informed Consent (PMK 290)",   actions: ["read", "create", "delete"] },
      { key: "clinical.resep",        label: "Resep & Obat",                 actions: ["read", "create", "update", "delete"] },
      // Rekonsiliasi obat (PMK 72/2016 · SNARS PP 3.1 · SKP 3) — append-only per fase (snapshot).
      // DIPISAH dari clinical.resep: penanggung jawab klinis = Apoteker (kolaborasi Dokter/Perawat),
      // tapi mereka TIDAK boleh menulis resep. Endpoint /kunjungan/:id/rekonsiliasi GET+POST → read/create saja.
      { key: "clinical.rekonsiliasi", label: "Rekonsiliasi Obat (PMK 72)",   actions: ["read", "create"] },
      // Asuhan keperawatan (SDKI/SLKI/SIKI) — domain Perawat (penulis utama); Dokter co-sign.
      // Resource sendiri agar Perawat punya CREATE penuh tanpa membuka clinical.rekammedis shared.
      { key: "clinical.keperawatan", label: "Asuhan Keperawatan (SDKI)",     actions: ["read", "create", "update", "delete"] },
      // Pemeriksaan Fisik (SNARS AP 1) — tab Pemeriksaan. Fisik append-only (read/create);
      // sub Anatomi/Penandaan = daftar hidup (update catatan + delete tanda). Satu resource utk
      // seluruh tab. Dokter & Perawat sama-sama memeriksa.
      { key: "clinical.pemeriksaan", label: "Pemeriksaan Fisik (AP 1)",      actions: ["read", "create", "update", "delete"] },
      // Penilaian Klinis (tab Penilaian) — sub-menu assessment append-only (Fisik/Nyeri/Status/…).
      // Satu resource utk seluruh tab; read/create (koreksi = baris baru). Dokter & Perawat menilai.
      { key: "clinical.penilaian",   label: "Penilaian Klinis (Assessment)", actions: ["read", "create"] },
    ],
  },
  {
    key: "ancillary",
    label: "Penunjang",
    leaves: [
      { key: "ancillary.lab.worklist", label: "Lab — Worklist",              actions: ["read", "update"] },
      { key: "ancillary.lab.validate", label: "Lab — Validasi Hasil",        actions: ["read", "update"] },
      { key: "ancillary.lab.critical", label: "Lab — Critical Value",        actions: ["read", "create"] },
      { key: "ancillary.rad.worklist", label: "Rad — Worklist",              actions: ["read", "update"] },
      { key: "ancillary.rad.expertise", label: "Rad — Ekspertise Laporan",   actions: ["read", "create", "update"] },
      { key: "ancillary.farmasi.telaah", label: "Farmasi — Telaah Resep",    actions: ["read", "update"] },
      { key: "ancillary.farmasi.serah",  label: "Farmasi — Dispensing & Serah", actions: ["read", "update"] },
    ],
  },
  {
    key: "registration",
    label: "Registrasi & Billing",
    leaves: [
      { key: "registration.loket",    label: "Loket Registrasi — Akses Modul", actions: ["read"] },
      { key: "registration.pasien",   label: "Master Pasien",                actions: ["read", "create", "update", "delete"] },
      { key: "registration.kunjungan", label: "Pendaftaran Kunjungan",       actions: ["read", "create", "update", "delete"] },
      { key: "billing.invoice",       label: "Billing — Invoice",            actions: ["read", "create", "update", "delete", "export"] },
      { key: "billing.kasir",         label: "Billing — Kasir / Bayar",      actions: ["read", "create"] },
      // Klaim (modul E-Klaim) — BUKAN akses modul bridging BPJS (itu bpjs.* di grup "BPJS").
      { key: "billing.klaim",         label: "Billing — Klaim (E-Klaim)",    actions: ["read", "create", "update", "export"] },
    ],
  },
  {
    key: "antrean",
    label: "Antrean",
    leaves: [
      { key: "antrean.view",          label: "Antrean — Akses Modul",        actions: ["read"] },
      { key: "antrean.antrean",       label: "Daftar Antrean (Panggil / Layani / Batal)", actions: ["read", "update", "delete"] },
      { key: "antrean.loket",         label: "Buka & Tutup Loket",           actions: ["read", "create", "update"] },
      { key: "antrean.pengaturan",    label: "Pengaturan Pos, Loket & Poli", actions: ["read", "create", "update", "delete"] },
      { key: "antrean.monitoring",    label: "Monitoring Task BPJS",         actions: ["read", "update"] },
      { key: "antrean.anjungan",      label: "Anjungan Mandiri (APM)",       actions: ["read", "create"] },
      { key: "antrean.display",       label: "Layar Display",                actions: ["read"] },
      { key: "antrean.displaypoli",   label: "Layar Display Poliklinik (nama pasien)", actions: ["read"] },
      { key: "antrean.farmasi",       label: "Loket Farmasi (Buka / Panggil / Tutup)", actions: ["read", "create", "update"] },
      { key: "antrean.displayfarmasi", label: "Layar Display Farmasi (nama pasien)", actions: ["read"] },
      { key: "antrean.anjunganfarmasi", label: "Anjungan Farmasi (Ambil Nomor)", actions: ["read", "create"] },
    ],
  },
  {
    key: "master",
    label: "Master Data",
    leaves: [
      { key: "master.view",           label: "Master — Akses Modul",         actions: ["read"] },
      { key: "master.ruangan",        label: "Unit & Ruangan",               actions: ["read", "create", "update", "delete"] },
      { key: "master.dokter",         label: "Dokter & Nakes",               actions: ["read", "create", "update", "delete"] },
      { key: "master.pegawai",        label: "Data Pegawai (SDM)",           actions: ["read", "create", "update", "delete"] },
      { key: "master.pengguna",       label: "Pengguna Sistem",              actions: ["read", "create", "update", "delete"] },
      { key: "master.mapping",        label: "Mapping Hub",                  actions: ["read", "update"] },
      { key: "master.penugasan-ruangan", label: "Penugasan SDM ⇄ Ruangan",   actions: ["read", "create", "delete"] },
      { key: "master.katalog",        label: "Katalog (Obat/Lab/ICD)",       actions: ["read", "create", "update", "delete"] },
      { key: "master.icd",            label: "Katalog ICD-10/9",             actions: ["read", "create", "update", "delete"] },
      { key: "master.triase",         label: "Triase IGD (Skala Klinis)",    actions: ["read", "create", "update", "delete"] },
      { key: "master.skala",          label: "Skala Klinis (Risiko/Umum/Penyakit)", actions: ["read", "create", "update", "delete"] },
      { key: "master.tarif",          label: "Tarif & Paket",                actions: ["read", "create", "update", "delete"] },
      { key: "master.konfigurasi",    label: "Konfigurasi Sistem (Template/Enum/Profil)", actions: ["read", "update"] },
    ],
  },
  {
    key: "inventory",
    label: "Inventory (Logistik)",
    leaves: [
      { key: "inventory.view",        label: "Inventory — Akses Modul",       actions: ["read"] },
      { key: "inventory.barang",      label: "Daftar Barang & Stok",          actions: ["read", "update"] }, // update = set min/max/ROP
      { key: "inventory.opname",      label: "Stok Opname",                   actions: ["read", "create", "update"] },
      { key: "inventory.pengiriman",  label: "Penerimaan & Transfer",         actions: ["read", "create", "update"] },
      { key: "inventory.distribusi",  label: "Distribusi Unit",               actions: ["read", "create", "update"] },
      { key: "inventory.monitoring",  label: "Monitoring Stok",               actions: ["read", "export"] },
      { key: "inventory.rekanan",     label: "Rekanan (Vendor/PBF)",          actions: ["read", "create", "update", "delete"] },
    ],
  },
  {
    // Bridging web service BPJS (V-Claim + Aplicares) — terpisah dari billing.klaim (E-Klaim).
    // bpjs.view = melihat modul; leaf lain = hak data/aksi per menu yang juga dicek API
    // (mis. POST /api/v1/bpjs/peserta/cek → bpjs.kepesertaan:read). Migrasi 20261125120000.
    key: "bpjs",
    label: "BPJS (V-Claim & Aplicares)",
    leaves: [
      { key: "bpjs.view",            label: "BPJS — Akses Modul",               actions: ["read"] },
      { key: "bpjs.kepesertaan",     label: "Cek Kepesertaan",                  actions: ["read"] },
      { key: "bpjs.sep",             label: "SEP",                              actions: ["read", "create", "update", "delete"] },
      { key: "bpjs.rujukan",         label: "Rujukan",                          actions: ["read", "create", "update", "delete"] },
      { key: "bpjs.monitoring",      label: "Monitoring Kunjungan & Klaim",     actions: ["read", "export"] },
      { key: "bpjs.rencanakontrol",  label: "Rencana Kontrol & SPRI",           actions: ["read", "create", "update", "delete"] },
      { key: "bpjs.aplicares",       label: "Aplicares (Referensi & Ketersediaan Kamar)", actions: ["read", "create", "update", "delete"] },
      { key: "bpjs.audit",           label: "Audit Trail BPJS",                 actions: ["read", "export"] },
    ],
  },
  {
    // Modul E-Klaim (ws.php E-Klaim 5.10) — resource sendiri, dulu menumpang billing.klaim.
    // eklaim.view = melihat modul & worklist; leaf lain = hak aksi yang juga dicek API /api/v1/eklaim/*.
    // Migrasi 20261203130000 (paritas dari billing.klaim:*; konfigurasi khusus Admin).
    key: "eklaim",
    label: "E-Klaim (Klaim JKN)",
    leaves: [
      { key: "eklaim.view",          label: "E-Klaim — Akses Modul & Worklist",   actions: ["read"] },
      { key: "eklaim.koding",        label: "Buat Klaim, Data & Koding",          actions: ["read", "create", "update"] },
      { key: "eklaim.grouping",      label: "Grouping & Final iDRG / INA-CBG",    actions: ["update"] },
      { key: "eklaim.final",         label: "Final / Re-edit / Hapus Klaim",      actions: ["update"] },
      { key: "eklaim.kirim",         label: "Kirim Klaim",                        actions: ["create"] },
      { key: "eklaim.monitor",       label: "Status Verifikasi BPJS",             actions: ["read", "update"] },
      { key: "eklaim.catatan",       label: "Catatan & Komentar Klaim",           actions: ["create", "update", "delete"] },
      { key: "eklaim.konfigurasi",   label: "Konfigurasi Konektor E-Klaim",       actions: ["read", "update"] },
    ],
  },
  {
    key: "fhir",
    label: "Integrasi SatuSehat (FHIR)",
    leaves: [
      { key: "fhir.sync",             label: "Konsol Sinkronisasi SatuSehat", actions: ["read", "create", "update", "delete"] },
    ],
  },
  {
    key: "audit",
    label: "Keamanan & Audit",
    leaves: [
      // Log akses BACA rekam medis (UU PDP) — hanya read; log ditulis sistem. Migrasi 20261121120000.
      { key: "audit.akses",           label: "Jejak Akses Rekam Medis",       actions: ["read"] },
    ],
  },
  {
    key: "report",
    label: "Laporan & Analytics",
    leaves: [
      { key: "report.clinical",       label: "Laporan Klinis",               actions: ["read", "export"] },
      { key: "report.financial",      label: "Laporan Keuangan",             actions: ["read", "export"] },
      { key: "report.audit",          label: "Audit Trail",                  actions: ["read", "export"] },
    ],
  },
];

// ── Config ───────────────────────────────────────────────

export const ACTION_CFG: Record<
  CrudAction,
  { label: string; short: string; bg: string; text: string; ring: string }
> = {
  read:   { label: "Read",   short: "R", bg: "bg-sky-50",     text: "text-sky-700",     ring: "ring-sky-200" },
  create: { label: "Create", short: "C", bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-200" },
  update: { label: "Update", short: "U", bg: "bg-amber-50",   text: "text-amber-700",   ring: "ring-amber-200" },
  delete: { label: "Delete", short: "D", bg: "bg-rose-50",    text: "text-rose-700",    ring: "ring-rose-200" },
  export: { label: "Export", short: "E", bg: "bg-violet-50",  text: "text-violet-700",  ring: "ring-violet-200" },
};

export const ROLE_ORDER: UserRole[] = [
  "Admin", "Dokter", "Perawat", "Apoteker", "Radiografer", "Analis", "SpPK", "SpRad", "Kasir", "Registrasi",
  "Anjungan", "AnjunganFarmasi", "Display", "DisplayPoli", "DisplayFarmasi",
];

// ── Helpers ───────────────────────────────────────────────

/**
 * Default permission per role berdasarkan responsibility.
 * - Admin: full access
 * - Dokter: full klinis + farmasi read, lab/rad order + read
 * - Perawat: klinis read+update terbatas, MAR write
 * - Apoteker: farmasi full, klinis read
 * - Lab/Rad: penunjang full, klinis read
 * - Kasir: billing full, klinis read
 * - Registrasi: registrasi full, klinis read
 */
const ROLE_DEFAULT_GRANTS: Record<UserRole, Record<string, CrudAction[]>> = {
  Admin: PERMISSION_TREE.reduce<Record<string, CrudAction[]>>((acc, m) => {
    for (const l of m.leaves) acc[l.key] = [...l.actions];
    return acc;
  }, {}),
  Dokter: {
    "clinical.igd": ["read", "create", "update"],
    "clinical.ri": ["read", "create", "update"],
    "clinical.intensif": ["read", "create", "update"],
    "clinical.rj": ["read", "create", "update"],
    "clinical.rekammedis": ["read", "create", "update"], // rekam medis lintas-unit; ABAC careUnit batasi unit
    "clinical.cppt": ["read", "create", "update", "delete"], // delete = hanya catatan miliknya (guard Service)
    "clinical.diagnosa": ["read", "create", "update"],
    "clinical.prosedur": ["read", "create", "delete"], // ICD-9-CM (tindakan/prosedur)
    "clinical.tindakan": ["read", "create", "update", "delete"], // pencatatan tindakan + biaya per kunjungan
    "clinical.consent": ["read", "create", "delete"], // informed consent (immutable; hapus = entered-in-error)
    "clinical.resep": ["read", "create", "update"],
    "clinical.rekonsiliasi": ["read", "create"], // rekonsiliasi obat per fase (append-only)
    "clinical.keperawatan": ["read", "create", "update", "delete"], // asuhan keperawatan (dokter co-sign/dokumentasi)
    "clinical.pemeriksaan": ["read", "create", "update", "delete"], // pemeriksaan fisik + penandaan anatomi (dokter)
    "clinical.penilaian": ["read", "create"], // penilaian klinis (tab Penilaian) — append-only
    // CATATAN: TIDAK diberi ancillary.* — itu untuk unit penunjang (Lab/Rad/Farmasi) yang
    // berdiri-sendiri. Dokter lihat status order via tab rekam medis (clinical.*), bukan
    // worklist penunjang. Grant ancillary.* di sini dulu bikin menu penunjang muncul keliru.
    "master.triase": ["read"], // baca protokol triase (decision-support di TriaseTab)
    "master.skala": ["read"], // baca instrumen skala (Penilaian tab tarik dari master)
    "report.clinical": ["read", "export"],
    // baca DATA referensi+registrasi utk rekam medis — TANPA master.view/registration.loket (modul tersembunyi)
    "master.ruangan": ["read"], // resolve nama ruangan (board/detail)
    "master.dokter": ["read"], // resolve nama DPJP
    "master.icd": ["read"], // cari kode ICD saat koding diagnosis
    "registration.pasien": ["read"],
    "registration.kunjungan": ["read"],
  },
  Perawat: {
    "clinical.igd": ["read", "update"],
    "clinical.ri": ["read", "update"],
    "clinical.intensif": ["read", "update"],
    "clinical.rj": ["read", "update"], // perawat poli/rawat jalan — menu RJ muncul bila unit kerja mencakup RJ
    "clinical.rekammedis": ["read", "update"], // rekam medis lintas-unit; ABAC careUnit batasi unit
    "clinical.cppt": ["read", "create", "delete"], // delete = hanya catatan miliknya (guard Service)
    "clinical.diagnosa": ["read"], // boleh LIHAT diagnosis ICD-10 (buka tab) — TIDAK menulis ICD-10
    "clinical.prosedur": ["read", "create", "delete"], // boleh INPUT prosedur ICD-9-CM (tindakan keperawatan)
    "clinical.tindakan": ["read", "create", "update", "delete"], // pencatatan tindakan + biaya (perawat pelaksana)
    "clinical.consent": ["read", "create", "delete"], // perawat siapkan formulir IC + TTD pasien/wali
    "clinical.resep": ["read"],
    "clinical.rekonsiliasi": ["read", "create"], // perawat catat rekonsiliasi saat admisi/transfer
    "clinical.keperawatan": ["read", "create", "update", "delete"], // asuhan keperawatan — perawat penulis utama
    "clinical.pemeriksaan": ["read", "create", "update", "delete"], // pemeriksaan fisik + penandaan anatomi (perawat)
    "clinical.penilaian": ["read", "create"], // penilaian klinis (tab Penilaian) — append-only
    // CATATAN: TIDAK diberi ancillary.* — itu untuk unit penunjang (Lab/Rad/Farmasi) yang
    // berdiri-sendiri. Perawat lihat status order via tab rekam medis, bukan worklist penunjang.
    "master.triase": ["read"], // baca protokol triase (decision-support di TriaseTab)
    "master.skala": ["read"], // baca instrumen skala (Penilaian tab tarik dari master)
    // baca DATA referensi+registrasi utk rekam medis — TANPA master.view/registration.loket (modul tersembunyi)
    "master.ruangan": ["read"], // resolve nama ruangan (board/detail)
    "master.dokter": ["read"], // resolve nama DPJP
    "master.icd": ["read"], // cari kode ICD saat koding diagnosis
    "registration.pasien": ["read"],
    "registration.kunjungan": ["read"],
  },
  Apoteker: {
    "clinical.resep": ["read"],
    // Apoteker = penanggung jawab klinis rekonsiliasi (PMK 72/2016) + peserta CPPT terintegrasi
    // (SNARS PKPO — apoteker mendokumentasikan intervensi di CPPT pasien). Lintas-unit: farmasi
    // melayani semua unit → ABAC careUnit di-BYPASS untuk aktor penunjang (isAncillaryActor di
    // careUnit.ts); RBAC tetap membatasi resource yang boleh disentuh. delete CPPT = catatan
    // miliknya saja (guard Service). Apoteker TIDAK punya update (tak boleh edit/verify co-sign DPJP).
    "clinical.cppt": ["read", "create", "delete"],
    "clinical.rekonsiliasi": ["read", "create"],
    "ancillary.farmasi.telaah": ["read", "update"],
    "ancillary.farmasi.serah": ["read", "update"],
    "antrean.view": ["read"],
    "antrean.antrean": ["read", "update"],
    "antrean.farmasi": ["read", "create", "update"],
    "antrean.anjunganfarmasi": ["read", "create"],
    "master.view": ["read"], // gate modul Master (kelola katalog)
    "master.katalog": ["read", "update"],
    // Inventory/Logistik = tanggung jawab Apoteker sampai role Logistik dedikasi dibuat.
    "inventory.view": ["read"],
    "inventory.barang": ["read", "update"],
    "inventory.opname": ["read", "create", "update"],
    "inventory.pengiriman": ["read", "create", "update"],
    "inventory.distribusi": ["read", "create", "update"],
    "inventory.monitoring": ["read", "export"],
    "inventory.rekanan": ["read", "create", "update", "delete"],
    "report.clinical": ["read"],
  },
  // Penunjang = unit berdiri-sendiri (Lab/Rad/Farmasi): akses MURNI via ancillary.* + halaman
  // worklist sendiri. TIDAK terikat clinical.ri/rj (itu modul rekam medis RI/RJ, beda unit).
  // Konteks klinis order sudah denormal di worklist; tak perlu buka rekam medis kunjungan.
  Radiografer: {
    "ancillary.rad.worklist": ["read", "update"],
  },
  // Analis/ATLM Laboratorium — petugas bench (padanan Radiografer di sisi lab): terima order,
  // ambil/registrasi sampel, entry hasil, lapor nilai kritis. Validasi/sign-off TETAP milik SpPK.
  Analis: {
    "ancillary.lab.worklist": ["read", "update"],
    "ancillary.lab.critical": ["read", "create"],
  },
  SpPK: {
    "ancillary.lab.worklist": ["read", "update"],
    "ancillary.lab.validate": ["read", "update"],
    "ancillary.lab.critical": ["read", "create"],
    "report.clinical": ["read", "export"],
  },
  SpRad: {
    "ancillary.rad.worklist": ["read", "update"],
    "ancillary.rad.expertise": ["read", "create", "update"],
    "report.clinical": ["read", "export"],
  },
  Kasir: {
    "billing.invoice": ["read", "create", "update"],
    "billing.kasir": ["read", "create"],
    "billing.klaim": ["read", "update"],
    // Paritas migrasi 20261203130000 (billing.klaim read+update → eklaim.*; konfigurasi tidak).
    "eklaim.view": ["read"],
    "eklaim.koding": ["read", "update"],
    "eklaim.grouping": ["update"],
    "eklaim.final": ["update"],
    "eklaim.monitor": ["read", "update"],
    "eklaim.catatan": ["create", "update", "delete"],
    // Paritas migrasi 20261125120000: dulu modul BPJS terbuka lewat billing.klaim → kini baca saja.
    "bpjs.view": ["read"],
    "bpjs.kepesertaan": ["read"],
    "bpjs.sep": ["read"],
    "bpjs.rujukan": ["read"],
    "bpjs.monitoring": ["read"],
    "bpjs.rencanakontrol": ["read"],
    "bpjs.aplicares": ["read"],
    "bpjs.audit": ["read"],
    "registration.pasien": ["read"],
    "registration.kunjungan": ["read"],
    "report.financial": ["read", "export"],
  },
  Registrasi: {
    "dashboard.view": ["read"],
    "registration.loket": ["read"], // gate modul loket — eksklusif role registrasi
    "registration.pasien": ["read", "create", "update"],
    "registration.kunjungan": ["read", "create", "update"],
    "clinical.rj": ["read"],
    "antrean.view": ["read"],
    "antrean.antrean": ["read", "update", "delete"],
    "antrean.loket": ["read", "create", "update"],
    "antrean.pengaturan": ["read"],
    "antrean.monitoring": ["read", "update"],
    "antrean.anjungan": ["read", "create"],
    "antrean.display": ["read"],
    "antrean.displaypoli": ["read"],
  },
  Anjungan: {
    "antrean.view": ["read"],
    "antrean.anjungan": ["read", "create"],
  },
  AnjunganFarmasi: {
    "antrean.view": ["read"],
    "antrean.anjunganfarmasi": ["read", "create"],
  },
  Display: {
    "antrean.view": ["read"],
    "antrean.display": ["read"],
  },
  DisplayPoli: {
    "antrean.view": ["read"],
    "antrean.display": ["read"],
    "antrean.displaypoli": ["read"],
  },
  DisplayFarmasi: {
    "antrean.view": ["read"],
    "antrean.display": ["read"],
    "antrean.displayfarmasi": ["read"],
  },
};

export function initRBACMap(): RBACMap {
  return JSON.parse(JSON.stringify(ROLE_DEFAULT_GRANTS));
}

/** Bangun RBACMap dari grant DB (Record<roleKey, kode[]> dgn kode "leaf:action"). */
export function mapFromGrants(grants: Record<string, string[]>): RBACMap {
  const map = {} as RBACMap;
  for (const role of ROLE_ORDER) {
    const rec: Record<string, CrudAction[]> = {};
    for (const kode of grants[role] ?? []) {
      const idx = kode.indexOf(":");
      if (idx < 0) continue;
      const leaf = kode.slice(0, idx);
      const action = kode.slice(idx + 1) as CrudAction;
      (rec[leaf] ??= []).push(action);
    }
    map[role] = rec;
  }
  return map;
}

/** Flatten grant satu role → daftar kode "leaf:action" (untuk PATCH ke server). */
export function grantsForRole(map: RBACMap, role: UserRole): string[] {
  const out: string[] = [];
  for (const [leaf, actions] of Object.entries(map[role] ?? {})) {
    for (const a of actions) out.push(`${leaf}:${a}`);
  }
  return out.sort();
}

export function hasAction(map: RBACMap, role: UserRole, leafKey: string, action: CrudAction): boolean {
  return (map[role]?.[leafKey] ?? []).includes(action);
}

export function toggleAction(
  map: RBACMap,
  role: UserRole,
  leafKey: string,
  action: CrudAction,
): RBACMap {
  const next: RBACMap = { ...map };
  next[role] = { ...(next[role] ?? {}) };
  const current = next[role][leafKey] ?? [];
  next[role][leafKey] = current.includes(action)
    ? current.filter((a) => a !== action)
    : [...current, action];
  return next;
}

export function setLeafAll(
  map: RBACMap,
  role: UserRole,
  leaf: PermissionLeaf,
  grant: boolean,
): RBACMap {
  const next: RBACMap = { ...map };
  next[role] = { ...(next[role] ?? {}) };
  next[role][leaf.key] = grant ? [...leaf.actions] : [];
  return next;
}

export function setModuleAll(
  map: RBACMap,
  role: UserRole,
  module: PermissionModule,
  grant: boolean,
): RBACMap {
  const next: RBACMap = { ...map };
  next[role] = { ...(next[role] ?? {}) };
  for (const l of module.leaves) {
    next[role][l.key] = grant ? [...l.actions] : [];
  }
  return next;
}

export function countLeafGrants(map: RBACMap, role: UserRole, leaf: PermissionLeaf): number {
  return (map[role]?.[leaf.key] ?? []).length;
}

export function countModuleGrants(
  map: RBACMap,
  role: UserRole,
  module: PermissionModule,
): { granted: number; total: number } {
  let granted = 0, total = 0;
  for (const l of module.leaves) {
    granted += (map[role]?.[l.key] ?? []).length;
    total += l.actions.length;
  }
  return { granted, total };
}

export function countTotalGrants(map: RBACMap, role: UserRole): { granted: number; total: number } {
  let granted = 0, total = 0;
  for (const m of PERMISSION_TREE) {
    const c = countModuleGrants(map, role, m);
    granted += c.granted;
    total += c.total;
  }
  return { granted, total };
}

export function getRoleCfg(role: UserRole) {
  return ROLE_CFG[role];
}
