import { Coins, Vote } from "lucide-react";
import { sights, sightNames, type Sight } from "./model.ts";

function Direct({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12h14" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="5" cy="12" r="3" fill="currentColor" />
      <circle cx="19" cy="12" r="3" fill="currentColor" />
    </svg>
  );
}

const icons = { direct: Direct, influence: Vote, assets: Coins };

export function SightIcon({ sight, size }: { sight: Sight; size: number }) {
  const Icon = icons[sight];
  return <Icon size={size} aria-hidden="true" />;
}

export function SightButton({
  sight,
  change,
  disabled,
  hint,
}: {
  sight: Sight;
  change: () => void;
  disabled: boolean;
  hint?: string;
}) {
  const label = "Ansicht: " + sightNames[sight];
  return (
    <>
      <button
        type="button"
        className="sight-button"
        aria-label={label}
        aria-describedby={hint}
        disabled={disabled}
        onClick={change}
      >
        <SightIcon sight={sight} size={18} />
        <span className="sight-choice">
          {sightNames[sight]}
          <span className="sight-steps" aria-hidden="true">
            {sights.map((step) => (
              <span
                key={step}
                className={step === sight ? "current" : undefined}
              />
            ))}
          </span>
        </span>
      </button>
      <span className="sight-status" role="status">
        {label}
      </span>
    </>
  );
}
