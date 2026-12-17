import {
  AIDERS,
  type Aider,
  SOFT_IDS,
  type Spot,
  spotById,
} from "./data.ts"

export type Sender = "bystander" | "self" | "watch"
export type Screen = "intro" | "locate" | "watch" | "down" | "app"
export type View = "scene" | "aider" | "network" | "handover" | "record"
export type ResponseKind = "none" | "refused" | "going" | "fetching"
export type Alarm = "none" | "soft" | "full"

export interface LogItem {
  m: number
  text: string
}

export interface State {
  screen: Screen
  sender: Sender
  spotId: string
  alarm: Alarm
  view: View
  selectedId: string
  responses: Record<string, ResponseKind>
  arrived: Record<string, boolean>
  verified: Record<string, boolean>
  expanded: boolean
  called999: boolean
  cpr: boolean
  aedHere: boolean
  handedOver: boolean
  sheet: boolean
  minute: number
  log: LogItem[]
}

export type ToggleKey = "called999" | "cpr" | "aedHere"

export type Action =
  | { type: "start"; sender: Sender }
  | { type: "spot"; id: string }
  | { type: "send" }
  | { type: "watch-soft" }
  | { type: "watch-confirm" }
  | { type: "watch-down" }
  | { type: "view"; view: View }
  | { type: "select"; id: string }
  | { type: "respond"; id: string; kind: Exclude<ResponseKind, "none"> }
  | { type: "arrive"; id: string }
  | { type: "verify"; id: string }
  | { type: "expand" }
  | { type: "toggle"; key: ToggleKey }
  | { type: "handover" }
  | { type: "sheet"; open: boolean }
  | { type: "restart" }

export const initialState: State = {
  screen: "intro",
  sender: "bystander",
  spotId: "gate",
  alarm: "none",
  view: "scene",
  selectedId: "lam",
  responses: {},
  arrived: {},
  verified: {},
  expanded: false,
  called999: false,
  cpr: false,
  aedHere: false,
  handedOver: false,
  sheet: false,
  minute: 0,
  log: [],
}

