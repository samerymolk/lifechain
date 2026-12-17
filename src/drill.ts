import { AEDS, BUILDING, PEOPLE, personById } from "./data.ts"
import { clockFromCollapse, formatSpan, haversine } from "./geo.ts"
import { pathPoint } from "./motion.ts"
import { ROUTES } from "./routes.ts"

export const TICK_SEC = 15
export const COLLAPSE_TICK = 4

const DISCOVER = 40
const CALL = 65
const CPR = 85
const ACCEPT = 85
const CHI_ACCEPT = 100
const LAM_WALK = 41
const CHI_WALK = 159
const UPSTAIRS = 185
const FS_APPROACH = 30
const FS_WALK = ROUTES.aed_fs.sec
const PRINCE_ACCESS = 215
const PRINCE_WALK = ROUTES.aed_prince.sec
const MTR_APPROACH = 40
const MTR_WALK = ROUTES.aed_mtr.sec
const CREW_PREP = 60
const DRIVE = ROUTES.drive.sec

export const MARK = {
  discover: DISCOVER,
  call: CALL,
  cpr: CPR,
  accept: ACCEPT,
  chiAccept: CHI_ACCEPT,
  lamDoor: ACCEPT + LAM_WALK,
  lamFloor: ACCEPT + LAM_WALK + UPSTAIRS,
  chiDoor: CHI_ACCEPT + CHI_WALK,
  chiFloor: CHI_ACCEPT + CHI_WALK + UPSTAIRS,
  fsDevice: ACCEPT + FS_APPROACH,
  fsDoor: ACCEPT + FS_APPROACH + FS_WALK,
  fsUse: ACCEPT + FS_APPROACH + FS_WALK + UPSTAIRS,
  princeDevice: ACCEPT + PRINCE_ACCESS,
  princeDoor: ACCEPT + PRINCE_ACCESS + PRINCE_WALK,
  princeUse: ACCEPT + PRINCE_ACCESS + PRINCE_WALK + UPSTAIRS,
  mtrDevice: ACCEPT + MTR_APPROACH,
  mtrDoor: ACCEPT + MTR_APPROACH + MTR_WALK,
  mtrUse: ACCEPT + MTR_APPROACH + MTR_WALK + UPSTAIRS,
  crewDepart: CALL + CREW_PREP,
  crewDoor: CALL + CREW_PREP + DRIVE,
  crewFloor: CALL + CREW_PREP + DRIVE + UPSTAIRS,
  floor: UPSTAIRS,
  lamWalk: LAM_WALK,
  chiWalk: CHI_WALK,
  fsWalk: FS_WALK,
  fsMeters: ROUTES.aed_fs.meters,
  princeWalk: PRINCE_WALK,
  princeMeters: ROUTES.aed_prince.meters,
  mtrWalk: MTR_WALK,
  mtrMeters: ROUTES.aed_mtr.meters,
  drive: DRIVE,
  driveMeters: ROUTES.drive.meters,
  fsApproach: FS_APPROACH,
  mtrApproach: MTR_APPROACH,
  princeAccess: PRINCE_ACCESS,
  crewPrep: CREW_PREP,
}

export const BEATS = [
  0, DISCOVER, CALL, CPR, CHI_ACCEPT, MARK.fsDevice, MARK.lamDoor, MARK.crewDoor, MARK.chiDoor, MARK.fsDoor, MARK.lamFloor,
  MARK.crewFloor, MARK.princeDoor, MARK.mtrDoor, MARK.chiFloor, MARK.fsUse,
]

const TAIL: Record<string, string> = {
  lam: "382",
  sui: "382",
  ching: "507",
  chun: "164",
  hang: "903",
  wai: "275",
  bok: "641",
  yu: "818",
  chi: "336",
  mei: "552",
  hong: "709",
  tung: "441",
  jit: "128",
  chi2: "960",
  hei: "274",
  long: "615",
  si: "808",
  loi: "473",
  ban: "218",
}

const AED_CODE: Record<string, string> = { fs: "1", prince: "2", mtr: "3" }

export type Tone = "orange" | "blue" | "green" | "yellow" | "gray" | "red" | "cyan"
export type Zone = "街上" | "正門" | "樓上"
export type TaskName = "scene" | "fs" | "prince" | "mtr" | "stop"
export type LockReaction = "going" | "refused" | "fetching" | "got" | "arrived"

