export function Ring({ pct }: { pct: number }) {
  return (
    <svg className="ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="15" fill="none" stroke="#ffffff30" strokeWidth="5" />
      <circle className="ring-fg" cx="18" cy="18" r="15" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round"
        strokeDasharray={`${(pct * 0.942).toFixed(1)} 94.2`} transform="rotate(-90 18 18)" />
    </svg>
  );
}
