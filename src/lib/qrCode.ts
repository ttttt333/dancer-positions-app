/**
 * 共有リンク用の QR コード生成（端末内のみで完結）。
 *
 * 共同編集リンクには編集用トークンが含まれるため、外部の QR 生成
 * サービスへ URL を渡さないよう、このモジュールでマトリクスを生成する。
 * バイトモード・誤り訂正レベル M・バージョン 1〜10（最大 213 バイト）。
 * それより長い文字列は null を返し、呼び出し側は QR を表示しない。
 */

type BlockSpec = {
  /** 誤り訂正コードワード数（1ブロックあたり） */
  ecPerBlock: number;
  /** [ブロック数, 1ブロックあたりのデータコードワード数] のグループ */
  groups: ReadonlyArray<readonly [number, number]>;
  alignmentCenters: readonly number[];
  remainderBits: number;
};

// バージョン 1〜10、誤り訂正レベル M の仕様表
const VERSION_SPECS: readonly BlockSpec[] = [
  { ecPerBlock: 10, groups: [[1, 16]], alignmentCenters: [], remainderBits: 0 },
  { ecPerBlock: 16, groups: [[1, 28]], alignmentCenters: [6, 18], remainderBits: 7 },
  { ecPerBlock: 26, groups: [[1, 44]], alignmentCenters: [6, 22], remainderBits: 7 },
  { ecPerBlock: 18, groups: [[2, 32]], alignmentCenters: [6, 26], remainderBits: 7 },
  { ecPerBlock: 24, groups: [[2, 43]], alignmentCenters: [6, 30], remainderBits: 7 },
  { ecPerBlock: 16, groups: [[4, 27]], alignmentCenters: [6, 34], remainderBits: 7 },
  { ecPerBlock: 18, groups: [[4, 31]], alignmentCenters: [6, 22, 38], remainderBits: 0 },
  {
    ecPerBlock: 22,
    groups: [
      [2, 38],
      [2, 39],
    ],
    alignmentCenters: [6, 24, 42],
    remainderBits: 0,
  },
  {
    ecPerBlock: 22,
    groups: [
      [3, 36],
      [2, 37],
    ],
    alignmentCenters: [6, 26, 46],
    remainderBits: 0,
  },
  {
    ecPerBlock: 26,
    groups: [
      [4, 43],
      [1, 44],
    ],
    alignmentCenters: [6, 28, 50],
    remainderBits: 0,
  },
];

// バージョン情報（バージョン 7〜10、18ビット）
const VERSION_INFO: Record<number, number> = {
  7: 0x07c94,
  8: 0x085bc,
  9: 0x09a99,
  10: 0x0a4d3,
};

function dataCodewordCount(spec: BlockSpec): number {
  return spec.groups.reduce((sum, [count, size]) => sum + count * size, 0);
}

// --- GF(256)（原始多項式 0x11d） ---
const GF_EXP = new Array<number>(512);
const GF_LOG = new Array<number>(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

/** Reed-Solomon の生成多項式（係数は最高次から） */
function rsGenerator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], GF_EXP[i]);
    }
    poly = next;
  }
  return poly;
}

function rsErrorCorrection(data: readonly number[], ecCount: number): number[] {
  const gen = rsGenerator(ecCount);
  const result = new Array<number>(ecCount).fill(0);
  for (const byte of data) {
    const factor = byte ^ result.shift()!;
    result.push(0);
    if (factor !== 0) {
      for (let i = 0; i < ecCount; i++) {
        result[i] ^= gfMul(gen[i + 1], factor);
      }
    }
  }
  return result;
}

class BitBuffer {
  bits: boolean[] = [];
  put(value: number, length: number): void {
    for (let i = length - 1; i >= 0; i--) {
      this.bits.push(((value >>> i) & 1) === 1);
    }
  }
  get length(): number {
    return this.bits.length;
  }
}

