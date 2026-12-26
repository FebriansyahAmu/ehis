"use client";

import { useId, useState } from "react";
import { Ban, ClipboardCheck, CornerUpLeft, Inbox } from "lucide-react";
import { isNarPsi, type FarmasiOrder } from "@/components/farmasi/farmasiShared";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { Button } from "@/components/ui/button";
import { useSession } from "@/contexts/SessionContext";
import { useBuktiPetugas } from "@/hooks/useBuktiPetugas";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import type { FarmasiDispensingBody } from "@/lib/schemas/resep/resep";
import { localYmd } from "@/lib/time/localTime";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { idBatch } from "@/components/farmasi/batch/IsianBatch";
import { Kemajuan, TahapBelumSiap } from "../layananShared";
import { CekGandaNarPsi, EdukasiPasien } from "./CekGandaEdukasi";
import DispensingSelesai from "./DispensingSelesai";
import {
  DRAF_SERAH, EDUKASI_ITEMS, galatBatchObat, galatPenerima, obatSiap, perluKeluar, serahKosong, susunSerah, tulisPenerima, type CekObat,
} from "./isianSerah";
import KartuSiapkanObat, { idCek } from "./KartuSiapkanObat";
import PanelPenyerahan, { type SyaratSerah } from "./PanelPenyerahan";
import { idPenerima, PenerimaObat } from "./PenerimaObat";

const URUT_CEK: (keyof CekObat)[] = ["label", "lasa", "limaBenar"];

interface Props {
  order: FarmasiOrder;
  onSubmit: (orderId: string, isi: FarmasiDispensingBody) => Promise<boolean>;
  onKeTelaah: () => void;
}

export default function DispensingPane({ order, onSubmit, onKeTelaah }: Props) {
  if (order.status === "Selesai") return <div className="@container"><DispensingSelesai order={order} /></div>;
  if (order.status === "Dibatalkan") {
    return <TahapBelumSiap ikon={Ban} judul="Order dibatalkan" pesan="Resep ini dibatalkan sehingga obat tidak disiapkan." />;
  }
  if (order.status === "Dikembalikan") {
    return (
      <TahapBelumSiap
        ikon={CornerUpLeft}
        judul="Resep dikembalikan ke dokter"
        pesan={order.telaah?.alasanKembali ? `Alasan: ${order.telaah.alasanKembali}` : "Obat disiapkan setelah dokter memperbaiki resep."}
      />
    );
  }
  if (order.status === "Menunggu" || order.status === "Diterima") {
    return (
      <TahapBelumSiap
        ikon={order.status === "Menunggu" ? Inbox : ClipboardCheck}
        judul={order.status === "Menunggu" ? "Order belum diterima Farmasi" : "Resep belum ditelaah"}
        pesan="Obat disiapkan setelah resep ditelaah dan disetujui apoteker."
        aksi={order.status === "Diterima" && (
          <Button type="button" size="xs" variant="outline" className="bg-white" onClick={onKeTelaah}>
            <ClipboardCheck />Buka telaah resep
          </Button>
        )}
      />
    );
  }
  return <FormSerah order={order} onSubmit={onSubmit} />;
}

