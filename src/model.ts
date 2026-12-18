import {
  type Person,
  type Tier,
  HONOUR_REWARDS,
  personById,
  spotById,
  suggestedAed,
  tierLabel,
} from "./data.ts"
import type { Locate } from "./geo.ts"
import {
  type Lock,
  type LockReaction,
  type TaskLock,
  type TaskName,
  COLLAPSE_TICK,
  BEATS,
  MARK,
  notifiedAt,
  actionBlock,
  actors,
  chooseAed,
  delivery,
  drillClock,
  drillEvents,
  elapsedSec,
  phaseLine,
  fetchLeaveBlock,
  sceneArrivals,
  soleSceneRunner,
  tickForBeat,
} from "./drill.ts"
import { clockFromCollapse } from "./geo.ts"
import {
  type Slot,
  clockLabel,
  headingOf,
  metersBetween,
  pathPoint,
  qualifiedAiders,
  slotFor,
  travelPoint,
} from "./motion.ts"

export type Sender = "bystander" | "self" | "watch"
export type Screen = "intro" | "locate" | "watch" | "down" | "app"
export type Role = "need" | "scene" | "aider" | "coord" | "aed" | "handover" | "record"
export type ResponseKind = "none" | "refused" | "going" | "fetching"
export type Alarm = "none" | "soft" | "full"

export interface LogItem {
  t: string
  text: string
}

export interface Depart extends Locate {
  tick: number
  target: "spot" | "aed"
}

export interface State {
  screen: Screen
  sender: Sender
  spotId: string
  alarm: Alarm
  role: Role
  selectedId: string
  orgId: string
  responses: Record<string, ResponseKind>
  arrived: Record<string, boolean>
  verified: Record<string, boolean>
  depart: Record<string, Depart>
  expanded: boolean
  called999: boolean
  cpr: boolean
  aedHere: boolean
  aedChecked: Record<string, boolean>
  handedOver: boolean
  sheet: boolean
  log: LogItem[]
  tick: number
  playing: boolean
  batchIds: string[]
  batchTick: number
  scripted: boolean
  collapseTick: number | null
  minElapsed: number
  locks: Record<string, Lock>
  tasks: Record<string, TaskLock>
  seen: string[]
  block: string
  usedAedId: string | null
}

export type ToggleKey = "called999" | "cpr" | "aedHere"

export type Action =
  | { type: "start"; sender: Sender }
  | { type: "open-role"; role: Role }
  | { type: "begin-call"; sender: Sender }
  | { type: "spot"; id: string }
  | { type: "send" }
  | { type: "watch-soft" }
  | { type: "watch-confirm" }
  | { type: "watch-down" }
  | { type: "role"; role: Role }
  | { type: "select"; id: string }
  | { type: "org"; id: string }
  | { type: "respond"; id: string; kind: Exclude<ResponseKind, "none"> }
  | { type: "arrive"; id: string }
  | { type: "verify"; id: string }
  | { type: "expand" }
  | { type: "refresh" }
  | { type: "toggle"; key: ToggleKey }
  | { type: "check-aed"; id: string }
  | { type: "handover" }
  | { type: "sheet"; open: boolean }
  | { type: "tick" }
  | { type: "step" }
  | { type: "play"; on: boolean }
  | { type: "restart" }
  | { type: "start-drill"; role: Role; sender: Sender }
  | { type: "to-beat" }
  | { type: "lock"; id: string; reaction: LockReaction }
  | { type: "reassign"; id: string; task: TaskName }

export const initialState: State = {
  screen: "intro",
  sender: "bystander",
  spotId: "floor",
  alarm: "none",
  role: "scene",
  selectedId: "lam",
  orgId: "property",
  responses: {},
  arrived: {},
  verified: {},
  depart: {},
  expanded: false,
  called999: false,
  cpr: false,
  aedHere: false,
  aedChecked: {},
  handedOver: false,
  sheet: false,
  log: [],
  tick: 0,
  playing: false,
  batchIds: [],
  batchTick: 0,
  scripted: false,
  collapseTick: null,
  minElapsed: 0,
  locks: {},
  tasks: {},
  seen: [],
  block: "",
  usedAedId: null,
}

function log(state: State, text: string, extra: Partial<State>): State {
  const next = { ...state, ...extra }
  return { ...next, log: [...state.log, { t: clockLabel(next.tick), text }] }
}

function takeIds(state: State, count: number): string[] {
  const ids = rankedQualified(state)
    .slice(0, count)
    .map((row) => row.person.id)
  for (const [id, kind] of Object.entries(state.responses)) {
    if ((kind === "going" || kind === "fetching") && !ids.includes(id)) ids.push(id)
  }
  return ids
}

function batchSize(state: State): number {
  if (state.alarm === "soft") return 4
  return state.expanded ? 16 : 10
}

function follow(state: State): State {
  if (state.alarm === "none") return state
  const ids = takeIds(state, batchSize(state))
  const selectedId = ids.includes(state.selectedId) ? state.selectedId : (ids[0] ?? state.selectedId)
  return { ...state, batchIds: ids, selectedId }
}

function responseMap(state: State): Record<string, ResponseKind> {
  const responses: Record<string, ResponseKind> = {}
  for (const item of actors(state)) {
    if (item.id === "ban" || item.id === "sui" || item.id === "loi") continue
    if (item.label === "這次不去" || item.label === "叫停") responses[item.id] = "refused"
    else if (
      item.label.startsWith("去取") ||
      item.label === "已取到AED" ||
      item.label === "在正門交接" ||
      item.label === "正送上樓" ||
      item.label === "正在使用AED" ||
      item.task.startsWith("去取")
    ) {
      responses[item.id] = "fetching"
    } else if (item.label === "前往現場" || item.label === "在正門" || item.label === "正上樓" || item.label === "協助" || item.label === "正在CPR" || item.label === "正在AED+CPR") {
      responses[item.id] = "going"
    }
  }
  return responses
}

