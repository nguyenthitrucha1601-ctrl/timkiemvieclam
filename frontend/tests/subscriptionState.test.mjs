import test from "node:test";
import assert from "node:assert/strict";
import { currentSubscription, subscriptionTier } from "../src/subscriptionState.js";

test("new employers and expired or scheduled subscriptions have no active paid plan", () => {
  assert.equal(currentSubscription(), null);
  assert.equal(currentSubscription([]), null);
  assert.equal(currentSubscription([{ plan_id: 3, status: "EXPIRED" }, { plan_id: 3, status: "SCHEDULED" }]), null);
});
test("current plan uses active tier, never a subscription record ID", () => {
  assert.equal(subscriptionTier({ id: 3, name: "Gói Đăng Tin Cơ Bản" }), 1);
  assert.equal(subscriptionTier({ id: 99, name: "Gói Doanh Nghiệp VIP" }), 3);
  assert.equal(subscriptionTier({ id: 2, price: 1500000 }), 2);
  const active = { plan_id: "2", status: "ACTIVE" };
  assert.equal(currentSubscription([{ plan_id: 3, status: "EXPIRED" }, active]), active);
  assert.equal(currentSubscription([active, { plan_id: "3", status: "ACTIVE" }]).plan_id, "3");
});
test("legacy dates without a status use the Vietnam timezone and exclude future or expired plans", () => {
  const now = Date.parse("2026-11-30T10:00:00Z");
  const valid = { name: "Gói Tuyển Dụng Nổi Bật", starts_at: "2026-11-30T16:00:00", ends_at: "2026-11-30T18:00:00" };
  assert.equal(currentSubscription([valid], now), valid);
  assert.equal(currentSubscription([{ ...valid, starts_at: "2026-11-30T18:00:00" }], now), null);
  assert.equal(currentSubscription([{ ...valid, ends_at: "2026-11-30T17:00:00" }], now), null);
});
