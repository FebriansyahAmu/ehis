"use client";

// Isi lembar berkas klaim kecelakaan (dipratinjau & dicetak lewat CetakSuratDialog):
// • SuratJRSheet  — Surat Keterangan Kecelakaan Lalu Lintas (santunan PT Jasa Raharja).
// • SuratKK1Sheet — Laporan Kecelakaan Kerja Tahap I / Formulir 3 (KK1) BPJS Ketenagakerjaan.
// Identitas pasien & data kunjungan kini terisi dari rekam registrasi (dulu "Diisi petugas").
// NIK di data registrasi disamarkan → dibiarkan kosong untuk ditulis sesuai KTP. Nomor surat
// dikosongkan (diisi bagian administrasi) — dulu angka acak yang berubah tiap tampil.

import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { BarisSurat, KepalaSurat, SeksiSurat, TabelKendaraan, TandaTangan, UraianSurat } from "./CetakSuratDialog";
import {
  LAKA_LABEL, LINGKUP_KERJA_OPTS, PENJAMIN_LABEL, PENJAMIN_LANJUTAN_LABEL, STATUS_LAPORAN_KK, STATUS_LP,
  STATUS_PENJAMINAN_KK, deriveLaka, labelStatus, type KecelakaanDraft,
} from "./kecelakaanTypes";
import { fmtTanggalPanjang } from "./kecelakaanWaktu";

interface Props {
  draft: KecelakaanDraft;
  patient: PatientMaster;
  kunjungan: KunjunganRecord;
}

const nikUtuh = (nik: string) => (/^\d{16}$/.test(nik) ? nik : "");
const jk = (g: "L" | "P") => (g === "L" ? "Laki-laki" : "Perempuan");
const alamatLengkap = (p: PatientMaster) =>
  [p.alamat, p.kelurahan && `Kel. ${p.kelurahan}`, p.kecamatan && `Kec. ${p.kecamatan}`, p.kota, p.provinsi].filter(Boolean).join(", ");
const tglLahir = (p: PatientMaster) => [p.tanggalLahir, p.age ? `(${p.age} tahun)` : ""].filter(Boolean).join(" ");
const diagnosis = (k: KunjunganRecord) => [k.kodeICD, k.diagnosa].filter(Boolean).join(" · ");
const unitRawat = (k: KunjunganRecord) => [k.unit, k.poli || k.ruangan].filter(Boolean).join(" · ");
const tglJam = (d: KecelakaanDraft) => [d.tanggal && fmtTanggalPanjang(d.tanggal), d.waktu && `pukul ${d.waktu}`].filter(Boolean).join(" ");

