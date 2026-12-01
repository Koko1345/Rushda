import type { Metadata } from "next";
import { createSectionAction } from "@/app/actions/structure";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { requirePageRole } from "@/server/auth/page";
import { listSectionsForAdmin } from "@/server/services/structure";
import { SectionForm } from "../../section-form";

export async function generateMetadata(): Promise<Metadata> {
  await requirePageRole(["ADMIN"]);
  return { title: "Neuer Bereich – Rushda" };
}

export default async function NewSectionPage() {
  const admin = await requirePageRole(["ADMIN"]);
  const parents = (await listSectionsForAdmin(admin)).filter(
    (section) => section.parentId === null,
  );
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Breadcrumbs
        items={[
          { label: "Verwaltung", href: "/verwaltung" },
          { label: "Neuer Bereich", href: "/verwaltung/bereiche/neu" },
        ]}
      />
      <h1 className="font-display text-3xl font-medium tracking-tight text-ink">
        Neuer Bereich
      </h1>
      <SectionForm
        action={createSectionAction}
        parents={parents}
        submitLabel="Anlegen"
      />
    </div>
  );
}
