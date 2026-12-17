import { type Dispatch, type ReactNode } from "react"
import { tierLabel } from "./data.ts"
import {
  type Action,
  type State,
  batchGroups,
  notifiedCount,
  responseLabel,
  responseOf,
} from "./model.ts"

export function BatchList({
  state,
  dispatch,
  afterBanner,
}: {
  state: State
  dispatch: Dispatch<Action>
  afterBanner?: ReactNode
}) {
  const groups = batchGroups(state)
  const count = notifiedCount(state)
  return (
    <div className="batch" data-testid="batch">
      <div className="batch-banner">
        <strong>
          {state.alarm === "soft" ? "同一秒送出，但不是高度警報" : "同一秒送出，不是一個一個問"}
        </strong>
        <span>
          {state.alarm === "soft"
            ? `最近 ${count} 人同時收到「請看一看」`
            : state.expanded
              ? `最初 10 人，擴大後共 ${count} 人`
              : `最近 ${count} 人同時收到`}
        </span>
      </div>
      {afterBanner}
      {groups.map((group) => (
        <section key={group.title} className="batch-group">
          <h3>{group.title}</h3>
          <p>{group.note}</p>
          <ul>
            {group.people.map((person) => {
              const kind = responseOf(state, person.id)
              const tier = state.alarm === "soft" ? "soft" : person.tier
              return (
                <li key={person.id}>
                  <button
                    type="button"
                    data-testid={`person-${person.id}`}
                    onClick={() => {
                      dispatch({ type: "select", id: person.id })
                      dispatch({ type: "view", view: "aider" })
                    }}
                  >
                    <span className={`tier-dot tier-${tier}`} />
                    <span className="pname">{person.name}</span>
                    <span className="pmeta">
                      {person.meters} 米
                      {person.ring === "wider" ? ` · ${tierLabel(person.tier)}` : ""}
                    </span>
                    <span className={`pstate kind-${kind}`}>{responseLabel(kind, state.alarm)}</span>
                    {state.expanded && person.ring === "near" && kind === "none" && state.alarm === "full" && (
                      <span className="rering">再響一次</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
