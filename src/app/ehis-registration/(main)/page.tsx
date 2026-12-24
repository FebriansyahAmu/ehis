import type { Metadata } from "next";
import { Suspense } from "react";
import RegistrationBerandaPage from "@/components/registration/beranda/RegistrationBerandaPage";

export const metadata: Metadata = { title: "Beranda — Registrasi" };

export default function EhisRegistrationPage() {
  return (
    <Suspense>
      <RegistrationBerandaPage />
    </Suspense>
  );
}
