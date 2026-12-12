"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "../cx.js";
import { Divider } from "./Divider.js";

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** A centred dialog over a dimmed page. Escape or a tap outside closes it. */
export function Modal({ open, title, onClose, children, actions, className }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="layer-modal fixed inset-0 grid place-items-center p-6">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-ink/40 animate-fade"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cx(
          "relative flex w-full max-w-2xl flex-col gap-4 rounded-card bg-surface p-8 shadow-lift outline-none animate-rise",
          className,
        )}
      >
        <h2 className="type-h2 text-ink">{title}</h2>
        <Divider />
        {children && <div className="type-body text-ink">{children}</div>}
        {actions && <div className="flex flex-wrap justify-end gap-3 pt-2">{actions}</div>}
      </div>
    </div>
  );
}