function realize(state: State): State {
  if (!state.scripted) return state
  const elapsed = elapsedSec(state)
  const won = elapsed == null ? null : delivery(state, elapsed)
  const seen = new Set(state.seen)
  const log = [...state.log]
  if (elapsed != null) {
    for (const event of drillEvents(state)) {
      if (event.at <= elapsed && !seen.has(event.id)) {
        seen.add(event.id)
        log.push({ t: clockFromCollapse(event.at), text: event.text })
      }
    }
  }
  const verified = { ...state.verified }
  if (elapsed != null) {
    for (const row of sceneArrivals(state)) {
      if (row.at <= elapsed) verified[row.id] = true
    }
  }
  if (won?.carrier) verified[won.carrier] = true
  return {
    ...state,
    alarm: elapsed != null && elapsed >= MARK.call ? "full" : state.alarm === "soft" ? "soft" : "none",
    called999: state.called999 || (elapsed != null && elapsed >= MARK.call),
    cpr: state.cpr || (elapsed != null && elapsed >= MARK.cpr),
    aedHere: state.aedHere || Boolean(won),
    usedAedId: won?.id ?? state.usedAedId,
    responses: { ...state.responses, ...responseMap(state) },
    batchIds: elapsed != null && elapsed >= MARK.call ? notifiedAt(elapsed) : state.batchIds,
    batchTick: elapsed != null && elapsed >= MARK.call ? (state.collapseTick ?? 0) : state.batchTick,
    verified,
    seen: [...seen],
    log,
  }
}

