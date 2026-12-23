export async function api(path, options = {}) {
  const hasBody = options.body !== undefined;
  const isForm = options.body instanceof FormData;
  const { signal: callerSignal, ...requestOptions } = options;
  const controller = new AbortController();
  let abortSource;
  const abort = (source) => {
    if (controller.signal.aborted) return;
    abortSource = source;
    controller.abort();
  };
  const onCallerAbort = () => abort("caller");
  callerSignal?.addEventListener("abort", onCallerAbort, { once: true });
  if (callerSignal?.aborted) onCallerAbort();
  const timer = setTimeout(() => abort("timeout"), 15000);
  try {
    if (controller.signal.aborted)
      throw new DOMException("Đã hủy yêu cầu.", "AbortError");
    const response = await fetch(`/api${path}`, {
      credentials: "same-origin",
      ...requestOptions,
      signal: controller.signal,
      headers: {
        ...(hasBody && !isForm ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      body: hasBody && !isForm ? JSON.stringify(options.body) : options.body,
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const requestError = new Error(
        error?.message || `Yêu cầu thất bại (${response.status}).`,
      );
      requestError.status = response.status;
      requestError.code = error?.errorCode;
      throw requestError;
    }
    if (response.status === 204) return null;
    const payload = await response.json();
    const wrapped =
      payload &&
      typeof payload.success === "boolean" &&
      Object.hasOwn(payload, "data") &&
      Object.hasOwn(payload, "errorCode");
    if (wrapped && !payload.success) {
      const requestError = new Error(
        payload.message || "Yêu cầu không thành công.",
      );
      requestError.status = response.status;
      requestError.code = payload.errorCode;
      throw requestError;
    }
    return wrapped ? payload.data : payload;
  } catch (error) {
    if (controller.signal.aborted) {
      const cancelled = new Error(
        abortSource === "timeout"
          ? "Yêu cầu quá thời gian. Vui lòng thử lại."
          : "Đã hủy yêu cầu.",
      );
      cancelled.name =
        abortSource === "timeout" ? "TimeoutError" : "AbortError";
      cancelled.code =
        abortSource === "timeout" ? "REQUEST_TIMEOUT" : "REQUEST_ABORTED";
      throw cancelled;
    }
    throw error;
  } finally {
    clearTimeout(timer);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }
}

export function money(min, max) {
  if (!min && !max) return "Thỏa thuận";
  const compact = (value) =>
    (Number(value) / 1_000_000).toLocaleString("vi-VN");
  if (min && max) return `${compact(min)}–${compact(max)} triệu`;
  return min ? `Từ ${compact(min)} triệu` : `Đến ${compact(max)} triệu`;
}

export const workTypes = {
  "Toan thoi gian": "Toàn thời gian",
  "Ban thoi gian": "Bán thời gian",
  "Thuc tap": "Thực tập",
  "Tu xa": "Từ xa",
  ONSITE: "Tại văn phòng",
  HYBRID: "Linh hoạt",
  REMOTE: "Từ xa",
};
export const statuses = {
  NEW: "Mới ứng tuyển",
  VIEWED: "Đã xem",
  APPROVED: "Đã duyệt hồ sơ",
  INTERVIEW: "Hẹn phỏng vấn",
  REJECTED: "Từ chối",
  HIRED: "Trúng tuyển",
};
