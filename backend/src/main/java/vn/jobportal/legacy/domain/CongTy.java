package vn.jobportal.legacy.domain;

import java.time.LocalDateTime;

public record CongTy(int id, String tenCongTy, String moTa, String website,
                     String logo, String quyMo, String nganhNghe,
                     String diaChi, LocalDateTime ngayTao) { }
