package vn.jobportal.legacy.domain;

import java.time.LocalDateTime;

public record HoSo(int id, int maUngVien, String tenHoSo, String fileDinhKem,
                   TrangThai trangThai, LocalDateTime ngayTao) {
    public enum TrangThai { CONG_KHAI, AN }
}
