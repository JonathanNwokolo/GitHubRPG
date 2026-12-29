"use client";

import React, { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorState, RpgArrowLeft } from "@/design-system";
import { getTranslation } from "@/i18n";
import { fill, pluralize } from "@/lib/format";
import { useUiStore } from "@/stores/useUiStore";

export interface QuotaNoticeProps {
  /** "visitor" = this visitor opened too many new sheets; "project" = the GitHub quota everyone shares. */
  scope: "visitor" | "project";
  /** null when GitHub did not say how long to wait. */
  retryAfterSeconds: number | null;
}

/** Shown instead of a sheet that was never loaded before, while the quota refuses new ones. */
export function QuotaNotice({ scope, retryAfterSeconds }: QuotaNoticeProps) {
  const router = useRouter();
  const [isRetrying, startTransition] = useTransition();
  const { language } = useUiStore();
  const t = getTranslation(language);
  const minutes = retryAfterSeconds === null ? null : Math.max(1, Math.ceil(retryAfterSeconds / 60));
  const wait = minutes === null
    ? t.quotaPage.waitUnknown
    : fill(t.quotaPage.wait, { count: minutes, unit: pluralize(minutes, t.quotaPage.minutes) });

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-6 gap-4 text-center">
      {/* The page answers 200 without a sheet: a search engine must not index it as the profile. */}
      <meta name="robots" content="noindex" />
      <ErrorState
        title={t.quotaPage.title}
        message={`${scope === "visitor" ? t.quotaPage.visitor : t.quotaPage.project} ${wait}`}
        retryLabel={t.common.retry}
        onRetry={isRetrying ? undefined : () => startTransition(() => router.refresh())}
        className="max-w-xl"
      />
      <Link
        href="/"
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 font-sans font-bold text-xs sm:text-sm uppercase tracking-wider text-slate-100 bg-rpg-surface hover:bg-rpg-surfaceLight border-2 border-rpg-border hover:border-rpg-borderLight shadow-pixel transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 focus-visible:ring-offset-rpg-void"
      >
        <RpgArrowLeft className="w-4 h-4" />
        <span>{t.common.backHome}</span>
      </Link>
    </div>
  );
}
