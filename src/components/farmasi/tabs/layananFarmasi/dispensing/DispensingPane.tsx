"use client";

// Siapkan & serahkan obat. Per obat: label & etiket, konfirmasi LASA, 5 benar (dikerjakan satu obat
// sekaligus, sesuai alur kerja depo) → cek ganda N/P bila ada → edukasi → konfirmasi penyerahan.
// Kontrak `onSubmit(orderId, items, serahTerima)` sama dengan sebelumnya.

import { useId, useState } from "react";
import { Ban, ClipboardCheck, CornerUpLeft, Inbox } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import { Button } from "@/components/ui/button";
import type { FarmasiOrder, FarmasiOrderItem, SerahTerima } from "@/components/farmasi/farmasiShared";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { Kemajuan, TahapBelumSiap, isNarPsi } from "../layananShared";
import { CekGandaNarPsi, EdukasiPasien } from "./CekGandaEdukasi";
import DispensingSelesai from "./DispensingSelesai";
import { DRAF_SERAH, EDUKASI_ITEMS, obatSiap, serahKosong } from "./isianSerah";
import KartuSiapkanObat, { idCek } from "./KartuSiapkanObat";
import PanelPenyerahan, { type SyaratSerah } from "./PanelPenyerahan";

function fokus(id: string): void {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

interface Props {
  order: FarmasiOrder;
  /** true = tersimpan. */
  onSubmit: (orderId: string, items: FarmasiOrderItem[], serahTerima: SerahTerima) => Promise<boolean>;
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
  const { cek, edukasi, petugas2, cekGanda } = isian;
  const [coba, setCoba] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const narPsi = order.items.filter(isNarPsi);
  const siap = order.items.filter((i) => obatSiap(i, cek[i.id])).length;
  const npOk = narPsi.length === 0 || (!!petugas2.trim() && cekGanda);
  const nEdukasi = edukasi.filter(Boolean).length;

  /** id isian pertama yang masih kosong. */
  function kosongPertama(): string | null {
    for (const it of order.items) {
      const c = cek[it.id];
      if (!c.label) return idCek(prefix, it.id, "label");
      if (it.isLASA && !c.lasa) return idCek(prefix, it.id, "lasa");
      if (!c.limaBenar) return idCek(prefix, it.id, "limaBenar");
    }
    if (narPsi.length > 0 && !petugas2.trim()) return `${prefix}-petugas2`;
    if (narPsi.length > 0 && !cekGanda) return `${prefix}-npok`;
    return null;
  }

  const syarat: SyaratSerah[] = [
    {
      key: "obat",
      label: "Obat diperiksa",
      ok: siap === order.items.length,
      keterangan: `${siap}/${order.items.length}`,
      onPilih: () => { const id = kosongPertama(); if (id) fokus(id); },
    },
    ...(narPsi.length > 0
      ? [{
          key: "np",
          label: "Cek ganda N/P",
          ok: npOk,
          onPilih: () => fokus(!petugas2.trim() ? `${prefix}-petugas2` : `${prefix}-npok`),
        }]
      : []),
    {
      key: "edu",
      label: "Edukasi (dianjurkan)",
      ok: nEdukasi === EDUKASI_ITEMS.length,
      opsional: true,
      keterangan: `${nEdukasi}/${EDUKASI_ITEMS.length}`,
      onPilih: () => fokus(`${prefix}-edu-${Math.max(0, edukasi.findIndex((v) => !v))}`),
    },
  ];

  function serahkan() {
    setCoba(true);
    const id = kosongPertama();
    if (id) return fokus(id);
    setKonfirmasi(true);
  }

  async function kirim() {
    if (sibuk) return;
    setSibuk(true);
    const lasaItems = order.items.filter((i) => i.isLASA);
    const ok = await onSubmit(
      order.id,
      order.items.map((it) => ({ ...it, labelDicetak: cek[it.id].label })),
      {
        waktu: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
        perawatPenerima: "",
        apoteker: apoteker || "Apoteker",
        petugas2NAR: narPsi.length > 0 ? petugas2.trim() : undefined,
        verifikatorAkhir: apoteker || undefined,
        edukasi: EDUKASI_ITEMS.filter((_, i) => edukasi[i]),
        semuaLabelDicetak: order.items.every((it) => cek[it.id].label),
        lasaKonfirmasi: lasaItems.length > 0 ? lasaItems.every((it) => cek[it.id].lasa) : undefined,
        narDoubleCheck: narPsi.length > 0 ? cekGanda : undefined,
      },
    );
    if (ok) tandaiTersimpan(isian);
    setSibuk(false);
    if (ok) setKonfirmasi(false);
  }

  const tandai = (it: FarmasiOrderItem) => coba && !obatSiap(it, cek[it.id]);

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
              <h3 id={`${prefix}-siap`} className="flex-1 text-sm font-semibold text-slate-900">Siapkan & periksa obat</h3>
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
                  tandaiKurang={tandai(it)}
                  onCek={(k, v) => atur((isi) => ({ ...isi, cek: { ...isi.cek, [it.id]: { ...isi.cek[it.id], [k]: v } } }))}
                />
              ))}
            </ul>
          </section>

          <CekGandaNarPsi
            prefix={prefix}
            items={narPsi}
            petugas={petugas2}
            onPetugas={(v) => ubah({ petugas2: v })}
            selesai={cekGanda}
            onSelesai={(v) => ubah({ cekGanda: v })}
            galatPetugas={coba && narPsi.length > 0 && !petugas2.trim()}
            galatSelesai={coba && narPsi.length > 0 && !cekGanda}
          />
          <EdukasiPasien prefix={prefix} value={edukasi} onChange={(v) => ubah({ edukasi: v })} />
        </div>

        <PanelPenyerahan
          prefix={prefix}
          order={order}
          syarat={syarat}
          galat={coba}
          apoteker={apoteker}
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
