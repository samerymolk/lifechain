import { useEffect, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { AEDS, BUILDING, FIRE_STATION, HOSPITAL, PEOPLE, PLACES, googleHref } from "./data.ts"
import { actors, aedVisuals, crewVisual, patientVisual, tailOf } from "./drill.ts"
import { frozenMembers, personPoint, type State } from "./model.ts"
import { ROUTES } from "./routes.ts"

type Mode = "pick" | "public" | "self" | "coord" | "aed" | "scene"

const TONE: Record<string, string> = {
  orange: "#e07a1f",
  blue: "#1a66c2",
  green: "#1d8a45",
  yellow: "#e0b000",
  gray: "#8a8175",
  red: "#6b1020",
  cyan: "#0c6e72",
}

function popup(title: string, body: string, href: string | null): string {
  const link = href ? `<p><a href="${href}" target="_blank" rel="noopener noreferrer">在谷歌地圖打開</a></p>` : ""
  return `<strong>${title}</strong><br/>${body}${link}`
}

interface LabelBox {
  lat: number
  lon: number
  text: string
  className: string
  tip: string
  color: string
  weight: number
  ax: number
  ay: number
  x: number
  y: number
  w: number
  h: number
  parked?: boolean
}

function measureChip(text: string, className: string): { w: number; h: number } {
  const probe = document.createElement("span")
  probe.className = className
  probe.style.position = "absolute"
  probe.style.left = "-9999px"
  probe.style.top = "0"
  probe.textContent = text
  document.body.appendChild(probe)
  const rect = probe.getBoundingClientRect()
  probe.remove()
  const ring = className.includes("alarm") ? 10 : 4
  return { w: Math.ceil(rect.width) + ring, h: Math.ceil(rect.height) + ring }
}

function hits(a: LabelBox, b: LabelBox, gap: number): boolean {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y
}

function inside(box: LabelBox, width: number, height: number): boolean {
  return box.x >= 40 && box.y >= 40 && box.x + box.w <= width - 6 && box.y + box.h <= height - 6
}

function packRows(boxes: LabelBox[], width: number) {
  const gap = 8
  const left = 8
  const ordered = [...boxes].sort((a, b) => b.weight - a.weight || b.w - a.w)
  let x = left
  let y = 74
  let rowH = 0
  for (const box of ordered) {
    if (x > left && x + box.w > width - 6) {
      x = left
      y += rowH + gap
      rowH = 0
    }
    box.x = x
    box.y = y
    box.parked = true
    x += box.w + gap
    rowH = Math.max(rowH, box.h)
  }
}

function placeLabels(map: L.Map, items: Omit<LabelBox, "ax" | "ay" | "x" | "y" | "w" | "h">[]): LabelBox[] {
  const size = map.getSize()
  const boxes: LabelBox[] = []
  for (const item of items) {
    const point = map.latLngToContainerPoint([item.lat, item.lon])
    if (point.x < 20 || point.y < 20 || point.x > size.x - 20 || point.y > size.y - 20) continue
    const chip = measureChip(item.text, item.className)
    boxes.push({ ...item, ax: point.x, ay: point.y, x: point.x - chip.w / 2, y: point.y - chip.h / 2, w: chip.w, h: chip.h })
  }
  if (size.x < 720) {
    packRows(boxes, size.x)
    return boxes
  }
  const placed: LabelBox[] = []
  const ordered = [...boxes].sort((a, b) => b.weight - a.weight || a.ay - b.ay)
  for (const box of ordered) {
    const gap = 4
    let parked = false
    for (let step = 0; step < 160 && !parked; step++) {
      const ring = Math.floor(step / 16)
      const angle = (step % 16) * (Math.PI / 8) + ring * 0.2
      const dist = ring * 22
      const trial = { ...box, x: box.ax + Math.cos(angle) * dist - box.w / 2, y: box.ay + Math.sin(angle) * dist - box.h / 2 }
      if (!inside(trial, size.x, size.y)) continue
      if (placed.some((other) => hits(trial, other, gap))) continue
      box.x = trial.x
      box.y = trial.y
      parked = true
    }
    if (!parked) {
      let best: { x: number; y: number; dist: number } | null = null
      for (let y = 40; y <= size.y - box.h - 6; y += 4) {
        for (let x = 40; x <= size.x - box.w - 6; x += 4) {
          const trial = { ...box, x, y }
          if (placed.some((other) => hits(trial, other, gap))) continue
          const dist = (x + box.w / 2 - box.ax) ** 2 + (y + box.h / 2 - box.ay) ** 2
          if (!best || dist < best.dist) best = { x, y, dist }
        }
      }
      if (best) {
        box.x = best.x
        box.y = best.y
        parked = true
      }
    }
    box.parked = parked
    placed.push(box)
  }
  return boxes
}

function shortLeg(lat: number, lon: number, toLat: number, toLon: number): [number, number][] {
  const dlat = toLat - lat
  const dlon = toLon - lon
  const len = Math.hypot(dlat, dlon) || 1
  const step = Math.min(0.00028, len)
  return [
    [lat, lon],
    [lat + (dlat / len) * step, lon + (dlon / len) * step],
  ]
}

function edgePoint(box: LabelBox): { x: number; y: number } | null {
  const cx = box.x + box.w / 2
  const cy = box.y + box.h / 2
  const dx = box.ax - cx
  const dy = box.ay - cy
  if (Math.hypot(dx, dy) < 14) return null
  const sx = dx !== 0 ? box.w / 2 / Math.abs(dx) : Infinity
  const sy = dy !== 0 ? box.h / 2 / Math.abs(dy) : Infinity
  const scale = Math.min(sx, sy)
  return { x: cx + dx * scale, y: cy + dy * scale }
}

export function MapView({ state, mode, selfId }: { state: State; mode: Mode; selfId?: string }) {
  const node = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const initialMode = useRef(mode)

  useEffect(() => {
    const el = node.current
    if (!el || mapRef.current) return
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: false })
    if (initialMode.current === "scene") {
      map.fitBounds(
        L.latLngBounds([
          [BUILDING.lat, BUILDING.lon],
          ...AEDS.map((aed) => [aed.lat, aed.lon] as [number, number]),
        ]),
        { padding: [56, 56], maxZoom: 18 },
      )
    } else {
      map.setView([BUILDING.lat, BUILDING.lon], 17)
    }
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者',
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    const timer = window.setTimeout(() => map.invalidateSize(), 60)
    return () => {
      window.clearTimeout(timer)
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return

    const add = (lat: number, lon: number, html: string, tip: string, anchor: [number, number] = [10, 10]) => {
      L.marker([lat, lon], {
        icon: L.divIcon({ className: "map-dot", html, iconSize: [8, 8], iconAnchor: anchor }),
        keyboard: false,
      })
        .bindPopup(tip)
        .addTo(layer)
    }

    let drawing = false
    const draw = () => {
      if (drawing) return
      drawing = true
      layer.clearLayers()
      if (!state.scripted) {
        drawLegacy(state, mode, selfId, layer, add)
        drawing = false
        return
      }

      if (mode === "coord") {
        const drive = ROUTES.drive.path.map(([lat, lon]) => [lat, lon] as [number, number])
        L.polyline(drive, { color: "#0c6e72", weight: 3, dashArray: "6 6", opacity: 0.75 })
          .bindPopup("行車估計：觀塘消防局到大廈正門。普通行車，不是調度。")
          .addTo(layer)
      }

      const showPeople = mode === "coord" || mode === "self"
      const people = showPeople ? actors(state).filter((item) => (mode === "self" ? item.id === selfId : true)) : []
      for (const item of people) {
        if (mode === "scene") continue
        const color = TONE[item.tone] ?? "#8a8175"
        const path = item.trail && item.trail.length > 1
          ? item.trail.map((spot) => [spot.lat, spot.lon] as [number, number])
          : item.arrow
            ? shortLeg(item.lat, item.lon, item.arrow.lat, item.arrow.lon)
            : null
        if (!path) continue
        L.polyline(path, { color, weight: 4, opacity: 0.85, dashArray: "7 8" }).addTo(layer)
        const end = path[path.length - 1]
        const prev = path[Math.max(0, path.length - 2)]
        const angle = (Math.atan2(end[1] - prev[1], end[0] - prev[0]) * 180) / Math.PI
        L.marker(end, {
          icon: L.divIcon({
            className: "map-dot",
            html: `<span class="arrow-head" style="color:${color};transform:rotate(${angle}deg)">➤</span>`,
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          }),
          keyboard: false,
          interactive: false,
        }).addTo(layer)
      }

      const labels: Omit<LabelBox, "ax" | "ay" | "x" | "y" | "w" | "h">[] = []
      for (const item of people) {
        if (!item.label) {
          L.marker([item.lat, item.lon], {
            icon: L.divIcon({
              className: "map-dot",
              html: `<i class="pin-dot" style="background:${TONE[item.tone] ?? "#8a8175"}"></i>`,
              iconSize: [8, 8],
              iconAnchor: [6, 6],
            }),
            keyboard: false,
            interactive: false,
          }).addTo(layer)
          continue
        }
        labels.push({
          lat: item.lat,
          lon: item.lon,
          text: `${item.tail} ${item.label} · ${item.zone}`,
          className: `chip ${item.tone}${item.alarm ? " alarm" : ""}`,
          tip: `${item.tail} 是模擬電話末三碼。${item.label}，人在${item.zone}。${item.alarm ? "這人在最近幾位裡，警報較高。" : ""}沒有真實地址，所以沒有谷歌地圖連結。`,
          color: TONE[item.tone] ?? "#8a8175",
          weight: item.alarm ? 2 : 1,
        })
      }

      if (mode !== "pick") {
        for (const aed of aedVisuals(state)) {
          const place = PLACES.find((item) => item.id === `aed-${aed.id}`)
          const mark = aed.phase === "taken" ? "已取走" : aed.phase === "stopped" ? "已停止" : `${aed.code}號`
          labels.push({
            lat: aed.lat,
            lon: aed.lon,
            text: mark,
            className: `chip aed-chip ${aed.phase === "live" ? "live" : aed.phase}`,
            tip: popup(`${aed.code}號 ${aed.name}`, aed.note, place ? googleHref(place) : null),
            color: "#7a3ff0",
            weight: 3,
          })
        }
      }

      const patient = patientVisual(state)
      if (patient && mode !== "pick") {
        labels.push({
          lat: patient.lat,
          lon: patient.lon,
          text: "患者",
          className: "chip red",
          tip: popup(BUILDING.name, "示範情景，並非真實事件。", googleHref(BUILDING)),
          color: "#6b1020",
          weight: 4,
        })
      } else if (mode === "pick" || !patient) {
        labels.push({
          lat: BUILDING.lat,
          lon: BUILDING.lon,
          text: "大廈",
          className: "chip red",
          tip: popup(BUILDING.name, "示範情景，並非真實事件。", googleHref(BUILDING)),
          color: "#6b1020",
          weight: 4,
        })
      }

      if (mode === "scene" && patient) {
        const helping = actors(state).some((item) => item.label === "正在AED+CPR")
        const cpr = state.cpr || actors(state).some((item) => item.label === "正在CPR")
        if (helping || cpr) {
          labels.push({
            lat: patient.lat + 0.00018,
            lon: patient.lon - 0.00012,
            text: helping ? "正在AED+CPR" : "正在CPR",
            className: "chip green",
            tip: "現場狀態。這裡不顯示急救員位置。同一時間只有一個人按壓。",
            color: "#1d8a45",
            weight: 3,
          })
        }
      }

      const crew = crewVisual(state)
      if (crew && mode === "coord") {
        labels.push({
          lat: crew.lat,
          lon: crew.lon,
          text: crew.label,
          className: "chip cyan",
          tip: "救護人員的估計位置。系統不調派這輛車。",
          color: "#0c6e72",
          weight: 2,
        })
      }
      if (mode === "coord") {
        labels.push({
          lat: FIRE_STATION.lat,
          lon: FIRE_STATION.lon,
          text: "消防局",
          className: "chip gray",
          tip: popup(FIRE_STATION.name, FIRE_STATION.address, googleHref(FIRE_STATION)),
          color: "#8a8175",
          weight: 2,
        })
        L.marker([HOSPITAL.lat, HOSPITAL.lon], {
          icon: L.divIcon({ className: "map-dot", html: `<span class="chip gray">醫院</span>`, iconSize: [52, 28], iconAnchor: [26, 14] }),
          keyboard: false,
        })
          .bindPopup(popup(HOSPITAL.name, HOSPITAL.address, googleHref(HOSPITAL)))
          .addTo(layer)
      }

      const boxes = placeLabels(map, labels)
      for (const box of boxes) {
        const edge = edgePoint(box)
        if (edge) {
          const from = map.containerPointToLatLng([box.ax, box.ay])
          const to = map.containerPointToLatLng([edge.x, edge.y])
          L.polyline(
            [
              [from.lat, from.lng],
              [to.lat, to.lng],
            ],
            { color: "#5c5348", weight: 1.25, opacity: 0.9 },
          ).addTo(layer)
        }
        L.marker([box.lat, box.lon], {
          icon: L.divIcon({ className: "map-dot", html: `<i class="pin-dot" style="background:${box.color}"></i>`, iconSize: [8, 8], iconAnchor: [6, 6] }),
          keyboard: false,
          interactive: false,
        }).addTo(layer)
        L.marker([box.lat, box.lon], {
          icon: L.divIcon({
            className: "map-dot",
            html: `<span class="${box.className}">${box.text}</span>`,
            iconSize: [box.w, box.h],
            iconAnchor: [box.ax - box.x, box.ay - box.y],
          }),
          keyboard: false,
        })
          .bindPopup(box.tip)
          .addTo(layer)
      }
      drawing = false
    }

    draw()
    const later = window.setTimeout(draw, 120)
    map.on("moveend", draw)
    map.on("resize", draw)
    return () => {
      window.clearTimeout(later)
      map.off("moveend", draw)
      map.off("resize", draw)
    }
  }, [state, mode, selfId])

  return <div ref={node} className="leaflet-map" data-testid={`map-${mode}`} />
}

