import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

// Creates disposable test users, jobs, plans, and simulated payment records.
// Point only at the isolated SQL Server acceptance backend, with SMTP disabled
// and dummy BANK_NAME / BANK_ACCOUNT / BANK_OWNER configured on that backend.
// PowerShell: $env:API_BASE='http://localhost:8082/api'; $env:SQLSERVER_TEST='true'
// Supply DEMO_PASSWORD through the environment; never put it in the source.
const suppliedBase = process.env.API_BASE
if (!suppliedBase || process.env.SQLSERVER_TEST !== 'true') {
  throw new Error('Set API_BASE and SQLSERVER_TEST=true for an isolated test backend.')
}
const target = new URL(suppliedBase)
if (!['http:', 'https:'].includes(target.protocol)
    || !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname)
    || target.username || target.password || target.search || target.hash
    || target.pathname.replace(/\/$/, '') !== '/api') {
  throw new Error('API_BASE must be a loopback HTTP(S) URL ending in /api.')
}
const base = suppliedBase.replace(/\/$/, '')
const demoPassword = process.env.DEMO_PASSWORD
if (!demoPassword) throw new Error('Set DEMO_PASSWORD to the isolated backend demo password.')

let requests = 0
let assertions = 0
const groups = []
function check(condition, label) {
  assertions++
  assert.ok(condition, label)
}
async function call(path, { method = 'GET', body, cookie, expect = 200 } = {}) {
  requests++
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(cookie ? { cookie } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  })
  const data = await response.json().catch(() => null)
  // Do not log payloads or session headers: they can contain account data.
  check(response.status === expect, `${method} ${path}: expected HTTP ${expect}, received ${response.status}`)
  check(data !== null, `${method} ${path}: expected a JSON response`)
  return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}
async function phase(label, work) {
  const before = assertions
  await work()
  groups.push(label)
  console.log(`PASS: ${label} (${assertions - before} checks)`)
}
function utcMillis(value, label) {
  check(typeof value === 'string' && /(?:Z|\+00:00)$/.test(value), `${label} must identify UTC`)
  const millis = Date.parse(value)
  check(Number.isFinite(millis), `${label} must be a valid date`)
  return millis
}
function nearUtcNow(value, start, label) {
  const millis = utcMillis(value, label)
  check(millis >= start - 10000 && millis <= Date.now() + 10000, `${label} must match the current UTC clock`)
}

const run = randomUUID().replaceAll('-', '').slice(0, 12)
const password = 'AcceptancePass123!'
const maxAmount = 99999999999999
const title = `Kỹ sư kiểm thử SQL ${run}`
const location = `Địa điểm ${run}`
const category = `Công nghệ ${run}`
const jobInput = {
  title, description: 'Phát triển phần mềm, kiểm tra dữ liệu và phối hợp cùng đội ngũ kỹ thuật.',
  requirements: 'Có kỹ năng React và SQL Server.', benefits: 'Đào tạo và bảo hiểm đầy đủ.',
  location, category, workType: 'REMOTE', experience: '2 năm', salaryMin: 0, salaryMax: maxAmount,
}
const planInput = {
  name: `Ưu tiên kiểm thử ${run}`, description: 'Gói mô phỏng dành riêng cho kiểm thử SQL Server.',
  price: 490000, durationDays: 30, featured: true, enabled: true,
}
let admin, employer, candidate, jobId, companyId, resumeId, paidPlan, firstSubscription

