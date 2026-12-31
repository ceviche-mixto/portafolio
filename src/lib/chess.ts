export interface Move {
  from: number
  to: number
  piece: number
  captured: number
  promo: number
  flag: number
  uci: string
  san: string
}

export type State = 'playing' | 'check' | 'checkmate' | 'stalemate' | 'repetition' | 'fifty' | 'material'

export interface Game {
  readonly turn: 0 | 1
  readonly history: readonly Move[]
  board(): Int8Array
  moves(): Move[]
  play(uci: string): Move | null
  undo(): Move | null
  state(): State
  fen(): string
}

export interface Info {
  depth: number
  score: number
  mate: number | null
  nodes: number
  time: number
  pv: string[]
  best: string
}

export interface Limits {
  elo?: number
  depth?: number
  movetime?: number
}

const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
const symbols = 'PNBRQKpnbrqk'
const files = 'abcdefgh'
const rights = 'KQkq'
const pawn = 0, knight = 1, bishop = 2, rook = 3, queen = 4, king = 5
const empty = 12, none = 64
const enPassant = 1, castle = 2, doublePush = 4
const maxPly = 128, mateScore = 31000, mateBound = mateScore - maxPly, inf = 32000

const castleMask = new Uint8Array(64).fill(15)
castleMask[0] = 13
castleMask[4] = 12
castleMask[7] = 14
castleMask[56] = 7
castleMask[60] = 3
castleMask[63] = 11

function square(sq: number) {
  return files[sq & 7] + ((sq >> 3) + 1)
}

function encode(from: number, to: number, promo = 0, flag = 0) {
  return from | (to << 6) | (promo << 12) | (flag << 15)
}

function target(m: number) {
  return (m >> 6) & 63
}

function promotion(m: number) {
  return (m >> 12) & 7
}

function uci(m: number) {
  const promo = promotion(m)
  return square(m & 63) + square(target(m)) + (promo ? 'nbrq'[promo - 1] : '')
}

const castleKey = 12 * 64
const epKey = castleKey + 16
const sideKey = epKey + 8
const zobristLo = new Int32Array(sideKey + 1)
const zobristHi = new Int32Array(sideKey + 1)

// Solo al arrancar reproducimos la secuencia de 64 bits de ceviCHESS.
let seed = 0x9e3779b97f4a7c15n
for (let i = 0; i <= sideKey; i++) {
  seed ^= seed >> 12n
  seed ^= BigInt.asUintN(64, seed << 25n)
  seed ^= seed >> 27n
  const key = seed * 2685821657736338717n
  zobristLo[i] = Number(BigInt.asIntN(32, key))
  zobristHi[i] = Number(BigInt.asIntN(32, key >> 32n))
}

const mgValue = [82, 337, 365, 477, 1025, 0]
const egValue = [94, 281, 297, 512, 936, 0]
const phaseInc = [0, 1, 1, 2, 4, 0]

// PeSTO se lee desde a8. Las dos tablas incluyen el valor material al inicializarse.
const mgPst = [
     0,    0,    0,    0,    0,    0,    0,    0,
    98,  134,   61,   95,   68,  126,   34,  -11,
    -6,    7,   26,   31,   65,   56,   25,  -20,
   -14,   13,    6,   21,   23,   12,   17,  -23,
   -27,   -2,   -5,   12,   17,    6,   10,  -25,
   -26,   -4,   -4,  -10,    3,    3,   33,  -12,
   -35,   -1,  -20,  -23,  -15,   24,   38,  -22,
     0,    0,    0,    0,    0,    0,    0,    0,

  -167,  -89,  -34,  -49,   61,  -97,  -15, -107,
   -73,  -41,   72,   36,   23,   62,    7,  -17,
   -47,   60,   37,   65,   84,  129,   73,   44,
    -9,   17,   19,   53,   37,   69,   18,   22,
   -13,    4,   16,   13,   28,   19,   21,   -8,
   -23,   -9,   12,   10,   19,   17,   25,  -16,
   -29,  -53,  -12,   -3,   -1,   18,  -14,  -19,
  -105,  -21,  -58,  -33,  -17,  -28,  -19,  -23,

   -29,    4,  -82,  -37,  -25,  -42,    7,   -8,
   -26,   16,  -18,  -13,   30,   59,   18,  -47,
   -16,   37,   43,   40,   35,   50,   37,   -2,
    -4,    5,   19,   50,   37,   37,    7,   -2,
    -6,   13,   13,   26,   34,   12,   10,    4,
     0,   15,   15,   15,   14,   27,   18,   10,
     4,   15,   16,    0,    7,   21,   33,    1,
   -33,   -3,  -14,  -21,  -13,  -12,  -39,  -21,

    32,   42,   32,   51,   63,    9,   31,   43,
    27,   32,   58,   62,   80,   67,   26,   44,
    -5,   19,   26,   36,   17,   45,   61,   16,
   -24,  -11,    7,   26,   24,   35,   -8,  -20,
   -36,  -26,  -12,   -1,    9,   -7,    6,  -23,
   -45,  -25,  -16,  -17,    3,    0,   -5,  -33,
   -44,  -16,  -20,   -9,   -1,   11,   -6,  -71,
   -19,  -13,    1,   17,   16,    7,  -37,  -26,

   -28,    0,   29,   12,   59,   44,   43,   45,
   -24,  -39,   -5,    1,  -16,   57,   28,   54,
   -13,  -17,    7,    8,   29,   56,   47,   57,
   -27,  -27,  -16,  -16,   -1,   17,   -2,    1,
    -9,  -26,   -9,  -10,   -2,   -4,    3,   -3,
   -14,    2,  -11,   -2,   -5,    2,   14,    5,
   -35,   -8,   11,    2,    8,   15,   -3,    1,
    -1,  -18,   -9,   10,  -15,  -25,  -31,  -50,

   -65,   23,   16,  -15,  -56,  -34,    2,   13,
    29,   -1,  -20,   -7,   -8,   -4,  -38,  -29,
    -9,   24,    2,  -16,  -20,    6,   22,  -22,
   -17,  -20,  -12,  -27,  -30,  -25,  -14,  -36,
   -49,   -1,  -27,  -39,  -46,  -44,  -33,  -51,
   -14,  -14,  -22,  -46,  -44,  -30,  -15,  -27,
     1,    7,   -8,  -64,  -43,  -16,    9,    8,
   -15,   36,   12,  -54,    8,  -28,   24,   14
]

