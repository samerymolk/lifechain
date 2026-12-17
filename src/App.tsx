import { useEffect, useReducer, useRef, type Dispatch } from "react"
import { ASSUMPTIONS } from "./data.ts"
import { Intro, Locate, StoodDown, WatchScreen } from "./flow.tsx"
import { AiderView, Handover, NetworkStory, RecordView, Scene } from "./live.tsx"
import { MapView } from "./MapView.tsx"
import {
  type Action,
  type NextStep,
  type StepButton,
  type View,
  initialState,
  nextStep,
  reduce,
  spotOf,
  statusLine,
} from "./model.ts"

const TABS: { id: View; label: string }[] = [
  { id: "scene", label: "現場的人" },
  { id: "aider", label: "急救員手機" },
  { id: "network", label: "整張圖" },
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
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assumptions-title"
        onClick={(event) => event.stopPropagation()}
      >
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
        <button
          ref={closeRef}
          type="button"
          className="primary"
          onClick={() => dispatch({ type: "sheet", open: false })}
        >
          關閉
        </button>
      </div>
    </div>
  )
}

function Legend() {
  return (
    <div className="legend">
      <span><i className="swatch incident" />求救</span>
      <span><i className="swatch high" />高度警報</span>
      <span><i className="swatch strong" />較強通知</span>
      <span><i className="swatch normal" />普通通知</span>
      <span><i className="swatch aed" />AED</span>
      <span><i className="swatch quiet" />不通知</span>
    </div>
  )
}

export default function App() {
  const [state, dispatch] = useReducer(reduce, initialState)
  const spot = spotOf(state)
  const step = nextStep(state)
  const mastRef = useRef<HTMLElement>(null)
  const cue = [
    state.screen,
    state.view,
    state.selectedId,
    state.alarm,
    state.expanded,
    state.handedOver,
    Object.entries(state.responses)
      .map(([id, kind]) => `${id}:${kind}`)
      .join(","),
    Object.entries(state.verified)
      .filter(([, on]) => on)
      .map(([id]) => id)
      .join(","),
  ].join("|")

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [cue])

  useEffect(() => {
    const mast = mastRef.current
    if (!mast) return
    const apply = () => {
      document.documentElement.style.setProperty("--mast", `${mast.offsetHeight}px`)
    }
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(mast)
    return () => observer.disconnect()
  }, [state.screen])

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
              <button
                type="button"
                className="ghost"
                data-testid="header-restart"
                onClick={() => dispatch({ type: "restart" })}
              >
                重新看一次
              </button>
            )}
            <button
              type="button"
              className="ghost"
              data-testid="open-assumptions"
              onClick={() => dispatch({ type: "sheet", open: true })}
            >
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
        <main className="wrap live-top" data-testid="live">
          {step ? <NextBar step={step} dispatch={dispatch} /> : null}
          <p className="status" data-testid="status-line">
            {statusLine(state)} · {spot.name}
          </p>
          <p className="switch-label">換看誰的畫面</p>
          <div className="tabs" role="tablist" aria-label="換看誰的畫面">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={state.view === tab.id}
                data-testid={`tab-${tab.id}`}
                onClick={() => dispatch({ type: "view", view: tab.id })}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="board">
            <section className="role" aria-label="角色畫面">
              {state.view === "scene" && <Scene state={state} dispatch={dispatch} />}
              {state.view === "aider" && <AiderView state={state} dispatch={dispatch} />}
              {state.view === "network" && <NetworkStory state={state} dispatch={dispatch} />}
              {state.view === "handover" && <Handover state={state} dispatch={dispatch} />}
              {state.view === "record" && <RecordView state={state} dispatch={dispatch} />}
            </section>
            <aside className="atlas">
              <p className="atlas-kicker">這張圖給你看，不是路人的手機</p>
              <MapView state={state} dispatch={dispatch} mode="atlas" />
              <Legend />
              <p className="fine">
                距離沒有按真實米數繪製，只表示誰較近、誰在外圈。急救員的位置只用來配對，不會公開在路人的畫面上。
              </p>
            </aside>
          </div>
        </main>
      )}

      {state.sheet && <Assumptions dispatch={dispatch} />}
    </div>
  )
}