export function SuratJRSheet({ draft, patient, kunjungan }: Props) {
  const rs = useRsProfil();
  const lp = labelStatus(STATUS_LP, draft.statusLP).label;
  return (
    <article>
      <KepalaSurat
        judul="Surat Keterangan Kecelakaan Lalu Lintas"
        sub="Untuk pengajuan santunan PT Jasa Raharja (Persero) · UU 34/1964 · PP 18/1965"
        rujukan={kunjungan.noKunjungan}
      />
      <p className="mt-4 text-[10.5px] leading-relaxed">
        Yang bertanda tangan di bawah ini menerangkan bahwa pasien dengan identitas berikut telah/sedang mendapat
        perawatan di <span className="font-semibold">{rs.nama}</span> akibat kecelakaan lalu lintas.
      </p>

      <SeksiSurat judul="I. Identitas korban">
        <BarisSurat label="Nama lengkap" value={patient.name} />
        <BarisSurat label="NIK" value={nikUtuh(patient.nik)} />
        <BarisSurat label="No. rekam medis" value={patient.noRM} />
        <BarisSurat label="Tanggal lahir" value={tglLahir(patient)} />
        <BarisSurat label="Jenis kelamin" value={jk(patient.gender)} />
        <BarisSurat label="Alamat" value={alamatLengkap(patient)} />
        <BarisSurat label="No. telepon" value={patient.noHp} />
      </SeksiSurat>

      <SeksiSurat judul="II. Kejadian">
        <BarisSurat label="Tanggal & jam" value={tglJam(draft)} />
        <BarisSurat label="Lokasi" value={[draft.lokasi, draft.provinsi].filter(Boolean).join(", ")} />
        <BarisSurat label="Mekanisme cedera" value={draft.mekanismeTrauma} />
        <UraianSurat judul="Kronologi" isi={draft.kronologi} />
      </SeksiSurat>

      <SeksiSurat judul="III. Laporan kepolisian">
        <BarisSurat label="Status laporan polisi" value={lp} />
        <BarisSurat label="Nomor LP" value={draft.statusLP === "ada" ? draft.noLapPol : ""} />
        <BarisSurat label="Satuan kepolisian" value={draft.statusLP === "ada" ? draft.satuanPolisi : ""} />
        {draft.statusLP !== "ada" && (
          <p className="mt-1 text-[10px] text-slate-600">LP belum tersedia — kronologi di atas dipakai sebagai keterangan sementara.</p>
        )}
      </SeksiSurat>

      <SeksiSurat judul="IV. Kendaraan terlibat">
        <TabelKendaraan items={draft.kendaraan} />
      </SeksiSurat>

      <SeksiSurat judul="V. Perawatan">
        <BarisSurat label="Tanggal masuk" value={kunjungan.tanggal} />
        <BarisSurat label="Unit / ruang" value={unitRawat(kunjungan)} />
        <BarisSurat label="Dokter penanggung jawab" value={kunjungan.dokter} />
        <BarisSurat label="Diagnosis" value={diagnosis(kunjungan)} />
      </SeksiSurat>

      <SeksiSurat judul="VI. Penjamin">
        <BarisSurat label="Penjamin utama" value="PT Jasa Raharja (Persero)" />
        <BarisSurat label="Penjamin lanjutan" value={PENJAMIN_LANJUTAN_LABEL[draft.penjaminLanjutan] ?? "Belum diketahui"} />
      </SeksiSurat>

      <p className="mt-5 text-[10.5px] leading-relaxed">
        Demikian surat keterangan ini dibuat dengan sebenarnya untuk keperluan pengajuan santunan Jasa Raharja.
      </p>
      <TandaTangan kiri="Korban / keluarga korban" kanan="Petugas / dokter yang merawat" />
      <p className="mt-6 border-t border-slate-300 pt-2 text-[9.5px] text-slate-600">
        Lampirkan fotokopi KTP, KK, dan laporan polisi (bila ada) ke kantor PT Jasa Raharja setempat.
      </p>
    </article>
  );
}