export function displayClock(state: State): string {
  return state.scripted ? drillClock(state) : clockLabel(state.tick)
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
    case "open-role":
      return {
        ...initialState,
        screen: "app",
        role: action.role,
        playing: action.role === "coord",
        sheet: state.sheet,
      }
    case "begin-call":
      return { ...state, screen: "locate", sender: action.sender, playing: false }
    case "sheet":
      return { ...state, sheet: action.open }
    case "start-drill":
      return realize({
        ...initialState,
        screen: "app",
        role: action.role,
        sender: action.sender,
        scripted: true,
        playing: true,
        collapseTick: COLLAPSE_TICK,
        selectedId: "lam",
        sheet: state.sheet,
      })
    case "to-beat": {
      if (!state.scripted || state.collapseTick == null) return state
      const elapsed = elapsedSec(state)
      const next = BEATS.find((beat) => (elapsed == null ? beat >= 0 : beat > elapsed))
      if (next == null) return state
      const tick = elapsed == null ? state.collapseTick : tickForBeat(state.collapseTick, next)
      return realize({ ...state, tick: Math.max(state.tick, tick), playing: false })
    }
    case "lock": {
      if (!personById(action.id)) return state
      const at = elapsedSec(state) ?? 0
      if (action.reaction === "fetching") {
        const block = fetchLeaveBlock(state, action.id)
        if (block) return { ...state, block }
      }
      if (action.reaction === "got" || action.reaction === "arrived") {
        const block = actionBlock(state, action.id, action.reaction)
        if (block) return { ...state, block }
      }
      const here = actors(state).find((item) => item.id === action.id)
      let tasks = state.tasks
      if (action.reaction === "going") {
        tasks = { ...tasks, [action.id]: { task: "scene", at, lat: here?.lat, lon: here?.lon } }
      }
      if (action.reaction === "fetching") {
        tasks = { ...tasks, [action.id]: { task: chooseAed(state, action.id), at, lat: here?.lat, lon: here?.lon } }
      }
      return realize({ ...state, tasks, locks: { ...state.locks, [action.id]: { reaction: action.reaction, at } }, block: "" })
    }
    case "reassign": {
      const compressing = actors(state).find((item) => item.id === action.id)
      if (action.id === "ban" || compressing?.label === "正在CPR" || compressing?.label === "正在AED+CPR") {
        return { ...state, block: "這個人正在按壓，不改派去取 AED。" }
      }
      const sole = soleSceneRunner(state)
      if (sole === action.id && action.task !== "scene") {
        return { ...state, block: "他是現在唯一趕去現場的人。不把他調去取 AED，也不叫停。" }
      }
      const at = elapsedSec(state) ?? 0
      const here = actors(state).find((item) => item.id === action.id)
      return realize({
        ...state,
        tasks: { ...state.tasks, [action.id]: { task: action.task, at, lat: here?.lat, lon: here?.lon } },
        block: "",
      })
    }
    case "tick":
      if (!state.playing) return state
      return state.scripted ? realize({ ...state, tick: state.tick + 1 }) : follow({ ...state, tick: state.tick + 1 })
    case "step":
      return state.scripted ? realize({ ...state, tick: state.tick + 1 }) : follow({ ...state, tick: state.tick + 1 })
    case "play":
      return { ...state, playing: action.on }
    case "role":
      return { ...state, role: action.role }
    case "org":
      return { ...state, orgId: action.id }
    case "select":
      if (!personById(action.id)) return state
      return { ...state, selectedId: action.id }
    case "spot": {
      if (action.id !== "floor" && action.id !== "lobby" && action.id !== "street") return state
      if (action.id === state.spotId) return state
      const moved = { ...state, spotId: action.id }
      if (state.alarm === "none") return moved
      return follow(log(moved, `患者位置改為${spotById(action.id).name}。上樓時間按這個對照重算。`, { spotId: action.id }))
    }
    case "send": {
      if (state.scripted) {
        const collapseTick = state.collapseTick == null || state.tick < state.collapseTick ? state.tick : state.collapseTick
        return realize({
          ...state,
          screen: "app",
          role: state.sender === "self" ? "need" : "scene",
          collapseTick,
          minElapsed: Math.max(state.minElapsed, MARK.call),
          called999: true,
          playing: true,
        })
      }
      const draft: State = { ...state, alarm: "full", expanded: false }
      const ids = takeIds(draft, 10)
      const sender = state.sender === "watch" ? "bystander" : state.sender
      return {
        ...initialState,
        screen: "app",
        sender,
        spotId: state.spotId,
        alarm: "full",
        role: sender === "self" ? "need" : "scene",
        selectedId: ids[0] ?? "lam",
        sheet: state.sheet,
        tick: state.tick,
        playing: true,
        batchIds: ids,
        batchTick: state.tick,
        log: [
          {
            t: clockLabel(state.tick),
            text:
              sender === "self"
                ? "本人發出求救。按這一刻的位置，同時通知最近約 10 人。"
                : "路人發出求救。按這一刻的位置，同時通知最近約 10 人。",
          },
        ],
      }
    }
    case "watch-soft": {
      const draft: State = { ...state, alarm: "soft", expanded: false }
      const ids = takeIds(draft, 4)
      return {
        ...initialState,
        screen: "app",
        sender: "watch",
        spotId: state.spotId,
        alarm: "soft",
        role: "scene",
        selectedId: ids[0] ?? "lam",
        sheet: state.sheet,
        tick: state.tick,
        playing: true,
        batchIds: ids,
        batchTick: state.tick,
        log: [
          {
            t: clockLabel(state.tick),
            text: "手錶發出自動信號，標成待確認。只請這一刻最近的幾個人看一看，不是高度警報。",
          },
        ],
      }
    }
    case "watch-confirm": {
      const text = "現場確認需要幫助。按這一刻的位置通知最近一批人。手錶信號本身不是已確認的心臟驟停。"
      if (state.screen !== "app" || state.alarm === "none") {
        const draft: State = { ...state, alarm: "full", expanded: false }
        const ids = takeIds(draft, 10)
        return {
          ...initialState,
          screen: "app",
          sender: "watch",
          spotId: state.spotId,
          alarm: "full",
          role: "scene",
          selectedId: ids[0] ?? "lam",
          sheet: state.sheet,
          tick: state.tick,
          playing: true,
          batchIds: ids,
          batchTick: state.tick,
          log: [{ t: clockLabel(state.tick), text }],
        }
      }
      if (state.alarm === "full") return state
      const ids = takeIds({ ...state, alarm: "full" }, 10)
      return log(state, text, { alarm: "full", role: "scene", batchIds: ids, batchTick: state.tick, selectedId: ids[0] ?? state.selectedId })
    }
    case "watch-down":
      return { ...state, screen: "down", alarm: "none", playing: false }
    case "respond": {
      if (state.handedOver || state.alarm === "none") return state
      if (!state.batchIds.includes(action.id)) return state
      const person = personById(action.id)
      if (!person) return state
      if ((state.responses[action.id] ?? "none") === action.kind) return state
      const responses = { ...state.responses, [action.id]: action.kind }
      const arrived = { ...state.arrived }
      const verified = { ...state.verified }
      const depart = { ...state.depart }
      if (action.kind === "refused") {
        delete arrived[action.id]
        delete verified[action.id]
        delete depart[action.id]
      } else {
        const here = personPoint(state, person)
        depart[action.id] = { ...here, tick: state.tick, target: action.kind === "fetching" ? "aed" : "spot" }
      }
      const text =
        action.kind === "refused"
          ? `${person.name}這次不去。沒有處分，拒絕次數也沒有上限。`
          : action.kind === "fetching"
            ? `${person.name}按了會去取 AED。其他人會立刻看到。`
            : state.alarm === "soft"
              ? `${person.name}按了去看一看。這仍不是已確認的心臟驟停。`
              : `${person.name}按了會去。其他人會立刻看到。`
      return log(state, text, { responses, arrived, verified, depart })
    }
    case "arrive": {
      if (!isAccepted(state, action.id) || state.arrived[action.id]) return state
      const person = personById(action.id)
      if (!person) return state
      return log(state, `${person.name}在自己的畫面按了到達。這還不算徽章。`, {
        arrived: { ...state.arrived, [action.id]: true },
      })
    }
    case "verify": {
      if (state.alarm !== "full" || !isAccepted(state, action.id) || state.verified[action.id]) return state
      const person = personById(action.id)
      if (!person) return state
      const fetching = state.responses[action.id] === "fetching"
      return log(
        state,
        fetching
          ? `現場的另一個人確認${person.name}把 AED 帶到。這次才有徽章，代表${HONOUR_REWARDS}。`
          : `現場的另一個人確認${person.name}真的到了。這次才有徽章，代表${HONOUR_REWARDS}。`,
        {
          verified: { ...state.verified, [action.id]: true },
          aedHere: state.aedHere || fetching,
        },
      )
    }
    case "refresh": {
      if (state.alarm === "none" || state.handedOver) return state
      const ids = takeIds(state, batchSize(state))
      const before = new Set(state.batchIds)
      const after = new Set(ids)
      const entered = ids.filter((id) => !before.has(id)).map((id) => personById(id)?.name ?? id)
      const left = state.batchIds.filter((id) => !after.has(id)).map((id) => personById(id)?.name ?? id)
      const text = `按這一刻的位置重新通知。${entered.length ? `新近的有${entered.join("、")}。` : ""}${left.length ? `走開、這次不再通知的有${left.join("、")}。` : "這一批的人沒有換，警報級別已按新距離調整。"}仍是同一批同時送出，不是一個一個問。`
      return log(state, text, { batchIds: ids, batchTick: state.tick, selectedId: ids.includes(state.selectedId) ? state.selectedId : ids[0] })
    }
    case "expand": {
      if (state.expanded || state.alarm !== "full" || state.handedOver) return state
      const draft = { ...state, expanded: true }
      const ids = takeIds(draft, 16)
      const refused = Object.values(state.responses).filter((kind) => kind === "refused").length
      const text =
        refused > 0
          ? `短時間內沒有人說會去（${refused} 人表示不去，沒有處分）。按這一刻的位置擴大範圍，外圈的人同時收到。`
          : "短時間內沒有人說會去。按這一刻的位置擴大範圍，外圈的人同時收到。不是改為一個一個問。"
      return log(state, text, { expanded: true, batchIds: ids, batchTick: state.tick, role: "coord" })
    }
    case "toggle": {
      const key = action.key
      if (state.scripted && key === "cpr") {
        return realize({ ...state, cpr: true, minElapsed: Math.max(state.minElapsed, MARK.cpr) })
      }
      if (state.scripted && key === "called999") {
        return realize({ ...state, called999: true, minElapsed: Math.max(state.minElapsed, MARK.call) })
      }
      if (state[key]) return { ...state, [key]: false }
      const texts: Record<ToggleKey, string> = {
        called999: "現場記下：已打 999。這一頁不會真正撥號。",
        cpr: "現場開始胸外按壓。",
        aedHere: "AED 已帶到現場。會不會電擊，由機器自己判斷。",
      }
      return log(state, texts[key], { [key]: true })
    }
    case "check-aed":
      if (state.aedChecked[action.id]) return state
      return log(state, "場地在示範裡核對了這台 AED。資料更新了，仍不保證一定拿得到。", {
        aedChecked: { ...state.aedChecked, [action.id]: true },
      })
    case "handover":
      if (state.handedOver) return { ...state, role: "record" }
      if (state.alarm === "none") return { ...state, role: "record" }
      return log(state, "救護人員到達並接手。救護車由 999 調派，不是本系統指揮。", {
        handedOver: true,
        role: "record",
      })
    default:
      return state
  }
}