export interface Lock {
  reaction: LockReaction
  at: number
}

export interface TaskLock {
  task: TaskName
  at: number
}

export interface DrillInput {
  tick: number
  scripted: boolean
  collapseTick: number | null
  minElapsed: number
  locks: Record<string, Lock>
  tasks: Record<string, TaskLock>
}

export interface Actor {
  id: string
  tail: string
  name: string
  lat: number
  lon: number
  label: string
  tone: Tone
  arrow: { lat: number; lon: number } | null
  zone: Zone
  task: string
}

export interface AedVisual {
  id: string
  code: string
  name: string
  lat: number
  lon: number
  phase: "idle" | "live" | "taken" | "stopped"
  note: string
}

export interface CrewVisual {
  lat: number
  lon: number
  label: string
  zone: Zone
}

export interface DrillEvent {
  id: string
  at: number
  text: string
}

interface Spot {
  lat: number
  lon: number
}

const DOOR: Spot = { lat: BUILDING.lat + 0.00012, lon: BUILDING.lon - 0.00008 }
const STAIR_SPOT: Spot = { lat: BUILDING.lat + 0.00002, lon: BUILDING.lon + 0.00002 }

function aedSpot(id: string): Spot {
  const aed = AEDS.find((item) => item.id === id) ?? AEDS[0]
  return { lat: aed.lat, lon: aed.lon }
}

export function tailOf(id: string): string {
  const tail = TAIL[id] ?? "000"
  const same = Object.entries(TAIL)
    .filter(([, value]) => value === tail)
    .map(([key]) => key)
    .sort()
  if (same.length < 2) return tail
  return `${tail}-${same.indexOf(id) + 1}`
}

export function elapsedSec(state: DrillInput): number | null {
  if (!state.scripted || state.collapseTick == null || state.tick < state.collapseTick) return null
  return Math.max(state.minElapsed, (state.tick - state.collapseTick) * TICK_SEC)
}

export function drillClock(state: DrillInput): string {
  const elapsed = elapsedSec(state)
  if (elapsed == null) {
    const start = state.collapseTick ?? COLLAPSE_TICK
    return clockFromCollapse((state.tick - start) * TICK_SEC)
  }
  return clockFromCollapse(elapsed)
}

export function tickForBeat(collapseTick: number, beat: number): number {
  return collapseTick + Math.ceil(beat / TICK_SEC)
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function mix(a: Spot, b: Spot, t: number): Spot {
  const c = clamp01(t)
  return { lat: a.lat + (b.lat - a.lat) * c, lon: a.lon + (b.lon - a.lon) * c }
}

function along(path: readonly (readonly [number, number])[], t: number): Spot {
  const pts = path.map(([lat, lon]) => ({ lat, lon }))
  if (pts.length === 0) return DOOR
  if (pts.length === 1) return pts[0]
  const lengths: number[] = []
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const len = haversine(pts[i], pts[i + 1])
    lengths.push(len)
    total += len
  }
  let left = clamp01(t) * total
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] || i === lengths.length - 1) {
      const f = lengths[i] === 0 ? 0 : left / lengths[i]
      return mix(pts[i], pts[i + 1], f)
    }
    left -= lengths[i]
  }
  return pts[pts.length - 1]
}

function homeOf(id: string, tick: number): Spot {
  const person = personById(id)
  if (!person) return DOOR
  const here = pathPoint(person, tick)
  return { lat: here.lat, lon: here.lon }
}

interface Motion {
  spot: Spot
  zone: Zone
  label: string
  tone: Tone
  arrow: Spot | null
  task: string
}

function stopped(state: DrillInput, id: string, elapsed: number): number | null {
  const task = state.tasks[id]
  if (task?.task === "stop" && task.at <= elapsed) return task.at
  const lock = state.locks[id]
  if (lock?.reaction === "refused" && lock.at <= elapsed) return lock.at
  return null
}

function taskOf(state: DrillInput, id: string, fallback: TaskName): TaskName {
  const task = state.tasks[id]
  if (!task) return fallback
  return task.task
}

interface Delivery {
  id: "fs" | "prince" | "mtr"
  at: number
  carrier: string
}

