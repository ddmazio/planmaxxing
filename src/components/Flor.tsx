/** Flor da semana: cada pétala é um dia; fica rosa quando o dia teve algo cumprido. */
export function Flor({ total = 7, filled, size = 120, label }: { total?: number; filled: number; size?: number; label?: string }) {
  const c = 50, d = 30, r = 19
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label ?? `${filled} de ${total} dias completos`} className="flor">
      {Array.from({ length: total }, (_, i) => {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / total
        const on = i < filled
        return <circle key={i} cx={c + d * Math.cos(a)} cy={c + d * Math.sin(a)} r={r} className={on ? 'petal on' : 'petal'} />
      })}
      <circle cx={c} cy={c} r={15} fill="var(--ink)" />
      <circle cx={c} cy={c} r={6.5} fill="var(--lime)" />
    </svg>
  )
}

/** Quantos dias da semana tiveram algo feito (hábito marcado ou passo concluído). */
export function daysDone(days: string[], habitDays: string[], stepDoneAts: (string | null)[]) {
  const set = new Set<string>(habitDays)
  for (const at of stepDoneAts) if (at) set.add(at.slice(0, 10))
  return days.filter((d) => set.has(d)).length
}
