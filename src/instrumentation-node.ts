// Bagian instrumentation KHUSUS runtime Node.js — hanya dimuat dari `register()` di dalam blok
// `process.env.NEXT_RUNTIME === "nodejs"` (src/instrumentation.ts). Dipisah agar bundel Edge tidak menelusuri
// rantai Prisma/`node:*` (runner antrean E-Klaim, outbox SatuSehat).
//
// Runner outbox SatuSehat (FH3): AKTIF hanya bila SATUSEHAT_OUTBOX_INTERVAL_MS > 0 (default mati —
// job tetap tercatat di fhir.sync_log dan bisa dikirim manual via POST /api/v1/fhir/outbox/run).
// Runner antrean kirim E-Klaim (EG-33): AKTIF bawaan tiap 60 dtk (EKLAIM_ANTREAN_INTERVAL_MS; 0 = mati,
// antrean hanya lewat POST /api/v1/eklaim/antrean/proses). Tanpa runner klaim gagal kirim diam di antrean.

export async function mulaiNode() {
  // SG-03: production selalu menegakkan auth (lib/auth/enforce.ts). Ingatkan bila flag tak eksplisit.
  if (process.env.NODE_ENV === "production" && process.env.AUTH_ENFORCE !== "true") {
    console.warn(
      '[auth] AUTH_ENFORCE bukan "true" di production — autentikasi TETAP ditegakkan. Set AUTH_ENFORCE=true agar konfigurasi eksplisit.',
    );
  }

  await mulaiRunnerEklaim();
  await mulaiRunnerFhir();
}

async function mulaiRunnerEklaim() {
  const { intervalAntreanMs } = await import("@/lib/services/eklaim/antreanKebijakan");
  const interval = intervalAntreanMs();
  if (interval <= 0) return;

  const g = globalThis as unknown as { __ehisEklaimAntreanTimer?: ReturnType<typeof setInterval> };
  if (g.__ehisEklaimAntreanTimer) return; // HMR dev: jangan dobel

  const { prosesJatuhTempo } = await import("@/lib/services/eklaim/antreanKirimService");
  g.__ehisEklaimAntreanTimer = setInterval(() => {
    prosesJatuhTempo(20).catch((e) => console.error("[eklaim-antrean] tick gagal:", (e as Error).message));
  }, interval);
}

async function mulaiRunnerFhir() {
  const interval = Number(process.env.SATUSEHAT_OUTBOX_INTERVAL_MS ?? 0);
  if (!Number.isFinite(interval) || interval <= 0) return;

  const g = globalThis as unknown as { __ehisFhirOutboxTimer?: ReturnType<typeof setInterval> };
  if (g.__ehisFhirOutboxTimer) return; // HMR dev: jangan dobel

  const { processDue } = await import("@/lib/services/fhir/outboxWorker");
  g.__ehisFhirOutboxTimer = setInterval(() => {
    processDue(10).catch((e) => console.error("[fhir-outbox] tick gagal:", (e as Error).message));
  }, Math.max(5_000, interval));
}