function deliveries(state: DrillInput): Delivery[] {
  const rows: Delivery[] = [
    { id: "fs", at: MARK.fsUse, carrier: "ching" },
    { id: "prince", at: MARK.princeUse, carrier: "wai" },
    { id: "mtr", at: MARK.mtrUse, carrier: "bok" },
  ]
  return rows.filter((row) => {
    const task = taskOf(state, row.carrier, row.id)
    if (task === "stop") return false
    if (task !== row.id && state.tasks[row.carrier]) return false
    const lock = state.locks[row.carrier]
    if (lock?.reaction === "refused") return false
    return true
  })
}

export function delivery(state: DrillInput, elapsed: number): Delivery | null {
  const rows = deliveries(state).sort((a, b) => a.at - b.at)
  const done = rows.find((row) => elapsed >= row.at)
  return done ?? null
}

function standDownAt(state: DrillInput, elapsed: number, self: string): number | null {
  const own = stopped(state, self, elapsed)
  if (own != null) return own
  const won = delivery(state, elapsed)
  if (won && won.carrier !== self) return won.at
  return null
}

function actor(id: string, motion: Motion): Actor {
  const person = personById(id)
  return {
    id,
    tail: tailOf(id),
    name: person?.name ?? id,
    lat: motion.spot.lat,
    lon: motion.spot.lon,
    label: motion.label,
    tone: motion.tone,
    arrow: motion.arrow,
    zone: motion.zone,
    task: motion.task,
  }
}

function plain(id: string, tick: number, label: string, tone: Tone, zone: Zone): Actor {
  const here = homeOf(id, tick)
  return actor(id, { spot: here, zone, label, tone, arrow: null, task: "" })
}

function runner(
  state: DrillInput,
  id: string,
  elapsed: number,
  accept: number,
  walk: number,
  fallback: TaskName,
): Motion {
  const task = taskOf(state, id, fallback)
  const halt = stopped(state, id, elapsed)
  const lock = state.locks[id]
  const start = lock && (lock.reaction === "going" || lock.reaction === "arrived") ? Math.min(accept, lock.at) : accept
  const doorAt = start + walk
  const floorAt = doorAt + UPSTAIRS
  const now = halt ?? elapsed
  const home = homeOf(id, state.tick)
  if (task === "stop" || lock?.reaction === "refused") {
    return { spot: home, zone: "街上", label: lock?.reaction === "refused" ? "這次不去" : "叫停", tone: "gray", arrow: null, task: "叫停" }
  }
  if (task !== "scene") {
    return fetcher(state, id, elapsed, task, ACCEPT, 20, 0)
  }
  if (now < start) {
    return { spot: home, zone: "街上", label: elapsed >= CALL ? "未決定" : "", tone: elapsed >= CALL ? "yellow" : "gray", arrow: null, task: "前往現場" }
  }
  if (lock?.reaction === "arrived" || now >= floorAt) {
    return { spot: STAIR_SPOT, zone: "樓上", label: delivery(state, elapsed) ? "正在AED+CPR" : "正在CPR", tone: "green", arrow: null, task: "前往現場" }
  }
  if (now >= doorAt) {
    return { spot: DOOR, zone: "正門", label: "在正門", tone: "orange", arrow: null, task: "前往現場" }
  }
  return {
    spot: mix(home, DOOR, (now - start) / walk),
    zone: "街上",
    label: "前往現場",
    tone: "orange",
    arrow: DOOR,
    task: "前往現場",
  }
}

