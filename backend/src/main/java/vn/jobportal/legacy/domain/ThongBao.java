package vn.jobportal.legacy.domain;

import java.time.LocalDateTime;

public record ThongBao(int id, int maNguoiDung, String noiDung,
                       String loaiThongBao, boolean daDoc,
                       LocalDateTime ngayTao) { }
