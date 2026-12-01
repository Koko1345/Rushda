import { describe, expect, it, vi } from "vitest";
import {
  createTicket,
  type UploadTicket,
  verifyTicket,
} from "@/server/uploads/ticket";

vi.mock("@/server/env", () => ({
  env: { BETTER_AUTH_SECRET: "x".repeat(40) },
}));

const ticket: UploadTicket = {
  objectId: "00000000-0000-4000-8000-000000000001",
  target: {
    kind: "material",
    lessonId: "00000000-0000-4000-8000-000000000002",
  },
  userId: "user-1",
  mimeType: "application/pdf",
  size: 1234,
  filename: "skript.pdf",
  expiresAt: Date.now() + 60_000,
};

describe("Upload-Ticket", () => {
  it("lässt sich erstellen und wieder prüfen", () => {
    expect(verifyTicket(createTicket(ticket))).toEqual(ticket);
  });

  it("lehnt ein abgelaufenes Ticket ab", () => {
    const token = createTicket({ ...ticket, expiresAt: Date.now() - 1 });
    expect(verifyTicket(token)).toBeNull();
  });

  it("lehnt ein verändertes Ticket ab (z. B. andere Lektion oder Größe)", () => {
    const [, signature] = createTicket(ticket).split(".");
    const forged = Buffer.from(
      JSON.stringify({ ...ticket, size: 999_999_999 }),
    ).toString("base64url");
    expect(verifyTicket(`${forged}.${signature}`)).toBeNull();
  });

  it("lehnt ein umgebogenes Ziel ab (Lektionsdatei → Aussprache)", () => {
    const [, signature] = createTicket(ticket).split(".");
    const forged = Buffer.from(
      JSON.stringify({
        ...ticket,
        target: { kind: "pronunciation", text: "بَ" },
      }),
    ).toString("base64url");
    expect(verifyTicket(`${forged}.${signature}`)).toBeNull();
  });

  it("trägt ein Aussprache-Ziel unverändert durch", () => {
    const pronunciation: UploadTicket = {
      ...ticket,
      target: { kind: "pronunciation", text: "بَ" },
    };
    expect(verifyTicket(createTicket(pronunciation))).toEqual(pronunciation);
  });

  it("lehnt eine falsche Signatur ab", () => {
    const [payload] = createTicket(ticket).split(".");
    expect(verifyTicket(`${payload}.AAAA`)).toBeNull();
  });

  it.each(["", "kaputt", "a.b.c", "....", "%%%.%%%"])(
    "lehnt Unsinn %j ab, ohne abzustürzen",
    (token) => {
      expect(verifyTicket(token)).toBeNull();
    },
  );
});
