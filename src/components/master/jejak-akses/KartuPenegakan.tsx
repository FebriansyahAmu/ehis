import { useId, useState } from "react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useSession } from "@/contexts/SessionContext";
import { useMuat } from "@/hooks/useMuat";
import type { ModeAkses } from "@/lib/akses/darurat";
import { aturPenegakan, getPenegakan, type PenegakanDTO } from "@/lib/api/akses/akses";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { formatWaktu } from "./jejakAksesShared";
import type { Rentang } from "./TabelJejak";

const KET_MODE: Record<ModeAkses, string> = {
  catat: "Petugas masih bisa menulis di rekam medis pasien di luar areanya, dan aksesnya tercatat di daftar ini.",
  tegakkan: "Yang bisa menulis hanya petugas di area pasien, DPJP, dokter rawat bersama, dan dokter umum Rawat Inap untuk pasien intensif. Petugas lain memakai akses darurat.",
};

const ketPerubahan = (jumlah: number | null, hari: Rentang): string =>
  jumlah
    ? `${jumlah} petugas membuka pasien di luar areanya dalam ${hari} hari terakhir. Periksa dulu daftarnya, karena sesudah ini mereka tidak bisa menulis di sana tanpa akses darurat.`
    : "Petugas di luar area pasien tidak bisa menulis lagi tanpa akses darurat.";

function DialogMode({ mode, deskripsi, onUbah, onTutup }: { mode: ModeAkses; deskripsi: string; onUbah: (baru: PenegakanDTO) => void; onTutup: () => void }) {
  const menegakkan = mode === "tegakkan";
  return (
    <DialogAlasan
      judul={menegakkan ? "Tegakkan pembatasan akses?" : "Kembali ke catat saja?"}
      deskripsi={deskripsi}
      simpan={menegakkan ? "Tegakkan" : "Catat saja"}
      maks={300}
      onKirim={async (alasan) => {
        onUbah(await aturPenegakan({ mode, alasan }));
        toast.success(menegakkan ? "Pembatasan akses ditegakkan" : "Akses di luar area dicatat saja");
      }}
      onTutup={onTutup}
    />
  );
}

export function KartuPenegakan({ jumlahPetugas, hari }: { jumlahPetugas: number | null; hari: Rentang }) {
  const id = useId();
  const administrator = useSession().session?.isSuperuser ?? false;
  const [tuju, setTuju] = useState<ModeAkses | null>(null);
  const { data, galat, muat, ganti } = useMuat<PenegakanDTO>(getPenegakan);

  if (!data) return galat ? <GalatSederhana judul="Pembatasan akses belum bisa dimuat" pesan={galat} onUlang={() => void muat()} /> : <Skeleton className="h-20 rounded-lg" />;
  const { mode, alasan, oleh, sejak } = data;
  return (
    <Card className={cn(KARTU, "gap-1.5 rounded-lg p-4")}>
      <div className="flex items-center gap-3">
        <Label htmlFor={id} className="flex-1 text-xs font-semibold text-slate-900">Tegakkan pembatasan akses</Label>
        <span className="text-[11px] text-slate-600">{mode === "tegakkan" ? "Ditegakkan" : "Catat saja"}</span>
        <Switch
          id={id}
          aria-describedby={`${id}-ket`}
          checked={mode === "tegakkan"}
          disabled={!administrator}
          onCheckedChange={(nyala) => setTuju(nyala ? "tegakkan" : "catat")}
          className="data-[state=unchecked]:bg-slate-400"
        />
      </div>
      <div id={`${id}-ket`} className="max-w-3xl text-xs/relaxed text-slate-600">
        <p>{KET_MODE[mode]}</p>
        {sejak && <p className="tabular-nums">Diatur {formatWaktu(sejak)} oleh {oleh}{alasan && `: ${alasan}`}</p>}
        {!administrator && <p>Hanya administrator yang bisa mengubahnya.</p>}
      </div>
      {tuju && (
        <DialogMode
          mode={tuju}
          deskripsi={tuju === "tegakkan" ? ketPerubahan(jumlahPetugas, hari) : KET_MODE.catat}
          onUbah={ganti}
          onTutup={() => setTuju(null)}
        />
      )}
    </Card>
  );
}