function log(state: State, text: string, extra: Partial<State>): State {
  const minute = state.minute + 1
  return {
    ...state,
    ...extra,
    minute,
    log: [...state.log, { m: minute, text }],
  }
}

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case "start":
      return {
        ...initialState,
        sender: action.sender,
        screen: action.sender === "watch" ? "watch" : "locate",
        sheet: state.sheet,
      }
    case "restart":
      return { ...initialState, sheet: state.sheet }
    case "sheet":
      return { ...state, sheet: action.open }
    case "spot": {
      if (action.id !== "gate" && action.id !== "crossing" && action.id !== "exit") return state
      if (action.id === state.spotId) return state
      if (state.screen !== "app") return { ...state, spotId: action.id }
      return log(state, `現場把位置改為${spotById(action.id).name}。`, {
        spotId: action.id,
      })
    }
    case "send":
      return {
        ...initialState,
        screen: "app",
        sender: state.sender === "watch" ? "bystander" : state.sender,
        spotId: state.spotId,
        alarm: "full",
        view: "scene",
        sheet: state.sheet,
        log: [
          {
            m: 0,
            text:
              state.sender === "self"
                ? "本人發出求救，並附上位置。"
                : "路人發出求救，並附上位置。",
          },
        ],
      }
    case "watch-soft":
      return {
        ...initialState,
        screen: "app",
        sender: "watch",
        spotId: state.spotId,
        alarm: "soft",
        view: "scene",
        sheet: state.sheet,
        log: [
          {
            m: 0,
            text: "手錶發出自動信號，標成待確認。先請最近的人看一看，不用高度警報，也不當成已確認的心臟驟停。",
          },
        ],
      }
    case "watch-confirm": {
      const text =
        "現場確認需要幫助。手錶信號這時才變成求救，並同時通知最近一批人。它本身不是已確認的心臟驟停。"
      if (state.screen !== "app") {
        return {
          ...initialState,
          screen: "app",
          sender: "watch",
          spotId: state.spotId,
          alarm: "full",
          view: "scene",
          sheet: state.sheet,
          log: [{ m: 0, text }],
        }
      }
      if (state.alarm === "full") return state
      return log(state, text, { alarm: "full", view: "scene", screen: "app" })
    }
    case "watch-down":
      return { ...state, screen: "down", alarm: "none" }
    case "view":
      return { ...state, view: action.view }
    case "select":
      if (!AIDERS.some((aider) => aider.id === action.id)) return state
      return { ...state, selectedId: action.id }
    case "respond": {
      if (state.handedOver || state.alarm === "none") return state
      const aider = visibleAiders(state).find((item) => item.id === action.id)
      if (!aider) return state
      if ((state.responses[action.id] ?? "none") === action.kind) return state
      const responses = { ...state.responses, [action.id]: action.kind }
      const arrived = { ...state.arrived }
      const verified = { ...state.verified }
      if (action.kind === "refused") {
        delete arrived[action.id]
        delete verified[action.id]
      }
      const text =
        action.kind === "refused"
          ? `${aider.name}這次不去。沒有處分，拒絕次數也沒有上限。`
          : action.kind === "fetching"
            ? `${aider.name}按了會去取 AED。其他人會立刻看到。`
            : state.alarm === "soft"
              ? `${aider.name}按了去看一看。這仍不是已確認的心臟驟停。`
              : `${aider.name}按了會去。其他人會立刻看到。`
      return log(state, text, { responses, arrived, verified })
    }
    case "arrive": {
      if (!isAccepted(state, action.id) || state.arrived[action.id]) return state
      const aider = AIDERS.find((item) => item.id === action.id)
      if (!aider) return state
      return log(
        state,
        `${aider.name}在自己的畫面按了到達。這還不算徽章。`,
        { arrived: { ...state.arrived, [action.id]: true } },
      )
    }
    case "verify": {
      if (state.alarm !== "full" || !isAccepted(state, action.id) || state.verified[action.id]) {
        return state
      }
      const aider = AIDERS.find((item) => item.id === action.id)
      if (!aider) return state
      const fetching = state.responses[action.id] === "fetching"
      return log(
        state,
        fetching
          ? `現場的另一個人確認${aider.name}把 AED 帶到。這次才有徽章。`
          : `現場的另一個人確認${aider.name}真的到了。這次才有徽章。`,
        {
          verified: { ...state.verified, [action.id]: true },
          aedHere: state.aedHere || fetching,
        },
      )
    }
    case "expand": {
      if (state.expanded || state.alarm !== "full" || state.handedOver) return state
      const refused = AIDERS.filter((aider) => state.responses[aider.id] === "refused").length
      const text =
        refused > 0
          ? `短時間內沒有人說會去（${refused} 人表示不去，沒有處分）。通知範圍擴大，外圈的人同時收到。`
          : "短時間內沒有人說會去。通知範圍擴大，外圈的人同時收到。不是改為一個一個問。"
      return log(state, text, { expanded: true, view: "network" })
    }
    case "toggle": {
      const key = action.key
      if (state[key]) return { ...state, [key]: false }
      const texts: Record<ToggleKey, string> = {
        called999: "現場記下：已打 999。這一頁不會真正撥號。",
        cpr: "現場開始胸外按壓。",
        aedHere: "AED 已帶到現場。會不會電擊，由機器自己判斷。",
      }
      return log(state, texts[key], { [key]: true })
    }
    case "handover":
      if (state.handedOver) return { ...state, view: "record" }
      if (state.screen !== "app") return state
      return log(state, "救護人員到達並接手。救護車由 999 調派，不是本系統指揮。", {
        handedOver: true,
        view: "record",
      })
    default:
      return state
  }
}

export function responseOf(state: State, id: string): ResponseKind {
  return state.responses[id] ?? "none"
}

export function isAccepted(state: State, id: string): boolean {
  const kind = responseOf(state, id)
  return kind === "going" || kind === "fetching"
}

export function visibleAiders(state: State): Aider[] {
  if (state.alarm === "soft") {
    return AIDERS.filter((aider) => SOFT_IDS.includes(aider.id))
  }
  return AIDERS.filter((aider) => aider.ring === "near" || state.expanded)
}

export function selectedAider(state: State): Aider {
  const list = visibleAiders(state)
  return list.find((aider) => aider.id === state.selectedId) ?? list[0] ?? AIDERS[0]
}

export function spotOf(state: State): Spot {
  return spotById(state.spotId)
}

export interface ClaimSummary {
  going: Aider[]
  fetching: Aider[]
  needAed: boolean
}

export function claimSummary(state: State): ClaimSummary {
  const people = visibleAiders(state)
  const going = people.filter((aider) => responseOf(state, aider.id) === "going")
  const fetching = people.filter((aider) => responseOf(state, aider.id) === "fetching")
  return {
    going,
    fetching,
    needAed: state.alarm === "full" && !state.aedHere && fetching.length === 0,
  }
}

export function witness(state: State): Aider | undefined {
  const busy = new Set(
    visibleAiders(state).filter((aider) => isAccepted(state, aider.id)).map((aider) => aider.id),
  )
  if (busy.size === 0) return undefined
  return visibleAiders(state).find(
    (aider) => !busy.has(aider.id) && responseOf(state, aider.id) === "none",
  )
}

