import { type Dispatch } from "react"
import { AEDS, DEMO_CLOCK, NOT_NOTIFIED, suggestedAed, tierLabel } from "./data.ts"
import {
  type Action,
  type State,
  claimSummary,
  demoTime,
  notifiedCount,
  refusalCount,
  refusedNames,
  responseLabel,
  responseOf,
  scoreRows,
  selectedAider,
  signalLabel,
  spotOf,
  visibleAiders,
  witness,
} from "./model.ts"
import { Assume, Disclaimer, NetworkNodes, PlaceList, Who } from "./bits.tsx"
import { BatchList } from "./BatchList.tsx"

export function Scene({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  const self = state.sender === "self"
  const summary = claimSummary(state)
  const next = witness(state)
  const accepted = [...summary.going, ...summary.fetching]
  const nobody =
    state.alarm === "full" && summary.going.length === 0 && summary.fetching.length === 0
  return (
    <div data-testid="scene">
      <Who>
        {state.alarm === "soft"
          ? "你正在看：手錶佩戴者附近的人"
          : self
            ? "你正在看：求助的人，和身旁的人"
            : "你正在看：現場的人"}
      </Who>
      {accepted.length > 0 && (
        <section className="claim-status" data-testid="claim-status">
          <h2>現在的情況</h2>
          {summary.going.map((aider) => (
            <p key={aider.id}>
              {aider.name} 正在前往 · 約 {aider.meters} 米
            </p>
          ))}
          {summary.fetching.map((aider) => (
            <p key={aider.id}>
              {aider.name} 去取{suggestedAed().name}
            </p>
          ))}
          {summary.needAed && <p>仍需要人去取 AED。不必所有人都擠到現場。</p>}
          {next && (
            <button
              type="button"
              className="secondary"
              data-testid="see-witness"
              onClick={() => {
                dispatch({ type: "select", id: next.id })
                dispatch({ type: "view", view: "aider" })
              }}
            >
              看{next.name}的畫面：會顯示有人正在路上
            </button>
          )}
          {state.alarm === "full" && (
            <div className="verify-list">
              <h3>請現場的人核實</h3>
              <p>到場要由另一個人確認。只靠手機位置不行。確認之後才有徽章。</p>
              {accepted.map((aider) => (
                <div key={aider.id} className="verify-row">
                  <span>
                    {aider.name} · {responseLabel(responseOf(state, aider.id), state.alarm)}
                    {state.arrived[aider.id] ? " · 本人按了到達" : ""}
                  </span>
                  {state.verified[aider.id] ? (
                    <strong className="badge">已核實</strong>
                  ) : (
                    <button
                      type="button"
                      data-testid={`verify-${aider.id}`}
                      onClick={() => dispatch({ type: "verify", id: aider.id })}
                    >
                      確認這位確實參與
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {state.alarm === "soft" && (
        <p className="pending-flag" data-testid="pending-flag">
          待確認 · 不是已確認的心臟驟停
        </p>
      )}
      {state.alarm === "full" && state.sender === "watch" && (
        <p className="note">這則由手錶開始。有人在現場確認之後，才發出下面的通知。</p>
      )}

      <section className="call999">
        <p className="num" aria-hidden="true">
          999
        </p>
        <h2>請先打 999</h2>
        <p>
          {self
            ? "若你還能說話，請打 999，或把電話交給身旁的人。"
            : "香港的緊急電話是 999。請用自己的電話打，開擴音，說出現在的位置。"}
        </p>
        <p>這一頁不會撥號。救護車由消防處調派。鄰援沒有接入消防處，也不調度車輛。</p>
        <button
          type="button"
          data-testid="called-999"
          aria-pressed={state.called999}
          onClick={() => dispatch({ type: "toggle", key: "called999" })}
        >
          {state.called999 ? "已記下：打了 999" : "我已打 999"}
        </button>
      </section>

      <section className="cpr">
        <h2>然後開始胸外按壓</h2>
        {state.alarm === "soft" && <p>如果眼前的人已經倒下，不要等系統確認。</p>}
        <ol>
          <li>沒有反應、沒有正常呼吸，就開始按。</li>
          <li>雙手交疊，放在胸口中央，用力、快速，讓胸口回彈。</li>
          <li>AED 送到就打開，照機器的聲音做。不要自己判斷要不要電擊。</li>
        </ol>
        <p className="fine">這是很短的現場提示，不能代替救護員，也不是證書課程。</p>
        <button
          type="button"
          className="secondary"
          data-testid="cpr"
          aria-pressed={state.cpr}
          onClick={() => dispatch({ type: "toggle", key: "cpr" })}
        >
          {state.cpr ? "已記下：開始按壓" : "已開始按壓"}
        </button>
      </section>

      <section className="aed-list" data-testid="aed-list">
        <h2>附近的 AED</h2>
        <p className="fine">
          這些機器和機構都是虛構示範，不是官方清單，也沒有任何組織同意提供資料。示範時間 {DEMO_CLOCK}。
        </p>
        {AEDS.map((aed) => (
          <article key={aed.id} className={`aed-card status-${aed.status}`} data-testid={`aed-${aed.id}`}>
            <header>
              <h3>{aed.name}</h3>
              <span>{aed.tag}</span>
            </header>
            <p className="meters">約 {aed.meters} 米</p>
            <p>來源：{aed.source}</p>
            <p>{aed.detail}</p>
          </article>
        ))}
        <button
          type="button"
          className="quiet"
          data-testid="aed-here"
          aria-pressed={state.aedHere}
          onClick={() => dispatch({ type: "toggle", key: "aedHere" })}
        >
          {state.aedHere ? "已記下：AED 帶到了" : "AED 已經帶到現場"}
        </button>
      </section>

      <BatchList
        state={state}
        dispatch={dispatch}
        afterBanner={
          <div className="stack tight">
            <button
              type="button"
              className={state.alarm === "soft" ? "secondary" : "primary"}
              data-testid="open-aider"
              onClick={() => dispatch({ type: "view", view: "aider" })}
            >
              看急救員的畫面
            </button>
            <p className="fine">
              {state.alarm === "soft"
                ? "先看阿霖。他只收到「請看一看」，不是全屏高度警報。"
                : "先看最近的阿霖。他收到的是高度警報。點下面的名字，可以比較三種通知。"}
            </p>
            {nobody && !state.expanded && (
              <button
                type="button"
                className="secondary"
                data-testid="expand"
                onClick={() => dispatch({ type: "expand" })}
              >
                改看另一條路：45 秒內沒有人認領
              </button>
            )}
            {state.alarm === "soft" && (
              <>
                <button
                  type="button"
                  className="primary"
                  data-testid="watch-confirm"
                  onClick={() => dispatch({ type: "watch-confirm" })}
                >
                  現場確認：需要幫助
                </button>
                <button
                  type="button"
                  className="quiet"
                  data-testid="watch-down"
                  onClick={() => dispatch({ type: "watch-down" })}
                >
                  佩戴者沒事，結束這次信號
                </button>
              </>
            )}
          </div>
        }
      />

      {Object.values(state.verified).some(Boolean) && (
        <button
          type="button"
          className="secondary handover-jump"
          onClick={() => dispatch({ type: "view", view: "handover" })}
        >
          可以交給救護人員了
        </button>
      )}

      <details className="correct">
        <summary>位置不準？改正</summary>
        <p>現在是{spotOf(state).name}。急救員會看到改正後的位置。</p>
        <PlaceList state={state} dispatch={dispatch} />
      </details>
      <Disclaimer />
    </div>
  )
}

export function AiderView({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  const aider = selectedAider(state)
  const spot = spotOf(state)
  const summary = claimSummary(state)
  const mine = responseOf(state, aider.id)
  const otherGoing = summary.going.filter((item) => item.id !== aider.id)
  const otherFetching = summary.fetching.filter((item) => item.id !== aider.id)
  const hasOthers = otherGoing.length > 0 || otherFetching.length > 0
  const screaming =
    state.alarm === "full" &&
    aider.tier === "high" &&
    mine === "none" &&
    !hasOthers
  const showGo = mine !== "going"
  const showFetch = state.alarm === "full" && mine !== "fetching"
  const showRefuse = mine !== "refused"
  const goPrimary = showGo && !(otherGoing.length > 0 && summary.needAed && showFetch)
  const suggested = suggestedAed()
  const tone = screaming
    ? "siren"
    : state.alarm === "soft"
      ? "soft"
      : mine === "going" || mine === "fetching"
        ? "go"
        : hasOthers
          ? "update"
          : aider.tier

  const headline =
    mine === "going"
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
              : tierLabel(aider.tier)

  const otherText = [
    otherGoing.length > 0 ? `${otherGoing.map((item) => item.name).join("、")}已前往現場` : "",
    otherFetching.length > 0 ? `${otherFetching.map((item) => item.name).join("、")}去取 AED` : "",
  ]
    .filter(Boolean)
    .join("，")

  return (
    <div data-testid="aider">
      <Who>你正在看：急救員 {aider.name}</Who>
      <div className="picker" role="tablist" aria-label="被通知的急救員">
        {visibleAiders(state).map((person) => (
          <button
            key={person.id}
            type="button"
            role="tab"
            aria-selected={person.id === aider.id}
            data-testid={`aider-tab-${person.id}`}
            className={person.id === aider.id ? "on" : ""}
            onClick={() => dispatch({ type: "select", id: person.id })}
          >
            <span className={`tier-dot tier-${state.alarm === "soft" ? "soft" : person.tier}`} />
            {person.name}
            <small>{state.alarm === "soft" ? "請看一看" : tierLabel(person.tier)}</small>
          </button>
        ))}
      </div>
      <p className="fine">點名字可以比較通知有多響。拒絕任何一位都可以，沒有次數上限。</p>

      <article className={`aider-card tone-${tone}`} data-testid="aider-card">
        {state.alarm === "soft" && (
          <p className="pending-flag" data-testid="pending-flag">
            待確認 · 不是已確認的心臟驟停
          </p>
        )}
        {hasOthers && (
          <div className="others" data-testid="others-banner">
            <strong>{otherText}。</strong>
            <span>
              {summary.needAed && mine !== "fetching"
                ? "仍需要人去取 AED。"
                : "不必所有人都擠到同一處。"}
            </span>
          </div>
        )}
        {headline !== tierLabel(aider.tier) && state.alarm === "full" && (
          <p className="tier-name">你原本收到的是{tierLabel(aider.tier)}</p>
        )}
        {state.alarm === "soft" && <p className="tier-name">這次不是高度警報</p>}
        <h2>{headline}</h2>
        <p className="where" data-testid="incident-place">
          {spot.name}
        </p>
        <p className="distance">約 {aider.meters} 米</p>
        <div className="route-bar" aria-hidden="true">
          <span>你</span>
          <i />
          <span>{aider.meters} 米</span>
          <i />
          <span>求救點</span>
        </div>
        {state.expanded && mine === "none" && aider.ring === "near" && state.alarm === "full" && (
          <p>範圍已擴大。你這裡會再響一次。仍然可以不去。</p>
        )}
        {mine === "refused" && (
          <p data-testid="refused-note">
            已記下：這次不去。沒有處分，也沒有拒絕次數上限。這次已有 {refusalCount(state)} 人按了不去。
          </p>
        )}

        <div className="stack tight">
          {showFetch && otherGoing.length > 0 && summary.needAed && (
            <button
              type="button"
              className="primary"
              data-testid="fetch"
              onClick={() => dispatch({ type: "respond", id: aider.id, kind: "fetching" })}
            >
              {mine === "going" ? "改為去取 AED" : "我去取 AED"}
            </button>
          )}
          {showGo && (
            <button
              type="button"
              className={goPrimary ? "primary" : "secondary"}
              data-testid="go"
              onClick={() => dispatch({ type: "respond", id: aider.id, kind: "going" })}
            >
              {state.alarm === "soft"
                ? "我去看一看"
                : mine === "refused" || mine === "fetching"
                  ? "改為前往現場"
                  : otherGoing.length > 0
                    ? "我也前往現場"
                    : "我前往"}
            </button>
          )}
          {showFetch && !(otherGoing.length > 0 && summary.needAed) && (
            <button
              type="button"
              className="secondary"
              data-testid="fetch"
              onClick={() => dispatch({ type: "respond", id: aider.id, kind: "fetching" })}
            >
              {mine === "going" ? "改為去取 AED" : "我去取 AED"}
            </button>
          )}
          {showRefuse && (
            <button
              type="button"
              className="quiet"
              data-testid="refuse"
              onClick={() => dispatch({ type: "respond", id: aider.id, kind: "refused" })}
            >
              這次不去
            </button>
          )}
          {(mine === "going" || mine === "fetching") && (
            <button
              type="button"
              className="secondary"
              data-testid="arrive"
              onClick={() => dispatch({ type: "arrive", id: aider.id })}
            >
              {state.arrived[aider.id]
                ? "已按到達，仍未核實"
                : mine === "fetching"
                  ? "我已把 AED 帶到"
                  : "我到達現場"}
            </button>
          )}
        </div>
        {(mine === "going" || mine === "fetching") && (
          <p className="fine">按到達不會得到徽章。要等現場的另一個人確認，才算核實參與。</p>
        )}
        <p className="fine">
          {signalLabel(state)}。資格在示範裡標成已核實、仍有效。由誰認定尚未決定。你的即時位置不會公開給路人。只在自己去得了、現場也安全時才去。
        </p>

        {state.alarm === "full" && (
          <details className="aed-fold" open={mine === "fetching" || (otherGoing.length > 0 && summary.needAed)}>
            <summary>附近的 AED 和來源</summary>
            <p>
              建議先去：{suggested.name}。來源：{suggested.source}。{suggested.tag}。
            </p>
            <ul>
              {AEDS.filter((aed) => !aed.suggested).map((aed) => (
                <li key={aed.id}>
                  {aed.name} · {aed.tag} · {aed.source}
                </li>
              ))}
            </ul>
          </details>
        )}

        {summary.going.length === 0 && summary.fetching.length === 0 && state.alarm === "full" && !state.expanded && (
          <button type="button" className="secondary" data-testid="expand" onClick={() => dispatch({ type: "expand" })}>
            若一直沒有人認領，45 秒後擴大範圍
          </button>
        )}
      </article>
      <Disclaimer />
    </div>
  )
}

export function NetworkStory({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  const nobody =
    state.alarm === "full" &&
    claimSummary(state).going.length === 0 &&
    claimSummary(state).fetching.length === 0
  return (
    <div data-testid="network">
      <Who>你正在看：這次求救的網絡</Who>
      <h2>人、AED、急救員，之後還有救護交接</h2>
      <p>
        圖上的急救員只給正在看示範的人。路人的畫面只看到 AED，和有沒有人正在前往，看不到每人的即時位置。
      </p>
      <p data-testid="notify-count">
        {state.alarm === "soft"
          ? `現在只通知 ${notifiedCount(state)} 人，請他們看一看。`
          : `這一輪通知 ${notifiedCount(state)} 人，同時送出。`}
      </p>
      <BatchList state={state} dispatch={dispatch} />
      {state.alarm === "full" && (
        <p className="note" data-testid="not-notified">
          {NOT_NOTIFIED.name}在附近約 {NOT_NOTIFIED.meters} 米，但{NOT_NOTIFIED.reason}。資格過期不會收到高度警報。
        </p>
      )}
      {state.expanded && (
        <p className="note" data-testid="expanded-note">
          通知範圍已擴大。外圈 6 人與這一輪同時收到，不是逐個詢問。未回應的人會再響一次，這不是處分。
        </p>
      )}
      <Assume>10 人、3／3／4 的分級，以及 45 秒，都是試行起點，尚未定案。</Assume>
      {nobody && !state.expanded && (
        <button type="button" className="secondary" data-testid="expand" onClick={() => dispatch({ type: "expand" })}>
          45 秒內沒有人認領，擴大範圍
        </button>
      )}
      {state.expanded && nobody && (
        <button
          type="button"
          className="primary"
          onClick={() => {
            dispatch({ type: "select", id: "hei" })
            dispatch({ type: "view", view: "aider" })
          }}
        >
          看外圈的阿希
        </button>
      )}
      <Disclaimer />
    </div>
  )
}

export function Handover({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  const rows = scoreRows(state)
  const verified = rows.filter((row) => row.badge)
  const onlyAccepted = rows.filter((row) => !row.badge)
  return (
    <div data-testid="handover">
      <Who>你正在看：交給救護人員的紀錄</Who>
      <article className="form">
        <h2>現場紀錄</h2>
        <p>救護車由消防處經 999 調派。這張表只說明已經做過的事，不指揮救護車。本示範沒有接入消防處。</p>
        <dl className="facts">
          <div>
            <dt>何時</dt>
            <dd>示範 {DEMO_CLOCK} 發出</dd>
          </div>
          <div>
            <dt>位置</dt>
            <dd>{spotOf(state).name}（虛構）</dd>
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
            <dt>核實參與</dt>
            <dd>{verified.map((row) => row.name).join("、") || "還沒有"}</dd>
          </div>
          <div>
            <dt>只接受了通知</dt>
            <dd>{onlyAccepted.map((row) => row.name).join("、") || "沒有"}</dd>
          </div>
          <div>
            <dt>這次不去</dt>
            <dd>{refusedNames(state).join("、") || "沒有"}。不去沒有處分。</dd>
          </div>
        </dl>
        <h3>時間線</h3>
        <ol className="timeline">
          {state.log.map((item, index) => (
            <li key={`${item.m}-${index}`}>
              <time>{demoTime(item.m)}</time>
              <span>{item.text}</span>
            </li>
          ))}
        </ol>
        <button type="button" className="primary" data-testid="handover-done" onClick={() => dispatch({ type: "handover" })}>
          {state.handedOver ? "看事後紀錄" : "救護人員已接手"}
        </button>
        {verified.length === 0 && (
          <p className="fine">還沒有人被現場確認。可以照現況交接。只按了接受的人，仍然沒有徽章。</p>
        )}
      </article>
      <Disclaimer />
    </div>
  )
}

export function RecordView({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  const rows = scoreRows(state)
  const refused = refusedNames(state)
  return (
    <div data-testid="record">
      <Who>你正在看：事後紀錄</Who>
      <h2>{state.handedOver ? "這次的紀錄" : "目前為止的紀錄"}</h2>
      {!state.handedOver && <p className="note">救護人員尚未接手。下面已能看出：接受通知本身沒有徽章。</p>}
      {state.alarm === "soft" && <p className="pending-flag">這次仍待確認。待確認的查看不會發徽章。</p>}

      <div className="rules">
        <article className="rule no">
          <strong>接受通知</strong>
          <span>按了「我前往」或「我去取 AED」。本身沒有徽章，榮譽分是 0。</span>
        </article>
        <article className="rule yes">
          <strong>核實參與</strong>
          <span>現場的另一個人確認這個人確實到了，或把 AED 帶到。才有徽章。</span>
        </article>
        <article className="rule near">
          <strong>只是位置接近</strong>
          <span>手機在附近，不能單獨領獎。位置只說明人到過一帶。</span>
        </article>
      </div>

      <h3>這次你按下的人</h3>
      {rows.length === 0 ? (
        <p>還沒有人接受通知。拒絕的人不會出現在榮譽表裡。</p>
      ) : (
        <div className="table-wrap">
          <table className="score">
            <thead>
              <tr>
                <th>誰</th>
                <th>接受通知</th>
                <th>核實參與</th>
                <th>榮譽</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} data-testid={`score-${row.id}`}>
                  <td>{row.name}</td>
                  <td>{row.accepted}</td>
                  <td>{row.verified}</td>
                  <td>{row.badge ? <span className="badge">徽章</span> : "0"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p>{refused.length > 0 ? `這次不去：${refused.join("、")}。沒有處分，也沒有次數上限。` : "這次還沒有人按不去。"}</p>

      <h3>規則對照</h3>
      <p className="fine">下面兩列不是這次的人，用來把規則說清楚。</p>
      <div className="table-wrap">
        <table className="score contrast">
          <thead>
            <tr>
              <th>對照</th>
              <th>接受通知</th>
              <th>核實參與</th>
              <th>榮譽</th>
            </tr>
          </thead>
          <tbody>
            <tr data-testid="contrast-accept">
              <td>只按了接受，沒有人確認到場</td>
              <td>是</td>
              <td>否</td>
              <td>0</td>
            </tr>
            <tr data-testid="contrast-near">
              <td>手機曾在海傍道附近，沒有人確認他參與</td>
              <td>否</td>
              <td>否</td>
              <td>0</td>
            </tr>
          </tbody>
        </table>
      </div>

      <Assume>榮譽只是徽章，不發現金。沒有任何贊助機構。由誰長期營運，尚未決定。</Assume>
      <NetworkNodes />
      <p>AED 和受過訓練的人越密，一個求救點附近越可能找得到幫手。這仍然不保證有人到場。</p>
      <div className="stack tight">
        {!state.handedOver && (
          <button type="button" className="secondary" onClick={() => dispatch({ type: "view", view: "handover" })}>
            前往交接
          </button>
        )}
        <button type="button" className="quiet" data-testid="restart" onClick={() => dispatch({ type: "restart" })}>
          再看一次這次求救
        </button>
      </div>
      <Disclaimer />
    </div>
  )
}