const egPst = [
     0,    0,    0,    0,    0,    0,    0,    0,
   178,  173,  158,  134,  147,  132,  165,  187,
    94,  100,   85,   67,   56,   53,   82,   84,
    32,   24,   13,    5,   -2,    4,   17,   17,
    13,    9,   -3,   -7,   -7,   -8,    3,   -1,
     4,    7,   -6,    1,    0,   -5,   -1,   -8,
    13,    8,    8,   10,   13,    0,    2,   -7,
     0,    0,    0,    0,    0,    0,    0,    0,

   -58,  -38,  -13,  -28,  -31,  -27,  -63,  -99,
   -25,   -8,  -25,   -2,   -9,  -25,  -24,  -52,
   -24,  -20,   10,    9,   -1,   -9,  -19,  -41,
   -17,    3,   22,   22,   22,   11,    8,  -18,
   -18,   -6,   16,   25,   16,   17,    4,  -18,
   -23,   -3,   -1,   15,   10,   -3,  -20,  -22,
   -42,  -20,  -10,   -5,   -2,  -20,  -23,  -44,
   -29,  -51,  -23,  -15,  -22,  -18,  -50,  -64,

   -14,  -21,  -11,   -8,   -7,   -9,  -17,  -24,
    -8,   -4,    7,  -12,   -3,  -13,   -4,  -14,
     2,   -8,    0,   -1,   -2,    6,    0,    4,
    -3,    9,   12,    9,   14,   10,    3,    2,
    -6,    3,   13,   19,    7,   10,   -3,   -9,
   -12,   -3,    8,   10,   13,    3,   -7,  -15,
   -14,  -18,   -7,   -1,    4,   -9,  -15,  -27,
   -23,   -9,  -23,   -5,   -9,  -16,   -5,  -17,

    13,   10,   18,   15,   12,   12,    8,    5,
    11,   13,   13,   11,   -3,    3,    8,    3,
     7,    7,    7,    5,    4,   -3,   -5,   -3,
     4,    3,   13,    1,    2,    1,   -1,    2,
     3,    5,    8,    4,   -5,   -6,   -8,  -11,
    -4,    0,   -5,   -1,   -7,  -12,   -8,  -16,
    -6,   -6,    0,    2,   -9,   -9,  -11,   -3,
    -9,    2,    3,   -1,   -5,  -13,    4,  -20,

    -9,   22,   22,   27,   27,   19,   10,   20,
   -17,   20,   32,   41,   58,   25,   30,    0,
   -20,    6,    9,   49,   47,   35,   19,    9,
     3,   22,   24,   45,   57,   40,   57,   36,
   -18,   28,   19,   47,   31,   34,   39,   23,
   -16,  -27,   15,    6,    9,   17,   10,    5,
   -22,  -23,  -30,  -16,  -16,  -23,  -36,  -32,
   -33,  -28,  -22,  -43,   -5,  -32,  -20,  -41,

   -74,  -35,  -18,  -18,  -11,   15,    4,  -17,
   -12,   17,   14,   17,   17,   38,   23,   11,
    10,   17,   23,   15,   20,   45,   44,   13,
    -8,   22,   24,   27,   26,   33,   26,    3,
   -18,   -4,   21,   24,   27,   23,    9,  -11,
   -19,   -3,   11,   21,   23,   16,    7,   -9,
   -27,  -11,    4,   13,   14,    4,   -5,  -17,
   -53,  -34,  -21,  -11,  -28,  -14,  -24,  -43
]

const mg = new Int16Array(12 * 64)
const eg = new Int16Array(12 * 64)
for (let pc = 0; pc < 12; pc++) {
  const type = pc % 6
  for (let sq = 0; sq < 64; sq++) {
    const index = type * 64 + (pc < 6 ? sq ^ 56 : sq)
    mg[pc * 64 + sq] = mgValue[type] + mgPst[index]
    eg[pc * 64 + sq] = egValue[type] + egPst[index]
  }
}

function first(bits: number) {
  return 31 - Math.clz32(bits & -bits)
}

// Con dos mitades de 32 bits basta comprimir la ocupación de cada línea en un byte.
// Las diagonales tienen como máximo una casilla por columna.
const jumpLo = new Int32Array(7 * 64)
const jumpHi = new Int32Array(7 * 64)
const rayLo = new Int32Array(4 * 64 * 256)
const rayHi = new Int32Array(4 * 64 * 256)
const bishopLo = new Int32Array(64)
const bishopHi = new Int32Array(64)
const rookLo = new Int32Array(64)
const rookHi = new Int32Array(64)
const directions = [[1, 0], [0, 1], [1, 1], [1, -1]]

function initAttacks() {
  for (let sq = 0; sq < 64; sq++) {
    const x = sq & 7, y = sq >> 3
    for (let to = 0; to < 64; to++) {
      const dx = Math.abs((to & 7) - x), dy = (to >> 3) - y
      const jumps = to < 32 ? jumpLo : jumpHi
      if (dx === 1 && Math.abs(dy) === 1) jumps[(dy > 0 ? 0 : 6) * 64 + sq] |= 1 << to
      if (dx * Math.abs(dy) === 2) jumps[knight * 64 + sq] |= 1 << to
      if (Math.max(dx, Math.abs(dy)) === 1) jumps[king * 64 + sq] |= 1 << to
    }
    for (let axis = 0; axis < 4; axis++) {
      const [dx, dy] = directions[axis]
      for (let blockers = 0; blockers < 256; blockers++) {
        const index = (axis * 64 + sq) * 256 + blockers
        for (let sign = -1; sign <= 1; sign += 2) {
          let f = x, r = y
          while (true) {
            f += sign * dx
            r += sign * dy
            if (f < 0 || f > 7 || r < 0 || r > 7) break
            const to = r * 8 + f
            if (to < 32) rayLo[index] |= 1 << to
            else rayHi[index] |= 1 << to
            if (blockers & (1 << (axis === 1 ? r : f))) break
          }
        }
      }
    }
    const index = sq * 256
    rookLo[sq] = rayLo[index] | rayLo[index + 16384]
    rookHi[sq] = rayHi[index] | rayHi[index + 16384]
    bishopLo[sq] = rayLo[index + 32768] | rayLo[index + 49152]
    bishopHi[sq] = rayHi[index + 32768] | rayHi[index + 49152]
  }
}
initAttacks()

