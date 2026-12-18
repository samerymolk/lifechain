import { type Dispatch } from "react"
import { BUILDING, HONOUR_REWARDS, PEOPLE } from "./data.ts"
import {
  MARK,
  actors,
  aedVisuals,
  delivery,
  HIGH_ALARM,
  NOTIFIED,
  WIDER_NOTIFY,
  notifiedAt,
  drillRows,
  confirmablePeople,
  coverageGap,
  doorBoard,
  elapsedSec,
  entryStatus,
  responsibilities,
  sceneStatus,
  soleSceneRunner,
  tailOf,
} from "./drill.ts"
import { formatSpan } from "./geo.ts"
import { type Action, type State, displayClock } from "./model.ts"
import { Disclaimer, PlaceLinks, Who } from "./bits.tsx"
import { SOP_SOURCE, SOP_STEPS, SOP_URL, sopSnapshot } from "./sop.ts"
import { MapView } from "./MapView.tsx"

const AIDERS = ["lam", "ching", "wai", "bok", "chi", "chun", "hang", "yu", "jit"]

type AiderAction = "go" | "fetch" | "got" | "arrive" | "refuse"

function aiderActions(state: State, id: string): { actions: AiderAction[]; note: string } {
  const elapsed = elapsedSec(state)
  const mine = actors(state).find((item) => item.id === id)
  if (elapsed == null || elapsed < MARK.call || !mine) {
    return { actions: [], note: "求救還沒發出。這裡不會請你出發，也不會開始分派。" }
  }
  if (id === "jit" && mine.label === "已接受未出發") {
    return {
      actions: ["refuse"],
      note: "你按了會去，但人還站在原地。若仍不出發，系統會立刻改派別人，並擴大通知。這不是記過。你以往多次接受後未到（模擬），所以這次沒有高度警報。拒絕沒有處分，也沒有次數上限。",
    }
  }
  if (id === "jit" && mine.label === "接受後未到") {
    return {
      actions: ["refuse"],
      note: "你接受後沒有出發。系統已立刻改派別人前往，並擴大通知。這不是記過。你以後可以拒絕，沒有處分，也沒有次數上限。",
    }
  }
  const compressing = mine.label === "正在CPR" || mine.label === "正在AED+CPR"
  if (compressing) {
    return { actions: ["refuse"], note: "你正在按壓。同一時間只有一個人按壓，不能改去取 AED。" }
  }
  const stopped = mine.label === "不用再送" || mine.label === "叫停" || mine.label === "這次不去" || mine.label === "沒回應" || mine.label === ""
  if (stopped) return { actions: ["go", "fetch", "refuse"], note: askNote(state, id, "你可以前往現場，或去取 AED，也可以這次不去。") }
  const fetching = mine.task.startsWith("去取")
  const carrying = mine.label === "已取到AED" || mine.label === "在正門交接" || mine.label === "正送上樓" || mine.label === "正在使用AED"
  if (fetching) {
    return {
      actions: carrying ? ["got", "refuse"] : ["fetch", "refuse"],
      note: carrying ? "你已經走到這台 AED，可以確認拿到。" : "你的任務是去取 AED。人還沒走到機器，不能確認拿到。",
    }
  }
  const scene = mine.task === "前往現場" || mine.label === "前往現場" || mine.label === "在正門" || mine.label === "正上樓" || mine.label === "協助"
  if (scene) {
    const atScene = mine.zone === "正門" || mine.zone === "樓上"
    const actions: AiderAction[] = atScene ? ["arrive"] : ["go"]
    const sole = soleSceneRunner(state) === id
    if (!sole) actions.push("fetch")
    actions.push("refuse")
    return {
      actions,
      note: sole ? "你是現在唯一趕去現場的人。不能改去取 AED。" : "你的任務是前往現場。到達要等你走到正門。",
    }
  }
  return { actions: ["go", "fetch", "refuse"], note: askNote(state, id, "求救已發出。你可以前往現場，或去取 AED，也可以這次不去。") }
}