/** データコードワード列（パディング済み）を作る */
function buildDataCodewords(bytes: Uint8Array, version: number, spec: BlockSpec): number[] {
  const capacityBits = dataCodewordCount(spec) * 8;
  const buffer = new BitBuffer();
  buffer.put(0b0100, 4); // バイトモード
  buffer.put(bytes.length, version <= 9 ? 8 : 16);
  for (const byte of bytes) buffer.put(byte, 8);
  // 終端パターンとバイト境界へのパディング
  buffer.put(0, Math.min(4, capacityBits - buffer.length));
  while (buffer.length % 8 !== 0) buffer.put(0, 1);
  const padBytes = [0xec, 0x11];
  for (let i = 0; buffer.length < capacityBits; i++) {
    buffer.put(padBytes[i % 2], 8);
  }
  const codewords: number[] = [];
  for (let i = 0; i < buffer.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | (buffer.bits[i + j] ? 1 : 0);
    codewords.push(byte);
  }
  return codewords;
}

/** ブロック分割・誤り訂正・インターリーブ後の最終ビット列 */
function buildFinalBits(bytes: Uint8Array, version: number, spec: BlockSpec): boolean[] {
  const data = buildDataCodewords(bytes, version, spec);
  const blocks: { data: number[]; ec: number[] }[] = [];
  let offset = 0;
  for (const [count, size] of spec.groups) {
    for (let i = 0; i < count; i++) {
      const blockData = data.slice(offset, offset + size);
      offset += size;
      blocks.push({ data: blockData, ec: rsErrorCorrection(blockData, spec.ecPerBlock) });
    }
  }
  const bits: boolean[] = [];
  const pushByte = (byte: number) => {
    for (let i = 7; i >= 0; i--) bits.push(((byte >>> i) & 1) === 1);
  };
  const maxData = Math.max(...blocks.map((b) => b.data.length));
  for (let i = 0; i < maxData; i++) {
    for (const block of blocks) {
      if (i < block.data.length) pushByte(block.data[i]);
    }
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const block of blocks) pushByte(block.ec[i]);
  }
  for (let i = 0; i < spec.remainderBits; i++) bits.push(false);
  return bits;
}

type Module = boolean | null;

function createMatrix(version: number, spec: BlockSpec): Module[][] {
  const size = 17 + version * 4;
  const modules: Module[][] = Array.from({ length: size }, () =>
    new Array<Module>(size).fill(null)
  );
  const set = (row: number, col: number, value: boolean) => {
    if (row >= 0 && row < size && col >= 0 && col < size) modules[row][col] = value;
  };

  // 位置検出パターン＋分離パターン
  const finder = (row0: number, col0: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark =
          inside &&
          (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(row0 + r, col0 + c, dark);
      }
    }
  };
  finder(0, 0);
  finder(0, size - 7);
  finder(size - 7, 0);

  // タイミングパターン
  for (let i = 8; i < size - 8; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }

  // 位置合わせパターン（位置検出パターンと重なる3隅だけ除く。
  // タイミングパターン上の中心にもパターンは存在する）
  const centers = spec.alignmentCenters;
  for (const row of centers) {
    for (const col of centers) {
      const isFinderCorner =
        (row === centers[0] && col === centers[0]) ||
        (row === centers[0] && col === centers[centers.length - 1]) ||
        (row === centers[centers.length - 1] && col === centers[0]);
      if (isFinderCorner) continue;
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          set(row + r, col + c, Math.max(Math.abs(r), Math.abs(c)) !== 1);
        }
      }
    }
  }

  // 形式情報の予約領域（値はマスク決定後に書く）
  for (let i = 0; i < 9; i++) {
    if (modules[8][i] === null) modules[8][i] = false;
    if (modules[i][8] === null) modules[i][8] = false;
  }
  for (let i = 0; i < 8; i++) {
    modules[8][size - 1 - i] = false;
    modules[size - 1 - i][8] = false;
  }
  // 常に暗いモジュール
  modules[size - 8][8] = true;

  // バージョン情報（バージョン 7 以上）
  if (version >= 7) {
    const bits = VERSION_INFO[version];
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1;
      modules[Math.floor(i / 3)][(i % 3) + size - 11] = dark;
      modules[(i % 3) + size - 11][Math.floor(i / 3)] = dark;
    }
  }
  return modules;
}

