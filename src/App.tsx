import { useEffect, useReducer, useRef, type Dispatch } from "react"
import { ASSUMPTIONS } from "./data.ts"
import { Intro, Locate, StoodDown, WatchScreen } from "./flow.tsx"
import {
  type Action,
  type NextStep,
  type Role,
  type StepButton,
  displayClock,
  initialState,
  nextStep,
  reduce,
  statusLine,
} from "./model.ts"
import { AedDesk, AiderPhone, CoordView, HandoverView, NeedView, RecordView, SceneView } from "./roles.tsx"
import { SandboxAider, SandboxOverview, SandboxScene } from "./sandbox.tsx"

const MAIN_ROLES: { id: Role; label: string }[] = [
  { id: "scene", label: "現場求救者" },
  { id: "aider", label: "附近急救員" },
  { id: "coord", label: "醫療系統總覽" },
]

const MORE_ROLES: { id: Role; label: string }[] = [
  { id: "need", label: "需要幫助的人" },
  { id: "aed", label: "AED 場地" },
  { id: "handover", label: "交給救護" },
  { id: "record", label: "做完之後" },
]

const ROLES: { id: Role; label: string }[] = [
  { id: "need", label: "需要幫助的人" },
  { id: "scene", label: "現場的人" },
  { id: "aider", label: "急救員手機" },
  { id: "coord", label: "整張圖" },
  { id: "aed", label: "AED 場地" },
  { id: "handover", label: "交給救護" },
  { id: "record", label: "做完之後" },
]

function Seal() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#8f2f1f" />
      <circle cx="16" cy="8" r="2" fill="#fffdf8" />
      <circle cx="8" cy="23" r="2" fill="#fffdf8" />
      <circle cx="24" cy="23" r="2" fill="#fffdf8" />
      <path d="M16 10 L8 21 M16 10 L24 21 M9 23 H23" stroke="#fffdf8" strokeWidth="1.4" fill="none" />
    </svg>
  )
}

function StepControl({
  button,
  which,
  dispatch,
}: {
  button: StepButton
  which: "primary" | "secondary" | "extra"
  dispatch: Dispatch<Action>
}) {
  const fallback = which === "primary" ? "next-primary" : which === "secondary" ? "next-secondary" : "next-extra"
  return (
    <button
      type="button"
      className={which === "primary" ? "primary" : which === "extra" ? "quiet" : "secondary"}
      data-testid={button.testId ?? fallback}
      onClick={() => {
        for (const action of button.actions) dispatch(action)
      }}
    >
      {button.label}
    </button>
  )
}

function NextBar({ step, dispatch }: { step: NextStep; dispatch: Dispatch<Action> }) {
  return (
    <div className="nextbar" data-testid="next-step">
      <p className="kicker">下一步</p>
      <strong>{step.title}</strong>
      {step.detail ? <p className="detail">{step.detail}</p> : null}
      {(step.primary || step.secondary || step.extra) && (
        <div className="stack tight">
          {step.primary ? <StepControl button={step.primary} which="primary" dispatch={dispatch} /> : null}
          {step.secondary ? <StepControl button={step.secondary} which="secondary" dispatch={dispatch} /> : null}
          {step.extra ? <StepControl button={step.extra} which="extra" dispatch={dispatch} /> : null}
        </div>
      )}
    </div>
  )
}