export function refusalCount(state: State): number {
  return AIDERS.filter((aider) => responseOf(state, aider.id) === "refused").length
}

export function notifiedCount(state: State): number {
  return visibleAiders(state).length
}

export function demoTime(minute: number): string {
  const total = 6 + minute
  const hour = 20 + Math.floor(total / 60)
  const mins = total % 60
  return `${hour}:${mins.toString().padStart(2, "0")}`
}

export function responseLabel(kind: ResponseKind, alarm: Alarm): string {
  if (kind === "refused") return "這次不去"
  if (kind === "going") return alarm === "soft" ? "去看一看" : "前往中"
  if (kind === "fetching") return "去取 AED"
  return "未回應"
}

export function signalLabel(state: State): string {
  if (state.sender === "watch" && state.alarm === "soft") return "手錶自動信號 · 待確認"
  if (state.sender === "watch") return "手錶信號，經現場確認後才通知"
  if (state.sender === "self") return "本人主動求救"
  return "路人主動求救"
}

export interface BatchGroup {
  title: string
  note: string
  people: Aider[]
}

export function batchGroups(state: State): BatchGroup[] {
  if (state.alarm === "soft") {
    return [
      {
        title: "最近 4 人 · 請看一看",
        note: "試行假設：尚未確認，所以最近的人也不用高度警報。其餘的人這次不通知。",
        people: visibleAiders(state),
      },
    ]
  }
  const near = AIDERS.filter((aider) => aider.ring === "near")
  const groups: BatchGroup[] = [
    {
      title: "最近 3 人 · 高度警報",
      note: "試行假設：持續響鈴、震動、全屏。人數尚未定案。",
      people: near.filter((aider) => aider.tier === "high"),
    },
    {
      title: "接著 3 人 · 較強通知",
      note: "看得到位置，但不是全屏警報。",
      people: near.filter((aider) => aider.tier === "strong"),
    },
    {
      title: "其餘 4 人 · 普通通知",
      note: "和前面的人同一秒收到。",
      people: near.filter((aider) => aider.tier === "normal"),
    },
  ]
  if (state.expanded) {
    groups.push({
      title: "外圈 6 人 · 擴大後同時收到",
      note: "試行假設：45 秒沒有人說會去，才擴大。外圈最近一位用較強通知，其餘普通。仍是同時送出。",
      people: AIDERS.filter((aider) => aider.ring === "wider"),
    })
  }
  return groups
}

export interface HonorRow {
  id: string
  name: string
  accepted: string
  verified: string
  honor: string
  badge: boolean
}

export function scoreRows(state: State): HonorRow[] {
  return AIDERS.filter((aider) => isAccepted(state, aider.id)).map((aider) => {
    const fetching = responseOf(state, aider.id) === "fetching"
    const badge = Boolean(state.verified[aider.id])
    let verified = "尚未由現場確認"
    if (badge) verified = fetching ? "是，確認送到 AED" : "是，確認到場參與"
    else if (state.arrived[aider.id]) verified = "本人按了到達，還沒有人確認"
    return {
      id: aider.id,
      name: aider.name,
      accepted: fetching ? "是，去取 AED" : "是，表示前往",
      verified,
      honor: badge ? "1 · 徽章" : "0",
      badge,
    }
  })
}

export function refusedNames(state: State): string[] {
  return AIDERS.filter((aider) => responseOf(state, aider.id) === "refused").map((aider) => aider.name)
}

export function statusLine(state: State): string {
  if (state.alarm === "soft") return "待確認 · 只請最近的人看一看 · 不是高度警報"
  if (state.handedOver) return "救護人員已接手 · 這次示範可以看紀錄"
  const summary = claimSummary(state)
  if (summary.going.length > 0 && summary.fetching.length > 0) {
    return `${summary.going[0].name}前往現場 · ${summary.fetching[0].name}去取 AED`
  }
  if (summary.going.length > 0) {
    const names = summary.going.map((aider) => aider.name).join("、")
    return summary.needAed ? `${names}正在前往 · 仍需要人取 AED` : `${names}正在前往`
  }
  if (summary.fetching.length > 0) {
    return `${summary.fetching.map((aider) => aider.name).join("、")}去取 AED · 現場還沒有人前往`
  }
  if (state.expanded) return `範圍已擴大 · 共 ${notifiedCount(state)} 人同時在通知範圍內`
  return `已同時通知 ${notifiedCount(state)} 人 · 不是一個一個問`
}

