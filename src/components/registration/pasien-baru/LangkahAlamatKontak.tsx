"use client";

// Langkah 3 (Alamat) & 4 (Kontak, keluarga, alergi) Pendaftaran Pasien Baru.
// • Wilayah = WilayahCascade (master Kemendagri, pencarian bertingkat — bukan dropdown bawaan).
// • Domisili = kotak centang "sama dengan KTP" (nilai biner → checkbox, bukan radio/dropdown).
// • Alergi: alergen + reaksi + tingkat (chip) → daftar ber-nada; Enter menambahkan (aman IME).
// • Langkah 4 diakhiri ringkasan identitas untuk diperiksa sebelum No. RM diterbitkan (SKP 1) —
//   tiap baris punya tombol "Ubah" ke langkah asalnya.

import { useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { WilayahCascade, type WilayahValue } from "@/components/shared/inputs/WilayahCascade";
import { cn } from "@/lib/ui/utils";
import type { PropsLangkah } from "./LangkahIdentitas";
import { Bagian, MEDAN_INPUT, Medan, PilihanRadio, SENTUH, type Ch } from "./pasienBaruShared";
import { HUBUNGAN, TINGKAT_ALERGI, formatUmur, keTeksTanggal, type FormState } from "./pasienBaruTypes";

const NADA_ALERGI: Record<string, string> = {
  Ringan: "bg-slate-100 text-slate-800",
  Sedang: "bg-amber-50 text-amber-900",
  Berat: "bg-rose-50 text-rose-900",
};

function Wilayah({ d, ch, dom = false }: { d: FormState; ch: Ch; dom?: boolean }) {
  const val: WilayahValue = dom
    ? { provinsi: d.provinsiDomisili, kota: d.kotaDomisili, kecamatan: d.kecamatanDomisili, kelurahan: d.kelurahanDomisili, kodeWilayah: d.kodeWilayahDomisili }
    : { provinsi: d.provinsi, kota: d.kota, kecamatan: d.kecamatan, kelurahan: d.kelurahan, kodeWilayah: d.kodeWilayah };
  const K = dom
    ? ({ p: "provinsiDomisili", k: "kotaDomisili", c: "kecamatanDomisili", l: "kelurahanDomisili", w: "kodeWilayahDomisili" } as const)
    : ({ p: "provinsi", k: "kota", c: "kecamatan", l: "kelurahan", w: "kodeWilayah" } as const);
  return (
    <WilayahCascade
      value={val}
      onChange={(patch) => {
        if (patch.provinsi !== undefined) ch(K.p, patch.provinsi);
        if (patch.kota !== undefined) ch(K.k, patch.kota);
        if (patch.kecamatan !== undefined) ch(K.c, patch.kecamatan);
        if (patch.kelurahan !== undefined) ch(K.l, patch.kelurahan);
        if (patch.kodeWilayah !== undefined) ch(K.w, patch.kodeWilayah);
      }}
    />
  );
}

/** Blok alamat (KTP / domisili) — jalan, RT/RW, kode pos, wilayah. */
function BlokAlamat({ d, ch, galat, idm, dom = false }: PropsLangkah & { dom?: boolean }) {
  const anon = d.identitas === "Anonim";
  const m = dom
    ? ({ alamat: "alamatDomisili", rtRw: "rtRwDomisili", kodePos: "kodePosDomisili", wilayah: "provinsiDomisili" } as const)
    : ({ alamat: "alamat", rtRw: "rtRw", kodePos: "kodePos", wilayah: "provinsi" } as const);
  const galatWilayah = dom ? galat("provinsiDomisili") : (galat("provinsi") ?? galat("kota"));
  const idWilayah = idm(m.wilayah);
  return (
    <>
      <Medan id={idm(m.alamat)} label={dom ? "Alamat domisili" : "Alamat lengkap"} wajib={!anon} galat={galat(m.alamat)} hint="Nama jalan, nomor rumah, kompleks / dusun">
        {(desc, salah) => (
          <Textarea
            id={idm(m.alamat)}
            value={d[m.alamat]}
            onChange={(e) => ch(m.alamat, e.target.value)}
            rows={2}
            maxLength={300}
            autoComplete="off"
            aria-invalid={salah}
            aria-describedby={desc}
            className={cn(MEDAN_INPUT, "h-auto min-h-16 py-2")}
          />
        )}
      </Medan>
      <div className="grid grid-cols-2 gap-3">
        <Medan id={idm(m.rtRw)} label="RT / RW" hint="Opsional">
          {(desc) => (
            <Input id={idm(m.rtRw)} value={d[m.rtRw]} onChange={(e) => ch(m.rtRw, e.target.value)} placeholder="003/007" maxLength={10} inputMode="numeric" autoComplete="off" aria-describedby={desc} className={cn(MEDAN_INPUT, "tabular-nums")} />
          )}
        </Medan>
        <Medan id={idm(m.kodePos)} label="Kode pos" hint="Opsional · 5 digit" galat={galat(m.kodePos)}>
          {(desc, salah) => (
            <Input
              id={idm(m.kodePos)}
              value={d[m.kodePos]}
              onChange={(e) => ch(m.kodePos, e.target.value.replace(/\D/g, "").slice(0, 5))}
              inputMode="numeric"
              maxLength={5}
              autoComplete="off"
              aria-invalid={salah}
              aria-describedby={desc}
              className={cn(MEDAN_INPUT, "tabular-nums")}
            />
          )}
        </Medan>
      </div>
      <div
        id={idWilayah}
        tabIndex={-1}
        role="group"
        aria-labelledby={`${idWilayah}-label`}
        aria-describedby={galatWilayah ? `${idWilayah}-galat` : undefined}
        className="flex flex-col gap-1.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
      >
        <p id={`${idWilayah}-label`} className="text-[11px] font-medium text-slate-600">
          {dom ? "Wilayah domisili" : "Wilayah"}
          {!anon && (
            <span aria-hidden="true" className="ml-0.5 text-rose-600">
              *
            </span>
          )}
          <span className="ml-1.5 font-normal text-muted-foreground">master Kemendagri — provinsi sampai desa/kelurahan</span>
        </p>
        <Wilayah d={d} ch={ch} dom={dom} />
        {galatWilayah && (
          <p id={`${idWilayah}-galat`} className="text-[11px] text-rose-700">
            {galatWilayah}
          </p>
        )}
      </div>
    </>
  );
}

export function LangkahAlamat(p: PropsLangkah) {
  const { d, ch, idm } = p;
  const anon = d.identitas === "Anonim";
  const sama = d.samaAlamat !== "tidak";
  return (
    <div className="flex flex-col gap-3">
      <Bagian judul="Alamat sesuai KTP" ket={anon ? "Opsional untuk pasien tak dikenal — isi bila asal diketahui" : "Dipakai untuk SEP, surat, dan sinkronisasi SatuSehat"}>
        <BlokAlamat {...p} />
      </Bagian>

      {!anon && (
        <Bagian judul="Alamat domisili" ket="Tempat tinggal saat ini — untuk kunjungan rumah & surat kontrol">
          <label htmlFor={idm("samaAlamat")} className="flex w-fit cursor-pointer items-center gap-2.5 rounded-lg py-1 text-xs">
            <input
              id={idm("samaAlamat")}
              type="checkbox"
              checked={sama}
              onChange={(e) => ch("samaAlamat", e.target.checked ? "ya" : "tidak")}
              className="size-4 shrink-0 cursor-pointer accent-emerald-600"
            />
            Sama dengan alamat KTP
          </label>
          {!sama && <BlokAlamat {...p} dom />}
        </Bagian>
      )}
    </div>
  );
}

export function LangkahKontak({ d, ch, galat, idm, onKe }: PropsLangkah & { onKe: (langkah: number) => void }) {
  const anon = d.identitas === "Anonim";
  const [pesanAlergi, setPesanAlergi] = useState<string | null>(null);

  function tambahAlergi() {
    const nama = d.alergiInput.trim();
    if (!nama) {
      setPesanAlergi("Isi nama alergen dulu");
      document.getElementById(idm("alergiInput"))?.focus();
      return;
    }
    if (d.alergi.some((a) => a.nama.toLowerCase() === nama.toLowerCase())) {
      setPesanAlergi(`${nama} sudah ada di daftar`);
      return;
    }
    ch("alergi", [...d.alergi, { nama, reaksi: d.alergiReaksi.trim(), tingkat: d.alergiTingkat }]);
    ch("alergiInput", "");
    ch("alergiReaksi", "");
    ch("alergiTingkat", "");
    setPesanAlergi(`${nama} ditambahkan`);
    document.getElementById(idm("alergiInput"))?.focus();
  }
  const enterTambah = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      tambahAlergi();
    }
  };

  const ktp = [d.alamat.trim(), d.kelurahan, d.kecamatan, d.kota, d.provinsi].filter(Boolean).join(", ");
  const identitas = anon ? "Tak dikenal (identitas sementara)" : d.identitas === "WNA" ? `Paspor ${d.noPaspor} · ${d.kewarganegaraan}` : `NIK ${d.nik}`;
  const lahir = anon ? `Perkiraan ${d.perkiraanUmur || "—"} tahun` : d.tanggalLahir ? `${d.tempatLahir}, ${keTeksTanggal(d.tanggalLahir)} (${formatUmur(d.tanggalLahir)})` : "—";

  return (
    <div className="flex flex-col gap-3">
      <Bagian judul="Kontak pasien">
        <div className="grid gap-3 sm:grid-cols-2">
          <Medan id={idm("noHp")} label="No. HP / WhatsApp" wajib={!anon} galat={galat("noHp")}>
            {(desc, salah) => (
              <Input id={idm("noHp")} type="tel" inputMode="tel" value={d.noHp} onChange={(e) => ch("noHp", e.target.value)} placeholder="0812 3456 7890" maxLength={20} autoComplete="off" aria-invalid={salah} aria-describedby={desc} className={cn(MEDAN_INPUT, "tabular-nums")} />
            )}
          </Medan>
          <Medan id={idm("email")} label="Email" hint="Opsional" galat={galat("email")}>
            {(desc, salah) => (
              <Input
                id={idm("email")}
                type="email"
                inputMode="email"
                value={d.email}
                onChange={(e) => ch("email", e.target.value)}
                maxLength={160}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={salah}
                aria-describedby={desc}
                className={MEDAN_INPUT}
              />
            )}
          </Medan>
        </div>
      </Bagian>

      <Bagian judul="Kontak darurat & keluarga" ket={anon ? "Opsional — isi bila keluarga / pengantar bisa dihubungi" : "Dihubungi saat keadaan darurat atau untuk persetujuan tindakan"}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Medan id={idm("kontakDaruratNama")} label="Nama" wajib={!anon} galat={galat("kontakDaruratNama")}>
            {(desc, salah) => (
              <Input id={idm("kontakDaruratNama")} value={d.kontakDaruratNama} onChange={(e) => ch("kontakDaruratNama", e.target.value.toUpperCase())} maxLength={120} autoComplete="off" aria-invalid={salah} aria-describedby={desc} className={cn(MEDAN_INPUT, "uppercase")} />
            )}
          </Medan>
          <Medan id={idm("kontakDaruratNoHp")} label="No. HP" wajib={!anon} galat={galat("kontakDaruratNoHp")}>
            {(desc, salah) => (
              <Input id={idm("kontakDaruratNoHp")} type="tel" inputMode="tel" value={d.kontakDaruratNoHp} onChange={(e) => ch("kontakDaruratNoHp", e.target.value)} placeholder="0812 3456 7890" maxLength={20} autoComplete="off" aria-invalid={salah} aria-describedby={desc} className={cn(MEDAN_INPUT, "tabular-nums")} />
            )}
          </Medan>
        </div>
        <PilihanRadio id={idm("kontakDaruratHubungan")} label="Hubungan dengan pasien" opsi={HUBUNGAN} value={d.kontakDaruratHubungan} onChange={(v) => ch("kontakDaruratHubungan", v)} wajib={!anon} galat={galat("kontakDaruratHubungan")} />
      </Bagian>

      <Bagian judul="Riwayat alergi" ket="Opsional — alergi obat / makanan yang diketahui pasien. Ditampilkan menonjol di rekam medis.">
        <div className="grid gap-3 sm:grid-cols-2">
          <Medan id={idm("alergiInput")} label="Alergen">
            {(desc) => (
              <Input id={idm("alergiInput")} value={d.alergiInput} onChange={(e) => { ch("alergiInput", e.target.value); setPesanAlergi(null); }} onKeyDown={enterTambah} placeholder="mis. Amoksisilin, udang" maxLength={80} autoComplete="off" enterKeyHint="done" aria-describedby={desc} className={MEDAN_INPUT} />
            )}
          </Medan>
          <Medan id={idm("alergiReaksi")} label="Reaksi">
            {(desc) => (
              <Input id={idm("alergiReaksi")} value={d.alergiReaksi} onChange={(e) => ch("alergiReaksi", e.target.value)} onKeyDown={enterTambah} placeholder="mis. gatal, sesak" maxLength={120} autoComplete="off" enterKeyHint="done" aria-describedby={desc} className={MEDAN_INPUT} />
            )}
          </Medan>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <PilihanRadio id={idm("alergiTingkat")} label="Tingkat" opsi={TINGKAT_ALERGI} value={d.alergiTingkat} onChange={(v) => ch("alergiTingkat", v)} bolehKosong />
          <Button type="button" variant="secondary" size="xs" onClick={tambahAlergi} className={SENTUH}>
            <Plus aria-hidden="true" />
            Tambah alergi
          </Button>
        </div>
        <p role="status" className="text-[11px] text-muted-foreground">
          {pesanAlergi ?? ""}
        </p>
        {d.alergi.length > 0 ? (
          <ul aria-label="Alergi yang akan dicatat" className="flex flex-wrap gap-1.5">
            {d.alergi.map((a) => (
              <li key={a.nama} className={cn("flex items-center gap-1.5 rounded-lg py-0.5 pr-0.5 pl-2.5 text-[11px]", NADA_ALERGI[a.tingkat] ?? "bg-rose-50 text-rose-900")}>
                <span className="font-semibold">{a.nama}</span>
                {a.reaksi && <span className="opacity-80">· {a.reaksi}</span>}
                {a.tingkat && <span className="font-medium">({a.tingkat})</span>}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => {
                    ch("alergi", d.alergi.filter((x) => x.nama !== a.nama));
                    setPesanAlergi(`${a.nama} dihapus`);
                  }}
                  aria-label={`Hapus alergi ${a.nama}`}
                  className="hover:bg-white/70"
                >
                  <X aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-muted-foreground">Belum ada alergi dicatat.</p>
        )}
      </Bagian>

      <Bagian judul="Periksa sebelum menyimpan" ket="Nomor rekam medis diterbitkan sekali — pastikan identitas sudah sesuai dokumen">
        <dl className="flex flex-col divide-y divide-slate-100 text-xs">
          {(
            [
              ["Nama", [d.gelarDepan, d.namaLengkap].filter((s) => s.trim()).join(" ") + (d.gelarBelakang.trim() ? `, ${d.gelarBelakang.trim()}` : "") || "—", 1],
              ["Identitas", identitas, 1],
              ["Lahir", lahir, 1],
              ["Jenis kelamin", d.gender === "P" ? "Perempuan" : d.gender === "L" ? "Laki-laki" : "—", 1],
              ["Alamat KTP", ktp || "—", 3],
            ] as const
          ).map(([label, nilai, langkah]) => (
            <div key={label} className="flex items-start gap-3 py-2 first:pt-0 last:pb-0">
              <dt className="w-24 shrink-0 text-[11px] text-muted-foreground">{label}</dt>
              <dd className="min-w-0 flex-1 wrap-break-word tabular-nums">{nilai}</dd>
              <dd className="shrink-0">
                <Button type="button" variant="ghost" size="xs" onClick={() => onKe(langkah)} className="h-6 text-[11px] text-emerald-800 hover:bg-emerald-50">
                  Ubah<span className="sr-only"> {label.toLowerCase()}</span>
                </Button>
              </dd>
            </div>
          ))}
        </dl>
      </Bagian>
    </div>
  );
}
