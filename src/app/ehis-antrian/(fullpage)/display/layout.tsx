import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Display antrean" };

export default function DisplayLayout({ children }: { children: ReactNode }) {
  // Layar ruang tunggu — full-screen, TANPA Navbar/Sidebar. Warna & tema (terang/gelap)
  // diatur DisplayScreen lewat token `--d-*`; ukuran di display.module.css.
  return <div className="min-h-dvh w-full">{children}</div>;
}
