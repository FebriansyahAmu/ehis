"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { LayarMemuat } from "@/components/layout/LayarMemuat";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { useAksi } from "@/hooks/useAksi";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { useTabUrl } from "@/hooks/useParamUrl";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import {
  finalizeInvoice, getInvoiceState, removeItemAdjustment, reopenInvoice, setInvoiceAdjustment, setItemAdjustment,
  type InvoiceStateDTO,
} from "@/lib/api/billing/invoice";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { useRecordVersion } from "@/lib/realtime/recordBus";
import InvoiceFinalizeBar from "./InvoiceFinalizeBar";
import type { ChargeItem } from "./invoiceShared";
import { invoiceStateToDetail } from "./invoiceStateMap";
import InvoiceTabs, { type InvoiceTabKey } from "./InvoiceTabs";
import AdjustmentModal from "./modals/AdjustmentModal";
import InvoicePrintModal from "./modals/InvoicePrintModal";
import ItemAdjustModal from "./modals/ItemAdjustModal";
import PatientBannerBilling from "./PatientBannerBilling";
import type { ChargeAction } from "./tabs/ChargeRow";
import KlaimStatusTab from "./tabs/KlaimStatusTab";
import KunjunganPembayaranReadonly from "./tabs/KunjunganPembayaranReadonly";
import RincianChargeTab from "./tabs/RincianChargeTab";
import RiwayatTagihan from "./tabs/RiwayatTagihan";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TAB_RINCIAN: readonly InvoiceTabKey[] = ["rincian", "pembayaran", "klaim", "riwayat"];
const INGATAN_RINCIAN = makeIngatan<InvoiceStateDTO>({ maks: 8 });

const noop = () => {};

interface PenyesuaianBaris {
  mode: "diskon" | "void";
  item: ChargeItem;
}

export default function KunjunganInvoiceDetail({ kunjunganId }: { kunjunganId: string }) {
  if (!UUID_RE.test(kunjunganId)) {
    return <BelumTersedia pesan="Rincian tagihan hanya ada untuk kunjungan yang tersimpan, bukan pasien contoh." />;
  }
  return <MuatRincian key={kunjunganId} kunjunganId={kunjunganId} />;
}

function MuatRincian({ kunjunganId }: { kunjunganId: string }) {
  const ambil = useCallback((signal: AbortSignal) => getInvoiceState(kunjunganId, signal), [kunjunganId]);
  const { data, galat, muat, ganti } = useMuatIngat(INGATAN_RINCIAN, kunjunganId, ambil);
  useSaatBerubah(useRecordVersion(kunjunganId, "order"), muat);

  if (data) return <Rincian kunjunganId={kunjunganId} tagihan={data} galat={galat} muat={muat} ganti={ganti} />;
  if (galat) return <BelumTersedia pesan={galat} onUlang={() => void muat()} />;
  return <LayarMemuat label="Memuat tagihan" />;
}

interface RincianProps {
  kunjunganId: string;
  tagihan: InvoiceStateDTO;
  galat: string | null;
  muat: () => Promise<void>;
  ganti: (tagihan: InvoiceStateDTO) => void;
}

