import { formatSpan, loopPath, type Waypoint } from "./geo.ts"
import { ROUTES } from "./routes.ts"

export type Tier = "high" | "strong" | "normal"
export type Ring = "near" | "wider" | "kept"
export type AedStatus = "likely" | "hours" | "locked" | "stale"
export type PersonKind = "aider" | "bystander"

export interface Person {
  id: string
  name: string
  kind: PersonKind
  qualified: boolean
  speed: number
  path: Waypoint[]
}

export interface Aed {
  id: string
  name: string
  address: string
  source: string
  orgId: string
  status: AedStatus
  tag: string
  detail: string
  updated: string
  lat: number
  lon: number
  walkSec: number
  walkM: number
  suggested?: boolean
}

export interface Org {
  id: string
  name: string
  who: string
}

export interface Spot {
  id: string
  name: string
  lat: number
  lon: number
  floorSec: number
}

export interface Assumption {
  n: string
  title: string
  assumption: string
  open: string
}

export interface MapPlace {
  id: string
  name: string
  detail: string
  source: string
  lat?: number
  lon?: number
  query?: string
}

export const DISCLAIMER = "不代替 999，不保證有人到場，不指揮救護車。"

export const HONOUR_REWARDS = "榮譽表彰、培訓或裝備、必要保障，以及以施救者名義捐出的物資"

export const DEMO_CLOCK = "星期三 20:06"

export const BUILDING = {
  name: "駱駝漆大廈第一座",
  address: "九龍觀塘開源道62號",
  floor: "8樓",
  lat: 22.3104784,
  lon: 114.2251623,
  source: "OpenStreetMap 上的「第一座 Block I」，地址與公開樓宇資料的開源道62號一致。",
}

export const FIRE_STATION = {
  name: "觀塘消防局",
  address: "九龍觀塘道426號",
  lat: 22.3119362,
  lon: 114.2258592,
  source: "OpenStreetMap 的觀塘消防局。地址與消防處公開資料的觀塘道426號一致。",
}

export const HOSPITAL = {
  name: "基督教聯合醫院",
  address: "九龍觀塘協和街130號",
  lat: 22.322499,
  lon: 114.2273794,
  source: "OpenStreetMap 的基督教聯合醫院。",
}

export const DEPOT = {
  name: "觀塘救護站",
  address: "九龍觀塘道426號",
  query: "觀塘救護站 九龍觀塘道426號",
  source: "香港政府電話簿載明觀塘救護站的辦公室地址是觀塘道426號，與觀塘消防局同一地址。沒有另測車坑座標，所以不附經緯度連結。",
}

export const FLOOR_PARTS = [
  { id: "door", label: "進入大廈、晚上請人開門", sec: 45 },
  { id: "wait", label: "等客用升降機", sec: 90 },
  { id: "ride", label: "升到 8 樓", sec: 30 },
  { id: "hall", label: "從升降機大堂走到工場", sec: 20 },
]

export const REACT = {
  notice: 40,
  call: 25,
  accept: 20,
  cpr: 20,
  pad: 70,
  pickup: 30,
  crewPrep: 60,
}

export const SPOTS: Spot[] = [
  { id: "floor", name: "8 樓工場內", lat: BUILDING.lat, lon: BUILDING.lon, floorSec: FLOOR_PARTS.reduce((sum, part) => sum + part.sec, 0) },
  { id: "lobby", name: "地面大堂（對照）", lat: BUILDING.lat, lon: BUILDING.lon, floorSec: 0 },
  { id: "street", name: "大廈外行人路（對照）", lat: BUILDING.lat, lon: BUILDING.lon, floorSec: 0 },
]

function line(path: readonly (readonly [number, number])[], start: number, end: number): Waypoint[] {
  const last = Math.max(1, path.length - 1)
  return path.map(([lat, lon], index) => ({
    lat,
    lon,
    walkSec: start + ((end - start) * index) / last,
  }))
}

function stand(lat: number, lon: number, walkSec: number): Waypoint[] {
  return loopPath([
    { lat, lon, walkSec },
    { lat: lat + 0.00007, lon: lon + 0.00004, walkSec },
  ])
}