function askNote(state: State, id: string, base: string): string {
  const gap = coverageGap(state)
  const mine = actors(state).find((item) => item.id === id)
  if (!mine) return base
  if (mine.label === "正在CPR" || mine.label === "正在AED+CPR") return base
  const free = ["未決定", "沒回應", "外圈已通知", "", "這次不去"].includes(mine.label)
  if (!free) return base
  if (gap.scene) return "前往現場目前沒有人。你可以前往，也可以不去。不去沒有處分，也沒有次數上限。"
  if (gap.aeds.length > 0 && soleSceneRunner(state) !== id) return "有 AED 沒有人去取。你可以去取，也可以不去。不去沒有處分，也沒有次數上限。"
  return base
}

function Confirmations({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const people = confirmablePeople(state)
  const arrivals = people.filter((person) => person.kind === "scene")
  const aeds = people.filter((person) => person.kind === "aed")
  return (
    <div data-testid="confirmations">
      <h3>由現場確認</h3>
      <p className="fine">只列出已經到了門口或樓上的人。不顯示位置和電話末三碼。未確認之前沒有徽章。</p>
      {arrivals.length === 0 && aeds.length === 0 ? <p>未確認。還沒有人到了門口或樓上。</p> : null}
      {arrivals.map((person, index) => (
        <button
          key={person.id}
          type="button"
          data-testid={`confirm-arrival-${person.id}`}
          disabled={Boolean(state.verified[person.id])}
          onClick={() => dispatch({ type: "verify", id: person.id })}
        >
          {state.verified[person.id] ? "已確認到達患者身旁" : `確認第 ${index + 1} 位到達患者身旁`}
        </button>
      ))}
      {aeds.map((person, index) => (
        <button
          key={person.id}
          type="button"
          className="secondary"
          data-testid={`confirm-aed-${person.id}`}
          disabled={Boolean(state.verified[person.id])}
          onClick={() => dispatch({ type: "verify", id: person.id })}
        >
          {state.verified[person.id] ? "已確認 AED 送到" : `確認第 ${index + 1} 台 AED 已送到`}
        </button>
      ))}
    </div>
  )
}

function DoorPanel({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const board = doorBoard(state)
  const gap = coverageGap(state)
  const snap = sopSnapshot(state, state)
  return (
    <>
      <p data-testid="entry-status">正門：{board.status}</p>
      <p className="fine" data-testid="entry-assumption">
        地面大堂的管理處或保安可以幫忙開門。這是假設，不是已經安排。房號未核實，沒有聯絡這幢大廈。進入的 45 秒也是假設，晚上可能要保安開門。
      </p>
      {board.rows.length > 0 ? (
        <ul className="rescue-list" data-testid="door-list">
          {board.rows.map((row) => (
            <li key={row.id}>
              {row.role} {row.who}：{row.when}
            </li>
          ))}
        </ul>
      ) : null}
      <p data-testid="door-meeting">{board.meeting}</p>
      {gap.scene ? (
        <p data-testid="scene-gap">前往現場目前沒有人負責。已請尚未決定的人考慮，並擴大通知。拒絕沒有處分，也沒有次數上限。</p>
      ) : null}
      {gap.aeds.length > 0 ? (
        <p data-testid="aed-gap">沒有人正在送 AED。正在請尚未決定的人去取，並擴大通知。拒絕沒有處分，也沒有次數上限。</p>
      ) : null}
      {board.crewUpstairs ? (
        <section data-testid="handover-summary">
          <h3>交接摘要</h3>
          <p>救護人員的估計已到 8 樓。這是估計，不是調度。系統不調派救護車，也不代替 999。</p>
          <ul>
            <li>999：{state.called999 ? "現場已記下" : "未確認"}</li>
            <li>心肺復甦：{state.cpr ? "現場已記下" : "未確認"}</li>
            <li>AED：{state.aedHere ? "現場已確認送到" : "未確認"}</li>
            <li>到達患者身旁：{snap.confirmedArrival ? "現場已確認" : "未確認"}</li>
            <li>送院：由救護人員護送。只是估計。</li>
          </ul>
          <button type="button" className="secondary" data-testid="open-handover" onClick={() => dispatch({ type: "role", role: "handover" })}>
            打開交給救護
          </button>
        </section>
      ) : null}
    </>
  )
}

function SceneBoard({ state }: { state: State }) {
  const rows = actors(state)
  const compressing = rows.some((item) => item.label === "正在CPR" || item.label === "正在AED+CPR")
  const coming = rows.some((item) => item.label === "前往現場" || item.label === "在正門" || item.label === "正上樓" || item.label === "協助")
  const fetching = rows.some((item) => item.task.startsWith("去取") && item.label !== "不用再送" && item.label !== "這次不去" && item.label !== "叫停")
  return (
    <section data-testid="coordination">
      <h3>這一刻的協調</h3>
      <p>這像在看一場已經開始的協調。分派在求救時自動完成，這裡不能改派，也看不到急救員是誰。</p>
      <ul className="place-links">
        <li>{compressing ? "有一個人正在按壓。" : "還沒有人按壓。"}</li>
        <li>{coming ? "有人正趕去，或已在旁邊幫忙。" : "目前沒有人趕去現場。"}</li>
        <li>
          {fetching
            ? "有人正在取或送 AED。"
            : coverageGap(state).aeds.length > 0
              ? "沒有人正在送 AED。正在請尚未決定的人去取。"
              : "目前沒有人在送 AED。"}
        </li>
        {aedVisuals(state).map((aed) => (
          <li key={aed.id}>
            {aed.code}號：{aed.phase === "taken" ? "已取走" : aed.phase === "live" ? "正在響應" : aed.phase === "stopped" ? "已停止" : "尚未響應"}
          </li>
        ))}
      </ul>
    </section>
  )
}

export function SopStrip({ state, party }: { state: State; party: "scene" | "aider" | "coord" | "self" }) {
  const snap = sopSnapshot(state, state)
  return (
    <section data-testid={`sop-${party}`}>
      <p className="kicker">
        <a href={SOP_URL} target="_blank" rel="noopener noreferrer">
          {SOP_SOURCE}
        </a>
      </p>
      <ol className="rescue-list" data-testid="sop-steps">
        {SOP_STEPS.map((item) => (
          <li key={item.n}>
            <strong>
              {item.n === snap.stage ? "現在 · " : item.n < snap.stage ? "已確認 · " : ""}
              {item.n}. {item.title}
            </strong>
          </li>
        ))}
      </ol>
      <p data-testid="sop-stage">
        現在：{snap.stage}. {snap.title}
      </p>
      <p data-testid="sop-next">{snap.next[party]}</p>
      <p className="fine">階段只在有人確認之後才前進，不因預定時間到了就前進。不代替 999，不調度救護車，沒有接入消防處。</p>
    </section>
  )
}

export function SandboxScene({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const status = sceneStatus(state)
  const self = state.sender === "self"
  return (
    <div data-testid="role-scene">
      <Who>{self ? "你正在看：需要幫助的人" : "你正在看：現場求救者"}</Who>
      <p className="kicker">示範情景，並非真實事件</p>
      <SopStrip state={state} party={self ? "self" : "scene"} />
      <p className="fine">沙盤畫面：{status.title}。這是模擬人物的動作，搶救鏈要等有人確認才前進。</p>
      <p>
        {BUILDING.name}，{BUILDING.address}，{BUILDING.floor}。{self ? "你是患者本人。" : "你是現場的路人。"}
      </p>
      <MapView state={state} mode="scene" />
      <p className="fine">這張圖對準患者。左下角是現場狀態，不是另一個人。不顯示急救員的位置、電話末三碼和各自的反應。三台 AED 在各自的位置，遠的要移動地圖才看得到。</p>
      <div className="rescue-totals">
        <p data-testid="scene-coming">{status.coming}</p>
        <p data-testid="scene-aed">{status.aed}</p>
        <p data-testid="scene-crew">{status.crew}</p>
      </div>
      <p data-testid="entry-status">正門：{entryStatus(state)}</p>
      {!self ? <SceneBoard state={state} /> : <p>你仍然清醒。這一頁不列出誰會來，也不請你做心肺復甦。</p>}
      {self ? (
        <section className="cpr" data-testid="patient-self">
          <h2>你仍然清醒，正在自己求助</h2>
          <p>你還沒有倒下，所以可以自己打電話。請打 999。這一頁不會替你按壓，也不列出急救員的名字。</p>
          <p>救護車仍由消防處經 999 調派。系統不調派救護車。</p>
          <button type="button" data-testid="called-999" aria-pressed={state.called999} onClick={() => dispatch({ type: "toggle", key: "called999" })}>
            {state.called999 ? "已記下：打了 999" : "我已打 999"}
          </button>
        </section>
      ) : (
        <section className="cpr">
          <h2>請先打 999，然後按壓</h2>
          <ol>
            <li>沒有反應、沒有正常呼吸，就開始按。</li>
            <li>雙手交疊，放在胸口中央，用力、快速。</li>
            <li>AED 送到就打開，照機器的聲音做。</li>
          </ol>
          <p>這一頁不會撥號。救護車由消防處經 999 調派。同一時間只由一個人按壓。</p>
          <div className="stack tight">
            <button type="button" data-testid="called-999" aria-pressed={state.called999} onClick={() => dispatch({ type: "toggle", key: "called999" })}>
              {state.called999 ? "已記下：打了 999" : "我已打 999"}
            </button>
            <button type="button" className="secondary" data-testid="cpr" aria-pressed={state.cpr} onClick={() => dispatch({ type: "toggle", key: "cpr" })}>
              {state.cpr ? "已記下：開始按壓" : "已開始按壓"}
            </button>
          </div>
          <Confirmations state={state} dispatch={dispatch} />
        </section>
      )}
      <h3>真實地點</h3>
      <PlaceLinks />
      <Disclaimer />
    </div>
  )
}

export function SandboxAider({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const person = PEOPLE.find((item) => item.id === state.selectedId) ?? PEOPLE[0]
  const mine = actors(state).find((item) => item.id === person.id)
  const offered = aiderActions(state, person.id)
  const prince = mine?.task.includes("2") || mine?.task.includes("王子")
  return (
    <div data-testid="role-aider">
      <Who>你正在看：附近急救員</Who>
      <SopStrip state={state} party="aider" />
      <p data-testid="entry-status">正門：{entryStatus(state)}</p>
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
        <p data-testid="aider-note">{offered.note}</p>
        <div className="stack tight" data-testid="aider-actions">
          {offered.actions.includes("go") ? (
            <button type="button" className="primary" data-testid="go" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "going" })}>
              我前往
            </button>
          ) : null}
          {offered.actions.includes("fetch") ? (
            <button type="button" className="secondary" data-testid="fetch" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "fetching" })}>
              我去取 AED
            </button>
          ) : null}
          {offered.actions.includes("got") ? (
            <button type="button" className="secondary" data-testid="got-aed" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "got" })}>
              我已拿到 AED
            </button>
          ) : null}
          {offered.actions.includes("arrive") ? (
            <button type="button" className="secondary" data-testid="arrive" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "arrived" })}>
              我已到現場
            </button>
          ) : null}
          {offered.actions.includes("refuse") ? (
            <button type="button" className="quiet" data-testid="refuse" onClick={() => dispatch({ type: "lock", id: person.id, reaction: "refused" })}>
              這次不去
            </button>
          ) : null}
        </div>
        {state.block ? <p data-testid="aider-block">{state.block}</p> : null}
        <p className="fine">
          拒絕沒有次數上限，也沒有處分。人還沒走到，不能確認拿到或到達。只按了前往，或只是位置接近，不算核實參與，也沒有徽章。確認之後，徽章代表{HONOUR_REWARDS}。
        </p>
      </article>
      <h3>這一刻的協調</h3>
      <p>已經有人負責的，才列在下面。沒回應、圍觀、不通知不列在這裡。這裡不能改派。</p>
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
      <SopStrip state={state} party="coord" />
      <h2>整場沙盤</h2>
      <p className="note">
        這不代表消防處或醫院已經接入。系統不調派救護車，也不代替 999。分派在求救時已經自動完成，這裡可以改派或叫停，像看一場在線協調，但不用等開會才派人。
      </p>
      <p className="kicker">示範情景，並非真實事件 · {BUILDING.name} {BUILDING.floor}</p>
      <MapView state={state} mode="coord" />
      <p className="fine map-credit">
        底圖 © OpenStreetMap 貢獻者。人物只顯示模擬電話末三碼。步行和行車秒數來自 2026-12-17 的 FOSSGIS 公開路由。箭頭是任務方向。畫面每 15 秒跳一步。
      </p>
      <DoorPanel state={state} dispatch={dispatch} />
      <ul className="legend">
        <li><i className="swatch orange" />前往現場</li>
        <li><i className="swatch blue" />去取 AED</li>
        <li><i className="swatch green" />正在施救</li>
        <li><i className="swatch yellow" />未決定</li>
        <li>外圈較深的是高度警報。反覆接受後未到的人會讓出這個名額，不是記過。</li>
        <li><i className="swatch gray" />不去、沒回應、接受後未到、圍觀、不通知</li>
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
      <h3>這次通知的人</h3>
      <NoShowNote state={state} />
      <ul className="rescue-list" data-testid="reaction-list">
        {notifiedAt(elapsedSec(state), state)
          .map((id) => rows.find((item) => item.id === id))
          .filter((item) => item != null)
          .map((item) => (
            <li key={item.id} data-testid={`reaction-${item.id}`}>
              <button type="button" onClick={() => dispatch({ type: "select", id: item.id })}>
                <strong>{item.tail}</strong> {item.alarm ? "高度警報 · " : ""}
                {item.label} · {item.zone}
              </button>
            </li>
          ))}
      </ul>
      <p className="fine">現場發現的人、圍觀和資格已過的人沒有在這次通知名單裡。拒絕沒有處分，也沒有次數上限。</p>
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
      <p data-testid="total-compare">{usedLine(state)}</p>
      <PlaceLinks />
      <Disclaimer />
    </div>
  )
}