async function ownJob() {
  const rows = (await call('/employer/jobs', { cookie: employer.cookie })).data
  const found = rows.find(item => Number(item.id) === jobId)
  check(Boolean(found), 'Created job belongs to the test employer')
  return found
}
async function visible(expected) {
  const search = (await call(`/jobs?keyword=${encodeURIComponent(title)}`)).data
  check(search.items.some(item => Number(item.id) === jobId) === expected, 'Job search respects lifecycle visibility')
  await call(`/jobs/${jobId}`, { expect: expected ? 200 : 404 })
  const company = (await call(`/companies/${companyId}`)).data
  check(company.jobs.some(item => Number(item.id) === jobId) === expected, 'Company detail respects lifecycle visibility')
  const filters = (await call('/filters')).data
  check(filters.locations.includes(location) === expected, 'Location filter respects lifecycle visibility')
  check(filters.categories.includes(category) === expected, 'Category filter respects lifecycle visibility')
  const bookmarks = (await call('/candidate/bookmarks', { cookie: candidate.cookie })).data
  check(bookmarks.some(item => Number(item.id) === jobId) === expected, 'Saved job respects lifecycle visibility')
  const recommendations = (await call('/candidate/recommendations', { cookie: candidate.cookie })).data
  check(recommendations.some(item => Number(item.id) === jobId) === expected, 'Recommendations respect lifecycle visibility')
}
async function audit(status, reason, expectedCount) {
  const started = Date.now()
  await call(`/admin/jobs/${jobId}/moderation`, {
    method: 'PATCH', cookie: admin.cookie, body: { status, reason },
  })
  const row = await ownJob()
  const history = (await call(`/admin/jobs/${jobId}/moderation-history`, { cookie: admin.cookie })).data
  check(history.length === expectedCount, 'Moderation writes one history row per transition')
  check(row.moderation_status === status && history[0].status === status, 'Current state matches moderation history')
  check(row.moderation_reason === reason && history[0].reason === reason, 'Moderation reason retains Vietnamese characters')
  check(row.moderated_at === history[0].created_at, 'Job and audit history store exactly the same moderation time')
  nearUtcNow(row.moderated_at, started, 'Moderation time')
  return history
}

