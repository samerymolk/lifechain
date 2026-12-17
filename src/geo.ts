export interface Waypoint {
  lat: number
  lon: number
  walkSec: number
}

export interface Locate {
  lat: number
  lon: number
  walkSec: number
}

export function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371000
  const p1 = (a.lat * Math.PI) / 180
  const p2 = (b.lat * Math.PI) / 180
  const dp = ((b.lat - a.lat) * Math.PI) / 180
  const dl = ((b.lon - a.lon) * Math.PI) / 180
  const x = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(x))
}

export function metersBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  return Math.max(10, Math.round(haversine(a, b) / 10) * 10)
}

export function headingOf(from: { lat: number; lon: number }, to: { lat: number; lon: number }): string {
  const dLat = from.lat - to.lat
  const dLon = from.lon - to.lon
  const angle = Math.atan2(dLon, dLat)
  const names = ["北", "東北", "東", "東南", "南", "西南", "西", "西北"]
  const index = (Math.round(angle / (Math.PI / 4)) + 8) % 8
  return names[index]
}

export function loopPath(points: Waypoint[]): Waypoint[] {
  if (points.length < 2) return points
  return points.concat(points.slice(0, -1).reverse())
}

export function along(path: Waypoint[], meters: number): Locate {
  if (path.length === 0) return { lat: 0, lon: 0, walkSec: 0 }
  if (path.length === 1) return path[0]
  const lengths: number[] = []
  let total = 0
  for (let i = 0; i < path.length; i++) {
    const a = path[i]
    const b = path[(i + 1) % path.length]
    const len = haversine(a, b)
    lengths.push(len)
    total += len
  }
  if (total === 0) return path[0]
  let left = meters % total
  if (left < 0) left += total
  for (let i = 0; i < path.length; i++) {
    if (left <= lengths[i] || i === path.length - 1) {
      const a = path[i]
      const b = path[(i + 1) % path.length]
      const f = lengths[i] === 0 ? 0 : Math.min(1, left / lengths[i])
      return {
        lat: a.lat + (b.lat - a.lat) * f,
        lon: a.lon + (b.lon - a.lon) * f,
        walkSec: a.walkSec + (b.walkSec - a.walkSec) * f,
      }
    }
    left -= lengths[i]
  }
  return path[0]
}

export function travel(from: Locate, to: { lat: number; lon: number }, startTick: number, tick: number, span: number): Locate {
  const t = Math.min(1, Math.max(0, (tick - startTick) / Math.max(1, span)))
  return {
    lat: from.lat + (to.lat - from.lat) * t,
    lon: from.lon + (to.lon - from.lon) * t,
    walkSec: from.walkSec * (1 - t),
  }
}

export function clockLabel(tick: number): string {
  const total = 6 * 60 + tick * 15
  const minute = Math.floor(total / 60) % 60
  const second = total % 60
  return `20:${minute.toString().padStart(2, "0")}:${second.toString().padStart(2, "0")}`
}

export function formatSpan(sec: number): string {
  const whole = Math.max(0, Math.round(sec))
  const minute = Math.floor(whole / 60)
  const second = whole % 60
  if (minute === 0) return `${second} 秒`
  if (second === 0) return `${minute} 分`
  return `${minute} 分 ${second} 秒`
}

export function clockFromCollapse(sec: number): string {
  const total = 6 * 60 + Math.round(sec)
  const minute = Math.floor(total / 60) % 60
  const second = ((total % 60) + 60) % 60
  return `20:${minute.toString().padStart(2, "0")}:${second.toString().padStart(2, "0")}`
}