function diagonal(base: number, lo: number, hi: number) {
  const bits = (lo & rayLo[base]) | (hi & rayHi[base])
  return base + (Math.imul(bits, 0x01010101) >>> 24)
}

function column(bits: number, file: number) {
  return Math.imul((bits >>> file) & 0x01010101, 0x01020408) >>> 24
}

class Position {
  // Un único bloque permite copiar tablero y máscaras juntos al bajar un nivel.
  data = new Int32Array(16 + 14 + 14)
  board = new Int8Array(this.data.buffer, 0, 64).fill(empty)
  lo = this.data.subarray(16, 30)
  hi = this.data.subarray(30)
  check = -1
  keyLo = 0
  keyHi = 0
  side: 0 | 1 = 0
  ep = none
  castle = 0
  halfmove = 0
  fullmove = 1
  middle = 0
  end = 0
  phase = 0
  count = 0
  attackLo = 0
  attackHi = 0

  hash(index: number) {
    this.keyLo ^= zobristLo[index]
    this.keyHi ^= zobristHi[index]
  }

  setPiece(pc: number, sq: number, add: boolean) {
    const bits = sq < 32 ? this.lo : this.hi
    const color = pc < 6 ? 0 : 1
    bits[pc] ^= 1 << sq
    bits[12 + color] ^= 1 << sq
    this.board[sq] = add ? pc : empty
    const i = pc * 64 + sq
    this.hash(i)
    const change = add ? 1 : -1
    const sign = color ? -change : change
    this.middle += sign * mg[i]
    this.end += sign * eg[i]
    this.phase += change * phaseInc[pc % 6]
    this.count += change
  }

  evaluate() {
    const phase = Math.min(this.phase, 24)
    const total = this.middle * phase + this.end * (24 - phase)
    return (total / (this.side ? -24 : 24)) | 0
  }

  // La posición hija se reutiliza en cada nivel. El pase también descarta el derecho al paso.
  pass(pos: Position) {
    this.data.set(pos.data)
    this.check = -1
    this.middle = pos.middle
    this.end = pos.end
    this.phase = pos.phase
    this.count = pos.count
    this.keyLo = pos.keyLo
    this.keyHi = pos.keyHi
    this.castle = pos.castle
    this.fullmove = pos.fullmove
    this.halfmove = 0
    this.side = pos.side ? 0 : 1
    this.hash(sideKey)
    if (pos.ep !== none) this.hash(epKey + (pos.ep & 7))
    this.ep = none
  }

  make(pos: Position, m: number) {
    this.pass(pos)
    const from = m & 63, to = target(m), promo = promotion(m), flag = m >> 15
    const pc = this.board[from], victim = this.board[to]
    if (victim !== empty) this.setPiece(victim, to, false)
    else if (pc % 6 !== pawn) this.halfmove = pos.halfmove + 1
    this.setPiece(pc, from, false)
    this.setPiece(promo ? pos.side * 6 + promo : pc, to, true)
    if (flag === enPassant) {
      this.setPiece(this.side * 6, to ^ 8, false)
    } else if (flag === castle) {
      const rf = to > from ? to + 1 : to - 2
      const rt = to > from ? to - 1 : to + 1
      const tower = this.board[rf]
      this.setPiece(tower, rf, false)
      this.setPiece(tower, rt, true)
    } else if (flag === doublePush) {
      this.ep = (from + to) >> 1
      this.hash(epKey + (to & 7))
    }
    this.castle &= castleMask[from] & castleMask[to]
    if (this.castle !== pos.castle) {
      this.hash(castleKey + pos.castle)
      this.hash(castleKey + this.castle)
    }
    this.fullmove += pos.side
    const k = this.kingSquare(pos.side)
    if (pos.check === 0 && pc % 6 !== king && flag !== enPassant) {
      const rays = from < 32 ? rookLo[k] | bishopLo[k] : rookHi[k] | bishopHi[k]
      if (!(rays & (1 << from))) return true
    }
    return !this.attacked(k, this.side)
  }

  kingSquare(side: number) {
    const pc = side * 6 + king
    return this.lo[pc] ? first(this.lo[pc]) : 32 + first(this.hi[pc])
  }

  inCheck() {
    if (this.check < 0) this.check = this.attacked(this.kingSquare(this.side), this.side ^ 1) ? 1 : 0
    return this.check === 1
  }

  attacks(type: number, sq: number) {
    if (type < bishop || type > queen) {
      const index = type * 64 + sq
      this.attackLo = jumpLo[index]
      this.attackHi = jumpHi[index]
      return
    }
    const lo = this.lo[12] | this.lo[13], hi = this.hi[12] | this.hi[13]
    let a = 0, b = 0
    if (type !== rook) {
      const left = diagonal((128 + sq) * 256, lo, hi)
      const right = diagonal((192 + sq) * 256, lo, hi)
      a = rayLo[left] | rayLo[right]
      b = rayHi[left] | rayHi[right]
    }
    if (type !== bishop) {
      const rank = sq * 256 + (((sq < 32 ? lo : hi) >>> (sq & 24)) & 255)
      const file = (64 + sq) * 256 + column(lo, sq & 7) + (column(hi, sq & 7) << 4)
      a |= rayLo[rank] | rayLo[file]
      b |= rayHi[rank] | rayHi[file]
    }
    this.attackLo = a
    this.attackHi = b
  }

  attacked(sq: number, by: number) {
    const pc = by * 6, lo = this.lo, hi = this.hi
    const p = (6 - pc) * 64 + sq, n = knight * 64 + sq, k = king * 64 + sq
    if ((jumpLo[p] & lo[pc]) | (jumpHi[p] & hi[pc]) |
        (jumpLo[n] & lo[pc + knight]) | (jumpHi[n] & hi[pc + knight]) |
        (jumpLo[k] & lo[pc + king]) | (jumpHi[k] & hi[pc + king])) return true
    const qLo = lo[pc + queen], qHi = hi[pc + queen]
    const bLo = lo[pc + bishop] | qLo, bHi = hi[pc + bishop] | qHi
    if ((bishopLo[sq] & bLo) | (bishopHi[sq] & bHi)) {
      this.attacks(bishop, sq)
      if ((this.attackLo & bLo) | (this.attackHi & bHi)) return true
    }
    const rLo = lo[pc + rook] | qLo, rHi = hi[pc + rook] | qHi
    if (!((rookLo[sq] & rLo) | (rookHi[sq] & rHi))) return false
    this.attacks(rook, sq)
    return !!((this.attackLo & rLo) | (this.attackHi & rHi))
  }
}

