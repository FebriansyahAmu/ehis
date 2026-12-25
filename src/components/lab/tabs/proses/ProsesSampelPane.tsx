"use client";

// Tab "Penerimaan & hasil" — satu halaman berlangkah untuk pekerjaan analis (ATLM): 1) terima sampel
// → 2) isi hasil. Keduanya dikerjakan petugas yang sama secara berurutan, jadi tidak dipisah tab:
// identitas & daftar pemeriksaan tetap terlihat saat mengisi hasil. Validasi tetap tab terpisah
// (peran & kewenangan berbeda — dokter penanggung jawab Lab).
// Penugasan (SDM Assignment) ditegakkan server; di sini hanya untuk peringatan dini — superuser/akun
// global dilewati, tanpa sesi (dev) tidak diblok, peringatan muncul sesudah roster termuat.

import { useSession } from "@/contexts/SessionContext";
import { useLabRoster } from "../../useLabRoster";
import type { LabOrder } from "../../labShared";
import { LangkahPenerimaan } from "./LangkahPenerimaan";
import { LangkahHasil } from "./LangkahHasil";
import { RingkasanOrder } from "./RingkasanOrder";

export default function ProsesSampelPane({
  order, onStatusChange, onBukaValidasi,
}: {
  order: LabOrder;
  onStatusChange: () => Promise<void>;
  onBukaValidasi: () => void;
}) {
  const { session } = useSession();
  const { loading, isAssigned } = useLabRoster(order.id);
  const ditugaskan = loading || !session || session.isSuperuser || session.isGlobal || isAssigned(session.pegawaiId);
  const nama = session?.namaTampil ?? "";

  return (
    <div className="@container">
      <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_17rem]">
        <ol aria-label="Langkah proses sampel" className="flex min-w-0 flex-col gap-3">
          <LangkahPenerimaan order={order} penerima={nama} bolehTerima={ditugaskan} onDiterima={() => void onStatusChange()} />
          <LangkahHasil
            key={`${order.id}:${order.status}`}
            order={order}
            analis={nama}
            bolehSimpan={ditugaskan}
            onDisimpan={onStatusChange}
            onBukaValidasi={onBukaValidasi}
          />
        </ol>
        <RingkasanOrder order={order} />
      </div>
    </div>
  );
}
