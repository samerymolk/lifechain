import { type Dispatch, type ReactNode } from "react"
import { DISCLAIMER, PLACES, SPOTS, googleHref } from "./data.ts"
import { type Action, type State } from "./model.ts"

export function Who({ children }: { children: ReactNode }) {
  return <p className="who">{children}</p>
}

export function Assume({ children }: { children: string }) {
  return <p className="assume">試行假設 · {children}</p>
}

export function Disclaimer() {
  return <p className="disclaimer">{DISCLAIMER}</p>
}

export function NetworkNodes() {
  return (
    <div className="net" data-testid="network-nodes">
      <article className="node person">
        <b>求助的人</b>
        <span>路人、本人，或待確認的手錶</span>
      </article>
      <article className="node aider">
        <b>急救員</b>
        <span>同一批通知，可以不去</span>
      </article>
      <article className="node aed">
        <b>AED</b>
        <span>留下來源，並標明可能取不到</span>
      </article>
      <article className="node crew">
        <b>救護交接</b>
        <span>由 999 調派，系統不指揮</span>
      </article>
    </div>
  )
}

export function PlaceLinks() {
  return (
    <ul className="place-links" data-testid="place-links">
      {PLACES.map((place) => {
        const href = googleHref(place)
        if (!href) return null
        return (
          <li key={place.id}>
            <a href={href} target="_blank" rel="noopener noreferrer" data-testid={`gmap-${place.id}`}>
              在谷歌地圖打開：{place.name}
            </a>
            <small>
              {place.detail} {place.source}
            </small>
          </li>
        )
      })}
    </ul>
  )
}

export function PlaceList({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  return (
    <div className="spots" role="group" aria-label="改正位置">
      {SPOTS.map((spot) => (
        <button
          key={spot.id}
          type="button"
          aria-pressed={state.spotId === spot.id}
          data-testid={`spot-${spot.id}`}
          onClick={() => dispatch({ type: "spot", id: spot.id })}
        >
          {spot.name}
        </button>
      ))}
    </div>
  )
}