function fetcher(
  state: DrillInput,
  id: string,
  elapsed: number,
  task: TaskName,
  accept: number,
  approach: number,
  access: number,
): Motion {
  const aedId = task === "fs" || task === "prince" || task === "mtr" ? task : "fs"
  const walk = aedId === "fs" ? FS_WALK : aedId === "prince" ? PRINCE_WALK : MTR_WALK
  const route = aedId === "fs" ? ROUTES.aed_fs.path : aedId === "prince" ? ROUTES.aed_prince.path : ROUTES.aed_mtr.path
  const lock = state.locks[id]
  let deviceAt = accept + approach + access
  let doorAt = deviceAt + walk
  let floorAt = doorAt + UPSTAIRS
  if (lock?.reaction === "got") {
    deviceAt = lock.at
    doorAt = lock.at + walk
    floorAt = doorAt + UPSTAIRS
  }
  if (lock?.reaction === "arrived") {
    deviceAt = Math.min(deviceAt, lock.at)
    doorAt = lock.at
    floorAt = lock.at
  }
  const code = AED_CODE[aedId]
  const target = aedSpot(aedId)
  const home = homeOf(id, state.tick)
  const halt = standDownAt(state, elapsed, id)
  const start = lock && (lock.reaction === "fetching" || lock.reaction === "going" || lock.reaction === "got" || lock.reaction === "arrived") ? Math.min(accept, lock.at) : accept
  const now = halt ?? elapsed
  if (lock?.reaction === "refused" || task === "stop") {
    return { spot: home, zone: "街上", label: lock?.reaction === "refused" ? "這次不去" : "叫停", tone: "gray", arrow: null, task: `${code}號` }
  }
  if (halt != null && halt <= elapsed && !(delivery(state, elapsed)?.carrier === id)) {
    const parked = motionAt(home, target, route, start, deviceAt, doorAt, floorAt, halt, code)
    return { ...parked, label: "不用再送", tone: "gray", arrow: null }
  }
  return motionAt(home, target, route, start, deviceAt, doorAt, floorAt, now, code)
}

function motionAt(
  home: Spot,
  target: Spot,
  route: readonly (readonly [number, number])[],
  start: number,
  deviceAt: number,
  doorAt: number,
  floorAt: number,
  now: number,
  code: string,
): Motion {
  const task = `去取AED ${code}`
  if (now < start) {
    return { spot: home, zone: "街上", label: "未決定", tone: "yellow", arrow: null, task }
  }
  if (now < deviceAt) {
    return { spot: mix(home, target, (now - start) / Math.max(1, deviceAt - start)), zone: "街上", label: `去取AED ${code}`, tone: "blue", arrow: target, task }
  }
  if (now < doorAt) {
    const t = (now - deviceAt) / Math.max(1, doorAt - deviceAt)
    return { spot: along(route, t), zone: "街上", label: "已取到AED", tone: "blue", arrow: DOOR, task }
  }
  if (now < floorAt) {
    return { spot: DOOR, zone: "正門", label: "在正門", tone: "blue", arrow: null, task }
  }
  return { spot: STAIR_SPOT, zone: "樓上", label: "正在AED+CPR", tone: "green", arrow: null, task }
}

function scriptedMotion(state: DrillInput, id: string, elapsed: number): Motion | null {
  if (elapsed < CALL) return null
  const sceneTask = taskOf(state, id, id === "lam" || id === "chi" ? "scene" : "fs")
  if (id === "lam") return sceneTask === "scene" ? runner(state, id, elapsed, ACCEPT, LAM_WALK, "scene") : fetcher(state, id, elapsed, sceneTask, ACCEPT, 30, 0)
  if (id === "chi") return sceneTask === "scene" ? runner(state, id, elapsed, CHI_ACCEPT, CHI_WALK, "scene") : fetcher(state, id, elapsed, sceneTask, CHI_ACCEPT, 30, 0)
  if (id === "ching") return taskOf(state, id, "fs") === "scene" ? runner(state, id, elapsed, ACCEPT, 90, "scene") : fetcher(state, id, elapsed, taskOf(state, id, "fs"), ACCEPT, FS_APPROACH, 0)
  if (id === "wai") return taskOf(state, id, "prince") === "scene" ? runner(state, id, elapsed, ACCEPT, 90, "scene") : fetcher(state, id, elapsed, taskOf(state, id, "prince"), ACCEPT, 0, PRINCE_ACCESS)
  if (id === "bok") return taskOf(state, id, "mtr") === "scene" ? runner(state, id, elapsed, ACCEPT, 90, "scene") : fetcher(state, id, elapsed, taskOf(state, id, "mtr"), ACCEPT, MTR_APPROACH, 0)
  return null
}