export interface StepButton {
  label: string
  actions: Action[]
  testId?: string
}

export interface NextStep {
  title: string
  detail: string
  primary?: StepButton
  secondary?: StepButton
  extra?: StepButton
}

function step(label: string, actions: Action[], testId?: string): StepButton {
  return { label, actions, testId }
}

function openAider(id: string): Action[] {
  return [
    { type: "select", id },
    { type: "view", view: "aider" },
  ]
}

function nextUnanswered(state: State): Aider | undefined {
  const current = selectedAider(state).id
  const pending = visibleAiders(state).filter((aider) => responseOf(state, aider.id) === "none")
  return pending.find((aider) => aider.id !== current) ?? pending[0]
}

function tierHint(aider: Aider): string {
  if (aider.ring === "wider") return "他在擴大後的外圈，和這一輪的人同一秒收到。"
  if (aider.tier === "high") return "他在最近的幾位裡，所以這次是響鈴、震動的高度警報。"
  if (aider.tier === "strong") return "他稍遠，收到較強通知，不是全屏警報。"
  return "他在這一批的後段，收到普通通知，一樣看得到位置。"
}

function answerStep(state: State, aider: Aider): NextStep {
  const summary = claimSummary(state)
  const othersGoing = summary.going.some((item) => item.id !== aider.id)
  const wantFetch = state.alarm === "full" && othersGoing && summary.needAed
  if (wantFetch) {
    return {
      title: "他已看到：有人在路上，還要人取 AED",
      detail: `${tierHint(aider)}可以去取，可以不去，也可以先回現場。`,
      primary: step("我去取 AED", [{ type: "respond", id: aider.id, kind: "fetching" }]),
      secondary: step("這次不去", [{ type: "respond", id: aider.id, kind: "refused" }]),
      extra: step("回到現場的人", [{ type: "view", view: "scene" }]),
    }
  }
  const nobody = summary.going.length === 0 && summary.fetching.length === 0
  let extra: StepButton | undefined
  if (state.expanded && aider.id !== "hei") extra = step("看外圈的阿希", openAider("hei"))
  else if (state.alarm === "full" && !state.expanded && nobody) {
    extra = step("如果一直沒有人說會去", [{ type: "expand" }], "expand")
  } else if (othersGoing) extra = step("回到現場的人", [{ type: "view", view: "scene" }])
  return {
    title: state.alarm === "soft" ? "這次只是請他看一看" : `${aider.name}可以去，也可以不去`,
    detail:
      state.alarm === "soft"
        ? "不是高度警報，也不是已確認的心臟驟停。不去沒有處分。"
        : `${tierHint(aider)}不去沒有處分，也沒有次數上限。`,
    primary: step(
      state.alarm === "soft" ? "我去看一看" : othersGoing ? "我也前往現場" : "我前往",
      [{ type: "respond", id: aider.id, kind: "going" }],
    ),
    secondary: step("這次不去", [{ type: "respond", id: aider.id, kind: "refused" }]),
    extra,
  }
}

function refusedStep(state: State): NextStep {
  const pending = nextUnanswered(state)
  return {
    title: "這次不去，沒有處分",
    detail: state.expanded
      ? "沒有次數上限。去看還沒回應的人。外圈是同一秒收到的。"
      : "沒有次數上限。可以看下一位，或看如果一直沒有人去會怎樣。",
    primary: pending
      ? step(`看${pending.name}的手機`, openAider(pending.id))
      : step("回到現場的人", [{ type: "view", view: "scene" }]),
    secondary: state.expanded
      ? pending?.id === "hei"
        ? undefined
        : step("看外圈的阿希", openAider("hei"))
      : step("如果一直沒有人說會去", [{ type: "expand" }], "expand"),
  }
}

