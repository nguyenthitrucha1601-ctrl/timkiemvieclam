export function subscriptionTier(subscription) {
  const id = Number(subscription?.plan_id ?? (Object.hasOwn(subscription || {}, "price") ? subscription.id : undefined));
  if ([1, 2, 3].includes(id)) return id;
  const name = String(subscription?.name || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return name.includes("vip") ? 3 : name.includes("noi bat") ? 2 : 1;
}

export function currentSubscription(items, now = Date.now()) {
  const timestamp = value => Date.parse(value && !/(Z|[+-]\d{2}:\d{2})$/.test(value) ? `${value}+07:00` : value);
  return (Array.isArray(items) ? items : [])
    .filter(item => item.status ? item.status === "ACTIVE" : timestamp(item.starts_at) <= now && timestamp(item.ends_at) > now)
    .sort((a, b) => subscriptionTier(b) - subscriptionTier(a) || timestamp(b.starts_at) - timestamp(a.starts_at))[0] || null;
}
