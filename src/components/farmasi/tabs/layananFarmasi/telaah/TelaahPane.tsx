"use client";

import { useId, useState } from "react";
import { Ban, Inbox } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import {
  TELAAH_GROUPS, telaahGroupLulus,
  type FarmasiOrder, type TelaahIsi, type TelaahGroupKey,
} from "@/components/farmasi/farmasiShared";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { TahapBelumSiap } from "../layananShared";
import { AlasanAlergi } from "./AlasanAlergi";
import ChecklistAspek, { idButir } from "./ChecklistAspek";
import DaftarObatResep from "./DaftarObatResep";
import { DRAF_TELAAH, alergiDiResep, butirDinilai, butirTerkunci, jawabanBerlaku, substitusiKosong, susunSubstitusi, telaahKosong } from "./isianTelaah";
import KeputusanTelaah, { type SyaratTelaah } from "./KeputusanTelaah";
import { KonfirmasiLasa, SubstitusiGenerik, idLasa } from "./LasaSubstitusi";
import PeringatanTelaah from "./PeringatanTelaah";
import TelaahTersimpan from "./TelaahTersimpan";

interface Props {
  order: FarmasiOrder;
  onSubmit: (orderId: string, data: TelaahIsi) => Promise<boolean>;
}

export default function TelaahPane({ order, onSubmit }: Props) {
  if (order.telaah) {
    return (
      <div className="@container space-y-4">
        <TelaahTersimpan order={order} telaah={order.telaah} />
        <DaftarObatResep order={order} />
      </div>
    );
  }
  if (order.status === "Menunggu") {
    return (
      <TahapBelumSiap
        ikon={Inbox}
        judul="Order belum diterima Farmasi"
        pesan="Terima order di worklist resep terlebih dahulu, lalu lakukan telaah di sini."
      />
    );
  }
  if (order.status === "Dibatalkan") {
    return <TahapBelumSiap ikon={Ban} judul="Order dibatalkan" pesan="Resep ini dibatalkan oleh peminta sehingga tidak perlu ditelaah." />;
  }
  return <FormTelaah order={order} onSubmit={onSubmit} />;
}

