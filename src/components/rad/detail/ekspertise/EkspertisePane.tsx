"use client";

// Tab "Verifikasi & ekspertise" — satu halaman berlangkah: 1) verifikasi identitas pasien → 2) ekspertise
// & rilis. Data klinis, pemeriksaan, waktu layanan, dan kelengkapan tetap terlihat di panel samping.
// Radiografer (tanpa izin ekspertise) bisa memverifikasi identitas; langkah 2 tampil sebagai status.
// Isian draf dipegang di sini: tidak hilang saat order dimuat ulang (mis. sesudah verifikasi/akuisisi)
// atau berpindah tab. Penugasan & izin tetap ditegakkan server.

import { useState, type ReactNode } from "react";
import { FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { useSession } from "@/contexts/SessionContext";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { saveRadResult } from "@/lib/api/rad/radResult";
import { kirimPasti, perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import { namaPengirim, pengirimDanDpjp } from "@/lib/order/namaPengirim";
import type { RadResultDTO } from "@/lib/schemas/rad/radResult";
import { toast } from "@/lib/ui/toastStore";
import { Langkah } from "@/components/shared/langkah/Langkah";
import { SENTUH } from "@/components/shared/landing/Segmen";
import type { useRadRoster } from "../../useRadRoster";
import {
  bisaDitulis, daftarKritis, dibatalkan, drafAwal, drafSama, fmtWaktu, payloadEkspertise, sudahTerbit, syaratTerbit,
  type DetailRad, type LaporKritis, type RiwayatRad, type Syarat,
} from "../radDetail";
import { DRAF_EKSPERTISE } from "../isianRad";
import { RingkasanRadOrder } from "../RingkasanRadOrder";
import { ID_PENANDA_NAMA, LangkahIdentitas } from "./LangkahIdentitas";
import { ID_ISIAN, LangkahEkspertise } from "./LangkahEkspertise";
import { IsiLaporan } from "./LaporanRilis";
import { TerbitkanDialog } from "./TerbitkanDialog";

const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export function EkspertisePane({
  detail, roster, ditugaskan, sebelumnya, onSegar, onHasil, onCetak, onBukaAkuisisi, onBukaKontras, onBukaRiwayat,
}: {
  detail: DetailRad;
  roster: ReturnType<typeof useRadRoster>;
  ditugaskan: boolean;
  sebelumnya: RiwayatRad;
  onSegar: () => Promise<void>;
  onHasil: (hasil: RadResultDTO) => void;
  onCetak: () => void;
  onBukaAkuisisi: () => void;
  onBukaKontras: () => void;
  onBukaRiwayat: (orderId?: string) => void;
}) {
  const { order, hasil, item, hasilTertutup } = detail;
  const { session, loading: memuatSesi, can } = useSession();
  const nama = session?.namaTampil ?? "";
  const bolehTulis = memuatSesi || !session || can("ancillary.rad.expertise", "create");
  const bisaTulis = bisaDitulis(order.status) && bolehTulis && !hasilTertutup;

  const { isian: isi, berubah, lanjutan, ubah, gantiDasar, mulaiDari, tandaiTersimpan } = useIsianDraf(
    DRAF_EKSPERTISE, order.id, drafAwal(order, hasil), { terkunci: !bisaTulis, sama: drafSama },
  );
  useSaatBerubah(hasil, () => gantiDasar(drafAwal(order, hasil)));
  const tersimpan = hasil && !hasil.validatedAt ? hasil.createdAt : null;
  const [dicoba, setDicoba] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  useSaatBerubah(hasil?.id, () => setGalat(null));

  // Penanda tangan bawaan: dokter pada draf tersimpan, lalu akun login bila ia dokter Radiologi.
  const bawaan = roster.doctors.find((d) => d.namaTampil === hasil?.radiolog)
    ?? roster.doctors.find((d) => d.pegawaiId === session?.pegawaiId);
  const draf = isi.radiologId ? isi : { ...isi, radiologId: bawaan?.pegawaiId ?? "" };
  const lewatiPenugasan = !!session && (session.isSuperuser || session.isGlobal);
  const atasNamaAkun = lewatiPenugasan ? nama : null;
  const radiolog = roster.doctors.find((d) => d.pegawaiId === draf.radiologId)?.namaTampil
    ?? (roster.doctors.length === 0 && !roster.loading ? atasNamaAkun : null) ?? "";

  const syarat = syaratTerbit(draf, { terverifikasi: order.verifikasi !== null, adaPenandaTangan: radiolog !== "" });

  function fokusSyarat(s: Syarat) {
    const el = document.getElementById(s.k === "identitas" ? ID_PENANDA_NAMA : ID_ISIAN[s.k]);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center" });
  }

  function catatTersimpan(baru: RadResultDTO) {
    tandaiTersimpan(isi, drafAwal(order, baru));
    onHasil(baru);
  }

  async function kirim(tujuan: { terbit: false } | { terbit: true; lapor: LaporKritis | null }, selesai: () => unknown) {
    if (sibuk) return;
    setSibuk(true);
    setGalat(null);
    try {
      const isiLaporan = payloadEkspertise(draf, { radiolog, ...tujuan });
      catatTersimpan(await kirimPasti(
        DRAF_EKSPERTISE.kunci(order.id),
        isiLaporan,
        (laporan, idPermintaan) => saveRadResult(order.id, laporan, idPermintaan),
        { ...isiLaporan, criticalFindings: isiLaporan.criticalFindings?.map((f) => [f.kategori, f.metode, f.namaDokter]) },
      ));
      await selesai();
    } catch (e) {
      setGalat(pesanKirim(e));
      if (perluMuatUlang(e)) await onSegar();
    } finally {
      setSibuk(false);
    }
  }

  const simpanDraf = () => kirim({ terbit: false }, () => toast.success("Draf tersimpan", order.namaPasien));

  function mintaTerbit() {
    setDicoba(true);
    setGalat(null);
    const kurang = syarat.find((s) => !s.ok);
    if (!kurang) { setDialog(true); return; }
    if (kurang.k === "identitas") toast.error("Belum bisa dirilis", kurang.galat);
    fokusSyarat(kurang);
  }

  const terbitkan = (lapor: LaporKritis | null) => kirim({ terbit: true, lapor }, () => {
    setDialog(false);
    toast.success("Laporan dirilis", `${order.namaPasien} · ${radiolog}`);
    return onSegar();
  });

  return (
    <div className="@container">
      {lanjutan && (
        <LanjutanDraf
          pada={lanjutan.pada}
          dasarBerubah={lanjutan.dasarBerubah}
          namaData="Laporan tersimpan"
          judulBuang="Buang perubahan laporan?"
          isian={["Laporan ekspertise"]}
          onUlang={() => mulaiDari(drafAwal(order, hasil))}
          className="mb-3"
        />
      )}
      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem]">
        <ol aria-label="Langkah ekspertise" className="flex min-w-0 flex-col gap-3">
          {!dibatalkan(order.status) && <LangkahIdentitas order={order} petugas={nama} ditugaskan={ditugaskan} onSegar={onSegar} />}
          {bisaTulis ? (
            <LangkahEkspertise
              draf={draf}
              onUbah={ubah}
              acuan={order.acuan}
              dokter={roster.doctors}
              memuatDokter={roster.loading}
              atasNamaAkun={atasNamaAkun}
              syarat={syarat}
              dicoba={dicoba}
              status={{ berubah, tersimpan: tersimpan && jam(tersimpan), sibuk, galat: dialog ? null : galat }}
              ditugaskan={ditugaskan}
              onSimpan={simpanDraf}
              onTerbit={mintaTerbit}
            />
          ) : (
            <LangkahBaca detail={detail} onCetak={onCetak} />
          )}
        </ol>

        <RingkasanRadOrder
          detail={detail}
          syarat={bisaTulis ? syarat : null}
          sebelumnya={sebelumnya}
          onSyarat={fokusSyarat}
          onBukaAkuisisi={onBukaAkuisisi}
          onBukaKontras={onBukaKontras}
          onBukaRiwayat={onBukaRiwayat}
        />
      </div>

      <TerbitkanDialog
        open={dialog && bisaTulis}
        onOpenChange={(v) => { setDialog(v); if (!v) setGalat(null); }}
        sibuk={sibuk}
        galat={galat}
        onTerbit={terbitkan}
        data={{
          pasien: `${order.namaPasien} · ${order.noRM}`,
          pemeriksaan: item.items.map((i) => i.nama).join(", "),
          kesan: draf.kesan.trim(),
          radiolog,
          kritis: daftarKritis(draf),
          dokterPengirim: namaPengirim(order),
          calonPenerima: pengirimDanDpjp(order),
          kontakPengirim: order.penulisKontak,
          unit: order.unit,
          pelapor: nama || radiolog,
        }}
      />
    </div>
  );
}

/** Langkah 2 tanpa hak menulis: laporan rilis, menunggu dibaca, terkunci, atau dibatalkan. */
function LangkahBaca({ detail, onCetak }: { detail: DetailRad; onCetak: () => void }) {
  const { order, hasil, hasilTertutup } = detail;
  const judul = "Ekspertise & rilis";
  if (dibatalkan(order.status)) {
    return <Langkah no={1} nada="teal" terakhir judul="Order dibatalkan" status="kosong" ket="Pengirim membatalkan permintaan ini. Tidak ada yang perlu dikerjakan." />;
  }
  if (sudahTerbit(order.status)) {
    const r = order.hasil;
    return (
      <Langkah
        no={2}
        nada="teal"
        terakhir
        judul={judul}
        status="selesai"
        ket={r?.validatedAt ? <>Dirilis <time dateTime={r.validatedAt} className="tabular-nums">{fmtWaktu(r.validatedAt)}</time> · {r.radiolog}</> : undefined}
        aksi={hasil && <Button size="xs" className={SENTUH} onClick={onCetak}><Printer aria-hidden="true" />Cetak hasil</Button>}
      >
        {hasil ? <IsiLaporan hasil={hasil} className="p-3.5" />
          : <Catatan>{hasilTertutup ? "Isi laporan hanya terbuka untuk dokter radiologi." : "Isi laporan tidak ditemukan."}</Catatan>}
      </Langkah>
    );
  }
  if (order.status === "Menunggu") {
    return <Langkah no={2} nada="teal" terakhir judul={judul} status="terkunci" ket="Terbuka sesudah order diterima dan identitas diverifikasi." />;
  }
  return (
    <Langkah no={2} nada="teal" terakhir judul={judul} status="terkunci" ket="Dikerjakan dokter spesialis radiologi.">
      <Catatan>
        {order.hasil ? <>Draf laporan disimpan {order.hasil.radiolog || "dokter radiologi"} pada <time dateTime={order.hasil.at} className="tabular-nums">{fmtWaktu(order.hasil.at)}</time>.</> : "Belum ada laporan yang ditulis."}
      </Catatan>
    </Langkah>
  );
}

function Catatan({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2 p-3.5 text-xs text-slate-600">
      <FileText aria-hidden="true" className="size-4 shrink-0 text-slate-400" /><span>{children}</span>
    </p>
  );
}
