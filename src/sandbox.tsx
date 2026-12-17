import { type Dispatch } from "react"
import { BUILDING, PEOPLE } from "./data.ts"
import {
  MARK,
  actors,
  aedVisuals,
  drillRows,
  responsibilities,
  sceneStatus,
  soleSceneRunner,
  tailOf,
} from "./drill.ts"
import { formatSpan } from "./geo.ts"
import { type Action, type State, displayClock } from "./model.ts"
import { Disclaimer, PlaceLinks, Who } from "./bits.tsx"
import { MapView } from "./MapView.tsx"

const AIDERS = ["lam", "ching", "wai", "bok", "chi", "chun", "hang"]

export function SandboxScene({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const status = sceneStatus(state)
  const self = state.sender === "self"
  return (
    <div data-testid="role-scene">
      <Who>{self ? "你正在看：需要幫助的人" : "你正在看：現場求救者"}</Who>
      <p className="kicker">示範情景，並非真實事件</p>
      <h2>{status.title}</h2>
      <p>
        {BUILDING.name}，{BUILDING.address}，{BUILDING.floor}。{self ? "你是患者本人。" : "你是現場的路人。"}
      </p>
      <MapView state={state} mode="scene" />
      <p className="fine">這張圖只有患者、現場狀態和三台 AED。不顯示急救員的位置、電話末三碼和各自的反應。</p>
      <div className="rescue-totals">
        <p data-testid="scene-coming">{status.coming}</p>
        <p data-testid="scene-aed">{status.aed}</p>
        <p data-testid="scene-crew">{status.crew}</p>
      </div>
      <section className="cpr">
        <h2>請先打 999，然後按壓</h2>
        <ol>
          <li>沒有反應、沒有正常呼吸，就開始按。</li>
          <li>雙手交疊，放在胸口中央，用力、快速。</li>
          <li>AED 送到就打開，照機器的聲音做。</li>
        </ol>
        <p>這一頁不會撥號。救護車由消防處經 999 調派。</p>
        <div className="stack tight">
          <button type="button" data-testid="called-999" aria-pressed={state.called999} onClick={() => dispatch({ type: "toggle", key: "called999" })}>
            {state.called999 ? "已記下：打了 999" : "我已打 999"}
          </button>
          <button type="button" className="secondary" data-testid="cpr" aria-pressed={state.cpr} onClick={() => dispatch({ type: "toggle", key: "cpr" })}>
            {state.cpr ? "已記下：開始按壓" : "已開始按壓"}
          </button>
        </div>
      </section>
      <h3>真實地點</h3>
      <PlaceLinks />
      <Disclaimer />
    </div>
  )
}

export function SandboxAider({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const person = PEOPLE.find((item) => item.id === state.selectedId) ?? PEOPLE[0]
  const mine = actors(state).find((item) => item.id === person.id)
  const prince = mine?.task.includes("2") || mine?.task.includes("王子")
  return (
    <div data-testid="role-aider">
      <Who>你正在看：附近急救員</Who>
      <p className="kicker">示範身份</p>
      <h2>
        {person.name}
        <span className="tail"> 地圖上顯示 {tailOf(person.id)}</span>
      </h2>
      <p>這是模擬人員，不是真實登記的急救員。名字只寫在這段本人資料。地圖標記只顯示末三碼和反應。</p>
      <div className="tabs" role="tablist" aria-label="換一位急救員">
        {AIDERS.map((id) => {
          const item = PEOPLE.find((person) => person.id === id)
          if (!item) return null
          return (
            <button
              key={id}
              type="button"
              aria-pressed={id === person.id}
              data-testid={`aider-tab-${id}`}
              onClick={() => dispatch({ type: "select", id })}
            >
              {item.name}
            </button>
          )
        })}
      </div>
      <article className="aider-card" data-testid="aider-card">
        <p data-testid="my-task">{mine?.label ? `現在的反應：${mine.label}` : "還沒有任務。人還在街上走動。"}</p>
        <p>{mine?.task ? `系統分派：${mine.task}` : "求救發出後，系統會自動分派。"}</p>
        {prince ? <p>這台在另一幢大廈 10 樓。登記沒有寫開放時間，晚上可能拿不到。公開登記沒有櫃門密碼，這裡不編一個。</p> : null}
        <MapView state={state} mode="self" selfId={person.id} />
        <div className="stack tight">
          <button type="button" className="primary" data-testid="go" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "going" })}>
            我前往
          </button>
          <button type="button" className="secondary" data-testid="fetch" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "fetching" })}>
            我去取 AED
          </button>
          <button type="button" className="secondary" data-testid="got-aed" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "got" })}>
            我已拿到 AED
          </button>
          <button type="button" className="secondary" data-testid="arrive" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "arrived" })}>
            我已到現場
          </button>
          <button type="button" className="quiet" data-testid="refuse" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "refused" })}>
            這次不去
          </button>
        </div>
        <p className="fine">拒絕沒有次數上限，也沒有處分。只按了前往，或只是位置接近，不算核實參與。</p>
      </article>
      <h3>已經有人負責</h3>
      <ul className="place-links" data-testid="duties">
        {responsibilities(state).map((row) => (
          <li key={row.task}>
            {row.task}：{row.who}
          </li>
        ))}
      </ul>
      <Disclaimer />
    </div>
  )
}

