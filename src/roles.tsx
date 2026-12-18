import { type Dispatch } from "react"
import { AEDS, BUILDING, HONOUR_REWARDS, HOSPITAL, ORGS, PEOPLE, googleHref, suggestedAed, tierLabel } from "./data.ts"
import { ROUTES } from "./routes.ts"
import { clockLabel, metersBetween } from "./motion.ts"
import {
  type Action,
  type State,
  approaches,
  claimSummary,
  driftLines,
  frozenMembers,
  livePreview,
  memberOf,
  rankedQualified,
  responseLabel,
  responseOf,
  displayClock,
  scoreRows,
  selectedPerson,
  signalLabel,
  spotOf,
  witness,
} from "./model.ts"
import { MARK, aedVisuals, elapsedSec, tailOf } from "./drill.ts"
import { Assume, Disclaimer, PlaceLinks, PlaceList, Who } from "./bits.tsx"
import { RescueTime } from "./RescueTime.tsx"
import { formatSpan } from "./geo.ts"
import { MapView } from "./MapView.tsx"
import { DrillRecord } from "./sandbox.tsx"

function Coming({ state }: { state: State }) {
  const rows = approaches(state)
  if (state.alarm === "none") return null
  if (rows.length === 0) {
    return (
      <section className="claim-status" data-testid="claim-status">
        <h2>還沒有人說會來</h2>
        <p>不保證有人趕到。請先打 999。</p>
      </section>
    )
  }
  return (
    <section className="claim-status" data-testid="claim-status">
      <h2>有人說會來</h2>
      <p>下面是大致方向和大約還要多久，不是他們的即時位置，也沒有把每個人畫在公開地圖上。</p>
      {rows.map((row) => (
        <p key={row.id} data-testid={`approach-${row.id}`}>
          {row.name}
          {row.fetching ? " 去取 AED" : " 正在過來"} · 從{row.heading}方 · 大約還要 {row.minutes} 分鐘（含假設的上樓時間，若這次在 8 樓）
        </p>
      ))}
    </section>
  )
}