export function nextStep(state: State): NextStep | null {
  if (state.screen !== "app") return null
  if (state.handedOver) {
    return {
      title: "看下面誰有徽章",
      detail: "只有現場確認過的人才有。看完可按右上角「重新看一次」。救護車仍由 999 調派。",
    }
  }
  const person = selectedAider(state)
  const mine = responseOf(state, person.id)
  const summary = claimSummary(state)
  const accepted = summary.going.length + summary.fetching.length > 0
  const other = witness(state)

  if (state.alarm === "soft") {
    if (state.view === "aider" && mine === "none") {
      return {
        title: "這次只是請他看一看",
        detail: "不是高度警報，也不是已確認的心臟驟停。他可以去看，也可以不去。",
        primary: step("我去看一看", [{ type: "respond", id: person.id, kind: "going" }]),
        secondary: step("這次不去", [{ type: "respond", id: person.id, kind: "refused" }]),
        extra: step("現場確認：需要幫助", [{ type: "watch-confirm" }], "watch-confirm"),
      }
    }
    if (state.view === "aider") {
      return {
        title: "看完他的選擇後，請決定這則信號",
        detail: "若眼前的人需要幫助，就確認。若佩戴者沒事，就結束。確認之前不會變成高度警報。",
        primary: step("現場確認：需要幫助", [{ type: "watch-confirm" }], "watch-confirm"),
        secondary: step("佩戴者沒事，結束", [{ type: "watch-down" }], "watch-down"),
      }
    }
    const first = visibleAiders(state)[0]
    return {
      title: "手錶信號還在待確認",
      detail: "附近的人只會收到「請看一看」，不是高度警報。可以先看他們的畫面，或直接確認。",
      primary: step(`看${first?.name ?? "急救員"}的「請看一看」`, openAider(first?.id ?? "lam"), "open-aider"),
      secondary: step("現場確認：需要幫助", [{ type: "watch-confirm" }], "watch-confirm"),
      extra: step("佩戴者沒事，結束", [{ type: "watch-down" }], "watch-down"),
    }
  }

  if (state.view === "handover") {
    return {
      title: "把做過的事交給救護人員",
      detail: "救護車由消防處經 999 調派。這張表不指揮車輛，也不保證有人趕到。",
      primary: step("救護人員已接手", [{ type: "handover" }]),
    }
  }
  if (state.view === "record") {
    return {
      title: "還沒交給救護人員",
      detail: "下面已能看出：只按了會去，沒有徽章。人剛好在附近也不算。",
      primary: step("去完成交接", [{ type: "view", view: "handover" }]),
    }
  }

  if (accepted) {
    const onSelf = state.view === "aider" && isAccepted(state, person.id)
    const others =
      summary.going.some((item) => item.id !== person.id) ||
      summary.fetching.some((item) => item.id !== person.id)
    if (onSelf && !others && other) {
      return {
        title: `下一步：看${other.name}的手機`,
        detail: `${person.name}說會去之後，其他被通知的人會立刻看到，也看得到還要不要人取 AED。`,
        primary: step(`看${other.name}的手機`, openAider(other.id)),
      }
    }
    if (state.view === "aider" && !isAccepted(state, person.id) && mine === "none") return answerStep(state, person)
    if (state.view === "aider" && !isAccepted(state, person.id) && mine === "refused") {
      return {
        title: "他已經知道有人在路上",
        detail: "這次不去沒有處分。回到現場，由另一個人確認誰真的來了。",
        primary: step("回到現場確認", [{ type: "view", view: "scene" }]),
      }
    }
    const unverified = [...summary.going, ...summary.fetching].filter((item) => !state.verified[item.id])
    if (unverified.length === 0) {
      return {
        title: "可以交給救護人員了",
        detail: "現場確認過的人才有徽章。這張表不指揮救護車。",
        primary: step("打開交接表", [{ type: "view", view: "handover" }]),
      }
    }
    if (state.view === "scene") {
      const who = unverified[0]
      return {
        title: `請確認${who.name}是不是真的來幫忙`,
        detail: "只按了會去，沒有徽章。要在場的另一個人確認。",
        primary: step(`確認${who.name}確實參與`, [{ type: "verify", id: who.id }]),
        secondary: other ? step(`看${other.name}的手機`, openAider(other.id)) : undefined,
      }
    }
    return {
      title: "回到現場，確認誰真的來了",
      detail: "只按了會去沒有徽章。確認之後才可以交給救護人員。",
      primary: step("回到現場的人", [{ type: "view", view: "scene" }]),
    }
  }

  if (state.view === "aider" && mine === "none") return answerStep(state, person)
  if (state.view === "aider" && mine === "refused") return refusedStep(state)
  if (state.expanded) {
    return {
      title: "沒有人說會去，範圍已經擴大",
      detail: "外圈 6 人同一秒收到。還沒回應的人會再響一次，這不是處分。",
      primary: step("看外圈的阿希", openAider("hei")),
    }
  }
  const nearest =
    visibleAiders(state).find((aider) => responseOf(state, aider.id) === "none") ?? visibleAiders(state)[0]
  return {
    title: "去看最近一位急救員的手機",
    detail: "最近約 10 人在同一秒收到。近的較響，遠的較輕。可以去，也可以不去。",
    primary: step(`打開${nearest?.name ?? "阿霖"}的手機`, openAider(nearest?.id ?? "lam"), "open-aider"),
    secondary: step("如果 45 秒沒有人說會去", [{ type: "expand" }], "expand"),
  }
}