export function spotOf(state: State) {
  return spotById(state.spotId)
}

export function responseOf(state: State, id: string): ResponseKind {
  return state.responses[id] ?? "none"
}

export function isAccepted(state: State, id: string): boolean {
  const kind = responseOf(state, id)
  return kind === "going" || kind === "fetching"
}

export function personPoint(state: State, person: Person): Locate {
  const ride = state.depart[person.id]
  const response = responseOf(state, person.id)
  if (ride && (response === "going" || response === "fetching")) {
    const target = ride.target === "aed" ? suggestedAed() : spotById(state.spotId)
    const span = Math.max(1, Math.round(ride.walkSec / 15))
    return travelPoint(ride, target, ride.tick, state.tick, span)
  }
  return pathPoint(person, state.tick)
}

export interface Ranked {
  person: Person
  lat: number
  lon: number
  meters: number
  walkSec: number
}

export function rankedQualified(state: State): Ranked[] {
  const spot = spotById(state.spotId)
  return qualifiedAiders()
    .map((person) => {
      const pos = personPoint(state, person)
      return { person, lat: pos.lat, lon: pos.lon, meters: metersBetween(pos, spot), walkSec: pos.walkSec }
    })
    .sort((a, b) => a.walkSec - b.walkSec || a.person.id.localeCompare(b.person.id))
}

export interface BatchMember extends Ranked {
  tier: Tier
  ring: Slot["ring"] | "kept"
  soft: boolean
  index: number
}

export function frozenMembers(state: State): BatchMember[] {
  if (state.batchIds.length === 0) return []
  const spot = spotById(state.spotId)
  const alarm = state.alarm === "soft" ? "soft" : "full"
  return state.batchIds.flatMap((id, index) => {
    const person = personById(id)
    if (!person) return []
    const pos = personPoint(state, person)
    const slot = slotFor(index, alarm, state.expanded)
    return [
      {
        person,
        lat: pos.lat,
        lon: pos.lon,
        meters: metersBetween(pos, spot),
        walkSec: pos.walkSec,
        tier: slot?.tier ?? "normal",
        ring: slot?.ring ?? "kept",
        soft: Boolean(slot?.soft),
        index,
      },
    ]
  })
}

export function livePreview(state: State): BatchMember[] {
  const alarm = state.alarm === "soft" ? "soft" : "full"
  const expanded = state.alarm === "full" && state.expanded
  const count = state.alarm === "soft" ? 4 : expanded ? 16 : 10
  return rankedQualified(state)
    .slice(0, count)
    .map((row, index) => {
      const slot = slotFor(index, alarm, expanded) ?? { tier: "normal" as const, ring: "near" as const, soft: false }
      return { ...row, tier: slot.tier, ring: slot.ring, soft: slot.soft, index }
    })
}

export interface DriftLine {
  id: string
  text: string
}