class MoveList {
  moves = new Int32Array(256)
  scores = new Int32Array(256)
  size = 0

  addPawn(from: number, to: number) {
    if (to < 8 || to >= 56) {
      for (let promo = queen; promo >= knight; promo--) this.moves[this.size++] = encode(from, to, promo)
    } else {
      this.moves[this.size++] = encode(from, to)
    }
  }

  generate(pos: Position, capturesOnly = false) {
    this.size = 0
    const us = pos.side, them = us ^ 1, board = pos.board
    const up = us ? -8 : 8, base = us * 6
    const enemyLo = pos.lo[12 + them], enemyHi = pos.hi[12 + them]
    const targetsLo = capturesOnly ? enemyLo : ~pos.lo[12 + us]
    const targetsHi = capturesOnly ? enemyHi : ~pos.hi[12 + us]
    for (let half = 0; half < 2; half++) {
      let pawns = (half ? pos.hi : pos.lo)[base]
      if (capturesOnly && pos.ep === none) {
        // Proyectar los objetivos una fila atrás permite saltar de una vez
        // los peones sin captura. Se conservan todas las coronaciones.
        const enemies = half ? enemyHi : enemyLo
        const adjacent = us
          ? (enemies << 8) | (half ? enemyLo >>> 24 : 0)
          : (enemies >>> 8) | (half ? 0 : enemyHi << 24)
        const promotions = us ? (half ? 0 : 0xff00) : (half ? 0xff0000 : 0)
        pawns &= (adjacent << 1) | (adjacent >>> 1) | promotions
      }
      while (pawns) {
        const from = first(pawns) + half * 32, to = from + up
        pawns &= pawns - 1
        if (board[to] === empty && (!capturesOnly || to < 8 || to >= 56)) {
          this.addPawn(from, to)
          if (!capturesOnly && (from >> 3) === (us ? 6 : 1) && board[to + up] === empty) {
            this.moves[this.size++] = encode(from, to + up, 0, doublePush)
          }
        }
        const index = base * 64 + from
        const low = jumpLo[index], high = jumpHi[index]
        for (let b = low & enemyLo; b; b &= b - 1) this.addPawn(from, first(b))
        for (let b = high & enemyHi; b; b &= b - 1) this.addPawn(from, first(b) + 32)
        if (pos.ep !== none && ((pos.ep < 32 ? low : high) & (1 << pos.ep))) {
          this.moves[this.size++] = encode(from, pos.ep, 0, enPassant)
        }
      }
    }

    for (let type = knight; type <= king; type++) {
      let low = pos.lo[base + type], high = pos.hi[base + type]
      while (low | high) {
        const from = low ? first(low) : first(high) + 32
        if (low) low &= low - 1
        else high &= high - 1
        if (capturesOnly) {
          if (type === bishop && !((bishopLo[from] & enemyLo) | (bishopHi[from] & enemyHi))) continue
          if (type === rook && !((rookLo[from] & enemyLo) | (rookHi[from] & enemyHi))) continue
        }
        pos.attacks(type, from)
        for (let b = pos.attackLo & targetsLo; b; b &= b - 1) this.moves[this.size++] = encode(from, first(b))
        for (let b = pos.attackHi & targetsHi; b; b &= b - 1) this.moves[this.size++] = encode(from, 32 + first(b))
      }
    }
    const allowed = (pos.castle >> (us * 2)) & 3
    if (capturesOnly || !allowed) return
    const k = us ? 60 : 4
    if ((allowed & 1) && board[k + 1] === empty && board[k + 2] === empty &&
        !pos.attacked(k, them) && !pos.attacked(k + 1, them)) {
      this.moves[this.size++] = encode(k, k + 2, 0, castle)
    }
    if ((allowed & 2) && board[k - 1] === empty && board[k - 2] === empty && board[k - 3] === empty &&
        !pos.attacked(k, them) && !pos.attacked(k - 1, them)) {
      this.moves[this.size++] = encode(k, k - 2, 0, castle)
    }
  }

  // El intercambio, incluso con empates posteriores, sigue el orden de pick_next del nativo.
  pick(i: number) {
    let best = i
    for (let j = i + 1; j < this.size; j++) {
      if (this.scores[j] > this.scores[best]) best = j
    }
    const m = this.moves[best]
    this.moves[best] = this.moves[i]
    this.moves[i] = m
    this.scores[best] = this.scores[i]
    return m
  }
}

function legalMoves(pos: Position) {
  const list = new MoveList(), next = new Position()
  list.generate(pos)
  const result: number[] = []
  for (let i = 0; i < list.size; i++) {
    if (next.make(pos, list.moves[i])) result.push(list.moves[i])
  }
  return result
}

function parseFen(fen: string) {
  const pos = new Position()
  const invalid = new Error('FEN inválida')
  const fields = fen.trim().split(/\s+/)
  if (fields.length !== 6) throw invalid
  const [placement, side, castling, ep, halfmove, fullmove] = fields
  const ranks = placement.split('/')
  if (ranks.length !== 8 || !/^[wb]$/.test(side) || !/^(-|K?Q?k?q?)$/.test(castling)) throw invalid
  if (!/^\d+$/.test(halfmove) || !/^\d+$/.test(fullmove)) throw invalid
  pos.side = side === 'w' ? 0 : 1
  pos.halfmove = Number(halfmove)
  pos.fullmove = Number(fullmove)
  if (!Number.isSafeInteger(pos.halfmove) || !Number.isSafeInteger(pos.fullmove) || !pos.fullmove) throw invalid

  const counts = new Uint8Array(12)
  for (let rank = 0; rank < 8; rank++) {
    let file = 0
    const row = ranks[7 - rank]
    if (/\d\d/.test(row)) throw invalid
    for (const char of row) {
      if (/[1-8]/.test(char)) file += Number(char)
      else {
        const pc = symbols.indexOf(char)
        if (file >= 8 || pc < 0 || (pc % 6 === pawn && (rank === 0 || rank === 7))) throw invalid
        counts[pc]++
        pos.setPiece(pc, rank * 8 + file++, true)
      }
    }
    if (file !== 8) throw invalid
  }
  for (const base of [0, 6]) {
    const total = counts.slice(base, base + 6).reduce((a, b) => a + b)
    if (total > 16 || counts[base] > 8 || counts[base + king] !== 1) throw invalid
  }
  for (let i = 0; i < 4; i++) {
    if (!castling.includes(rights[i])) continue
    const base = i < 2 ? 0 : 6, home = i < 2 ? 0 : 56
    if (pos.board[home + 4] !== base + king || pos.board[home + (i & 1 ? 0 : 7)] !== base + rook) throw invalid
    pos.castle |= 1 << i
  }
  pos.hash(castleKey + pos.castle)
  if (ep !== '-') {
    if (!/^[a-h][36]$/.test(ep) || ep[1] !== (pos.side ? '3' : '6')) throw invalid
    const up = pos.side ? -8 : 8
    pos.ep = files.indexOf(ep[0]) + (pos.side ? 16 : 40)
    if (pos.board[pos.ep] !== empty || pos.board[pos.ep + up] !== empty ||
        pos.board[pos.ep - up] !== (pos.side ^ 1) * 6) throw invalid
    pos.hash(epKey + (pos.ep & 7))
  }
  if (pos.side) pos.hash(sideKey)
  if (pos.attacked(pos.kingSquare(pos.side ^ 1), pos.side)) throw invalid
  return pos
}

