package vn.jobportal.legacy.domain;

import java.time.LocalDateTime;

/** Specialization of NguoiDung backed by NhaTuyenDung. */
public final class NhaTuyenDung extends NguoiDung {
    private final int maCongTy;
    private final String chucVu;

    public NhaTuyenDung(int id, String email, String matKhau, String hoTen,
                        String soDienThoai, String anhDaiDien,
                        TrangThai trangThai, LocalDateTime ngayTao,
                        int maCongTy, String chucVu) {
        super(id, email, matKhau, hoTen, soDienThoai, anhDaiDien,
                VaiTro.NHA_TUYEN_DUNG, trangThai, ngayTao);
        this.maCongTy = maCongTy;
        this.chucVu = chucVu;
    }

    public int maCongTy() { return maCongTy; }
    public String chucVu() { return chucVu; }
}
