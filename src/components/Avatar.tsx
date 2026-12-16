import { person } from '../data/people';

export function Avatar({ id, size = 32 }: { id: string; size?: number }) {
  const p = person(id);
  return (
    <span
      title={p.name}
      aria-label={p.name}
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-chip text-text2 font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {p.initials}
    </span>
  );
}