function Assumptions({ dispatch }: { dispatch: Dispatch<Action> }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus()
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") dispatch({ type: "sheet", open: false })
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener("keydown", onKey)
    }
  }, [dispatch])

  return (
    <div className="sheet-back" onClick={() => dispatch({ type: "sheet", open: false })}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="assumptions-title" onClick={(event) => event.stopPropagation()}>
        <p className="kicker">尚未決定</p>
        <h2 id="assumptions-title">六項試行假設</h2>
        <p>這些是為了讓示範走得通而暫用的做法，不是已經定案的決定。</p>
        <ol className="assumptions">
          {ASSUMPTIONS.map((item) => (
            <li key={item.n}>
              <strong>
                {item.n}. {item.title}
              </strong>
              <span>{item.assumption}</span>
              <em>{item.open}</em>
            </li>
          ))}
        </ol>
        <button ref={closeRef} type="button" className="primary" onClick={() => dispatch({ type: "sheet", open: false })}>
          關閉
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const [state, dispatch] = useReducer(reduce, initialState)
  const step = nextStep(state)
  const mastRef = useRef<HTMLElement>(null)
  const cue = [state.screen, state.role, state.selectedId, state.alarm, state.expanded, state.handedOver, state.batchTick].join("|")

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [cue])

  useEffect(() => {
    if (!state.playing) return
    const timer = window.setInterval(() => dispatch({ type: "tick" }), 1200)
    return () => window.clearInterval(timer)
  }, [state.playing])

  useEffect(() => {
    const mast = mastRef.current
    if (!mast) return
    const apply = () => document.documentElement.style.setProperty("--mast", `${mast.offsetHeight}px`)
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(mast)
    return () => observer.disconnect()
  }, [state.screen])

  const wide = state.role === "coord" || state.role === "aed"

  return (
    <div className="app">
      <header className="mast" ref={mastRef}>
        <div className="wrap mast-inner">
          <div className="brand">
            <Seal />
            <div>
              <p className="brand-name">生命鏈Samery</p>
              <p className="brand-kicker">示範</p>
            </div>
          </div>
          <div className="mast-actions">
            {state.screen !== "intro" && (
              <button type="button" className="ghost" data-testid="header-restart" onClick={() => dispatch({ type: "restart" })}>
                重新看一次
              </button>
            )}
            <button type="button" className="ghost" data-testid="open-assumptions" onClick={() => dispatch({ type: "sheet", open: true })}>
              還沒決定的事
            </button>
          </div>
        </div>
      </header>

      {state.screen === "intro" && <Intro dispatch={dispatch} />}
      {state.screen === "locate" && <Locate state={state} dispatch={dispatch} />}
      {state.screen === "watch" && <WatchScreen state={state} dispatch={dispatch} />}
      {state.screen === "down" && <StoodDown dispatch={dispatch} />}

      {state.screen === "app" && (
        <main className={`wrap live-top ${wide ? "wide" : ""}`} data-testid="live">
          <section className="demo-controls" data-testid="demo-controls">
          <p className="fine">下面是示範控制，不是這個角色自己會看到的操作。換角色、播放和下一刻都在這裡。</p>
          <div className="dock">
          {step ? <NextBar step={step} dispatch={dispatch} /> : null}
          <div className="timebar" data-testid="timebar">
            <p>
              示範時間 {displayClock(state)} · 人物是模擬的
            </p>
            <div className="time-actions">
              <button type="button" data-testid="play-toggle" aria-pressed={state.playing} onClick={() => dispatch({ type: "play", on: !state.playing })}>
                {state.playing ? "暫停" : "播放"}
              </button>
              <button type="button" data-testid="step-time" onClick={() => dispatch({ type: "step" })}>
                下一刻
              </button>
              {state.scripted ? (
                <button type="button" data-testid="to-beat" onClick={() => dispatch({ type: "to-beat" })}>
                  下一變化
                </button>
              ) : null}
            </div>
          </div>
          </div>
          <p className="switch-label">示範裡換一個角色。三個視角看同一條時間線。</p>
          <div className="tabs" role="tablist" aria-label="示範裡換一個角色">
            {(state.scripted ? MAIN_ROLES : ROLES).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={state.role === tab.id}
                data-testid={`switch-${tab.id}`}
                onClick={() => dispatch({ type: "role", role: tab.id })}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {state.scripted ? (
            <details className="more-roles">
              <summary>其他畫面</summary>
              <div className="tabs">
                {MORE_ROLES.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={state.role === tab.id}
                    data-testid={`switch-${tab.id}`}
                    onClick={() => dispatch({ type: "role", role: tab.id })}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </details>
          ) : null}
          </section>
          <p className="status" data-testid="status-line">
            {statusLine(state)}
          </p>
          <section className="role" aria-label="角色畫面">
            {state.role === "need" && <NeedView state={state} dispatch={dispatch} />}
            {state.role === "scene" && (state.scripted ? <SandboxScene state={state} dispatch={dispatch} /> : <SceneView state={state} dispatch={dispatch} />)}
            {state.role === "aider" && (state.scripted ? <SandboxAider state={state} dispatch={dispatch} /> : <AiderPhone state={state} dispatch={dispatch} />)}
            {state.role === "coord" && (state.scripted ? <SandboxOverview state={state} dispatch={dispatch} /> : <CoordView state={state} dispatch={dispatch} />)}
            {state.role === "aed" && <AedDesk state={state} dispatch={dispatch} />}
            {state.role === "handover" && <HandoverView state={state} dispatch={dispatch} />}
            {state.role === "record" && <RecordView state={state} dispatch={dispatch} />}
          </section>
        </main>
      )}

      {state.sheet && <Assumptions dispatch={dispatch} />}
    </div>
  )
}
