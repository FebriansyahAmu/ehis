import { Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { IsianSepBaru } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/IsianSepBaru";
import {
  gantiDiagnosa, pakaiSkdp, pilihanIcd, saranDiagnosa, ubahMedanSep,
} from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/isianSep";
import { ringkasanSep, validasiSep } from "@/components/registration/kunjungan/Tabs/penjamin/terbitSep/terbitSepTypes";
import { namaDpjp, useDpjpBpjs } from "@/components/registration/kunjungan/Tabs/updateSep/PilihDpjp";
import { CatatanKelengkapan } from "../../CatatanKelengkapan";
import { SUMBER_RUJUKAN_LABEL } from "./config";
import { gantiJenis, jenisDariPasien, pakaiPeserta } from "./isianDaftar";
import { LangkahKunjungan } from "./LangkahKunjungan";
import { LangkahPenjamin } from "./LangkahPenjamin";
import { LangkahPeriksa } from "./LangkahPeriksa";
import { StepRujukan } from "./StepRujukan";
import type { Pendaftaran } from "./useDaftarKunjungan";
import { dpjpWajib, rujukanLengkap, susunPeriksa, validasiKelas, validasiKunjungan, validasiPenjamin } from "./validasiDaftar";

type Props = { p: Pendaftaran };

function IsiKunjungan({ p, onLengkapi }: Props & { onLengkapi?: () => void }) {
  const { patient, spri, batas, kodebooking, initial } = p.konteks;
  const { form } = p.isian;
  const wajibDpjp = dpjpWajib(form, kodebooking !== undefined);
  const alasanUnitTerkunci = kodebooking
    ? "Nomor antrean hanya berlaku untuk rawat jalan."
    : spri && initial?.unit === "Rawat Inap"
      ? "Admisi dari SPRI, unit rawat inap."
      : batas.alasanUnitTerkunci;

  return (
    <div className="flex flex-col gap-3">
      <CatatanKelengkapan
        id={`${p.b}-kelengkapan`}
        unit={[form.unit]}
        kelengkapan={patient.kelengkapan}
        ditolak={p.coba.kunjungan}
        onLengkapi={onLengkapi}
      />
      <LangkahKunjungan
        b={p.b}
        form={form}
        ubah={(patch) => p.ubah((lama) => ({ ...lama, form: { ...lama.form, ...patch } }))}
        galat={p.coba.kunjungan ? validasiKunjungan(form, wajibDpjp) : {}}
        spri={spri}
        patientId={p.isDb ? patient.id : undefined}
        patientNama={patient.name}
        wajibDpjp={wajibDpjp}
        alasanUnitTerkunci={alasanUnitTerkunci}
        denganNomor={kodebooking !== undefined}
        mulaiBesok={batas.mulaiBesok}
      />
    </div>
  );
}

function IsiPenjamin({ p }: Props) {
  const { patient } = p.konteks;
  const { form, penjamin, peserta, terbitSep } = p.isian;

  return (
    <LangkahPenjamin
      b={p.b}
      patient={patient}
      unit={form.unit}
      penjamin={penjamin}
      jenisAwal={jenisDariPasien(patient)}
      onJenis={(jenis) => p.ubah((lama) => gantiJenis(lama, jenis, patient.penjamin.tipe))}
      ubah={(patch) => p.ubah((lama) => ({ ...lama, penjamin: { ...lama.penjamin, ...patch } }))}
      peserta={peserta}
      onPeserta={(hasil) => p.ubah((lama) => pakaiPeserta(lama, hasil))}
      prefilledNoKartu={p.noKartuPenuh}
      kartuRef={p.kartuRef}
      namaRef={p.namaRef}
      galat={p.coba.penjamin ? validasiPenjamin(penjamin, peserta) : {}}
      terbitSep={terbitSep}
      onTerbitSep={(nilai) => p.ubah((lama) => ({ ...lama, terbitSep: nilai }))}
      booking={p.turunan.booking}
    />
  );
}

function IsiRujukan({ p }: Props) {
  const { patient } = p.konteks;
  const { rujukan, peserta } = p.isian;

  return (
    <div className="flex flex-col gap-3">
      {p.coba.rujukan && !rujukanLengkap(rujukan) && (
        <Catatan nada="rose" peran="alert">Pilih rujukan dan diagnosanya dulu sebelum lanjut.</Catatan>
      )}
      <StepRujukan
        patientId={patient.id}
        noBpjs={peserta?.noKartu || p.noKartuPenuh || patient.penjamin.nomor || "—"}
        rujukan={rujukan}
        setRujukan={(nilai) => p.ubah((lama) => ({ ...lama, rujukan: nilai }))}
      />
    </div>
  );
}

function IsiSep({ p }: Props) {
  const { patient, spri } = p.konteks;
  const { form, sep, diag, rujukan } = p.isian;
  const { perluRujukan } = p.turunan;
  const { daftar, galat } = useDpjpBpjs();

  return (
    <IsianSepBaru
      b={`${p.b}s`}
      unit={form.unit}
      draft={sep}
      set={(medan, nilai) => p.ubah((lama) => ubahMedanSep(lama, medan, nilai))}
      galat={p.coba.sep ? validasiSep(sep, form.unit) : {}}
      diag={diag}
      onDiag={(nilai) => p.ubah((lama) => gantiDiagnosa(lama, nilai))}
      saran={saranDiagnosa(rujukan, pilihanIcd(spri?.diagKode, spri?.diagNama), "SPRI")}
      dpjp={daftar}
      dpjpGalat={galat}
      rujukanRingkas={perluRujukan ? { noRujukan: rujukan.noRujukan, sumber: SUMBER_RUJUKAN_LABEL[rujukan.source] } : null}
      onGantiRujukan={perluRujukan ? () => p.keLangkah("rujukan") : undefined}
      patientId={patient.id}
      noRM={patient.noRM}
      kunjunganId=""
      onPickSkdp={(surat) => p.ubah((lama) => pakaiSkdp(lama, surat))}
    />
  );
}

type SepPeriksa = Parameters<typeof LangkahPeriksa>[0]["sep"];

function IsiPeriksa({ p, sep }: Props & { sep: SepPeriksa }) {
  const { form, kelas } = p.isian;
  const { kelasBeda, hakKelas, booking } = p.turunan;

  return (
    <LangkahPeriksa
      b={p.b}
      booking={booking}
      demo={!p.isDb}
      kelompok={susunPeriksa({ ...p.isian, ...p.turunan })}
      onUbah={(l) => p.keLangkah(l)}
      kelas={
        kelasBeda
          ? {
              hak: hakKelas,
              kamar: form.kelasKamar,
              value: kelas,
              onChange: (nilai) => p.ubah((lama) => ({ ...lama, kelas: nilai })),
              galat: p.coba.periksa ? validasiKelas(kelasBeda, kelas) : undefined,
            }
          : null
      }
      sep={sep}
    />
  );
}

function IsiPeriksaSep({ p }: Props) {
  const { form, sep, diag, rujukan } = p.isian;
  const { daftar } = useDpjpBpjs();
  const grup = ringkasanSep(sep, form.unit, {
    diag,
    namaDpjp: sep.dpjpLayan ? namaDpjp(daftar, sep.dpjpLayan) : "",
    noRujukan: rujukan.noRujukan,
    sumberRujukan: SUMBER_RUJUKAN_LABEL[rujukan.source],
  });

  return <IsiPeriksa p={p} sep={{ terbit: true, draft: sep, grup }} />;
}

export function IsiLangkah({ p, onLengkapi }: Props & { onLengkapi?: () => void }) {
  const { bpjs, adaSep } = p.turunan;

  switch (p.nav.kini) {
    case "kunjungan":
      return <IsiKunjungan p={p} onLengkapi={onLengkapi} />;
    case "penjamin":
      return <IsiPenjamin p={p} />;
    case "rujukan":
      return <IsiRujukan p={p} />;
    case "sep":
      return <IsiSep p={p} />;
    case "periksa":
      if (adaSep) return <IsiPeriksaSep p={p} />;
      return <IsiPeriksa p={p} sep={bpjs ? { terbit: false, draft: p.isian.sep, grup: [] } : null} />;
  }
}
