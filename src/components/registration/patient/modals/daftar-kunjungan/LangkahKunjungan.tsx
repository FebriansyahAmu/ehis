"use client";

// Langkah 1 "Kunjungan": unit layanan (kartu radio) · waktu & cara masuk (tanggal terkunci hari ini,
// jam DIKETIK + "Sekarang") · isian khusus unit · keluhan utama. Ganti unit mengosongkan pilihan
// yang hanya berlaku untuk unit lama (ruangan, bed, DPJP, triase, poli, paket).

import { CalendarClock, LayoutGrid, Lock, MessageSquareText } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Medan, PilihanRadio } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Bagian, InputDiketik } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { fmtTanggalPanjang, sekarang, uraiJam } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanWaktu";
import { cn } from "@/lib/ui/utils";
import { GrupKartu, KartuOpsi, TandaPilih } from "./daftarShared";
import { DetailIgd, DetailRawatInap, DetailRawatJalan, type PropsDetail } from "./DetailUnit";
import { CARA_MASUK, UNIT_OPTS, type UnitDaftar } from "./config";

const MAKS_KELUHAN = 1000;

export function LangkahKunjungan(props: PropsDetail & { unitTerkunci?: boolean }) {
  const { b, form, ubah, galat, unitTerkunci } = props;

  const gantiUnit = (u: UnitDaftar) => {
    if (u === form.unit) return;
    ubah({
      unit: u,
      caraMasuk: CARA_MASUK[u][0],
      triase: null,
      poli: "",
      poliRuanganId: "",
      paketId: undefined,
      paketNama: undefined,
      ruanganId: "",
      ruanganNama: "",
      kelasKamar: "",
      bedId: "",
      bedNama: "",
      dpjpId: "",
      dpjpNama: "",
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <Bagian id={`${b}-h-layanan`} ikon={LayoutGrid} judul="Unit layanan" ket={unitTerkunci ? "Admisi dari SPRI — unit rawat inap." : undefined}>
        <GrupKartu
          id={`${b}-unit`}
          label="Daftarkan ke"
          value={form.unit}
          onChange={(v) => gantiUnit(v as UnitDaftar)}
          className="@md:grid-cols-3"
        >
          {UNIT_OPTS.map((u) => {
            const Ikon = u.icon;
            return (
              <KartuOpsi key={u.id} value={u.id} disabled={unitTerkunci && u.id !== form.unit}>
                <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-md [&_svg]:size-4", u.ikon)}>
                  <Ikon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-slate-900">{u.label}</span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{u.sub}</span>
                </span>
                <TandaPilih />
              </KartuOpsi>
            );
          })}
        </GrupKartu>
      </Bagian>

      <Bagian id={`${b}-h-waktu`} ikon={CalendarClock} judul="Waktu & cara masuk">
        <div className="grid gap-3 @lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-[11px] font-medium text-slate-600">Tanggal pelayanan</p>
            <p className="flex h-9 items-center gap-2 rounded-lg bg-slate-50 px-3 text-sm text-slate-700 ring-1 ring-slate-200/70 ring-inset tabular-nums">
              <Lock aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
              {fmtTanggalPanjang(form.tanggal)}
            </p>
            <p className="text-[11px] text-muted-foreground">Hari ini — SEP tidak boleh mundur tanggal.</p>
          </div>
          <InputDiketik
            id={`${b}-jam`}
            label="Jam kedatangan"
            wajib
            galatLuar={galat.jam}
            value={form.jam}
            onChange={(v) => ubah({ jam: v })}
            urai={uraiJam}
            keTeks={(v) => v}
            placeholder="hh:mm"
            contoh="Ketik 24 jam, contoh 08:30"
            pratinjau={(v) => `Pukul ${v}`}
            pintasan={[{ label: "Sekarang", nilai: () => sekarang().hm }]}
            lebar="sm:w-24"
          />
        </div>
        <PilihanRadio
          id={`${b}-caraMasuk`}
          label="Cara masuk"
          opsi={CARA_MASUK[form.unit]}
          value={form.caraMasuk}
          onChange={(v) => ubah({ caraMasuk: v })}
        />
      </Bagian>

      {form.unit === "IGD" && <DetailIgd {...props} />}
      {form.unit === "Rawat Jalan" && <DetailRawatJalan {...props} />}
      {form.unit === "Rawat Inap" && <DetailRawatInap {...props} />}

      <Bagian id={`${b}-h-keluhan`} ikon={MessageSquareText} judul="Keluhan utama" ket="Opsional — membantu triase & dokter pemeriksa.">
        <Medan
          id={`${b}-keluhan`}
          label="Keluhan"
          hint={
            <span className={cn("tabular-nums", form.keluhan.length > MAKS_KELUHAN - 50 && "font-medium text-amber-800")}>
              {form.keluhan.length}/{MAKS_KELUHAN} karakter
            </span>
          }
        >
          {(desc) => (
            <Textarea
              id={`${b}-keluhan`}
              name="keluhan"
              value={form.keluhan}
              onChange={(e) => ubah({ keluhan: e.target.value })}
              maxLength={MAKS_KELUHAN}
              placeholder="Mis. demam 3 hari, nyeri ulu hati"
              aria-describedby={desc}
              className="min-h-16 rounded-lg border-0 bg-slate-100 text-base shadow-none focus-visible:bg-white focus-visible:ring-ring/40 md:text-sm"
            />
          )}
        </Medan>
      </Bagian>
    </div>
  );
}
