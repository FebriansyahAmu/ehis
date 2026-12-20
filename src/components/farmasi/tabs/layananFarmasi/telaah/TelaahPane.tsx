"use client";

// Telaah resep (PMK 72/2016 — administratif · farmasetis · klinis). Alur: peringatan keselamatan →
// resep yang ditelaah → centang kajian per aspek (+ konfirmasi LASA, substitusi opsional) → panel
// keputusan. Validasi saat Simpan: galat ditampilkan di tempatnya & fokus dipindah ke isian pertama
// yang kurang; galat hilang sendiri begitu diperbaiki. Kontrak `onSubmit` tetap (TelaahData).

import { useId, useState } from "react";
import { Ban, Inbox } from "lucide-react";
import { useSession } from "@/contexts/SessionContext";
import {
  TELAAH_GROUPS, initTelaahGroup, telaahGroupLulus,
  type FarmasiOrder, type SubstitusiItem, type TelaahData, type TelaahGroupKey,
} from "@/components/farmasi/farmasiShared";
import { TahapBelumSiap } from "../layananShared";
import ChecklistAspek, { idButir } from "./ChecklistAspek";
import DaftarObatResep from "./DaftarObatResep";
import KeputusanTelaah, { type HasilTelaah, type SyaratTelaah } from "./KeputusanTelaah";
import { KonfirmasiLasa, SubstitusiGenerik, idLasa, type SubstitusiDraf } from "./LasaSubstitusi";
import PeringatanTelaah from "./PeringatanTelaah";
import TelaahTersimpan from "./TelaahTersimpan";

type Jawaban = Record<TelaahGroupKey, Record<string, boolean>>;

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

  const [answers, setAnswers] = useState<Jawaban>(() => ({
    administrasi: initTelaahGroup("administrasi"),
    farmasetik:   initTelaahGroup("farmasetik"),
    klinis:       initTelaahGroup("klinis"),
  }));
  const [lasa, setLasa] = useState<Record<string, boolean>>({});
  const [substitusi, setSubstitusi] = useState<Record<string, SubstitusiDraf | undefined>>({});
  const [hasil, setHasil] = useState<HasilTelaah | null>(null);
  const [alasan, setAlasan] = useState("");
  const [catatan, setCatatan] = useState("");
  const [coba, setCoba] = useState(false);
  const [sibuk, setSibuk] = useState(false);

  const lasaItems = order.items.filter((i) => i.isLASA);
  const lulus = {
    administrasi: telaahGroupLulus("administrasi", answers.administrasi),
    farmasetik:   telaahGroupLulus("farmasetik", answers.farmasetik),
    klinis:       telaahGroupLulus("klinis", answers.klinis),
  };
  const lasaLengkap = lasaItems.every((i) => lasa[i.id]);

  /** id isian pertama yang belum lengkap (aspek berurutan, lalu LASA). */
  function kosongPertama(): string | null {
    for (const g of TELAAH_GROUPS) {
      const it = g.items.find((x) => !answers[g.key][x.linkId]);
      if (it) return idButir(prefix, it.linkId);
    }
    const l = lasaItems.find((i) => !lasa[i.id]);
    return l ? idLasa(prefix, l.id) : null;
  }

  const syarat: SyaratTelaah[] = [
    ...TELAAH_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      n: g.items.filter((it) => answers[g.key][it.linkId]).length,
      total: g.items.length,
      onPilih: () => {
        const it = g.items.find((x) => !answers[g.key][x.linkId]);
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

  const subKosong = new Set(
    Object.entries(substitusi).filter(([, d]) => d && !d.namaGenerik.trim()).map(([id]) => id),
  );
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

    const sub: SubstitusiItem[] = hasil === "Disetujui"
      ? Object.entries(substitusi).flatMap(([itemId, d]) => d?.namaGenerik.trim()
          ? [{
              itemId,
              namaAsli: order.items.find((i) => i.id === itemId)?.namaObat ?? "",
              namaGenerik: d.namaGenerik.trim(),
              alasan: d.alasan.trim() || undefined,
            }]
          : [])
      : [];

    setSibuk(true);
    await onSubmit(order.id, {
      checks: { administratif: lulus.administrasi, farmasetis: lulus.farmasetik, klinis: lulus.klinis },
      answers,
      catatan: catatan.trim() || undefined,
      alasanKembali: hasil === "Dikembalikan" ? alasan.trim() : undefined,
      apoteker: "", // server mengisi nama akun login
      waktu: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      result: hasil,
      substitusi: sub.length > 0 ? sub : undefined,
      lasaKonfirmasi: lasaItems.length > 0 ? lasaLengkap : undefined,
    });
    setSibuk(false);
  }

  return (
    <div className="@container space-y-4">
      <PeringatanTelaah order={order} />
      <DaftarObatResep order={order} />

      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_19rem] @4xl:items-start">
        <div className="space-y-3">
          {TELAAH_GROUPS.map((g) => (
            <ChecklistAspek
              key={g.key}
              prefix={prefix}
              grup={g}
              answers={answers[g.key]}
              tandaiKurang={galatSyarat}
              onToggle={(linkId, v) => setAnswers((p) => ({ ...p, [g.key]: { ...p[g.key], [linkId]: v } }))}
              onSemua={(v) => setAnswers((p) => ({ ...p, [g.key]: Object.fromEntries(g.items.map((it) => [it.linkId, v])) }))}
            />
          ))}
          <KonfirmasiLasa
            prefix={prefix}
            items={lasaItems}
            value={lasa}
            tandaiKurang={galatSyarat}
            onChange={(id, v) => setLasa((p) => ({ ...p, [id]: v }))}
          />
          <SubstitusiGenerik
            prefix={prefix}
            items={order.items}
            value={substitusi}
            galat={galatSub}
            onChange={(id, v) => setSubstitusi((p) => ({ ...p, [id]: v }))}
          />
        </div>

        <KeputusanTelaah
          prefix={prefix}
          syarat={syarat}
          hasil={hasil}
          onHasil={setHasil}
          alasan={alasan}
          onAlasan={setAlasan}
          catatan={catatan}
          onCatatan={setCatatan}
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
