"use client";

import { hasAnyTool } from "@/lib/analytics/consent";
import { TOOLS } from "@/lib/analytics/tools";
import { openPreferences } from "@/lib/analytics/client";
import styles from "./consent.module.css";

const ENABLED = hasAnyTool(TOOLS);

/** Reabre o aviso de privacidade. Só aparece quando há ferramentas de medição configuradas. */
export function PrivacyPreferencesButton({ className }: { className?: string }) {
  if (!ENABLED) return null;
  return (
    <button type="button" className={`${styles.prefsButton} ${className ?? ""}`} onClick={openPreferences}>
      Preferências de privacidade
    </button>
  );
}
