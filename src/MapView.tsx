import { type Dispatch } from "react"
import { AEDS, NOT_NOTIFIED, type Aider } from "./data.ts"
import {
  type Action,
  type State,
  responseLabel,
  responseOf,
  spotOf,
  visibleAiders,
} from "./model.ts"

type Mode = "pick" | "aed" | "atlas" | "route"

function alignOf(x: number): "start" | "end" | "mid" {
  if (x > 78) return "end"
  if (x < 18) return "start"
  return "mid"
}

export function MapView({
  state,
  dispatch,
  mode,
  focus,
}: {
  state: State
  dispatch: Dispatch<Action>
  mode: Mode
  focus?: Aider
}) {
  const spot = spotOf(state)
  const showAed = mode === "aed" || mode === "atlas"
  const showAiders = mode === "atlas" || mode === "route"
  const aiders = mode === "route" && focus ? [focus] : mode === "atlas" ? visibleAiders(state) : []
  const showCrew = mode === "atlas" && (state.view === "handover" || state.handedOver)
  const radius = state.alarm === "soft" ? 78 : 118

  return (
    <div className={`plan mode-${mode}`} data-testid={`map-${mode}`}>
      <svg viewBox="0 0 400 500" role="img" aria-label="海傍廣場一帶的示意圖，不按真實比例">
        <rect className="water" x="0" y="0" width="400" height="72" />
        <text className="water-label" x="18" y="42">
          海（示意）
        </text>
        <rect className="promenade" x="0" y="72" width="400" height="28" />
        <rect className="park" x="24" y="270" width="150" height="145" rx="10" />
        <text className="bldg-name" x="40" y="318">
          海傍公園
        </text>
        <rect className="bldg" x="28" y="100" width="150" height="80" rx="10" />
        <text className="bldg-name" x="46" y="146">
          海傍廣場
        </text>
        <rect className="bldg" x="268" y="112" width="108" height="90" rx="10" />
        <text className="bldg-name" x="284" y="154">
          澄灣商業
        </text>
        <rect className="bldg" x="268" y="300" width="108" height="110" rx="10" />
        <text className="bldg-name" x="284" y="352">
          澄灣書院
        </text>
        <rect className="road" x="0" y="190" width="400" height="58" />
        <rect className="road" x="190" y="100" width="58" height="370" />
        <text className="road-name" x="16" y="224">
          海傍道
        </text>
        <text className="road-name" x="204" y="452">
          澄灣里
        </text>
        {state.alarm !== "none" && (
          <circle
            className={state.alarm === "soft" ? "radius soft" : "radius"}
            cx={spot.x * 4}
            cy={spot.y * 5}
            r={radius}
          />
        )}
        {state.expanded && mode === "atlas" && (
          <circle className="radius outer" cx={spot.x * 4} cy={spot.y * 5} r={190} />
        )}
        {mode === "route" && focus && (
          <line
            className="route-line"
            x1={focus.x * 4}
            y1={focus.y * 5}
            x2={spot.x * 4}
            y2={spot.y * 5}
          />
        )}
      </svg>

      {mode === "pick" &&
        [
          { id: "gate", x: 40, y: 46 },
          { id: "crossing", x: 22, y: 46 },
          { id: "exit", x: 55, y: 30 },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            className={`pin spot ${state.spotId === item.id ? "on" : ""} align-${alignOf(item.x)}`}
            style={{ left: `${item.x}%`, top: `${item.y}%` }}
            data-testid={`pin-${item.id}`}
            aria-label={item.id === state.spotId ? "目前的求救點" : "改到這個位置"}
            onClick={() => dispatch({ type: "spot", id: item.id })}
          >
            <span className="dot" />
            {item.id === state.spotId && <span className="pin-label">求救點</span>}
          </button>
        ))}

      {mode !== "pick" && (
        <div
          className={`pin incident align-${alignOf(spot.x)}`}
          style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
          data-testid="incident-pin"
        >
          <span className="dot" />
          <span className="pin-label">求救</span>
        </div>
      )}

      {showAed &&
        AEDS.map((aed) => (
          <div
            key={aed.id}
            className={`pin aed status-${aed.status} align-${alignOf(aed.x)}`}
            style={{ left: `${aed.x}%`, top: `${aed.y}%` }}
            title={`${aed.name} · ${aed.tag}`}
          >
            <span className="dot" />
            {aed.suggested && <span className="pin-label">建議 AED</span>}
          </div>
        ))}

      {showAiders &&
        aiders.map((aider) => {
          const kind = responseOf(state, aider.id)
          const clickable = mode === "atlas"
          const className = `pin aider tier-${state.alarm === "soft" ? "soft" : aider.tier} ${aider.ring} ${kind} align-${alignOf(aider.x)}`
          const style = { left: `${aider.x}%`, top: `${aider.y}%` }
          const label =
            mode === "route"
              ? "你"
              : kind === "none"
                ? ""
                : `${aider.name} · ${responseLabel(kind, state.alarm)}`
          if (!clickable) {
            return (
              <div key={aider.id} className={className} style={style}>
                <span className="dot" />
                {label && <span className="pin-label">{label}</span>}
              </div>
            )
          }
          return (
            <button
              key={aider.id}
              type="button"
              className={className}
              style={style}
              data-testid={`map-aider-${aider.id}`}
              aria-label={`${aider.name}，${aider.meters} 米`}
              onClick={() => {
                dispatch({ type: "select", id: aider.id })
                dispatch({ type: "view", view: "aider" })
              }}
            >
              <span className="dot" />
              {label && <span className="pin-label">{label}</span>}
            </button>
          )
        })}

      {mode === "atlas" && state.alarm === "full" && (
        <div
          className={`pin quiet align-${alignOf(NOT_NOTIFIED.x)}`}
          style={{ left: `${NOT_NOTIFIED.x}%`, top: `${NOT_NOTIFIED.y}%` }}
        >
          <span className="dot" />
          <span className="pin-label">不通知</span>
        </div>
      )}

      {showCrew && (
        <div className="pin ambulance align-mid" style={{ left: "74%", top: "44%" }} data-testid="ambulance">
          <span className="dot" />
          <span className="pin-label">救護車</span>
        </div>
      )}
    </div>
  )
}
