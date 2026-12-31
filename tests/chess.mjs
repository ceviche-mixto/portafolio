import assert from 'node:assert/strict'
import { game, perft, think } from '../src/lib/chess.ts'

const counts = [
  [undefined, 4, 197281],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 5, 674624],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 4, 422333],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379]
]
for (const [fen, depth, expected] of counts) {
  assert.equal(perft(game(fen), depth), expected, fen)
}

// ceviCHESS C++17 con PeSTO y el hash predeterminado, ucinewgame antes de cada FEN.
// Además del resultado, los nodos detectan cambios en el orden o en las podas.
const native = [
  ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 6, 'g1f3', 0, 23832],
  ['rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1', 5, 'b8c6', 0, 10454],
  ['rnbqkbnr/pp1ppppp/8/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2', 5, 'g8f6', -41, 6017],
  ['r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', 5, 'b5c6', 28, 6884],
  ['rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq c3 0 2', 5, 'd5c4', 27, 12094],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 4, 'd5e6', 6, 35729],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 5, 'c4c5', -429, 51416],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 4, 'd7c8q', 540, 10947],
  ['r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', 4, 'c3d5', 54, 10517],
  ['r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4', 5, 'b1c3', 13, 16949],
  ['r3k2r/ppp2ppp/2n5/3p4/3P4/2N5/PPP2PPP/R3K2R b KQkq - 4 10', 5, 'e8c8', 12, 8971],
  ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 5, 'a1a8', 1029, 7006],
  ['4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 12', 6, 'e1d2', 6, 1079],
  ['4k3/8/8/8/3Pp3/8/8/4K3 b - d3 0 18', 6, 'e8d7', 6, 1075],
  ['4r1k1/8/8/3pP3/8/8/8/4K3 w - d6 0 2', 6, 'e1d2', -591, 5742],
  ['7k/P7/8/8/8/8/6p1/4K3 w - - 0 45', 6, 'a7a8q', 997, 20343],
  ['4k3/8/8/5K2/8/8/1p6/2R5 b - - 0 51', 6, 'b2c1q', 974, 13298],
  ['8/2P5/2k5/8/8/8/8/4K3 w - - 0 1', 6, 'c7c8q', 984, 43845],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 7, 'b4f4', 41, 19411],
  ['8/8/4k3/8/3PK3/8/8/8 w - - 0 50', 7, 'd4d5', 160, 3093],
  ['8/2k5/7p/5K2/8/6P1/8/8 b - - 0 40', 7, 'c7d6', -83, 3297],
  ['8/8/3k4/4r3/4K3/8/5R2/8 w - - 2 33', 6, 'e4d4', 0, 15290],
  ['6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', 6, 'e1e8', 30999, 3296],
  ['4k3/8/8/8/1b6/8/3P4/4K2R w K - 1 7', 5, 'h1h7', 315, 2665],
  ['rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2', 5, 'd8h4', 30999, 1166],
  ['1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 w k - 0 17', 5, 'd1d8', 30999, 1147],
  ['6k1/5ppp/8/8/8/8/5PPP/4R1K1 b - - 1 1', 6, 'h7h6', -518, 15890],
  ['8/8/2k5/8/5K2/4P3/6B1/8 b - - 4 60', 7, 'c6c5', -453, 12229],
  ['7k/8/5K2/8/8/8/6Q1/8 b - - 0 1', 6, 'h8h7', -30998, 8106],
  ['7k/8/5K2/8/8/8/5Q2/8 b - - 0 1', 6, 'h8g8', -30996, 9974]
]
for (const [fen, depth, best, score, nodes] of native) {
  const info = think(game(fen), { depth })
  if (score < -30872) assert.equal(info.mate, -(31000 + score) / 2)
  assert.deepEqual([info.depth, info.best, info.score, info.nodes], [depth, best, score, nodes], fen)
}

const opera = game('1n2kb1r/p4ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 w k - 0 17')
const mate = think(opera, { depth: 4 })
assert.equal(mate.best, 'd1d8')
assert.equal(mate.mate, 1)
assert.equal(opera.play(mate.best).san, 'Rd8#')
assert.equal(opera.state(), 'checkmate')
assert.equal(think(opera, { depth: 4 }).best, '0000')

