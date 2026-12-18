import { AEDS, BUILDING, FLOOR_PARTS, PEOPLE, personById } from "./data.ts"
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
  noshow: ACCEPT + 15,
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
  lat?: number
  lon?: number
}

export interface DrillInput {
  tick: number
  scripted: boolean
  collapseTick: number | null
  minElapsed: number
  locks: Record<string, Lock>
  tasks: Record<string, TaskLock>
  atSec?: number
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
  alarm: boolean
  trail: Spot[] | null
  moving: boolean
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
  moving: boolean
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
const MEI_HOME: Spot = { lat: 22.31255, lon: 114.22645 }

function meiWalk(): number {
  return Math.max(30, Math.round(haversine(MEI_HOME, DOOR) / 1.3))
}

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
  if (state.atSec != null) return state.atSec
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
  trail: Spot[] | null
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
  if (task) return task.task
  if (id === "mei") return "scene"
  return fallback
}

interface Delivery {
  id: "fs" | "prince" | "mtr"
  at: number
  carrier: string
}

const ORIGINAL_AED: Record<string, "fs" | "prince" | "mtr"> = { ching: "fs", wai: "prince", bok: "mtr" }

function fallbackTask(id: string): TaskName {
  if (id === "lam" || id === "chi") return "scene"
  return ORIGINAL_AED[id] ?? "stop"
}

function originOf(state: DrillInput, id: string): Spot {
  const task = state.tasks[id]
  if (task?.lat != null && task.lon != null) return { lat: task.lat, lon: task.lon }
  return homeOf(id, state.tick)
}

function floorSpot(id: string): Spot {
  let salt = 0
  for (const char of id) salt += char.charCodeAt(0)
  const angle = salt * 0.9
  const reach = 0.00009
  return { lat: BUILDING.lat + Math.sin(angle) * reach, lon: BUILDING.lon + Math.cos(angle) * reach }
}

function isMoving(a: { lat: number; lon: number }, b: { lat: number; lon: number } | undefined): boolean {
  if (!b) return false
  return haversine(a, b) > 0.05
}

function walkTo(from: Spot, to: Spot): number {
  return Math.max(30, Math.round(haversine(from, to) / 1.3))
}

interface Schedule {
  start: number
  deviceAt: number
  doorAt: number
  floorAt: number
  route: readonly (readonly [number, number])[] | null
  code: string
}

function sceneSchedule(state: DrillInput, id: string): Schedule {
  const task = state.tasks[id]
  const base = task ? task.at : id === "chi" ? CHI_ACCEPT : id === "mei" ? MARK.noshow : ACCEPT
  const lock = state.locks[id]
  const start = lock?.reaction === "going" ? Math.min(base, lock.at) : base
  const from = originOf(state, id)
  const walk = id === "lam" || id === "chi" ? (id === "lam" ? LAM_WALK : CHI_WALK) : id === "mei" ? meiWalk() : walkTo(from, DOOR)
  return { start, deviceAt: start, doorAt: start + walk, floorAt: start + walk + UPSTAIRS, route: null, code: "" }
}

function fetchSchedule(state: DrillInput, id: string, aedId: "fs" | "prince" | "mtr"): Schedule {
  const original = ORIGINAL_AED[id] === aedId && !state.tasks[id]
  const base = original ? ACCEPT : (state.tasks[id]?.at ?? ACCEPT)
  const lock = state.locks[id]
  const start = lock && (lock.reaction === "fetching" || lock.reaction === "going") ? Math.min(base, lock.at) : base
  const approach = original ? (aedId === "mtr" ? MTR_APPROACH : aedId === "fs" ? FS_APPROACH : 0) : walkTo(originOf(state, id), aedSpot(aedId))
  const access = aedId === "prince" ? PRINCE_ACCESS : 0
  const walk = aedId === "fs" ? FS_WALK : aedId === "prince" ? PRINCE_WALK : MTR_WALK
  const route = aedId === "fs" ? ROUTES.aed_fs.path : aedId === "prince" ? ROUTES.aed_prince.path : ROUTES.aed_mtr.path
  const deviceAt = start + approach + access
  return { start, deviceAt, doorAt: deviceAt + walk, floorAt: deviceAt + walk + UPSTAIRS, route, code: AED_CODE[aedId] ?? "" }
}

