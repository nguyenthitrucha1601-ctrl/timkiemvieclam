import { api } from "./api.js";

// A failed response can arrive after the server has already revoked the session.
// Keep the current user until the server confirms that the session is gone.
export async function logoutSession(request = api) {
  try {
    await request("/auth/logout", { method: "POST" });
    return { authenticated: false, message: "Bạn đã đăng xuất." };
  } catch {
    try {
      const user = await request("/auth/me");
      return {
        authenticated: true,
        user,
        message:
          "Đăng xuất chưa thành công. Phiên đăng nhập vẫn còn hiệu lực. Vui lòng thử lại.",
      };
    } catch (verificationError) {
      if (verificationError.status === 401) {
        return {
          authenticated: false,
          message: "Phiên đăng nhập đã kết thúc.",
        };
      }
      return {
        authenticated: null,
        message:
          "Chưa xác minh được trạng thái đăng xuất. Vui lòng kiểm tra kết nối và thử lại.",
      };
    }
  }
}
