// Next.js instrumentation — dijalankan sekali saat server start.
// Semua kode khusus Node (peringatan auth, runner antrean E-Klaim, outbox SatuSehat) ada di
// instrumentation-node.ts. Impor bersyarat ini = pola resmi Next.js: di bundel Edge `process.env.NEXT_RUNTIME`
// diganti konstanta sehingga cabang beserta impornya dibuang — Prisma/`node:*` tidak ikut ditelusuri ke
// "Edge Instrumentation". Jangan menaruh `import()` modul server di luar cabang ini (mis. di fungsi pembantu):
// penjaga early-return tidak membuat bundler membuang fungsi lain di berkas yang sama.

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { mulai } = await import("./instrumentation-node");
    await mulai();
  }
}