function carrierRows(state: DrillInput): Delivery[] {
  const rows: Delivery[] = []
  for (const aedId of ["fs", "prince", "mtr"] as const) {
    for (const person of PEOPLE) {
      if (taskOf(state, person.id, fallbackTask(person.id)) !== aedId) continue
      const plan = fetchSchedule(state, person.id, aedId)
      const halt = stopped(state, person.id, plan.floorAt)
      if (halt != null && halt < plan.floorAt) continue
      rows.push({ id: aedId, at: plan.floorAt, carrier: person.id })
    }
  }
  return rows
}

function deliveries(state: DrillInput): Delivery[] {
  return carrierRows(state)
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

function actor(state: DrillInput, id: string, motion: Motion): Actor {
  const person = personById(id)
  const elapsed = elapsedSec(state)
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
    alarm: elapsed != null && elapsed >= CALL && HIGH_ALARM.includes(id),
    trail: motion.trail,
    moving: false,
  }
}

function plain(state: DrillInput, id: string, label: string, tone: Tone, zone: Zone): Actor {
  const here = homeOf(id, state.tick)
  return actor(state, id, { spot: here, zone, label, tone, arrow: null, task: "", trail: null })
}

function runner(state: DrillInput, id: string, elapsed: number): Motion {
  const task = taskOf(state, id, fallbackTask(id))
  const halt = stopped(state, id, elapsed)
  const lock = state.locks[id]
  const plan = sceneSchedule(state, id)
  const now = halt ?? elapsed
  const home = originOf(state, id)
  if (task === "stop" || lock?.reaction === "refused") {
    return { spot: home, zone: "街上", label: lock?.reaction === "refused" ? "這次不去" : "叫停", tone: "gray", arrow: null, task: "叫停", trail: null }
  }
  if (task === "fs" || task === "prince" || task === "mtr") return fetcher(state, id, elapsed, task)
  if (now < plan.start) {
    return { spot: home, zone: "街上", label: elapsed >= CALL ? "未決定" : "", tone: elapsed >= CALL ? "yellow" : "gray", arrow: null, task: "前往現場", trail: null }
  }
  if (now >= plan.floorAt) {
    return { spot: floorSpot(id), zone: "樓上", label: "協助", tone: "green", arrow: null, task: "前往現場", trail: null }
  }
  if (now >= plan.doorAt) {
    const climbAt = plan.doorAt + Math.min(45, Math.max(0, plan.floorAt - plan.doorAt))
    if (now < climbAt) {
      return { spot: DOOR, zone: "正門", label: "在正門", tone: "orange", arrow: null, task: "前往現場", trail: null }
    }
    const t = (now - climbAt) / Math.max(1, plan.floorAt - climbAt)
    return {
      spot: mix(DOOR, floorSpot(id), t),
      zone: "樓上",
      label: "正上樓",
      tone: "orange",
      arrow: floorSpot(id),
      task: "前往現場",
      trail: null,
    }
  }
  return {
    spot: mix(home, DOOR, (now - plan.start) / Math.max(1, plan.doorAt - plan.start)),
    zone: "街上",
    label: "前往現場",
    tone: "orange",
    arrow: DOOR,
    task: "前往現場",
    trail: null,
  }
}

function fetcher(state: DrillInput, id: string, elapsed: number, task: TaskName): Motion {
  const aedId = task === "prince" || task === "mtr" || task === "fs" ? task : "fs"
  const plan = fetchSchedule(state, id, aedId)
  const target = aedSpot(aedId)
  const home = originOf(state, id)
  const lock = state.locks[id]
  const halt = standDownAt(state, elapsed, id)
  const now = halt ?? elapsed
  if (lock?.reaction === "refused" || task === "stop") {
    return { spot: home, zone: "街上", label: lock?.reaction === "refused" ? "這次不去" : "叫停", tone: "gray", arrow: null, task: `${plan.code}號`, trail: null }
  }
  const moving = motionAt(id, home, target, plan, now)
  if (halt != null && halt <= elapsed && delivery(state, elapsed)?.carrier !== id) {
    return { ...moving, label: "不用再送", tone: "gray", arrow: null, trail: null }
  }
  return moving
}

