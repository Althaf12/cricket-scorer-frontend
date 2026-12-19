/** The scoring rules exist here and in the backend. Both must be tested against the same cases. */
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url))
const theirs = path('../../../Backend/cricket-scorer-backend/src/test/resources/scoring-fixtures/fixtures.json')
if (!existsSync(theirs)) {
  console.log('Backend repository is not next to this one, nothing to compare')
} else if (JSON.stringify(JSON.parse(readFileSync(theirs, 'utf8'))) !== JSON.stringify(JSON.parse(readFileSync(path('../src/engine/fixtures/fixtures.json'), 'utf8')))) {
  console.error('fixtures.json differs between frontend and backend. Copy the newer one over the other.')
  process.exit(1)
} else console.log('Scoring fixtures match the backend')