export function NeedView({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const spot = spotOf(state)
  return (
    <div data-testid="role-need">
      <Who>你正在看：需要幫助的人</Who>
      <h2>{state.alarm === "none" ? "我需要幫助" : "求救已經送出"}</h2>
      <p className="place-now">
        現在的位置：<strong>{spot.name}</strong>
      </p>
      {state.alarm === "none" ? (
        <>
          <p>位置不準就先改，再發出。發出之後按當刻誰最近通知，人一走動名單會跟著變。</p>
          <PlaceList state={state} dispatch={dispatch} />
          <button type="button" className="primary" data-testid="send-signal" onClick={() => dispatch({ type: "send" })}>
            發出求救
          </button>
        </>
      ) : (
        <>
          <Coming state={state} />
          <p>若你還能說話，請打 999，或把電話交給身旁的人。這一頁不會撥號，也不調度救護車。</p>
          <details className="correct">
            <summary>位置不準？改正</summary>
            <PlaceList state={state} dispatch={dispatch} />
          </details>
        </>
      )}
      <Disclaimer />
    </div>
  )
}

export function SceneView({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const self = state.sender === "self"
  const spot = spotOf(state)
  const summary = claimSummary(state)
  const accepted = [...summary.going, ...summary.fetching]
  const next = witness(state)
  const aeds = AEDS.map((aed) => ({ aed })).sort((a, b) => a.aed.walkSec - b.aed.walkSec)
  return (
    <div data-testid="role-scene">
      <Who>{state.alarm === "soft" ? "你正在看：手錶佩戴者附近的人" : "你正在看：現場的人"}</Who>
      {state.alarm === "none" ? (
        <>
          <h2>有人倒下了</h2>
          <p>你在觀塘開源道 62 號駱駝漆大廈第一座。這是示範情景，並非真實事件。預設在 8 樓。可改成地面或街上，用來對照上樓要多久。</p>
          <PlaceList state={state} dispatch={dispatch} />
          <button type="button" className="primary" data-testid="send-signal" onClick={() => dispatch({ type: "send" })}>
            發出求救
          </button>
        </>
      ) : (
        <>
          {state.alarm === "soft" && (
            <p className="pending-flag" data-testid="pending-flag">
              待確認 · 不是已確認的心臟驟停
            </p>
          )}
          {state.alarm === "full" && state.sender === "watch" && <p className="note">這則由手錶開始。有人在現場確認之後，才發出通知。</p>}
          <Coming state={state} />
          {accepted.length > 0 && state.alarm === "full" && (
            <div className="verify-list">
              <h3>請在場的另一個人確認</h3>
              <p>只按了會去，沒有徽章。要另一個人看見他真的來了。只靠手機位置不行。確認之後，徽章代表{HONOUR_REWARDS}。</p>
              {accepted.map((member) => (
                <div key={member.person.id} className="verify-row">
                  <span>
                    {member.person.name} · {responseLabel(responseOf(state, member.person.id), state.alarm)}
                  </span>
                  {state.verified[member.person.id] ? (
                    <strong className="badge">已確認</strong>
                  ) : (
                    <button type="button" data-testid={`verify-${member.person.id}`} onClick={() => dispatch({ type: "verify", id: member.person.id })}>
                      確認這位確實參與
                    </button>
                  )}
                </div>
              ))}
              {next && (
                <button
                  type="button"
                  className="secondary"
                  data-testid="see-witness"
                  onClick={() => {
                    dispatch({ type: "select", id: next.person.id })
                    dispatch({ type: "role", role: "aider" })
                  }}
                >
                  下一步：看{next.person.name}的手機
                </button>
              )}
            </div>
          )}
          <section className="call999">
            <p className="num" aria-hidden="true">
              999
            </p>
            <h2>請先打 999</h2>
            <p>{self ? "若求助的人還能說話，請打 999，或幫他打。" : "香港的緊急電話是 999。請用自己的電話打，開擴音，說出現在的位置。"}</p>
            <p>這一頁不會撥號。救護車由消防處調派。生命鏈Samery 沒有接入消防處，也不調度車輛。</p>
            <button type="button" data-testid="called-999" aria-pressed={state.called999} onClick={() => dispatch({ type: "toggle", key: "called999" })}>
              {state.called999 ? "已記下：打了 999" : "我已打 999"}
            </button>
          </section>
          <section className="cpr">
            <h2>然後開始胸外按壓</h2>
            <ol>
              <li>沒有反應、沒有正常呼吸，就開始按。</li>
              <li>雙手交疊，放在胸口中央，用力、快速，讓胸口回彈。</li>
              <li>AED 送到就打開，照機器的聲音做。</li>
            </ol>
            <button type="button" className="secondary" data-testid="cpr" aria-pressed={state.cpr} onClick={() => dispatch({ type: "toggle", key: "cpr" })}>
              {state.cpr ? "已記下：開始按壓" : "已開始按壓"}
            </button>
          </section>
          <section className="aed-list" data-testid="aed-list">
            <h2>附近的 AED</h2>
            <p className="fine">按步行路線由近到遠。近，不代表拿得到。來源是消防處公開登記，沒有人同意接入。</p>
            {aeds.map(({ aed }) => (
              <article key={aed.id} className={`aed-card status-${aed.status}`} data-testid={`aed-${aed.id}`}>
                <header>
                  <h3>{aed.name}</h3>
                  <span>{aed.tag}</span>
                </header>
                <p className="meters">
                  步行約 {formatSpan(aed.walkSec)} · 路線 {aed.walkM} 米 · 直線約 {metersBetween(aed, spot)} 米
                </p>
                <p>來源：{aed.source}</p>
                <p>{aed.detail}</p>
                <p className="fine">資料：{state.aedChecked[aed.id] ? "場地剛剛在示範裡核對過，仍不保證拿得到。" : aed.updated}</p>
                <p>
                  <a href={googleHref(aed) ?? undefined} target="_blank" rel="noopener noreferrer">
                    在谷歌地圖打開
                  </a>
                </p>
              </article>
            ))}
            <button type="button" className="quiet" data-testid="aed-here" aria-pressed={state.aedHere} onClick={() => dispatch({ type: "toggle", key: "aedHere" })}>
              {state.aedHere ? "已記下：AED 帶到了" : "AED 已經帶到現場"}
            </button>
          </section>
          <MapView state={state} mode="public" />
          <p className="fine">這張圖只有求救點、AED 和消防局。急救員的即時位置沒有畫出來。底圖 © OpenStreetMap 貢獻者。點地點可在新分頁打開谷歌地圖。</p>
          <PlaceLinks />
          <p className="fine">地面大堂的管理處或保安可以幫忙開門。房號未核實，沒有谷歌座標連結，也沒有聯絡這幢大廈。</p>
          <RescueTime
            walkSec={rankedQualified(state)[0]?.walkSec ?? 0}
            floorSec={spot.floorSec}
            name={rankedQualified(state)[0]?.person.name ?? "最近的人"}
          />
          <details className="correct">
            <summary>位置不準？改正</summary>
            <PlaceList state={state} dispatch={dispatch} />
          </details>
        </>
      )}
      <Disclaimer />
    </div>
  )
}

export function AiderPhone({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const person = selectedPerson(state)
  const member = memberOf(state, person.id)
  const spot = spotOf(state)
  const summary = claimSummary(state)
  const mine = responseOf(state, person.id)
  const others = approaches(state).filter((row) => row.id !== person.id)
  const hasOthers = others.length > 0
  const screaming = state.alarm === "full" && member?.tier === "high" && member.ring === "near" && mine === "none" && !hasOthers
  const showGo = mine !== "going"
  const showFetch = state.alarm === "full" && mine !== "fetching" && Boolean(member)
  const showRefuse = mine !== "refused" && Boolean(member)
  const goPrimary = showGo && !(hasOthers && summary.needAed && showFetch)
  const tone = !member
    ? "normal"
    : screaming
      ? "siren"
      : state.alarm === "soft"
        ? "soft"
        : mine === "going" || mine === "fetching"
          ? "go"
          : hasOthers
            ? "update"
            : member.tier
  const headline = !member
    ? person.qualified
      ? "這一次沒有通知你"
      : "資格已過期，不通知"
    : mine === "going"
      ? state.alarm === "soft"
        ? "你正去看一看"
        : "你正在前往"
      : mine === "fetching"
        ? "你去取 AED"
        : mine === "refused"
          ? "你這次不去"
          : hasOthers
            ? "情況更新"
            : state.alarm === "soft"
              ? "請看一看"
              : tierLabel(member.tier)
  const notified = frozenMembers(state)
  const here = rankedQualified(state).find((row) => row.person.id === person.id)
  const aboutMe = driftLines(state).filter((line) => line.id.endsWith(person.id))
  if (state.alarm === "none") {
    const nearest = rankedQualified(state)[0]
    return (
      <div data-testid="role-aider">
        <Who>你正在看：急救員的手機</Who>
        <h2>還沒有求救</h2>
        <p>
          人們正在走動。若這一刻有人求救，最近的是{nearest?.person.name}，約 {nearest?.meters} 米，會和其他近的人同時收到通知。
        </p>
        <p data-testid="would-notify">{nearest?.person.name}</p>
        <MapView state={state} mode="self" selfId={nearest?.person.id} />
        <p className="fine">這張圖只放最近這一位自己的位置，用來示意匹配。不是路人看得到的公開地圖。</p>
        <Disclaimer />
      </div>
    )
  }
  return (
    <div data-testid="role-aider">
      <Who>你正在看：急救員 {person.name} 的手機</Who>
      {notified.length > 0 && (
        <div className="picker" role="tablist" aria-label="這一批被通知的急救員">
          {notified.map((item) => (
            <button
              key={item.person.id}
              type="button"
              role="tab"
              aria-selected={item.person.id === person.id}
              data-testid={`aider-tab-${item.person.id}`}
              className={item.person.id === person.id ? "on" : ""}
              onClick={() => dispatch({ type: "select", id: item.person.id })}
            >
              <span className={`tier-dot tier-${state.alarm === "soft" ? "soft" : item.tier}`} />
              {item.person.name}
              <small>{state.alarm === "soft" ? "請看一看" : item.ring === "wider" ? "外圈" : tierLabel(item.tier)}</small>
            </button>
          ))}
        </div>
      )}
      <p className="fine">這是示範，用來換看不同人的手機。拒絕任何一位都可以，沒有次數上限。</p>
      <article className={`aider-card tone-${tone}`} data-testid="aider-card">
        {state.alarm === "soft" && member && (
          <p className="pending-flag" data-testid="pending-flag">
            待確認 · 不是已確認的心臟驟停
          </p>
        )}
        {hasOthers && member && (
          <div className="others" data-testid="others-banner">
            <strong>
              {others.map((row) => `${row.name}${row.fetching ? "去取 AED" : "已前往現場"}`).join("，")}。
            </strong>
            <span>{summary.needAed && mine !== "fetching" ? "仍需要人去取 AED。" : "不必所有人都擠到同一處。"}</span>
          </div>
        )}
        <h2>{headline}</h2>
        {aboutMe.map((line) => (
          <p key={line.id} className="note">
            {line.text}
          </p>
        ))}
        {member && (
          <p className="where" data-testid="incident-place">
            {spot.name} · 步行約 {Math.round(member.walkSec)} 秒
          </p>
        )}
        {!member && here && <p className="where">你現在約 {here.meters} 米。這一刻的通知名單裡沒有你。</p>}
        {mine === "refused" && (
          <p data-testid="refused-note">已記下：這次不去。沒有處分，也沒有拒絕次數上限。</p>
        )}
        <div className="stack tight">
          {showFetch && hasOthers && summary.needAed && (
            <button type="button" className="primary" data-testid="fetch" onClick={() => dispatch({ type: "respond", id: person.id, kind: "fetching" })}>
              {mine === "going" ? "改為去取 AED" : "我去取 AED"}
            </button>
          )}
          {showGo && member && (
            <button
              type="button"
              className={goPrimary ? "primary" : "secondary"}
              data-testid="go"
              onClick={() => dispatch({ type: "respond", id: person.id, kind: "going" })}
            >
              {state.alarm === "soft" ? "我去看一看" : mine === "refused" || mine === "fetching" ? "改為前往現場" : hasOthers ? "我也前往現場" : "我前往"}
            </button>
          )}
          {showFetch && !(hasOthers && summary.needAed) && (
            <button type="button" className="secondary" data-testid="fetch" onClick={() => dispatch({ type: "respond", id: person.id, kind: "fetching" })}>
              {mine === "going" ? "改為去取 AED" : "我去取 AED"}
            </button>
          )}
          {showRefuse && (
            <button type="button" className="quiet" data-testid="refuse" onClick={() => dispatch({ type: "respond", id: person.id, kind: "refused" })}>
              這次不去
            </button>
          )}
          {(mine === "going" || mine === "fetching") && witness(state) && (
            <button
              type="button"
              className="primary"
              data-testid="see-witness"
              onClick={() => {
                const next = witness(state)
                if (!next) return
                dispatch({ type: "select", id: next.person.id })
                dispatch({ type: "role", role: "aider" })
              }}
            >
              下一步：看{witness(state)?.person.name}的手機
            </button>
          )}
          {(mine === "going" || mine === "fetching") && (
            <button type="button" className="secondary" data-testid="arrive" onClick={() => dispatch({ type: "arrive", id: person.id })}>
              {state.arrived[person.id] ? "已按到達，還要現場的人確認" : mine === "fetching" ? "我已把 AED 帶到" : "我到達現場"}
            </button>
          )}
        </div>
        {member && (
          <div className="route-bar" aria-hidden="true">
            <span>你</span>
            <i />
            <span>{Math.round(member.walkSec)} 秒</span>
            <i />
            <span>求救點</span>
          </div>
        )}
        {state.alarm === "full" && (
          <p className="fine">
            若要取 AED，建議先去{suggestedAed().name}。來源：{suggestedAed().source}。{suggestedAed().tag}。離得近的機器不一定拿得到。
          </p>
        )}
        <MapView state={state} mode="self" selfId={person.id} />
        <p className="fine">這張圖只顯示你自己和求救點、AED。其他急救員的即時位置不會出現在你的手機上，也不會公開給路人。</p>
        {(mine === "going" || mine === "fetching") && (
          <p className="fine">按了到達也不會有徽章。要等現場的另一個人確認。確認之後，徽章代表{HONOUR_REWARDS}。</p>
        )}
        <p className="fine">
          {signalLabel(state)}。資格在示範裡標成已核實、仍有效。由誰認定尚未決定。只在自己去得了、現場也安全時才去。
        </p>
      </article>
      <Disclaimer />
    </div>
  )
}

export function CoordView({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const live = livePreview(state)
  const frozen = frozenMembers(state)
  const drift = driftLines(state)
  const loi = PEOPLE.find((person) => person.id === "loi")
  return (
    <div data-testid="role-coord">
      <Who>你正在看：整張圖</Who>
      <h2>人們正在走動</h2>
      <p className="note">這是示範用的協調視角，不是路人的手機。人物是模擬的，不是真實登記的急救員。即時位置只在這裡用來匹配。</p>
      <MapView state={state} mode="coord" />
      <p className="fine map-credit">
        底圖 © OpenStreetMap 貢獻者。圓點可點開說明，名字在下面的名單。步行和行車路線來自 FOSSGIS 公開路由（routing.openstreetmap.de），2026-12-17 查詢。綠線是取 AED 的步行，藍虛線是到正門的普通行車估計，不是調度。醫院在北面，可拖動地圖查看。
      </p>
      <div className="legend">
        <span><i className="swatch high" />高度警報</span>
        <span><i className="swatch strong" />較強通知</span>
        <span><i className="swatch normal" />普通通知或未通知</span>
        <span><i className="swatch quiet" />路人或資格過期</span>
        <span><i className="swatch aed" />AED，固定不動</span>
      </div>
      <p data-testid="live-nearest">
        這一刻步行最近的是{live[0]?.person.name}，路線約 {Math.round(live[0]?.walkSec ?? 0)} 秒，直線約 {live[0]?.meters ?? 0} 米。
      </p>
      <p className="fine" data-testid="batch-live">
        通知名單隨人員移動，按當刻的步行時間自動更新。步行時間用已查的路線，人在兩點之間時按比例估計。
      </p>
      {frozen.length > 0 && (
        <p data-testid="frozen-note">
          這一刻第一位是{frozen[0].person.name}。示範時間 {clockLabel(state.tick)}。
        </p>
      )}
      {drift.length > 0 && (
        <div className="drift" data-testid="drift">
          {drift.map((line) => (
            <p key={line.id}>{line.text}</p>
          ))}
        </div>
      )}
      {loi && state.alarm === "full" && (
        <p className="note" data-testid="not-notified">
          {loi.name}就在附近走動，但示範裡他的資格已過期，所以不通知。走得近也不會收到高度警報。
        </p>
      )}
      {frozen.length > 0 && (
        <div className="batch" data-testid="batch">
          <div className="batch-banner">
            <strong>{state.alarm === "soft" ? "同一秒送出，但不是高度警報" : "同一秒送出，不是一個一個問"}</strong>
            <span>
              {state.expanded ? `範圍已擴大，按這一刻共 ${frozen.length} 人` : `按這一刻的位置，通知 ${frozen.length} 人`}
            </span>
          </div>
          <ul>
            {frozen.map((member) => {
              const kind = responseOf(state, member.person.id)
              return (
                <li key={member.person.id}>
                  <button
                    type="button"
                    data-testid={`person-${member.person.id}`}
                    onClick={() => {
                      dispatch({ type: "select", id: member.person.id })
                      dispatch({ type: "role", role: "aider" })
                    }}
                  >
                    <span className={`tier-dot tier-${state.alarm === "soft" ? "soft" : member.tier}`} />
                    <span className="pname">{member.person.name}</span>
                    <span className="pmeta">
                      步行約 {Math.round(member.walkSec)} 秒
                      {member.ring === "wider" ? " · 外圈" : ""}
                    </span>
                    <span className={`pstate kind-${kind}`}>{responseLabel(kind, state.alarm)}</span>
                    {state.expanded && member.ring === "near" && kind === "none" && state.alarm === "full" && <span className="rering">再響一次</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <details>
        <summary>這一刻由近到遠（會跟著人移動）</summary>
        <ol className="live-rank" data-testid="live-rank">
          {rankedQualified(state).map((row) => (
            <li key={row.person.id} data-testid={`rank-${row.person.id}`}>
              {row.person.name} · {Math.round(row.walkSec)} 秒
            </li>
          ))}
        </ol>
      </details>
      <RescueTime walkSec={live[0]?.walkSec ?? 0} floorSec={spotOf(state).floorSec} name={live[0]?.person.name ?? "最近的人"} />
      <h3>真實地點</h3>
      <p className="fine">模擬人員沒有谷歌地圖連結。大廈管理處的房號未核實，所以也不附座標連結。沒有聯絡這些地方，沒有人同意接入。</p>
      <PlaceLinks />
      <Assume>10 人、3／3／4 的分級，以及 45 秒，都是試行假設。名單隨人移動自動更新，尚未定案。</Assume>
      <Disclaimer />
    </div>
  )
}

export function AedDesk({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const org = ORGS.find((item) => item.id === state.orgId) ?? ORGS[0]
  const mine = AEDS.filter((aed) => aed.orgId === org.id)
  const spot = spotOf(state)
  return (
    <div data-testid="role-aed">
      <Who>你正在看：AED 場地</Who>
      {state.scripted ? (
        <p data-testid="desk-clock">
          這頁跟沙盤同一條時間：{displayClock(state)}。下面是場地自己核對機器。沙盤裡這三台現在是：
          {aedVisuals(state).map((aed) => `${aed.code}號${aed.phase === "taken" ? "已取走" : aed.phase === "live" ? "正在響應" : aed.phase === "stopped" ? "已停止" : "尚未響應"}`).join("，")}。
        </p>
      ) : null}
      <h2>我負責的機器</h2>
      <p>選一個公開登記裡的場地。你只看到該處的 AED：位置、來源、能不能用、最後更新。沒有人同意接入。</p>
      <div className="spots" role="tablist" aria-label="場地">
        {ORGS.map((item) => (
          <button key={item.id} type="button" aria-pressed={item.id === org.id} data-testid={`org-${item.id}`} onClick={() => dispatch({ type: "org", id: item.id })}>
            {item.name}
          </button>
        ))}
      </div>
      <p className="fine">{org.who}。沒有任何組織同意接入。</p>
      <MapView state={state} mode="aed" />
      {mine.map((aed) => (
        <article key={aed.id} className={`aed-card status-${aed.status}`} data-testid={`desk-${aed.id}`}>
          <header>
            <h3>{aed.name}</h3>
            <span>{aed.tag}</span>
          </header>
          <p>來源：{aed.source}</p>
          <p>{aed.detail}</p>
          <p>最後更新：{state.aedChecked[aed.id] ? `示範 ${state.scripted ? displayClock(state) : clockLabel(state.tick)} 剛剛核對` : aed.updated}</p>
          <p className="meters">
            步行約 {formatSpan(aed.walkSec)}（路線 {aed.walkM} 米）。直線約 {metersBetween(aed, spot)} 米。近，不代表拿得到。
          </p>
          <p>
            <a href={googleHref(aed) ?? undefined} target="_blank" rel="noopener noreferrer">
              在谷歌地圖打開
            </a>
          </p>
          <button type="button" className="secondary" data-testid={`check-${aed.id}`} onClick={() => dispatch({ type: "check-aed", id: aed.id })}>
            {state.aedChecked[aed.id] ? "已核對，仍不保證拿得到" : "我剛核對過，機器還在"}
          </button>
        </article>
      ))}
      <Disclaimer />
    </div>
  )
}

export function HandoverView({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const rows = scoreRows(state)
  const verified = rows.filter((row) => row.badge)
  const onlyAccepted = rows.filter((row) => !row.badge)
  return (
    <div data-testid="role-handover">
      <Who>你正在看：交給救護人員</Who>
      {state.alarm === "none" ? (
        <>
          <h2>還沒有求救可交接</h2>
          <p>
            {state.scripted ? `沙盤時間 ${displayClock(state)}。求救發出之後，這張表才用同一條時間。` : "救護車由消防處經 999 調派。生命鏈Samery 不指揮車輛，也沒有接入消防處。"}
          </p>
        </>
      ) : (
        <article className="form">
          <h2>現場紀錄</h2>
          <p>救護車由消防處經 999 調派。這張表只說明已經做過的事，不指揮救護車。本示範沒有接入消防處。</p>
          <MapView state={state} mode="public" />
          <dl className="facts">
            <div>
              <dt>何時</dt>
              <dd>{state.scripted ? `沙盤時間 ${displayClock(state)}` : `示範 ${clockLabel(0)} 起，現在 ${clockLabel(state.tick)}`}</dd>
            </div>
            <div>
              <dt>位置</dt>
              <dd>
                {BUILDING.name} {BUILDING.address} · {spotOf(state).name}。示範情景，並非真實事件。送到{HOSPITAL.name}的普通行車估計是 {formatSpan(ROUTES.hospital.sec)}、{ROUTES.hospital.meters} 米，不是調度。
              </dd>
            </div>
            <div>
              <dt>信號</dt>
              <dd>{signalLabel(state)}</dd>
            </div>
            <div>
              <dt>999</dt>
              <dd>{state.called999 ? "現場記下已打" : "畫面上尚未勾選"}</dd>
            </div>
            <div>
              <dt>按壓</dt>
              <dd>{state.cpr ? "已開始" : "尚未在畫面上確認"}</dd>
            </div>
            <div>
              <dt>AED</dt>
              <dd>{state.aedHere ? "已帶到。有沒有電擊由機器判斷，這裡不填。" : "尚未帶到"}</dd>
            </div>
            <div>
              <dt>現場確認過</dt>
              <dd>{verified.map((row) => (state.scripted ? tailOf(row.id) : row.name)).join("、") || "還沒有"}</dd>
            </div>
            <div>
              <dt>只按了會去</dt>
              <dd>{onlyAccepted.map((row) => (state.scripted ? tailOf(row.id) : row.name)).join("、") || "沒有"}</dd>
            </div>
          </dl>
          {state.scripted ? (
            <p>這頁跟沙盤同一條時間。人物用電話末三碼，不寫模擬姓名。救護車仍不是這套系統調派的。</p>
          ) : (
            <RescueTime
              walkSec={rankedQualified(state)[0]?.walkSec ?? 0}
              floorSec={spotOf(state).floorSec}
              name={rankedQualified(state)[0]?.person.name ?? "最近的人"}
            />
          )}
          <h3>做過的事</h3>
          <ol className="timeline">
            {state.log.map((item, index) => (
              <li key={`${item.t}-${index}`}>
                <time>{item.t}</time>
                <span>{item.text}</span>
              </li>
            ))}
          </ol>
          <button type="button" className="primary" data-testid="handover-done" onClick={() => dispatch({ type: "handover" })}>
            {state.handedOver ? "看事後紀錄" : "救護人員已接手"}
          </button>
          {verified.length === 0 && <p className="fine">還沒有人被現場確認。可以照現況交接。只按了會去的人，仍然沒有徽章。</p>}
        </article>
      )}
      <Disclaimer />
    </div>
  )
}

export function RecordView({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const rows = scoreRows(state)
  const refused = Object.entries(state.responses)
    .filter(([, kind]) => kind === "refused")
    .map(([id]) => (state.scripted ? tailOf(id) : (PEOPLE.find((person) => person.id === id)?.name ?? id)))
  return (
    <div data-testid="role-record">
      <Who>你正在看：做完之後</Who>
      {state.scripted ? <DrillRecord state={state} /> : null}
      <h2>{state.handedOver ? "這次的紀錄" : "目前為止的紀錄"}</h2>
      {!state.handedOver && state.alarm !== "none" && <p className="note">救護人員尚未接手。下面已能看出：只按了會去，沒有徽章。</p>}
      {state.alarm === "none" && <p>還沒有這一次的求救。下面先把規則說清楚。</p>}
      {state.alarm === "soft" && <p className="pending-flag">這次仍待確認。待確認的查看不會發徽章。</p>}
      <div className="rules">
        <article className="rule no">
          <strong>只是按了會去</strong>
          <span>按了「我前往」或「我去取 AED」。紀錄上這叫接受通知。本身沒有徽章，也沒有獎勵。</span>
        </article>
        <article className="rule yes">
          <strong>現場有人確認</strong>
          <span>
            另一個人確認他確實到了，或把 AED 帶到。紀錄上這叫核實參與。才有徽章。徽章代表{HONOUR_REWARDS}。沒有可兌換積分、禮品積分或現金。
          </span>
        </article>
        <article className="rule near">
          <strong>人只是在附近</strong>
          <span>手機在附近，不能單獨領徽章。位置只用來匹配，不發獎。</span>
        </article>
      </div>
      <h3>這次按了會去的人</h3>
      {rows.length === 0 ? (
        <p>還沒有人按會去。拒絕的人不會出現在這張表裡。</p>
      ) : (
        <div className="table-wrap">
          <table className="score">
            <thead>
              <tr>
                <th>誰</th>
                <th>按了會去</th>
                <th>現場確認</th>
                <th>徽章</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} data-testid={`score-${row.id}`}>
                  <td>{state.scripted ? tailOf(row.id) : row.name}</td>
                  <td>{row.accepted}</td>
                  <td>{row.verified}</td>
                  <td>{row.badge ? <span className="badge">徽章</span> : "0"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>{refused.length > 0 ? `這次不去：${refused.join("、")}。沒有處分，也沒有次數上限。` : "這次還沒有人按不去。拒絕沒有處分，也沒有次數上限。"}</p>
      {state.scripted && (elapsedSec(state) ?? -1) >= MARK.noshow && (
        <p data-testid="no-show-record">接受後未到的人沒有徽章，也沒有獎勵，並且不記過。系統已立刻改派並擴大通知。</p>
      )}
      <h3>規則對照</h3>
      <p className="fine">下面兩列不是這次的人，用來把規則說清楚。</p>
      <div className="table-wrap">
        <table className="score contrast">
          <thead>
            <tr>
              <th>對照</th>
              <th>按了會去</th>
              <th>現場確認</th>
              <th>徽章</th>
            </tr>
          </thead>
          <tbody>
            <tr data-testid="contrast-accept">
              <td>只按了會去，沒有人確認到場</td>
              <td>是</td>
              <td>否</td>
              <td>0</td>
            </tr>
            <tr data-testid="contrast-near">
              <td>人只是在附近，沒有人確認他參與</td>
              <td>否</td>
              <td>否</td>
              <td>0</td>
            </tr>
          </tbody>
        </table>
      </div>
      <Assume>{`徽章代表${HONOUR_REWARDS}。沒有可兌換積分、禮品積分、現金，也沒有贊助機構的名字。由誰長期營運，尚未決定。`}</Assume>
      <button type="button" className="quiet" data-testid="restart" onClick={() => dispatch({ type: "restart" })}>
        重新看一次
      </button>
      <Disclaimer />
    </div>
  )
}