function toFen(pos: Position) {
  const ranks: string[] = []
  for (let rank = 7; rank >= 0; rank--) {
    let row = '', gap = 0
    for (let file = 0; file < 8; file++) {
      const pc = pos.board[rank * 8 + file]
      if (pc === empty) gap++
      else {
        if (gap) row += gap
        gap = 0
        row += symbols[pc]
      }
    }
    ranks.push(gap ? row + gap : row)
  }
  const castling = [...rights].filter((_, i) => pos.castle & (1 << i)).join('')
  return [ranks.join('/'), pos.side ? 'b' : 'w', castling || '-', pos.ep === none ? '-' : square(pos.ep),
    pos.halfmove, pos.fullmove].join(' ')
}

function describe(pos: Position, m: number, legal: number[], next: Position): Move {
  const from = m & 63, to = target(m), promo = promotion(m), flag = m >> 15
  const piece = pos.board[from], type = piece % 6
  const captured = pos.board[flag === enPassant ? to ^ 8 : to]
  let san = ''
  if (flag === castle) san = to > from ? 'O-O' : 'O-O-O'
  else {
    if (type === pawn) {
      if (captured !== empty) san += files[from & 7]
    } else {
      san += symbols[type]
      let ambiguous = false, sameFile = false, sameRank = false
      for (const other of legal) {
        const origin = other & 63
        if (origin === from || target(other) !== to || pos.board[origin] !== piece) continue
        ambiguous = true
        if ((origin & 7) === (from & 7)) sameFile = true
        if ((origin >> 3) === (from >> 3)) sameRank = true
      }
      if (ambiguous) {
        if (!sameFile || sameRank) san += files[from & 7]
        if (sameFile) san += (from >> 3) + 1
      }
    }
    if (captured !== empty) san += 'x'
    san += square(to)
    if (promo) san += '=' + symbols[promo]
  }
  if (next.inCheck()) san += legalMoves(next).length ? '+' : '#'
  return { from, to, piece, captured, promo, flag, san, uci: uci(m) }
}

function insufficient(pos: Position) {
  if (pos.count > 4) return false
  let minor = empty, color = -1
  for (let sq = 0; sq < 64; sq++) {
    const pc = pos.board[sq]
    if (pc === empty || pc % 6 === king) continue
    if (pc % 6 !== knight && pc % 6 !== bishop) return false
    const shade = (sq ^ (sq >> 3)) & 1
    if (minor !== empty) {
      return minor % 6 === bishop && pc % 6 === bishop && minor !== pc && color === shade
    }
    minor = pc
    color = shade
  }
  return true
}

// Para reclamar tablas solo importa el paso si permite una captura legal.
// La búsqueda conserva la clave original de ceviCHESS incluso cuando no la permite.
function repetitionKey(pos: Position) {
  const ignore = pos.ep !== none && !legalMoves(pos).some(m => (m >> 15) === enPassant)
  const index = epKey + (pos.ep & 7)
  return [pos.keyLo ^ (ignore ? zobristLo[index] : 0), pos.keyHi ^ (ignore ? zobristHi[index] : 0)]
}

class ChessGame implements Game {
  positions: Position[]
  history: Move[] = []

  constructor(fen: string) {
    this.positions = [parseFen(fen)]
  }

  get current() {
    return this.positions[this.positions.length - 1]
  }

  get turn() {
    return this.current.side
  }

  board() {
    return this.current.board.slice()
  }

  moves() {
    const pos = this.current, next = new Position()
    const legal = legalMoves(pos)
    return legal.map(m => {
      next.make(pos, m)
      return describe(pos, m, legal, next)
    })
  }

  play(text: string) {
    const pos = this.current, legal = legalMoves(pos)
    const m = legal.find(move => uci(move) === text)
    if (!m) return null
    const next = new Position()
    next.make(pos, m)
    const move = describe(pos, m, legal, next)
    this.positions.push(next)
    this.history.push(move)
    return move
  }

  undo() {
    if (!this.history.length) return null
    this.positions.pop()
    return this.history.pop()!
  }

  state(): State {
    const pos = this.current, check = pos.inCheck()
    if (!legalMoves(pos).length) return check ? 'checkmate' : 'stalemate'
    if (insufficient(pos)) return 'material'
    if (pos.halfmove >= 100) return 'fifty'
    const n = this.positions.length - 1
    if (n >= 8 && pos.halfmove >= 8) {
      const [lo, hi] = repetitionKey(pos)
      let matches = 1
      for (let i = n - 4; i >= 0 && i >= n - pos.halfmove; i -= 2) {
        const [a, b] = repetitionKey(this.positions[i])
        if (lo === a && hi === b && ++matches === 3) return 'repetition'
      }
    }
    return check ? 'check' : 'playing'
  }

  fen() {
    return toFen(this.current)
  }
}

export function game(fen = start): Game {
  return new ChessGame(fen)
}

function positionsOf(g: Game) {
  return g instanceof ChessGame ? g.positions : [parseFen(g.fen())]
}

