import { useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { insert } from '../lib/db'
import { useRows } from '../lib/hooks'
import { fmt, todayYmd } from '../lib/dates'
import { isToday, postponeTask } from '../lib/tasks'
import { useCycle } from './Ciclo'
import { weekOf } from '../lib/cycle'
import type { HabitLog, Reflection, Task } from '../lib/types'
import { Icon } from '../components/Icon'
import type { ShellCtx } from '../components/Shell'

/** Como o dia foi, em uma palavra. A cor de cada opção vem das áreas, em tom pastel. */
const MOODS: [string, string][] = [['leve', 'eu'], ['produtiva', 'saude'], ['corrida', 'estudos'], ['cansada', 'relacoes'], ['orgulhosa', 'saude'], ['ansiosa', 'trabalho']]

/** Fechar o dia: um minuto à noite para dizer como foi e decidir o que ficou para trás. */
export function Fechar() {
  const nav = useNavigate()
  const { toast } = useOutletContext<ShellCtx>()
  const today = todayYmd()
  const { cycle, steps } = useCycle()
  const { rows: tasks } = useRows<Task>('tasks', { eq: { completed_at: null } })
  const { rows: logs } = useRows<HabitLog>('habit_logs', { eq: { day: today } })
  const [mood, setMood] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const left = tasks.filter(isToday)
  const doneToday = steps.filter((s) => s.done_at?.slice(0, 10) === today).length + logs.length
  const close = async () => {
    setBusy(true)
    try {
      await insert<Reflection>('reflections', { cycle_id: cycle?.id ?? null, kind: 'journal', week: cycle ? weekOf(cycle) : null, prompt: 'fechar-dia', title: today, answers: mood ? [mood] : [], score: doneToday })
      toast('Dia fechado. Até amanhã.')
      nav('/')
    } catch (e) { toast(`Não deu para guardar: ${e instanceof Error ? e.message : 'erro'}`); setBusy(false) }
  }
  return (
    <div className="page fechar">
      <div className="row between">
        <button className="icon-btn" aria-label="Voltar" onClick={() => nav(-1)}><Icon name="x" size={18} /></button>
        <span className="caption muted">{fmt(new Date(), "EEEE, d 'de' MMMM")}</span>
        <span style={{ width: 40 }} />
      </div>
      <div className="fechar-hero">
        <span className="medium muted">Seu dia foi</span>
        <span className="fechar-word">{mood ?? '…'}</span>
        <span className="caption muted">{doneToday === 0 ? 'Tudo bem se hoje não deu.' : `${doneToday} ${doneToday === 1 ? 'coisa feita' : 'coisas feitas'} hoje`}</span>
      </div>
      <div className="card stack fechar-sheet" style={{ gap: 16 }}>
        <span className="medium" style={{ textAlign: 'center', fontSize: 17 }}>Como foi hoje?</span>
        <div className="chips" style={{ justifyContent: 'center' }} role="group" aria-label="Como foi hoje">
          {MOODS.map(([m, c]) => (
            <button key={m} className={'mood' + (mood === m ? ' on' : '')} style={mood === m ? undefined : { background: `var(--${c}-bg)` }} aria-pressed={mood === m} onClick={() => setMood(m)}>{m}</button>
          ))}
        </div>
        {left.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <span className="caption muted">Ficou para trás</span>
            {left.slice(0, 5).map((t) => (
              <div key={t.id} className="row fechar-left">
                <span className="grow">{t.title}</span>
                <button className="btn secondary small" onClick={() => postponeTask(t)}>Amanhã</button>
              </div>
            ))}
          </div>
        )}
        <button className="split-btn" style={{ alignSelf: 'center' }} disabled={busy} onClick={close}>Fechar o dia<span className="end"><Icon name="chevron" size={18} /></span></button>
      </div>
    </div>
  )
}
