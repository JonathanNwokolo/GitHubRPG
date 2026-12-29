import React from "react";
import "./profile-ui.css";

interface ProfileStatPlateProps {
  label: string;
  value: React.ReactNode;
  /** Lets the plate count up to this number while the hero is being revealed (decorative; `value` stays the text). */
  countTo?: number;
}

/** A single number that deserves a plate of its own (the hero's level). */
export function ProfileStatPlate({ label, value, countTo }: ProfileStatPlateProps) {
  return (
    <div className="pf-plate">
      <span className="pf-plate__label font-sans">{label}</span>{" "}
      <span className={`pf-plate__value font-pixel${countTo === undefined ? "" : " pf-count"}`}>
        {countTo === undefined ? (
          value
        ) : (
          <>
            <span className="pf-count__value">{value}</span>
            <span aria-hidden="true" className="pf-count__roll" style={{ "--pf-count-to": countTo } as React.CSSProperties} />
          </>
        )}
      </span>
    </div>
  );
}