export function actors(state: DrillInput): Actor[] {
  const elapsed = elapsedSec(state)
  return PEOPLE.map((person) => {
    if (elapsed == null) return plain(person.id, state.tick, "", "gray", "街上")
    if (person.id === "ban") {
      if (elapsed < DISCOVER) return plain(person.id, state.tick, "", "gray", "街上")
      const won = delivery(state, elapsed)
      if (elapsed >= CPR) {
        return actor(person.id, {
          spot: STAIR_SPOT,
          zone: "樓上",
          label: won ? "正在AED+CPR" : "正在CPR",
          tone: "green",
          arrow: null,
          task: "現場施救",
        })
      }
      if (elapsed >= CALL) {
        return actor(person.id, { spot: STAIR_SPOT, zone: "樓上", label: "求救", tone: "red", arrow: null, task: "求救" })
      }
      return actor(person.id, { spot: STAIR_SPOT, zone: "樓上", label: "發現", tone: "red", arrow: null, task: "發現" })
    }
    if (person.id === "sui") {
      if (elapsed < DISCOVER) return plain(person.id, state.tick, "", "gray", "街上")
      return plain(person.id, state.tick, "圍觀", "gray", "街上")
    }
    if (person.id === "loi") {
      if (elapsed < CALL) return plain(person.id, state.tick, "", "gray", "街上")
      return plain(person.id, state.tick, "不通知", "gray", "街上")
    }
    const mission = scriptedMotion(state, person.id, elapsed)
    if (mission) return actor(person.id, mission)
    if (person.id === "chun") return decided(state, person.id, elapsed, "這次不去", "gray")
    if (person.id === "hang" || person.id === "mei" || person.id === "hong") return decided(state, person.id, elapsed, "沒回應", "gray")
    if (person.id === "yu") return decided(state, person.id, elapsed, "這次不去", "gray")
    if (["tung", "jit", "chi2"].includes(person.id)) return decided(state, person.id, elapsed, "沒回應", "gray")
    return plain(person.id, state.tick, "", "gray", "街上")
  })
}

function decided(state: DrillInput, id: string, elapsed: number, label: string, tone: Tone): Actor {
  const lock = state.locks[id]
  if (lock?.reaction === "refused") return plain(id, state.tick, "這次不去", "gray", "街上")
  if (lock?.reaction === "going") return actor(id, runner(state, id, elapsed, lock.at, id === "chi" ? CHI_WALK : LAM_WALK, "scene"))
  if (elapsed < CALL) return plain(id, state.tick, "", "gray", "街上")
  if (elapsed < ACCEPT) return plain(id, state.tick, "未決定", "yellow", "街上")
  return plain(id, state.tick, label, tone, "街上")
}

export function aedVisuals(state: DrillInput): AedVisual[] {
  const elapsed = elapsedSec(state)
  const won = elapsed == null ? null : delivery(state, elapsed)
  return AEDS.map((aed) => {
    const code = AED_CODE[aed.id] ?? ""
    let phase: AedVisual["phase"] = "idle"
    let note = "尚未響應"
    if (elapsed != null && elapsed >= CALL) {
      phase = "live"
      note = "正在響應"
      if (won?.id === aed.id) {
        phase = "taken"
        note = "已取走，並已用於施救"
      } else if (won) {
        phase = "stopped"
        note = "另一台已送到，這台停止"
      } else if (aed.id === "fs" && stopped(state, "ching", elapsed) != null) {
        phase = "stopped"
        note = "取這台的人已停下，另外兩台繼續"
      }
    }
    if (aed.id === "prince") note = `${note}。另一幢大廈 10 樓，登記沒寫開放時間，晚上可能拿不到。公開登記沒有櫃門密碼。`
    return { id: aed.id, code, name: aed.name, lat: aed.lat, lon: aed.lon, phase, note }
  })
}

export function crewVisual(state: DrillInput): CrewVisual | null {
  const elapsed = elapsedSec(state)
  if (elapsed == null || elapsed < CALL) return null
  if (elapsed < MARK.crewDepart) {
    return { lat: 22.31195, lon: 114.22595, label: "救護人員", zone: "街上" }
  }
  if (elapsed < MARK.crewDoor) {
    const t = (elapsed - MARK.crewDepart) / DRIVE
    const spot = along(ROUTES.drive.path, t)
    return { ...spot, label: "救護人員", zone: "街上" }
  }
  if (elapsed < MARK.crewFloor) return { ...DOOR, label: "救護人員", zone: "正門" }
  return { ...STAIR_SPOT, label: "救護人員", zone: "樓上" }
}

