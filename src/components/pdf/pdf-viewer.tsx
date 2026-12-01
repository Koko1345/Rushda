"use client";

import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";

// PDF-Ansicht "wie Papier": Jede Seite wird mit pdf.js (der PDF-Bibliothek von
// Mozilla/Firefox) als weißes Blatt auf einen <canvas> gezeichnet.
// Vorteile gegenüber dem eingebauten Betrachter des Browsers: überall gleich –
// auch auf Android-Chrome, das PDFs sonst gar nicht in der Seite anzeigt – und
// passend zur Gestaltung der Seite.
// Seiten werden erst gezeichnet, wenn sie ins Bild kommen (spart Zeit und
// Speicher bei langen PDFs). Doku: https://mozilla.github.io/pdf.js/

type Status = "loading" | "ready" | "error";

const zoomSteps = [1, 1.25, 1.5, 2] as const;
/** Höchste Auflösung pro CSS-Pixel – schärfer bringt kaum etwas, kostet aber viel Speicher. */
const maxPixelRatio = 2;

/** pdf.js nur im Browser und erst bei Bedarf laden (gut 1 MB). */
async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  // Der "Worker" zerlegt das PDF in einem eigenen Thread – die Seite bleibt flüssig.
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();
  return pdfjs;
}

export function PdfViewer({
  url,
  title,
  fallback,
}: {
  url: string;
  title: string;
  /** Wird gezeigt, wenn das PDF nicht geladen werden kann. */
  fallback: ReactNode;
}) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [ratio, setRatio] = useState(1.414); // Höhe/Breite, anfangs A4
  const [zoom, setZoom] = useState(0);
  const [width, setWidth] = useState(0);
  const [current, setCurrent] = useState(1);
  const scrollRef = useRef<HTMLDivElement>(null);

  // PDF laden.
  useEffect(() => {
    let cancelled = false;
    let destroy: (() => Promise<void>) | undefined;
    loadPdfJs()
      .then((pdfjs) => {
        const task = pdfjs.getDocument({ url });
        // Beim Verlassen der Seite alles freigeben (Worker, Speicher).
        destroy = () => task.destroy();
        return task.promise;
      })
      .then(async (pdf) => {
        if (cancelled) return;
        const first = await pdf.getPage(1);
        const viewport = first.getViewport({ scale: 1 });
        setRatio(viewport.height / viewport.width);
        setDoc(pdf);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
      void destroy?.();
    };
  }, [url]);

  // Verfügbare Breite messen (ändert sich z. B. beim Drehen des Handys).
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [status]);

  if (status === "error") {
    return <>{fallback}</>;
  }

  const pageWidth = Math.max(0, Math.floor(width - 32) * zoomSteps[zoom]!);
  const pageCount = doc?.numPages ?? 0;

  return (
    <div
      className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-muted"
      data-pdf-status={status}
      data-pdf-pages={pageCount}
    >
      <div className="flex items-center gap-2 border-b border-line bg-surface px-3 py-2 text-sm text-ink-muted">
        <Icon name="file" className="h-4 w-4 text-accent" />
        <span aria-live="polite" className="me-auto tabular-nums">
          {status === "loading"
            ? "PDF wird geladen …"
            : `Seite ${current} von ${pageCount}`}
        </span>
        <ZoomButton
          label="Verkleinern"
          disabled={zoom === 0}
          onClick={() => setZoom((z) => Math.max(0, z - 1))}
        >
          −
        </ZoomButton>
        <span className="w-12 text-center tabular-nums">
          {Math.round(zoomSteps[zoom]! * 100)} %
        </span>
        <ZoomButton
          label="Vergrößern"
          disabled={zoom === zoomSteps.length - 1}
          onClick={() => setZoom((z) => Math.min(zoomSteps.length - 1, z + 1))}
        >
          +
        </ZoomButton>
      </div>
      <div
        ref={scrollRef}
        role="document"
        aria-label={`PDF: ${title}`}
        className="max-h-[80vh] overflow-auto"
      >
        <div className="flex w-max min-w-full flex-col items-center gap-4 p-4">
          {status === "loading" && pageWidth > 0 && (
            <div
              className="skeleton rounded-sm"
              style={{ width: pageWidth, height: pageWidth * ratio }}
            />
          )}
          {doc &&
            pageWidth > 0 &&
            Array.from({ length: pageCount }, (_, index) => (
              <PdfPage
                key={index}
                doc={doc}
                pageNumber={index + 1}
                width={pageWidth}
                ratio={ratio}
                root={scrollRef}
                onVisible={setCurrent}
              />
            ))}
        </div>
      </div>
    </div>
  );
}

function ZoomButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="h-8 w-8 rounded-lg text-base text-ink transition hover:bg-surface-muted disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Eine Seite als Blatt. Wird erst gezeichnet, wenn sie in die Nähe kommt. */
function PdfPage({
  doc,
  pageNumber,
  width,
  ratio,
  root,
  onVisible,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  ratio: number;
  root: React.RefObject<HTMLDivElement | null>;
  onVisible: (page: number) => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(pageNumber <= 2);
  const [pageRatio, setPageRatio] = useState(ratio);

  // Sichtbarkeit beobachten: "in der Nähe" → zeichnen; "zur Hälfte sichtbar" →
  // aktuelle Seitenzahl.
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    const nearObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setNear(true);
      },
      { root: root.current, rootMargin: "600px 0px" },
    );
    const currentObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onVisible(pageNumber);
      },
      { root: root.current, threshold: 0.5 },
    );
    nearObserver.observe(sheet);
    currentObserver.observe(sheet);
    return () => {
      nearObserver.disconnect();
      currentObserver.disconnect();
    };
  }, [root, pageNumber, onVisible]);

  // Zeichnen (und neu zeichnen, wenn sich die Breite ändert).
  useEffect(() => {
    if (!near) return;
    let task: RenderTask | null = null;
    let cancelled = false;
    void (async () => {
      const page = await doc.getPage(pageNumber);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      setPageRatio(base.height / base.width);
      const pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
      const viewport = page.getViewport({
        scale: (width / base.width) * pixelRatio,
      });
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = page.render({ canvas, viewport });
      await task.promise.catch(() => {
        // abgebrochen (z. B. Zoom geändert) – kein Fehler
      });
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [near, doc, pageNumber, width]);

  return (
    <div
      ref={sheetRef}
      className="bg-paper shadow-lift ring-1 ring-line"
      style={{ width, height: width * pageRatio }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Seite ${pageNumber}`}
        className="block h-full w-full"
      />
    </div>
  );
}