export function driftLines(state: State): DriftLine[] {
  if (state.alarm === "none" || state.batchIds.length === 0) return []
  const frozen = frozenMembers(state)
  const live = livePreview(state)
  const liveById = new Map(live.map((member) => [member.person.id, member]))
  const frozenIds = new Set(frozen.map((member) => member.person.id))
  const lines: DriftLine[] = []
  for (const member of live) {
    if (!frozenIds.has(member.person.id)) {
      lines.push({
        id: `in-${member.person.id}`,
        text: `${member.person.name}走近了。若按現在位置重算，會收到${member.soft ? "「請看一看」" : tierLabel(member.tier)}。`,
      })
    }
  }
  for (const member of frozen) {
    if (member.ring === "kept") continue
    const now = liveById.get(member.person.id)
    if (!now) {
      lines.push({ id: `out-${member.person.id}`, text: `${member.person.name}走開了，已經不在最近這一批。` })
    } else if (!member.soft && now.tier !== member.tier) {
      lines.push({
        id: `tier-${member.person.id}`,
        text: `${member.person.name}的距離變了。通知出去時是${tierLabel(member.tier)}，現在重算會是${tierLabel(now.tier)}。`,
      })
    }
  }
  return lines.slice(0, 4)
}

export interface Approach {
  id: string
  name: string
  heading: string
  minutes: number
  meters: number
  fetching: boolean
}

export function approaches(state: State): Approach[] {
  const spot = spotById(state.spotId)
  return frozenMembers(state)
    .filter((member) => isAccepted(state, member.person.id))
    .map((member) => ({
      id: member.person.id,
      name: member.person.name,
      heading: headingOf(member, spot),
      minutes: Math.max(1, Math.round((member.walkSec + spot.floorSec) / 60)),
      meters: member.meters,
      fetching: responseOf(state, member.person.id) === "fetching",
    }))
}

export function selectedPerson(state: State): Person {
  return personById(state.selectedId) ?? qualifiedAiders()[0]
}

export function memberOf(state: State, id: string): BatchMember | undefined {
  return frozenMembers(state).find((member) => member.person.id === id)
}

export interface ClaimSummary {
  going: BatchMember[]
  fetching: BatchMember[]
  needAed: boolean
}

export function claimSummary(state: State): ClaimSummary {
  const members = frozenMembers(state)
  const going = members.filter((member) => responseOf(state, member.person.id) === "going")
  const fetching = members.filter((member) => responseOf(state, member.person.id) === "fetching")
  return { going, fetching, needAed: state.alarm === "full" && !state.aedHere && fetching.length === 0 }
}

export function witness(state: State): BatchMember | undefined {
  const summary = claimSummary(state)
  if (summary.going.length + summary.fetching.length === 0) return undefined
  return frozenMembers(state).find((member) => responseOf(state, member.person.id) === "none")
}

export function notifiedCount(state: State): number {
  return state.batchIds.length
}

export function refusalCount(state: State): number {
  return Object.values(state.responses).filter((kind) => kind === "refused").length
}

export function signalLabel(state: State): string {
  if (state.sender === "watch" && state.alarm === "soft") return "手錶自動信號 · 待確認"
  if (state.sender === "watch") return "手錶信號，經現場確認後才通知"
  if (state.sender === "self") return "本人主動求救"
  return "路人主動求救"
}

export function responseLabel(kind: ResponseKind, alarm: Alarm): string {
  if (kind === "refused") return "這次不去"
  if (kind === "going") return alarm === "soft" ? "去看一看" : "前往中"
  if (kind === "fetching") return "去取 AED"
  return "未回應"
}

export interface HonorRow {
  id: string
  name: string
  accepted: string
  verified: string
  badge: boolean
}

export function scoreRows(state: State): HonorRow[] {
  return state.batchIds
    .map((id) => personById(id))
    .filter((person): person is Person => Boolean(person && isAccepted(state, person.id)))
    .map((person) => {
      const fetching = responseOf(state, person.id) === "fetching"
      const badge = Boolean(state.verified[person.id])
      let verified = "尚未由現場確認"
      if (badge) verified = fetching ? "是，確認送到 AED" : "是，確認到場參與"
      else if (state.arrived[person.id]) verified = "本人按了到達，還沒有人確認"
      return {
        id: person.id,
        name: person.name,
        accepted: fetching ? "是，去取 AED" : "是，表示前往",
        verified,
        badge,
      }
    })
}

export function refusedNames(state: State): string[] {
  return Object.entries(state.responses)
    .filter(([, kind]) => kind === "refused")
    .map(([id]) => personById(id)?.name ?? id)
}

export function statusLine(state: State): string {
  if (state.scripted) return `${phaseLine(state)} · ${drillClock(state)}`
  if (state.alarm === "none") return `人們正在走動 · 示範時間 ${clockLabel(state.tick)} · 還沒有求救`
  if (state.alarm === "soft") return `待確認 · 只請最近的人看一看 · ${clockLabel(state.tick)}`
  if (state.handedOver) return `救護人員已接手 · 這次示範可以看紀錄 · ${clockLabel(state.tick)}`
  const summary = claimSummary(state)
  if (summary.going.length > 0 && summary.fetching.length > 0) {
    return `${summary.going[0].person.name}前往現場 · ${summary.fetching[0].person.name}去取 AED`
  }
  if (summary.going.length > 0) {
    const names = summary.going.map((member) => member.person.name).join("、")
    return summary.needAed ? `${names}正在前往 · 仍需要人取 AED` : `${names}正在前往`
  }
  if (summary.fetching.length > 0) return `${summary.fetching.map((member) => member.person.name).join("、")}去取 AED · 現場還沒有人前往`
  if (state.expanded) return `範圍已按這一刻擴大 · 共 ${notifiedCount(state)} 人`
  return `按這一刻的位置通知 ${notifiedCount(state)} 人 · 不是一個一個問`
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
    { type: "role", role: "aider" },
  ]
}

