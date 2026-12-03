"use client";

import type { ReactNode } from "react";
import { ProductPreviewScene, type PreviewPhase } from "./product-preview-frame";
import styles from "./product-demo.module.css";

export function ProductDemo({ label, children }: {
  label: string;
  children: ReactNode | ((phase: PreviewPhase) => ReactNode);
}) {
  return <ProductPreviewScene
    label={label}
    className={styles.stage}
    continuous
  >
    {(phase) => <div className={styles.content} data-demo-content="" data-preview-playback-target="">
      {typeof children === "function" ? children(phase) : children}
    </div>}
  </ProductPreviewScene>;
}

export function ProductDemoCursor({ className, pressed = false }: {
  className?: string;
  pressed?: boolean;
}) {
  return <span
    className={className ? `${styles.cursor} ${className}` : styles.cursor}
    data-demo-cursor=""
    data-pressed={pressed}
    aria-hidden="true"
  >
    <svg viewBox="0 0 22 22" fill="none" focusable="false">
      <path d="M4.1 3.2c-.65-.36-1.39.24-1.19.94l3.3 13.66c.2.8 1.27.96 1.69.24l2.64-4.68a.9.9 0 0 1 .61-.45l5.35-1.17c.82-.18.98-1.3.25-1.7L4.1 3.2Z"
        fill="var(--ink)" stroke="white" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  </span>;
}
