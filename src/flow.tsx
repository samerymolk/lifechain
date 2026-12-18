import { type Dispatch } from "react"
import { DEMO_CLOCK } from "./data.ts"
import { type Action, type State, spotOf } from "./model.ts"
import { Assume, Disclaimer, NetworkNodes, PlaceList, Who } from "./bits.tsx"
import { MapView } from "./MapView.tsx"

export function Intro({ dispatch }: { dispatch: Dispatch<Action> }) {
  return (
    <div className="narrow" data-testid="intro">
      <p className="kicker">一次示範情景，並非真實事件</p>
      <h1>觀塘工廈，一場可播放的沙盤。</h1>
      <p className="lede">
        生命鏈Samery 用公開地圖演練一次心臟驟停。人物的反應都是模擬的，而且會畫在地圖上。它不能代替 999，也不指揮救護車。
      </p>
      <p>請先選一個視角。三個視角看同一條時間線。右上角可以隨時「重新看一次」。</p>
      <div className="stack">
        <button type="button" className="primary" data-testid="start-bystander" onClick={() => dispatch({ type: "start-drill", role: "scene", sender: "bystander" })}>
          現場求救者：我是路人
        </button>
        <button type="button" className="secondary" data-testid="start-self" onClick={() => dispatch({ type: "start-drill", role: "scene", sender: "self" })}>
          現場求救者：我自己需要幫助
        </button>
        <button type="button" className="secondary" data-testid="enter-aider" onClick={() => dispatch({ type: "start-drill", role: "aider", sender: "bystander" })}>
          附近急救員
        </button>
        <button type="button" className="secondary" data-testid="enter-coord" onClick={() => dispatch({ type: "start-drill", role: "coord", sender: "bystander" })}>
          醫療系統總覽
        </button>
        <button type="button" className="quiet" data-testid="start-watch" onClick={() => dispatch({ type: "start", sender: "watch" })}>
          <span className="mini-stamp">待確認</span>
          另一條路：手錶自動信號
        </button>
      </div>
      <h2>其他畫面</h2>
      <div className="stack">
        <button type="button" className="secondary" data-testid="enter-aed" onClick={() => dispatch({ type: "start-drill", role: "aed", sender: "bystander" })}>
          AED 場地
        </button>
        <button type="button" className="quiet" data-testid="enter-handover" onClick={() => dispatch({ type: "start-drill", role: "handover", sender: "bystander" })}>
          交給救護人員
        </button>
        <button type="button" className="quiet" data-testid="enter-record" onClick={() => dispatch({ type: "start-drill", role: "record", sender: "bystander" })}>
          做完之後的紀錄
        </button>
      </div>
      <p className="fine">手錶不會被當成已確認的心臟驟停。人物是模擬的。地點用真實地圖，這不是真實發生的事故。</p>
      <NetworkNodes />
      <Assume>右上角「還沒決定的事」裡的六項，都只是試行假設，不是已經定案。</Assume>
      <Disclaimer />
    </div>
  )
}

export function Locate({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const self = state.sender === "self"
  const spot = spotOf(state)
  return (
    <div className="narrow" data-testid="locate">
      <Who>{self ? "你正在看：需要幫助的人" : "你正在看：路人"}</Who>
      <h1>{self ? "我需要幫助" : "有人倒下了"}</h1>
      <p className="lede">
        {self
          ? "你在觀塘開源道62號駱駝漆大廈第一座裡感到不適，想讓附近的人知道你在哪一層。"
          : "你在觀塘開源道62號駱駝漆大廈第一座。同一層有人突然沒有反應。這是示範，不是真實事故。"}
      </p>
      <p className="place-now">
        現在的位置：<strong>{spot.name}</strong>
      </p>
      <p>位置不準的話，先選下面其中一個。發出之後按當刻誰最近通知，人一走動名單會跟著變。</p>
      <PlaceList state={state} dispatch={dispatch} />
      <button type="button" className="primary" data-testid="send-signal" onClick={() => dispatch({ type: "send" })}>
        發出求救
      </button>
      <p className="fine">最近約 10 位會在同一秒收到，不是等一個人回覆才找下一個。示範時間約 {DEMO_CLOCK}。</p>
      <MapView state={state} mode="pick" />
      <Assume>冷啟動方向：先在有固定 AED、有管理員的地方試，例如大型屋苑、商場或寫字樓，再加上附近已受訓的人。具體哪一處真實試點仍未選定。觀塘工廈 8 樓只是示範情景。</Assume>
      <Disclaimer />
    </div>
  )
}

export function WatchScreen({ state, dispatch }: { state: State; dispatch: Dispatch<Action> }) {
  const spot = spotOf(state)
  return (
    <div className="narrow" data-testid="watch">
      <Who>你正在看：手錶信號</Who>
      <p className="pending-flag" data-testid="pending-flag">
        待確認
      </p>
      <h1>手錶偵測到長時間沒有活動</h1>
      <p className="lede">這不是已確認的心臟驟停。系統不會因此發出全屏高度警報。</p>
      <p className="place-now">
        佩戴者的位置：<strong>{spot.name}</strong>
      </p>
      <p>請選下面其中一件。</p>
      <div className="stack">
        <button type="button" className="primary" data-testid="watch-confirm" onClick={() => dispatch({ type: "watch-confirm" })}>
          現場的人看過：需要幫助
        </button>
        <button type="button" className="secondary" data-testid="watch-soft" onClick={() => dispatch({ type: "watch-soft" })}>
          還沒有人確認，先請附近的人看一看
        </button>
        <button type="button" className="quiet" data-testid="watch-down" onClick={() => dispatch({ type: "watch-down" })}>
          佩戴者說：我沒事
        </button>
      </div>
      <p className="fine">若眼前已經有人倒下，不要等系統確認，直接打 999。</p>
      <PlaceList state={state} dispatch={dispatch} />
      <MapView state={state} mode="pick" />
      <Assume>手錶可以並行準備，但不作為第一個入口。手錶信號維持待確認，不當成已確認的心臟驟停。</Assume>
      <Disclaimer />
    </div>
  )
}

export function StoodDown({ dispatch }: { dispatch: Dispatch<Action> }) {
  return (
    <div className="narrow" data-testid="stood-down">
      <Who>手錶信號已結束</Who>
      <h1>佩戴者表示沒事</h1>
      <p className="lede">沒有發出高度警報。這次不記過。</p>
      <p>若同一個來源之後反覆發出明顯不實的信號，系統會少把它打成高度警報。任何人仍然可以自己打 999，也可以改用主動求救。</p>
      <div className="stack">
        <button type="button" className="primary" data-testid="start-bystander" onClick={() => dispatch({ type: "start", sender: "bystander" })}>
          改由路人發出一次求救
        </button>
        <button type="button" className="quiet" data-testid="restart" onClick={() => dispatch({ type: "restart" })}>
          回到開頭
        </button>
      </div>
      <Disclaimer />
    </div>
  )
}