function scriptedNext(state: State): NextStep {
  const elapsed = elapsedSec(state)
  if (state.role === "aider") {
    if (elapsed == null || elapsed < MARK.call) {
      return {
        title: "還沒有求救",
        detail: "求救發出之前，這裡不會請你出發，也不會開始分派。",
        primary: step("下一變化", [{ type: "to-beat" }]),
      }
    }
    return {
      title: "你的任務",
      detail: "下面的按鈕只跟你現在的任務和位置。正在按壓的人，和唯一趕去現場的人，不能改去取 AED。",
      primary: step("下一變化", [{ type: "to-beat" }]),
    }
  }
  if (state.role === "coord") {
    if (elapsed == null) {
      return {
        title: "先看人們走動，然後有人倒下",
        detail: "播放或按下一變化。分派會在求救時自動完成，不用等這頁開會。",
        primary: state.playing ? step("下一變化", [{ type: "to-beat" }]) : step("播放沙盤", [{ type: "play", on: true }]),
        secondary: step("下一變化", [{ type: "to-beat" }]),
      }
    }
    if (elapsed >= MARK.noshow && elapsed < MARK.lamDoor) {
      return {
        title: "有人接受後未到",
        detail: "已立刻改派另一人前往，並擴大通知。這不是記過。拒絕仍然沒有處分，也沒有次數上限。",
        primary: step("下一變化", [{ type: "to-beat" }]),
        secondary: step("看現場求救者", [{ type: "role", role: "scene" }]),
      }
    }
    if (elapsed >= MARK.accept) {
      return {
        title: "有人按了會去，但還站著",
        detail: "他沒有出發。若下一步仍未出發，就立刻改派並擴大通知。拒絕的人沒有處分，也沒有次數上限。",
        primary: step("下一變化", [{ type: "to-beat" }]),
        secondary: step("看現場求救者", [{ type: "role", role: "scene" }]),
      }
    }
    return {
      title: "看地圖上的反應",
      detail: "顏色、文字和箭頭會一起變。可以改派或叫停，但分派已經自動做好。",
      primary: step("下一變化", [{ type: "to-beat" }]),
      secondary: step("看現場求救者", [{ type: "role", role: "scene" }]),
    }
  }
  if (state.sender === "self") {
    return {
      title: "等現場的人幫忙",
      detail: "你已經倒下，不用自己打 999，也不用自己按壓。這一頁不會撥號。分派在求救時自動完成。",
      primary: elapsed != null && elapsed >= MARK.call ? step("下一變化", [{ type: "to-beat" }]) : step("發出求救", [{ type: "send" }], "send-signal"),
      secondary: elapsed != null && elapsed >= MARK.call ? undefined : step("下一變化", [{ type: "to-beat" }]),
    }
  }
  if (elapsed == null || elapsed < MARK.call) {
    return {
      title: "發出求救",
      detail: "路人主動求救會直接通知附近的人，並同時打 999。這一頁不會撥號。在求救之前，不會說有人正來或 AED 已出動。",
      primary: step("發出求救", [{ type: "send" }], "send-signal"),
      secondary: step("下一變化", [{ type: "to-beat" }]),
    }
  }
  if (!state.cpr && elapsed < MARK.cpr) {
    return {
      title: "先打 999，再開始按壓",
      detail: "AED 送到之前，現場只有一個人按壓。這一頁不顯示急救員位置。",
      primary: step("已開始按壓", [{ type: "toggle", key: "cpr" }], "cpr"),
      secondary: step("下一變化", [{ type: "to-beat" }]),
    }
  }
  return {
    title: "看這一刻的現場",
    detail: "這裡不顯示每位急救員的位置和電話末三碼。可以看協調摘要，改派仍只在總覽。",
    primary: step("下一變化", [{ type: "to-beat" }]),
  }
}