export function patientVisual(state: DrillInput): Spot | null {
  if (elapsedSec(state) == null) return null
  return { lat: BUILDING.lat, lon: BUILDING.lon }
}

export function sceneStatus(state: DrillInput): { title: string; coming: string; aed: string; crew: string } {
  const elapsed = elapsedSec(state)
  if (elapsed == null) {
    return {
      title: "人們還在街上走動",
      coming: "還沒有人倒下。",
      aed: "三台 AED 尚未響應。",
      crew: "尚未打 999。",
    }
  }
  const won = delivery(state, elapsed)
  const title = won ? "正在AED+CPR" : elapsed >= CPR ? "正在CPR" : elapsed >= CALL ? "已求救，尚未開始按壓" : elapsed >= DISCOVER ? "有人發現，尚未求救" : "有人剛剛倒下"
  const comingMin = Math.max(0, Math.ceil((MARK.lamFloor - elapsed) / 60))
  const aedMin = Math.max(0, Math.ceil(((won?.at ?? MARK.fsUse) - elapsed) / 60))
  const crewMin = Math.max(0, Math.ceil((MARK.crewFloor - elapsed) / 60))
  return {
    title,
    coming: elapsed >= MARK.lamFloor ? "已有人到達患者身旁。約數含假設的上樓時間。" : `有人正來，大約還要 ${comingMin} 分鐘。約數含假設的上樓時間。`,
    aed: won ? "一台 AED 已送到並開始用於施救。另外兩台已停止。" : `AED 仍在送來，最快大約還要 ${aedMin} 分鐘。三台同時響應。`,
    crew: elapsed >= MARK.crewFloor ? "救護人員的估計已到患者身旁。這是估計，不是調度。" : `救護人員估計大約還要 ${crewMin} 分鐘。這是估計，不是調度。`,
  }
}

export interface TimeRow {
  id: string
  label: string
  sec: number
  kind: "assumption" | "route" | "total"
  note: string
}

export function drillRows(): TimeRow[] {
  const floorNote = "進入、等升降機、升到 8 樓、走到工場，合計 3 分 5 秒，全部是假設。"
  return [
    { id: "down", label: "倒下", sec: 0, kind: "assumption", note: "示範把這一刻訂為 20:06:00。" },
    { id: "seen", label: "同層有人發現，另一人圍觀", sec: DISCOVER, kind: "assumption", note: "假設 40 秒。沒有實測這層工場。" },
    { id: "call", label: "路人求救，並打 999", sec: CALL, kind: "assumption", note: "發現後再假設 25 秒。系統同時自動分工。這一頁不會撥號。" },
    { id: "cpr", label: "開始胸外按壓", sec: CPR, kind: "assumption", note: "求救後再假設 20 秒。此前面現場顯示尚未按壓，之後顯示正在CPR。" },
    { id: "accept", label: "有人按了前往，有人按了去取 AED", sec: ACCEPT, kind: "assumption", note: "假設通知後 20 秒。有人這次不去，有人沒回應。拒絕沒有次數上限。" },
    { id: "lam-door", label: "前往現場的人到正門", sec: MARK.lamDoor, kind: "route", note: `正門前 ${LAM_WALK} 秒是已查的步行時間。箭頭指向大廈。` },
    { id: "lam-floor", label: "這人到 8 樓", sec: MARK.lamFloor, kind: "total", note: floorNote },
    { id: "crew-depart", label: "救護車估計出發", sec: MARK.crewDepart, kind: "assumption", note: `打 999 後假設站內準備 ${CREW_PREP} 秒。不是調度。` },
    { id: "crew-door", label: "救護車估計到正門", sec: MARK.crewDoor, kind: "route", note: `行車 ${formatSpan(DRIVE)}、${ROUTES.drive.meters} 米，是已查的普通行車。` },
    { id: "crew-floor", label: "救護人員估計到 8 樓", sec: MARK.crewFloor, kind: "total", note: "正門之後加上與其他人相同的上樓假設。此時 AED 尚未送到，現場已在 CPR。" },
    { id: "fs-device", label: "1 號取到消防局正門 AED", sec: MARK.fsDevice, kind: "assumption", note: `走到機器旁假設 ${FS_APPROACH} 秒。這小段沒有另查路線。` },
    { id: "fs-door", label: "1 號送到大廈正門", sec: MARK.fsDoor, kind: "route", note: `機器到正門 ${formatSpan(FS_WALK)}、${ROUTES.aed_fs.meters} 米，是已查的步行路線。` },
    { id: "fs-use", label: "1 號送到 8 樓並開始用於施救", sec: MARK.fsUse, kind: "total", note: `${floorNote} 現場改為正在AED+CPR。另外兩台此時才停止。` },
    { id: "prince-door", label: "2 號若一直送來，到達正門", sec: MARK.princeDoor, kind: "total", note: `另一幢 10 樓的進出假設 ${formatSpan(PRINCE_ACCESS)}，加上已查步行 ${formatSpan(PRINCE_WALK)}、${ROUTES.aed_prince.meters} 米。主線在 1 號開始施救時把它停下。` },
    { id: "mtr-door", label: "3 號若一直送來，到達正門", sec: MARK.mtrDoor, kind: "total", note: `走到機器旁假設 ${MTR_APPROACH} 秒，加上已查步行 ${formatSpan(MTR_WALK)}、${ROUTES.aed_mtr.meters} 米。主線在 1 號開始施救時把它停下。` },
  ]
}

