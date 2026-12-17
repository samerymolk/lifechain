import { type Dispatch } from "react"
import { AEDS, PEOPLE, type Person } from "./data.ts"
import { personPoint, type Action, type State, spotOf } from "./model.ts"

type Mode = "pick" | "public" | "self" | "coord" | "aed"

function alignOf(x: number): "start" | "end" | "mid" {
  if (x > 78) return "end"
  if (x < 18) return "start"
  return "mid"
}

function clamp(n: number): number {
  return Math.max(2, Math.min(98, n))
}

function BaseMap({ spotX, spotY, alarm, expanded }: { spotX: number; spotY: number; alarm: State["alarm"]; expanded: boolean }) {
  return (
    <svg viewBox="0 0 400 500" role="img" aria-label="海傍廣場一帶的示意圖，不按真實比例，人物位置是虛構的">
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
      {alarm !== "none" && (
        <circle className={alarm === "soft" ? "radius soft" : "radius"} cx={spotX * 4} cy={spotY * 5} r={alarm === "soft" ? 78 : 118} />
      )}
      {expanded && <circle className="radius outer" cx={spotX * 4} cy={spotY * 5} r={190} />}
    </svg>
  )
}

export function MapView({
  state,
  dispatch,
  mode,
  selfId,
}: {
  state: State
  dispatch: Dispatch<Action>
  mode: Mode
  selfId?: string
}) {
  const spot = spotOf(state)
  const aeds = mode === "aed" ? AEDS.filter((aed) => aed.orgId === state.orgId) : mode === "pick" ? [] : AEDS
  const people: Person[] = mode === "coord" ? PEOPLE : mode === "self" && selfId ? PEOPLE.filter((person) => person.id === selfId) : []

  return (
    <div className={`plan mode-${mode}`} data-testid={`map-${mode}`}>
      <BaseMap spotX={spot.x} spotY={spot.y} alarm={state.alarm} expanded={mode === "coord" && state.expanded} />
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
        <div className={`pin incident align-${alignOf(spot.x)}`} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} data-testid="incident-pin">
          <span className="dot" />
          <span className="pin-label">求救</span>
        </div>
      )}
      {aeds.map((aed) => (
        <div
          key={aed.id}
          className={`pin aed align-${alignOf(aed.x)}`}
          style={{ left: `${aed.x}%`, top: `${aed.y}%` }}
          title={`${aed.name} · ${aed.tag}`}
        >
          <span className="dot" />
          {aed.suggested && mode !== "aed" && <span className="pin-label">建議 AED</span>}
          {mode === "aed" && <span className="pin-label">{aed.name}</span>}
        </div>
      ))}
      {people.map((person) => {
        const pos = personPoint(state, person)
        const x = clamp(pos.x)
        const y = clamp(pos.y)
        const self = person.id === selfId
        const expired = person.kind === "aider" && !person.qualified
        const bystander = person.kind === "bystander"
        const index = state.batchIds.indexOf(person.id)
        const notified = index >= 0
        const tone =
          state.alarm === "soft"
            ? "tier-soft"
            : index >= 0 && index < 3
              ? "tier-high"
              : index >= 3 && index < 6
                ? "tier-strong"
                : "tier-normal"
        const label = self ? "你" : expired ? "不通知" : bystander ? "" : notified ? person.name : ""
        return (
          <div
            key={person.id}
            className={`pin aider ${expired || bystander ? "quiet" : tone} align-${alignOf(x)}`}
            style={{ left: `${x}%`, top: `${y}%` }}
            data-testid={`mover-${person.id}`}
            title={person.kind === "bystander" ? `${person.name}，路人` : person.name}
          >
            <span className="dot" />
            {label && <span className="pin-label">{label}</span>}
          </div>
        )
      })}
      {mode === "public" && state.role === "handover" && (
        <div className="pin ambulance align-mid" style={{ left: "74%", top: "44%" }} data-testid="ambulance">
          <span className="dot" />
          <span className="pin-label">救護車</span>
        </div>
      )}
    </div>
  )
}