function Rincian({ kunjunganId, tagihan, galat, muat, ganti }: RincianProps) {
  const router = useRouter();
  const bolehUbah = useCan()("billing.invoice", "update");
  const [tab, gantiTab] = useTabUrl(TAB_RINCIAN);
  const [cetak, setCetak] = useState(false);
  const [penyesuaian, setPenyesuaian] = useState(false);
  const [baris, setBaris] = useState<PenyesuaianBaris | null>(null);
  const finalisasi = useAksi();
  const aksiPenyesuaian = useAksi();
  const aksiBaris = useAksi();
  const pemulihan = useAksi();
  const detail = useMemo(() => invoiceStateToDetail(tagihan), [tagihan]);

  const bisaDisesuaikan = bolehUbah && tagihan.lifecycle === "Draft";
  const expectedVersion = tagihan.version;

  async function ubah({ jalankan }: ReturnType<typeof useAksi>, kirim: () => Promise<InvoiceStateDTO>): Promise<boolean> {
    const berhasil = await jalankan(async () => ganti(await kirim()));
    if (!berhasil) void muat();
    return berhasil;
  }

  function bukaPenyesuaian() {
    aksiPenyesuaian.lupakanGalat();
    setPenyesuaian(true);
  }

  function aksiCharge(aksi: ChargeAction, item: ChargeItem) {
    if (aksi === "unvoid") void ubah(pemulihan, () => removeItemAdjustment(kunjunganId, item.sourceRef));
    if (aksi !== "diskon" && aksi !== "void") return;
    aksiBaris.lupakanGalat();
    setBaris({ mode: aksi, item });
  }

  async function ubahBaris(kirim: () => Promise<InvoiceStateDTO>) {
    if (await ubah(aksiBaris, kirim)) setBaris(null);
  }

  return (
    <div data-accent="amber" className="flex h-full min-h-0 flex-col bg-slate-50/60">
      <PatientBannerBilling detail={detail} onPrint={() => setCetak(true)} />

      <InvoiceFinalizeBar
        lifecycle={tagihan.lifecycle}
        finalizedAt={tagihan.finalizedAt}
        finalizedBy={tagihan.finalizedBy}
        untariffedCount={tagihan.untariffedCount}
        subtotal={tagihan.subtotal}
        canManage={bolehUbah}
        busy={finalisasi.memproses}
        errorMsg={finalisasi.galat}
        onFinalize={(force) => void ubah(finalisasi, () => finalizeInvoice(kunjunganId, { force, expectedVersion }))}
        onReopen={(alasan) => void ubah(finalisasi, () => reopenInvoice(kunjunganId, { alasan, expectedVersion }))}
      />

      <InvoiceTabs detail={detail} active={tab} onChange={gantiTab} itemCount={detail.items.length} />

      {galat && (
        <GalatSederhana
          judul="Tagihan belum terbaru"
          pesan={galat}
          onUlang={() => void muat()}
          className="mx-5 mt-4"
        />
      )}
      {pemulihan.galat && (
        <GalatSederhana judul="Item belum dipulihkan" pesan={pemulihan.galat} className="mx-5 mt-4" />
      )}

      <div className="min-h-0 flex-1 overflow-hidden">
        {tab === "rincian" && (
          <RincianChargeTab
            detail={detail}
            onAddItem={noop}
            onItemAction={aksiCharge}
            onApplyDiskonInvoice={noop}
            readOnly
            allowItemAdjust={bisaDisesuaikan}
            onAdjust={bisaDisesuaikan ? bukaPenyesuaian : undefined}
          />
        )}
        {tab === "pembayaran" && (
          <KunjunganPembayaranReadonly
            kunjunganId={kunjunganId}
            grand={tagihan.grandTotal}
            dibayar={tagihan.dibayar}
            sisa={tagihan.sisa}
            status={tagihan.status}
            payments={detail.payments}
            koreksi={tagihan.koreksi}
            lebihBayar={tagihan.lebihBayar}
            onChanged={() => void muat()}
          />
        )}
        {tab === "klaim" && <KlaimStatusTab detail={detail} onOpenEklaim={(href) => router.push(href)} />}
        {tab === "riwayat" && <RiwayatTagihan kunjunganId={kunjunganId} detail={detail} tagihan={tagihan} />}
      </div>

      <InvoicePrintModal open={cetak} detail={detail} onClose={() => setCetak(false)} />

      <AdjustmentModal
        open={penyesuaian}
        subtotal={tagihan.subtotal}
        current={{ diskonInvoice: tagihan.diskonInvoice, materai: tagihan.materai, ppnPct: tagihan.ppnPct }}
        busy={aksiPenyesuaian.memproses}
        error={aksiPenyesuaian.galat}
        onClose={() => setPenyesuaian(false)}
        onSubmit={async (input) => {
          if (await ubah(aksiPenyesuaian, () => setInvoiceAdjustment(kunjunganId, { ...input, expectedVersion }))) {
            setPenyesuaian(false);
          }
        }}
      />

      <ItemAdjustModal
        open={baris !== null}
        mode={baris?.mode ?? "diskon"}
        item={baris?.item ?? null}
        busy={aksiBaris.memproses}
        error={aksiBaris.galat}
        onClose={() => setBaris(null)}
        onSubmit={(isian) =>
          baris && void ubahBaris(() => setItemAdjustment(kunjunganId, { sourceRef: baris.item.sourceRef, ...isian }))
        }
        onRemove={() => baris && void ubahBaris(() => removeItemAdjustment(kunjunganId, baris.item.sourceRef))}
      />
    </div>
  );
}

function BelumTersedia({ pesan, onUlang }: { pesan: string; onUlang?: () => void }) {
  return (
    <div className="mx-auto mt-16 w-full max-w-md space-y-3 px-6">
      <GalatSederhana judul="Tagihan belum bisa ditampilkan" pesan={pesan} onUlang={onUlang} />
      <Button variant="outline" size="xs" asChild>
        <Link href="/ehis-billing/tagihan">
          <ArrowLeft aria-hidden="true" /> Kembali ke daftar tagihan
        </Link>
      </Button>
    </div>
  );
}
