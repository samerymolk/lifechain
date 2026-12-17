import { type Dispatch } from "react"
import { DEMO_CLOCK } from "./data.ts"
import { type Action, type State, spotOf } from "./model.ts"
import { Assume, Disclaimer, NetworkNodes, PlaceList, Who } from "./bits.tsx"
import { MapView } from "./MapView.tsx"

export function Intro({ dispatch }: { dispatch: Dispatch<Action> }) {
  return (
    <div className="narrow" data-testid="intro">
      <p className="kicker">一次虛構的求救</p>
      <h1>有人倒下。附近的人要同時知道。</h1>
      <p className="lede">
        生命鏈Samery 幫現場的人找到附近的急救員和 AED，再把做過的事交給救護人員。它不能代替 999，也不保證有人趕到。
      </p>
      <p>請先選你是誰。看的時候，右上角可以隨時「重新看一次」。</p>
      <div className="stack">
        <button
          type="button"
          className="primary"
          data-testid="start-bystander"
          onClick={() => dispatch({ type: "start", sender: "bystander" })}
        >
          我是路人，有人倒下了
        </button>
        <button
          type="button"
          className="secondary"
          data-testid="start-self"
          onClick={() => dispatch({ type: "start", sender: "self" })}
        >
          我自己需要幫助
        </button>
        <button
          type="button"
          className="quiet"
          data-testid="start-watch"
          onClick={() => dispatch({ type: "start", sender: "watch" })}
        >
          <span className="mini-stamp">待確認</span>
          另一條路：手錶自動信號
        </button>
      </div>
      <p className="fine">手錶不會被當成已確認的心臟驟停。主要還是有人自己求救。</p>
      <h2>接著會看到</h2>
      <ol className="path">
        <li>發出求救，並可以改正位置</li>
        <li>最近約 10 人同時收到，近的較響</li>
        <li>有人說會去，其他人立刻看到；沒人去就擴大範圍</li>
        <li>現場的人打 999、按壓、找 AED</li>
        <li>交給救護人員。只有現場確認過的人有徽章</li>
      </ol>
      <NetworkNodes />
      <Assume>右上角「還沒決定的事」裡的六項，都只是試行假設，不是已經定案。</Assume>
      <Disclaimer />
      <p className="fine">人物、地點、AED 和機構都是虛構的示範。</p>
    </div>
  )
}

export function Locate({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  const self = state.sender === "self"
  const spot = spotOf(state)
  return (
    <div className="narrow" data-testid="locate">
      <Who>{self ? "你正在看：需要幫助的人" : "你正在看：路人"}</Who>
      <h1>{self ? "我需要幫助" : "有人倒下了"}</h1>
      <p className="lede">
        {self
          ? "你感到不適，想讓附近的人知道你在哪裡。若你之後無法再看手機，這則求救會留下。"
          : "你在海傍廣場一帶。前面的人沒有回應。你現在可以發出求救。"}
      </p>
      <p className="place-now">
        現在的位置：<strong>{spot.name}</strong>
      </p>
      <p>位置不準的話，先選下面其中一個，再發出求救。</p>
      <PlaceList state={state} dispatch={dispatch} />
      <button
        type="button"
        className="primary"
        data-testid="send-signal"
        onClick={() => dispatch({ type: "send" })}
      >
        發出求救
      </button>
      <p className="fine">發出後，最近約 10 位急救員會在同一秒收到，不是等一個人回覆才找下一個。</p>
      <MapView state={state} dispatch={dispatch} mode="pick" />
      <p className="fine">也可以點地圖上的地點。這是虛構的海傍廣場，不是真實案件。示範時間 {DEMO_CLOCK}。</p>
      <Assume>街頭也可以由路人發起。真實第一個試點尚未決定。</Assume>
      <Disclaimer />
    </div>
  )
}

export function WatchScreen({
  state,
  dispatch,
}: {
  state: State
  dispatch: Dispatch<Action>
}) {
  const spot = spotOf(state)
  return (
    <div className="narrow" data-testid="watch">
      <Who>你正在看：手錶信號</Who>
      <p className="pending-flag" data-testid="pending-flag">
        待確認
      </p>
      <h1>手錶偵測到長時間沒有活動</h1>
      <p className="lede">這不是已確認的心臟驟停。系統不會因此向附近的人發出全屏高度警報。</p>
      <p className="place-now">
        佩戴者的位置：<strong>{spot.name}</strong>
      </p>
      <p>請選下面其中一件。</p>
      <div className="stack">
        <button
          type="button"
          className="primary"
          data-testid="watch-confirm"
          onClick={() => dispatch({ type: "watch-confirm" })}
        >
          現場的人看過：需要幫助
        </button>
        <button
          type="button"
          className="secondary"
          data-testid="watch-soft"
          onClick={() => dispatch({ type: "watch-soft" })}
        >
          還沒有人確認，先請附近的人看一看
        </button>
        <button
          type="button"
          className="quiet"
          data-testid="watch-down"
          onClick={() => dispatch({ type: "watch-down" })}
        >
          佩戴者說：我沒事
        </button>
      </div>
      <p className="fine">若眼前已經有人倒下，不要等系統確認，直接打 999。</p>
      <PlaceList state={state} dispatch={dispatch} />
      <MapView state={state} dispatch={dispatch} mode="pick" />
      <Assume>第一版是否包含手錶，尚未決定。這裡先把兩條路都做出來。</Assume>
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
      <p>
        若同一個來源之後反覆發出明顯不實的信號，系統會少把它打成高度警報。任何人仍然可以自己打 999，也可以改用主動求救。
      </p>
      <div className="stack">
        <button
          type="button"
          className="primary"
          data-testid="start-bystander"
          onClick={() => dispatch({ type: "start", sender: "bystander" })}
        >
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