export const PEOPLE: Person[] = [
  { id: "lam", name: "阿霖", kind: "aider", qualified: true, speed: 8, path: stand(22.3109, 114.22518, 41) },
  { id: "ching", name: "阿晴", kind: "aider", qualified: true, speed: 8, path: stand(22.3124, 114.2263, 214) },
  { id: "chun", name: "阿俊", kind: "aider", qualified: true, speed: 8, path: stand(22.3102, 114.2244, 113) },
  { id: "hang", name: "阿行", kind: "aider", qualified: true, speed: 8, path: stand(22.31138, 114.22606, 116) },
  { id: "wai", name: "阿蕙", kind: "aider", qualified: true, speed: 8, path: stand(22.31128, 114.22472, 264) },
  { id: "bok", name: "阿博", kind: "aider", qualified: true, speed: 8, path: stand(22.31255, 114.22655, 267) },
  { id: "yu", name: "阿瑜", kind: "aider", qualified: true, speed: 8, path: stand(22.3114, 114.2246, 80) },
  { id: "chi", name: "阿志", kind: "aider", qualified: true, speed: 8, path: stand(22.31183, 114.22606, 159) },
  { id: "mei", name: "阿美", kind: "aider", qualified: true, speed: 8, path: stand(22.31255, 114.22645, 220) },
  { id: "hong", name: "阿康", kind: "aider", qualified: true, speed: 8, path: stand(22.3127, 114.2264, 240) },
  { id: "tung", name: "阿彤", kind: "aider", qualified: true, speed: 8, path: stand(22.31093, 114.22651, 174) },
  { id: "jit", name: "阿哲", kind: "aider", qualified: true, speed: 8, path: stand(22.3099, 114.2252, 176) },
  { id: "chi2", name: "阿慈", kind: "aider", qualified: true, speed: 8, path: stand(22.3095, 114.2249, 174) },
  { id: "hei", name: "阿希", kind: "aider", qualified: true, speed: 28, path: loopPath(line(ROUTES.hei.path, 355, 120)) },
  { id: "long", name: "阿朗", kind: "aider", qualified: true, speed: 8, path: stand(22.31138, 114.22696, 226) },
  { id: "si", name: "阿詩", kind: "aider", qualified: true, speed: 8, path: stand(22.31318, 114.22606, 379) },
  { id: "loi", name: "阿來", kind: "aider", qualified: false, speed: 8, path: stand(22.31093, 114.22561, 77) },
  { id: "ban", name: "阿彬", kind: "bystander", qualified: false, speed: 12, path: stand(22.31048, 114.22561, 23) },
  { id: "sui", name: "阿瑞", kind: "bystander", qualified: false, speed: 10, path: stand(22.3107, 114.2254, 60) },
]

export const ORGS: Org[] = [
  { id: "fs", name: "觀塘消防局", who: "這台在消防處 CARE 公開登記。沒有聯絡消防處，也沒有人同意接入" },
  { id: "mtr", name: "觀塘站", who: "這台在消防處 CARE 公開登記。沒有聯絡港鐵，也沒有人同意接入" },
  { id: "prince", name: "王子大廈", who: "這台在消防處 CARE 公開登記。沒有聯絡這幢大廈，也沒有人同意接入" },
]

const AED_SOURCE = "消防處中央 AED 登記（CARE）公開資料，2026-12-17 下載"

export const AEDS: Aed[] = [
  {
    id: "fs",
    name: "觀塘消防局正門入口外",
    address: "九龍觀塘道426號",
    source: AED_SOURCE,
    orgId: "fs",
    status: "likely",
    tag: "街上 · 任何人可取 · 登記沒寫時段",
    detail: "登記寫明在正門入口外、地面、任何人可取。沒有填服務時間，所以不保證這一刻一定拿得到。晚上仍較像是公開可到的一台。",
    updated: "公開登記，2026-12-17 下載",
    lat: 22.31207,
    lon: 114.22595,
    walkSec: ROUTES.aed_fs.sec,
    walkM: ROUTES.aed_fs.meters,
    suggested: true,
  },
  {
    id: "prince",
    name: "王子大廈 10 樓",
    address: "觀塘開源道71號",
    source: AED_SOURCE,
    orgId: "prince",
    status: "hours",
    tag: "更近 · 另一幢 10 樓 · 時段不明",
    detail: "登記在播道會泉福堂（東九），10 樓，不是街上。任何人可取，但沒有寫開放時間。近，不代表晚上拿得到。",
    updated: "公開登記，2026-12-17 下載",
    lat: 22.31106,
    lon: 114.22507,
    walkSec: ROUTES.aed_prince.sec,
    walkM: ROUTES.aed_prince.meters,
  },
  {
    id: "mtr",
    name: "觀塘站大堂",
    address: "觀塘站大堂（近客務中心）",
    source: AED_SOURCE,
    orgId: "mtr",
    status: "likely",
    tag: "車站大堂 · 不是地面 · 登記沒寫時段",
    detail: "登記寫任何人可取，位置在大堂近客務中心，不是街面。沒有寫服務時間。星期三晚上八點多，觀塘綫通常仍有列車，是否一定取得以現場為準。",
    updated: "公開登記，2026-12-17 下載",
    lat: 22.31226,
    lon: 114.22625,
    walkSec: ROUTES.aed_mtr.sec,
    walkM: ROUTES.aed_mtr.meters,
  },
]