function NoShowNote({ state }: { state: State }) {
  const elapsed = elapsedSec(state)
  if (elapsed == null || elapsed < MARK.call) {
    return <p data-testid="notified-count">求救發出後，才通知最近的人。拒絕沒有處分，也沒有次數上限。</p>
  }
  const widened = elapsed >= MARK.noshow
  const extra = WIDER_NOTIFY.filter((id) => id !== "mei")
    .map((id) => tailOf(id))
    .join("、")
  return (
    <>
      <p data-testid="notified-count">
        {widened
          ? `接受後未到，已立刻改派並擴大通知，現在 ${notifiedAt(elapsed, state).length} 人。高度警報仍是 ${HIGH_ALARM.length} 人。`
          : `通知 ${NOTIFIED.length} 人。高度警報 ${HIGH_ALARM.length} 人。反覆接受後未到的人不佔這 ${HIGH_ALARM.length} 個名額。`}
      </p>
      <p data-testid="no-show-note">
        {widened
          ? `${tailOf("jit")} 接受後沒有出發，人仍站在原地。前往已改派給 ${tailOf("mei")}。另外同時通知 ${extra}。這不是記過。拒絕仍然沒有處分，也沒有次數上限。`
          : `${tailOf("jit")} 以往多次接受後沒有到達，這是模擬的過往，不是記過，所以這次沒有高度警報。他若再接受卻不到，會立刻改派並擴大通知。拒絕仍然沒有處分，也沒有次數上限。`}
      </p>
    </>
  )
}

