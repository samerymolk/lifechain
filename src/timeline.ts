import { AEDS, REACT, suggestedAed } from "./data.ts"
import { clockFromCollapse, formatSpan } from "./geo.ts"
import { ROUTES } from "./routes.ts"

export interface TimeRow {
  id: string
  label: string
  sec: number
  kind: "assumption" | "route" | "total"
  note: string
}

export interface Timeline {
  rows: TimeRow[]
  aiderName: string
  walkSec: number
  floorSec: number
  cprSec: number
  aiderAtPatient: number
  aedAtPatient: number
  ambulanceAtPatient: number
  onlyAmbulance: number
  princeAtPatient: number
}

export function buildTimeline(walkSec: number, floorSec: number, aiderName: string): Timeline {
  const notice = REACT.notice
  const call = notice + REACT.call
  const accept = call + REACT.accept
  const cpr = call + REACT.cpr
  const door = accept + walkSec
  const patient = door + floorSec
  const aed = suggestedAed()
  const prince = AEDS.find((item) => item.id === "prince") ?? aed
  const aedDoor = accept + REACT.pickup + aed.walkSec
  const aedPatient = aedDoor + floorSec
  const shock = aedPatient + REACT.pad
  const ambDoor = call + REACT.crewPrep + ROUTES.drive.sec
  const ambPatient = ambDoor + floorSec
  const princeDoor = accept + REACT.pickup + prince.walkSec
  const princePatient = princeDoor + floorSec
  const rows: TimeRow[] = [
    { id: "down", label: "倒下", sec: 0, kind: "assumption", note: "示範把這一刻訂為 20:06:00。不是實測的發病時間。" },
    { id: "seen", label: "同一層有人發現", sec: notice, kind: "assumption", note: `假設 ${REACT.notice} 秒。沒有實測這層工場要多久才有人看見。` },
    { id: "call", label: "發出求救，並打 999", sec: call, kind: "assumption", note: `發現之後再假設 ${REACT.call} 秒。兩件事一起做。這一頁不會真正撥號。` },
    { id: "cpr", label: "開始胸外按壓", sec: cpr, kind: "assumption", note: `求救之後再假設 ${REACT.cpr} 秒，路人照短指引開始。與等人趕到同時進行。` },
    { id: "accept", label: `${aiderName}按了會前往`, sec: accept, kind: "assumption", note: `假設最近的人在通知後 ${REACT.accept} 秒按前往。他可以不去，沒有次數上限。` },
    {
      id: "door",
      label: `${aiderName}走到大廈正門`,
      sec: door,
      kind: "route",
      note: `正門前的 ${formatSpan(walkSec)} 來自已查的步行路線，按他當刻在路線上的位置估計。`,
    },
  ]
  if (floorSec > 0) {
    let cursor = door
    const parts = [
      { id: "door-in", label: "進入大廈", sec: 45, note: "假設 45 秒。晚上可能要保安開門。沒有實測這幢大廈的門禁。" },
      { id: "lift-wait", label: "等客用升降機", sec: 90, note: "假設 90 秒。公開樓宇資料寫第一座有客用升降機，等候時間沒有實測。" },
      { id: "lift-ride", label: "升到 8 樓", sec: 30, note: "假設 30 秒。8 樓是這次示範選的樓層。" },
      { id: "hall", label: "走到工場", sec: 20, note: "假設 20 秒。工場在樓層裡的位置沒有實測。" },
    ]
    for (const part of parts) {
      cursor += part.sec
      rows.push({ id: part.id, label: part.label, sec: cursor, kind: "assumption", note: part.note })
    }
  }
  rows.push(
    {
      id: "aider-floor",
      label: floorSec > 0 ? `${aiderName}到達 8 樓患者身旁` : `${aiderName}到達患者身旁`,
      sec: patient,
      kind: "total",
      note: floorSec > 0 ? "正門的路程時間，加上上面的樓層假設。" : "這次對照在地面或街上，不加上樓時間。",
    },
    {
      id: "aed",
      label: "消防局正門那台 AED 送到患者身旁",
      sec: aedPatient,
      kind: "total",
      note: `假設取機的人已在那台 AED 旁，取下機器 ${REACT.pickup} 秒。走到大廈的 ${formatSpan(aed.walkSec)}（${aed.walkM} 米）是步行路由。${floorSec > 0 ? "再到患者身旁加上同樣的樓層假設。" : "這次對照不再加上樓層。"}`,
    },
    {
      id: "shock",
      label: "若機器建議，第一次電擊",
      sec: shock,
      kind: "assumption",
      note: `AED 到了患者身旁之後，再假設 ${REACT.pad} 秒貼上並分析。會不會電擊由機器判斷。`,
    },
    {
      id: "ambulance-door",
      label: "救護車估計到達大廈正門",
      sec: ambDoor,
      kind: "route",
      note: `打 999 之後，假設站內準備 ${REACT.crewPrep} 秒，再加上行車路由 ${formatSpan(ROUTES.drive.sec)}（${ROUTES.drive.meters} 米）。這是普通行車，不是閃燈車速，也不是調度。`,
    },
    {
      id: "ambulance",
      label: floorSec > 0 ? "救護人員估計到達 8 樓" : "救護人員估計到達患者身旁",
      sec: ambPatient,
      kind: "total",
      note: "正門的估計再加上與急救員相同的樓層假設。系統不調派這輛車。",
    },
  )
  return {
    rows,
    aiderName,
    walkSec,
    floorSec,
    cprSec: cpr,
    aiderAtPatient: patient,
    aedAtPatient: aedPatient,
    ambulanceAtPatient: ambPatient,
    onlyAmbulance: ambPatient,
    princeAtPatient: princePatient,
  }
}

export function spanLabel(sec: number): string {
  return `${formatSpan(sec)}（${clockFromCollapse(sec)}）`
}
