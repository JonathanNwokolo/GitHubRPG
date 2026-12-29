import React from "react";
import { describeError } from "@/data/api/errorResponse";
import { ProjectBudgetDeniedError } from "@/data/github/errors";
import type { RPGCharacter } from "@/game/types";
import { QuotaNotice } from "./QuotaNotice";

/**
 * Sheets normally come from data at most 15 minutes old (plus the fetch itself). Anything older than this can only
 * be the saved copy served while the quota is exhausted, and the visitor is told so.
 */
const STALE_SHEET_AFTER_MS = 30 * 60 * 1000;

/** The notice for a quota denial, or null for any other failure (which belongs to the error boundary). */
export function quotaNoticeFor(error: unknown): React.ReactElement | null {
  const { body, logLine } = describeError(error, new Date());
  if (body.error.code !== "rate_limited") return null;
  if (logLine) console.error(`[github-rpg page] ${logLine}`);
  const scope = error instanceof ProjectBudgetDeniedError && error.reason === "client_rate" ? "visitor" : "project";
  return <QuotaNotice scope={scope} retryAfterSeconds={body.error.retryAfterSeconds ?? null} />;
}

/** Age in whole minutes of a saved copy, or null for a normal sheet and for demo data (whose date is fixed). */
export function savedCopyAgeMinutes(meta: RPGCharacter["meta"], now: number = Date.now()): number | null {
  const age = now - Date.parse(meta.referenceDate);
  return !meta.isDemo && age > STALE_SHEET_AFTER_MS ? Math.floor(age / 60_000) : null;
}
