import assert from "node:assert/strict";
import test from "node:test";
import { logoutSession } from "../src/sessionLogout.js";

function responses(...outcomes) {
  const calls = [];
  const request = async (...args) => {
    calls.push(args);
    const outcome = outcomes.shift();
    if (outcome instanceof Error) throw outcome;
    return outcome;
  };
  return { request, calls };
}

function httpError(status) {
  return Object.assign(new Error(`HTTP ${status}`), { status });
}

test("confirmed logout clears authentication without an extra request", async () => {
  const mock = responses({ message: "Đã đăng xuất." });
  assert.deepEqual(await logoutSession(mock.request), {
    authenticated: false,
    message: "Bạn đã đăng xuất.",
  });
  assert.deepEqual(mock.calls, [["/auth/logout", { method: "POST" }]]);
});

test("network failure plus a valid server session preserves login and reports failure", async () => {
  const user = { id: 42, role: "CANDIDATE", fullName: "Ứng viên" };
  const mock = responses(new TypeError("Failed to fetch"), user);
  const result = await logoutSession(mock.request);
  assert.equal(result.authenticated, true);
  assert.equal(result.user, user);
  assert.match(result.message, /chưa thành công/);
  assert.doesNotMatch(result.message, /Bạn đã đăng xuất/);
  assert.deepEqual(mock.calls, [
    ["/auth/logout", { method: "POST" }],
    ["/auth/me"],
  ]);
});

test("a lost logout response followed by verified 401 ends the local session", async () => {
  const mock = responses(new TypeError("Network disconnected"), httpError(401));
  const result = await logoutSession(mock.request);
  assert.equal(result.authenticated, false);
  assert.match(result.message, /Phiên đăng nhập đã kết thúc/);
});

test("expired sessions are confirmed even if logout itself returns 401", async () => {
  const mock = responses(httpError(401), httpError(401));
  assert.equal((await logoutSession(mock.request)).authenticated, false);
  assert.equal(mock.calls.length, 2);
});

test("logout timeout and failed verification preserve the current login", async () => {
  const timeout = Object.assign(new Error("Timed out"), {
    name: "TimeoutError",
  });
  const mock = responses(timeout, new TypeError("Still offline"));
  const result = await logoutSession(mock.request);
  assert.equal(result.authenticated, null);
  assert.equal(result.user, undefined);
  assert.match(result.message, /Chưa xác minh/);
  assert.doesNotMatch(result.message, /Bạn đã đăng xuất/);
});

test("a logout 401 alone is insufficient when verification says session remains active", async () => {
  const user = { id: 42 };
  const mock = responses(httpError(401), user);
  const result = await logoutSession(mock.request);
  assert.equal(result.authenticated, true);
  assert.equal(result.user, user);
});

test("unexpected verification errors are not mistaken for expired sessions", async () => {
  const mock = responses(httpError(500), httpError(403));
  const result = await logoutSession(mock.request);
  assert.equal(result.authenticated, null);
  assert.match(result.message, /Chưa xác minh/);
});

test("default helper uses api HTTP status to confirm a lost response", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, options.method]);
    if (url === "/api/auth/logout") throw new TypeError("Lost response");
    return Response.json({ message: "Vui lòng đăng nhập." }, { status: 401 });
  });
  const result = await logoutSession();
  assert.equal(result.authenticated, false);
  assert.deepEqual(calls, [
    ["/api/auth/logout", "POST"],
    ["/api/auth/me", undefined],
  ]);
});