export function drillEvents(): DrillEvent[] {
  return [
    { id: "down", at: 0, text: "有人在 8 樓倒下。這是示範，不是真實事件。" },
    { id: "seen", at: DISCOVER, text: "同層有人發現。另一人圍觀。" },
    { id: "call", at: CALL, text: "路人發出求救並打 999。系統同時通知最近一批人，三台 AED 各叫附近少數人。" },
    { id: "cpr", at: CPR, text: "現場開始按壓。最近的人前往現場。三人分別去取三台 AED。有人這次不去，有人沒回應。" },
    { id: "chi", at: CHI_ACCEPT, text: "又有一人按了前往現場。正在按壓的人，以及唯一先趕去現場的人，沒有被改去取 AED。" },
    { id: "lam-floor", at: MARK.lamFloor, text: "先趕去的人到達 8 樓。現場確認他參與。只靠位置接近不算。" },
    { id: "crew", at: MARK.crewFloor, text: "救護人員的估計到達 8 樓。當時已有人在 CPR。AED 尚未送到。這不是調度。" },
    { id: "aed", at: MARK.fsUse, text: "1 號 AED 送到並開始用於施救。現場改為正在AED+CPR。另外兩台停止，取機的人改為不用再送。" },
  ]
}

export function soleSceneRunner(state: DrillInput): string | null {
  const elapsed = elapsedSec(state)
  if (elapsed == null) return null
  const ids = actors(state)
    .filter((item) => item.id !== "ban" && item.task === "前往現場" && (item.label === "前往現場" || item.label === "在正門" || item.label === "正在CPR" || item.label === "正在AED+CPR"))
    .map((item) => item.id)
  return ids.length === 1 ? ids[0] : null
}

export const NOTIFIED = ["lam", "chi", "chun", "hang", "tung", "jit", "chi2", "ching", "wai", "bok", "mei", "yu", "hong"]

export function responsibilities(state: DrillInput): { task: string; who: string }[] {
  const elapsed = elapsedSec(state)
  if (elapsed == null || elapsed < CALL) return []
  const rows = actors(state).filter((item) => item.label)
  const groups = new Map<string, string[]>()
  for (const row of rows) {
    const key = row.label
    groups.set(key, [...(groups.get(key) ?? []), row.tail])
  }
  return [...groups.entries()].map(([task, who]) => ({ task, who: who.join("、") }))
}

export function phaseLine(state: DrillInput): string {
  const elapsed = elapsedSec(state)
  if (elapsed == null) return "沙盤播放中 · 人們在街上走動 · 尚未倒下"
  if (elapsed < DISCOVER) return "有人倒下 · 尚未被發現"
  if (elapsed < CALL) return "有人發現 · 尚未求救"
  if (elapsed < CPR) return "已求救並打 999 · 人們尚未決定"
  if (!delivery(state, elapsed)) return "正在CPR · 有人前往，有人去取 AED"
  return "正在AED+CPR · 1 號已用於施救"
}
