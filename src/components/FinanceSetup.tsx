import { useState } from 'react'
import { insert, saveRule } from '../lib/db'
import { useAuth } from '../lib/auth'
import { CURRENCIES, CURRENCY_INFO, money, parseMoney } from '../lib/money'
import { ymd } from '../lib/dates'
import type { Expense, Income } from '../lib/types'
import { Icon } from './Icon'

const PRESETS = [{ n: 50, w: 30, t: '50 / 30 / 20', h: 'Necessidades, desejos e economias. O ponto de partida mais comum.' }, { n: 70, w: 20, t: '70 / 20 / 10', h: 'Quando as contas pesam mais, como aluguel alto.' }]
interface Src { item: string; val: string; cur: string; rate: string; variable: boolean }
interface Bill { item: string; val: string; cat: Expense['category'] }

/** Configuração de Finanças: aparece na primeira visita, fora do primeiro uso do app. 3 passos: renda, regra e contas fixas. */
export function FinanceSetup({ onDone }: { onDone: () => void }) {
  const { profile } = useAuth()
  const cur = profile?.currency_main ?? 'EUR'
  const [sub, setSub] = useState(0)
  const [srcs, setSrcs] = useState<Src[]>([{ item: 'Salário ou bolsa', val: '', cur, rate: '', variable: false }])
  const [rule, setRule] = useState({ n: 50, w: 30, custom: false })
  const [bills, setBills] = useState<Bill[]>([
    { item: 'Renda de casa', val: '', cat: 'needs' }, { item: 'Transporte', val: '', cat: 'needs' }, { item: 'Telemóvel', val: '', cat: 'needs' },
    { item: 'Streaming', val: '', cat: 'wants' }, { item: 'Ginásio', val: '', cat: 'wants' },
  ])
  const [busy, setBusy] = useState(false)
  const fx = (s: Src) => (s.cur === cur ? 1 : Number(s.rate.replace(',', '.')) || 0)
  const srcCents = (s: Src) => Math.round((parseMoney(s.val) ?? 0) * fx(s))
  const income = srcs.reduce((a, s) => a + srcCents(s), 0)
  const fixed = bills.reduce((a, b) => a + (parseMoney(b.val) ?? 0), 0)
  const $ = (c: number) => money(c, cur)
  const month1 = `${ymd(new Date()).slice(0, 7)}-01`

  async function saveFinance() {
    setBusy(true)
    try {
      for (const s of srcs) {
        const c = parseMoney(s.val); if (!c || !s.item.trim() || !fx(s)) continue
        const extra = s.cur !== cur ? { original_amount_cents: c, original_currency: s.cur, fx_rate: fx(s) } : {}
        if (s.cur !== cur) try { localStorage.setItem(`fx:${s.cur}:${cur}`, s.rate) } catch { /* */ }
        await insert<Income>('incomes', { item: s.item.trim(), amount_cents: Math.round(c * fx(s)), received_on: month1, recurring: true, ...extra })
      }
      for (const b of bills) { const c = parseMoney(b.val); if (c && b.item.trim()) await insert<Expense>('expenses', { item: b.item.trim(), amount_cents: c, category: b.cat, spent_on: month1, recurring: true }) }
      onDone()
    } finally { setBusy(false) }
  }

  return (
    <div className="card stack fin-setup" style={{ gap: 14 }}>
      <div className="row between"><span className="caption muted">Configurar Finanças, {sub + 1} de 3</span>{sub > 0 && <button className="btn ghost small" onClick={() => setSub(sub - 1)}>Voltar</button>}</div>
        {sub === 0 && (
          <>
            <h1 className="serif fin-setup-title">Quanto entra por mês, mais ou menos?</h1>
            <div className="card flush list">
              {srcs.map((s, i) => {
                const set = (p: Partial<Src>) => setSrcs(srcs.map((x, j) => (j === i ? { ...x, ...p } : x)))
                const foreign = s.cur !== cur
                return (
                  <div key={i} className="list-row" style={{ flexWrap: 'wrap', rowGap: 8 }}>
                    <div className="grow stack" style={{ gap: 2, minWidth: 180 }}>
                      <input className="input bare medium" value={s.item} maxLength={80} onChange={(e) => set({ item: e.target.value })} aria-label="Fonte de renda" placeholder="Fonte de renda" />
                      <span className="caption muted row" style={{ gap: 6 }}>
                        <button className="caption muted" onClick={() => set({ variable: !s.variable })}>{s.variable ? 'variável' : 'fixo'}</button>
                        <select className="input bare caption" style={{ width: 'auto', padding: 0, minHeight: 0 }} value={s.cur} onChange={(e) => set({ cur: e.target.value })} aria-label="Moeda">{CURRENCIES.map(([c]) => <option key={c} value={c}>recebe em {CURRENCY_INFO[c]?.name.split(' ')[0].toLowerCase()}</option>)}</select>
                      </span>
                    </div>
                    <input className="input" style={{ width: 120 }} inputMode="decimal" placeholder="0,00" value={s.val} onChange={(e) => set({ val: e.target.value })} aria-label={`Valor de ${s.item}`} />
                    {foreign && <input className="input" style={{ width: 120 }} inputMode="decimal" placeholder={`1 ${s.cur} = ? ${cur}`} value={s.rate} onChange={(e) => set({ rate: e.target.value })} aria-label="Câmbio" />}
                    {foreign && parseMoney(s.val) && fx(s) ? <span className="caption muted" style={{ width: '100%' }}>{money(parseMoney(s.val)!, s.cur)} ≈ {$(srcCents(s))}</span> : null}
                    {srcs.length > 1 && <button className="faint" aria-label="Tirar fonte" onClick={() => setSrcs(srcs.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>}
                  </div>
                )
              })}
              <button className="list-row muted" onClick={() => setSrcs([...srcs, { item: '', val: '', cur, rate: '', variable: true }])}><Icon name="plus" size={16} />Outra fonte de renda</button>
              <div className="list-row"><span className="grow medium">Total por mês</span><span className="big" style={{ fontSize: 24 }}>{$(income)}</span></div>
            </div>
            <p className="caption muted" style={{ margin: 0 }}>Não precisa ser exato. Dá para ajustar quando quiser, e cada lançamento de renda atualiza o total.</p>
            <div className="row between"><button className="btn ghost" onClick={onDone}>Agora não</button><button className="btn primary" onClick={() => setSub(1)}>Continuar</button></div>
          </>
        )}

        {sub === 1 && (
          <>
            <h1 className="serif fin-setup-title">Como você quer dividir?</h1>
            <div className="stack" style={{ gap: 8 }}>
              {PRESETS.map((p) => <button key={p.t} className={'choice' + (!rule.custom && rule.n === p.n ? ' on' : '')} onClick={() => setRule({ n: p.n, w: p.w, custom: false })}><span className="medium">{p.t}</span><span className="caption muted">{p.h}</span></button>)}
              <button className={'choice' + (rule.custom ? ' on' : '')} onClick={() => setRule({ ...rule, custom: true })}><span className="medium">Personalizada</span><span className="caption muted">Você define os três números.</span></button>
            </div>
            {rule.custom && ([['Necessidades', 'n'], ['Desejos', 'w']] as const).map(([l, k]) => (
              <label key={k} className="stack" style={{ gap: 4 }}><span className="row between"><span>{l}</span><span className="medium">{rule[k]}%</span></span>
                <input type="range" min={0} max={100} step={5} value={rule[k]} onChange={(e) => setRule({ ...rule, [k]: Number(e.target.value) })} /></label>
            ))}
            <div className="card flush list">
              {([['Necessidades', rule.n], ['Desejos', rule.w], ['Economias', 100 - rule.n - rule.w]] as const).map(([l, p]) => (
                <div key={l} className="list-row"><span className="grow">{l}, {p}%</span><span className="medium">{income ? $(Math.round((income * p) / 100)) : ''}</span></div>
              ))}
            </div>
            <p className="caption muted" style={{ margin: 0 }}>A regra vira o seu orçamento do mês. O app avisa quando uma parte chega perto do limite.</p>
            <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={rule.n + rule.w > 100} onClick={async () => { await saveRule({ needs_pct: rule.n, wants_pct: rule.w, savings_pct: 100 - rule.n - rule.w }); setSub(2) }}>Continuar</button>
          </>
        )}

        {sub === 2 && (
          <>
            <h1 className="serif fin-setup-title">Quais contas são fixas todo mês?</h1>
            <div className="card flush list">
              {bills.map((b, i) => {
                const set = (p: Partial<Bill>) => setBills(bills.map((x, j) => (j === i ? { ...x, ...p } : x)))
                return (
                  <div key={i} className="list-row">
                    <input className="input bare grow" value={b.item} maxLength={80} onChange={(e) => set({ item: e.target.value })} aria-label="Conta fixa" placeholder="Conta" />
                    <input className="input" style={{ width: 120 }} inputMode="decimal" placeholder="0,00" value={b.val} onChange={(e) => set({ val: e.target.value })} aria-label={`Valor de ${b.item}`} />
                    <button className="faint" aria-label="Tirar conta" onClick={() => setBills(bills.filter((_, j) => j !== i))}><Icon name="x" size={14} /></button>
                  </div>
                )
              })}
              <button className="list-row muted" onClick={() => setBills([...bills, { item: '', val: '', cat: 'needs' }])}><Icon name="plus" size={16} />Outra conta</button>
              <div className="list-row"><div className="grow stack" style={{ gap: 0 }}><span className="medium">Livre depois das contas</span><span className="caption muted">{$(income)} − {$(fixed)} de fixos</span></div><span className="big" style={{ fontSize: 24 }}>{$(income - fixed)}</span></div>
            </div>
            <p className="caption muted" style={{ margin: 0 }}>Elas entram sozinhas em Lançamentos todo mês. Você só confere.</p>
            <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={busy} onClick={saveFinance}>Continuar</button>
          </>
        )}
    </div>
  )
}
