export type Tier = "high" | "strong" | "normal"
export type Ring = "near" | "wider" | "kept"
export type AedStatus = "likely" | "hours" | "locked" | "stale"
export type PersonKind = "aider" | "bystander"

export interface Waypoint {
  x: number
  y: number
}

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
  source: string
  orgId: string
  status: AedStatus
  tag: string
  detail: string
  updated: string
  x: number
  y: number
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
  x: number
  y: number
}

export interface Assumption {
  n: string
  title: string
  assumption: string
  open: string
}

export const DISCLAIMER = "不代替 999，不保證有人到場，不指揮救護車。"

export const DEMO_CLOCK = "星期三 20:06"

export const SCALE = 16

export const SPOTS: Spot[] = [
  { id: "gate", name: "海傍廣場外行人路", x: 40, y: 46 },
  { id: "crossing", name: "海傍道斑馬線", x: 22, y: 46 },
  { id: "exit", name: "澄灣里出口", x: 55, y: 30 },
]

export const PEOPLE: Person[] = [
  {
    id: "lam",
    name: "阿霖",
    kind: "aider",
    qualified: true,
    speed: 3.2,
    path: [
      { x: 47, y: 40 },
      { x: 47, y: 8 },
      { x: 68, y: 10 },
      { x: 47, y: 40 },
    ],
  },
  {
    id: "ching",
    name: "阿晴",
    kind: "aider",
    qualified: true,
    speed: 0.45,
    path: [
      { x: 31, y: 40 },
      { x: 27, y: 37 },
      { x: 33, y: 43 },
      { x: 31, y: 40 },
    ],
  },
  {
    id: "chun",
    name: "阿俊",
    kind: "aider",
    qualified: true,
    speed: 0.4,
    path: [
      { x: 50, y: 58 },
      { x: 54, y: 62 },
      { x: 48, y: 60 },
      { x: 50, y: 58 },
    ],
  },
  {
    id: "wai",
    name: "阿蕙",
    kind: "aider",
    qualified: true,
    speed: 0.35,
    path: [
      { x: 64, y: 54 },
      { x: 68, y: 58 },
      { x: 62, y: 57 },
      { x: 64, y: 54 },
    ],
  },
  {
    id: "bok",
    name: "阿博",
    kind: "aider",
    qualified: true,
    speed: 0.4,
    path: [
      { x: 18, y: 66 },
      { x: 14, y: 70 },
      { x: 20, y: 69 },
      { x: 18, y: 66 },
    ],
  },
  {
    id: "yu",
    name: "阿瑜",
    kind: "aider",
    qualified: true,
    speed: 0.35,
    path: [
      { x: 58, y: 72 },
      { x: 62, y: 76 },
      { x: 56, y: 74 },
      { x: 58, y: 72 },
    ],
  },
  {
    id: "chi",
    name: "阿志",
    kind: "aider",
    qualified: true,
    speed: 0.3,
    path: [
      { x: 12, y: 28 },
      { x: 8, y: 24 },
      { x: 14, y: 26 },
      { x: 12, y: 28 },
    ],
  },
  {
    id: "mei",
    name: "阿美",
    kind: "aider",
    qualified: true,
    speed: 0.35,
    path: [
      { x: 80, y: 40 },
      { x: 86, y: 44 },
      { x: 82, y: 36 },
      { x: 80, y: 40 },
    ],
  },
  {
    id: "hong",
    name: "阿康",
    kind: "aider",
    qualified: true,
    speed: 0.3,
    path: [
      { x: 16, y: 84 },
      { x: 12, y: 88 },
      { x: 18, y: 86 },
      { x: 16, y: 84 },
    ],
  },
  {
    id: "tung",
    name: "阿彤",
    kind: "aider",
    qualified: true,
    speed: 0.3,
    path: [
      { x: 84, y: 20 },
      { x: 90, y: 16 },
      { x: 86, y: 24 },
      { x: 84, y: 20 },
    ],
  },
  {
    id: "hei",
    name: "阿希",
    kind: "aider",
    qualified: true,
    speed: 4.4,
    path: [
      { x: 2, y: 4 },
      { x: 36, y: 34 },
      { x: 2, y: 4 },
    ],
  },
  {
    id: "long",
    name: "阿朗",
    kind: "aider",
    qualified: true,
    speed: 0.25,
    path: [
      { x: 96, y: 8 },
      { x: 92, y: 12 },
      { x: 96, y: 8 },
    ],
  },
  {
    id: "si",
    name: "阿詩",
    kind: "aider",
    qualified: true,
    speed: 0.25,
    path: [
      { x: 2, y: 96 },
      { x: 8, y: 92 },
      { x: 2, y: 96 },
    ],
  },
  {
    id: "jit",
    name: "阿哲",
    kind: "aider",
    qualified: true,
    speed: 0.25,
    path: [
      { x: 98, y: 72 },
      { x: 94, y: 78 },
      { x: 98, y: 72 },
    ],
  },
  {
    id: "chi2",
    name: "阿慈",
    kind: "aider",
    qualified: true,
    speed: 0.25,
    path: [
      { x: 8, y: 98 },
      { x: 14, y: 94 },
      { x: 8, y: 98 },
    ],
  },
  {
    id: "hang",
    name: "阿行",
    kind: "aider",
    qualified: true,
    speed: 0.25,
    path: [
      { x: 92, y: 98 },
      { x: 86, y: 94 },
      { x: 92, y: 98 },
    ],
  },
  {
    id: "loi",
    name: "阿來",
    kind: "aider",
    qualified: false,
    speed: 0.4,
    path: [
      { x: 70, y: 48 },
      { x: 74, y: 52 },
      { x: 68, y: 50 },
      { x: 70, y: 48 },
    ],
  },
  {
    id: "ban",
    name: "阿彬",
    kind: "bystander",
    qualified: false,
    speed: 1.1,
    path: [
      { x: 34, y: 50 },
      { x: 48, y: 50 },
      { x: 34, y: 50 },
    ],
  },
  {
    id: "sui",
    name: "阿瑞",
    kind: "bystander",
    qualified: false,
    speed: 0.9,
    path: [
      { x: 44, y: 48 },
      { x: 38, y: 42 },
      { x: 44, y: 48 },
    ],
  },
  {
    id: "pak",
    name: "阿柏",
    kind: "bystander",
    qualified: false,
    speed: 0.8,
    path: [
      { x: 26, y: 44 },
      { x: 22, y: 52 },
      { x: 26, y: 44 },
    ],
  },
]

