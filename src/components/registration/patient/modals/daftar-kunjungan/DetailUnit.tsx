"use client";

// Isian khusus unit di langkah Kunjungan — semua pilihan berupa kartu terlihat (tanpa dropdown):
//   IGD        → triase (opsional) · ruangan IGD · DPJP dokter jaga ruangan
//   Rawat jalan → poli tujuan (master Location Rawat_Jalan) · DPJP dokter poli · paket layanan
//   Rawat inap  → ruangan (kelas + bed kosong) · peta bed (reservasi) · DPJP (+ cek terhadap SPRI)
// Daftar dokter mengikuti ruangan/poli terpilih; bila hanya satu dokter bertugas, langsung terpilih.

import { useState } from "react";
import { AlertCircle, BedDouble, DoorOpen, Stethoscope } from "lucide-react";
import { Bagian, Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { PilihanRadio } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { LocationNode } from "@/components/master/ruangan/ruanganShared";
import { getTree, listRuanganByType } from "@/lib/api/ruangan";
import { listActiveBedAllocations } from "@/lib/api/bedAllocation";
import { listDokter, type DokterListItemDTO } from "@/lib/api/dokter";
import { POLI_OPTS } from "../../config";
import { useMuat } from "./daftarShared";
import { PilihLokasi } from "./PilihLokasi";
import { PilihDokter } from "./PilihDokter";
import { PilihBed, keadaanBed } from "./PilihBed";
import { PilihTriase } from "./PilihTriase";
import { TautkanTriase, ketTriase } from "./TautkanTriase";
import { PaketLayanan } from "./PaketLayanan";
import { RIKELAS_LABEL, type KunjunganForm, type SpriDpjpHint } from "./config";
import type { GalatKunjungan } from "./validasiDaftar";

export interface PropsDetail {
  b: string;
  form: KunjunganForm;
  ubah: (patch: Partial<KunjunganForm>) => void;
  galat: GalatKunjungan;
  wajibDpjp?: boolean;
  spri?: SpriDpjpHint;
  /** Pasien DB (UUID) — untuk menautkan triase pra-pendaftaran IGD. Kosong = pasien contoh. */
  patientId?: string;
  patientNama?: string;
}

/** Dokter yang ditugaskan ke lokasi terpilih; auto-pilih bila hanya satu & DPJP masih kosong. */
function useDokterLokasi(
  lokasiId: string,
  form: KunjunganForm,
  ubah: PropsDetail["ubah"],
  onAda?: (ada: boolean) => void,
) {
  return useMuat<DokterListItemDTO[]>(
    lokasiId ? `dokter:${lokasiId}` : null,
    (s) => listDokter({ locationId: lokasiId, status: "Aktif", limit: 50 }, s).then((r) => r.items),
    (items) => {
      onAda?.(items.length > 0);
      if (items.length === 1 && !form.dpjpId) ubah({ dpjpId: items[0].id, dpjpNama: items[0].namaTampil });
    },
  );
}

const aktif = (r: LocationNode) => r.active !== false;

// ── IGD ──────────────────────────────────────────────────────

export function DetailIgd({ b, form, ubah, patientId, patientNama }: PropsDetail) {
  const ruangan = useMuat("ruangan:IGD", (s) => listRuanganByType("IGD", s));
  const dokter = useDokterLokasi(form.ruanganId, form, ubah);

  return (
    <Bagian id={`${b}-h-unit`} ikon={AlertCircle} judul="Detail IGD" nada="rose" ket="Ruangan & dokter jaga boleh ditentukan saat pasien diterima IGD.">
      {patientId && (
        <TautkanTriase
          id={`${b}-tautTriase`}
          patientId={patientId}
          patientNama={patientNama ?? ""}
          value={form.triaseId}
          ket={form.triaseKet}
          onPilih={(t) =>
            ubah(
              t
                ? {
                    triaseId: t.id,
                    triaseKet: ketTriase(t),
                    triase: Number(t.triageLevel.slice(1)) as 1 | 2 | 3 | 4,
                    keluhan: form.keluhan.trim() ? form.keluhan : t.keluhanUtama,
                  }
                : { triaseId: undefined, triaseKet: undefined, triase: null },
            )
          }
        />
      )}
      {!form.triaseId && (
        <PilihTriase id={`${b}-triase`} value={form.triase} onChange={(v) => ubah({ triase: v })} />
      )}
      <PilihLokasi
        id={`${b}-ruangan`}
        label="Ruangan IGD"
        ikon={DoorOpen}
        opsi={ruangan.data?.filter(aktif).map((r) => ({ id: r.id, nama: r.name, kode: r.kode })) ?? null}
        memuat={ruangan.memuat}
        gagal={ruangan.galat}
        onUlang={ruangan.ulang}
        pesanGagal="Ruangan IGD gagal dimuat."
        pesanKosong="Belum ada ruangan IGD di master Ruangan — pasien tetap bisa didaftarkan."
        value={form.ruanganId}
        onChange={(id) => {
          const r = ruangan.data?.find((x) => x.id === id);
          ubah({ ruanganId: id, ruanganNama: r?.name ?? "", dpjpId: "", dpjpNama: "" });
        }}
      />
      <PilihDokter
        id={`${b}-dpjp`}
        lokasiTerpilih={!!form.ruanganId}
        namaLokasi="ruangan IGD"
        data={dokter.data}
        memuat={dokter.memuat}
        gagal={dokter.galat}
        onUlang={dokter.ulang}
        value={form.dpjpId}
        onChange={(id, nama) => ubah({ dpjpId: id, dpjpNama: nama })}
      />
    </Bagian>
  );
}

// ── Rawat jalan ──────────────────────────────────────────────

export function DetailRawatJalan({ b, form, ubah, galat, wajibDpjp }: PropsDetail) {
  const poli = useMuat("ruangan:Rawat_Jalan", (s) => listRuanganByType("Rawat_Jalan", s));
  const dokter = useDokterLokasi(form.poliRuanganId, form, ubah, (ada) => ubah({ dokterPoliAda: ada }));
  const [paket, setPaket] = useState(!!form.paketId);
  const daftar = poli.data?.filter(aktif) ?? null;
  const cadangan = !poli.memuat && !poli.galat && daftar !== null && daftar.length === 0;

  return (
    <Bagian id={`${b}-h-unit`} ikon={Stethoscope} judul="Detail rawat jalan" nada="sky">
      {cadangan ? (
        <>
          <Catatan nada="amber">Master belum punya ruangan poli — memakai daftar poli bawaan. DPJP ditetapkan di poli.</Catatan>
          <PilihanRadio
            id={`${b}-poli`}
            label="Poli tujuan"
            wajib
            galat={galat.poli}
            opsi={POLI_OPTS}
            value={form.poli}
            onChange={(v) => ubah({ poli: v, poliRuanganId: "", dpjpId: "", dpjpNama: "", dokterPoliAda: false })}
          />
        </>
      ) : (
        <>
          <PilihLokasi
            id={`${b}-poli`}
            label="Poli tujuan"
            ikon={Stethoscope}
            wajib
            galat={galat.poli}
            opsi={daftar?.map((r) => ({ id: r.id, nama: r.name, kode: r.kode })) ?? null}
            memuat={poli.memuat}
            gagal={poli.galat}
            onUlang={poli.ulang}
            pesanGagal="Daftar poli gagal dimuat."
            pesanKosong="Belum ada poli."
            value={form.poliRuanganId}
            onChange={(id) => {
              const r = daftar?.find((x) => x.id === id);
              ubah({ poliRuanganId: id, poli: r?.name ?? "", dpjpId: "", dpjpNama: "", dokterPoliAda: false });
            }}
          />
          <PilihDokter
            id={`${b}-dpjp`}
            wajib={wajibDpjp}
            galat={galat.dpjp}
            lokasiTerpilih={!!form.poliRuanganId}
            namaLokasi="poli"
            data={dokter.data}
            memuat={dokter.memuat}
            gagal={dokter.galat}
            onUlang={dokter.ulang}
            value={form.dpjpId}
            onChange={(id, nama) => ubah({ dpjpId: id, dpjpNama: nama })}
          />
        </>
      )}
      <PaketLayanan
        id={`${b}-paket`}
        aktif={paket}
        onAktif={(v) => {
          setPaket(v);
          if (!v) ubah({ paketId: undefined, paketNama: undefined });
        }}
        value={form.paketId ?? ""}
        onChange={(id, nama) => ubah({ paketId: id, paketNama: nama })}
      />
    </Bagian>
  );
}

// ── Rawat inap ───────────────────────────────────────────────

const RI_TYPES = new Set(["Rawat_Inap", "ICU", "HCU", "Isolasi"]);

/** Kelas efektif ruangan RI (RIKelas) — penempatan fisik → kunjungan.kelas. */
function kelasRuangan(r: LocationNode): string {
  if (r.locationType === "ICU" || r.locationType === "HCU" || r.locationType === "Isolasi") return r.locationType;
  return r.kelas && r.kelas !== "—" ? r.kelas : "Kelas_3";
}

export function DetailRawatInap({ b, form, ubah, galat, spri }: PropsDetail) {
  const ri = useMuat("ruangan:RI", async (s) => {
    const [tree, allocs] = await Promise.all([getTree(s), listActiveBedAllocations(undefined, s)]);
    const rooms = tree.filter(
      (n): n is LocationNode => n.type === "Location" && RI_TYPES.has((n as LocationNode).locationType) && aktif(n as LocationNode),
    );
    return { rooms, alloc: new Map(allocs.map((a) => [a.bedId, a])) };
  });
  const dokter = useDokterLokasi(form.ruanganId, form, ubah);
  const room = ri.data?.rooms.find((r) => r.id === form.ruanganId);

  const kosong = (r: LocationNode) => r.beds.filter((bed) => keadaanBed(bed, ri.data?.alloc.get(bed.id)) === "tersedia").length;

  return (
    <Bagian id={`${b}-h-unit`} ikon={BedDouble} judul="Detail rawat inap" nada="emerald" ket="Kelas kamar mengikuti ruangan terpilih.">
      <PilihLokasi
        id={`${b}-ruangan`}
        label="Ruangan rawat inap"
        ikon={BedDouble}
        wajib
        galat={galat.ruangan}
        opsi={
          ri.data?.rooms.map((r) => {
            const n = kosong(r);
            return {
              id: r.id,
              nama: r.name,
              kode: r.kode,
              ket: RIKELAS_LABEL[kelasRuangan(r)] ?? kelasRuangan(r),
              lencana: (
                <span
                  className={
                    n > 0
                      ? "rounded bg-white px-1 py-px text-[10px] font-medium text-emerald-800 ring-1 ring-emerald-200 ring-inset tabular-nums"
                      : "rounded bg-white px-1 py-px text-[10px] font-medium text-rose-800 ring-1 ring-rose-200 ring-inset"
                  }
                >
                  {n > 0 ? `${n} bed kosong` : "Penuh"}
                </span>
              ),
            };
          }) ?? null
        }
        memuat={ri.memuat}
        gagal={ri.galat}
        onUlang={ri.ulang}
        pesanGagal="Ruangan rawat inap gagal dimuat."
        pesanKosong="Belum ada ruangan rawat inap di master Ruangan."
        value={form.ruanganId}
        onChange={(id) => {
          if (id === form.ruanganId) return;
          const r = ri.data?.rooms.find((x) => x.id === id);
          ubah({
            ruanganId: id,
            ruanganNama: r?.name ?? "",
            kelasKamar: r ? kelasRuangan(r) : "",
            bedId: "",
            bedNama: "",
            dpjpId: "",
            dpjpNama: "",
          });
        }}
      />
      {room && ri.data && (
        <PilihBed
          id={`${b}-bed`}
          room={room}
          allocByBed={ri.data.alloc}
          value={form.bedId}
          onChange={(bed) => ubah({ bedId: bed?.id ?? "", bedNama: bed?.kode ?? "" })}
        />
      )}
      <PilihDokter
        id={`${b}-dpjp`}
        lokasiTerpilih={!!form.ruanganId}
        namaLokasi="ruangan"
        data={dokter.data}
        memuat={dokter.memuat}
        gagal={dokter.galat}
        onUlang={dokter.ulang}
        value={form.dpjpId}
        onChange={(id, nama) => ubah({ dpjpId: id, dpjpNama: nama })}
        spri={spri}
      />
    </Bagian>
  );
}
