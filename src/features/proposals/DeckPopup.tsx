import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Attachment } from "@/types/proposal";
import { ApiError, apiBlob, isServerFile } from "@/shared/api/api";
import Icon from "@/shared/ui/Icon";

/**
 * The submitted PDF over the page. Closing it, by Esc, the cross or a click
 * outside, is what marks it read.
 */
export default function DeckPopup({
  file,
  fallback,
  onClose,
}: {
  file: Attachment;
  /** Shown for a demo proposal, which has no document behind it. */
  fallback: string;
  onClose: () => void;
}) {
  const remote = isServerFile(file.url);
  const [url, setUrl] = useState<string | null>(remote ? null : (file.url ?? null));
  const [error, setError] = useState<string | null>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!remote || !file.url) return;
    let made: string | null = null;
    let live = true;
    apiBlob(file.url).then(
      (blob) => {
        if (!live) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      },
      (err: unknown) =>
        live && setError(err instanceof ApiError ? err.message : "The PDF did not open.")
    );
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [remote, file.url]);

  useEffect(() => {
    close.current?.focus();
  }, []);

  useEffect(() => {
    // Caught first, so Esc closes this and not the review panel under it.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[60] grid place-items-center p-4 sm:p-8">
      <div className="animate-fade absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={file.name}
        className="relative flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-card border border-line bg-surface shadow-2xl"
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-2.5">
          <Icon name="file" size={16} className="shrink-0 text-ink-4" />
          <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">{file.name}</p>
          <button
            ref={close}
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:bg-muted-soft"
          >
            <Icon name="x" size={17} />
          </button>
        </div>
        {url ? (
          <iframe src={url} title={file.name} className="min-h-0 w-full flex-1 bg-canvas" />
        ) : (
          <p className="scroll-quiet min-h-0 flex-1 overflow-y-auto whitespace-pre-line p-5 text-[14px] leading-relaxed text-ink-2">
            {error ?? (remote ? "Opening…" : fallback)}
          </p>
        )}
      </div>
    </div>,
    document.body
  );
}