function motionAt(id: string, home: Spot, target: Spot, plan: Schedule, now: number): Motion {
  const task = `去取AED ${plan.code}`
  const trail = plan.route?.map(([lat, lon]) => ({ lat, lon })) ?? null
  if (now < plan.start) {
    return { spot: home, zone: "街上", label: "未決定", tone: "yellow", arrow: null, task, trail: null }
  }
  if (now < plan.deviceAt) {
    return {
      spot: mix(home, target, (now - plan.start) / Math.max(1, plan.deviceAt - plan.start)),
      zone: "街上",
      label: task,
      tone: "blue",
      arrow: target,
      task,
      trail: null,
    }
  }
  if (now < plan.doorAt) {
    const t = (now - plan.deviceAt) / Math.max(1, plan.doorAt - plan.deviceAt)
    return { spot: along(plan.route ?? [[target.lat, target.lon]], t), zone: "街上", label: "已取到AED", tone: "blue", arrow: DOOR, task, trail }
  }
  const handoff = Math.min(45, plan.floorAt - plan.doorAt)
  if (now < plan.doorAt + handoff) {
    return { spot: DOOR, zone: "正門", label: "在正門交接", tone: "blue", arrow: null, task, trail: null }
  }
  if (now < plan.floorAt) {
    const t = (now - plan.doorAt - handoff) / Math.max(1, plan.floorAt - plan.doorAt - handoff)
    return { spot: mix(DOOR, floorSpot(id), t), zone: "樓上", label: "正送上樓", tone: "blue", arrow: floorSpot(id), task, trail: null }
  }
  return { spot: floorSpot(id), zone: "樓上", label: "正在使用AED", tone: "blue", arrow: null, task, trail: null }
}

function scriptedMotion(state: DrillInput, id: string, elapsed: number): Motion | null {
  if (elapsed < CALL) return null
  if (id === "lam" || id === "chi" || id === "ching" || id === "wai" || id === "bok") {
    const task = taskOf(state, id, fallbackTask(id))
    return task === "scene" || task === "stop" ? runner(state, id, elapsed) : fetcher(state, id, elapsed, task)
  }
  return null
}

function withOneCompressor(state: DrillInput, list: Actor[]): Actor[] {
  const elapsed = elapsedSec(state)
  if (elapsed == null || elapsed < CPR) return list
  const ban = list.find((item) => item.id === "ban")
  let chosen: string | null = ban && stopped(state, "ban", elapsed) == null ? "ban" : null
  if (!chosen) {
    const helper = list.find((item) => item.id !== "ban" && item.zone === "樓上" && item.label === "協助")
    chosen = helper?.id ?? null
  }
  const person = chosen ? list.find((item) => item.id === chosen) : undefined
  if (!person || person.zone !== "樓上") return list
  const label = delivery(state, elapsed) ? "正在AED+CPR" : "正在CPR"
  return list.map((item) => (item.id === chosen ? { ...item, label, tone: "green" } : item))
}

function roster(state: DrillInput): Actor[] {
  const elapsed = elapsedSec(state)
  const list = PEOPLE.map((person) => {
    if (elapsed == null) return plain(state, person.id, "", "gray", "街上")
    if (person.id === "ban") {
      if (elapsed < DISCOVER) return plain(state, person.id, "", "gray", "街上")
      if (elapsed >= CPR) {
        return actor(state, person.id, { spot: floorSpot(person.id), zone: "樓上", label: "協助", tone: "green", arrow: null, task: "現場施救", trail: null })
      }
      if (elapsed >= CALL) {
        return actor(state, person.id, { spot: floorSpot(person.id), zone: "樓上", label: "求救", tone: "red", arrow: null, task: "求救", trail: null })
      }
      return actor(state, person.id, { spot: floorSpot(person.id), zone: "樓上", label: "發現", tone: "red", arrow: null, task: "發現", trail: null })
    }
    if (person.id === "sui") {
      if (elapsed < DISCOVER) return plain(state, person.id, "", "gray", "街上")
      return plain(state, person.id, "圍觀", "gray", "街上")
    }
    if (person.id === "loi") {
      if (elapsed < CALL) return plain(state, person.id, "", "gray", "街上")
      return plain(state, person.id, "不通知", "gray", "街上")
    }
    if (state.tasks[person.id]) {
      const task = state.tasks[person.id].task
      const motion = task === "scene" || task === "stop" ? runner(state, person.id, elapsed) : fetcher(state, person.id, elapsed, task)
      return actor(state, person.id, motion)
    }
    const mission = scriptedMotion(state, person.id, elapsed)
    if (mission) return actor(state, person.id, mission)
    if (person.id === "jit") {
      if (state.locks[person.id]) return decided(state, person.id, elapsed, "沒回應", "gray")
      return jitActor(state, elapsed)
    }
    if (person.id === "mei" && elapsed >= MARK.noshow) return actor(state, person.id, runner(state, person.id, elapsed))
    if (WIDER_NOTIFY.includes(person.id) && elapsed >= MARK.noshow && !state.locks[person.id]) {
      return plain(state, person.id, "外圈已通知", "gray", "街上")
    }
    if (person.id === "chun" || person.id === "yu") return decided(state, person.id, elapsed, "這次不去", "gray")
    if (person.id === "hang" || person.id === "chi2") return decided(state, person.id, elapsed, "沒回應", "gray")
    return plain(state, person.id, "", "gray", "街上")
  })
  return withOneCompressor(state, list)
}

