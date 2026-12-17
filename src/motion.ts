import { PEOPLE, type Person, type Tier } from "./data.ts"
import { type Locate, along, clockLabel, haversine, headingOf, metersBetween, travel } from "./geo.ts"

export { clockLabel, haversine, headingOf, metersBetween }

export function pathPoint(person: Person, tick: number): Locate {
  return along(person.path, tick * person.speed)
}

export function travelPoint(from: Locate, to: { lat: number; lon: number }, startTick: number, tick: number, span: number): Locate {
  return travel(from, to, startTick, tick, span)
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
