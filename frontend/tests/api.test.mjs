import assert from "node:assert/strict";
import test from "node:test";
import { api } from "../src/api.js";

test("standard success envelopes unwrap objects, lists and null", async (t) => {
  const values = [{ id: 1 }, [{ id: 2 }], null];
  const harness = requestHarness(t, async () =>
    Response.json({
      success: true,
      message: "Thành công.",
      data: values.shift(),
      errorCode: null,
    }),
  );
  assert.deepEqual(await api("/object"), { id: 1 });
  assert.deepEqual(await api("/list"), [{ id: 2 }]);
  assert.equal(await api("/empty"), null);
  assert.equal(harness.timers.size, 0);
});

test("standard HTTP errors preserve the server error code and Vietnamese message", async (t) => {
  const harness = requestHarness(t, async () =>
    Response.json(
      {
        success: false,
        message: "Dữ liệu đã tồn tại.",
        data: null,
        errorCode: "DUPLICATE_DATA",
      },
      { status: 409 },
    ),
  );
  await assert.rejects(api("/register"), {
    status: 409,
    code: "DUPLICATE_DATA",
    message: "Dữ liệu đã tồn tại.",
  });
  assert.equal(harness.timers.size, 0);
});

test("an error envelope on HTTP 200 still fails the request", async (t) => {
  const harness = requestHarness(t, async () =>
    Response.json({
      success: false,
      message: "Không thể xử lý yêu cầu.",
      data: null,
      errorCode: "REQUEST_FAILED",
    }),
  );
  await assert.rejects(api("/example"), {
    status: 200,
    code: "REQUEST_FAILED",
  });
  assert.equal(harness.timers.size, 0);
});

test("domain objects with a success field remain intact", async (t) => {
  const value = { success: true, data: [1], name: "domain result" };
  requestHarness(t, async () => Response.json(value));
  assert.deepEqual(await api("/example"), value);
});

function requestHarness(t, fetchImpl) {
  const timers = new Map();
  let nextTimer = 0;
  t.mock.method(globalThis, "setTimeout", (callback, delay) => {
    const id = ++nextTimer;
    timers.set(id, { callback, delay });
    return id;
  });
  t.mock.method(globalThis, "clearTimeout", (id) => timers.delete(id));
  const fetchMock = t.mock.method(globalThis, "fetch", fetchImpl);
  return {
    timers,
    fetchMock,
    expire() {
      assert.equal(timers.size, 1);
      const [id, timer] = [...timers][0];
      assert.equal(timer.delay, 15000);
      timers.delete(id);
      timer.callback();
    },
  };
}

function observeCaller(t, signal) {
  const added = t.mock.method(signal, "addEventListener");
  const removed = t.mock.method(signal, "removeEventListener");
  return () => {
    assert.equal(added.mock.callCount(), 1);
    assert.equal(removed.mock.callCount(), 1);
    assert.equal(removed.mock.calls[0].arguments[0], "abort");
    assert.equal(
      removed.mock.calls[0].arguments[1],
      added.mock.calls[0].arguments[1],
    );
  };
}

function rejectOnAbort(signal) {
  return new Promise((_, reject) => {
    signal.addEventListener(
      "abort",
      () => reject(new DOMException("Cancelled", "AbortError")),
      { once: true },
    );
  });
}

test("successful JSON request keeps headers and releases its timer/listener", async (t) => {
  const caller = new AbortController();
  const verifyCleanup = observeCaller(t, caller.signal);
  const harness = requestHarness(t, async (url, options) => {
    assert.equal(url, "/api/example");
    assert.equal(options.credentials, "same-origin");
    assert.equal(options.method, "POST");
    assert.equal(options.body, '{"value":1}');
    assert.equal(options.headers["Content-Type"], "application/json");
    assert.equal(options.headers["X-Request"], "test");
    assert.notEqual(options.signal, caller.signal);
    return Response.json({ accepted: true });
  });
  assert.deepEqual(
    await api("/example", {
      method: "POST",
      signal: caller.signal,
      body: { value: 1 },
      headers: { "X-Request": "test" },
    }),
    { accepted: true },
  );
  assert.equal(harness.timers.size, 0);
  verifyCleanup();
});

