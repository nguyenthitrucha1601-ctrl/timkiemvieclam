import assert from 'node:assert/strict'

const base = process.env.API_BASE || 'http://localhost:8081/api'
const started = performance.now()
const durations = await Promise.all(Array.from({ length: 100 }, async () => {
  const requestStarted = performance.now()
  const response = await fetch(`${base}/jobs`)
  assert.equal(response.status, 200)
  const data = await response.json()
  assert.ok(Array.isArray(data.items))
  return performance.now() - requestStarted
}))
durations.sort((a,b)=>a-b)
console.log(`PASS: 100 concurrent local GET /jobs requests; total=${Math.round(performance.now()-started)}ms p95=${Math.round(durations[94])}ms`)