function FormSerah({ order, onSubmit }: Pick<Props, "order" | "onSubmit">) {
  const prefix = useId();
  const apoteker = useSession().session?.namaTampil ?? "";
  const { isian, lanjutan, atur, ubah, mulaiDari, tandaiTersimpan } = useIsianDraf(DRAF_SERAH, order.id, serahKosong(order));
  const { bukti: pendamping, catat: catatPendamping } = useBuktiPetugas(order.id);
  const { bukti: petugasPenerima, catat: catatPenerima } = useBuktiPetugas(order.id);
  const [coba, setCoba] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const { cek, batch, penerima, edukasi, cekGanda } = isian;

  const hariIni = localYmd(new Date());
  const narPsi = order.items.filter(isNarPsi);
  const idBatchObat = (itemId: string) => `${prefix}-batch-${itemId}`;
  const kekuranganCek = order.items.flatMap((it) =>
    URUT_CEK.filter((k) => !cek[it.id][k] && (k !== "lasa" || it.isLASA)).map((k) => idCek(prefix, it.id, k)));
  const batchSalah = narPsi.filter((it) => galatBatchObat(it, isian, hariIni));
  const galatTerima = galatPenerima(penerima, petugasPenerima);
  const siap = order.items.filter((i) => obatSiap(i, cek[i.id])).length;
  const nEdukasi = edukasi.filter(Boolean).length;

  const syarat: (SyaratSerah & { fokus?: string })[] = [
    { key: "obat", label: "Obat diperiksa", ok: kekuranganCek.length === 0, keterangan: `${siap}/${order.items.length}`, fokus: kekuranganCek[0] },
    ...(narPsi.length > 0
      ? [
          { key: "batch", label: "Batch narkotika dan psikotropika", ok: batchSalah.length === 0, fokus: batchSalah[0] && idBatch(idBatchObat(batchSalah[0].id)) },
          { key: "np", label: "Cek ganda dua petugas", ok: !!pendamping && cekGanda, fokus: pendamping ? `${prefix}-npok` : `${prefix}-petugas2` },
        ]
      : []),
    { key: "penerima", label: "Penerima obat", ok: !galatTerima, fokus: galatTerima ? idPenerima(prefix, galatTerima.medan) : undefined },
    {
      key: "edu",
      label: "Edukasi (dianjurkan)",
      ok: nEdukasi === EDUKASI_ITEMS.length,
      opsional: true,
      keterangan: `${nEdukasi}/${EDUKASI_ITEMS.length}`,
      fokus: `${prefix}-edu-${Math.max(0, edukasi.findIndex((v) => !v))}`,
    },
  ];

  function serahkan() {
    setCoba(true);
    const kurang = syarat.find((s) => !s.ok && !s.opsional);
    if (kurang?.fokus) fokusIsian(kurang.fokus);
    else setKonfirmasi(true);
  }

  async function kirim() {
    if (sibuk) return;
    setSibuk(true);
    const ok = await onSubmit(order.id, susunSerah(order, isian, { pendamping, penerima: petugasPenerima }));
    if (ok) tandaiTersimpan(isian);
    setSibuk(false);
    setKonfirmasi(false);
  }

  return (
    <div className="@container space-y-4">
      {lanjutan && (
        <LanjutanDraf
          pada={lanjutan.pada}
          judulBuang="Ulangi pemeriksaan dari awal?"
          isian={[DRAF_SERAH.nama]}
          onUlang={() => {
            mulaiDari(serahKosong(order));
            setCoba(false);
          }}
        >
          {" "}Pastikan obat yang sudah dicentang masih obat yang sama.
        </LanjutanDraf>
      )}
      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_19rem] @4xl:items-start">
        <div className="space-y-3">
          <section aria-labelledby={`${prefix}-siap`}>
            <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <h3 id={`${prefix}-siap`} className="flex-1 text-sm font-semibold text-slate-900">Siapkan dan periksa obat</h3>
              <Kemajuan n={siap} total={order.items.length} />
            </div>
            <ul className="space-y-2">
              {order.items.map((it) => (
                <KartuSiapkanObat
                  key={it.id}
                  prefix={prefix}
                  order={order}
                  item={it}
                  cek={cek[it.id]}
                  tandaiKurang={coba && !obatSiap(it, cek[it.id])}
                  onCek={(k, v) => atur((isi) => ({ ...isi, cek: { ...isi.cek, [it.id]: { ...isi.cek[it.id], [k]: v } } }))}
                  batch={isNarPsi(it) && perluKeluar(it) > 0 ? {
                    id: idBatchObat(it.id),
                    baris: batch[it.id] ?? [],
                    galat: coba ? galatBatchObat(it, isian, hariIni) : null,
                    onUbah: (baris) => atur((isi) => ({ ...isi, batch: { ...isi.batch, [it.id]: baris } })),
                  } : null}
                />
              ))}
            </ul>
          </section>

          {narPsi.length > 0 && (
            <CekGandaNarPsi
              prefix={prefix}
              resepId={order.id}
              items={narPsi}
              bukti={pendamping}
              onBukti={catatPendamping}
              selesai={cekGanda}
              onSelesai={(v) => ubah({ cekGanda: v })}
              tandaiKurang={coba}
            />
          )}
          <PenerimaObat
            prefix={prefix}
            order={order}
            nilai={penerima}
            onUbah={(isi) => atur((k) => ({ ...k, penerima: { ...k.penerima, ...isi } }))}
            galat={coba ? galatTerima : null}
            bukti={petugasPenerima}
            onBukti={catatPenerima}
          />
          <EdukasiPasien prefix={prefix} value={edukasi} onChange={(v) => ubah({ edukasi: v })} />
        </div>

        <PanelPenyerahan
          prefix={prefix}
          order={order}
          syarat={syarat.map(({ fokus, ...s }) => ({ ...s, onPilih: () => fokus && fokusIsian(fokus) }))}
          galat={coba}
          apoteker={apoteker}
          penerima={tulisPenerima(penerima, petugasPenerima)}
          edukasiKurang={nEdukasi < EDUKASI_ITEMS.length}
          konfirmasi={konfirmasi}
          onKonfirmasi={setKonfirmasi}
          sibuk={sibuk}
          onSerahkan={serahkan}
          onKirim={() => void kirim()}
        />
      </div>
    </div>
  );
}
