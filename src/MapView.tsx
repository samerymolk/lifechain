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
  key: string
  kind: "person" | "place"
  moving: boolean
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

function preferAngle(key: string): number {
  let hash = 0
  for (const char of key) hash = (hash * 33 + char.charCodeAt(0)) >>> 0
  return (hash % 8) * (Math.PI / 4)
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
  const placed: LabelBox[] = boxes.flatMap((box) => {
    if (box.kind === "person") return [{ ...box, x: box.ax - 16, y: box.ay - 36, w: 32, h: 40 }]
    if (box.key === "patient") return [{ ...box, x: box.ax - 18, y: box.ay - 12, w: 36, h: 22 }]
    return []
  })
  const ordered = [...boxes].sort((a, b) => b.weight - a.weight || a.ay - b.ay)
  for (const box of ordered) {
    const gap = 4
    const base = preferAngle(box.key)
    let parked = false
    for (let step = 0; step < 96 && !parked; step++) {
      const ring = Math.floor(step / 12)
      const angle = base + (step % 12) * (Math.PI / 6)
      const dist = 28 + ring * 18
      const trial = { ...box, x: box.ax + Math.cos(angle) * dist - box.w / 2, y: box.ay + Math.sin(angle) * dist - box.h / 2 }
      if (!inside(trial, size.x, size.y)) continue
      if (placed.some((other) => hits(trial, other, gap))) continue
      box.x = trial.x
      box.y = trial.y
      parked = true
    }
    if (!parked) {
      let best: { x: number; y: number; dist: number } | null = null
      for (let y = 8; y <= size.y - box.h - 8; y += 8) {
        for (let x = 8; x <= size.x - box.w - 8; x += 8) {
          if (x < 48 && y < 84) continue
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

function figureSvg(color: string, walking: boolean): string {
  const pose = walking ? "M14 11 L10 19 M10 19 L2 31 M10 19 L22 27 M10 16 L3 12 M10 16 L20 22" : "M13 11 V21 M13 21 L8 33 M13 21 L18 33 M13 16 H6 M13 16 H20"
  const lean = walking ? ' style="transform:rotate(-18deg);transform-origin:13px 32px"' : ""
  return `<svg class="figure ${walking ? "walk" : "stand"}"${lean} width="26" height="34" viewBox="0 0 26 34" aria-hidden="true"><circle cx="${walking ? 15 : 13}" cy="6.5" r="3.5" fill="${color}" stroke="white" stroke-width="2"/><path d="${pose}" fill="none" stroke="white" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/><path d="${pose}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}

function fallenSvg(): string {
  return `<svg class="figure fallen" width="34" height="18" viewBox="0 0 34 18" aria-hidden="true"><circle cx="6" cy="9" r="3.2" fill="#6b1020" stroke="white" stroke-width="2"/><path d="M10 9 h16 M20 9 l5-5 M20 9 l5 5" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/><path d="M10 9 h16 M20 9 l5-5 M20 9 l5 5" fill="none" stroke="#6b1020" stroke-width="2.4" stroke-linecap="round"/></svg>`
}

function attachedIcon(box: LabelBox, color: string, walking: boolean): { html: string; size: [number, number]; anchor: [number, number] } {
  const dx = box.x + box.w / 2 - box.ax
  const dy = box.y + box.h / 2 - box.ay
  const left = Math.min(-14, dx - box.w / 2)
  const top = Math.min(-34, dy - box.h / 2)
  const right = Math.max(14, dx + box.w / 2)
  const bottom = Math.max(4, dy + box.h / 2)
  const width = Math.ceil(right - left)
  const height = Math.ceil(bottom - top)
  const ax = Math.round(-left)
  const ay = Math.round(-top)
  const chipX = Math.round(ax + dx - box.w / 2)
  const chipY = Math.round(ay + dy - box.h / 2)
  const line = Math.hypot(dx, dy) > 22
    ? `<svg class="person-line" width="${width}" height="${height}"><line x1="${ax}" y1="${ay}" x2="${Math.round(ax + dx)}" y2="${Math.round(ay + dy)}" stroke="#5c5348" stroke-width="1.25"/></svg>`
    : ""
  const pose = walking ? "walk" : "stand"
  const html = `<div class="map-person" data-who="${box.key}" data-pose="${pose}" style="width:${width}px;height:${height}px">${line}<span class="figure-wrap" style="left:${ax - 13}px;top:${ay - 32}px">${figureSvg(color, walking)}</span><span class="${box.className}" style="left:${chipX}px;top:${chipY}px">${box.text}</span></div>`
  return { html, size: [width, height], anchor: [ax, ay] }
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
  const shownRef = useRef(new Map<string, { lat: number; lon: number }>())
  const animRef = useRef(0)
  const bannerRef = useRef<L.Control | null>(null)

  useEffect(() => {
    const el = node.current
    if (!el || mapRef.current) return
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: false, maxZoom: 19 })
    map.setView([BUILDING.lat, BUILDING.lon], 19)
    el.dataset.zoom = "19"
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者',
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    const timer = window.setTimeout(() => {
      map.invalidateSize()
      map.setView([BUILDING.lat, BUILDING.lon], 19)
      el.dataset.zoom = String(map.getZoom())
    }, 60)
    return () => {
      window.clearTimeout(timer)
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const el = node.current
    if (!map || !el) return
    if (mode === "scene" || mode === "coord" || mode === "self") {
      map.setView([BUILDING.lat, BUILDING.lon], 19)
      el.dataset.zoom = String(map.getZoom())
    }
  }, [mode, selfId])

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
    const moves: { id: string; marker: L.Marker; from: { lat: number; lon: number }; to: { lat: number; lon: number } }[] = []
    const track = (id: string, lat: number, lon: number, marker: L.Marker) => {
      const to = { lat, lon }
      const from = state.playing ? (shownRef.current.get(id) ?? to) : to
      marker.setLatLng([from.lat, from.lon])
      moves.push({ id, marker, from, to })
    }
    const apart = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => {
      const dlat = (a.lat - b.lat) * 111320
      const dlon = (a.lon - b.lon) * 103200
      return Math.hypot(dlat, dlon) > 0.05
    }
    const poseOf = (id: string, lat: number, lon: number, moving: boolean) => {
      if (!state.playing) return moving
      const prev = shownRef.current.get(id)
      return moving || (prev != null && apart(prev, { lat, lon }))
    }
    const stamp = (marker: L.Marker, at: { lat: number; lon: number }) => {
      const el = marker.getElement()?.querySelector("[data-who]")
      if (!(el instanceof HTMLElement)) return
      el.dataset.lat = at.lat.toFixed(6)
      el.dataset.lon = at.lon.toFixed(6)
    }
    const draw = () => {
      if (drawing) return
      drawing = true
      cancelAnimationFrame(animRef.current)
      moves.length = 0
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
          const walking = poseOf(item.id, item.lat, item.lon, item.moving)
          const marker = L.marker([item.lat, item.lon], {
            icon: L.divIcon({
              className: "map-dot",
              html: `<span class="figure-wrap" data-who="${item.id}" data-pose="${walking ? "walk" : "stand"}">${figureSvg(TONE[item.tone] ?? "#8a8175", walking)}</span>`,
              iconSize: [26, 34],
              iconAnchor: [13, 32],
            }),
            keyboard: false,
            interactive: false,
          }).addTo(layer)
          track(item.id, item.lat, item.lon, marker)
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
          key: item.id,
          kind: "person",
          moving: item.moving,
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
            key: `aed-${aed.id}`,
            kind: "place",
            moving: false,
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
          key: "patient",
          kind: "place",
          moving: false,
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
          key: "building",
          kind: "place",
          moving: false,
        })
      }

      if (bannerRef.current) {
        map.removeControl(bannerRef.current)
        bannerRef.current = null
      }
      if (mode === "scene") {
        const beside = actors(state).find((item) => item.zone === "樓上" && (item.label === "正在AED+CPR" || item.label === "正在CPR"))
        if (beside) {
          const control = new L.Control({ position: "bottomleft" })
          control.onAdd = () => {
            const div = L.DomUtil.create("div", "scene-banner")
            div.dataset.testid = "scene-map-status"
            div.textContent = `現場狀態：${beside.label}`
            return div
          }
          control.addTo(map)
          bannerRef.current = control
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
          key: "crew",
          kind: "person",
          moving: crew.moving,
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
          key: "fire",
          kind: "place",
          moving: false,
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
        if (box.kind === "person") {
          const icon = attachedIcon(box, box.color, poseOf(box.key, box.lat, box.lon, box.moving))
          const marker = L.marker([box.lat, box.lon], {
            icon: L.divIcon({ className: "map-dot", html: icon.html, iconSize: icon.size, iconAnchor: icon.anchor }),
            keyboard: false,
          })
            .bindPopup(box.tip)
            .addTo(layer)
          track(box.key, box.lat, box.lon, marker)
          continue
        }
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
          icon: L.divIcon({
            className: "map-dot",
            html: box.key === "patient"
              ? `<span class="figure-wrap">${fallenSvg()}</span>`
              : `<i class="pin-dot" style="background:${box.color}"></i>`,
            iconSize: box.key === "patient" ? [34, 18] : [8, 8],
            iconAnchor: box.key === "patient" ? [6, 9] : [6, 6],
          }),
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
      const glide = state.playing ? moves.slice() : []
      for (const move of moves) {
        if (!state.playing) {
          move.marker.setLatLng([move.to.lat, move.to.lon])
          shownRef.current.set(move.id, move.to)
        }
        stamp(move.marker, state.playing ? move.from : move.to)
      }
      if (glide.length > 0) {
        const started = performance.now()
        const step = (now: number) => {
          const t = Math.min(1, (now - started) / 1100)
          for (const move of glide) {
            const lat = move.from.lat + (move.to.lat - move.from.lat) * t
            const lon = move.from.lon + (move.to.lon - move.from.lon) * t
            move.marker.setLatLng([lat, lon])
            const at = { lat, lon }
            shownRef.current.set(move.id, at)
            stamp(move.marker, at)
          }
          if (t < 1) animRef.current = window.requestAnimationFrame(step)
        }
        animRef.current = window.requestAnimationFrame(step)
      }
      drawing = false
    }

    draw()
    const later = window.setTimeout(draw, 120)
    map.on("zoomend", draw)
    map.on("resize", draw)
    return () => {
      window.clearTimeout(later)
      map.off("zoomend", draw)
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
