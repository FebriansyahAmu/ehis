"use client";

// Telaah resep (PMK 72/2016 — administratif · farmasetis · klinis). Alur: peringatan keselamatan →
// resep yang ditelaah → centang kajian per aspek (+ konfirmasi LASA, substitusi opsional) → panel
// keputusan. Validasi saat Simpan: galat ditampilkan di tempatnya & fokus dipindah ke isian pertama
// yang kurang; galat hilang sendiri begitu diperbaiki. Kontrak `onSubmit` tetap (TelaahData).

import { useId, useState } from "react";
import { Ban, Inbox } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import {
  TELAAH_GROUPS, telaahGroupLulus,
  type FarmasiOrder, type TelaahData, type TelaahGroupKey,
} from "@/components/farmasi/farmasiShared";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { TahapBelumSiap } from "../layananShared";
import ChecklistAspek, { idButir } from "./ChecklistAspek";
import DaftarObatResep from "./DaftarObatResep";
import { DRAF_TELAAH, substitusiKosong, susunSubstitusi, telaahKosong } from "./isianTelaah";
import KeputusanTelaah, { type SyaratTelaah } from "./KeputusanTelaah";
import { KonfirmasiLasa, SubstitusiGenerik, idLasa } from "./LasaSubstitusi";
import PeringatanTelaah from "./PeringatanTelaah";
import TelaahTersimpan from "./TelaahTersimpan";

function fokus(id: string): void {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

interface Props {
  order: FarmasiOrder;
  /** true = tersimpan. */
  onSubmit: (orderId: string, data: TelaahData) => Promise<boolean>;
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
  const { jawaban, lasa, substitusi, hasil, alasan, catatan } = isian;
  const [coba, setCoba] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const lasaItems = order.items.filter((i) => i.isLASA);
  const lulus = {
    administrasi: telaahGroupLulus("administrasi", jawaban.administrasi),
    farmasetik:   telaahGroupLulus("farmasetik", jawaban.farmasetik),
    klinis:       telaahGroupLulus("klinis", jawaban.klinis),
  };
  const lasaLengkap = lasaItems.every((i) => lasa[i.id]);

  /** id isian pertama yang belum lengkap (aspek berurutan, lalu LASA). */
  function kosongPertama(): string | null {
    for (const g of TELAAH_GROUPS) {
      const it = g.items.find((x) => !jawaban[g.key][x.linkId]);
      if (it) return idButir(prefix, it.linkId);
    }
    const l = lasaItems.find((i) => !lasa[i.id]);
    return l ? idLasa(prefix, l.id) : null;
  }

  const syarat: SyaratTelaah[] = [
    ...TELAAH_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      n: g.items.filter((it) => jawaban[g.key][it.linkId]).length,
      total: g.items.length,
      onPilih: () => {
        const it = g.items.find((x) => !jawaban[g.key][x.linkId]);
        if (it) fokus(idButir(prefix, it.linkId));
      },
    })),
    ...(lasaItems.length > 0
      ? [{
          key: "lasa",
          label: "Konfirmasi LASA",
          n: lasaItems.filter((i) => lasa[i.id]).length,
          total: lasaItems.length,
          onPilih: () => {
            const l = lasaItems.find((i) => !lasa[i.id]);
            if (l) fokus(idLasa(prefix, l.id));
          },
        }]
      : []),
  ];

  const subKosong = substitusiKosong(isian);
  const galatHasil = coba && !hasil;
  const galatAlasan = coba && hasil === "Dikembalikan" && !alasan.trim();
  const galatSyarat = coba && hasil === "Disetujui" && kosongPertama() !== null;
  const galatSub = coba && hasil === "Disetujui" ? subKosong : new Set<string>();

  async function simpan() {
    if (sibuk) return;
    setCoba(true);
    if (!hasil) return fokus(`${prefix}-hasil-Disetujui`);
    if (hasil === "Dikembalikan" && !alasan.trim()) return fokus(`${prefix}-alasan`);
    if (hasil === "Disetujui") {
      const k = kosongPertama();
      if (k) return fokus(k);
      const s = [...subKosong][0];
      if (s) return fokus(`${prefix}-sub-${s}`);
    }

    const sub = hasil === "Disetujui" ? susunSubstitusi(order, isian) : [];

    setSibuk(true);
    const tersimpan = await onSubmit(order.id, {
      checks: { administratif: lulus.administrasi, farmasetis: lulus.farmasetik, klinis: lulus.klinis },
      answers: jawaban,
      catatan: catatan.trim() || undefined,
      alasanKembali: hasil === "Dikembalikan" ? alasan.trim() : undefined,
      apoteker: "",
      waktu: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      result: hasil,
      substitusi: sub.length > 0 ? sub : undefined,
      lasaKonfirmasi: lasaItems.length > 0 ? lasaLengkap : undefined,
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
              tandaiKurang={galatSyarat}
              onToggle={(linkId, v) => centang(g.key, { [linkId]: v })}
              onSemua={(v) => centang(g.key, Object.fromEntries(g.items.map((it) => [it.linkId, v])))}
            />
          ))}
          <KonfirmasiLasa
            prefix={prefix}
            items={lasaItems}
            value={lasa}
            tandaiKurang={galatSyarat}
            onChange={(id, v) => atur((k) => ({ ...k, lasa: { ...k.lasa, [id]: v } }))}
          />
          <SubstitusiGenerik
            prefix={prefix}
            items={order.items}
            value={substitusi}
            galat={galatSub}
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
          galatHasil={galatHasil}
          galatAlasan={galatAlasan}
          galatSyarat={galatSyarat}
          apoteker={apoteker}
          sibuk={sibuk}
          onSimpan={() => void simpan()}
        />
      </div>
    </div>
  );
}