test("a caller signal does not disable the 15-second timeout", async (t) => {
  const caller = new AbortController();
  const verifyCleanup = observeCaller(t, caller.signal);
  let requestSignal;
  const harness = requestHarness(t, (_, options) => {
    requestSignal = options.signal;
    return rejectOnAbort(requestSignal);
  });
  const request = api("/jobs", { signal: caller.signal });
  harness.expire();
  await assert.rejects(request, (error) => {
    assert.equal(error.name, "TimeoutError");
    assert.equal(error.code, "REQUEST_TIMEOUT");
    assert.match(error.message, /quá thời gian/);
    return true;
  });
  assert.equal(requestSignal.aborted, true);
  assert.equal(caller.signal.aborted, false);
  assert.equal(harness.timers.size, 0);
  verifyCleanup();
});

test("caller cancellation is distinct from timeout and the first abort wins", async (t) => {
  const caller = new AbortController();
  const verifyCleanup = observeCaller(t, caller.signal);
  const harness = requestHarness(t, (_, options) =>
    rejectOnAbort(options.signal),
  );
  const request = api("/jobs", { signal: caller.signal });
  caller.abort();
  harness.expire();
  await assert.rejects(request, (error) => {
    assert.equal(error.name, "AbortError");
    assert.equal(error.code, "REQUEST_ABORTED");
    assert.doesNotMatch(error.message, /quá thời gian/);
    return true;
  });
  assert.equal(harness.timers.size, 0);
  verifyCleanup();
});

test("already-cancelled callers never send a request", async (t) => {
  const caller = new AbortController();
  caller.abort();
  const verifyCleanup = observeCaller(t, caller.signal);
  const harness = requestHarness(t, () => assert.fail("fetch must not run"));
  await assert.rejects(api("/jobs", { signal: caller.signal }), {
    name: "AbortError",
    code: "REQUEST_ABORTED",
  });
  assert.equal(harness.fetchMock.mock.callCount(), 0);
  assert.equal(harness.timers.size, 0);
  verifyCleanup();
});

test("timeout also covers a response whose body has stalled", async (t) => {
  let bodyStarted;
  const started = new Promise((resolve) => {
    bodyStarted = resolve;
  });
  const harness = requestHarness(t, async (_, options) => ({
    ok: true,
    status: 200,
    json() {
      bodyStarted();
      return rejectOnAbort(options.signal);
    },
  }));
  const request = api("/jobs");
  await started;
  harness.expire();
  await assert.rejects(request, {
    name: "TimeoutError",
    code: "REQUEST_TIMEOUT",
  });
  assert.equal(harness.timers.size, 0);
});

test("HTTP failures retain their status and server message", async (t) => {
  const harness = requestHarness(t, async () =>
    Response.json({ message: "Vui lòng đăng nhập." }, { status: 401 }),
  );
  await assert.rejects(api("/auth/me"), {
    status: 401,
    message: "Vui lòng đăng nhập.",
  });
  assert.equal(harness.timers.size, 0);
});

test("non-JSON HTTP errors retain status with a readable fallback", async (t) => {
  const harness = requestHarness(
    t,
    async () => new Response("Bad gateway", { status: 502 }),
  );
  await assert.rejects(api("/jobs"), {
    status: 502,
    message: "Yêu cầu thất bại (502).",
  });
  assert.equal(harness.timers.size, 0);
});

test("empty JSON error bodies still retain HTTP status", async (t) => {
  const harness = requestHarness(t, async () =>
    Response.json(null, { status: 401 }),
  );
  await assert.rejects(api("/auth/me"), {
    status: 401,
    message: "Yêu cầu thất bại (401).",
  });
  assert.equal(harness.timers.size, 0);
});

test("network failure releases timer and caller listener", async (t) => {
  const caller = new AbortController();
  const verifyCleanup = observeCaller(t, caller.signal);
  const networkError = new TypeError("Failed to fetch");
  const harness = requestHarness(t, async () => {
    throw networkError;
  });
  await assert.rejects(
    api("/jobs", { signal: caller.signal }),
    (error) => error === networkError,
  );
  assert.equal(harness.timers.size, 0);
  verifyCleanup();
});

test("204 responses and multipart payloads keep their existing behavior", async (t) => {
  const body = new FormData();
  body.set("file", "example");
  const harness = requestHarness(t, async (_, options) => {
    assert.equal(options.body, body);
    assert.equal(options.headers["Content-Type"], undefined);
    return new Response(null, { status: 204 });
  });
  assert.equal(await api("/upload", { method: "POST", body }), null);
  assert.equal(harness.timers.size, 0);
});
