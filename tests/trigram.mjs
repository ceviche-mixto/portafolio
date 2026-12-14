import assert from 'node:assert/strict'
import { search } from '../src/lib/trigram.ts'

const names = ['María', 'Mario', 'Ana', 'Ana María']
assert.deepEqual(search(names, '  '), [])
assert.deepEqual(search(names, 'xyz'), [])
assert.equal(search(names, 'MARÍA')[0].score, 1)
assert.equal(search(['María'], 'Maria')[0].score, 3 / 9)
assert.equal(search(names, 'Mairo')[0].name, 'María')
assert.equal(search(names, 'Mariio')[0].name, 'Mario')
assert.equal(search(['Ana'], 'n')[0].score, 0)
assert.equal(search(['Ana Ana'], 'ana')[0].score, 1)