function FormTelaah({ order, onSubmit }: Props) {
  const prefix = useId();
  const apoteker = useSession().session?.namaTampil ?? "";
  const { isian, lanjutan, atur, ubah, mulaiDari, tandaiTersimpan } = useIsianDraf(DRAF_TELAAH, order.id, telaahKosong(order));
  const { lasa, substitusi, hasil, alasan, alasanAlergi, catatan } = isian;
  const jawaban = jawabanBerlaku(order, isian.jawaban);
  const [coba, setCoba] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const lasaItems = order.items.filter((i) => i.isLASA);
  const alergi = alergiDiResep(order);
  const terkunci = butirTerkunci(order);
  const idAlasanAlergi = `${prefix}-alasan-alergi`;

  const kelompok = [
    ...TELAAH_GROUPS.map(({ key, label }) => ({
      key,
      label,
      butir: butirDinilai(key, terkunci).map(({ linkId }) => ({ id: idButir(prefix, linkId), terisi: !!jawaban[key][linkId] })),
    })),
    { key: "lasa", label: "Konfirmasi LASA", butir: lasaItems.map(({ id }) => ({ id: idLasa(prefix, id), terisi: !!lasa[id] })) },
  ].filter(({ butir }) => butir.length > 0);
  const butirKosong = kelompok.flatMap(({ butir }) => butir).find((b) => !b.terisi)?.id;
  const syarat: SyaratTelaah[] = kelompok.map(({ key, label, butir }) => ({
    key,
    label,
    n: butir.filter((b) => b.terisi).length,
    total: butir.length,
    onPilih: () => {
      const kosong = butir.find((b) => !b.terisi);
      if (kosong) fokusIsian(kosong.id);
    },
  }));
  const subKosong = substitusiKosong(isian);
  const setuju = hasil === "Disetujui";
  const kurangAlasanAlergi = setuju && alergi.length > 0 && !alasanAlergi.trim();
  const kurangAlasan = hasil === "Dikembalikan" && !alasan.trim();

  function isianKurang(): string | undefined {
    if (!hasil) return `${prefix}-hasil-Disetujui`;
    if (kurangAlasan) return `${prefix}-alasan`;
    if (!setuju) return undefined;
    const [sub] = subKosong;
    return butirKosong ?? (sub ? `${prefix}-sub-${sub}` : undefined) ?? (kurangAlasanAlergi ? idAlasanAlergi : undefined);
  }

  async function simpan() {
    if (sibuk) return;
    setCoba(true);
    const kurang = isianKurang();
    if (kurang || !hasil) return kurang && fokusIsian(kurang);
    const sub = setuju ? susunSubstitusi(order, isian) : [];

    setSibuk(true);
    const tersimpan = await onSubmit(order.id, {
      checks: {
        administratif: telaahGroupLulus("administrasi", jawaban.administrasi),
        farmasetis: telaahGroupLulus("farmasetik", jawaban.farmasetik),
        klinis: telaahGroupLulus("klinis", jawaban.klinis),
      },
      answers: jawaban,
      catatan: catatan.trim() || undefined,
      alasanKembali: setuju ? undefined : alasan.trim(),
      result: hasil,
      substitusi: sub.length > 0 ? sub : undefined,
      lasaKonfirmasi: lasaItems.length > 0 ? lasaItems.every((i) => lasa[i.id]) : undefined,
      alasanAlergi: setuju && alergi.length > 0 ? alasanAlergi.trim() : undefined,
    });
    if (tersimpan) tandaiTersimpan(isian);
    setSibuk(false);
  }

  const centang = (aspek: TelaahGroupKey, isi: Record<string, boolean>) =>
    atur((k) => ({ ...k, jawaban: { ...k.jawaban, [aspek]: { ...k.jawaban[aspek], ...isi } } }));

  return (
    <div className="@container space-y-4">
      {lanjutan && (
        <LanjutanDraf
          pada={lanjutan.pada}
          judulBuang="Ulangi telaah dari awal?"
          isian={[DRAF_TELAAH.nama]}
          onUlang={() => {
            mulaiDari(telaahKosong(order));
            setCoba(false);
          }}
        />
      )}
      <PeringatanTelaah order={order} />
      <DaftarObatResep order={order} />

      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_19rem] @4xl:items-start">
        <div className="space-y-3">
          {TELAAH_GROUPS.map((g) => (
            <ChecklistAspek
              key={g.key}
              prefix={prefix}
              grup={g}
              answers={jawaban[g.key]}
              terkunci={terkunci}
              tandaiKurang={coba && setuju}
              onUbah={(isi) => centang(g.key, isi)}
            />
          ))}
          <KonfirmasiLasa
            prefix={prefix}
            items={lasaItems}
            value={lasa}
            tandaiKurang={coba && setuju}
            onChange={(id, v) => atur((k) => ({ ...k, lasa: { ...k.lasa, [id]: v } }))}
          />
          <SubstitusiGenerik
            prefix={prefix}
            items={order.items}
            value={substitusi}
            galat={coba && setuju ? subKosong : new Set()}
            onChange={(id, v) => atur((k) => ({ ...k, substitusi: { ...k.substitusi, [id]: v } }))}
          />
        </div>

        <KeputusanTelaah
          prefix={prefix}
          syarat={syarat}
          hasil={hasil}
          onHasil={(v) => ubah({ hasil: v })}
          alasan={alasan}
          onAlasan={(v) => ubah({ alasan: v })}
          catatan={catatan}
          onCatatan={(v) => ubah({ catatan: v })}
          alasanAlergi={alergi.length > 0 && (
            <AlasanAlergi
              id={idAlasanAlergi}
              cocok={alergi}
              nilai={alasanAlergi}
              onUbah={(v) => ubah({ alasanAlergi: v })}
              galat={coba && kurangAlasanAlergi}
            />
          )}
          galatHasil={coba && !hasil}
          galatAlasan={coba && kurangAlasan}
          galatSyarat={coba && setuju && !!butirKosong}
          apoteker={apoteker}
          sibuk={sibuk}
          onSimpan={() => void simpan()}
        />
      </div>
    </div>
  );
}