export function SandboxOverview({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const rows = actors(state).filter((item) => item.label)
  const sole = soleSceneRunner(state)
  const selected = rows.find((item) => item.id === state.selectedId) ?? rows[0]
  return (
    <div data-testid="role-coord">
      <Who>你正在看：醫療系統總覽</Who>
      <h2>整場沙盤</h2>
      <p className="note">
        這不代表消防處或醫院已經接入。系統不調派救護車，也不代替 999。分派在求救時已經自動完成，這裡可以改派或叫停，像看一場在線協調，但不用等開會才派人。
      </p>
      <p className="kicker">示範情景，並非真實事件 · {BUILDING.name} {BUILDING.floor}</p>
      <MapView state={state} mode="coord" />
      <p className="fine map-credit">
        底圖 © OpenStreetMap 貢獻者。人物只顯示模擬電話末三碼。步行和行車秒數來自 2026-12-17 的 FOSSGIS 公開路由。箭頭是任務方向。畫面每 15 秒跳一步。
      </p>
      <ul className="legend">
        <li><i className="swatch orange" />前往現場</li>
        <li><i className="swatch blue" />去取 AED</li>
        <li><i className="swatch green" />正在施救</li>
        <li><i className="swatch yellow" />未決定</li>
        <li><i className="swatch gray" />不去、沒回應、圍觀、不通知</li>
        <li><i className="swatch red" />患者</li>
        <li><i className="swatch cyan" />救護人員估計</li>
      </ul>
      <h3>三台 AED</h3>
      <ul className="rescue-list" data-testid="aed-board">
        {aedVisuals(state).map((aed) => (
          <li key={aed.id} data-testid={`aed-state-${aed.id}`}>
            <strong>{aed.code}號 {aed.name}</strong>
            <em>{aed.phase === "live" ? "正在響應" : aed.phase === "taken" ? "已取走" : aed.phase === "stopped" ? "已停止" : "尚未響應"}</em>
            <small>{aed.note}</small>
          </li>
        ))}
      </ul>
      <h3>模擬反應</h3>
      <ul className="rescue-list" data-testid="reaction-list">
        {rows.map((item) => (
          <li key={item.id} data-testid={`reaction-${item.id}`}>
            <button type="button" onClick={() => dispatch({ type: "select", id: item.id })}>
              <strong>{item.tail}</strong> {item.label} · {item.zone}
            </button>
          </li>
        ))}
      </ul>
      {selected ? (
        <div className="stack tight" data-testid="reassign">
          <p>選中 {selected.tail}。{sole === selected.id ? "他是現在唯一趕去現場的人。" : "可以改派或叫停。"}</p>
          {state.block ? <p data-testid="reassign-block">{state.block}</p> : null}
          <button type="button" className="secondary" data-testid="reassign-scene" onClick={() => dispatch({ type: "reassign", id: selected.id, task: "scene" })}>
            改派前往現場
          </button>
          <button type="button" className="secondary" onClick={() => dispatch({ type: "reassign", id: selected.id, task: "fs" })}>
            改派取 1 號
          </button>
          <button type="button" className="secondary" onClick={() => dispatch({ type: "reassign", id: selected.id, task: "prince" })}>
            改派取 2 號
          </button>
          <button type="button" className="secondary" onClick={() => dispatch({ type: "reassign", id: selected.id, task: "mtr" })}>
            改派取 3 號
          </button>
          <button type="button" className="quiet" data-testid="stand-down" onClick={() => dispatch({ type: "reassign", id: selected.id, task: "stop" })}>
            叫停
          </button>
        </div>
      ) : null}
      <h3>拯救時間</h3>
      <p>走到門口的秒數用已查路線。進入大廈、等升降機和上樓是假設。畫面每 15 秒才跳一次，所以標籤會在跨過該秒的下一步出現。</p>
      <ol className="rescue-list" data-testid="rescue-timeline">
        {drillRows().map((row) => (
          <li key={row.id} className={`kind-${row.kind}`} data-testid={`time-${row.id}`}>
            <span>{formatSpan(row.sec)}（{displayClock({ ...state, tick: 0, collapseTick: 0, minElapsed: row.sec, scripted: true })}）</span>
            <strong>{row.label}</strong>
            <em>{row.kind === "route" ? "地圖路程" : row.kind === "assumption" ? "假設" : "加總"}</em>
            <small>{row.note}</small>
          </li>
        ))}
      </ol>
      <p data-testid="total-compare">
        1 號在 {formatSpan(MARK.fsUse)} 開始用於施救。救護人員估計在 {formatSpan(MARK.crewFloor)} 到 8 樓，當時現場已在 CPR。救護站就在附近，這不是保證提早的時間，也不是調度。
      </p>
      <PlaceLinks />
      <Disclaimer />
    </div>
  )
}

export function DrillRecord({ state }: { state: State }) {
  const won = state.usedAedId
  return (
    <section data-testid="drill-record">
      <h2>這次沙盤記下的時間</h2>
      <p>開始 CPR：{formatSpan(MARK.cpr)}（假設）。</p>
      <p>AED 開始用於施救：{won ? `${formatSpan(MARK.fsUse)}，1 號。` : "這一步還沒到。"} 其中路程是已查的步行，上樓是假設。</p>
      <p>救護人員估計到達前，現場已經有人在 CPR。只按了前往，或只是位置接近，沒有徽章。徽章要等現場確認。</p>
    </section>
  )
}
