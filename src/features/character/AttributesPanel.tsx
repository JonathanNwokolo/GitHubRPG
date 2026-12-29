"use client";

import React from "react";
import type { RPGStats } from "@/game/types";
import type { CharacterCalculationCoverage } from "@/game/coverage";
import {
  Tooltip,
  RpgZap,
  RpgTome,
  RpgStar,
  RpgLayers,
  RpgCalendar,
} from "@/design-system";
import { ProfileMeter, type ProfileMeterTone } from "@/features/profile-ui";
import { useUiStore } from "@/stores/useUiStore";
import { getTranslation } from "@/i18n";

interface AttributesPanelProps {
  stats: RPGStats;
  coverage: CharacterCalculationCoverage["attributes"];
}

/** The five attributes as a compact list, shown inside the hero header: they are the core of the sheet. */
export const AttributesPanel: React.FC<AttributesPanelProps> = ({ stats, coverage }) => {
  const { language } = useUiStore();
  const t = getTranslation(language);

  const statItems: Array<{
    key: keyof RPGStats;
    label: string;
    desc: string;
    icon: React.ReactNode;
    tone: ProfileMeterTone;
  }> = [
    {
      key: "activity",
      label: t.attributes.activity,
      desc: t.attributes.activityDesc,
      icon: <RpgZap className="h-4 w-4 text-emerald-300" />,
      tone: "emerald",
    },
    {
      key: "experience",
      label: t.attributes.experience,
      desc: t.attributes.experienceDesc,
      icon: <RpgTome className="h-4 w-4 text-purple-300" />,
      tone: "arcane",
    },
    {
      key: "reputation",
      label: t.attributes.reputation,
      desc: t.attributes.reputationDesc,
      icon: <RpgStar className="h-4 w-4 text-amber-300" />,
      tone: "bright",
    },
    {
      key: "versatility",
      label: t.attributes.versatility,
      desc: t.attributes.versatilityDesc,
      icon: <RpgLayers className="h-4 w-4 text-cyan-300" />,
      tone: "azure",
    },
    {
      key: "consistency",
      label: t.attributes.consistency,
      desc: t.attributes.consistencyDesc,
      icon: <RpgCalendar className="h-4 w-4 text-red-300" />,
      tone: "hp",
    },
  ];

  return (
    <section aria-labelledby="attributes-title" className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="attributes-title" className="pf-section-title text-[11px] leading-relaxed">{t.character.attributesTitle}</h2>
        <span className="pf-muted shrink-0 font-sans text-[11px]">{t.character.scale}</span>
      </div>

      <div className="pf-attributes">
        {statItems.map((stat) => {
          const label = (
            <span className="flex items-center gap-2 font-sans text-xs font-bold text-amber-50 sm:text-sm">
              {stat.icon}
              <span>{stat.label}</span>
            </span>
          );
          return coverage[stat.key] === "complete" ? (
            <div key={stat.key} className="pf-attribute">
              <Tooltip content={stat.desc} side="top" className="left-0 w-56 translate-x-0 whitespace-normal">
                <span className="cursor-help">{label}</span>
              </Tooltip>
              <ProfileMeter value={stats[stat.key]} max={100} tone={stat.tone} size="sm" aria-label={stat.label} />
              <span className="pf-attribute__value font-pixel text-xs text-amber-100">{stats[stat.key]}</span>
            </div>
          ) : (
            <div key={stat.key} className="pf-attribute pf-attribute--unavailable" role="status" aria-label={`${stat.label}: ${t.attributes.unavailable}`}>
              {label}
              <span className="font-sans text-xs font-semibold text-slate-400">{t.attributes.unavailable}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
};
