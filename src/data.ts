export type Tier = "high" | "strong" | "normal"
export type Ring = "near" | "wider"
export type AedStatus = "likely" | "hours" | "locked" | "stale"

export interface Aider {
  id: string
  name: string
  meters: number
  tier: Tier
  ring: Ring
  x: number
  y: number
}

export interface Aed {
  id: string
  name: string
  meters: number
  source: string
  status: AedStatus
  tag: string
  detail: string
  x: number
  y: number
  suggested?: boolean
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

export const SPOTS: Spot[] = [
  { id: "gate", name: "海傍廣場外行人路", x: 40, y: 46 },
  { id: "crossing", name: "海傍道斑馬線", x: 22, y: 46 },
  { id: "exit", name: "澄灣里出口", x: 55, y: 30 },
]

export const AIDERS: Aider[] = [
  { id: "lam", name: "阿霖", meters: 180, tier: "high", ring: "near", x: 51, y: 40 },
  { id: "ching", name: "阿晴", meters: 260, tier: "high", ring: "near", x: 28, y: 40 },
  { id: "chun", name: "阿俊", meters: 340, tier: "high", ring: "near", x: 55, y: 58 },
  { id: "wai", name: "阿蕙", meters: 480, tier: "strong", ring: "near", x: 68, y: 52 },
  { id: "bok", name: "阿博", meters: 610, tier: "strong", ring: "near", x: 18, y: 52 },
  { id: "yu", name: "阿瑜", meters: 720, tier: "strong", ring: "near", x: 58, y: 68 },
  { id: "chi", name: "阿志", meters: 890, tier: "normal", ring: "near", x: 8, y: 20 },
  { id: "mei", name: "阿美", meters: 1000, tier: "normal", ring: "near", x: 93, y: 46 },
  { id: "hong", name: "阿康", meters: 1200, tier: "normal", ring: "near", x: 18, y: 90 },
  { id: "tung", name: "阿彤", meters: 1400, tier: "normal", ring: "near", x: 84, y: 18 },
  { id: "hei", name: "阿希", meters: 1700, tier: "strong", ring: "wider", x: 6, y: 18 },
  { id: "long", name: "阿朗", meters: 1850, tier: "normal", ring: "wider", x: 96, y: 12 },
  { id: "si", name: "阿詩", meters: 2000, tier: "normal", ring: "wider", x: 6, y: 62 },
  { id: "jit", name: "阿哲", meters: 2100, tier: "normal", ring: "wider", x: 96, y: 62 },
  { id: "chi2", name: "阿慈", meters: 2300, tier: "normal", ring: "wider", x: 12, y: 96 },
  { id: "hang", name: "阿行", meters: 2500, tier: "normal", ring: "wider", x: 78, y: 96 },
]

export const NOT_NOTIFIED = {
  id: "loi",
  name: "阿來",
  meters: 420,
  reason: "示範：資格已過期，這次不通知",
  x: 96,
  y: 32,
}

export const SOFT_IDS: string[] = ["lam", "ching", "chun", "wai"]

export const AEDS: Aed[] = [
  {
    id: "mall",
    name: "海傍廣場 2 樓服務台",
    meters: 80,
    source: "示範機構「海傍物業」（虛構）",
    status: "hours",
    tag: "時段內，但要取匙",
    detail:
      "開放時間寫著 10:00–22:00。機器在服務台裡，要向櫃檯取匙。現在是示範的晚上八點，仍在時段內，但不保證拿得到。",
    x: 36,
    y: 30,
  },
  {
    id: "kiosk",
    name: "澄灣里街站",
    meters: 140,
    source: "示範資料「社區點樣例」（虛構，非官方清單）",
    status: "likely",
    tag: "較可能取到",
    detail:
      "樣例寫明公眾可取，上週有人看過。仍然不保證一定在原位。這次若要派人去取，示範會先建議這台。",
    x: 60,
    y: 34,
    suggested: true,
  },
  {
    id: "office",
    name: "澄灣商業大堂",
    meters: 210,
    source: "示範機構「澄灣商業」（虛構）",
    status: "hours",
    tag: "可能取不到 · 已過時段",
    detail: "只在平日 08:00–19:00 開放。示範時間是晚上八點，大堂可能已經上鎖。",
    x: 86,
    y: 26,
  },
  {
    id: "school",
    name: "澄灣書院側門",
    meters: 320,
    source: "示範機構「澄灣書院」（虛構）",
    status: "locked",
    tag: "可能取不到 · 上鎖",
    detail: "校園上鎖，要管理員開門。晚上和假日不開放。",
    x: 86,
    y: 74,
  },
  {
    id: "park",
    name: "海傍公園涼亭",
    meters: 260,
    source: "示範舊資料「地圖匯入」（虛構）",
    status: "stale",
    tag: "資料可能已不準",
    detail: "最後檢查是 14 個月前。機器可能已搬走或不能用。不要當成確定可用。",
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
    assumption:
      "試行假設：畫面上的急救員都標成「已核實，仍有效」。資格過期的人這次不通知。",
    open: "由誰認定、哪些資格可以接入，尚未決定。",
  },
  {
    n: "3",
    title: "手錶自動信號",
    assumption:
      "試行假設：原型同時放了路人、本人，以及手錶兩類入口。手錶信號先維持待確認，不當成已確認的心臟驟停。現場確認之後，才升為分級通知。",
    open: "第一版是否納入手錶，尚未決定。",
  },
  {
    n: "4",
    title: "通知人數和級別",
    assumption:
      "試行假設：同時通知最近 10 人。最近 3 人高度警報，接著 3 人較強通知，其餘 4 人普通通知。45 秒內沒有人說會去，就再同時通知外圈 6 人，並讓仍未回應的人再響一次。",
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
    assumption:
      "試行假設：原型不把營運派給任何一方。資料更新、資格核對和誤報處理都標成尚未有人承擔。",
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

export function aiderById(id: string): Aider | undefined {
  return AIDERS.find((aider) => aider.id === id)
}

export function suggestedAed(): Aed {
  return AEDS.find((aed) => aed.suggested) ?? AEDS[0]
}
