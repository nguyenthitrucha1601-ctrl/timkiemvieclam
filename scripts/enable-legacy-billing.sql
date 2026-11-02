-- Billing extension for the legacy 13-table application. Run once after Timkiemvieclam.sql.
-- The original 13 business tables remain intact; these tables only track manual payments.
SET QUOTED_IDENTIFIER ON;
SET ANSI_NULLS ON;
IF OBJECT_ID(N'dbo.GoiDichVuDonHang', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GoiDichVuDonHang (
        MaDon BIGINT IDENTITY(1,1) PRIMARY KEY,
        MaNTD INT NOT NULL REFERENCES dbo.NguoiDung(MaNguoiDung),
        MaGoi INT NOT NULL,
        TenGoi NVARCHAR(120) NOT NULL,
        SoTien DECIMAL(14,0) NOT NULL CHECK (SoTien > 0),
        SoNgay INT NOT NULL CHECK (SoNgay BETWEEN 1 AND 365),
        NoiBat BIT NOT NULL,
        MaThamChieu VARCHAR(50) NOT NULL UNIQUE,
        PhuongThuc VARCHAR(12) NOT NULL CHECK (PhuongThuc IN ('BANK','MOMO')),
        TrangThai VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (TrangThai IN ('PENDING','PAID','CANCELLED')),
        MaGiaoDich NVARCHAR(160) NULL,
        NguoiXacNhan INT NULL REFERENCES dbo.NguoiDung(MaNguoiDung),
        NgayTao DATETIME2 NOT NULL DEFAULT SYSDATETIME()
    );
END;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.GoiDichVuDonHang') AND name=N'UX_GoiDichVuDonHang_MaGiaoDich')
    CREATE UNIQUE INDEX UX_GoiDichVuDonHang_MaGiaoDich ON dbo.GoiDichVuDonHang(MaGiaoDich) WHERE MaGiaoDich IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID(N'dbo.GoiDichVuDonHang') AND name=N'IX_GoiDichVuDonHang_MaNTD_NgayTao')
    CREATE INDEX IX_GoiDichVuDonHang_MaNTD_NgayTao ON dbo.GoiDichVuDonHang(MaNTD, NgayTao DESC);

IF OBJECT_ID(N'dbo.GoiDichVuDangKy', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.GoiDichVuDangKy (
        MaDangKy BIGINT IDENTITY(1,1) PRIMARY KEY,
        MaCongTy INT NOT NULL REFERENCES dbo.CongTy(MaCongTy),
        MaDon BIGINT NOT NULL UNIQUE REFERENCES dbo.GoiDichVuDonHang(MaDon),
        TenGoi NVARCHAR(120) NOT NULL,
        NoiBat BIT NOT NULL,
        BatDau DATETIME2 NOT NULL,
        KetThuc DATETIME2 NOT NULL
    );
    CREATE INDEX IX_GoiDichVuDangKy_CongTy_HieuLuc ON dbo.GoiDichVuDangKy(MaCongTy, BatDau, KetThuc);
END;
