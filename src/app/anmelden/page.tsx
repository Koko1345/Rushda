import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { getPageUser } from "@/server/auth/page";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Anmelden – Rushda" };

export default async function SignInPage() {
  if (await getPageUser()) {
    redirect("/profil");
  }
  return (
    <AuthCard
      title="Anmelden"
      subtitle="Schön, dass du wieder da bist."
      footer={
        <>
          Noch kein Konto?{" "}
          <Link href="/registrieren" className="link">
            Registrieren
          </Link>
        </>
      }
    >
      <SignInForm />
    </AuthCard>
  );
}
