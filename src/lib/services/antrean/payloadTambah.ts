import { estimasiDilayani, sisaKuota, type TerpakaiSlot } from "@/lib/antrean/aturan/jadwal";
import { kunciTanggal } from "@/lib/antrean/aturan/tanggal";
import { nomorBerlaku } from "@/lib/antrean/nomorAntrean";
import type { AntreanKirimEntity } from "@/lib/dal/antrean/antreanDal";
import type { PayloadTambahAntrean } from "@/lib/services/bpjs/antreanRs";
import { namaTampilPegawai } from "@/lib/services/actorName";

const JENIS_KUNJUNGAN_BAWAAN = 1;

export interface PelengkapTambah {
  kodeDokter: string;
  nik: string;
  noKartu: string;
  terpakai: TerpakaiSlot;
}

export type HasilSusun = { ok: true; payload: PayloadTambahAntrean } | { ok: false; alasan: string };

const kurang = (alasan: string): HasilSusun => ({ ok: false, alasan });

export function susunTambah(a: AntreanKirimEntity, p: PelengkapTambah): HasilSusun {
  const jkn = a.caraBayar === "BPJS";
  if (!a.pasien) return kurang("Antrean belum terhubung ke data pasien");
  if (!p.nik) return kurang("NIK pasien belum diisi");
  if (jkn && !p.noKartu) return kurang("No. kartu BPJS pasien belum diisi");
  if (!a.poli?.kodeBpjs) return kurang("Kode poli BPJS belum diisi di Pengaturan antrean");
  if (!a.dokter || !p.kodeDokter) return kurang("Dokter belum dipetakan ke kode DPJP BPJS");
  if (!a.slot) return kurang("Jadwal praktik dokter tidak ditemukan untuk antrean ini");

  const tanggal = kunciTanggal(a.tanggal);
  const sisa = sisaKuota(a.slot, p.terpakai);
  const didepan = Math.max(0, p.terpakai.jkn + p.terpakai.nonJkn - 1);
  const estimasi = a.estimasiAt ?? estimasiDilayani(tanggal, a.slot, didepan, a.createdAt);
  return {
    ok: true,
    payload: {
      kodebooking: a.kodebooking,
      jenispasien: jkn ? "JKN" : "NON JKN",
      nomorkartu: jkn ? p.noKartu : "",
      nik: p.nik,
      nohp: a.pasien.noHp ?? "",
      kodepoli: a.poli.kodeBpjs,
      namapoli: a.poli.location.nama,
      pasienbaru: a.jenisPasien === "Baru" ? 1 : 0,
      norm: a.pasien.noRm,
      tanggalperiksa: tanggal,
      kodedokter: Number(p.kodeDokter),
      namadokter: namaTampilPegawai(a.dokter.pegawai),
      jampraktek: `${a.slot.jamMulai}-${a.slot.jamSelesai}`,
      jeniskunjungan: a.jenisKunjungan ?? JENIS_KUNJUNGAN_BAWAAN,
      nomorreferensi: jkn ? (a.nomorReferensi ?? "") : "",
      nomorantrean: nomorBerlaku(a),
      angkaantrean: a.poliAngka ?? a.angka,
      estimasidilayani: estimasi.getTime(),
      sisakuotajkn: sisa.jkn,
      kuotajkn: a.slot.kuotaJkn,
      sisakuotanonjkn: sisa.nonJkn,
      kuotanonjkn: a.slot.kuotaNonJkn,
      keterangan: "Peserta harap datang 30 menit lebih awal",
    },
  };
}
