import { PEOPLE, SCALE, type Person, type Spot, type Tier, type Waypoint, spotById } from "./data.ts"

export interface Point {
  x: number
  y: number
}

export function pathPoint(person: Person, tick: number): Point {
  const path = person.path
  if (path.length === 1) return path[0]
  const lengths: number[] = []
  let total = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[i]
    const b = path[(i + 1) % path.length]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    lengths.push(len)
    total += len
  }
  if (total === 0) return path[0]
  let left = (tick * person.speed) % total
  if (left < 0) left += total
  for (let i = 0; i < path.length; i++) {
    if (left <= lengths[i] || i === path.length - 1) {
      const a = path[i]
      const b = path[(i + 1) % path.length]
      const f = lengths[i] === 0 ? 0 : Math.min(1, left / lengths[i])
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
    }
    left -= lengths[i]
  }
  return path[0]
}

export function travelPoint(from: Point, to: Point, startTick: number, tick: number, span = 8): Point {
  const t = Math.min(1, Math.max(0, (tick - startTick) / span))
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
}

export function metersBetween(a: Waypoint, b: Waypoint): number {
  return Math.max(20, Math.round((Math.hypot(a.x - b.x, a.y - b.y) * SCALE) / 10) * 10)
}

export function headingOf(from: Waypoint, to: Waypoint): string {
  const dx = from.x - to.x
  const dy = from.y - to.y
  const angle = Math.atan2(dx, -dy)
  const names = ["北", "東北", "東", "東南", "南", "西南", "西", "西北"]
  const index = (Math.round(angle / (Math.PI / 4)) + 8) % 8
  return names[index]
}

export function minutesAway(meters: number): number {
  return Math.max(1, Math.round(meters / 80))
}

export function clockLabel(tick: number): string {
  const total = 6 * 60 + tick * 15
  const minute = Math.floor(total / 60) % 60
  const second = total % 60
  return `20:${minute.toString().padStart(2, "0")}:${second.toString().padStart(2, "0")}`
}

export function spotPoint(spotId: string): Spot {
  return spotById(spotId)
}

export interface Slot {
  tier: Tier
  ring: "near" | "wider"
  soft: boolean
}

export function slotFor(index: number, alarm: "soft" | "full", expanded: boolean): Slot | null {
  if (alarm === "soft") {
    if (index < 4) return { tier: "normal", ring: "near", soft: true }
    return null
  }
  if (index < 3) return { tier: "high", ring: "near", soft: false }
  if (index < 6) return { tier: "strong", ring: "near", soft: false }
  if (index < 10) return { tier: "normal", ring: "near", soft: false }
  if (expanded && index < 16) return { tier: index === 10 ? "strong" : "normal", ring: "wider", soft: false }
  return null
}

export function qualifiedAiders(): Person[] {
  return PEOPLE.filter((person) => person.kind === "aider" && person.qualified)
}
