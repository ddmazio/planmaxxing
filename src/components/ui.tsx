import { useEffect, type ReactNode } from 'react'
import type { Area } from '../lib/types'
import { Icon } from './Icon'

/** Ícone da área num quadradinho com a cor dela (áreas novas sem ícone mostram só a bolinha). */
export function AreaIcon({ area, size = 28 }: { area: Pick<Area, 'color' | 'icon'>; size?: number }) {
  const has = area.icon && area.icon !== 'dot'
  return (
    <span className="area-icon" aria-hidden style={{ width: size, height: size, background: `var(--${area.color}-bg)`, color: `var(--${area.color}-fg)` }}>
      {has ? <Icon name={area.icon} size={Math.round(size * 0.58)} /> : <span className="dot" style={{ background: `var(--${area.color}-fg)`, width: size * 0.36, height: size * 0.36 }} />}
    </span>
  )
}

export function AreaTag({ area }: { area?: Area | null }) {
  if (!area) return null
  return (
    <span className="tag" style={{ background: `var(--${area.color}-bg)`, color: `var(--${area.color}-fg)` }}>
      <span className="dot" style={{ background: `var(--${area.color}-ink)`, width: 6, height: 6 }} />
      {area.name}
    </span>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className="toggle" onClick={() => onChange(!on)} />
}

export function Sheet({ open, onClose, title, children, labelledBy }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; labelledBy?: string }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        <div className="grabber" />
        {title !== undefined && (
          <div className="row between">
            <button className="btn ghost small" onClick={onClose}>Cancelar</button>
            <h2 className="h3" id={labelledBy}>{title}</h2>
            <span style={{ width: 80 }} />
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) { return <div className="empty caption">{children}</div> }

export function Check({ done, onToggle, label }: { done: boolean; onToggle: () => void; label: string }) {
  return (
    <button type="button" className={'check' + (done ? ' on' : '')} aria-pressed={done} aria-label={label}
      onClick={(e) => { e.stopPropagation(); onToggle() }}>
      {done && <Icon name="check" size={13} />}
    </button>
  )
}

export function SectionHead({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="section-head"><h2 className="section-title">{title}</h2>{action}</div>
}

export function Toast({ msg }: { msg: string | null }) { return msg ? <div className="toast" role="status">{msg}</div> : null }

/** Blocos claros no formato da página enquanto os dados chegam (no lugar de “Carregando…”). */
export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="page" aria-busy="true" aria-label="Carregando">
      <div className="skel" style={{ width: 120, height: 12 }} />
      <div className="skel" style={{ width: '45%', height: 34, marginTop: 8 }} />
      <div className="stack" style={{ marginTop: 20 }}>
        {Array.from({ length: rows }, (_, i) => <div key={i} className="skel" style={{ height: i === 0 ? 120 : 64, borderRadius: 20 }} />)}
      </div>
    </div>
  )
}
