import assert from "node:assert/strict";

// Read-only against the real database. Login/logout only change server memory.
const base = process.env.API_BASE || "http://localhost:8081/api";
let requests = 0;
async function call(path, { cookie, method = "GET", body, expected = 200 } = {}) {
  const response = await fetch(`${base}${path}`, { method, headers: { ...(cookie ? { Cookie: cookie } : {}), ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  requests++;
  assert.equal(response.status, expected, `${method} ${path}: ${response.status}`);
  const payload = await response.json();
  assert.deepEqual(Object.keys(payload).sort(), ["data", "errorCode", "message", "success"]);
  assert.equal(payload.success, expected < 400);
  assert.equal(typeof payload.message, "string");
  if (expected < 400) assert.equal(payload.errorCode, null);
  else { assert.equal(payload.data, null); assert.equal(typeof payload.errorCode, "string"); }
  const data = payload.data;
  return { data, cookie: response.headers.get("set-cookie")?.split(";")[0] };
}
assert.equal((await call("/capabilities")).data.schema, "legacy13");
const health = (await call("/health")).data;
assert.equal(health.database, "WebsiteTimViecLam");
assert.equal(Object.keys(health.tables).length, 13);
assert.ok(Object.values(health.tables).every(value => value >= 0));
const jobs = (await call("/jobs")).data;
assert.ok(jobs.items.length <= 12);
for (const job of jobs.items) {
  assert.match(job.expires_at, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal((await call(`/jobs/${job.id}`)).data.id, job.id);
  assert.ok((await call(`/companies/${job.company_id}`)).data.jobs.some(item => item.id === job.id));
  assert.ok((await call(`/jobs?keyword=${encodeURIComponent(job.title)}`)).data.total > 0);
}
assert.ok((await call("/companies")).data.total > 0);
assert.ok((await call("/filters")).data.categories.length > 0);
await call("/auth/me", { expected: 401 });
await call("/auth/profile", { expected: 401 });
for (const [path, expected] of [["/does-not-exist", 404], ["/jobs?page=wrong", 400], ["/jobs?page=0", 400], ["/auth/login", 405]]) {
  await call(path, { expected });
}
for (const [email, role, endpoints] of [
  ["an@gmail.com", "CANDIDATE", ["/candidate/resumes", "/candidate/applications", "/candidate/bookmarks", "/candidate/bookmarks?includeUnavailable=true"]],
  ["nam@trucha.local", "EMPLOYER", ["/employer/company", "/employer/jobs", "/employer/applications", "/employer/catalogs"]],
  ["admin@gmail.com", "ADMIN", ["/admin/overview", "/admin/users", "/admin/jobs", "/admin/catalogs/categories", "/admin/catalogs/locations", "/admin/catalogs/skills"]],
]) {
  const session = await call("/auth/login", { method: "POST", body: { email, password: process.env.LEGACY13_DEMO_PASSWORD || "123456" } });
  assert.equal(session.data.role, role);
  assert.ok(session.cookie);
  assert.equal((await call("/auth/me", { cookie: session.cookie })).data.role, role);
  for (const path of [...endpoints, "/auth/profile", "/notifications", "/notifications/count"]) {
    const { data } = await call(path, { cookie: session.cookie });
    if (path === "/candidate/bookmarks?includeUnavailable=true") {
      for (const job of data) { assert.ok(["OPEN", "CLOSED", "EXPIRED", "UNAVAILABLE"].includes(job.availability)); assert.ok(job.saved_at); }
    }
    if (path === "/auth/profile") {
      assert.equal(data.email, email);
      assert.equal(data.role, role);
      for (const key of ["email", "fullName", "id", "phone", "role"]) assert.ok(Object.hasOwn(data, key), `Missing profile field: ${key}`);
    }
    if (path === "/candidate/applications") {
      for (const item of data) { assert.ok(["OPEN", "CLOSED", "EXPIRED", "UNAVAILABLE"].includes(item.job_availability)); assert.ok(item.company_id); assert.ok(item.expires_at); }
    }
  }
  if (role !== "ADMIN") await call("/admin/users", { cookie: session.cookie, expected: 403 });
  if (role === "CANDIDATE") assert.equal((await call("/auth/me", { cookie: session.cookie })).data.fullName, "Nguyễn Văn An");
  await call("/auth/logout", { cookie: session.cookie, method: "POST" });
  await call("/auth/me", { cookie: session.cookie, expected: 401 });
}
console.log(`PASS: ${requests} API requests on WebsiteTimViecLam (13 core tables plus billing extension), read-only database checks.`);