function drawLegacy(
  state: State,
  mode: Mode,
  selfId: string | undefined,
  layer: L.LayerGroup,
  add: (lat: number, lon: number, html: string, tip: string) => void,
) {
  if (mode === "coord") {
    const drive = ROUTES.drive.path.map(([lat, lon]) => [lat, lon] as [number, number])
    const walk = ROUTES.aed_fs.path.map(([lat, lon]) => [lat, lon] as [number, number])
    L.polyline(drive, { color: "#1a456e", weight: 3, dashArray: "6 6" }).addTo(layer)
    L.polyline(walk, { color: "#0f6a45", weight: 3 }).addTo(layer)
  }
  const aeds = mode === "aed" ? AEDS.filter((aed) => aed.orgId === state.orgId) : AEDS
  if (mode !== "pick") {
    for (const aed of aeds) {
      const place = PLACES.find((item) => item.id === `aed-${aed.id}`)
      add(aed.lat, aed.lon, `<i class="dot aed"></i>`, popup(aed.name, aed.tag, place ? googleHref(place) : googleHref(aed)))
    }
  }
  if (mode === "coord" || mode === "public" || mode === "scene") {
    add(FIRE_STATION.lat, FIRE_STATION.lon, `<i class="dot fire"></i>`, popup(FIRE_STATION.name, FIRE_STATION.address, googleHref(FIRE_STATION)))
  }
  if (mode === "coord") {
    add(HOSPITAL.lat, HOSPITAL.lon, `<i class="dot hospital"></i>`, popup(HOSPITAL.name, HOSPITAL.address, googleHref(HOSPITAL)))
  }
  add(BUILDING.lat, BUILDING.lon, `<i class="dot incident"></i><em>求救</em>`, popup(BUILDING.name, "示範情景，並非真實事件。", googleHref(BUILDING)))
  const batch = frozenMembers(state)
  const people = mode === "coord" ? PEOPLE : mode === "self" && selfId ? PEOPLE.filter((person) => person.id === selfId) : []
  for (const person of people) {
    const here = personPoint(state, person)
    const member = batch.find((item) => item.person.id === person.id)
    const tone = !person.qualified || person.kind === "bystander" ? "quiet" : member?.tier ?? "normal"
    add(
      here.lat,
      here.lon,
      `<i class="dot person ${tone}"></i><em>${tailOf(person.id)}</em>`,
      `${tailOf(person.id)} 是模擬電話末三碼。沒有谷歌地圖連結。`,
    )
  }
}
