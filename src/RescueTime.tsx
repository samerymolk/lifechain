import { AEDS, REACT } from "./data.ts"
import { formatSpan } from "./geo.ts"
import { buildTimeline, spanLabel } from "./timeline.ts"

export function RescueTime({ walkSec, floorSec, name }: { walkSec: number; floorSec: number; name: string }) {
  const timeline = buildTimeline(walkSec, floorSec, name)
  const earlier = timeline.onlyAmbulance - timeline.aiderAtPatient
  const prince = AEDS.find((item) => item.id === "prince")
  return (
    <section className="rescue" data-testid="rescue-timeline">
      <h2>這次的拯救時間</h2>
      <p>
        最近的模擬人員是{name}。走到正門約 {formatSpan(walkSec)}，這是地圖路程。
        {floorSec > 0 ? ` 進到 8 樓另加假設 ${formatSpan(floorSec)}。` : " 這次對照不加上樓時間。"}
      </p>
      <div className="rescue-totals">
        <p data-testid="total-cpr">
          <b>開始按壓</b>
          <span>{spanLabel(timeline.cprSec)}</span>
          <small>假設</small>
        </p>
        <p data-testid="total-aider">
          <b>急救員到患者身旁</b>
          <span>{spanLabel(timeline.aiderAtPatient)}</span>
          <small>路程加假設</small>
        </p>
        <p data-testid="total-aed">
          <b>建議的 AED 到患者身旁</b>
          <span>{spanLabel(timeline.aedAtPatient)}</span>
          <small>路程加假設</small>
        </p>
        <p data-testid="total-ambulance">
          <b>只等救護人員到身旁</b>
          <span>{spanLabel(timeline.onlyAmbulance)}</span>
          <small>估計，不是調度</small>
        </p>
      </div>
      <p data-testid="total-compare">
        {earlier > 0
          ? `示範計算裡，這名急救員比只等救護車早約 ${formatSpan(earlier)} 到患者身旁。早開始按壓是 ${formatSpan(timeline.cprSec)}，那一段全是假設。這不是保證，救護站就在附近，普通行車估計很短。`
          : `示範計算裡，只等救護車的估計不比這名急救員慢。救護站就在附近。數字不是保證。`}
      </p>
      {prince && (
        <p className="fine">
          王子大廈那台步行更近（{formatSpan(prince.walkSec)}，{prince.walkM} 米）。若它拿得到，送到患者身旁約是 {spanLabel(timeline.princeAtPatient)}。登記沒有寫開放時間，而且在另一幢 10 樓，所以示範不把它當成晚上一定取得的那台。取機還假設了 {REACT.pickup} 秒。
        </p>
      )}
      <ol className="rescue-list">
        {timeline.rows.map((row) => (
          <li key={row.id} className={`kind-${row.kind}`} data-testid={`time-${row.id}`}>
            <span className="when">{spanLabel(row.sec)}</span>
            <strong>{row.label}</strong>
            <em>{row.kind === "route" ? "地圖路程" : row.kind === "assumption" ? "假設" : "加總"}</em>
            <small>{row.note}</small>
          </li>
        ))}
      </ol>
    </section>
  )
}
