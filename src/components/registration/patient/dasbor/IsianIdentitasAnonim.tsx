"use client";

import { MedanNik, TemuanNik, useCekNik } from "@/components/registration/pasien-baru/IsianNik";
import { Bagian, type Ch } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { FormState } from "@/components/registration/pasien-baru/pasienBaruTypes";
import { Catatan } from "../../kunjungan/Tabs/kecelakaan/kecelakaanShared";

export function IsianIdentitasAnonim({ id, form, ch, galat }: { id: string; form: FormState; ch: Ch; galat?: string }) {
  const cek = useCekNik(form.nik);
  return (
    <>
      <Catatan nada="amber">
        Pasien tak dikenal. Isi NIK, nama sesuai KTP, dan tanggal lahir begitu identitasnya diketahui. Sesudah disimpan,
        pasien tidak lagi ditandai tak dikenal.
      </Catatan>
      <Bagian judul="Nomor identitas" ket="Boleh dikosongkan selama identitas belum diketahui">
        <div className="@lg:max-w-sm">
          <MedanNik
            id={id}
            nik={form.nik}
            cek={cek}
            teksBaru="NIK belum dipakai pasien lain"
            galat={galat}
            onChange={(nik) => ch("nik", nik)}
          />
        </div>
        <TemuanNik
          nik={form.nik}
          cek={cek}
          arahanGanda="Satu NIK hanya untuk satu pasien. Kosongkan NIK di sini, lalu laporkan kedua nomor RM ke petugas rekam medis."
          tanggalLahir={form.tanggalLahir}
          gender={form.gender}
          onIsi={(saran) => {
            ch("tanggalLahir", saran.tanggalLahir);
            ch("gender", saran.gender);
          }}
        />
      </Bagian>
    </>
  );
}
