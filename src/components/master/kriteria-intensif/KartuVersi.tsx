import { BadgeCheck, FilePenLine, History, Trash2 } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { LencanaKriteria } from "@/components/intensif/kriteria/kriteriaUi";
import { IkonKelas } from "@/components/shared/bed/KelasChip";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { useAksi } from "@/hooks/useAksi";
import { bedaVersi } from "@/lib/intensif/kriteria/kriteria";
import { LABEL_KELAS } from "@/lib/ruangan/jenisRuangan";
import type { KriteriaIntensifDTO, KriteriaJenisDTO, StatusKriteria } from "@/lib/schemas/master/kriteriaIntensif";
import { tanggalKalender, waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

interface Props {
  tampil: KriteriaIntensifDTO;
  kriteria: KriteriaJenisDTO;
  izin: { buat: boolean; ubah: boolean; hapus: boolean };
  onLihat: (status: StatusKriteria) => void;
  onUbah: () => Promise<void>;
  onBerlakukan: () => void;
  onHapusDraf: () => void;
  onRiwayat: () => void;
}

function keterangan({ status, pengesahan }: KriteriaIntensifDTO, berlaku: KriteriaIntensifDTO | null): string {
  if (status !== "Draf") return pengesahan ? `SK ${pengesahan.nomorSk}, ${tanggalKalender(pengesahan.tanggalSk)}. Disusun ${pengesahan.penyusun}.` : "";
  if (berlaku?.pengesahan) return `Belum dipakai. Rekam medis masih memakai versi ${berlaku.pengesahan.versi}.`;
  return "Dipakai untuk uji coba di rekam medis, dan belum menahan pasien.";
}

export function KartuVersi({ tampil, kriteria: { jenis, draf, berlaku, lama }, izin, onLihat, onUbah, onBerlakukan, onHapusDraf, onRiwayat }: Props) {
  const { memproses, galat, jalankan } = useAksi();
  const melihatDraf = tampil.status === "Draf";
  const beda = melihatDraf && berlaku ? bedaVersi(berlaku, tampil) : null;

  return (
    <Card className={cn(KARTU, "gap-3 p-4")}>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <IkonKelas kelas={jenis} className="size-8 rounded-lg [&>svg]:size-4" />
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-1.5">
            <h2 className="text-sm font-semibold">{LABEL_KELAS[jenis]}</h2>
            <LencanaKriteria status={tampil.status} versi={tampil.pengesahan?.versi ?? null} />
          </div>
          <p className="mt-0.5 text-xs/relaxed text-slate-700">{keterangan(tampil, berlaku)}</p>
          <p className="text-[11px]/relaxed text-muted-foreground">
            {tampil.pengesahan
              ? `Diberlakukan ${tampil.pengesahan.berlakuOleh}, ${waktuSingkat(tampil.pengesahan.berlakuAt)}`
              : `Terakhir diubah ${tampil.diubahOleh}, ${waktuSingkat(tampil.diubahAt)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {draf && berlaku && (
            <Segmen
              label="Versi yang ditampilkan"
              value={tampil.status}
              onChange={onLihat}
              opsi={[{ value: "Berlaku", label: "Berlaku", dot: "bg-emerald-500" }, { value: "Draf", label: "Draf", dot: "bg-amber-500" }]}
            />
          )}
          {lama.length > 0 && (
            <Button type="button" variant="ghost" size="xs" onClick={onRiwayat} className={SENTUH}>
              <History aria-hidden="true" /> Versi lama
            </Button>
          )}
          {melihatDraf && izin.hapus && (
            <Button type="button" variant="ghost" size="xs" onClick={onHapusDraf} className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")}>
              <Trash2 aria-hidden="true" /> Hapus draf
            </Button>
          )}
          {melihatDraf && izin.ubah && (
            <Button type="button" size="xs" onClick={onBerlakukan} className={cn(SENTUH, TOMBOL_UTAMA)}>
              <BadgeCheck aria-hidden="true" /> Berlakukan
            </Button>
          )}
          {!draf && izin.buat && (
            <Button type="button" variant="outline" size="xs" aria-disabled={memproses} onClick={() => void jalankan(onUbah)} className={SENTUH}>
              {memproses ? <Spinner aria-hidden="true" /> : <FilePenLine aria-hidden="true" />} Buat perubahan
            </Button>
          )}
        </div>
      </div>
      {beda && (
        <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          Dibanding versi {berlaku?.pengesahan?.versi}:
          <BadgeNada tone={beda.ditambah > 0 ? "emerald" : "slate"}>{beda.ditambah} ditambah</BadgeNada>
          <BadgeNada tone={beda.diubah > 0 ? "amber" : "slate"}>{beda.diubah} diubah</BadgeNada>
          <BadgeNada tone={beda.dihapus > 0 ? "rose" : "slate"}>{beda.dihapus} dihapus</BadgeNada>
        </p>
      )}
      <p role="alert" className="text-xs text-rose-700 empty:hidden">{galat}</p>
    </Card>
  );
}
