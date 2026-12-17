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

export function MapView({ state, mode, selfId }: { state: State; mode: Mode; selfId?: string }) {
  const node = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    const el = node.current
    if (!el || mapRef.current) return
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: false }).setView([BUILDING.lat, BUILDING.lon], 17)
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
    layer.clearLayers()

    const add = (lat: number, lon: number, html: string, tip: string, anchor: [number, number] = [10, 10]) => {
      L.marker([lat, lon], {
        icon: L.divIcon({ className: "map-dot", html, iconSize: [28, 28], iconAnchor: anchor }),
        keyboard: false,
      })
        .bindPopup(tip)
        .addTo(layer)
    }

    if (!state.scripted) {
      drawLegacy(state, mode, selfId, layer, add)
      return
    }

    if (mode === "coord") {
      const drive = ROUTES.drive.path.map(([lat, lon]) => [lat, lon] as [number, number])
      L.polyline(drive, { color: "#0c6e72", weight: 3, dashArray: "6 6", opacity: 0.8 })
        .bindPopup("行車估計：觀塘消防局到大廈正門。普通行車，不是調度。")
        .addTo(layer)
    }

    const showPeople = mode === "coord" || mode === "self"
    const list = showPeople ? actors(state).filter((item) => (mode === "self" ? item.id === selfId : true)) : []
    list.forEach((item, index) => {
      if (item.arrow && mode !== "scene") {
        const color = TONE[item.tone] ?? "#8a8175"
        L.polyline(
          [
            [item.lat, item.lon],
            [item.arrow.lat, item.arrow.lon],
          ],
          { color, weight: 4, opacity: 0.95 },
        ).addTo(layer)
        const angle = (Math.atan2(item.arrow.lon - item.lon, item.arrow.lat - item.lat) * 180) / Math.PI
        const mid = { lat: item.lat + (item.arrow.lat - item.lat) * 0.55, lon: item.lon + (item.arrow.lon - item.lon) * 0.55 }
        add(mid.lat, mid.lon, `<span class="arrow-head" style="color:${color};transform:rotate(${angle}deg)">➤</span>`, "", [8, 8])
      }
      const text = mode === "self" ? `${item.name} ${item.tail}${item.label ? ` ${item.label}` : ""}` : `${item.tail}${item.label ? ` ${item.label}` : ""}`
      const angle = index * 0.9
      const radius = item.label ? 42 + (index % 5) * 16 : 8
      const anchor: [number, number] = [18 - Math.cos(angle) * radius, 18 - Math.sin(angle) * radius]
      const tip =
        mode === "self"
          ? `${item.name}是示範人員。地圖上的其他人只顯示電話末三碼。沒有真實地址，所以沒有谷歌地圖連結。`
          : `${item.tail} 是模擬電話末三碼。${item.label || "尚未有任務"}。沒有真實地址，所以沒有谷歌地圖連結。`
      add(item.lat, item.lon, `<span class="chip ${item.tone}${item.label ? "" : " tail-only"}">${text}</span>`, tip, anchor)
    })

    if (mode !== "pick") {
      for (const aed of aedVisuals(state)) {
        const place = PLACES.find((item) => item.id === `aed-${aed.id}`)
        const href = place ? googleHref(place) : null
        const mark = aed.phase === "taken" ? "已取走" : aed.phase === "stopped" ? "已停止" : `${aed.code}號`
        add(
          aed.lat,
          aed.lon,
          `<span class="chip aed-chip ${aed.phase === "live" ? "live" : aed.phase}">${mark}</span>`,
          popup(`${aed.code}號 ${aed.name}`, aed.note, href),
        )
      }
    }

    const patient = patientVisual(state)
    if (patient && mode !== "pick") {
      add(patient.lat, patient.lon, `<span class="chip red">患者</span>`, popup(BUILDING.name, "示範情景，並非真實事件。", googleHref(BUILDING)))
    } else if (mode === "pick" || !patient) {
      add(BUILDING.lat, BUILDING.lon, `<span class="chip red">大廈</span>`, popup(BUILDING.name, "示範情景，並非真實事件。", googleHref(BUILDING)))
    }

    if (mode === "scene" && patient) {
      const helping = actors(state).some((item) => item.label === "正在AED+CPR")
      const cpr = state.cpr || actors(state).some((item) => item.label === "正在CPR" || item.label === "正在AED+CPR")
      const word = helping ? "正在AED+CPR" : cpr ? "正在CPR" : "患者"
      add(patient.lat + 0.00025, patient.lon, `<span class="chip ${helping || cpr ? "green" : "red"}">${word}</span>`, "現場狀態。這裡不顯示急救員位置。")
    }

    const crew = crewVisual(state)
    if (crew && mode === "coord") {
      add(crew.lat, crew.lon, `<span class="chip cyan">${crew.label}</span>`, "救護人員的估計位置。系統不調派這輛車。")
    }

    if (mode === "coord") {
      add(FIRE_STATION.lat, FIRE_STATION.lon + 0.00025, `<span class="chip gray">消防局</span>`, popup(FIRE_STATION.name, FIRE_STATION.address, googleHref(FIRE_STATION)))
      add(HOSPITAL.lat, HOSPITAL.lon, `<span class="chip gray">醫院</span>`, popup(HOSPITAL.name, HOSPITAL.address, googleHref(HOSPITAL)))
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
    const label = person.id === selfId ? "你" : tailOf(person.id)
    add(
      here.lat,
      here.lon,
      `<i class="dot person ${tone}"></i><em>${label}</em>`,
      `${person.name}是示範人員。地圖上顯示 ${tailOf(person.id)}。沒有谷歌地圖連結。`,
    )
  }
}