export function SuratKK1Sheet({ draft, patient, kunjungan }: Props) {
  const rs = useRsProfil();
  const laka = deriveLaka("kerja", draft.lingkupKerja, draft.kendaraan.length);
  const lingkup = LINGKUP_KERJA_OPTS.find((o) => o.value === draft.lingkupKerja)?.label ?? "";
  const penetapan = labelStatus(STATUS_PENJAMINAN_KK, draft.statusPenjaminanKk).label;
  return (
    <article>
      <KepalaSurat
        judul="Laporan Kecelakaan Kerja Tahap I"
        sub="Formulir 3 (KK1) · Program Jaminan Kecelakaan Kerja BPJS Ketenagakerjaan · Permenaker 5/2021 jo 1/2025"
        rujukan={kunjungan.noKunjungan}
      />
      <p className="mt-4 text-[10.5px] leading-relaxed">
        Dilaporkan kecelakaan kerja terhadap tenaga kerja di bawah ini untuk diproses penjaminannya melalui program JKK.
        Laporan tahap I disampaikan paling lambat <span className="font-semibold">2×24 jam</span> sejak kejadian kepada BPJS
        Ketenagakerjaan dan Dinas Ketenagakerjaan setempat.
      </p>

      <SeksiSurat judul="I. Perusahaan (pemberi kerja)">
        <BarisSurat label="Nama perusahaan" value={draft.namaPerusahaan} />
        <BarisSurat label="NPP" value={draft.npp} />
        <BarisSurat label="Alamat perusahaan" value="" />
        <BarisSurat label="Jenis usaha" value="" />
      </SeksiSurat>

      <SeksiSurat judul="II. Tenaga kerja (korban)">
        <BarisSurat label="Nama lengkap" value={patient.name} />
        <BarisSurat label="No. KPJ" value={draft.noKpj} />
        <BarisSurat label="NIK" value={nikUtuh(patient.nik)} />
        <BarisSurat label="No. rekam medis" value={patient.noRM} />
        <BarisSurat label="Tanggal lahir" value={tglLahir(patient)} />
        <BarisSurat label="Jenis kelamin" value={jk(patient.gender)} />
        <BarisSurat label="Pekerjaan" value={draft.jenisPekerjaan} />
        <BarisSurat label="Unit / area kerja" value={draft.lokasiKerja} />
        <BarisSurat label="Alamat" value={alamatLengkap(patient)} />
      </SeksiSurat>

      <SeksiSurat judul="III. Kecelakaan">
        <BarisSurat label="Tanggal & jam" value={tglJam(draft)} />
        <BarisSurat label="Lingkup kejadian" value={lingkup} />
        <BarisSurat label="Lokasi" value={[draft.lokasi, draft.provinsi].filter(Boolean).join(", ")} />
        <BarisSurat label="Penyebab" value={draft.mekanismeTrauma} />
        <UraianSurat judul="Uraian kejadian" isi={draft.kronologi} />
        {draft.kendaraan.length > 0 && (
          <div className="mt-2">
            <p className="mb-1 text-[10px] font-semibold text-slate-600">Kendaraan terlibat (kecelakaan lalu lintas saat kerja)</p>
            <TabelKendaraan items={draft.kendaraan} />
          </div>
        )}
      </SeksiSurat>

      <SeksiSurat judul="IV. Akibat & pertolongan">
        <BarisSurat label="Bagian tubuh cedera" value="" />
        <BarisSurat label="Diagnosis" value={diagnosis(kunjungan)} />
        <BarisSurat label="Dirawat di" value={[rs.nama, unitRawat(kunjungan)].filter(Boolean).join(" · ")} />
        <BarisSurat label="Tanggal masuk" value={kunjungan.tanggal} />
        <BarisSurat label="Status faskes" value={draft.isPlkk ? "PLKK — ditagih langsung ke BPJS TK" : "Bukan PLKK — mekanisme penggantian"} />
      </SeksiSurat>

      <SeksiSurat judul="V. Penjamin & pelaporan">
        <BarisSurat label="Jenis kasus" value={LAKA_LABEL[laka.lakaLantas]} />
        <BarisSurat label="Badan penjamin" value={PENJAMIN_LABEL[laka.penjamin ?? "2"]} />
        <BarisSurat label="Status laporan tahap I" value={labelStatus(STATUS_LAPORAN_KK, draft.statusLaporanKk).label} />
        <BarisSurat
          label="Penetapan e-PLKK"
          value={draft.statusPenjaminanKk === "dijamin" && draft.noJaminanKk ? `${penetapan} · No. ${draft.noJaminanKk}` : penetapan}
        />
      </SeksiSurat>

      <SeksiSurat judul="VI. Saksi">
        <BarisSurat label="Nama saksi 1" value="" />
        <BarisSurat label="Nama saksi 2" value="" />
      </SeksiSurat>

      <TandaTangan kiri="Pemberi kerja / perusahaan" kiriKet="Jabatan & cap perusahaan" kanan="Petugas / dokter yang merawat" />
      <p className="mt-6 border-t border-slate-300 pt-2 text-[9.5px] text-slate-600">
        Lengkapi dengan fotokopi KTP, KK, kartu peserta BPJS TK (KPJ), absensi/surat tugas (kasus dinas/PP), dan input kasus di
        e-PLKK. Laporan tahap II (KK2/KK3) menyusul setelah pasien dinyatakan sembuh.
      </p>
    </article>
  );
}
