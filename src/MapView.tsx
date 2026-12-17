import { useEffect, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import { AEDS, BUILDING, FIRE_STATION, HOSPITAL, PEOPLE, PLACES, googleHref } from "./data.ts"
import { frozenMembers, personPoint, type State } from "./model.ts"
import { ROUTES } from "./routes.ts"

type Mode = "pick" | "public" | "self" | "coord" | "aed"

function popup(title: string, body: string, href: string | null): string {
  const link = href ? `<a href="${href}" target="_blank" rel="noopener noreferrer">在谷歌地圖打開</a>` : ""
  return `<strong>${title}</strong><br/>${body}${link ? `<br/>${link}` : ""}`
}

export function MapView({ state, mode, selfId }: { state: State; mode: Mode; selfId?: string }) {
  const node = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)

  useEffect(() => {
    const el = node.current
    if (!el || mapRef.current) return
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: false }).setView([BUILDING.lat, BUILDING.lon], 16)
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
    const add = (lat: number, lon: number, html: string, className: string, tip: string) => {
      L.marker([lat, lon], {
        icon: L.divIcon({ className, html, iconSize: [28, 28], iconAnchor: [8, 8] }),
      })
        .bindPopup(tip)
        .addTo(layer)
    }

    if (mode === "coord") {
      const drive = ROUTES.drive.path.map(([lat, lon]) => [lat, lon] as [number, number])
      const walk = ROUTES.aed_fs.path.map(([lat, lon]) => [lat, lon] as [number, number])
      L.polyline(drive, { color: "#1a456e", weight: 3, dashArray: "6 6" }).bindPopup("行車估計：觀塘消防局到大廈正門。普通行車，不是調度。").addTo(layer)
      L.polyline(walk, { color: "#0f6a45", weight: 3 }).bindPopup("步行路線：消防局正門 AED 到大廈。").addTo(layer)
    }

    const aeds = mode === "aed" ? AEDS.filter((aed) => aed.orgId === state.orgId) : AEDS
    if (mode !== "pick") {
      for (const aed of aeds) {
        const place = PLACES.find((item) => item.id === `aed-${aed.id}`)
        add(aed.lat, aed.lon, `<i class="dot aed"></i>`, "map-dot", popup(aed.name, `${aed.tag}。`, place ? googleHref(place) : googleHref(aed)))
      }
    }

    if (mode === "coord" || mode === "public") {
      add(
        FIRE_STATION.lat,
        FIRE_STATION.lon,
        `<i class="dot fire"></i>`,
        "map-dot",
        popup(FIRE_STATION.name, FIRE_STATION.address, googleHref(FIRE_STATION)),
      )
    }
    if (mode === "coord") {
      add(HOSPITAL.lat, HOSPITAL.lon, `<i class="dot hospital"></i>`, "map-dot", popup(HOSPITAL.name, HOSPITAL.address, googleHref(HOSPITAL)))
    }

    add(
      BUILDING.lat,
      BUILDING.lon,
      `<i class="dot incident"></i><em>求救</em>`,
      "map-dot incident-dot",
      popup(BUILDING.name, "示範情景，並非真實事件。", googleHref(BUILDING)),
    )

    const batch = frozenMembers(state)
    const people =
      mode === "coord" ? PEOPLE : mode === "self" && selfId ? PEOPLE.filter((person) => person.id === selfId) : []
    for (const person of people) {
      const here = personPoint(state, person)
      const member = batch.find((item) => item.person.id === person.id)
      const tone = !person.qualified || person.kind === "bystander" ? "quiet" : state.alarm === "soft" ? "normal" : (member?.tier ?? "normal")
      const label = person.id === selfId ? "你" : ""
      add(
        here.lat,
        here.lon,
        `<i class="dot person ${tone}"></i>${label ? `<em>${label}</em>` : ""}`,
        "map-dot person-dot",
        `${person.name}是示範用的模擬人員，不是真實登記的急救員。沒有真實地址，所以沒有谷歌地圖連結。`,
      )
    }
  }, [state, mode, selfId])

  return <div ref={node} className="leaflet-map" data-testid={`map-${mode}`} />
}
