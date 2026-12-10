"use client";

// Tab "Koding iDRG" ruang kerja klaim (C-A06/C-A07/C-A08): hasil grouping di atas, kartu koding di bawah,
// dialog top-up · final · re-edit iDRG.
// • Draf dipegang orkestrator (useDraftKoding) supaya tidak hilang saat pindah tab; sesudah simpan
//   `selaras(k)` mempertahankan baris lokal bila isinya sama.
// • Grouping stage 1 dengan opsi top-up → dialog top-up terbuka otomatis (keputusan wajib sebelum final).
// • Ctrl/⌘+S menyimpan bila tab ini aktif dan ada perubahan (usePintasanSimpan).
// • Hasil aksi: toast + pengumuman `role="status"` milik orkestrator + sorotan kartu hasil.
// • Izin dipisah: `izinKoding` (simpan koding) · `kunciGrouping` (grouping/top-up/final/re-edit — null = boleh).
//   Di sumber server grouping/final/re-edit iDRG lewat BFF (C-A07/C-A08); server menolak grouping sebelum data klaim
//   pernah tersimpan di E-Klaim, dan final saat data klaim basi.
// • Pra-cek ungroupable (EG-26): ada temuan → grouping / simpan & grouping ditahan dialog konfirmasi
//   (PraCekGroupingDialog). Koder boleh tetap lanjut — grouper E-Klaim penentu akhir.

import { useEffect, useState } from "react";
import { groupingKlaim, simpanKodingIdrg } from "@/lib/api/eklaim/klaim";
import type { TemuanPraCek } from "@/lib/eklaim/praCekIdrg";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import { rp } from "../shared/klaimLabel";
import { pesanGalat } from "../shared/klaimUi";
import FinalIdrgDialog from "./FinalIdrgDialog";
import HasilGrouping from "./HasilGrouping";
import { TAHAP_KODING, TAHAP_REEDIT, keInput, opsiMenunggu } from "./kodingDraft";
import KodingIdrg from "./KodingIdrg";
import PilihOpsiGroupingDialog from "./PilihOpsiGroupingDialog";
import PraCekGroupingDialog from "./PraCekGroupingDialog";
import ReeditDialog from "./ReeditDialog";
import { usePintasanSimpan, type DraftKodingState } from "./useDraftKoding";

type Proses = "simpan" | "simpan_grouping" | "grouping" | null;
type JenisDialog = "opsi" | "final" | "reedit" | "pracek" | null;
const SOROT_MS = 2_400;