export function perft(g: Game, depth: number): number {
  if (depth <= 0) return 1
  const positions = positionsOf(g)
  const lists = Array.from({ length: depth }, () => new MoveList())
  const children = Array.from({ length: depth }, () => new Position())
  function visit(pos: Position, ply: number): number {
    const list = lists[ply], next = children[ply]
    list.generate(pos)
    let nodes = 0
    for (let i = 0; i < list.size; i++) {
      if (next.make(pos, list.moves[i])) nodes += ply + 1 === depth ? 1 : visit(next, ply + 1)
    }
    return nodes
  }
  return visit(positions[positions.length - 1], 0)
}

const upper = 1, lower = 2, exact = 3
const capacity = 1 << 19
const nativeMask = (1 << 24) - 1

// El nativo indexa 256 MiB con 24 bits. Encadenar los índices ocupados conserva
// sus colisiones sin tener que reservar los 16 millones de entradas.
class Transpositions {
  head = new Int32Array(capacity)
  next = new Int32Array(capacity)
  lo = new Int32Array(capacity)
  hi = new Int32Array(capacity)
  move = new Int32Array(capacity)
  score = new Int16Array(capacity)
  depth = new Uint8Array(capacity)
  bound = new Uint8Array(capacity)
  used = 0

  clear() {
    this.head.fill(-1)
    this.used = 0
  }

  find(lo: number) {
    let i = this.head[lo & (capacity - 1)]
    while (i !== -1 && ((this.lo[i] ^ lo) & nativeMask)) i = this.next[i]
    return i
  }

  store(lo: number, hi: number, move: number, score: number, depth: number, bound: number) {
    let i = this.find(lo)
    if (i === -1) {
      const bucket = lo & (capacity - 1)
      i = this.used++ & (capacity - 1)
      if (this.used > capacity) {
        const old = this.lo[i] & (capacity - 1)
        let prev = this.head[old]
        if (prev === i) this.head[old] = this.next[i]
        else {
          while (this.next[prev] !== i) prev = this.next[prev]
          this.next[prev] = this.next[i]
        }
      }
      this.next[i] = this.head[bucket]
      this.head[bucket] = i
    } else if (this.lo[i] === lo && this.hi[i] === hi) {
      if (depth < this.depth[i] && bound !== exact) return
      if (!move) move = this.move[i]
    }
    this.lo[i] = lo
    this.hi[i] = hi
    this.move[i] = move
    this.score[i] = score
    this.depth[i] = depth
    this.bound[i] = bound
  }
}

const tt = new Transpositions()
const values = [100, 320, 330, 500, 900, 20000]
const reductions = new Uint8Array(64 * 64)
for (let d = 1; d < 64; d++) {
  for (let m = 1; m < 64; m++) reductions[d * 64 + m] = 0.75 + Math.log(d) * Math.log(m) / 2.25
}

const levels = [
  { elo: 800, depth: 4, nodes: 2800, temperature: 110, choices: 3, maxLoss: 150 },
  { elo: 1000, depth: 4, nodes: 3500, temperature: 95, choices: 3, maxLoss: 150 },
  { elo: 1500, depth: 6, nodes: 15000, temperature: 55, choices: 3, maxLoss: 90 },
  { elo: 2000, depth: 8, nodes: 60000, temperature: 25, choices: 2, maxLoss: 50 },
  { elo: 2500, depth: 11, nodes: 200000, temperature: 10, choices: 2, maxLoss: 25 },
  { elo: 2800, depth: 16, nodes: 400000, temperature: 8, choices: 2, maxLoss: 20 }
]

function profile(elo = 0) {
  if (!elo) return { elo: 0, depth: maxPly - 1, nodes: 0, temperature: 0, choices: 1, maxLoss: 0 }
  let low = levels[0]
  for (const high of levels) {
    if (elo <= low.elo) return low
    if (elo < high.elo) {
      const t = (elo - low.elo) / (high.elo - low.elo)
      const blend = (field: keyof typeof low) => Math.round(low[field] + t * (high[field] - low[field]))
      return {
        elo, depth: blend('depth'), nodes: blend('nodes'), temperature: blend('temperature'),
        choices: blend('choices'), maxLoss: blend('maxLoss')
      }
    }
    low = high
  }
  return low
}

interface Line {
  score: number
  pv: number[]
}

function selectLine(lines: Line[], strength: ReturnType<typeof profile>, random: () => number) {
  const top = lines[0]
  if (!strength.elo || lines.length < 2 || Math.abs(top.score) > mateBound) return top
  const weights: number[] = []
  let total = 0
  for (const line of lines) {
    const loss = top.score - line.score
    if (loss >= strength.maxLoss || line.score < -mateBound) break
    total += Math.exp(-loss / strength.temperature)
    weights.push(total)
  }
  const draw = random() * total
  for (let i = 0; i < weights.length; i++) if (draw < weights[i]) return lines[i]
  return lines[weights.length - 1]
}

function mateDistance(score: number) {
  if (score > mateBound) return ((mateScore - score + 1) / 2) | 0
  if (score < -mateBound) return (-(mateScore + score) / 2) | 0
  return null
}

function relativeScore(score: number, ply: number) {
  return score > mateBound ? score + ply : score < -mateBound ? score - ply : score
}

class Frame {
  list = new MoveList()
  quiets = new Int32Array(256)
  pv = new Int32Array(maxPly + 1)
  length = 0
  killer1 = 0
  killer2 = 0
}

class Search {
  start = performance.now()
  nodes = 0
  searchNodes = 0
  nodeLimit: number
  timeLimit: number
  stopped = false
  exhausted = false
  rootDepth = 0
  excluded: number[] = []
  history = new Int32Array(2 * 64 * 64)
  frames = Array.from({ length: maxPly + 1 }, () => new Frame())
  path: Position[]
  root: number

  constructor(positions: Position[], nodes: number, movetime = 0) {
    this.nodeLimit = nodes
    this.timeLimit = movetime > 0 ? Math.max(1, movetime - 10) : 0
    this.root = positions.length - 1
    this.path = positions.slice()
    this.path[this.root] = Object.assign(new Position(), positions[this.root])
    // SEE puede seguir recapturando más allá de la última fila de la búsqueda.
    for (let i = 0; i < maxPly + 32; i++) this.path.push(new Position())
  }

  elapsed() {
    return Math.floor(performance.now() - this.start)
  }

  enter() {
    if ((++this.nodes & 511) === 0 && this.timeLimit && this.rootDepth > 1 && this.elapsed() >= this.timeLimit) {
      this.stopped = true
    }
    return !this.stopped
  }

