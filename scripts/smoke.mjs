import assert from 'node:assert/strict'

const base = process.env.API_BASE || 'http://localhost:8081/api'
const demoPassword = process.env.DEMO_PASSWORD
if (!demoPassword) throw new Error('Set DEMO_PASSWORD to the password used for demo seed.')

async function call(path, { method = 'GET', body, cookie, expect = 200 } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await response.json().catch(() => null)
  assert.equal(response.status, expect, `${method} ${path}: ${JSON.stringify(data)}`)
  return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}

const jobs = (await call('/jobs')).data
assert.ok(jobs.total >= 1)
const jobId = jobs.items[0].id
const detail = (await call(`/jobs/${jobId}`)).data
assert.equal(detail.id, jobId)
assert.ok((await call('/companies')).data.total >= 1)

const candidateEmail = `smoke-${Date.now()}@example.test`
const candidate = await call('/auth/register', { method: 'POST', body: { email: candidateEmail, password: 'StrongPass123!', fullName: 'Smoke Candidate', role: 'CANDIDATE' }, expect: 201 })
await call('/auth/login', { method: 'POST', body: { email: candidateEmail, password: 'wrong-password' }, expect: 401 })
assert.equal((await call('/auth/me', { cookie: candidate.cookie })).data.role, 'CANDIDATE')
await call('/employer/jobs', { cookie: candidate.cookie, expect: 403 })
await call('/candidate/resumes', { method: 'POST', cookie: candidate.cookie, body: { title: 'CV test', summary: 'Professional profile', skills: 'Testing', experience: '', education: '' } })
const resumes = (await call('/candidate/resumes', { cookie: candidate.cookie })).data
assert.equal(resumes.length, 1)
assert.equal((await call(`/resumes/${resumes[0].id}`, { cookie: candidate.cookie })).data.title, 'CV test')
await call(`/resumes/${resumes[0].id}`, { expect: 401 })
const file = new FormData()
file.append('file', new Blob(['%PDF-1.4\nDemo CV content\n'], { type: 'application/pdf' }), 'test.pdf')
const upload = await fetch(base + `/files/resumes/${resumes[0].id}`, { method: 'POST', headers: { cookie: candidate.cookie }, body: file })
assert.equal(upload.status, 200, await upload.text())
assert.equal((await fetch(base + `/files/resumes/${resumes[0].id}`, { headers: { cookie: candidate.cookie } })).status, 200)
const invalidFile = new FormData()
invalidFile.append('file', new Blob(['plain text'], { type: 'application/pdf' }), 'fake.pdf')
assert.equal((await fetch(base + `/files/resumes/${resumes[0].id}`, { method: 'POST', headers: { cookie: candidate.cookie }, body: invalidFile })).status, 400)
assert.equal((await fetch(base + '/candidate/resumes', { method: 'POST', headers: { cookie: candidate.cookie, origin: 'https://attacker.example', 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Blocked by origin' }) })).status, 403)
await call('/candidate/bookmarks/' + jobId, { method: 'POST', cookie: candidate.cookie })
assert.equal((await call('/candidate/bookmarks', { cookie: candidate.cookie })).data.length, 1)
await call('/candidate/applications', { method: 'POST', cookie: candidate.cookie, body: { jobId, resumeId: resumes[0].id, message: 'Hello' } })
await call('/candidate/applications', { method: 'POST', cookie: candidate.cookie, body: { jobId, resumeId: resumes[0].id }, expect: 409 })
const candidateApplications = (await call('/candidate/applications', { cookie: candidate.cookie })).data
assert.equal(candidateApplications[0].status, 'NEW')

const employer = await call('/auth/login', { method: 'POST', body: { email: 'hr@demo.local', password: demoPassword } })
assert.equal((await fetch(base + `/files/resumes/${resumes[0].id}`, { headers: { cookie: employer.cookie } })).status, 200)
const outsider = await call('/auth/register', { method: 'POST', body: { email: `outsider-${Date.now()}@example.test`, password: 'StrongPass123!', fullName: 'Other Employer', role: 'EMPLOYER', companyName: 'Other Company' }, expect: 201 })
assert.equal((await fetch(base + `/files/resumes/${resumes[0].id}`, { headers: { cookie: outsider.cookie } })).status, 403)
await call(`/resumes/${resumes[0].id}`, { cookie: outsider.cookie, expect: 403 })
assert.equal((await call(`/resumes/${resumes[0].id}`, { cookie: employer.cookie })).data.title, 'CV test')
const employerApplications = (await call('/employer/applications', { cookie: employer.cookie })).data
const application = employerApplications.find(item => item.email === candidateEmail)
assert.ok(application)
await call(`/employer/applications/${application.id}`, { method: 'PATCH', cookie: employer.cookie, body: { status: 'VIEWED' } })
await call(`/employer/applications/${application.id}`, { method: 'PATCH', cookie: employer.cookie, body: { status: 'INTERVIEW', interviewAt: '2027-01-10T09:00:00', interviewPlace: 'Online' } })
assert.equal((await call('/candidate/applications', { cookie: candidate.cookie })).data[0].status, 'INTERVIEW')
assert.ok((await call('/notifications', { cookie: candidate.cookie })).data.length > 0)

const admin = await call('/auth/login', { method: 'POST', body: { email: 'admin@demo.local', password: demoPassword } })
const overview = (await call('/admin/overview', { cookie: admin.cookie })).data
assert.ok(overview.jobs >= 1)
await call('/admin/users', { cookie: employer.cookie, expect: 403 })
await call(`/jobs/${jobId}/reports`, { method: 'POST', cookie: candidate.cookie, body: { reason: 'This is a smoke test report.' } })
const reports = (await call('/admin/reports', { cookie: admin.cookie })).data
const report = reports.find(item => item.reporter_email === candidateEmail)
assert.ok(report)
await call(`/admin/reports/${report.id}/review`, { method: 'PATCH', cookie: admin.cookie })
const forbiddenTerm = `smoke-${Date.now()}`
await call('/admin/blacklist', { method: 'POST', cookie: admin.cookie, body: { value: forbiddenTerm } })
const terms = (await call('/admin/blacklist', { cookie: admin.cookie })).data
const term = terms.find(item => item.term === forbiddenTerm)
assert.ok(term)
await call('/employer/jobs', { method: 'POST', cookie: employer.cookie, body: { title: `Role with ${forbiddenTerm}`, description: 'A valid job description', location: 'Ha Noi', category: 'IT', workType: 'ONSITE' }, expect: 400 })
await call(`/admin/blacklist/${term.id}`, { method: 'DELETE', cookie: admin.cookie })
const plans = (await call('/plans')).data
assert.ok(plans.items.length >= 2)
if (!plans.bankTransferAvailable) {
  const paidPlan = plans.items.find(plan => Number(plan.price) > 0)
  await call('/employer/orders', { method: 'POST', cookie: employer.cookie, body: { planId: paidPlan.id }, expect: 503 })
}
await call('/admin/plans', { cookie: employer.cookie, expect: 403 })
assert.ok((await call('/admin/email-templates', { cookie: admin.cookie })).data.length >= 2)
const articleTitle = `Smoke Article ${Date.now()}`
const articleInput = { title: articleTitle, excerpt: 'A test article', body: 'Full text of the test article.', published: false }
await call('/admin/articles', { method: 'POST', cookie: admin.cookie, body: articleInput })
const article = (await call('/admin/articles', { cookie: admin.cookie })).data.find(item => item.title === articleTitle)
assert.ok(article)
await call(`/articles/${article.id}`, { expect: 404 })
await call(`/admin/articles/${article.id}`, { method: 'PUT', cookie: admin.cookie, body: { ...articleInput, published: true } })
assert.equal((await call(`/articles/${article.id}`)).data.body, articleInput.body)
await call(`/admin/articles/${article.id}`, { method: 'DELETE', cookie: admin.cookie })
await call('/admin/banners', { method: 'POST', cookie: admin.cookie, body: { title: 'Invalid', subtitle: 'Invalid target', targetUrl: 'javascript:alert(1)', enabled: true }, expect: 400 })
const bannerTitle = `Smoke Banner ${Date.now()}`
await call('/admin/banners', { method: 'POST', cookie: admin.cookie, body: { title: bannerTitle, subtitle: 'Test banner', targetUrl: '/jobs', enabled: true } })
const banner = (await call('/banners')).data.find(item => item.title === bannerTitle)
assert.ok(banner)
await call(`/admin/banners/${banner.id}`, { method: 'DELETE', cookie: admin.cookie })
const profile = (await call('/auth/profile', { method: 'PATCH', cookie: candidate.cookie, body: { fullName: 'Updated Candidate' } })).data
assert.equal(profile.fullName, 'Updated Candidate')
const additionalSession = await call('/auth/login', { method: 'POST', body: { email: candidateEmail, password: 'StrongPass123!' } })
await call('/auth/password', { method: 'POST', cookie: candidate.cookie, body: { currentPassword: 'incorrect', newPassword: 'NewStrongPass456!' }, expect: 400 })
await call('/auth/password', { method: 'POST', cookie: candidate.cookie, body: { currentPassword: 'StrongPass123!', newPassword: 'NewStrongPass456!' } })
await call('/auth/me', { cookie: additionalSession.cookie, expect: 401 })
await call('/auth/login', { method: 'POST', body: { email: candidateEmail, password: 'StrongPass123!' }, expect: 401 })
await call('/auth/login', { method: 'POST', body: { email: candidateEmail, password: 'NewStrongPass456!' } })
assert.ok((await call('/notifications/count', { cookie: candidate.cookie })).data.unread > 0)
const notification = (await call('/notifications', { cookie: candidate.cookie })).data[0]
await call(`/notifications/${notification.id}/seen`, { method: 'PATCH', cookie: candidate.cookie })

console.log('PASS: job workflow, roles, CSRF, CV access, reports, blacklist, plans/payment disabled, content, templates, profile/password, session revocation, unread notifications')
