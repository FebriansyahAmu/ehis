// Next.js instrumentation — dijalankan sekali saat server start, dan DIBUNDEL untuk runtime Node.js & Edge.
// Semua kode yang menyentuh Prisma/`node:*` ada di ./instrumentation-node dan HANYA diimpor di dalam blok
// `NEXT_RUNTIME === "nodejs"` — pola yang dikenali bundler sehingga bundel Edge tidak menelusurinya.
// Jangan menaruh import() modul server di fungsi lain berkas ini (fungsi terpisah tetap ikut dibundel Edge).

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { mulaiNode } = await import("./instrumentation-node");
    await mulaiNode();
  }
}