const MASK_FUNCTIONS: ReadonlyArray<(row: number, col: number) => boolean> = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function placeData(
  base: Module[][],
  bits: readonly boolean[],
  mask: number
): boolean[][] {
  const size = base.length;
  const modules = base.map((row) => row.map((cell) => cell ?? false));
  const isData = base.map((row) => row.map((cell) => cell === null));
  let bitIndex = 0;
  let row = size - 1;
  let direction = -1;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (;;) {
      for (let c = 0; c < 2; c++) {
        const targetCol = col - c;
        if (!isData[row][targetCol]) continue;
        let dark = bitIndex < bits.length ? bits[bitIndex] : false;
        bitIndex++;
        if (MASK_FUNCTIONS[mask](row, targetCol)) dark = !dark;
        modules[row][targetCol] = dark;
      }
      row += direction;
      if (row < 0 || row >= size) {
        row -= direction;
        direction = -direction;
        break;
      }
    }
  }
  // 形式情報（誤り訂正レベル M = 00）
  const formatData = mask; // (0b00 << 3) | mask
  let remainder = formatData << 10;
  const generator = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((remainder >>> i) & 1) remainder ^= generator << (i - 10);
  }
  const formatBits = ((formatData << 10) | remainder) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const dark = ((formatBits >>> i) & 1) === 1;
    if (i < 6) modules[i][8] = dark;
    else if (i < 8) modules[i + 1][8] = dark;
    else modules[size - 15 + i][8] = dark;
    if (i < 8) modules[8][size - i - 1] = dark;
    else if (i < 9) modules[8][7] = dark;
    else modules[8][15 - i - 1] = dark;
  }
  modules[size - 8][8] = true;
  return modules;
}

/** マスク評価（仕様のペナルティ規則の簡易版。どのマスクでも読み取り可能） */
function penaltyScore(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;
  const lines: boolean[][] = [];
  for (let i = 0; i < size; i++) {
    lines.push(modules[i]);
    lines.push(modules.map((row) => row[i]));
  }
  for (const line of lines) {
    let runColor = line[0];
    let runLength = 1;
    for (let i = 1; i <= size; i++) {
      if (i < size && line[i] === runColor) {
        runLength++;
      } else {
        if (runLength >= 5) score += 3 + (runLength - 5);
        runColor = line[i];
        runLength = 1;
      }
    }
    // 位置検出パターンに似た並び
    const text = line.map((cell) => (cell ? "1" : "0")).join("");
    for (const pattern of ["10111010000", "00001011101"]) {
      let index = text.indexOf(pattern);
      while (index !== -1) {
        score += 40;
        index = text.indexOf(pattern, index + 1);
      }
    }
  }
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const color = modules[r][c];
      if (
        modules[r + 1][c] === color &&
        modules[r][c + 1] === color &&
        modules[r + 1][c + 1] === color
      ) {
        score += 3;
      }
    }
  }
  const darkCount = modules.flat().filter(Boolean).length;
  const percent = (darkCount * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

export type QrMatrix = {
  version: number;
  size: number;
  /** modules[row][col] が true のセルが暗いモジュール */
  modules: boolean[][];
};

/**
 * 文字列を QR コードのマトリクスにする。
 * バージョン 10（213 バイト）を超える場合は null。
 */
export function encodeQrMatrix(text: string): QrMatrix | null {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length === 0) return null;
  for (let version = 1; version <= VERSION_SPECS.length; version++) {
    const spec = VERSION_SPECS[version - 1];
    const neededBits = 4 + (version <= 9 ? 8 : 16) + bytes.length * 8;
    if (neededBits > dataCodewordCount(spec) * 8) continue;
    const bits = buildFinalBits(bytes, version, spec);
    const base = createMatrix(version, spec);
    let best: boolean[][] | null = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = placeData(base, bits, mask);
      const score = penaltyScore(candidate);
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    return { version, size: 17 + version * 4, modules: best! };
  }
  return null;
}