export function nextStep(state: State): NextStep | null {
  if (state.screen === "locate") {
    return {
      title: "發出求救",
      detail: "位置不準可以先改。發出之後，按當刻誰最近來通知，人一走動名單會跟著變。",
      primary: step("發出求救", [{ type: "send" }], "send-signal"),
    }
  }
  if (state.screen === "watch") {
    return {
      title: "請選這則手錶信號怎麼處理",
      detail: "它還在待確認，不是已確認的心臟驟停。",
      primary: step("現場的人看過：需要幫助", [{ type: "watch-confirm" }], "watch-confirm"),
      secondary: step("先請附近的人看一看", [{ type: "watch-soft" }], "watch-soft"),
      extra: step("佩戴者說：我沒事", [{ type: "watch-down" }], "watch-down"),
    }
  }
  if (state.screen !== "app") return null
  if (state.scripted) return scriptedNext(state)
  if (state.handedOver && state.role === "record") {
    return {
      title: "看下面誰有徽章",
      detail: "只有現場確認過的人才有。看完可按右上角「重新看一次」。",
    }
  }
  if (state.handedOver) {
    return {
      title: "去看這次的紀錄",
      detail: "徽章只給現場確認過的人。救護車仍由 999 調派。",
      primary: step("打開事後紀錄", [{ type: "role", role: "record" }]),
    }
  }
  if (state.alarm === "none") {
    if (state.role === "coord") {
      return {
        title: state.playing ? "看人怎樣走動" : "先播放，看人怎樣走動",
        detail: "這是示範用的協調視角。模擬人員在觀塘開源道一帶走動。還沒有求救。",
        primary: state.playing
          ? step("請路人發出一次求救", [{ type: "begin-call", sender: "bystander" }])
          : step("播放人物走動", [{ type: "play", on: true }]),
        secondary: state.playing ? undefined : step("請路人發出一次求救", [{ type: "begin-call", sender: "bystander" }]),
      }
    }
    if (state.role === "aed") {
      return {
        title: "核對你負責的 AED",
        detail: "近，不代表現在拿得到。看開放時間、是否上鎖、資料舊不舊。",
        primary: step("我剛核對過這台", [{ type: "check-aed", id: suggestedAed().id }]),
        secondary: step("去看一次求救", [{ type: "begin-call", sender: "bystander" }]),
      }
    }
    if (state.role === "aider") {
      const nearest = rankedQualified(state)[0]
      return {
        title: nearest ? `若現在有人求救，${nearest.person.name}會在最近的一批` : "還沒有求救",
        detail: "人在移動，所以誰最近會變。還沒有人發出求救。",
        primary: step("請路人發出一次求救", [{ type: "begin-call", sender: "bystander" }]),
        secondary: step("看人們怎樣移動", [{ type: "role", role: "coord" }]),
      }
    }
    return {
      title: "先發出一次求救",
      detail: "這個角色會在求救之後看到自己的那一頁。",
      primary: step("我是路人，發出求救", [{ type: "begin-call", sender: "bystander" }]),
    }
  }

  const person = selectedPerson(state)
  const mine = responseOf(state, person.id)
  const summary = claimSummary(state)
  const accepted = summary.going.length + summary.fetching.length > 0
  const other = witness(state)
  const member = memberOf(state, person.id)
  const drift = driftLines(state)

  if (state.alarm === "soft" && (state.role === "scene" || state.role === "need")) {
    return {
      title: "這則手錶信號還在待確認",
      detail: "附近的人只收到「請看一看」，不是高度警報。",
      primary: step("現場確認：需要幫助", [{ type: "watch-confirm" }], "watch-confirm"),
      secondary: step("看急救員的手機", openAider(state.batchIds[0] ?? "lam"), "open-aider"),
      extra: step("佩戴者沒事，結束", [{ type: "watch-down" }], "watch-down"),
    }
  }
  if (state.alarm === "soft" && state.role === "aider" && member && mine === "none") {
    return {
      title: "這次只是請他看一看",
      detail: "不是高度警報，也不是已確認的心臟驟停。",
      primary: step("我去看一看", [{ type: "respond", id: person.id, kind: "going" }]),
      secondary: step("這次不去", [{ type: "respond", id: person.id, kind: "refused" }]),
      extra: step("現場確認：需要幫助", [{ type: "watch-confirm" }], "watch-confirm"),
    }
  }
  if (state.alarm === "soft") {
    return {
      title: "先確認這是不是真的需要幫助",
      detail: "確認之前，不會變成高度警報。",
      primary: step("現場確認：需要幫助", [{ type: "watch-confirm" }], "watch-confirm"),
      secondary: step("佩戴者沒事，結束", [{ type: "watch-down" }], "watch-down"),
    }
  }

  if (state.role === "handover") {
    return {
      title: "把做過的事交給救護人員",
      detail: "救護車由消防處經 999 調派。這一頁不指揮車輛。",
      primary: step("救護人員已接手", [{ type: "handover" }]),
    }
  }
  if (state.role === "record") {
    return {
      title: "還沒交給救護人員",
      detail: "下面已能看出：只按了會去，沒有徽章。",
      primary: step("去完成交接", [{ type: "role", role: "handover" }]),
    }
  }
  if (state.role === "aed") {
    const aed = suggestedAed()
    return {
      title: state.aedChecked[aed.id] ? "現場的人會看到你剛核對過" : "核對這台較可能取到的 AED",
      detail: "來源會留在畫面上。核對之後，仍不保證一定拿得到。",
      primary: state.aedChecked[aed.id]
        ? step("回到現場的人", [{ type: "role", role: "scene" }])
        : step("我剛核對過這台", [{ type: "check-aed", id: aed.id }], "check-suggested"),
      secondary: step("看整張協調圖", [{ type: "role", role: "coord" }]),
    }
  }

  if (state.role === "coord") {
    if (drift.length > 0) {
      return {
        title: "有人走開，也有人走近",
        detail: drift[0].text,
        primary: step("按這一刻重新通知", [{ type: "refresh" }], "refresh-batch"),
        secondary:
          !accepted && !state.expanded ? step("如果一直沒有人說會去", [{ type: "expand" }], "expand") : undefined,
      }
    }
    if (!accepted && !state.expanded) {
      return {
        title: "這一批按這一刻的位置",
        detail: "人在走，通知名單會跟著更新。近的較響，遠的較輕。",
        primary: step(`打開${frozenMembers(state)[0]?.person.name ?? "急救員"}的手機`, openAider(state.batchIds[0] ?? "lam"), "open-aider"),
        secondary: step("如果一直沒有人說會去", [{ type: "expand" }], "expand"),
      }
    }
    return {
      title: "回到現場，看誰真的來了",
      detail: "這張圖只給示範的協調視角。路人看不到每人的即時位置。",
      primary: step("回到現場的人", [{ type: "role", role: "scene" }]),
    }
  }

  if (state.role === "aider") {
    if (!member) {
      const nearest = rankedQualified(state)[0]
      return {
        title: `${person.name}這一刻不在通知名單裡`,
        detail: person.qualified
          ? "人在移動。若他走近，協調圖可以按新位置重新通知。"
          : "資格已過期的人不會收到高度警報，即使走得很近。",
        primary: nearest ? step(`改看${nearest.person.name}的手機`, openAider(nearest.person.id)) : step("看協調圖", [{ type: "role", role: "coord" }]),
        secondary: step("看人們怎樣移動", [{ type: "role", role: "coord" }]),
      }
    }
    const othersGoing = summary.going.some((item) => item.person.id !== person.id)
    const wantFetch = othersGoing && summary.needAed && mine !== "fetching"
    if (mine === "none" && wantFetch) {
      return {
        title: "他已看到：有人在路上，還要人取 AED",
        detail: "可以去取，可以不去，也可以先回現場。不去沒有次數上限。",
        primary: step("我去取 AED", [{ type: "respond", id: person.id, kind: "fetching" }]),
        secondary: step("這次不去", [{ type: "respond", id: person.id, kind: "refused" }]),
        extra: step("回到現場的人", [{ type: "role", role: "scene" }]),
      }
    }
    if (mine === "none") {
      return {
        title: `${person.name}可以去，也可以不去`,
        detail: member.soft
          ? "這次不是高度警報。"
          : member.tier === "high"
            ? "他在這一刻最近的幾位裡，所以是高度警報。不去沒有處分，也沒有次數上限。"
            : member.tier === "strong"
              ? "他稍遠，收到較強通知，不是全屏警報。不去沒有次數上限。"
              : member.ring === "wider"
                ? "他在擴大後的外圈，和這一輪的人同一秒收到。"
                : "他在這一批的後段，收到普通通知，一樣看得到求救位置。",
        primary: step(othersGoing ? "我也前往現場" : "我前往", [{ type: "respond", id: person.id, kind: "going" }]),
        secondary: step("這次不去", [{ type: "respond", id: person.id, kind: "refused" }]),
        extra:
          !accepted && !state.expanded
            ? step("如果一直沒有人說會去", [{ type: "expand" }], "expand")
            : step("看人們怎樣移動", [{ type: "role", role: "coord" }]),
      }
    }
    if ((mine === "going" || mine === "fetching") && other) {
      return {
        title: `下一步：看${other.person.name}的手機`,
        detail: `${person.name}說會去之後，其他被通知的人會立刻看到，也看得到還要不要人取 AED。`,
        primary: step(`看${other.person.name}的手機`, openAider(other.person.id)),
      }
    }
    if (mine === "refused") {
      const pending = frozenMembers(state).find((item) => item.person.id !== person.id && responseOf(state, item.person.id) === "none")
      return {
        title: "這次不去，沒有處分",
        detail: "沒有次數上限。可以看下一位，或看如果一直沒有人去會怎樣。",
        primary: pending
          ? step(`看${pending.person.name}的手機`, openAider(pending.person.id))
          : step("回到現場的人", [{ type: "role", role: "scene" }]),
        secondary: !state.expanded && !accepted ? step("如果一直沒有人說會去", [{ type: "expand" }], "expand") : undefined,
      }
    }
    return {
      title: "回到現場，請另一個人確認",
      detail: "按了到達也不會有徽章。",
      primary: step("回到現場的人", [{ type: "role", role: "scene" }]),
    }
  }

  const unverified = [...summary.going, ...summary.fetching].filter((item) => !state.verified[item.person.id])
  if (accepted && unverified.length === 0 && state.role !== "need") {
    return {
      title: "可以交給救護人員了",
      detail: "現場確認過的人才有徽章。這一頁不指揮救護車。",
      primary: step("打開交接", [{ type: "role", role: "handover" }]),
    }
  }
  if (accepted && state.role === "scene" && unverified[0]) {
    const who = unverified[0]
    return {
      title: `請確認${who.person.name}是不是真的來幫忙`,
      detail: "只按了會去，沒有徽章。要在場的另一個人確認。你看不到他的即時位置，只看到大致方向。",
      primary: step(`確認${who.person.name}確實參與`, [{ type: "verify", id: who.person.id }]),
      secondary: other ? step(`看${other.person.name}的手機`, openAider(other.person.id)) : undefined,
    }
  }
  if (accepted && state.role === "need") {
    return {
      title: "已有人說會來",
      detail: "你看得到大致方向和還要多久，看不到所有急救員的即時位置。若你還能打電話，請打 999。",
      primary: step("請身旁的人看現場引導", [{ type: "role", role: "scene" }]),
    }
  }
  if (!accepted && state.role === "need") {
    return {
      title: "還沒有人說會來",
      detail: "不保證有人趕到。請打 999，或把電話交給身旁的人。",
      primary: step("請身旁的人看現場引導", [{ type: "role", role: "scene" }]),
    }
  }
  const first = frozenMembers(state)[0]
  return {
    title: "去看最近一位急救員的手機",
    detail: "這一批按這一刻的步行時間同時通知。近的較響，遠的較輕。人一走動，名單會跟著變。",
    primary: step(`打開${first?.person.name ?? "急救員"}的手機`, openAider(first?.person.id ?? "lam"), "open-aider"),
    secondary: !state.expanded ? step("如果一直沒有人說會去", [{ type: "expand" }], "expand") : step("看人們怎樣移動", [{ type: "role", role: "coord" }]),
  }
}
