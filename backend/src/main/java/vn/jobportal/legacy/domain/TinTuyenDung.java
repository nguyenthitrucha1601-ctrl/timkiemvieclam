package vn.jobportal.legacy.domain;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record TinTuyenDung(int id, int maNtd, int maDanhMuc, int maDiaDiem,
                           String tieuDe, String moTaCongViec, String yeuCau,
                           String quyenLoi, BigDecimal mucLuongMin,
                           BigDecimal mucLuongMax, int soLuongTuyen,
                           LoaiHinh loaiHinh, String capBac,
                           LocalDateTime ngayDang, LocalDateTime ngayHetHan,
                           TrangThai trangThai) {
    public enum LoaiHinh { TOAN_THOI_GIAN, BAN_THOI_GIAN, THUC_TAP, TU_XA }
    public enum TrangThai { DANG_TUYEN, HET_HAN, DA_DONG }
}