export function actors(state: DrillInput): Actor[] {
  const list = roster(state)
  const elapsed = elapsedSec(state)
  const soon = new Map(roster(elapsed == null ? state : { ...state, atSec: elapsed + 1 }).map((item) => [item.id, item]))
  const paced = new Map(roster({ ...state, tick: state.tick + 1, atSec: elapsed ?? undefined }).map((item) => [item.id, item]))
  return list.map((item) => ({
    ...item,
    moving: isMoving(item, soon.get(item.id)) || isMoving(item, paced.get(item.id)),
  }))
}

function jitActor(state: DrillInput, elapsed: number): Actor {
  const id = "jit"
  const spot = originOf(state, id)
  if (elapsed < CALL) return plain(state, id, "", "gray", "街上")
  if (elapsed < ACCEPT) {
    return actor(state, id, { spot, zone: "街上", label: "未決定", tone: "yellow", arrow: null, task: "", trail: null })
  }
  if (elapsed < MARK.noshow) {
    return actor(state, id, { spot, zone: "街上", label: "已接受未出發", tone: "yellow", arrow: null, task: "已接受", trail: null })
  }
  return actor(state, id, { spot, zone: "街上", label: "接受後未到", tone: "gray", arrow: null, task: "已改派", trail: null })
}

function decided(state: DrillInput, id: string, elapsed: number, label: string, tone: Tone): Actor {
  const lock = state.locks[id]
  const task = state.tasks[id]
  if (lock?.reaction === "refused" && !task) return plain(state, id, "這次不去", "gray", "街上")
  if (task || lock?.reaction === "going" || lock?.reaction === "fetching") {
    const name = task?.task ?? (lock?.reaction === "fetching" ? "fs" : "scene")
    const motion = name === "scene" || name === "stop" ? runner(state, id, elapsed) : fetcher(state, id, elapsed, name)
    return actor(state, id, motion)
  }
  if (elapsed < CALL) return plain(state, id, "", "gray", "街上")
  if (elapsed < ACCEPT) return plain(state, id, "未決定", "yellow", "街上")
  return plain(state, id, label, tone, "街上")
}

function aedIdOf(id: string): "fs" | "prince" | "mtr" | null {
  return id === "fs" || id === "prince" || id === "mtr" ? id : null
}

function pickedUp(state: DrillInput, aedId: "fs" | "prince" | "mtr", elapsed: number): boolean {
  return PEOPLE.some((person) => {
    if (taskOf(state, person.id, fallbackTask(person.id)) !== aedId) return false
    const plan = fetchSchedule(state, person.id, aedId)
    const halt = stopped(state, person.id, plan.deviceAt)
    if (halt != null && halt < plan.deviceAt) return false
    return elapsed >= plan.deviceAt
  })
}

