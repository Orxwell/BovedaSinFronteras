// Where each node of the rule network sits, wide (left to right) and narrow (top to bottom).
// SVG user units; the drawing scales with its box.

type Anchor = 'start' | 'middle' | 'end';
/** A node and where its name (and the lines under it) go. */
export type NodeSpot = { x: number; y: number; lx: number; ly: number; anchor: Anchor };
export type ChipSpot = { x: number; y: number; w: number; h: number };

export type NetworkLayout = {
  width: number; height: number;
  box: { x: number; y: number; w: number; h: number; labelX: number; labelY: number; msX: number };
  tasa: NodeSpot; score: NodeSpot; gate: NodeSpot; down: NodeSpot[];
  chips: ChipSpot[];
  lead: string; fanIn: string[]; fanOut: string[]; toGate: string; downEdges: string[];
};

const RULES = 9;
const rows = (first: number, step: number) => Array.from({ length: RULES }, (_, i) => first + step * i);

function wide(): NetworkLayout {
  const row = 120;
  const ys = rows(36, 21);
  const downX = [486, 538, 590];
  const below = (x: number): NodeSpot => ({ x, y: row, lx: x, ly: row + 28, anchor: 'middle' });
  return {
    width: 620, height: 228,
    box: { x: 80, y: 4, w: 380, h: 218, labelX: 94, labelY: 20, msX: 448 },
    tasa: below(36), score: below(372), gate: below(428), down: downX.map(below),
    chips: ys.map((y) => ({ x: 92, y, w: 238, h: 18 })),
    lead: `M0 ${row}H24`,
    fanIn: ys.map((y) => `M48 ${row}C70 ${row} 72 ${y} 92 ${y}`),
    fanOut: ys.map((y) => `M330 ${y}C342 ${y} 340 ${row} 352 ${row}`),
    toGate: `M392 ${row}H411`,
    downEdges: [`M445 ${row}H476`, `M496 ${row}H528`, `M548 ${row}H580`],
  };
}

function narrow(): NetworkLayout {
  const ys = rows(86, 24);
  const downY = 440;
  const downX = [70, 180, 290];
  return {
    width: 360, height: 500,
    box: { x: 12, y: 48, w: 336, h: 356, labelX: 26, labelY: 66, msX: 334 },
    tasa: { x: 180, y: 20, lx: 202, ly: 16, anchor: 'start' },
    score: { x: 180, y: 322, lx: 154, ly: 318, anchor: 'end' },
    gate: { x: 180, y: 374, lx: 206, ly: 370, anchor: 'start' },
    down: downX.map((x) => ({ x, y: downY, lx: x, ly: downY + 26, anchor: 'middle' })),
    chips: ys.map((y) => ({ x: 40, y, w: 280, h: 20 })),
    lead: 'M180 0V8',
    fanIn: ys.map((y) => `M180 32C180 52 22 ${y} 40 ${y}`),
    fanOut: ys.map((y) => `M320 ${y}C352 ${y} 346 322 200 322`),
    toGate: 'M180 342V357',
    downEdges: [`M180 391C180 420 70 404 70 ${downY - 10}`, `M80 ${downY}H170`, `M190 ${downY}H280`],
  };
}

export const NETWORK_LAYOUTS = { wide: wide(), narrow: narrow() } as const;
