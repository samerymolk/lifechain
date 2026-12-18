import { type DrillInput, confirmablePeople, coverageGap, doorBoard, elapsedSec } from "./drill.ts"

export const SOP_SOURCE = "香港消防處「搶救鏈」"
export const SOP_URL = "https://www.hkfsd.gov.hk/chi/source/safety/learn_cpr.html"

export const SOP_STEPS = [
  { n: 1, title: "儘早召喚救護人員" },
  { n: 2, title: "及早施行心肺復甦法" },
  { n: 3, title: "及早施行心臟去纖震法" },
  { n: 4, title: "儘快送院治療" },
] as const

export interface SopFacts {
  called999: boolean
  cpr: boolean
  aedHere: boolean
  verified: Record<string, boolean>
  sender: "bystander" | "self" | "watch"
}

export interface SopSnap {
  stage: 1 | 2 | 3 | 4
  title: string
  next: Record<"scene" | "aider" | "coord" | "self", string>
  door: string
  meeting: string
  confirmedArrival: boolean
  gap: ReturnType<typeof coverageGap>
}

function stageOf(facts: SopFacts): 1 | 2 | 3 | 4 {
  if (!facts.called999) return 1
  if (!facts.cpr) return 2
  if (!facts.aedHere) return 3
  return 4
}

export function sopSnapshot(state: DrillInput, facts: SopFacts): SopSnap {
  const stage = stageOf(facts)
  const gap = coverageGap(state)
  const door = doorBoard(state)
  const confirmedArrival = confirmablePeople(state).some((person) => person.kind === "scene" && facts.verified[person.id])
  const title = SOP_STEPS[stage - 1].title
  const next = {
    scene:
      stage === 1
        ? "下一步：記下已打 999。這一頁不會撥號，也不調度救護車。"
        : stage === 2
          ? "下一步：開始心肺復甦。同一時間只由一個人按壓。"
          : stage === 3
            ? gap.aeds.length
              ? "下一步：沒有人正在送 AED。請尚未決定的人去取。送到後由你確認，這裡不指示是否電擊。"
              : "下一步：AED 送到後由你確認。照機器的聲音做，這裡不指示是否電擊。"
            : "下一步：交給到場的救護人員。送院由救護車做，這是估計，不是調度。",
    self:
      stage === 1
        ? "下一步：你仍然清醒，請打 999。這一頁不會替你按壓，也不列出誰會來。"
        : "下一步：請身旁的人幫忙。你不用做心肺復甦，這一頁也不列出誰會來。",
    aider:
      stage === 1
        ? "下一步：現場負責打 999。你可以前往或去取 AED，也可以這次不去。不去沒有處分，也沒有次數上限。"
        : stage === 2
          ? "下一步：若你已在患者身旁而且沒有人按壓，開始按壓。正在按壓的人，和唯一趕去現場的人，不能改去取 AED。"
          : stage === 3
            ? gap.aeds.length
              ? "下一步：有 AED 沒有人去取。你可以去取，也可以不去。不去沒有處分。"
              : "下一步：把 AED 送到現場。是否使用由機器判斷，這裡不指示電擊。"
            : "下一步：把現場交給救護人員。送院由他們做，系統不調度。",
    coord:
      stage === 1
        ? "下一步：看現場有沒有記下 999。系統不調度救護車，也不代替 999。"
        : stage === 2
          ? "下一步：心肺復甦尚未由現場確認。同一時間只由一個人按壓。"
          : stage === 3
            ? gap.aeds.length
              ? "下一步：沒有人正在送 AED。請尚未決定的人去取，並擴大通知。拒絕沒有處分。"
              : "下一步：等現場確認 AED 已送到。三台同時響應，直到一台確認使用。"
            : "下一步：看交接摘要。送院由救護人員做，這是估計，不是調度。",
  }
  if (elapsedSec(state) == null) {
    next.scene = "下一步：先發出求救，再打 999。"
    next.self = "下一步：你仍然清醒，可以自己發出求助。這一頁不列出誰會來。"
    next.aider = "下一步：還沒有求救。"
    next.coord = "下一步：等人倒下之後，才進入搶救鏈。"
  }
  return { stage, title, next, door: door.status, meeting: door.meeting, confirmedArrival, gap }
}
