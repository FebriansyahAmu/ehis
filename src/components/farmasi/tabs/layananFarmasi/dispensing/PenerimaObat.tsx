import { useCallback } from "react";
import { HandHelping } from "lucide-react";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { KonfirmasiPetugasKedua } from "@/components/shared/petugas/KonfirmasiPetugasKedua";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { konfirmasiPenerimaResep, listPenerimaResep } from "@/lib/api/resep/resep";
import { LABEL_PENERIMA } from "@/lib/resep/penerima";
import type { BuktiPetugasDTO } from "@/lib/schemas/petugas/petugasPilihan";
import { cn } from "@/lib/ui/utils";
import type { FarmasiOrder } from "@/components/farmasi/farmasiShared";
import { Bagian } from "../layananShared";
import type { galatPenerima, IsianPenerima, MedanPenerima } from "./isianSerah";

const HUBUNGAN = ["Suami", "Istri", "Anak", "Orang tua", "Saudara", "Pengantar"];

export const idPenerima = (prefix: string, medan: MedanPenerima) => `${prefix}-penerima-${medan}`;

export function PenerimaObat({ prefix, order, nilai, onUbah, galat, bukti, onBukti }: {
  prefix: string;
  order: FarmasiOrder;
  nilai: IsianPenerima;
  onUbah: (isi: Partial<IsianPenerima>) => void;
  galat: ReturnType<typeof galatPenerima>;
  bukti: BuktiPetugasDTO | null;
  onBukti: (bukti: BuktiPetugasDTO | null) => void;
}) {
  const ambil = useCallback((signal: AbortSignal) => listPenerimaResep(order.id, signal), [order.id]);
  const pesan = (medan: MedanPenerima) => (galat?.medan === medan ? galat.pesan : null);

  return (
    <Bagian id={`${prefix}-penerima`} ikon={HandHelping} judul="Penerima obat" keterangan="Orang yang menerima obat dari Anda sekarang.">
      <div className="grid gap-3">
        {order.jenisPenerima.length > 1 && (
          <div id={idPenerima(prefix, "jenis")}>
            <PilihanIsian
              judul="Diterima oleh"
              opsi={order.jenisPenerima.map((jenis) => ({ nilai: jenis, label: LABEL_PENERIMA[jenis] }))}
              nilai={nilai.jenis}
              onUbah={(jenis) => onUbah({ jenis })}
              galat={pesan("jenis")}
              kolom="grid-cols-1 @xl:grid-cols-3"
            />
          </div>
        )}
        {nilai.jenis === "Petugas" && (
          <KonfirmasiPetugasKedua
            id={idPenerima(prefix, "petugas")}
            label="Petugas ruangan yang menerima"
            ket={order.kondisi?.ruangan ? `Petugas ${order.kondisi.ruangan} tampil paling atas` : "Pilih dari data pegawai"}
            kosong="Belum ada petugas ruangan yang terdaftar aktif"
            galat={pesan("petugas")}
            ambil={ambil}
            konfirmasi={(input) => konfirmasiPenerimaResep(order.id, input)}
            bukti={bukti}
            onBukti={onBukti}
          />
        )}
        {nilai.jenis === "Keluarga" && (
          <div className="grid gap-3 @xl:grid-cols-2">
            <Medan id={idPenerima(prefix, "nama")} label="Nama penerima" galat={pesan("nama")}>
              {(atribut) => (
                <Input {...atribut} value={nilai.nama} maxLength={120} autoComplete="off" onChange={(e) => onUbah({ nama: e.target.value })} className="h-8 text-xs md:text-xs" />
              )}
            </Medan>
            <Medan id={idPenerima(prefix, "hubungan")} label="Hubungan dengan pasien" galat={pesan("hubungan")}>
              {(atribut) => (
                <div className="space-y-1.5">
                  <Input {...atribut} value={nilai.hubungan} maxLength={60} autoComplete="off" onChange={(e) => onUbah({ hubungan: e.target.value })} className="h-8 text-xs md:text-xs" />
                  <div className="flex flex-wrap gap-1">
                    {HUBUNGAN.map((h) => (
                      <Button
                        key={h}
                        type="button"
                        size="xs"
                        variant="outline"
                        aria-pressed={nilai.hubungan === h}
                        onClick={() => onUbah({ hubungan: h })}
                        className={cn(SENTUH, "bg-white text-[11px] font-normal aria-pressed:border-emerald-600 aria-pressed:bg-emerald-50 aria-pressed:text-emerald-900")}
                      >
                        {h}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </Medan>
          </div>
        )}
        {nilai.jenis === "Pasien" && (
          <p className="text-xs text-slate-700">Diserahkan langsung ke <span className="font-semibold text-slate-900">{order.namaPasien}</span>. Cocokkan nama dan tanggal lahirnya.</p>
        )}
      </div>
    </Bagian>
  );
}
