import { Logo } from '../components/Logo'
import { Flor } from '../components/Flor'
import { useState } from 'react'
import { insert, update } from '../lib/db'
import { useAuth } from '../lib/auth'
import { useRows } from '../lib/hooks'
import { addDays, fmt, fromYmd, weekStart, ymd } from '../lib/dates'
import { newCycleDates, execWeeks, cycleName } from '../lib/cycle'
import { DurationPicker } from '../components/DurationPicker'
import { useApp } from '../lib/app'
import type { Area, Cycle, Step } from '../lib/types'
import { AreaIcon } from '../components/ui'
import { Icon } from '../components/Icon'
import { GoalWizard } from '../components/GoalWizard'
import { AREA_CATALOG, presetArea } from '../lib/areas'

/** Primeiro uso em 4 passos. Finanças e Google ficam para depois (na primeira visita a Finanças e em Configurações). */
const STEPS = ['Nome', 'Áreas de foco', 'Ciclo', 'Primeira meta']
const KEY = 'onboarding-step'
const MAX_FOCUS = 4

const guessCurrency = (tz: string) => (/Sao_Paulo|Fortaleza|Recife|Bahia|Belem|Manaus|Cuiaba|Campo_Grande|Porto_Velho|Boa_Vista|Rio_Branco|Araguaina|Maceio|Santarem|Noronha/.test(tz) ? 'BRL' : 'EUR')

function load(): number { try { return Math.min(4, Number(JSON.parse(localStorage.getItem(KEY) ?? '0')) || 0) } catch { return 0 } }