export function aedVisuals(state: DrillInput): AedVisual[] {
  const elapsed = elapsedSec(state)
  const won = elapsed == null ? null : delivery(state, elapsed)
  return AEDS.map((aed) => {
    const code = AED_CODE[aed.id] ?? ""
    const aedId = aedIdOf(aed.id)
    let phase: AedVisual["phase"] = "idle"
    let note = "尚未響應"
    if (elapsed != null && elapsed >= CALL && aedId) {
      phase = "live"
      note = "正在響應"
      const taken = pickedUp(state, aedId, elapsed)
      if (won?.id === aed.id) {
        phase = "taken"
        note = "已送到樓層。是否使用要等現場確認"
      } else if (taken) {
        phase = "taken"
        note = "已取走"
      } else if (won) {
        phase = "stopped"
        note = "另一台已送到，這台停止"
      } else if (carrierRows(state).length === 0) {
        phase = "live"
        note = "沒有人正在送。正在請人去取"
      } else if (carrierRows(state).every((row) => row.id !== aedId)) {
        phase = "stopped"
        note = "取這台的人已停下，另外的繼續"
      }
    }
    if (aed.id === "prince") note = `${note}。另一幢大廈 10 樓，登記沒寫開放時間，晚上可能拿不到。公開登記沒有櫃門密碼。`
    return { id: aed.id, code, name: aed.name, lat: aed.lat, lon: aed.lon, phase, note }
  })
}