  repeated(pos: Position, ply: number) {
    if (pos.halfmove < 4) return false
    const n = this.root + ply
    for (let i = n - 4; i >= 0 && i >= n - pos.halfmove; i -= 2) {
      if (this.path[i].keyLo === pos.keyLo && this.path[i].keyHi === pos.keyHi) return true
    }
    return false
  }

  update(side: number, m: number, bonus: number) {
    const index = side * 4096 + (m & 4095)
    const h = this.history[index]
    this.history[index] += bonus - Math.trunc(h * Math.abs(bonus) / 16384)
  }

  order(pos: Position, frame: Frame, ttMove: number) {
    const list = frame.list
    const table = pos.count > 12 ? mg : eg
    for (let i = 0; i < list.size; i++) {
      const m = list.moves[i], to = target(m), from = m & 63
      const victim = pos.board[to], pc = pos.board[from]
      let score
      if (m === ttMove) score = 2000000
      else if (victim !== empty || (m >> 15) === enPassant) {
        const captured = victim === empty ? pawn : victim % 6
        score = 1000000 + 10 * captured - pc % 6
      } else if (promotion(m)) score = 900000 + promotion(m)
      else if (m === frame.killer1) score = 800000
      else if (m === frame.killer2) score = 790000
      else {
        score = this.history[pos.side * 4096 + (m & 4095)]
        if (this.nodeLimit) score += table[pc * 64 + to] - table[pc * 64 + from]
      }
      list.scores[i] = score
    }
  }

  exchange(pos: Position, to: number, ply: number): number {
    const next = this.path[this.root + ply + 1]
    for (let type = pawn; type <= king; type++) {
      const pc = pos.side * 6 + type
      if (!(pos.lo[pc] | pos.hi[pc])) continue
      if (type === bishop && !((bishopLo[to] & pos.lo[pc]) | (bishopHi[to] & pos.hi[pc]))) continue
      if (type === rook && !((rookLo[to] & pos.lo[pc]) | (rookHi[to] & pos.hi[pc]))) continue
      pos.attacks(type === pawn ? (pos.side ^ 1) * 6 : type, to)
      for (let half = 0; half < 2; half++) {
        let attackers = half ? pos.attackHi & pos.hi[pc] : pos.attackLo & pos.lo[pc]
        while (attackers) {
          const from = first(attackers) + half * 32
          attackers &= attackers - 1
          const promote = type === pawn && (to < 8 || to >= 56)
          if (!next.make(pos, encode(from, to, promote ? queen : 0))) continue
          let gain = values[pos.board[to] % 6]
          if (promote) gain += values[queen] - values[pawn]
          if (type !== king) gain -= this.exchange(next, to, ply + 1)
          return Math.max(0, gain)
        }
      }
    }
    return 0
  }

  hasLegal(pos: Position, ply: number) {
    // En quietud basta un avance legal para descartar el ahogado. Un peón que
    // avanza por la columna de su rey sigue bloqueando los ataques verticales.
    if (pos.check === 0) {
      const k = pos.kingSquare(pos.side), pc = pos.side * 6
      const low = pos.lo[pc] & ~(bishopLo[k] | rayLo[k * 256])
      const high = pos.hi[pc] & ~(bishopHi[k] | rayHi[k * 256])
      const freeLo = ~(pos.lo[12] | pos.lo[13]), freeHi = ~(pos.hi[12] | pos.hi[13])
      if (pos.side) {
        if ((low & (freeLo << 8)) | (high & ((freeHi << 8) | (freeLo >>> 24)))) return true
      } else {
        if ((high & (freeHi >>> 8)) | (low & ((freeLo >>> 8) | (freeHi << 24)))) return true
      }
    }
    const list = this.frames[ply].list, next = this.path[this.root + ply + 1]
    list.generate(pos)
    for (let i = 0; i < list.size; i++) if (next.make(pos, list.moves[i])) return true
    return false
  }

  quiescence(pos: Position, alpha: number, beta: number, ply: number): number {
    if (!this.enter()) return 0
    const check = pos.inCheck()
    if (ply >= maxPly || pos.halfmove >= 100 || this.repeated(pos, ply)) {
      return check && !this.hasLegal(pos, ply) ? -mateScore + ply : 0
    }

    let best = -inf
    if (!check) {
      best = pos.evaluate()
      if (best >= beta) return this.hasLegal(pos, ply) ? beta : 0
      alpha = Math.max(alpha, best)
    }

    const frame = this.frames[ply], list = frame.list, next = this.path[this.root + ply + 1]
    list.generate(pos, !check)
    if (list.size > 1) this.order(pos, frame, 0)
    let legal = false
    for (let i = 0; i < list.size; i++) {
      const m = list.pick(i)
      if (!next.make(pos, m)) continue
      legal = true
      if (!check && !promotion(m)) {
        const to = target(m)
        const victim = (m >> 15) === enPassant ? pawn : pos.board[to] % 6
        // Sin coronación, una recaptura nunca gana más que el valor del atacante.
        const canLose = to < 8 || to >= 56 || values[pos.board[m & 63] % 6] > values[victim]
        if (canLose && !next.inCheck() && values[victim] < this.exchange(next, to, ply + 1)) continue
      }
      const score = -this.quiescence(next, -beta, -alpha, ply + 1)
      if (this.stopped) return 0
      best = Math.max(best, score)
      alpha = Math.max(alpha, best)
      if (alpha >= beta) break
    }
    if (!legal && check) return -mateScore + ply
    if (!legal && !this.hasLegal(pos, ply)) return 0
    return best
  }