export function Onboarding() {
  const { profile, saveProfile } = useAuth()
  const [step, setStep] = useState<number>(load)
  const go = (s: number) => { setStep(s); try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* */ } window.scrollTo({ top: 0 }) }
  const finish = async () => { try { localStorage.removeItem(KEY) } catch { /* */ } await saveProfile({ onboarded: true }) }

  const [name, setName] = useState(profile?.display_name ?? '')
  const { rows: areas } = useRows<Area>('areas', { order: { column: 'position' } })
  const live = areas.filter((a) => !a.archived)
  const focused = live.filter((a) => a.focus && !a.is_fixed)
  const { rows: cycles } = useRows<Cycle>('cycles')
  const existingCycle = cycles.find((c) => c.status !== 'closed')
  const [start, setStart] = useState(ymd(addDays(weekStart(new Date(), 1), 7)))
  const { settings: appSettings } = useApp()
  const [weeksPick, setWeeks] = useState<number | null>(null)
  const weeks = weeksPick ?? appSettings.default_weeks
  const dates = newCycleDates(start, weeks)
  const autoName = cycleName(dates.starts_on, dates.ends_on)
  const [cName, setCName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { rows: steps } = useRows<Step>('steps')

  async function createCycle() {
    if (existingCycle) { go(4); return }
    setBusy(true)
    try {
      await insert<Cycle>('cycles', { name: (cName ?? autoName).trim().slice(0, 40) || autoName, ...dates, status: 'active', words: [], who_is_she: [] })
      go(4)
    } finally { setBusy(false) }
  }

  const toggleArea = (a: Area) => { if (a.focus || focused.length < MAX_FOCUS) update<Area>('areas', a.id, { focus: !a.focus }) }
  const addPreset = (p: (typeof AREA_CATALOG)[number]) => insert<Area>('areas', { name: p.name, color: p.color, icon: p.icon, position: live.length + 1, focus: focused.length < MAX_FOCUS, is_fixed: false, archived: false })

  return (
    <div className="onb">
      <aside className="onb-rail">
        <div className="brand" style={{ padding: 0 }}><Logo />Twelvefold</div>
        {step > 0 && <div className="stack" style={{ gap: 2 }}>
          {STEPS.map((l, i) => (
            <div key={l} className={'rail-item' + (i + 1 === step ? ' on' : i + 1 < step ? ' done' : '')}>{l}</div>
          ))}
        </div>}
        <span className="caption faint">Leva uns 2 minutos</span>
      </aside>

      <main className="onb-main stack">
        {step > 0 && <div className="onb-progress">{STEPS.map((_, i) => <span key={i} className={i < step ? 'on' : ''} />)}</div>}
        {step > 1 && step < 4 && (
          <div className="row between">
            <button className="btn ghost small" onClick={() => go(step - 1)}>Voltar</button>
            <span className="caption muted">{step} de 4</span>
          </div>
        )}

        {step === 0 && (
          <div className="stack onb-hero" style={{ alignItems: 'flex-start' }}>
            <Flor filled={8} total={8} size={140} bloom label="Flor do Twelvefold" />
            <h1 className="serif onb-title">Um ciclo de cada vez.</h1>
            <p className="muted" style={{ margin: 0, fontSize: 17 }}>Em 4 passos rápidos você escolhe suas áreas, monta o ciclo e cria a primeira meta. O resto fica para quando precisar.</p>
            <button className="btn primary" onClick={() => go(1)}>Começar</button>
            <span className="caption faint">Ao continuar, você aceita os Termos e a <a className="link" href="/privacidade">Política de Privacidade</a>.</span>
          </div>
        )}

        {step === 1 && (
          <form className="stack" onSubmit={async (e) => {
            e.preventDefault(); if (!name.trim()) return
            const tz = profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
            await saveProfile({ display_name: name.trim(), timezone: tz, currency_main: profile?.currency_main ?? guessCurrency(tz) })
            go(2)
          }}>
            <span className="caption muted">1 de 4</span>
            <h1 className="serif onb-title">Como você quer ser chamada?</h1>
            <label className="field"><span>Nome</span><input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoComplete="given-name" autoFocus /></label>
            <p className="caption muted" style={{ margin: 0 }}>Fuso e moeda vêm do seu aparelho. Aniversário, gênero e o resto ficam em Configurações.</p>
            <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={!name.trim()}>Continuar</button>
          </form>
        )}

        {step === 2 && (
          <>
            <h1 className="serif onb-title">O que você quer cuidar neste ciclo?</h1>
            <p className="muted" style={{ margin: 0 }}>Escolha até {MAX_FOCUS}. Finanças fica sempre por perto e não conta. As outras áreas continuam no app, só não aparecem no dia a dia.</p>
            <div className="area-pick">
              {live.map((a) => {
                const on = a.focus || a.is_fixed
                const full = !on && focused.length >= MAX_FOCUS
                return (
                  <button key={a.id} className={'area-card' + (on ? ' on' : '') + (full ? ' faint' : '')} disabled={a.is_fixed || full} aria-pressed={on} aria-label={`${a.name} em foco`}
                    style={on ? { background: `var(--${a.color}-bg)`, color: `var(--${a.color}-fg)`, textAlign: 'left' } : { textAlign: 'left' }} onClick={() => toggleArea(a)}>
                    <div className="row between"><AreaIcon area={a} size={30} />
                      {a.is_fixed ? <span className="caption row" style={{ gap: 4 }}><Icon name="lock" size={14} />Sempre</span>
                        : <span className={'mini-check' + (on ? ' on' : '')}>{on && <Icon name="check" size={14} />}</span>}
                    </div>
                    <span className="medium">{a.name}</span>
                  </button>
                )
              })}
            </div>
            {(() => {
              const missing = AREA_CATALOG.filter((p) => !presetArea(p, live))
              return missing.length > 0 && <>
                <span className="caption muted">Mais áreas</span>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {missing.map((p) => <button key={p.key} className="chip" onClick={() => addPreset(p)}>+ {p.name}</button>)}
                </div>
              </>
            })()}
            <span className="caption muted">{focused.length} de {MAX_FOCUS} em foco{focused.length >= MAX_FOCUS ? '. Para trocar, desmarque uma.' : ''}</span>
            <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={!focused.length} onClick={() => go(3)}>Continuar</button>
          </>
        )}

        {step === 3 && (
          existingCycle ? (
            <>
              <h1 className="serif onb-title">Seu ciclo já existe: {existingCycle.name}.</h1>
              <button className="btn primary" style={{ alignSelf: 'flex-end' }} onClick={() => go(4)}>Continuar</button>
            </>
          ) : (
            <>
              <h1 className="serif onb-title">Como vai ser o seu ciclo?</h1>
              <DurationPicker weeks={weeks} start={start} onChange={setWeeks} />
              <label className="field"><span>Começa em</span><input className="input" type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} /></label>
              <label className="field"><span>Nome do ciclo</span><input className="input" maxLength={40} value={cName ?? autoName} onChange={(e) => setCName(e.target.value)} /></label>
              <span className="caption muted">Termina em {fmt(fromYmd(dates.ends_on), "d 'de' MMMM")}, com a última semana para revisar. Palavras do ciclo e “Who is she?” ficam para o ritual da semana 1.</span>
              <button className="btn primary" style={{ alignSelf: 'flex-end' }} disabled={busy} onClick={createCycle}>Criar o ciclo</button>
            </>
          )
        )}

        {step === 4 && (existingCycle ? (
          <>
            <GoalWizard inline weeks={execWeeks(existingCycle)} cycleId={existingCycle.id} areas={areas} existing={steps} position={0} index={0} onDone={finish} onCancel={finish} />
            <button className="caption muted" style={{ alignSelf: 'center' }} onClick={finish}>Pular e ir para o Hoje</button>
          </>
        ) : <p className="muted">Criando o ciclo…</p>)}
      </main>
    </div>
  )
}
