// v1.8 附魔库 N96:N101 是属性上限，非层数。1280 破无与会破无同为每层 2 点。
export const 项链攻击上限: Record<number, number> = {
  9: 256,
  10: 256,
  11: 64,
  12: 268,
  13: 268,
  14: 68,
}
const 项链无双上限: Record<number, number> = { 9: 448, 10: 470 }

export function 试炼项链加成(破防: number, 会心: number, 破防档位?: number, 会心档位?: number) {
  const 换算 = (属性: number, 上限: number) =>
    Math.min(上限, Math.floor(Math.max(0, 属性) / 10) * 2)
  return {
    攻击: 换算(破防, 项链攻击上限[破防档位 || 0] || 0),
    无双: 换算(会心, 项链无双上限[会心档位 || 0] || 0),
  }
}
