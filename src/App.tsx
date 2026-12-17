import { useEffect, useReducer, useRef, type Dispatch } from "react"
import { ASSUMPTIONS } from "./data.ts"
import { Intro, Locate, StoodDown, WatchScreen } from "./flow.tsx"
import { AiderView, Handover, NetworkStory, RecordView, Scene } from "./live.tsx"
import { MapView } from "./MapView.tsx"
import {
  type Action,
  type State,
  type View,
  claimSummary,
  initialState,
  insight,
  reduce,
  spotOf,
  statusLine,
} from "./model.ts"

const TABS: { id: View; label: string }[] = [
  { id: "scene", label: "現場的人" },
  { id: "aider", label: "急救員" },
  { id: "network", label: "網絡" },
  { id: "handover", label: "交接" },
  { id: "record", label: "紀錄" },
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

function Pips({ state }: { state: State }) {
  const accepted = claimSummary(state).going.length + claimSummary(state).fetching.length > 0
  const items = [
    { label: "求救", done: true },
    { label: "同時通知", done: true },
    { label: "認領", done: accepted },
    { label: "現場", done: state.called999 || state.cpr },
    { label: "交接", done: state.handedOver },
  ]
  return (
    <ol className="pips">
      {items.map((item) => (
        <li key={item.label} className={item.done ? "done" : ""}>
          {item.label}
        </li>
      ))}
    </ol>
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

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" })
  }, [state.screen, state.view])

  return (
    <div className="app">
      <header className="mast">
        <div className="wrap mast-inner">
          <div className="brand">
            <Seal />
            <div>
              <p className="brand-name">鄰援</p>
              <p className="brand-kicker">示範 · 急救協調網絡</p>
            </div>
          </div>
          <button
            type="button"
            className="ghost"
            data-testid="open-assumptions"
            onClick={() => dispatch({ type: "sheet", open: true })}
          >
            六項試行假設
          </button>
        </div>
      </header>

      {state.screen === "intro" && <Intro dispatch={dispatch} />}
      {state.screen === "locate" && <Locate state={state} dispatch={dispatch} />}
      {state.screen === "watch" && <WatchScreen state={state} dispatch={dispatch} />}
      {state.screen === "down" && <StoodDown dispatch={dispatch} />}

      {state.screen === "app" && (
        <main className="wrap live-top" data-testid="live">
          <p className="insight" aria-live="polite" data-testid="insight">
            {insight(state)}
          </p>
          <p className="status" data-testid="status-line">
            {statusLine(state)} · {spot.name}
          </p>
          <Pips state={state} />
          <div className="tabs" role="tablist" aria-label="切換角色畫面">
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
              <p className="atlas-kicker">觀看者的協調示意圖</p>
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
