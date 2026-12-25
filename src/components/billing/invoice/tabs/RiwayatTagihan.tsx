"use client";

import { useCallback } from "react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useMuat } from "@/hooks/useMuat";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { listBillingAudit, type InvoiceStateDTO } from "@/lib/api/billing/invoice";
import type { AuditActionKind, AuditEvent } from "@/lib/billing/auditTrail";
import type { InvoiceDetail } from "../invoiceShared";
import RiwayatAuditTab from "./RiwayatAuditTab";

interface Props {
  kunjunganId: string;
  detail: InvoiceDetail;
  tagihan: InvoiceStateDTO;
}

export default function RiwayatTagihan({ kunjunganId, detail, tagihan }: Props) {
  const ambil = useCallback(
    async (signal: AbortSignal): Promise<AuditEvent[]> => {
      const baris = await listBillingAudit(kunjunganId, signal);
      return baris.map((b) => ({ ...b, action: b.action as AuditActionKind }));
    },
    [kunjunganId],
  );
  const { data, galat, memuat, muat } = useMuat(ambil);
  useSaatBerubah(tagihan, muat);

  if (galat && !data) {
    return (
      <div className="p-5">
        <GalatSederhana judul="Riwayat belum bisa dimuat" pesan={galat} onUlang={() => void muat()} />
      </div>
    );
  }
  return <RiwayatAuditTab detail={detail} events={data ?? []} loading={memuat} />;
}