const castles = game('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
assert.equal(castles.play('e1g1').san, 'O-O')
assert.equal(castles.play('e8c8').san, 'O-O-O')
const knights = game('7k/8/8/8/8/1N6/8/1N3N1K w - - 0 1')
const san = new Map(knights.moves().map(m => [m.uci, m.san]))
assert.equal(san.get('f1d2'), 'Nfd2')
assert.equal(san.get('b3d2'), 'N3d2')
assert.equal(san.get('b1d2'), 'Nb1d2')
const pinned = game('4r2k/8/8/8/8/8/4N3/1N2K3 w - - 0 1')
assert.equal(pinned.play('b1c3').san, 'Nc3')
const promotion = game('7k/P7/8/8/8/8/8/4K3 w - - 0 1')
assert.equal(promotion.play('a7a8q').san, 'a8=Q+')
assert.equal(promotion.state(), 'check')

const long = game()
const sequence = [
  'e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6', 'e7d6', 'g1f3', 'g8f6',
  'f1e2', 'f8e7', 'e1g1', 'e8g8', 'a2a4', 'b7b5', 'a4b5', 'a6a5',
  'b5b6', 'h7h6', 'b6b7', 'g7g6', 'b7a8q', 'b8d7', 'd2d4', 'd6d5',
  'c2c4', 'd5c4', 'e2c4', 'd7b6', 'a8c6', 'c8d7'
]
const fens = []
for (const text of sequence) {
  fens.push(long.fen())
  assert.equal(long.play(text)?.uci, text, text)
}
assert.deepEqual(long.history[4], {
  from: 36, to: 43, piece: 0, captured: 6, promo: 0, flag: 1, uci: 'e5d6', san: 'exd6'
})
assert.equal(long.history[5].san, 'exd6')
assert.equal(long.history[10].flag, 2)
assert.equal(long.history[20].san, 'bxa8=Q')
for (let i = sequence.length - 1; i >= 0; i--) {
  assert.equal(long.undo().uci, sequence[i])
  assert.equal(long.fen(), fens[i])
}
assert.equal(long.undo(), null)
assert.equal(long.play('e2e5'), null)
assert.equal(long.fen(), fens[0])
assert.equal(long.history.length, 0)

assert.equal(game('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1').state(), 'stalemate')
const fifty = game('7k/8/8/8/8/8/R7/K7 w - - 99 51')
fifty.play('a2b2')
assert.equal(fifty.state(), 'fifty')
for (const row of ['K7', 'KB6', 'KN6', 'KB5b']) {
  assert.equal(game(`7k/8/8/8/8/8/8/${row} w - - 0 1`).state(), 'material')
}
assert.equal(game('7k/8/8/8/8/8/8/KB4b1 w - - 0 1').state(), 'playing')
assert.equal(game('7k/8/8/8/8/8/8/KNN5 w - - 0 1').state(), 'playing')
for (const invalid of [
  '', '8/8/8/8/8/8/8/8 w - - 0 1', '8/8/8/8/8/8/k7/K7 w - - 0 1',
  '7k/8/8/8/8/8/8/KP6 w - - 0 1', '7k/8/8/8/8/8/8/K7 w - d6 0 1',
  '7k/8/8/8/8/8/8/K7 w - - -1 1', '7k/8/8/8/8/8/8/K7 w - - 0 0'
]) assert.throws(() => game(invalid), Error)

const repetition = game()
const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
for (const m of cycle) repetition.play(m)
assert.equal(repetition.state(), 'playing')
const repeated = think(repetition, { depth: 6 })
assert.deepEqual([repeated.best, repeated.score, repeated.nodes], ['d2d4', 0, 21489])
for (const m of cycle) repetition.play(m)
assert.equal(repetition.state(), 'repetition')
repetition.undo()
assert.equal(repetition.state(), 'playing')

const limited = game()
limited.play('e2e4')
const before = [limited.fen(), limited.board(), structuredClone(limited.history)]
const reports = []
const choice = think(limited, { elo: 800 }, info => reports.push(info), () => 0.75)
assert.deepEqual(reports.map(info => info.depth), [1, 2, 3, 4])
assert.deepEqual(reports.at(-1), choice)
assert.ok(limited.moves().some(m => m.uci === choice.best))
assert.equal(choice.pv[0], choice.best)
assert.deepEqual([limited.fen(), limited.board(), limited.history], before)
assert.equal(think(game(), { elo: 800 }, undefined, () => 0).nodes, 4410)
