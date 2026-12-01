import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { getPageUser } from "@/server/auth/page";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Registrieren – Rushda" };

export default async function SignUpPage() {
  if (await getPageUser()) {
    redirect("/profil");
  }
  return (
    <AuthCard
      title="Registrieren"
      subtitle="Kostenlos – alle Lektionen, Übungen und dein Lernfortschritt."
      footer={
        <>
          Schon ein Konto?{" "}
          <Link href="/anmelden" className="link">
            Anmelden
          </Link>
        </>
      }
    >
      <SignUpForm />
    </AuthCard>
  );
}
