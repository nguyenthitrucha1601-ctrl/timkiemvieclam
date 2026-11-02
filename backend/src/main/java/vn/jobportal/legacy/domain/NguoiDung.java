package vn.jobportal.legacy.domain;

import java.time.LocalDateTime;

/** Aggregate root for the NguoiDung table. Admin is represented by VaiTro.ADMIN. */
public class NguoiDung {
    public enum VaiTro { UNG_VIEN, NHA_TUYEN_DUNG, ADMIN }
    public enum TrangThai { HOAT_DONG, KHOA }

    private final int id;
    private final String email;
    private final String matKhauHash;
    private final String hoTen;
    private final String soDienThoai;
    private final String anhDaiDien;
    private final VaiTro vaiTro;
    private final TrangThai trangThai;
    private final LocalDateTime ngayTao;

    protected NguoiDung(int id, String email, String matKhauHash, String hoTen,
                        String soDienThoai, String anhDaiDien, VaiTro vaiTro,
                        TrangThai trangThai, LocalDateTime ngayTao) {
        this.id = id;
        this.email = email;
        this.matKhauHash = matKhauHash;
        this.hoTen = hoTen;
        this.soDienThoai = soDienThoai;
        this.anhDaiDien = anhDaiDien;
        this.vaiTro = vaiTro;
        this.trangThai = trangThai;
        this.ngayTao = ngayTao;
    }

    public int id() { return id; }
    public String email() { return email; }
    /** BCrypt (or legacy) hash only; never expose a plaintext password. */
    public String matKhauHash() { return matKhauHash; }
    public String hoTen() { return hoTen; }
    public String soDienThoai() { return soDienThoai; }
    public String anhDaiDien() { return anhDaiDien; }
    public VaiTro vaiTro() { return vaiTro; }
    public TrangThai trangThai() { return trangThai; }
    public LocalDateTime ngayTao() { return ngayTao; }
    public boolean dangHoatDong() { return trangThai == TrangThai.HOAT_DONG; }
}