export const ORGS: Org[] = [
  { id: "property", name: "海傍物業", who: "虛構場地，沒有同意提供資料" },
  { id: "sample", name: "社區點樣例", who: "虛構資料集，不是官方清單" },
  { id: "office", name: "澄灣商業", who: "虛構場地，沒有同意提供資料" },
  { id: "school", name: "澄灣書院", who: "虛構場地，沒有同意提供資料" },
  { id: "import", name: "舊地圖匯入", who: "虛構的舊資料，不是現成清單" },
]

export const AEDS: Aed[] = [
  {
    id: "mall",
    name: "海傍廣場 2 樓服務台",
    source: "示範機構「海傍物業」（虛構）",
    orgId: "property",
    status: "hours",
    tag: "時段內，但要取匙",
    detail: "開放時間寫著 10:00–22:00。機器在服務台裡，要向櫃檯取匙。現在是示範的晚上八點，仍在時段內，但不保證拿得到。",
    updated: "三星期前",
    x: 36,
    y: 30,
  },
  {
    id: "kiosk",
    name: "澄灣里街站",
    source: "示範資料「社區點樣例」（虛構，非官方清單）",
    orgId: "sample",
    status: "likely",
    tag: "較可能取到",
    detail: "樣例寫明公眾可取，上週有人看過。仍然不保證一定在原位。這次若要派人去取，示範會先建議這台。",
    updated: "上週",
    x: 60,
    y: 34,
    suggested: true,
  },
  {
    id: "office",
    name: "澄灣商業大堂",
    source: "示範機構「澄灣商業」（虛構）",
    orgId: "office",
    status: "hours",
    tag: "可能取不到 · 已過時段",
    detail: "只在平日 08:00–19:00 開放。示範時間是晚上八點，大堂可能已經上鎖。",
    updated: "兩個月前",
    x: 86,
    y: 26,
  },
  {
    id: "school",
    name: "澄灣書院側門",
    source: "示範機構「澄灣書院」（虛構）",
    orgId: "school",
    status: "locked",
    tag: "可能取不到 · 上鎖",
    detail: "校園上鎖，要管理員開門。晚上和假日不開放。",
    updated: "半年前",
    x: 86,
    y: 74,
  },
  {
    id: "park",
    name: "海傍公園涼亭",
    source: "示範舊資料「地圖匯入」（虛構）",
    orgId: "import",
    status: "stale",
    tag: "資料可能已不準",
    detail: "最後檢查是 14 個月前。機器可能已搬走或不能用。不要當成確定可用。",
    updated: "14 個月前",
    x: 28,
    y: 76,
  },
]

export const ASSUMPTIONS: Assumption[] = [
  {
    n: "1",
    title: "第一個場景",
    assumption:
      "試行假設：街上的路人或本人都能發起求救。示範發生在虛構的「海傍廣場」外，旁邊放了商場、商業大堂和書院的 AED，用來看出開放時間、上鎖和舊資料。",
    open: "尚未決定真實試點是商場、寫字樓、學校，還是街頭。",
  },
  {
    n: "2",
    title: "急救員資格",
    assumption: "試行假設：畫面上的急救員都標成「已核實，仍有效」。資格過期的人這次不通知，即使他剛好走得很近。",
    open: "由誰認定、哪些資格可以接入，尚未決定。",
  },
  {
    n: "3",
    title: "手錶自動信號",
    assumption:
      "試行假設：原型同時放了路人、本人，以及手錶兩類入口。手錶信號先維持待確認，不當成已確認的心臟驟停。現場確認之後，才按當刻位置通知最近的人。",
    open: "第一版是否納入手錶，尚未決定。",
  },
  {
    n: "4",
    title: "通知人數和級別",
    assumption:
      "試行假設：人在移動。求救發出的那一刻，同時通知當時最近的約 10 人。最近 3 人高度警報，接著 3 人較強通知，其餘 4 人普通通知。人走開或有人走近之後，可以按新位置重算。約 45 秒沒有人說會去，就按那一刻的位置再通知外圈 6 人，並讓仍未回應的人再響一次。",
    open: "這些數字只是試行起點，尚未定案。人多和人少的地方不必用同一個數目。",
  },
  {
    n: "5",
    title: "贊助和獎勵",
    assumption: "試行假設：只顯示榮譽徽章，不發現金。畫面上沒有任何贊助機構的名字。",
    open: "贊助只是方案裡的方向。沒有接觸任何機構，也沒有人同意。",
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