function crewSpot(state: DrillInput): Omit<CrewVisual, "moving"> | null {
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

export function crewVisual(state: DrillInput): CrewVisual | null {
  const here = crewSpot(state)
  if (!here) return null
  const elapsed = elapsedSec(state)
  const next = elapsed == null ? null : crewSpot({ ...state, atSec: elapsed + 1 })
  return { ...here, moving: isMoving(here, next ?? undefined) }
}

export function patientVisual(state: DrillInput): Spot | null {
  if (elapsedSec(state) == null) return null
  return { lat: BUILDING.lat, lon: BUILDING.lon }
}

export function chooseAed(state: DrillInput, id: string): "fs" | "prince" | "mtr" {
  const elapsed = elapsedSec(state) ?? 0
  for (const aedId of ["fs", "prince", "mtr"] as const) {
    const busy = carrierRows(state).some((row) => row.id === aedId && row.carrier !== id && row.at > elapsed)
    const owned = PEOPLE.some((person) => person.id !== id && taskOf(state, person.id, fallbackTask(person.id)) === aedId && stopped(state, person.id, elapsed) == null)
    if (!owned && !busy) return aedId
  }
  const here = originOf(state, id)
  let best: "fs" | "prince" | "mtr" = "fs"
  let distance = Number.POSITIVE_INFINITY
  for (const aedId of ["fs", "prince", "mtr"] as const) {
    const gap = haversine(here, aedSpot(aedId))
    if (gap < distance) {
      distance = gap
      best = aedId
    }
  }
  return best
}

export function actionBlock(state: DrillInput, id: string, reaction: "got" | "arrived"): string {
  const elapsed = elapsedSec(state) ?? 0
  const task = taskOf(state, id, fallbackTask(id))
  if (reaction === "got") {
    if (task !== "fs" && task !== "prince" && task !== "mtr") return "你現在的任務不是去取 AED，不能確認拿到。"
    if (elapsed < fetchSchedule(state, id, task).deviceAt) return "人還沒走到這台 AED，不能確認拿到。"
    return ""
  }
  const doorAt = task === "fs" || task === "prince" || task === "mtr" ? fetchSchedule(state, id, task).doorAt : sceneSchedule(state, id).doorAt
  if (elapsed < doorAt) return "人還沒到大廈正門，不能確認到達。"
  return ""
}

export function sceneArrivals(state: DrillInput): { id: string; at: number }[] {
  const rows: { id: string; at: number }[] = []
  for (const person of PEOPLE) {
    if (person.id === "ban" || person.id === "sui" || person.id === "loi") continue
    if (taskOf(state, person.id, fallbackTask(person.id)) !== "scene") continue
    const plan = sceneSchedule(state, person.id)
    const halt = stopped(state, person.id, plan.floorAt)
    if (halt != null && halt < plan.floorAt) continue
    rows.push({ id: person.id, at: plan.floorAt })
  }
  return rows.sort((a, b) => a.at - b.at)
}

const ENTRY_SEC = FLOOR_PARTS.find((part) => part.id === "door")?.sec ?? 45

export interface DoorRow {
  id: string
  who: string
  role: string
  when: string
}

export interface DoorBoard {
  status: string
  rows: DoorRow[]
  meeting: string
  crewUpstairs: boolean
}

const DOOR_MEETING = "有沒有人在正門接他們：未確認。正門還沒有管理員。可請另一位路人下樓迎接。這不是已經安排。"

function aedTaskId(task: string): "fs" | "prince" | "mtr" | null {
  if (task.includes("1")) return "fs"
  if (task.includes("2")) return "prince"
  if (task.includes("3")) return "mtr"
  return null
}

function doorPhase(elapsed: number, doorAt: number, zone: Zone, label: string): string {
  if (zone === "樓上" && (label === "正上樓" || label === "正送上樓")) return "正上樓（假設）"
  if (zone === "樓上") return "已到 8 樓"
  if (zone === "正門") {
    if (elapsed < doorAt + TICK_SEC) return "已到正門"
    if (elapsed < doorAt + ENTRY_SEC) return "進入大廈（假設，晚上可能要保安開門）"
    return "正上樓（假設）"
  }
  return "尚未到正門"
}

function eta(elapsed: number, doorAt: number, phase: string): string {
  if (phase !== "尚未到正門") return phase
  const left = Math.max(1, Math.ceil((doorAt - elapsed) / 60))
  return `尚未到正門，大約還要 ${left} 分鐘`
}

export function doorBoard(state: DrillInput): DoorBoard {
  const elapsed = elapsedSec(state)
  if (elapsed == null || elapsed < CALL) {
    return { status: "尚未到正門", rows: [], meeting: DOOR_MEETING, crewUpstairs: false }
  }
  const rows: DoorRow[] = []
  const reached: { doorAt: number; phase: string }[] = []
  for (const person of actors(state)) {
    if (person.id === "ban" || person.id === "sui" || person.id === "loi") continue
    if (person.label === "這次不去" || person.label === "叫停" || person.label === "不用再送" || person.label === "接受後未到") continue
    const aedId = aedTaskId(person.task)
    const scene = person.task === "前往現場" && ["前往現場", "在正門", "正上樓", "協助"].includes(person.label)
    const fetching = Boolean(aedId) && person.label !== "未決定"
    if (!scene && !fetching) continue
    const plan = scene ? sceneSchedule(state, person.id) : fetchSchedule(state, person.id, aedId ?? "fs")
    const phase = doorPhase(elapsed, plan.doorAt, person.zone, person.label)
    rows.push({
      id: person.id,
      who: tailOf(person.id),
      role: scene ? "前往現場" : `${aedId === "fs" ? "1" : aedId === "prince" ? "2" : "3"} 號 AED`,
      when: eta(elapsed, plan.doorAt, phase),
    })
    if (phase !== "尚未到正門") reached.push({ doorAt: plan.doorAt, phase })
  }
  const crew = crewVisual(state)
  if (crew) {
    const phase = doorPhase(elapsed, MARK.crewDoor, crew.zone, crew.zone === "樓上" ? "救護人員" : crew.label)
    rows.push({ id: "crew", who: "救護估計", role: "救護車", when: eta(elapsed, MARK.crewDoor, phase) })
    if (phase !== "尚未到正門") reached.push({ doorAt: MARK.crewDoor, phase })
  }
  reached.sort((a, b) => a.doorAt - b.doorAt)
  const crewUpstairs = Boolean(crew && crew.zone === "樓上" && elapsed >= MARK.crewFloor)
  return { status: reached[0]?.phase ?? "尚未到正門", rows, meeting: DOOR_MEETING, crewUpstairs }
}

export function entryStatus(state: DrillInput): string {
  return doorBoard(state).status
}

export function confirmablePeople(state: DrillInput): { id: string; kind: "scene" | "aed" }[] {
  const rows: { id: string; kind: "scene" | "aed" }[] = []
  for (const person of actors(state)) {
    if (person.id === "ban" || person.id === "sui" || person.id === "loi") continue
    if (person.zone !== "正門" && person.zone !== "樓上") continue
    if (person.task === "前往現場" && ["在正門", "正上樓", "協助"].includes(person.label)) rows.push({ id: person.id, kind: "scene" })
    if (person.task.startsWith("去取") && ["在正門交接", "正送上樓", "正在使用AED"].includes(person.label)) rows.push({ id: person.id, kind: "aed" })
  }
  return rows
}

export function coverageGap(state: DrillInput): { scene: boolean; aeds: ("fs" | "prince" | "mtr")[] } {
  const elapsed = elapsedSec(state)
  if (elapsed == null || elapsed < CALL) return { scene: false, aeds: [] }
  const people = actors(state)
  const sceneOpen = !people.some((person) => person.task === "前往現場" && ["前往現場", "在正門", "正上樓", "協助"].includes(person.label))
  const sceneRefused = ["lam", "chi", "mei"].some((id) => state.locks[id]?.reaction === "refused")
  const scene = sceneOpen && (elapsed >= ACCEPT || sceneRefused)
  if (delivery(state, elapsed)) return { scene, aeds: [] }
  const covered = new Set(carrierRows(state).map((row) => row.id))
  const aeds = (["fs", "prince", "mtr"] as const).filter((id) => !covered.has(id))
  const aedRefused = ["ching", "wai", "bok"].some((id) => state.locks[id]?.reaction === "refused")
  if (elapsed < ACCEPT && !aedRefused) return { scene, aeds: [] }
  return { scene, aeds }
}

export function sceneStatus(state: DrillInput): { title: string; coming: string; aed: string; crew: string } {
  const elapsed = elapsedSec(state)
  if (elapsed == null) {
    return { title: "人們還在街上走動", coming: "還沒有人倒下。", aed: "三台 AED 尚未響應。", crew: "尚未打 999。" }
  }
  if (elapsed < CALL) {
    return {
      title: elapsed >= DISCOVER ? "有人發現，尚未求救" : "有人剛剛倒下",
      coming: "尚未求救，還沒有人被派來。",
      aed: "三台 AED 尚未響應。",
      crew: "尚未打 999。",
    }
  }
  const won = delivery(state, elapsed)
  const title = won ? "正在AED+CPR" : elapsed >= CPR ? "正在CPR" : "已求救，尚未開始按壓"
  const arrivals = sceneArrivals(state)
  const arrived = arrivals.find((row) => row.at <= elapsed)
  const next = arrivals.find((row) => row.at > elapsed)
  const coming = arrived
    ? "有人已到患者所在的樓層。是否在患者身旁，尚未確認。約數含假設的上樓時間。"
    : next
      ? `有人正來，大約還要 ${Math.max(1, Math.ceil((next.at - elapsed) / 60))} 分鐘。約數含假設的上樓時間。`
      : "目前沒有人正在趕去患者身旁。正在請尚未決定的人考慮前往。"
  const carriers = carrierRows(state).sort((a, b) => a.at - b.at)
  const soonest = carriers[0]
  const aedMin = soonest ? Math.max(1, Math.ceil((soonest.at - elapsed) / 60)) : 0
  const code = won ? (AED_CODE[won.id] ?? "") : ""
  const crewMin = Math.max(1, Math.ceil((MARK.crewFloor - elapsed) / 60))
  const aed = won
    ? `${code} 號已送到樓層。是否用於施救，要等現場確認。另外兩台已停止。`
    : soonest
      ? `有人正在送 AED，最快大約還要 ${aedMin} 分鐘。三台同時響應，直到一台送到並確認使用。`
      : "沒有人正在送 AED。正在請尚未決定的人去取。"
  return {
    title,
    coming,
    aed,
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
    { id: "accept", label: "有人按了前往，有人按了去取 AED", sec: ACCEPT, kind: "assumption", note: "假設通知後 20 秒。有人這次不去，有人沒回應。拒絕沒有次數上限。另有一人按了會去，但還站在原地。" },
    { id: "noshow", label: "接受後未到，立刻改派並擴大通知", sec: MARK.noshow, kind: "assumption", note: "他沒有出發。系統立刻改派另一人前往，並擴大通知。這不是記過。他以往多次這樣（模擬），所以這次不佔高度警報。拒絕仍然沒有處分，也沒有次數上限。" },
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

export function drillEvents(state: DrillInput): DrillEvent[] {
  const events: DrillEvent[] = [
    { id: "down", at: 0, text: "有人在 8 樓倒下。這是示範，不是真實事件。" },
    { id: "seen", at: DISCOVER, text: "同層有人發現。另一人圍觀。" },
    { id: "call", at: CALL, text: "路人發出求救並打 999。系統同時通知最近約 10 人，三台 AED 同時響應。" },
    { id: "cpr", at: CPR, text: "現場只有一個人開始按壓。其他人前往或去取 AED。有人這次不去，有人沒回應。" },
    { id: "crew", at: MARK.crewFloor, text: "救護人員的估計到達 8 樓。當時已有人在 CPR。這不是調度。" },
  ]
  if (!state.locks.jit && !state.tasks.jit) {
    events.push({
      id: "noshow",
      at: MARK.noshow,
      text: "有人接受後沒有出發。立刻改派另一人前往，並擴大通知。這不是記過。拒絕仍然沒有處分，也沒有次數上限。",
    })
  }
  const arrived = sceneArrivals(state)[0]
  if (arrived) events.push({ id: "arrive", at: arrived.at, text: "有人走到患者所在的樓層。尚未由現場確認。只靠時間不算到達，也沒有徽章。" })
  const won = carrierRows(state).sort((a, b) => a.at - b.at)[0]
  if (won) {
    events.push({
      id: "aed",
      at: won.at,
      text: `${AED_CODE[won.id]} 號 AED 送到樓層。尚未由現場確認。現場仍只有一個人按壓。另外兩台停止。`,
    })
  }
  return events.sort((a, b) => a.at - b.at)
}

export function soleSceneRunner(state: DrillInput): string | null {
  const elapsed = elapsedSec(state)
  if (elapsed == null) return null
  const ids = actors(state)
    .filter((item) => {
      if (item.id === "ban") return false
      if (item.label === "正在CPR" || item.label === "正在AED+CPR") return true
      return item.task === "前往現場" && (item.label === "前往現場" || item.label === "在正門" || item.label === "正上樓")
    })
    .map((item) => item.id)
  return ids.length === 1 ? ids[0] : null
}

export function fetchLeaveBlock(state: DrillInput, id: string): string {
  const mine = actors(state).find((item) => item.id === id)
  if (mine?.label === "正在CPR" || mine?.label === "正在AED+CPR") {
    return "你正在按壓。同一時間只有一個人按壓，不能改去取 AED。"
  }
  if (soleSceneRunner(state) === id) return "你是現在唯一趕去現場的人。不能改去取 AED。"
  return ""
}

const NEAREST = ["lam", "jit", "chun", "wai", "chi2", "yu", "hang", "chi", "ching", "bok"]
export const WIDER_NOTIFY = ["mei", "hong", "tung", "hei", "long", "si"]
export const REPEAT_NO_SHOW = ["jit"]

export function alertOrder(ids: readonly string[]): string[] {
  const high: string[] = []
  const rest: string[] = []
  for (const id of ids) {
    if (high.length < 3 && !REPEAT_NO_SHOW.includes(id)) high.push(id)
    else rest.push(id)
  }
  return [...high, ...rest]
}

export const NOTIFIED = alertOrder(NEAREST)
export const HIGH_ALARM = NOTIFIED.slice(0, 3)

export function notifiedAt(elapsed: number | null, state?: DrillInput): string[] {
  const gap = state ? coverageGap(state) : { scene: false, aeds: [] as string[] }
  const open = gap.scene || gap.aeds.length > 0
  if (elapsed != null && (elapsed >= MARK.noshow || open)) return [...NOTIFIED, ...WIDER_NOTIFY]
  return [...NOTIFIED]
}

export function responsibilities(state: DrillInput): { task: string; who: string }[] {
  const elapsed = elapsedSec(state)
  if (elapsed == null || elapsed < CALL) return []
  const quiet = new Set(["", "沒回應", "圍觀", "不通知", "這次不去", "叫停", "未決定", "已接受未出發", "接受後未到", "外圈已通知"])
  const rows = actors(state).filter((item) => item.label && !quiet.has(item.label))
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
  const won = delivery(state, elapsed)
  if (!won) return "正在CPR · 有人前往，有人去取 AED"
  return `正在AED+CPR · ${AED_CODE[won.id] ?? ""} 號已用於施救`
}