export const PLACES: MapPlace[] = [
  {
    id: "building",
    name: BUILDING.name,
    detail: `${BUILDING.address}。示範樓層是${BUILDING.floor}。示範情景，並非真實事件。`,
    source: BUILDING.source,
    lat: BUILDING.lat,
    lon: BUILDING.lon,
  },
  {
    id: "aed-fs",
    name: "觀塘消防局正門 AED",
    detail: "消防處公開登記的機器位置。",
    source: AED_SOURCE,
    lat: 22.31207,
    lon: 114.22595,
  },
  {
    id: "aed-prince",
    name: "王子大廈 AED",
    detail: "消防處公開登記。在另一幢大廈 10 樓。",
    source: AED_SOURCE,
    lat: 22.31106,
    lon: 114.22507,
  },
  {
    id: "aed-mtr",
    name: "觀塘站大堂 AED",
    detail: "消防處公開登記。",
    source: AED_SOURCE,
    lat: 22.31226,
    lon: 114.22625,
  },
  {
    id: "fire",
    name: FIRE_STATION.name,
    detail: FIRE_STATION.address,
    source: FIRE_STATION.source,
    lat: FIRE_STATION.lat,
    lon: FIRE_STATION.lon,
  },
  {
    id: "depot",
    name: DEPOT.name,
    detail: `${DEPOT.address}。地圖上不另放一個點，避免看起來像已實測的車坑位置。`,
    source: DEPOT.source,
    query: DEPOT.query,
  },
  {
    id: "hospital",
    name: HOSPITAL.name,
    detail: `${HOSPITAL.address}。由大廈正門到醫院的普通行車估計 ${formatSpan(ROUTES.hospital.sec)}、${ROUTES.hospital.meters} 米。不是調度。`,
    source: HOSPITAL.source,
    lat: HOSPITAL.lat,
    lon: HOSPITAL.lon,
  },
]

export const ASSUMPTIONS: Assumption[] = [
  {
    n: "1",
    title: "第一個場景",
    assumption:
      "試行假設：這次示範放在觀塘開源道62號駱駝漆大廈第一座 8 樓，用來在真實地圖上走一次協調。樓層是示範選的。街上的路人或本人都能發起求救。",
    open: "冷啟動方向：先在有固定 AED、有管理員的地方試，例如大型屋苑、商場或寫字樓，再加上附近已受訓的人。具體哪一處真實試點仍未選定。觀塘工廈 8 樓只是示範情景。",
  },
  {
    n: "2",
    title: "急救員資格",
    assumption: "試行假設：畫面上的急救員都是模擬人物，標成「已核實，仍有效」。資格過期的人這次不通知，即使他剛好走得很近。他們不是真實登記的急救員。",
    open: "由誰認定、哪些資格可以接入，尚未決定。",
  },
  {
    n: "3",
    title: "手錶自動信號",
    assumption:
      "試行假設：原型同時放了路人、本人，以及手錶兩類入口。手錶信號先維持待確認，不當成已確認的心臟驟停。現場確認之後，才按當刻位置通知最近的人。",
    open: "手錶可以並行準備，但不作為第一個入口。手錶信號維持待確認，不當成已確認的心臟驟停。",
  },
  {
    n: "4",
    title: "通知人數和級別",
    assumption:
      "試行假設：人在移動。通知名單隨當刻位置自動更新，同時通知最近約 10 人。最近 3 人高度警報，接著 3 人較強通知，其餘 4 人普通通知。約 45 秒沒有人說會去，就按那一刻再通知外圈，並讓仍未回應的人再響一次。拒絕沒有處分，也沒有次數上限。有人接受後沒有到達，就立刻改派並擴大通知。反覆接受後未到，只降低高度警報的優先次序，不記過。",
    open: "這些數字只是試行起點，尚未定案。人多和人少的地方不必用同一個數目。",
  },
  {
    n: "5",
    title: "獎勵",
    assumption: `試行假設：徽章是榮譽記號，代表${HONOUR_REWARDS}。沒有可兌換積分、禮品積分、現金，畫面上也沒有贊助機構的名字。另一個人在現場確認到達，或確認 AED 送到，才有徽章。只按了會去、說會去，或只是人在附近，都沒有獎勵。接受後未到，沒有獎勵，也不記過。`,
    open: "這四種獎勵仍是試行假設。沒有接觸任何機構，也沒有人同意。",
  },
  {
    n: "6",
    title: "長期營運",
    assumption: "試行假設：原型不把營運派給任何一方。資料更新、資格核對和誤報處理都標成尚未有人承擔。",
    open: "由誰長期支付，尚未決定。",
  },
]

export function tierLabel(tier: Tier): string {
  if (tier === "high") return "高度警報"
  if (tier === "strong") return "較強通知"
  return "普通通知"
}

export function spotById(id: string): Spot {
  return SPOTS.find((spot) => spot.id === id) ?? SPOTS[0]
}

export function personById(id: string): Person | undefined {
  return PEOPLE.find((person) => person.id === id)
}

export function aedById(id: string): Aed | undefined {
  return AEDS.find((aed) => aed.id === id)
}

export function orgById(id: string): Org {
  return ORGS.find((org) => org.id === id) ?? ORGS[0]
}

export function suggestedAed(): Aed {
  return AEDS.find((aed) => aed.suggested) ?? AEDS[0]
}

export function googleHref(place: { lat?: number; lon?: number; query?: string }): string | null {
  if (place.lat != null && place.lon != null) {
    return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}`
  }
  if (place.query) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.query)}`
  return null
}