function usedLine(state: State): string {
  const elapsed = elapsedSec(state)
  const won = elapsed == null ? null : delivery(state, elapsed)
  const code = won ? ({ fs: "1", prince: "2", mtr: "3" } as Record<string, string>)[won.id] : ""
  const used = won ? `${code} 號在 ${formatSpan(won.at)} 開始用於施救。` : `主線若 1 號的人一路送到，會在 ${formatSpan(MARK.fsUse)} 開始用於施救。若那人停下，狀態會改寫實際送到的那一台。`
  return `${used}救護人員估計在 ${formatSpan(MARK.crewFloor)} 到 8 樓，當時現場已在 CPR。救護站就在附近，這不是保證提早的時間，也不是調度。`
}

export function DrillRecord({ state }: { state: State }) {
  const elapsed = elapsedSec(state)
  const won = elapsed == null ? null : delivery(state, elapsed)
  const code = won ? ({ fs: "1", prince: "2", mtr: "3" } as Record<string, string>)[won.id] : ""
  return (
    <section data-testid="drill-record">
      <h2>這次沙盤記下的時間</h2>
      <p>示範時間 {displayClock(state)}。</p>
      <p>開始 CPR：{formatSpan(MARK.cpr)}（假設）。同一時間只有一個人按壓。</p>
      <p>AED 開始用於施救：{won ? `${formatSpan(won.at)}，${code} 號。` : "這一步還沒到。"} 其中路程是已查的步行，上樓是假設。</p>
      <p>
        救護人員估計到達前，現場已經有人在 CPR。只按了前往，或只是位置接近，沒有徽章。徽章要等現場另一個人確認，才代表{HONOUR_REWARDS}。沒有可兌換積分、禮品積分或現金。
      </p>
    </section>
  )
}
