// Bagian instrumentation yang HANYA jalan di runtime Node.js — dimuat instrumentation.ts lewat `import()` di
// dalam cabang `NEXT_RUNTIME === "nodejs"`, jadi bundel Edge tidak pernah menelusuri berkas ini (Prisma/`node:*`).
// Modul layanan tetap dimuat malas (hanya bila runner-nya aktif) seperti sebelumnya.
// Runner outbox SatuSehat (FH3): AKTIF hanya bila SATUSEHAT_OUTBOX_INTERVAL_MS > 0 (default mati —
// job tetap tercatat di fhir.sync_log dan bisa dikirim manual via POST /api/v1/fhir/outbox/run).
// Runner antrean kirim E-Klaim (EG-33): AKTIF bawaan tiap 60 dtk (EKLAIM_ANTREAN_INTERVAL_MS; 0 = mati,
// antrean hanya lewat POST /api/v1/eklaim/antrean/proses). Tanpa runner klaim gagal kirim diam di antrean.

import { rsTimeZone } from "@/lib/time/rsTime";

type Timer = ReturnType<typeof setInterval>;
const g = globalThis as unknown as {
  __ehisFhirOutboxTimer?: Timer;
  __ehisEklaimAntreanTimer?: Timer;
  __ehisAntreanTaskTimer?: Timer;
  __ehisAntreanTutupTimer?: Timer;
};
const TASK_ANTREAN_PER_PUTARAN = 50;

export async function mulai() {
  process.env.TZ = rsTimeZone();
  // SG-03: production selalu menegakkan auth (lib/auth/enforce.ts). Ingatkan bila flag tak eksplisit.
  if (process.env.NODE_ENV === "production" && process.env.AUTH_ENFORCE !== "true") {
    console.warn(
      '[auth] AUTH_ENFORCE bukan "true" di production — autentikasi TETAP ditegakkan. Set AUTH_ENFORCE=true agar konfigurasi eksplisit.',
    );
  }
  await mulaiRunnerEklaim();
  await mulaiOutboxFhir();
  await mulaiPengirimTaskAntrean();
  await mulaiPenutupAntrean();
}

function jalankanBerkala(nama: string, interval: number, kerja: () => Promise<unknown>): Timer {
  let berjalan = false;
  return setInterval(async () => {
    if (berjalan) return;
    berjalan = true;
    try {
      await kerja();
    } catch (e) {
      console.error(`[${nama}] putaran gagal:`, (e as Error).message);
    } finally {
      berjalan = false;
    }
  }, interval);
}

async function mulaiPengirimTaskAntrean() {
  const { KIRIM_TASK, intervalMs } = await import("@/lib/antrean/aturan/interval");
  const interval = intervalMs(process.env.ANTREAN_TASK_INTERVAL_MS, KIRIM_TASK);
  if (interval <= 0 || g.__ehisAntreanTaskTimer) return;

  const { prosesJatuhTempo } = await import("@/lib/services/antrean/taskKirimService");
  g.__ehisAntreanTaskTimer = jalankanBerkala("antrean-task", interval, () =>
    prosesJatuhTempo(TASK_ANTREAN_PER_PUTARAN),
  );
}

async function mulaiPenutupAntrean() {
  const { TUTUP_ANTREAN, intervalMs } = await import("@/lib/antrean/aturan/interval");
  const interval = intervalMs(process.env.ANTREAN_TUTUP_INTERVAL_MS, TUTUP_ANTREAN);
  if (interval <= 0 || g.__ehisAntreanTutupTimer) return;

  g.__ehisAntreanTutupTimer = jalankanBerkala("antrean-tutup", interval, async () => {
    const { penutupanService } = await import("@/lib/services/antrean/penutupanService");
    await penutupanService.tutupTertinggal();
  });
}

async function mulaiRunnerEklaim() {
  const { intervalAntreanMs } = await import("@/lib/services/eklaim/antreanKebijakan");
  const interval = intervalAntreanMs();
  if (interval <= 0 || g.__ehisEklaimAntreanTimer) return; // HMR dev: jangan dobel

  const { prosesJatuhTempo } = await import("@/lib/services/eklaim/antreanKirimService");
  g.__ehisEklaimAntreanTimer = setInterval(() => {
    prosesJatuhTempo(20).catch((e) => console.error("[eklaim-antrean] tick gagal:", (e as Error).message));
  }, interval);
}

async function mulaiOutboxFhir() {
  const interval = Number(process.env.SATUSEHAT_OUTBOX_INTERVAL_MS ?? 0);
  if (!Number.isFinite(interval) || interval <= 0 || g.__ehisFhirOutboxTimer) return; // HMR dev: jangan dobel

  const { processDue } = await import("@/lib/services/fhir/outboxWorker");
  g.__ehisFhirOutboxTimer = setInterval(() => {
    processDue(10).catch((e) => console.error("[fhir-outbox] tick gagal:", (e as Error).message));
  }, Math.max(5_000, interval));
}
