package vn.jobportal.legacy.domain;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** Specialization of NguoiDung backed by the UngVien table. */
public final class UngVien extends NguoiDung {
    public enum GioiTinh { NAM, NU, KHAC }

    private final LocalDate ngaySinh;
    private final GioiTinh gioiTinh;
    private final String diaChi;

    public UngVien(int id, String email, String matKhau, String hoTen,
                   String soDienThoai, String anhDaiDien,
                   TrangThai trangThai, LocalDateTime ngayTao,
                   LocalDate ngaySinh, GioiTinh gioiTinh, String diaChi) {
        super(id, email, matKhau, hoTen, soDienThoai, anhDaiDien,
                VaiTro.UNG_VIEN, trangThai, ngayTao);
        this.ngaySinh = ngaySinh;
        this.gioiTinh = gioiTinh;
        this.diaChi = diaChi;
    }

    public LocalDate ngaySinh() { return ngaySinh; }
    public GioiTinh gioiTinh() { return gioiTinh; }
    public String diaChi() { return diaChi; }
}
