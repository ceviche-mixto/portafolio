import { game, think, type Limits } from '../lib/chess.ts'

interface Request extends Limits {
  id: number | string
  fen: string
  moves: string[]
}

self.onmessage = ({ data }: MessageEvent<Request>) => {
  const { id, fen, moves, ...limits } = data
  const g = game(fen)
  for (const move of moves) {
    if (!g.play(move)) throw new Error(`Jugada ilegal: ${move}`)
  }
  const best = think(g, limits, info => self.postMessage({ id, type: 'info', ...info }))
  self.postMessage({ id, type: 'best', ...best })
}