export default function TabIdrg({
  klaim,
  draf,
  temuan,
  izinKoding,
  kunciGrouping,
  cariPadanan,
  modeContoh,
  aktif,
  sibukLuar,
  onKlaim,
  umumkan,
}: {
  klaim: KlaimDetailDTO;
  draf: DraftKodingState;
  temuan: TemuanPraCek[];
  /** Boleh menyimpan koding iDRG (RBAC + fitur tersedia). */
  izinKoding: boolean;
  /** Mengapa grouping/final/re-edit iDRG tidak tersedia (null = tersedia). */
  kunciGrouping: string | null;
  /** Cari padanan IM saran rekam medis lewat server. */
  cariPadanan: boolean;
  modeContoh: boolean;
  /** Tab sedang tampil (pintasan papan ketik hanya untuk tab aktif). */
  aktif: boolean;
  /** Orkestrator sedang memproses aksi lain (mis. kirim ulang data). */
  sibukLuar: boolean;
  onKlaim: (k: KlaimDetailDTO) => void;
  umumkan: (teks: string) => void;
}) {
  const [proses, setProses] = useState<Proses>(null);
  const [dialog, setDialog] = useState<JenisDialog>(null);
  const [sorot, setSorot] = useState<{ jenis: "grouping" | "final"; ke: number } | null>(null);
  /** Aksi grouping yang menunggu konfirmasi pra-cek. */
  const [tunda, setTunda] = useState<"grouping" | "simpan_grouping" | null>(null);

  useEffect(() => {
    if (!sorot) return;
    const t = window.setTimeout(() => setSorot(null), SOROT_MS);
    return () => window.clearTimeout(t);
  }, [sorot]);

  const tahapKoding = TAHAP_KODING.idrg.includes(klaim.tahap);
  const bolehUbah = izinKoding && tahapKoding;
  const izinGrouping = kunciGrouping === null;
  const tandai = (jenis: "grouping" | "final") => setSorot((p) => ({ jenis, ke: (p?.ke ?? 0) + 1 }));

  const setelahGrouping = (k: KlaimDetailDTO) => {
    tandai("grouping");
    const h = k.idrg;
    if (!h) return;
    if (!h.valid) {
      toast.error("Hasil iDRG tidak bisa di-grouping", `${h.kode} — perbaiki koding sesuai saran, lalu grouping ulang`);
      umumkan(`Grouping iDRG selesai: ${h.kode}, tidak bisa di-grouping`);
    } else if (opsiMenunggu(k, "idrg")) {
      toast.info("Grouping selesai — ada opsi top-up", `${h.kode} · ${rp(h.tarif)}. Putuskan top-up sebelum final.`);
      umumkan(`Grouping iDRG selesai: ${h.kode}, ${rp(h.tarif)}. Ada opsi top-up.`);
      setDialog("opsi");
    } else {
      toast.success("Grouping iDRG selesai", `${h.kode} · ${rp(h.tarif)}`);
      umumkan(`Grouping iDRG selesai: ${h.kode}, ${rp(h.tarif)}`);
    }
  };

  const simpan = async (lanjutGrouping: boolean, lewatiPraCek = false) => {
    if (proses || sibukLuar || !bolehUbah) return;
    if (lanjutGrouping && (!izinGrouping || draf.draft.dx.length === 0)) return;
    if (lanjutGrouping && temuan.length > 0 && !lewatiPraCek) {
      setTunda("simpan_grouping");
      setDialog("pracek");
      return;
    }
    setProses(lanjutGrouping ? "simpan_grouping" : "simpan");
    try {
      let k = await simpanKodingIdrg(klaim.id, keInput(draf.draft, klaim.version));
      onKlaim(k);
      draf.selaras(k);
      if (lanjutGrouping) {
        k = await groupingKlaim(k.id, { sistem: "idrg", stage: 1, pilihan: [], expectedVersion: k.version });
        onKlaim(k);
        setelahGrouping(k);
      } else {
        const gugur = klaim.tahap === "IdrgGrouped" && k.tahap === "Draft";
        toast.success(
          "Koding iDRG disimpan",
          gugur ? "Koding berubah — hasil grouping sebelumnya gugur, jalankan grouping lagi" : `${draf.draft.dx.length} diagnosa · ${draf.draft.px.length} prosedur`,
        );
        umumkan("Koding iDRG disimpan");
      }
    } catch (e) {
      toast.error(lanjutGrouping ? "Simpan & grouping gagal" : "Koding gagal disimpan", pesanGalat(e));
    } finally {
      setProses(null);
    }
  };

  const grouping = async (lewatiPraCek = false) => {
    if (proses || sibukLuar || !izinGrouping) return;
    if (temuan.length > 0 && !lewatiPraCek) {
      setTunda("grouping");
      setDialog("pracek");
      return;
    }
    setProses("grouping");
    try {
      const k = await groupingKlaim(klaim.id, { sistem: "idrg", stage: 1, pilihan: [], expectedVersion: klaim.version });
      onKlaim(k);
      setelahGrouping(k);
    } catch (e) {
      toast.error("Grouping iDRG gagal", pesanGalat(e));
    } finally {
      setProses(null);
    }
  };

  usePintasanSimpan(aktif, () => {
    if (draf.dirty) void simpan(false);
  });

  const alasanKunci = !izinKoding
    ? "Tanpa izin mengubah klaim — koding hanya bisa dilihat."
    : TAHAP_REEDIT.idrg.includes(klaim.tahap)
      ? "iDRG sudah final — koding terkunci. Re-edit iDRG (kartu di atas) untuk mengubah koding."
      : !tahapKoding
        ? "Klaim sudah final — koding terkunci."
        : null;

  const prosesKartu = proses ?? (sibukLuar ? "kirim_ulang" : null);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <HasilGrouping
        sistem="idrg"
        klaim={klaim}
        dirty={draf.dirty}
        temuan={temuan}
        izinUbah={izinGrouping}
        catatanKunci={kunciGrouping}
        proses={prosesKartu}
        sorot={sorot?.jenis ?? null}
        onGrouping={() => void grouping()}
        onOpsi={() => setDialog("opsi")}
        onFinal={() => setDialog("final")}
        onReedit={() => setDialog("reedit")}
      />
      <KodingIdrg
        klaim={klaim}
        draft={draf.draft}
        dirty={draf.dirty}
        bolehUbah={bolehUbah}
        alasanKunci={alasanKunci}
        kunciGrouping={kunciGrouping}
        cariPadanan={cariPadanan}
        temuan={temuan}
        proses={proses === "simpan" || proses === "simpan_grouping" ? proses : null}
        onDraft={draf.ubah}
        onSimpan={() => void simpan(false)}
        onSimpanGrouping={() => void simpan(true)}
        onBatalkan={() => {
          draf.batalkan();
          umumkan("Perubahan koding iDRG dibatalkan");
        }}
      />

      <PraCekGroupingDialog
        temuan={temuan}
        buka={dialog === "pracek"}
        simpanDulu={tunda === "simpan_grouping"}
        onTutup={() => {
          setDialog(null);
          setTunda(null);
          umumkan("Grouping ditunda — perbaiki koding sesuai temuan pra-cek");
        }}
        onLanjut={() => {
          const aksi = tunda;
          setDialog(null);
          setTunda(null);
          if (aksi === "simpan_grouping") void simpan(true, true);
          else void grouping(true);
        }}
      />
      <PilihOpsiGroupingDialog
        sistem="idrg"
        klaim={dialog === "opsi" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k, pilihan) => {
          setDialog(null);
          onKlaim(k);
          tandai("grouping");
          const t = k.idrg ? rp(k.idrg.tarif) : "";
          toast.success(pilihan.length ? "Top-up disimpan" : "Semua top-up ditolak", `Tarif iDRG kini ${t}`);
          umumkan(`Keputusan top-up disimpan. Tarif iDRG ${t}`);
        }}
      />
      <FinalIdrgDialog
        klaim={dialog === "final" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k) => {
          setDialog(null);
          onKlaim(k);
          tandai("final");
          toast.success("iDRG final", `${k.idrg?.kode ?? ""} terkunci — lanjut import di tab Koding INA-CBG`);
          umumkan("iDRG final, koding terkunci. Langkah berikutnya import ke INA-CBG.");
        }}
      />
      <ReeditDialog
        sistem="idrg"
        klaim={dialog === "reedit" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k) => {
          setDialog(null);
          onKlaim(k);
          toast.info("iDRG dibuka kembali", "Ubah koding, grouping ulang, lalu final iDRG lagi");
          umumkan("iDRG dibuka kembali, koding bisa diubah");
        }}
      />
    </div>
  );
}