  negamax(pos: Position, alpha: number, beta: number, depth: number, ply: number, allowNull: boolean): number {
    const frame = this.frames[ply]
    frame.length = 0
    // La cuota de fuerza no interrumpe las capturas ni las cuatro primeras iteraciones.
    if (this.nodeLimit && this.rootDepth > 4 && this.searchNodes >= this.nodeLimit) {
      this.exhausted = true
      return this.quiescence(pos, alpha, beta, ply)
    }
    if (depth <= 0 || ply >= maxPly) return this.quiescence(pos, alpha, beta, ply)
    if (!this.enter()) return 0
    this.searchNodes++
    const check = pos.inCheck(), pvNode = beta - alpha > 1
    if (ply > 0 && (pos.halfmove >= 100 || this.repeated(pos, ply))) {
      return check && !this.hasLegal(pos, ply) ? -mateScore + ply : 0
    }
    if (check) depth++

    const lo = this.nodeLimit ? ~pos.keyLo : pos.keyLo
    const hi = this.nodeLimit ? ~pos.keyHi : pos.keyHi
    const slot = tt.find(lo)
    let ttMove = 0
    if (slot !== -1 && tt.lo[slot] === lo && tt.hi[slot] === hi) {
      ttMove = tt.move[slot]
      if (!pvNode && tt.depth[slot] >= depth) {
        const score = relativeScore(tt.score[slot], -ply)
        const bound = tt.bound[slot]
        if (bound === exact || (bound === lower && score >= beta) || (bound === upper && score <= alpha)) return score
      }
    }

    const us = pos.side, next = this.path[this.root + ply + 1]
    // Evita dar por bueno un pase en finales de peones con zugzwang.
    if (allowNull && !pvNode && !check && depth >= 3 && pos.evaluate() >= beta) {
      const base = 6 * us
      const pieces = (pos.lo[12 + us] & ~(pos.lo[base] | pos.lo[base + king])) |
        (pos.hi[12 + us] & ~(pos.hi[base] | pos.hi[base + king]))
      if (pieces) {
        const reduced = depth - 4 - (depth >> 2)
        next.pass(pos)
        let score = -this.negamax(next, -beta, 1 - beta, reduced, ply + 1, false)
        if (this.stopped || this.exhausted) return 0
        if (score >= beta) {
          if (score > mateBound) score = beta
          if (depth < 8) return score
          const verified = this.negamax(pos, beta - 1, beta, reduced, ply, false)
          if (this.stopped || this.exhausted) return 0
          if (verified >= beta) return score
        }
      }
    }

    const list = frame.list, original = alpha
    list.generate(pos)
    this.order(pos, frame, ttMove)
    let best = -inf, bestMove = 0, legal = 0, quietCount = 0
    for (let i = 0; i < list.size; i++) {
      const m = list.pick(i)
      if (!ply && this.excluded.includes(m)) continue
      if (!next.make(pos, m)) continue
      const quiet = pos.board[target(m)] === empty && (m >> 15) !== enPassant && !promotion(m)
      let score
      if (++legal === 1) {
        score = -this.negamax(next, -beta, -alpha, depth - 1, ply + 1, true)
      } else {
        let reduction = 0
        if (depth >= 3 && this.rootDepth > 4 && quiet && !check && !next.inCheck()) {
          reduction = reductions[Math.min(depth, 63) * 64 + Math.min(legal, 63)]
          if (pvNode) reduction--
          if (m === frame.killer1 || m === frame.killer2) reduction--
          reduction = Math.max(0, Math.min(reduction, depth - 2))
        }
        score = -this.negamax(next, -alpha - 1, -alpha, depth - 1 - reduction, ply + 1, true)
        if (!this.stopped && !this.exhausted && score > alpha && reduction > 0) {
          score = -this.negamax(next, -alpha - 1, -alpha, depth - 1, ply + 1, true)
        }
        if (!this.stopped && !this.exhausted && score > alpha && score < beta) {
          score = -this.negamax(next, -beta, -alpha, depth - 1, ply + 1, true)
        }
      }
      if (this.stopped || this.exhausted) return 0

      if (score > best) {
        best = score
        bestMove = m
        if (score > alpha) {
          alpha = score
          const child = this.frames[ply + 1]
          frame.pv[0] = m
          for (let j = 0; j < child.length; j++) frame.pv[j + 1] = child.pv[j]
          frame.length = child.length + 1
          if (alpha >= beta) {
            if (quiet) {
              if (frame.killer1 !== m) {
                frame.killer2 = frame.killer1
                frame.killer1 = m
              }
              const bonus = Math.min(depth * depth, 1200)
              this.update(us, m, bonus)
              for (let j = 0; j < quietCount; j++) this.update(us, frame.quiets[j], -bonus)
            }
            break
          }
        }
      }
      if (quiet) frame.quiets[quietCount++] = m
    }
    if (!legal) return check ? -mateScore + ply : 0
    if (ply || !this.excluded.length) {
      const bound = best >= beta ? lower : best > original ? exact : upper
      tt.store(lo, hi, bestMove, relativeScore(best, ply), depth, bound)
    }
    return best
  }

  aspiration(pos: Position, previous: number) {
    let delta = 25
    let alpha = this.rootDepth >= 4 ? Math.max(previous - delta, -inf) : -inf
    let beta = this.rootDepth >= 4 ? Math.min(previous + delta, inf) : inf
    while (true) {
      const score = this.negamax(pos, alpha, beta, this.rootDepth, 0, false)
      if (this.stopped || this.exhausted || (score > alpha && score < beta)) return score
      if (score <= alpha) {
        beta = Math.trunc((alpha + beta) / 2)
        alpha = Math.max(score - delta, -inf)
      } else {
        beta = Math.min(score + delta, inf)
      }
      delta *= 2
    }
  }
}

export function think(g: Game, limits: Limits, report?: (info: Info) => void, random = Math.random): Info {
  const strength = profile(limits.elo)
  const maxDepth = limits.depth && limits.depth > 0
    ? Math.max(1, Math.min(limits.depth, strength.depth))
    : strength.depth
  tt.clear()
  const search = new Search(positionsOf(g), strength.nodes, limits.movetime)
  const pos = search.path[search.root], root = search.frames[0]
  const count = legalMoves(pos).length
  const numLines = Math.max(1, Math.min(strength.choices, count))
  const lines: Line[] = Array.from({ length: numLines }, () => ({ score: 0, pv: [] }))
  let result: Info
  for (let depth = 1; depth <= maxDepth; depth++) {
    search.rootDepth = depth
    search.excluded.length = 0
    for (const line of lines) {
      const score = search.aspiration(pos, line.score)
      if (search.stopped || search.exhausted) break
      line.score = score | 0
      line.pv = Array.from(root.pv.subarray(0, root.length))
      if (root.length) search.excluded.push(root.pv[0])
    }
    if (search.stopped || search.exhausted) break
    lines.sort((a, b) => b.score - a.score)
    const line = selectLine(lines, strength, random)
    const time = search.elapsed(), pv = line.pv.map(uci)
    result = {
      depth, score: line.score, mate: mateDistance(line.score), nodes: search.nodes,
      time, pv, best: pv[0] ?? '0000'
    }
    report?.(result)
    if (!count || (search.timeLimit && time >= search.timeLimit)) break
    if (strength.nodes && search.searchNodes >= strength.nodes && depth >= 4) break
  }
  return result!
}
