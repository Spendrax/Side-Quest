import { Heart } from "lucide-react";

// The reward: 1, 2 or 3 hearts.
export function Hearts({ n }: { n: number }) {
  return (
    <span style={{ display: "inline-flex", gap: 2, color: "var(--pink)" }} aria-label={`${n} heart reward`}>
      {Array.from({ length: n }, (_, i) => (
        <Heart key={i} size={14} fill="currentColor" strokeWidth={0} />
      ))}
    </span>
  );
}
