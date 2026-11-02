package vn.jobportal.legacy.domain;

import java.time.LocalDateTime;

/** Link entity for an application, with its business lifecycle state. */
public record UngTuyen(int id, int maHoSo, int maTin,
                       LocalDateTime ngayUngTuyen, TrangThai trangThai,
                       String ghiChu) {
    public enum TrangThai { CHO_DUYET, DA_XEM, PHONG_VAN, TRUNG_TUYEN, TU_CHOI }
}