try {
  await phase('registration, login and Vietnamese profiles', async () => {
    admin = await call('/auth/login', {
      method: 'POST', body: { email: 'admin@demo.local', password: demoPassword },
    })
    check(admin.data.role === 'ADMIN' && Boolean(admin.cookie), 'Demo admin login returns its role and a session')
    employer = await call('/auth/register', {
      method: 'POST', expect: 201, body: {
        email: `sql-employer-${run}@example.test`, password, fullName: 'Nhà tuyển dụng kiểm thử',
        role: 'EMPLOYER', companyName: `Công ty kiểm thử ${run}`,
      },
    })
    candidate = await call('/auth/register', {
      method: 'POST', expect: 201, body: {
        email: `sql-candidate-${run}@example.test`, password, fullName: 'Ứng viên kiểm thử', role: 'CANDIDATE',
      },
    })
    check(Boolean(employer.cookie) && Boolean(candidate.cookie), 'Registration creates both sessions')
    const me = (await call('/auth/me', { cookie: candidate.cookie })).data
    check(me.fullName === 'Ứng viên kiểm thử' && me.role === 'CANDIDATE', 'Vietnamese candidate profile survives SQL storage')
    const login = await call('/auth/login', {
      method: 'POST', body: { email: `sql-employer-${run}@example.test`, password },
    })
    check(login.data.id === employer.data.id, 'Registered employer can log in')
    await call('/admin/jobs', { cookie: candidate.cookie, expect: 403 })
    const company = (await call('/employer/company', { cookie: employer.cookie })).data
    companyId = Number(company.id)
    check(company.name === `Công ty kiểm thử ${run}`, 'Vietnamese company name survives SQL storage')
  })

  await phase('salary boundaries return 400 before SQL overflow', async () => {
    for (const patch of [
      { salaryMin: maxAmount + 1 }, { salaryMax: maxAmount + 1 },
      { salaryMin: 1.5 }, { salaryMax: 1.5 }, { salaryMin: -1 }, { salaryMin: 2, salaryMax: 1 },
    ]) {
      await call('/employer/jobs', { method: 'POST', cookie: employer.cookie, body: { ...jobInput, ...patch }, expect: 400 })
    }
    await call('/employer/jobs', { method: 'POST', cookie: employer.cookie, body: jobInput })
    const rows = (await call('/employer/jobs', { cookie: employer.cookie })).data
    check(rows.length === 1, 'Invalid job input did not create SQL records')
    jobId = Number(rows[0].id)
    const detail = (await call(`/jobs/${jobId}`)).data
    check(detail.title === title && detail.description === jobInput.description, 'Vietnamese job content survives SQL storage')
    check(Number(detail.salary_min) === 0 && Number(detail.salary_max) === maxAmount, 'Salary lower and upper boundaries persist exactly')
    await call(`/employer/jobs/${jobId}`, {
      method: 'PUT', cookie: employer.cookie, body: { ...jobInput, salaryMax: maxAmount + 1 }, expect: 400,
    })
    await call(`/employer/jobs/${jobId}`, {
      method: 'PUT', cookie: employer.cookie, body: { ...jobInput, salaryMin: 0.25 }, expect: 400,
    })
  })

  await phase('price and duration boundaries match SQL capacity', async () => {
    for (const price of [maxAmount + 1, 0.5, -1]) {
      await call('/admin/plans', { method: 'POST', cookie: admin.cookie, body: { ...planInput, price }, expect: 400 })
    }
    const boundary = { ...planInput, name: `Giới hạn kiểm thử ${run}`, price: maxAmount, durationDays: 365, enabled: false }
    await call('/admin/plans', { method: 'POST', cookie: admin.cookie, body: boundary })
    const plan = (await call('/admin/plans', { cookie: admin.cookie })).data.find(item => item.name === boundary.name)
    check(Boolean(plan) && Number(plan.price) === maxAmount && plan.duration_days === 365, 'Price and duration upper boundaries persist exactly')
    await call(`/admin/plans/${plan.id}`, { method: 'PUT', cookie: admin.cookie, body: { ...boundary, price: maxAmount + 1 }, expect: 400 })
    await call(`/admin/plans/${plan.id}`, { method: 'PUT', cookie: admin.cookie, body: { ...boundary, price: 1.5 }, expect: 400 })
  })

  await phase('simulated payment, UTC subscription and duplicate receipt protections', async () => {
    check((await call('/plans')).data.bankTransferAvailable === true, 'Isolated backend has dummy bank settings')
    await call('/admin/plans', { method: 'POST', cookie: admin.cookie, body: planInput })
    paidPlan = (await call('/admin/plans', { cookie: admin.cookie })).data.find(item => item.name === planInput.name)
    check(Boolean(paidPlan), 'Test plan exists')
    const order = (await call('/employer/orders', { method: 'POST', cookie: employer.cookie, body: { planId: paidPlan.id } })).data
    check(order.status === 'PENDING' && Number(order.amount) === planInput.price, 'Pending order stores its price snapshot')
    check(Number((await call(`/jobs/${jobId}`)).data.is_vip) === 0, 'Pending payment does not activate priority')
    await call('/admin/orders', { cookie: employer.cookie, expect: 403 })
    await call(`/admin/plans/${paidPlan.id}`, {
      method: 'PUT', cookie: admin.cookie, body: { ...planInput, price: 990000, durationDays: 90, featured: false },
    })
    const receipt = `TEST-RECEIPT-${run}`
    const started = Date.now()
    await call(`/admin/orders/${order.id}/confirm`, { method: 'PATCH', cookie: admin.cookie, body: { transactionReference: receipt } })
    let subscriptions = (await call('/employer/subscriptions', { cookie: employer.cookie })).data
    check(subscriptions.items.length === 1, 'Confirmation creates one subscription')
    firstSubscription = subscriptions.items[0]
    nearUtcNow(firstSubscription.starts_at, started, 'Subscription start')
    const duration = utcMillis(firstSubscription.ends_at, 'Subscription end') - utcMillis(firstSubscription.starts_at, 'Subscription start')
    check(duration === 30 * 86400000 && firstSubscription.status === 'ACTIVE', 'Subscription retains order duration and is active immediately')
    check(Number((await call(`/jobs/${jobId}`)).data.is_vip) === 1, 'Order snapshot retains featured priority after plan changes')
    check(subscriptions.orders.some(item => Number(item.id) === Number(order.id) && item.status === 'PAID' && Number(item.amount) === 490000), 'Confirmed order retains its original amount')
    const notices = (await call('/notifications', { cookie: employer.cookie })).data
    check(notices.some(item => item.title === 'Gói dịch vụ đã kích hoạt' && item.body.startsWith('Đã xác nhận chuyển khoản')), 'Activation notification retains Vietnamese title and body')
    await call(`/admin/orders/${order.id}/confirm`, { method: 'PATCH', cookie: admin.cookie, body: { transactionReference: receipt }, expect: 409 })
    await call(`/admin/orders/${order.id}/confirm`, { method: 'PATCH', cookie: admin.cookie, body: { transactionReference: `TEST-OTHER-${run}` }, expect: 409 })
    const second = (await call('/employer/orders', { method: 'POST', cookie: employer.cookie, body: { planId: paidPlan.id } })).data
    await call(`/admin/orders/${second.id}/confirm`, { method: 'PATCH', cookie: admin.cookie, body: { transactionReference: receipt.toLowerCase() }, expect: 409 })
    await call(`/employer/orders/${second.id}/cancel`, { method: 'PATCH', cookie: employer.cookie })
    await call(`/admin/orders/${second.id}/confirm`, { method: 'PATCH', cookie: admin.cookie, body: { transactionReference: `TEST-CANCELLED-${run}` }, expect: 409 })
    subscriptions = (await call('/employer/subscriptions', { cookie: employer.cookie })).data
    check(subscriptions.items.length === 1, 'Repeated, reused and cancelled confirmations do not create subscriptions')
    await call(`/admin/plans/${paidPlan.id}`, { method: 'PUT', cookie: admin.cookie, body: planInput })
    const renewal = (await call('/employer/orders', { method: 'POST', cookie: employer.cookie, body: { planId: paidPlan.id } })).data
    await call(`/admin/orders/${renewal.id}/confirm`, { method: 'PATCH', cookie: admin.cookie, body: { transactionReference: `TEST-RENEWAL-${run}` } })
    subscriptions = (await call('/employer/subscriptions', { cookie: employer.cookie })).data
    const next = subscriptions.items.find(item => item.id !== firstSubscription.id)
    check(subscriptions.items.length === 2 && next?.status === 'SCHEDULED', 'Renewal is scheduled behind the current subscription')
    check(next.starts_at === firstSubscription.ends_at, 'Renewal starts at the previous subscription end without overlap')
  })

  await phase('moderation audit UTC and blocking/unblocking lifecycle', async () => {
    await call('/candidate/resumes', { method: 'POST', cookie: candidate.cookie, body: {
      title: 'Hồ sơ kiểm thử', summary: 'Ứng viên phát triển phần mềm.', skills: 'React, SQL Server', experience: '', education: '',
    } })
    const resumes = (await call('/candidate/resumes', { cookie: candidate.cookie })).data
    check(resumes.length === 1 && resumes[0].title === 'Hồ sơ kiểm thử', 'Vietnamese resume survives SQL storage')
    resumeId = Number(resumes[0].id)
    await call(`/candidate/bookmarks/${jobId}`, { method: 'POST', cookie: candidate.cookie })
    await visible(true)
    const history = await audit('BLOCKED', 'Thông tin cần kiểm tra trước khi tuyển dụng.', 1)
    check((await ownJob()).status === 'OPEN', 'Moderation preserves the employer job status')
    await visible(false)
    await call('/candidate/applications', { method: 'POST', cookie: candidate.cookie, body: { jobId, resumeId }, expect: 404 })
    await call(`/candidate/bookmarks/${jobId}`, { method: 'POST', cookie: candidate.cookie, expect: 404 })
    await call(`/employer/jobs/${jobId}/status`, { method: 'PATCH', cookie: employer.cookie, body: { status: 'OPEN' }, expect: 409 })
    await call(`/admin/jobs/${jobId}/moderation`, { method: 'PATCH', cookie: admin.cookie, body: { status: 'BLOCKED', reason: 'Yêu cầu lặp lại.' } })
    const repeated = (await call(`/admin/jobs/${jobId}/moderation-history`, { cookie: admin.cookie })).data
    check(repeated.length === 1 && repeated[0].created_at === history[0].created_at, 'Repeated moderation preserves the single original audit event')
    await call(`/admin/users/${employer.data.id}/status`, { method: 'PATCH', cookie: admin.cookie, body: { value: 'LOCKED' } })
    await call('/auth/me', { cookie: employer.cookie, expect: 401 })
    await call('/auth/login', { method: 'POST', body: { email: `sql-employer-${run}@example.test`, password }, expect: 403 })
    await call(`/admin/users/${employer.data.id}/status`, { method: 'PATCH', cookie: admin.cookie, body: { value: 'ACTIVE' } })
    check((await ownJob()).moderation_status === 'BLOCKED', 'Unlocking the employer preserves the moderation block')
    await call(`/employer/jobs/${jobId}/status`, { method: 'PATCH', cookie: employer.cookie, body: { status: 'CLOSED' } })
    await audit('ALLOWED', 'Đã kiểm tra và sửa đầy đủ nội dung.', 2)
    check((await ownJob()).status === 'CLOSED', 'Unblocking does not reopen an employer-closed job')
    await visible(false)
    await call(`/employer/jobs/${jobId}/status`, { method: 'PATCH', cookie: employer.cookie, body: { status: 'OPEN' } })
    await visible(true)
    await call(`/admin/users/${employer.data.id}/status`, { method: 'PATCH', cookie: admin.cookie, body: { value: 'LOCKED' } })
    await visible(false)
    await call(`/admin/users/${employer.data.id}/status`, { method: 'PATCH', cookie: admin.cookie, body: { value: 'ACTIVE' } })
    await visible(true)
  })

  await phase('application notifications and preserved local interview time', async () => {
    await call('/candidate/applications', { method: 'POST', cookie: candidate.cookie, body: { jobId, resumeId, message: 'Mong được trao đổi về công việc.' } })
    await call('/candidate/applications', { method: 'POST', cookie: candidate.cookie, body: { jobId, resumeId }, expect: 409 })
    const notices = (await call('/notifications', { cookie: employer.cookie })).data
    check(notices.some(item => item.title === 'Ứng viên mới' && item.body === `Có ứng viên mới cho vị trí: ${title}`), 'New application notification retains Vietnamese title and body')
    const applications = (await call('/employer/applications', { cookie: employer.cookie })).data
    const application = applications.find(item => Number(item.job_id) === jobId)
    check(Boolean(application) && application.status === 'NEW', 'Employer sees the new application')
    await call(`/employer/applications/${application.id}`, { method: 'PATCH', cookie: employer.cookie, body: { status: 'VIEWED' } })
    const interviewAt = '2027-01-10T09:15:30'
    const interviewPlace = 'Phòng phỏng vấn trực tuyến'
    await call(`/employer/applications/${application.id}`, { method: 'PATCH', cookie: employer.cookie, body: { status: 'INTERVIEW', interviewAt, interviewPlace } })
    let saved = (await call('/candidate/applications', { cookie: candidate.cookie })).data.find(item => Number(item.job_id) === jobId)
    check(saved?.status === 'INTERVIEW' && saved.interview_at === interviewAt && saved.interview_place === interviewPlace, 'Interview time retains the entered local civil time and place')
    await call(`/employer/applications/${application.id}`, { method: 'PATCH', cookie: employer.cookie, body: { status: 'HIRED' } })
    saved = (await call('/candidate/applications', { cookie: candidate.cookie })).data.find(item => Number(item.job_id) === jobId)
    check(saved?.status === 'HIRED' && saved.interview_at === interviewAt && saved.interview_place === interviewPlace, 'Hiring preserves the saved interview schedule')
    const candidateNotices = (await call('/notifications', { cookie: candidate.cookie })).data
    check(candidateNotices.length === 3 && candidateNotices.every(item => item.title === 'Cập nhật ứng tuyển'), 'All status notifications retain the Vietnamese title')
    check(candidateNotices.some(item => item.body.includes('Hẹn phỏng vấn')) && candidateNotices.some(item => item.body.includes('Trúng tuyển')), 'Status notification bodies retain Vietnamese labels')
  })

  await phase('6000-character Vietnamese email template and restoration', async () => {
    const originals = (await call('/admin/email-templates', { cookie: admin.cookie })).data
    const original = originals.find(item => item.code === 'APPLICATION_NEW')
    check(Boolean(original), 'Demo application email template exists')
    const input = { code: original.code, subject: `Mẫu email kiểm thử tiếng Việt ${run}`, body: 'Ứ'.repeat(6000) }
    check(input.body.length === 6000, 'Template payload has exactly 6000 Vietnamese characters')
    try {
      await call('/admin/email-templates', { method: 'PUT', cookie: admin.cookie, body: input })
      let saved = (await call('/admin/email-templates', { cookie: admin.cookie })).data.find(item => item.code === original.code)
      check(saved?.subject === input.subject && saved.body === input.body, '6000-character Vietnamese template survives SQL storage exactly')
      await call('/admin/email-templates', { method: 'PUT', cookie: admin.cookie, body: { ...input, body: input.body + 'Ứ' }, expect: 400 })
      saved = (await call('/admin/email-templates', { cookie: admin.cookie })).data.find(item => item.code === original.code)
      check(saved?.body === input.body, 'Rejected 6001-character payload preserves the accepted template')
    } finally {
      await call('/admin/email-templates', { method: 'PUT', cookie: admin.cookie, body: original })
      const restored = (await call('/admin/email-templates', { cookie: admin.cookie })).data.find(item => item.code === original.code)
      check(restored?.subject === original.subject && restored.body === original.body, 'Original email template is restored after boundary testing')
    }
  })

  console.log(`PASS: SQL Server acceptance (${groups.length} workflows, ${requests} requests, ${assertions} checks)`)
} catch (error) {
  // Assertion messages are authored above and never contain response bodies.
  console.error(`FAIL: SQL Server acceptance after ${groups.length} workflows, ${requests} requests, ${assertions} checks: ${error.message}`)
  process.exitCode = 1
}
