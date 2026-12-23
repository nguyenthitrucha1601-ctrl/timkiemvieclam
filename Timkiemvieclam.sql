/* ============================================================
   CSDL: WEBSITE TÌM KIẾM VIỆC LÀM
   DBMS: SQL SERVER
   ============================================================ */


/* ============================================================
   1. XÓA DATABASE CŨ NẾU ĐÃ TỒN TẠI
   ============================================================ */

USE master;
GO

IF DB_ID(N'WebsiteTimViecLam') IS NOT NULL
BEGIN
    ALTER DATABASE WebsiteTimViecLam
    SET SINGLE_USER
    WITH ROLLBACK IMMEDIATE;

    DROP DATABASE WebsiteTimViecLam;
END
GO


/* ============================================================
   2. TẠO DATABASE
   ============================================================ */

CREATE DATABASE WebsiteTimViecLam;
GO

USE WebsiteTimViecLam;
GO


/* ============================================================
   3. NGUOIDUNG
   Bảng cha cho Ứng viên, Nhà tuyển dụng, Admin
   ============================================================ */

CREATE TABLE NguoiDung
(
    MaNguoiDung INT IDENTITY(1,1) PRIMARY KEY,

    Email NVARCHAR(90) NOT NULL UNIQUE,

    MatKhau NVARCHAR(245) NOT NULL,

    HoTen NVARCHAR(90) NOT NULL,

    SoDienThoai VARCHAR(12),

    AnhDaiDien NVARCHAR(245),

    VaiTro NVARCHAR(15) NOT NULL
        CHECK
        (
            VaiTro IN
            (
                N'UngVien',
                N'NhaTuyenDung',
                N'Admin'
            )
        ),

    TrangThai NVARCHAR(15) NOT NULL
        DEFAULT N'HoatDong'
        CHECK
        (
            TrangThai IN
            (
                N'HoatDong',
                N'Khoa'
            )
        ),

    NgayTao DATETIME NOT NULL
        DEFAULT GETDATE()
);
GO


/* ============================================================
   4. UNGVIEN
   Quan hệ: NguoiDung 1 - 1 UngVien
   ============================================================ */

CREATE TABLE UngVien
(
    MaUngVien INT PRIMARY KEY,

    NgaySinh DATE,

    GioiTinh NVARCHAR(5)
        CHECK
        (
            GioiTinh IN
            (
                N'Nam',
                N'Nu',
                N'Khac'
            )
        ),

    DiaChi NVARCHAR(190),

    CONSTRAINT FK_UngVien_NguoiDung
        FOREIGN KEY (MaUngVien)
        REFERENCES NguoiDung(MaNguoiDung)
        ON DELETE CASCADE
);
GO


/* ============================================================
   5. CONGTY
   ============================================================ */

CREATE TABLE CongTy
(
    MaCongTy INT IDENTITY(1,1) PRIMARY KEY,

    TenCongTy NVARCHAR(140) NOT NULL,

    MoTa NVARCHAR(3000),

    Website NVARCHAR(190),

    Logo NVARCHAR(245),

    QuyMo NVARCHAR(45),

    NganhNghe NVARCHAR(90),

    DiaChi NVARCHAR(190),

    NgayTao DATETIME
        DEFAULT GETDATE()
);
GO


/* ============================================================
   6. NHATUYENDUNG
   Quan hệ:
   NguoiDung 1 - 1 NhaTuyenDung
   CongTy 1 - N NhaTuyenDung
   ============================================================ */

CREATE TABLE NhaTuyenDung
(
    MaNTD INT PRIMARY KEY,

    MaCongTy INT NOT NULL,

    ChucVu NVARCHAR(90),

    CONSTRAINT FK_NTD_NguoiDung
        FOREIGN KEY (MaNTD)
        REFERENCES NguoiDung(MaNguoiDung)
        ON DELETE CASCADE,

    CONSTRAINT FK_NTD_CongTy
        FOREIGN KEY (MaCongTy)
        REFERENCES CongTy(MaCongTy)
);
GO


/* ============================================================
   7. HOSO
   Quan hệ: UngVien 1 - N HoSo
   ============================================================ */

CREATE TABLE HoSo
(
    MaHoSo INT IDENTITY(1,1) PRIMARY KEY,

    MaUngVien INT NOT NULL,

    TenHoSo NVARCHAR(140) NOT NULL,

    FileDinhKem NVARCHAR(245),

    TrangThai NVARCHAR(15)
        DEFAULT N'Cong khai'
        CHECK
        (
            TrangThai IN
            (
                N'Cong khai',
                N'An'
            )
        ),

    NgayTao DATETIME
        DEFAULT GETDATE(),

    CONSTRAINT FK_HoSo_UngVien
        FOREIGN KEY (MaUngVien)
        REFERENCES UngVien(MaUngVien)
        ON DELETE CASCADE
);
GO


/* ============================================================
   8. DANHMUCNGHE
   ============================================================ */

CREATE TABLE DanhMucNghe
(
    MaDanhMuc INT IDENTITY(1,1) PRIMARY KEY,

    TenDanhMuc NVARCHAR(90) NOT NULL UNIQUE
);
GO


/* ============================================================
   9. DIADIEM
   ============================================================ */

CREATE TABLE DiaDiem
(
    MaDiaDiem INT IDENTITY(1,1) PRIMARY KEY,

    TinhThanhPho NVARCHAR(90) NOT NULL,

    QuanHuyen NVARCHAR(90)
);
GO


/* ============================================================
   10. TINTUYENDUNG
   Quan hệ:
   NhaTuyenDung 1 - N TinTuyenDung
   DanhMucNghe 1 - N TinTuyenDung
   DiaDiem 1 - N TinTuyenDung
   ============================================================ */

CREATE TABLE TinTuyenDung
(
    MaTin INT IDENTITY(1,1) PRIMARY KEY,

    MaNTD INT NOT NULL,

    MaDanhMuc INT NOT NULL,

    MaDiaDiem INT NOT NULL,

    DiaChiChiTiet NVARCHAR(190),

    TieuDe NVARCHAR(190) NOT NULL,

    MoTaCongViec NVARCHAR(3000),

    YeuCau NVARCHAR(2500),

    QuyenLoi NVARCHAR(2000),

    MucLuongMin DECIMAL(12,0),

    MucLuongMax DECIMAL(12,0),

    SoLuongTuyen INT DEFAULT 1
        CHECK (SoLuongTuyen > 0),

    LoaiHinh NVARCHAR(25)
        CHECK
        (
            LoaiHinh IN
            (
                N'Toan thoi gian',
                N'Ban thoi gian',
                N'Thuc tap',
                N'Tu xa'
            )
        ),

    CapBac NVARCHAR(25),

    NgayDang DATETIME NOT NULL
        DEFAULT GETDATE(),

    NgayHetHan DATETIME NOT NULL,

    TrangThai NVARCHAR(15) NOT NULL
        DEFAULT N'Dang tuyen'
        CHECK
        (
            TrangThai IN
            (
                N'Dang tuyen',
                N'Het han',
                N'Da dong'
            )
        ),

    CONSTRAINT CK_TinTuyenDung_Luong
        CHECK
        (
            MucLuongMin IS NULL
            OR MucLuongMax IS NULL
            OR MucLuongMin <= MucLuongMax
        ),

    CONSTRAINT CK_TinTuyenDung_Ngay
        CHECK
        (
            NgayHetHan >= NgayDang
        ),

    CONSTRAINT FK_Tin_NTD
        FOREIGN KEY (MaNTD)
        REFERENCES NhaTuyenDung(MaNTD),

    CONSTRAINT FK_Tin_DanhMuc
        FOREIGN KEY (MaDanhMuc)
        REFERENCES DanhMucNghe(MaDanhMuc),

    CONSTRAINT FK_Tin_DiaDiem
        FOREIGN KEY (MaDiaDiem)
        REFERENCES DiaDiem(MaDiaDiem)
);
GO


/* ============================================================
   11. KYNANG
   ============================================================ */

CREATE TABLE KyNang
(
    MaKyNang INT IDENTITY(1,1) PRIMARY KEY,

    TenKyNang NVARCHAR(90) NOT NULL UNIQUE
);
GO


/* ============================================================
   12. TIN_KYNANG
   Quan hệ N - N:
   TinTuyenDung <-> KyNang
   ============================================================ */

CREATE TABLE Tin_KyNang
(
    MaTin INT NOT NULL,

    MaKyNang INT NOT NULL,

    CONSTRAINT PK_Tin_KyNang
        PRIMARY KEY (MaTin, MaKyNang),

    CONSTRAINT FK_TinKyNang_Tin
        FOREIGN KEY (MaTin)
        REFERENCES TinTuyenDung(MaTin)
        ON DELETE CASCADE,

    CONSTRAINT FK_TinKyNang_KyNang
        FOREIGN KEY (MaKyNang)
        REFERENCES KyNang(MaKyNang)
        ON DELETE CASCADE
);
GO


/* ============================================================
   13. UNGTUYEN
   Quan hệ N - N:
   HoSo <-> TinTuyenDung
   ============================================================ */

CREATE TABLE UngTuyen
(
    MaUngTuyen INT IDENTITY(1,1) PRIMARY KEY,

    MaHoSo INT NOT NULL,

    MaTin INT NOT NULL,

    NgayUngTuyen DATETIME NOT NULL
        DEFAULT GETDATE(),

    TrangThai NVARCHAR(25) NOT NULL
        DEFAULT N'Cho duyet'
        CHECK
        (
            TrangThai IN
            (
                N'Cho duyet',
                N'Da xem',
                N'Phong van',
                N'Trung tuyen',
                N'Tu choi'
            )
        ),

    GhiChu NVARCHAR(450),

    CONSTRAINT FK_UngTuyen_HoSo
        FOREIGN KEY (MaHoSo)
        REFERENCES HoSo(MaHoSo)
        ON DELETE CASCADE,

    CONSTRAINT FK_UngTuyen_Tin
        FOREIGN KEY (MaTin)
        REFERENCES TinTuyenDung(MaTin)
        ON DELETE CASCADE,

    CONSTRAINT UQ_UngTuyen
        UNIQUE (MaHoSo, MaTin)
);
GO


/* ============================================================
   14. YEUTHICH
   Quan hệ N - N:
   UngVien <-> TinTuyenDung
   ============================================================ */

CREATE TABLE YeuThich
(
    MaUngVien INT NOT NULL,

    MaTin INT NOT NULL,

    NgayThem DATETIME
        DEFAULT GETDATE(),

    CONSTRAINT PK_YeuThich
        PRIMARY KEY (MaUngVien, MaTin),

    CONSTRAINT FK_YeuThich_UngVien
        FOREIGN KEY (MaUngVien)
        REFERENCES UngVien(MaUngVien)
        ON DELETE CASCADE,

    CONSTRAINT FK_YeuThich_Tin
        FOREIGN KEY (MaTin)
        REFERENCES TinTuyenDung(MaTin)
        ON DELETE CASCADE
);
GO


/* ============================================================
   15. THONGBAO
   ============================================================ */

CREATE TABLE ThongBao
(
    MaThongBao INT IDENTITY(1,1) PRIMARY KEY,

    MaNguoiDung INT NOT NULL,

    NoiDung NVARCHAR(450) NOT NULL,

    LoaiThongBao NVARCHAR(45),

    DaDoc BIT NOT NULL
        DEFAULT 0,

    NgayTao DATETIME
        DEFAULT GETDATE(),

    CONSTRAINT FK_ThongBao_NguoiDung
        FOREIGN KEY (MaNguoiDung)
        REFERENCES NguoiDung(MaNguoiDung)
        ON DELETE CASCADE
);
GO


/* ============================================================
   16. INDEX
   ============================================================ */

CREATE INDEX IX_TinTuyenDung_TrangThai
ON TinTuyenDung(TrangThai);

CREATE INDEX IX_TinTuyenDung_DanhMuc
ON TinTuyenDung(MaDanhMuc);

CREATE INDEX IX_TinTuyenDung_DiaDiem
ON TinTuyenDung(MaDiaDiem);

CREATE INDEX IX_TinTuyenDung_MaNTD
ON TinTuyenDung(MaNTD);

CREATE INDEX IX_UngTuyen_TrangThai
ON UngTuyen(TrangThai);

CREATE INDEX IX_HoSo_MaUngVien
ON HoSo(MaUngVien);

CREATE INDEX IX_ThongBao_MaNguoiDung
ON ThongBao(MaNguoiDung);
GO


/* ============================================================
   DỮ LIỆU MẪU
   ============================================================ */


/* ============================================================
   17. NGUOIDUNG
   ============================================================ */

INSERT INTO NguoiDung
(
    Email,
    MatKhau,
    HoTen,
    SoDienThoai,
    AnhDaiDien,
    VaiTro,
    TrangThai
)
VALUES
(
    N'an@gmail.com',
    N'123456',
    N'Nguyễn Văn An',
    '0901000001',
    N'an.jpg',
    N'UngVien',
    N'HoatDong'
),
(
    N'binh@gmail.com',
    N'123456',
    N'Trần Thị Bình',
    '0901000002',
    N'binh.jpg',
    N'UngVien',
    N'HoatDong'
),
(
    N'nam@trucha.local',
    N'123456',
    N'Nguyễn Na My',
    '0901000003',
    N'nam.jpg',
    N'NhaTuyenDung',
    N'HoatDong'
),
(
    N'hoa@trucha.local',
    N'123456',
    N'Phạm Thị Hoa',
    '0901000004',
    N'hoa.jpg',
    N'NhaTuyenDung',
    N'HoatDong'
),
(
    N'admin@gmail.com',
    N'123456',
    N'Quản trị viên',
    '0901000005',
    N'admin.jpg',
    N'Admin',
    N'HoatDong'
);
GO


/* ============================================================
   18. UNGVIEN
   ============================================================ */

INSERT INTO UngVien
(
    MaUngVien,
    NgaySinh,
    GioiTinh,
    DiaChi
)
VALUES
(
    1,
    '2004-05-10',
    N'Nam',
    N'Cần Thơ'
),
(
    2,
    '2003-08-15',
    N'Nu',
    N'Cần Thơ'
);
GO


/* ============================================================
   19. CONGTY
   ============================================================ */

INSERT INTO CongTy
(
    TenCongTy,
    MoTa,
    Website,
    Logo,
    QuyMo,
    NganhNghe,
    DiaChi
)
VALUES
(
    N'Công ty TNHH Giải pháp Số An Hòa',
    N'Phát triển phần mềm quản lý và giải pháp số cho doanh nghiệp.',
    NULL,
    NULL,
    N'100-500 nhân viên',
    N'Công nghệ thông tin',
    N'Số 285 Đường 30 Tháng 4, Phường Xuân Khánh, Quận Ninh Kiều, TP. Cần Thơ'
),
(
    N'Công ty TNHH Giáo dục Khai Minh',
    N'Đào tạo ngoại ngữ và kỹ năng nghề nghiệp.',
    NULL,
    NULL,
    N'50-100 nhân viên',
    N'Giáo dục',
    N'Số 8 Tôn Thất Thuyết, Phường Mỹ Đình 2, Quận Nam Từ Liêm, Hà Nội'
),
(
    N'Công ty TNHH Thương mại Sông Việt',
    N'Kinh doanh và phân phối sản phẩm tiêu dùng.',
    NULL,
    NULL,
    N'100-200 nhân viên',
    N'Kinh doanh',
    N'Số 2 Hải Triều, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh'
);
GO


/* ============================================================
   20. NHATUYENDUNG
   ============================================================ */

INSERT INTO NhaTuyenDung
(
    MaNTD,
    MaCongTy,
    ChucVu
)
VALUES
(
    3,
    1,
    N'Nhân viên tuyển dụng'
),
(
    4,
    2,
    N'Chuyên viên nhân sự'
);
GO


/* ============================================================
   21. HOSO
   ============================================================ */

INSERT INTO HoSo
(
    MaUngVien,
    TenHoSo,
    FileDinhKem,
    TrangThai
)
VALUES
(
    1,
    N'CV Nguyễn Văn An',
    N'CV_NguyenVanAn.pdf',
    N'Cong khai'
),
(
    1,
    N'CV Lập trình viên',
    N'CV_LapTrinh.pdf',
    N'Cong khai'
),
(
    2,
    N'CV Trần Thị Bình',
    N'CV_TranThiBinh.pdf',
    N'Cong khai'
);
GO


/* ============================================================
   22. DANHMUCNGHE
   ============================================================ */

INSERT INTO DanhMucNghe
(
    TenDanhMuc
)
VALUES
(N'IT - Phần mềm'),
(N'Marketing'),
(N'Kinh doanh - Bán hàng'),
(N'Kế toán'),
(N'Nhân sự'),
(N'Giáo dục'),
(N'Chăm sóc khách hàng');
GO


/* ============================================================
   23. DIADIEM
   ============================================================ */

INSERT INTO DiaDiem
(
    TinhThanhPho,
    QuanHuyen
)
VALUES
(N'Cần Thơ', N'Ninh Kiều'),
(N'Hà Nội', N'Cầu Giấy'),
(N'TP. Hồ Chí Minh', N'Quận 1'),
(N'Đà Nẵng', N'Hải Châu'),
(N'Cần Thơ', N'Cái Răng');
GO


/* ============================================================
   24. TINTUYENDUNG
   ============================================================ */

INSERT INTO TinTuyenDung
(
    MaNTD,
    MaDanhMuc,
    MaDiaDiem,
    TieuDe,
    MoTaCongViec,
    YeuCau,
    QuyenLoi,
    MucLuongMin,
    MucLuongMax,
    SoLuongTuyen,
    LoaiHinh,
    CapBac,
    NgayDang,
    NgayHetHan,
    TrangThai
)
VALUES
(
    3,
    1,
    1,
    N'Lập trình viên C#',
    N'Phát triển và bảo trì các ứng dụng phần mềm.',
    N'Biết C#, SQL Server và lập trình hướng đối tượng.',
    N'Lương thưởng đầy đủ, môi trường làm việc chuyên nghiệp.',
    12000000,
    20000000,
    2,
    N'Toan thoi gian',
    N'Nhân viên',
    '2026-08-20',
    '2026-09-30',
    N'Dang tuyen'
),
(
    3,
    2,
    3,
    N'Nhân viên Marketing',
    N'Lập kế hoạch và triển khai các hoạt động marketing.',
    N'Có kiến thức về marketing và kỹ năng giao tiếp.',
    N'Được hưởng đầy đủ chế độ của công ty.',
    10000000,
    18000000,
    3,
    N'Toan thoi gian',
    N'Nhân viên',
    '2026-08-21',
    '2026-10-15',
    N'Dang tuyen'
),
(
    4,
    6,
    2,
    N'Giáo viên Tiếng Anh',
    N'Giảng dạy tiếng Anh cho học viên.',
    N'Tốt nghiệp chuyên ngành tiếng Anh, giao tiếp tốt.',
    N'Môi trường giáo dục chuyên nghiệp.',
    15000000,
    25000000,
    2,
    N'Toan thoi gian',
    N'Nhân viên',
    '2026-08-22',
    '2026-09-20',
    N'Dang tuyen'
),
(
    4,
    7,
    2,
    N'Nhân viên chăm sóc khách hàng',
    N'Tư vấn và hỗ trợ khách hàng.',
    N'Giao tiếp tốt, nhiệt tình và có trách nhiệm.',
    N'Lương thưởng theo năng lực.',
    8000000,
    12000000,
    5,
    N'Ban thoi gian',
    N'Nhân viên',
    '2026-08-23',
    '2026-09-25',
    N'Dang tuyen'
),
(
    3,
    1,
    5,
    N'Nhân viên phát triển phần mềm',
    N'Tham gia phát triển các dự án phần mềm của công ty.',
    N'Có kiến thức lập trình và cơ sở dữ liệu.',
    N'Được đào tạo và có cơ hội thăng tiến.',
    10000000,
    18000000,
    3,
    N'Toan thoi gian',
    N'Nhân viên',
    '2026-08-24',
    '2026-10-01',
    N'Dang tuyen'
);
GO


/* ============================================================
   25. KYNANG
   ============================================================ */

INSERT INTO KyNang
(
    TenKyNang
)
VALUES
(N'C#'),
(N'SQL Server'),
(N'Java'),
(N'Excel'),
(N'Tiếng Anh'),
(N'Giao tiếp'),
(N'Marketing'),
(N'Bán hàng'),
(N'HTML/CSS'),
(N'JavaScript');
GO


/* ============================================================
   26. TIN_KYNANG
   ============================================================ */

INSERT INTO Tin_KyNang
(
    MaTin,
    MaKyNang
)
VALUES
-- Lập trình viên C#
(1, 1),
(1, 2),
(1, 9),
(1, 10),

-- Marketing
(2, 4),
(2, 6),
(2, 7),

-- Giáo viên Tiếng Anh
(3, 5),
(3, 6),

-- Chăm sóc khách hàng
(4, 6),
(4, 8),

-- Phát triển phần mềm
(5, 1),
(5, 2),
(5, 3);
GO


/* ============================================================
   27. UNGTUYEN
   ============================================================ */

INSERT INTO UngTuyen
(
    MaHoSo,
    MaTin,
    TrangThai,
    GhiChu
)
VALUES
(
    1,
    1,
    N'Cho duyet',
    N'Ứng tuyển vị trí lập trình viên C#'
),
(
    2,
    1,
    N'Da xem',
    N'Ứng viên có kỹ năng phù hợp'
),
(
    3,
    3,
    N'Phong van',
    N'Đã được mời phỏng vấn'
),
(
    1,
    5,
    N'Cho duyet',
    N'Ứng tuyển vị trí phát triển phần mềm'
);
GO


/* ============================================================
   28. YEUTHICH
   ============================================================ */

INSERT INTO YeuThich
(
    MaUngVien,
    MaTin
)
VALUES
(1, 2),
(1, 3),
(1, 5),
(2, 1),
(2, 4);
GO


/* ============================================================
   29. THONGBAO
   ============================================================ */

INSERT INTO ThongBao
(
    MaNguoiDung,
    NoiDung,
    LoaiThongBao,
    DaDoc
)
VALUES
(
    1,
    N'Hồ sơ ứng tuyển của bạn đã được xem.',
    N'UngTuyen',
    0
),
(
    1,
    N'Bạn có một tin tuyển dụng mới phù hợp.',
    N'TuyenDung',
    1
),
(
    2,
    N'Bạn đã được mời phỏng vấn.',
    N'PhongVan',
    0
),
(
    3,
    N'Có ứng viên mới ứng tuyển vào tin tuyển dụng.',
    N'UngTuyen',
    0
),
(
    4,
    N'Có ứng viên mới ứng tuyển vào tin tuyển dụng.',
    N'UngTuyen',
    0
);
GO


/* ============================================================
   BỔ SUNG KHO DỮ LIỆU THỰC TẾ CHUẨN THỊ TRƯỜNG VIỆT NAM
   (14 Doanh nghiệp, 24 Việc làm thực tế, 13 Ứng viên, 14 Hồ sơ CV)
   ============================================================ */

/* ============================================================
   1. BỔ SUNG DANH MỤC NGHỀ NGHIỆP THỰC TẾ (DanhMucNghe)
   ============================================================ */
PRINT N'--> Đang đồng bộ danh mục nghề nghiệp...';

IF NOT EXISTS (SELECT 1 FROM DanhMucNghe WHERE TenDanhMuc = N'Thiết kế UI/UX & Sáng tạo')
    INSERT INTO DanhMucNghe (TenDanhMuc) VALUES (N'Thiết kế UI/UX & Sáng tạo');

IF NOT EXISTS (SELECT 1 FROM DanhMucNghe WHERE TenDanhMuc = N'Phân tích dữ liệu & AI')
    INSERT INTO DanhMucNghe (TenDanhMuc) VALUES (N'Phân tích dữ liệu & AI');

IF NOT EXISTS (SELECT 1 FROM DanhMucNghe WHERE TenDanhMuc = N'Ngân hàng & Fintech')
    INSERT INTO DanhMucNghe (TenDanhMuc) VALUES (N'Ngân hàng & Fintech');

IF NOT EXISTS (SELECT 1 FROM DanhMucNghe WHERE TenDanhMuc = N'Vận hành & Chuỗi cung ứng')
    INSERT INTO DanhMucNghe (TenDanhMuc) VALUES (N'Vận hành & Chuỗi cung ứng');

IF NOT EXISTS (SELECT 1 FROM DanhMucNghe WHERE TenDanhMuc = N'An toàn thông tin & Mạng')
    INSERT INTO DanhMucNghe (TenDanhMuc) VALUES (N'An toàn thông tin & Mạng');

IF NOT EXISTS (SELECT 1 FROM DanhMucNghe WHERE TenDanhMuc = N'Quản lý sản phẩm & Dự án')
    INSERT INTO DanhMucNghe (TenDanhMuc) VALUES (N'Quản lý sản phẩm & Dự án');
GO

/* ============================================================
   2. BỔ SUNG ĐỊA ĐIỂM CHI TIẾT (DiaDiem)
   ============================================================ */
PRINT N'--> Đang đồng bộ danh mục địa điểm làm việc...';

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 7')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'TP. Hồ Chí Minh', N'Quận 7');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'TP. Thủ Đức')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'TP. Hồ Chí Minh', N'TP. Thủ Đức');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Bình Thạnh')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'TP. Hồ Chí Minh', N'Bình Thạnh');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Tân Bình')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'TP. Hồ Chí Minh', N'Tân Bình');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Ba Đình')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Hà Nội', N'Ba Đình');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Nam Từ Liêm')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Hà Nội', N'Nam Từ Liêm');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Hoàn Kiếm')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Hà Nội', N'Hoàn Kiếm');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Đống Đa')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Hà Nội', N'Đống Đa');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Đà Nẵng' AND QuanHuyen = N'Sơn Trà')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Đà Nẵng', N'Sơn Trà');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Đà Nẵng' AND QuanHuyen = N'Ngũ Hành Sơn')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Đà Nẵng', N'Ngũ Hành Sơn');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Bình Dương' AND QuanHuyen = N'Thủ Dầu Một')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Bình Dương', N'Thủ Dầu Một');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Cần Thơ' AND QuanHuyen = N'Bình Thủy')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Cần Thơ', N'Bình Thủy');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Hải Phòng' AND QuanHuyen = N'Hồng Bàng')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Hải Phòng', N'Hồng Bàng');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Đồng Nai' AND QuanHuyen = N'Biên Hòa')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Đồng Nai', N'Biên Hòa');

IF NOT EXISTS (SELECT 1 FROM DiaDiem WHERE TinhThanhPho = N'Bắc Ninh' AND QuanHuyen = N'Từ Sơn')
    INSERT INTO DiaDiem (TinhThanhPho, QuanHuyen) VALUES (N'Bắc Ninh', N'Từ Sơn');
GO

/* ============================================================
   3. BỔ SUNG KỸ NĂNG CHUYÊN MÔN HOT TRÊN THỊ TRƯỜNG (KyNang)
   ============================================================ */
PRINT N'--> Đang đồng bộ danh mục kỹ năng chuyên môn...';

DECLARE @Skills TABLE (Ten NVARCHAR(90));
INSERT INTO @Skills VALUES
    (N'React.js'), (N'TypeScript'), (N'Next.js'), (N'Vue.js'), (N'Node.js'),
    (N'Golang'), (N'Python'), (N'Spring Boot'), (N'.NET Core'), (N'Docker'),
    (N'Kubernetes'), (N'AWS'), (N'CI/CD Automation'), (N'PostgreSQL'), (N'Redis'),
    (N'Kafka'), (N'Figma'), (N'UI/UX Design'), (N'Design System'), (N'Power BI'),
    (N'Machine Learning'), (N'Generative AI & LLM'), (N'Flutter'), (N'React Native'),
    (N'Kế toán thuế'), (N'Kế toán tài chính & IFRS'), (N'Quản trị nhân sự'), (N'Bán hàng B2B'),
    (N'SEO / SEM'), (N'Google Analytics'), (N'Đàm phán & Thuyết trình'), (N'Tiếng Nhật (N2/N3)'),
    (N'An toàn thông tin (Cyber Security)'), (N'Penetration Testing'), (N'Quản lý chuỗi cung ứng'),
    (N'Logistics & Kho bãi'), (N'C/C++ Embedded'), (N'Business Analysis (BA)'),
    (N'Apache Spark & Big Data'), (N'Quản lý sản phẩm (Product Management)'),
    (N'Motion Graphics & Video Editing'), (N'Adobe Photoshop & Illustrator');

INSERT INTO KyNang (TenKyNang)
SELECT Ten FROM @Skills s
WHERE NOT EXISTS (SELECT 1 FROM KyNang k WHERE k.TenKyNang = s.Ten);
GO

/* ============================================================
   4. BỔ SUNG CÁC DOANH NGHIỆP HÀNG ĐẦU VIỆT NAM (CongTy)
   ============================================================ */
PRINT N'--> Đang bổ sung danh sách doanh nghiệp hàng đầu...';

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Tập đoàn Công nghệ VNG (VNG Corporation)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Tập đoàn Công nghệ VNG (VNG Corporation)',
    N'Kỳ lân công nghệ đầu tiên tại Việt Nam, tiên phong xây dựng hệ sinh thái số với Zalo, ZaloPay, VNGGames và VNG Cloud, phục vụ hơn 100 triệu người dùng toàn cầu.',
    N'https://vng.com.vn',
    N'vng_logo.png',
    N'1000+ nhân viên',
    N'Công nghệ thông tin / Internet',
    N'VNG Campus, Đường số 13, Khu chế xuất Tân Thuận, Quận 7, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Công ty TNHH Phần mềm FPT (FPT Software)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Công ty TNHH Phần mềm FPT (FPT Software)',
    N'Công ty xuất khẩu phần mềm và cung cấp dịch vụ chuyển đổi số lớn nhất Đông Nam Á, hiện diện tại 30 quốc gia với các giải pháp AI, Cloud, Automotive và Enterprise Software.',
    N'https://fptsoftware.com',
    N'fpt_software.png',
    N'1000+ nhân viên',
    N'Xuất khẩu phần mềm & Chuyển đổi số',
    N'Tòa nhà F-Town 3, Đường D2, Khu Công nghệ cao, TP. Thủ Đức, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Công ty CP Dịch vụ Di động Trực tuyến (MoMo)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Công ty CP Dịch vụ Di động Trực tuyến (MoMo)',
    N'Fintech kỳ lân và siêu ứng dụng tài chính số 1 Việt Nam, mang đến trải nghiệm thanh toán, đầu tư tích lũy và chuyển tiền thông minh, an toàn cho hơn 31 triệu người dùng.',
    N'https://momo.vn',
    N'momo_logo.png',
    N'1000+ nhân viên',
    N'Fintech / Thanh toán số',
    N'Tòa nhà Phú Mỹ Hưng, Hoàng Văn Thái, Tân Phú, Quận 7, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Công ty TNHH Shopee Việt Nam')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Công ty TNHH Shopee Việt Nam',
    N'Nền tảng thương mại điện tử hàng đầu khu vực Đông Nam Á và Đài Loan, cung cấp hệ sinh thái mua sắm toàn diện tích hợp ShopeeFood, ShopeePay và Shopee Logistics.',
    N'https://shopee.vn',
    N'shopee_logo.png',
    N'1000+ nhân viên',
    N'Thương mại điện tử & Logistics',
    N'Tòa nhà Saigon Centre Tower 2, 67 Lê Lợi, Bến Nghé, Quận 1, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank Digital)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank Digital)',
    N'Ngân hàng tiên phong về chuyển đổi số với chiến lược Dữ liệu - Số hóa - Nhân tài, cung cấp giải pháp tài chính vượt trội cho hàng triệu khách hàng cá nhân và doanh nghiệp.',
    N'https://techcombank.com',
    N'techcombank.png',
    N'1000+ nhân viên',
    N'Ngân hàng số & Tài chính',
    N'Techcombank Tower, 6 Quang Trung, Trần Hưng Đạo, Hoàn Kiếm, Hà Nội'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Tập đoàn Công nghiệp - Viễn thông Quân đội (Viettel Solutions)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Tập đoàn Công nghiệp - Viễn thông Quân đội (Viettel Solutions)',
    N'Tổng công ty Giải pháp Doanh nghiệp Viettel, đơn vị chủ lực kiến tạo chính phủ số, kinh tế số và xã hội số, đi đầu trong nghiên cứu 5G, IoT, AI và An ninh mạng.',
    N'https://viettel.vn',
    N'viettel_logo.png',
    N'1000+ nhân viên',
    N'Viễn thông & Giải pháp số',
    N'Tòa nhà Viettel, Số 1 Giang Văn Minh, Kim Mã, Ba Đình, Hà Nội'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Công ty Cổ phần Sữa Việt Nam (Vinamilk)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Công ty Cổ phần Sữa Việt Nam (Vinamilk)',
    N'Doanh nghiệp sữa hàng đầu Việt Nam và Top 40 công ty sữa lớn nhất thế giới, nổi tiếng với môi trường làm việc lý tưởng, chuỗi trang trại chuẩn quốc tế và chế độ đãi ngộ vượt trội.',
    N'https://vinamilk.com.vn',
    N'vinamilk.png',
    N'1000+ nhân viên',
    N'Sản xuất tiêu dùng & Bán lẻ',
    N'Số 10 Tân Trào, Tân Phú, Quận 7, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Công ty Cổ phần Tiki (Tiki Corporation)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Công ty Cổ phần Tiki (Tiki Corporation)',
    N'Nền tảng thương mại điện tử đáng tin cậy với văn hóa cam kết hàng chính hãng 100%, tiên phong phát triển hệ thống giao hàng siêu tốc TikiNOW và hạ tầng chuỗi cung ứng tự động hóa.',
    N'https://tiki.vn',
    N'tiki_logo.png',
    N'500-1000 nhân viên',
    N'E-commerce & Logistics',
    N'Tòa nhà Viettel Complex, 285 Cách Mạng Tháng Tám, Quận 10, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'KMS Technology Vietnam')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'KMS Technology Vietnam',
    N'Công ty dịch vụ công nghệ thông tin Hoa Kỳ tại Việt Nam, chuyên cung cấp giải pháp phát triển phần mềm, kiểm thử tự động, tư vấn chuyển đổi đám mây và vườn ươm sản phẩm khởi nghiệp.',
    N'https://kms-technology.com',
    N'kms_logo.png',
    N'500-1000 nhân viên',
    N'Dịch vụ phần mềm & Tư vấn công nghệ',
    N'Central Park Building, 117 Nguyễn Du, Bến Thành, Quận 1, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Enouvo Space & Technology Đà Nẵng')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Enouvo Space & Technology Đà Nẵng',
    N'Hệ sinh thái công nghệ sáng tạo hàng đầu miền Trung, chuyên thiết kế sản phẩm số, phát triển ứng dụng di động đa nền tảng và cung cấp không gian làm việc số cho cộng đồng quốc tế.',
    N'https://enouvo.com',
    N'enouvo_logo.png',
    N'50-100 nhân viên',
    N'Thiết kế & Phần mềm số',
    N'15 Tạ Mỹ Duật, An Hải Bắc, Sơn Trà, TP. Đà Nẵng'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Ngân hàng TMCP Quân Đội (MBBank)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Ngân hàng TMCP Quân Đội (MBBank)',
    N'Một trong những định chế tài chính hàng đầu Việt Nam, bứt phá mạnh mẽ với App MBBank phục vụ hơn 25 triệu khách hàng và hệ sinh thái ngân hàng số toàn diện.',
    N'https://mbbank.com.vn',
    N'mbbank_logo.png',
    N'1000+ nhân viên',
    N'Ngân hàng & Dịch vụ tài chính',
    N'Tòa nhà MB Grand Tower, 63 Lê Văn Lương, Cầu Giấy, Hà Nội'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Công ty Cổ phần MISA (MISA Joint Stock Company)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Công ty Cổ phần MISA (MISA Joint Stock Company)',
    N'Doanh nghiệp công nghệ thông tin tiên phong cung cấp giải pháp chuyển đổi số trong quản lý tài chính kế toán và quản trị doanh nghiệp, phục vụ hơn 250,000 tổ chức tại Việt Nam.',
    N'https://misa.vn',
    N'misa_logo.png',
    N'1000+ nhân viên',
    N'Phần mềm doanh nghiệp SaaS & ERP',
    N'Tòa nhà MISA, Lô 5 Công viên phần mềm Quang Trung, Quận 12, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Tập đoàn Masan (WinCommerce - Masan Group)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Tập đoàn Masan (WinCommerce - Masan Group)',
    N'Nhà bán lẻ hiện đại hàng đầu Việt Nam sở hữu chuỗi siêu thị WinMart và WinMart+ với hơn 3,600 điểm bán, kết nối chuỗi cung ứng nông sản thực phẩm sạch tới mọi gia đình.',
    N'https://masangroup.com',
    N'masan_logo.png',
    N'1000+ nhân viên',
    N'Bán lẻ hiện đại & Tiêu dùng nhanh (FMCG)',
    N'Tòa nhà MPlaza Saigon, 39 Lê Duẩn, Bến Nghé, Quận 1, TP. Hồ Chí Minh'
);

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy = N'Trung tâm Không gian mạng Viettel (Viettel Cyber Security & AI)')
INSERT INTO CongTy (TenCongTy, MoTa, Website, Logo, QuyMo, NganhNghe, DiaChi) VALUES
(
    N'Trung tâm Không gian mạng Viettel (Viettel Cyber Security & AI)',
    N'Đơn vị chuyên trách số một Việt Nam về giám sát an toàn thông tin (SOC), nghiên cứu trí tuệ nhân tạo (AI), mô hình ngôn ngữ lớn tiếng Việt và phòng chống tấn công mạng quốc tế.',
    N'https://viettelcybersecurity.com',
    N'viettel_cyber.png',
    N'500-1000 nhân viên',
    N'An ninh mạng & Nghiên cứu Trí tuệ nhân tạo',
    N'Tòa nhà The Light, Tố Hữu, Trung Văn, Nam Từ Liêm, Hà Nội'
);
GO

/* ============================================================
   5. BỔ SUNG NGƯỜI DÙNG: NHÀ TUYỂN DỤNG & ỨNG VIÊN (NguoiDung, NhaTuyenDung, UngVien)
   ============================================================ */
PRINT N'--> Đang bổ sung tài khoản người dùng thực tế...';

-- 5.1 Nhà tuyển dụng các công ty lớn
DECLARE @Employers TABLE (
    Email NVARCHAR(90),
    HoTen NVARCHAR(90),
    Phone VARCHAR(12),
    TenCongTy NVARCHAR(140),
    ChucVu NVARCHAR(90)
);

INSERT INTO @Employers VALUES
(N'recruitment@vng.com.vn', N'Đặng Mai Trang', '0912111001', N'Tập đoàn Công nghệ VNG (VNG Corporation)', N'Head of Talent Acquisition'),
(N'hr.recruit@fptsoftware.com', N'Nguyễn Quốc Bảo', '0912111002', N'Công ty TNHH Phần mềm FPT (FPT Software)', N'Tech Talent Acquisition Manager'),
(N'careers@momo.vn', N'Võ Thị Mỹ Linh', '0912111003', N'Công ty CP Dịch vụ Di động Trực tuyến (MoMo)', N'Senior HR Business Partner'),
(N'tuyendung@shopee.vn', N'Lê Minh Khôi', '0912111004', N'Công ty TNHH Shopee Việt Nam', N'Lead Talent Partner'),
(N'talent@techcombank.com.vn', N'Trần Thu Thảo', '0912111005', N'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank Digital)', N'Head of Digital Talent'),
(N'hr@viettel.vn', N'Phan Thanh Tùng', '0912111006', N'Tập đoàn Công nghiệp - Viễn thông Quân đội (Viettel Solutions)', N'Trưởng phòng Tuyển dụng & Đãi ngộ'),
(N'hr@vinamilk.com.vn', N'Hoàng Yến Nhi', '0912111007', N'Công ty Cổ phần Sữa Việt Nam (Vinamilk)', N'Talent Acquisition Specialist'),
(N'hr@tiki.vn', N'Ngô Bích Phương', '0912111008', N'Công ty Cổ phần Tiki (Tiki Corporation)', N'People & Culture Lead'),
(N'careers@kms-technology.com', N'Đỗ Minh Quân', '0912111009', N'KMS Technology Vietnam', N'Principal Technical Recruiter'),
(N'hr@enouvo.com', N'Nguyễn Hoàng Kim', '0912111010', N'Enouvo Space & Technology Đà Nẵng', N'HR Operations Lead'),
(N'hr@mbbank.com.vn', N'Bùi Thùy Dung', '0912111011', N'Ngân hàng TMCP Quân Đội (MBBank)', N'Head of Digital Talent Acquisition'),
(N'tuyendung@misa.vn', N'Lê Quốc Huy', '0912111012', N'Công ty Cổ phần MISA (MISA Joint Stock Company)', N'Trưởng ban Tuyển dụng Toàn quốc'),
(N'careers@winmart.masangroup.com', N'Hoàng Ngọc Bích', '0912111013', N'Tập đoàn Masan (WinCommerce - Masan Group)', N'HR Operations Manager'),
(N'ai-careers@viettel.vn', N'Đào Quốc Toàn', '0912111014', N'Trung tâm Không gian mạng Viettel (Viettel Cyber Security & AI)', N'Lead AI & Cyber Recruiter');

DECLARE @eEmail NVARCHAR(90), @eName NVARCHAR(90), @ePhone VARCHAR(12), @eCName NVARCHAR(140), @eTitle NVARCHAR(90);
DECLARE empCursor CURSOR LOCAL FAST_FORWARD FOR SELECT Email, HoTen, Phone, TenCongTy, ChucVu FROM @Employers;
OPEN empCursor;
FETCH NEXT FROM empCursor INTO @eEmail, @eName, @ePhone, @eCName, @eTitle;

WHILE @@FETCH_STATUS = 0
BEGIN
    IF NOT EXISTS (SELECT 1 FROM NguoiDung WHERE Email = @eEmail)
    BEGIN
        INSERT INTO NguoiDung (Email, MatKhau, HoTen, SoDienThoai, AnhDaiDien, VaiTro, TrangThai)
        VALUES (@eEmail, N'123456', @eName, @ePhone, N'avatar_default.png', N'NhaTuyenDung', N'HoatDong');

        DECLARE @newNtdId INT = SCOPE_IDENTITY();
        DECLARE @targetCId INT = (SELECT MaCongTy FROM CongTy WHERE TenCongTy = @eCName);

        IF @targetCId IS NOT NULL
        BEGIN
            INSERT INTO NhaTuyenDung (MaNTD, MaCongTy, ChucVu)
            VALUES (@newNtdId, @targetCId, @eTitle);
        END
    END
    FETCH NEXT FROM empCursor INTO @eEmail, @eName, @ePhone, @eCName, @eTitle;
END
CLOSE empCursor;
DEALLOCATE empCursor;

-- 5.2 Ứng viên tài năng thực tế
DECLARE @Candidates TABLE (
    Email NVARCHAR(90),
    HoTen NVARCHAR(90),
    Phone VARCHAR(12),
    NgaySinh DATE,
    GioiTinh NVARCHAR(5),
    DiaChi NVARCHAR(190)
);

INSERT INTO @Candidates VALUES
(N'dung.nguyen@gmail.com', N'Nguyễn Tiến Dũng', '0903112233', '1998-04-12', N'Nam', N'Tầng 6, Landmark 81, Bình Thạnh, TP. Hồ Chí Minh'),
(N'mai.le@gmail.com', N'Lê Hoàng Mai', '0903223344', '2000-09-24', N'Nu', N'185 Nguyễn Đình Chiểu, Quận 3, TP. Hồ Chí Minh'),
(N'khoa.tran@gmail.com', N'Trần Đăng Khoa', '0903334455', '1996-11-05', N'Nam', N'Tòa nhà Keangnam, Mễ Trì, Nam Từ Liêm, Hà Nội'),
(N'huong.pham@gmail.com', N'Phạm Thu Hương', '0903445566', '1999-02-18', N'Nu', N'22 Láng Hạ, Đống Đa, Hà Nội'),
(N'tuan.vu@gmail.com', N'Vũ Anh Tuấn', '0903556677', '1995-07-30', N'Nam', N'72 Hàm Nghi, Hải Châu, TP. Đà Nẵng'),
(N'linh.do@gmail.com', N'Đỗ Thùy Linh', '0903667788', '2001-03-15', N'Nu', N'45 Đại lộ Hòa Bình, Ninh Kiều, Cần Thơ'),
(N'phuc.hoang@gmail.com', N'Hoàng Gia Phúc', '0903778899', '1997-12-08', N'Nam', N'Khu đô thị Sala, TP. Thủ Đức, TP. Hồ Chí Minh'),
(N'ngoc.bui@gmail.com', N'Bùi Bích Ngọc', '0903889900', '2002-06-20', N'Nu', N'88 Cầu Giấy, Quan Hoa, Cầu Giấy, Hà Nội'),
(N'phuong.tran@gmail.com', N'Trần Bích Phương', '0903990011', '1994-08-14', N'Nu', N'Khu đô thị Vạn Phúc, TP. Thủ Đức, TP. Hồ Chí Minh'),
(N'hung.le@gmail.com', N'Lê Mạnh Hùng', '0903990022', '1996-03-25', N'Nam', N'12 Kim Mã, Ba Đình, Hà Nội'),
(N'quynh.dao@gmail.com', N'Đào Thúy Quỳnh', '0903990033', '1998-10-11', N'Nu', N'28 Duy Tân, Cầu Giấy, Hà Nội'),
(N'duc.nguyen@gmail.com', N'Nguyễn Minh Đức', '0903990044', '1997-05-19', N'Nam', N'48 Võ Văn Kiệt, Sơn Trà, TP. Đà Nẵng'),
(N'thanh.vo@gmail.com', N'Võ Quốc Thành', '0903990055', '1995-11-03', N'Nam', N'Đại lộ Bình Dương, Phú Hòa, Thủ Dầu Một, Bình Dương');

DECLARE @cEmail NVARCHAR(90), @cName NVARCHAR(90), @cPhone VARCHAR(12), @cDob DATE, @cGen NVARCHAR(5), @cAddr NVARCHAR(190);
DECLARE candCursor CURSOR LOCAL FAST_FORWARD FOR SELECT Email, HoTen, Phone, NgaySinh, GioiTinh, DiaChi FROM @Candidates;
OPEN candCursor;
FETCH NEXT FROM candCursor INTO @cEmail, @cName, @cPhone, @cDob, @cGen, @cAddr;

WHILE @@FETCH_STATUS = 0
BEGIN
    IF NOT EXISTS (SELECT 1 FROM NguoiDung WHERE Email = @cEmail)
    BEGIN
        INSERT INTO NguoiDung (Email, MatKhau, HoTen, SoDienThoai, AnhDaiDien, VaiTro, TrangThai)
        VALUES (@cEmail, N'123456', @cName, @cPhone, N'candidate_avatar.png', N'UngVien', N'HoatDong');

        DECLARE @newCandId INT = SCOPE_IDENTITY();
        INSERT INTO UngVien (MaUngVien, NgaySinh, GioiTinh, DiaChi)
        VALUES (@newCandId, @cDob, @cGen, @cAddr);
    END
    FETCH NEXT FROM candCursor INTO @cEmail, @cName, @cPhone, @cDob, @cGen, @cAddr;
END
CLOSE candCursor;
DEALLOCATE candCursor;
GO

/* ============================================================
   6. BỔ SUNG HỒ SƠ ỨNG VIÊN CHUYÊN NGHIỆP (HoSo)
   ============================================================ */
PRINT N'--> Đang bổ sung hồ sơ CV chuyên môn...';

DECLARE @CvList TABLE (
    CandidateEmail NVARCHAR(90),
    TenHoSo NVARCHAR(140),
    FileDinhKem NVARCHAR(245)
);

INSERT INTO @CvList VALUES
(N'dung.nguyen@gmail.com', N'CV Senior Backend Engineer (Go & Microservices)', N'NguyenTienDung_Backend_Go.pdf'),
(N'dung.nguyen@gmail.com', N'CV Cloud Solutions Architect', N'NguyenTienDung_Cloud_AWS.pdf'),
(N'mai.le@gmail.com', N'Portfolio & CV Senior UI/UX Designer', N'LeHoangMai_UIUX_ProductDesign.pdf'),
(N'khoa.tran@gmail.com', N'CV Lead Data Analyst & BI Specialist', N'TranDangKhoa_Data_Analyst.pdf'),
(N'huong.pham@gmail.com', N'CV Chuyên viên Tuyển dụng & HRBP', N'PhamThuHuong_HRBP.pdf'),
(N'tuan.vu@gmail.com', N'CV DevOps Engineer & CI/CD Specialist', N'VuAnhTuan_DevOps_SRE.pdf'),
(N'linh.do@gmail.com', N'CV Chuyên viên Phát triển Thị trường B2B', N'DoThuyLinh_B2B_Sales.pdf'),
(N'phuc.hoang@gmail.com', N'CV Mobile Engineer (Flutter & iOS)', N'HoangGiaPhuc_Mobile_Flutter.pdf'),
(N'ngoc.bui@gmail.com', N'CV Chuyên viên Chăm sóc Khách hàng & Vận hành', N'BuiBichNgoc_CSKH.pdf'),
(N'phuong.tran@gmail.com', N'CV Kế toán trưởng & Quản trị Tài chính Doanh nghiệp', N'TranBichPhuong_KeToanTruong.pdf'),
(N'hung.le@gmail.com', N'CV Senior Machine Learning & Generative AI Engineer', N'LeManhHung_AI_LLM.pdf'),
(N'quynh.dao@gmail.com', N'CV Chuyên viên Quản lý Khách hàng Doanh nghiệp (SME & Corporate RM)', N'DaoThuyQuynh_BankRM.pdf'),
(N'duc.nguyen@gmail.com', N'CV Security Engineer & Penetration Tester (OSCP)', N'NguyenMinhDuc_CyberSec.pdf'),
(N'thanh.vo@gmail.com', N'CV Quản lý Kho vận & Điều phối Chuỗi cung ứng', N'VoQuocThanh_SupplyChain.pdf');

DECLARE @cvEmail NVARCHAR(90), @cvTitle NVARCHAR(140), @cvFile NVARCHAR(245);
DECLARE cvCursor CURSOR LOCAL FAST_FORWARD FOR SELECT CandidateEmail, TenHoSo, FileDinhKem FROM @CvList;
OPEN cvCursor;
FETCH NEXT FROM cvCursor INTO @cvEmail, @cvTitle, @cvFile;

WHILE @@FETCH_STATUS = 0
BEGIN
    DECLARE @uId INT = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = @cvEmail);
    IF @uId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM HoSo WHERE MaUngVien = @uId AND TenHoSo = @cvTitle)
    BEGIN
        INSERT INTO HoSo (MaUngVien, TenHoSo, FileDinhKem, TrangThai)
        VALUES (@uId, @cvTitle, @cvFile, N'Cong khai');
    END
    FETCH NEXT FROM cvCursor INTO @cvEmail, @cvTitle, @cvFile;
END
CLOSE cvCursor;
DEALLOCATE cvCursor;
GO

/* ============================================================
   7. BỔ SUNG CÁC TIN TUYỂN DỤNG THỰC TẾ ĐANG HOẠT ĐỘNG (TinTuyenDung)
   ============================================================ */
PRINT N'--> Đang bổ sung danh sách tin tuyển dụng chất lượng cao...';

-- 7.1 VNG Corporation - Frontend
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Lead Frontend Architect (React.js & TypeScript)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'recruitment@vng.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'IT - Phần mềm'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 7'),
        N'VNG Campus, Đường số 13, Khu chế xuất Tân Thuận, Quận 7',
        N'Lead Frontend Architect (React.js & TypeScript)',
        N'• Dẫn dắt kiến trúc Frontend đa nền tảng cho hệ sinh thái Zalo với hơn 75 triệu người dùng tích cực.
• Thiết kế và tối ưu hóa hệ thống Design System dùng chung, cải thiện hiệu năng Core Web Vitals chuẩn 95+.
• Định hướng công nghệ, xây dựng quy chuẩn mã nguồn sạch và dẫn dắt đội ngũ kỹ sư Frontend 12 thành viên.
• Phối hợp với Product Director và Security Architect để đảm bảo độ bảo mật cấp ngân hàng cho các tính năng giao dịch.',
        N'• Tối thiểu 5 năm kinh nghiệm làm việc chuyên sâu với React.js, TypeScript, Next.js và State Management hiện đại.
• Có kiến trúc tư duy vững vàng về Micro-Frontends, Web Performance Optimization và CI/CD Automation.
• Kinh nghiệm dẫn dắt đội ngũ từ 5 kỹ sư trở lên, khả năng giao tiếp và giải quyết bài toán phức tạp tốt.
• Tiếng Anh giao tiếp và đọc hiểu tài liệu chuyên ngành lưu loát.',
        N'• Mức thu nhập cạnh tranh từ 45 – 75 triệu VNĐ cùng chương trình ESOP cổ phần thưởng hiệu suất năm.
• Cấp mới MacBook Pro M3 Max và trợ cấp thiết bị văn phòng làm việc tại nhà.
• Gói bảo hiểm sức khỏe VIP toàn diện cho bản thân và người thân trong gia đình.
• Làm việc tại VNG Campus chuẩn 5 sao: hồ bơi vô cực, phòng gym chuyên nghiệp, căng tin phục vụ ăn 3 bữa miễn phí.',
        45000000, 75000000, 2, N'Toan thoi gian', N'Team Lead / Trưởng nhóm',
        '2026-10-10', '2027-01-31', N'Dang tuyen'
    );
END

-- 7.2 MoMo - Backend
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Senior Backend Engineer (Golang & High-load Microservices)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'careers@momo.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Ngân hàng & Fintech'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 7'),
        N'Tòa nhà Phú Mỹ Hưng, Hoàng Văn Thái, Tân Phú, Quận 7',
        N'Senior Backend Engineer (Golang & High-load Microservices)',
        N'• Xây dựng và mở rộng hệ thống xử lý giao dịch thanh toán tốc độ cao (TPS 50,000+) với độ trễ dưới 50ms.
• Thiết kế kiến trúc Event-Driven Microservices sử dụng Apache Kafka, Redis Clustering và PostgreSQL.
• Tham gia xử lý sự cố cấp độ hệ thống, tối ưu hóa bộ nhớ và tài nguyên máy chủ phân tán.
• Hợp tác chặt chẽ với đội ngũ DevOps và Data Platform để triển khai hệ thống an toàn.',
        N'• Tối thiểu 4 năm kinh nghiệm lập trình Backend, trong đó có ít nhất 2 năm làm việc chuyên sâu với Golang.
• Am hiểu sâu sắc về Concurrency, Goroutines, Channels, Memory Management và Profiling trong Go.
• Kinh nghiệm thực chiến với hệ thống phân tán, caching đa tầng, message queue và database indexing.
• Tư duy phân tích bài toán logic, chịu được áp lực cao trong các dịp chiến dịch siêu mua sắm.',
        N'• Mức lương hấp dẫn 35 – 60 triệu VNĐ/tháng, xét tăng lương 2 lần/năm.
• Thưởng tháng 13 cam kết và thưởng KPIs hiệu suất hàng quý lên đến 3 tháng lương.
• Chế độ làm việc linh hoạt (Hybrid 2 ngày WFH/tuần).
• Gói đào tạo chuyên sâu và tài trợ 100% chi phí thi các chứng chỉ quốc tế (AWS, CKA, CKS).',
        35000000, 60000000, 3, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-12', '2026-12-31', N'Dang tuyen'
    );
END

-- 7.3 Shopee Việt Nam - UI/UX
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Senior UI/UX Product Designer (E-commerce Mobile App)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'tuyendung@shopee.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Thiết kế UI/UX & Sáng tạo'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 1'),
        N'Saigon Centre Tower 2, 67 Lê Lợi, Bến Nghé, Quận 1',
        N'Senior UI/UX Product Designer (E-commerce Mobile App)',
        N'• Nghiên cứu hành vi người dùng, vẽ bản đồ hành trình khách hàng (Customer Journey Map) và cải thiện tỷ lệ chuyển đổi.
• Thiết kế giao diện chi tiết (Wireframes, High-fidelity UI, Interactive Prototypes) cho ứng dụng Shopee trên iOS và Android.
• Duy trì và đóng góp vào Shopee Global Design System, đảm bảo tính đồng nhất trên mọi điểm chạm số.
• Thực hiện A/B Testing, phân tích số liệu tương tác cùng các Product Managers và Data Scientists.',
        N'• Có từ 3 năm kinh nghiệm Product Design/UX-UI chuyên sâu cho ứng dụng di động có lượng người dùng lớn.
• Thành thạo Figma, Design Tokens, Auto-layout, Variables và các công cụ prototyping nâng cao.
• Có tư duy thẩm mỹ hiện đại, bám sát các xu hướng thiết kế toàn cầu và thấu hiểu tâm lý mua sắm trực tuyến.
• Đính kèm Portfolio/Behance các dự án thực tế khi nộp hồ sơ.',
        N'• Thu nhập từ 28 – 45 triệu VNĐ + Thưởng hiệu suất dự án theo quý.
• Phụ cấp ăn trưa, voucher mua sắm hàng tháng trên Shopee và ShopeeFood.
• Môi trường đa quốc gia năng động, cơ hội luân chuyển công tác tại các trụ sở Singapore/Thái Lan.
• Bảo hiểm sức khỏe quốc tế hạn mức cao và teambuilding định kỳ hàng quý.',
        28000000, 45000000, 2, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-15', '2027-01-15', N'Dang tuyen'
    );
END

-- 7.4 FPT Software - Java Cloud
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Kỹ sư Phần mềm Java Spring Boot & Cloud AWS')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr.recruit@fptsoftware.com')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'IT - Phần mềm'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'TP. Thủ Đức'),
        N'Tòa nhà F-Town 3, Đường D2, Khu Công nghệ cao, TP. Thủ Đức',
        N'Kỹ sư Phần mềm Java Spring Boot & Cloud AWS',
        N'• Tham gia phát triển các dự án trọng điểm cho khách hàng tài chính, ngân hàng và logistics tại thị trường Mỹ và Nhật Bản.
• Xây dựng RESTful API và dịch vụ backend trên nền tảng Java 17/21, Spring Boot 3 và Hibernate/JPA.
• Triển khai container hóa ứng dụng với Docker, Kubernetes và giám sát hệ thống trên AWS Cloud.
• Thực hiện unit test, integration test với độ phủ mã nguồn đạt chuẩn trên 80%.',
        N'• Từ 2 đến 5 năm kinh nghiệm lập trình Java chuyên nghiệp với hệ sinh thái Spring (Core, Boot, Security, Cloud).
• Nắm vững kiến thức về kiến trúc Microservices, cơ sở dữ liệu quan hệ (PostgreSQL, SQL Server) và NoSQL.
• Ưu tiên ứng viên có chứng chỉ AWS Certified Developer / Solutions Architect hoặc kinh nghiệm làm việc onsite.
• Khả năng đọc hiểu tài liệu và giao tiếp tốt bằng tiếng Anh hoặc tiếng Nhật.',
        N'• Mức lương thỏa đáng từ 22 – 40 triệu VNĐ tùy theo năng lực đánh giá qua phỏng vấn.
• Cơ hội đi công tác và làm việc dài hạn tại Nhật Bản, Hoa Kỳ, châu Âu.
• Xe buýt đưa đón nhân viên tại các quận trong thành phố.
• Gói bảo hiểm sức khỏe FPT Care cho bản thân và người thân trong gia đình.',
        22000000, 40000000, 5, N'Toan thoi gian', N'Middle (2-4 năm)',
        '2026-10-08', '2026-12-31', N'Dang tuyen'
    );
END

-- 7.5 Techcombank Digital - Data Analyst
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Senior Data Analyst / Chuyên viên Phân tích Dữ liệu Ngân hàng số')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'talent@techcombank.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Phân tích dữ liệu & AI'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Hoàn Kiếm'),
        N'Techcombank Tower, 6 Quang Trung, Hoàn Kiếm, Hà Nội',
        N'Senior Data Analyst / Chuyên viên Phân tích Dữ liệu Ngân hàng số',
        N'• Phân tích hành vi chi tiêu, tín dụng và thói quen sử dụng ứng dụng của khách hàng cá nhân và SME.
• Xây dựng các báo cáo tương tác (Interactive Dashboard) trên Power BI và Tableau phục vụ quyết định kinh doanh của ban điều hành.
• Phối hợp cùng Data Engineering trích xuất, làm sạch và xử lý các tập dữ liệu lớn hàng terabyte trên Data Lakehouse.
• Xây dựng các mô hình phân khúc khách hàng, dự đoán tỷ lệ rời bỏ (Churn Rate) và đề xuất chiến lược giữ chân.',
        N'• Tối thiểu 3 năm kinh nghiệm trong vai trò Data Analyst, Data Specialist tại các tổ chức ngân hàng, fintech hoặc bảo hiểm.
• Thành thạo SQL nâng cao (Window functions, CTE, Indexing), Power BI và có khả năng lập trình Python cơ bản.
• Tư duy phản biện sắc bén, hiểu biết về các chỉ số tài chính, bán lẻ và đo lường trải nghiệm khách hàng.
• Tốt nghiệp đại học chuyên ngành Toán tin, Khoa học dữ liệu, Thống kê, Tài chính hoặc CNTT.',
        N'• Thu nhập từ 28 – 48 triệu VNĐ/tháng + Lương tháng 13 + Thưởng hiệu quả kinh doanh từ 2 – 5 tháng lương.
• Làm việc tại trụ sở biểu tượng Techcombank Tower chuẩn công nghệ hiện đại.
• Gói bảo hiểm sức khỏe VIP và lãi suất ưu đãi đặc biệt cho vay mua nhà/mua ô tô.
• Chương trình đào tạo chuyên môn định kỳ cùng các chuyên gia tài chính quốc tế.',
        28000000, 48000000, 2, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-14', '2027-01-20', N'Dang tuyen'
    );
END

-- 7.6 Viettel Solutions - DevOps
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr@viettel.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'An toàn thông tin & Mạng'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Ba Đình'),
        N'Tòa nhà Viettel, Số 1 Giang Văn Minh, Kim Mã, Ba Đình, Hà Nội',
        N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)',
        N'• Vận hành và mở rộng hạ tầng Cloud quy mô lớn phục vụ các dự án chính phủ điện tử và trung tâm dữ liệu thông minh.
• Tự động hóa chu trình CI/CD với GitLab CI, Jenkins, ArgoCD và kiểm thử mã nguồn Infrastructure as Code (Terraform, Ansible).
• Quản lý và giám sát cụm Kubernetes (EKS/On-premise K8s), triển khai hệ thống cảnh báo với Prometheus và Grafana.
• Tối ưu hóa chi phí đám mây và nâng cao độ an toàn thông tin theo các tiêu chuẩn ISO 27001.',
        N'• Từ 3 năm kinh nghiệm về DevOps, Cloud hoặc System Administrator.
• Thành thạo Linux, containerization (Docker, Podman) và điều phối vùng chứa với Kubernetes.
• Kinh nghiệm thực tế với các nhà cung cấp đám mây (AWS, GCP, Viettel Cloud).
• Có chứng chỉ CKA, CKAD hoặc AWS Certified Solutions Architect là một lợi thế lớn.',
        N'• Mức đãi ngộ từ 30 – 55 triệu VNĐ/tháng, thưởng lễ tết và thưởng dự án hàng năm hấp dẫn.
• Cơ hội tham gia vào các dự án chuyển đổi số quốc gia có sức ảnh hưởng sâu rộng.
• Chế độ chăm sóc sức khỏe toàn diện và nghỉ dưỡng thường niên tại các resort 5 sao.
• Môi trường nghiên cứu làm chủ công nghệ cao, kỷ luật và chuyên nghiệp.',
        30000000, 55000000, 3, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-16', '2027-02-15', N'Dang tuyen'
    );
END

-- 7.7 KMS Technology - .NET Vue
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Senior Fullstack Engineer (.NET Core & Vue.js)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'careers@kms-technology.com')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'IT - Phần mềm'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 1'),
        N'Tòa nhà Central Park, 117 Nguyễn Du, Bến Thành, Quận 1',
        N'Senior Fullstack Engineer (.NET Core & Vue.js)',
        N'• Thiết kế và phát triển các sản phẩm phần mềm SaaS phục vụ khách hàng y tế và bảo hiểm tại thị trường Bắc Mỹ.
• Xây dựng kiến trúc Backend mạnh mẽ với C# .NET 8, Clean Architecture và Entity Framework Core.
• Phát triển giao diện người dùng hiện đại, phản hồi nhanh với Vue 3, Pinia và TypeScript.
• Tích hợp hệ thống thanh toán quốc tế và thiết kế API theo chuẩn OpenAPI/Swagger.',
        N'• Từ 4 năm kinh nghiệm phát triển phần mềm Fullstack, có thế mạnh về C# / .NET Core và Vue.js hoặc React.
• Thành thạo lập trình hướng đối tượng (OOP), các nguyên lý SOLID và Design Patterns.
• Kỹ năng giao tiếp và làm việc trực tiếp bằng tiếng Anh với khách hàng và kỹ sư quốc tế.
• Tinh thần trách nhiệm cao, chủ động trong việc đề xuất cải tiến kỹ thuật.',
        N'• Thu nhập từ 32 – 52 triệu VNĐ/tháng + Chương trình thưởng dự án theo quý.
• 18 ngày phép có hưởng lương hàng năm và chính sách WFH linh hoạt.
• Không gian làm việc chuẩn quốc tế với máy pha cafe chuyên dụng, đồ ăn nhẹ miễn phí cả ngày.
• Bảo hiểm y tế quốc tế cho cả gia đình (vợ/chồng và con cái).',
        32000000, 52000000, 2, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-18', '2027-01-31', N'Dang tuyen'
    );
END

-- 7.8 Tiki Corporation - Marketing
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Growth Marketing Manager / Trưởng nhóm Marketing Tăng trưởng')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr@tiki.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Marketing'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Bình Thạnh'),
        N'Tòa nhà Viettel Complex, 285 Cách Mạng Tháng Tám, Quận 10',
        N'Growth Marketing Manager / Trưởng nhóm Marketing Tăng trưởng',
        N'• Lập kế hoạch và thực thi chiến lược thu hút khách hàng mới (User Acquisition) và giữ chân khách hàng (Retention) cho Tiki.
• Tối ưu hóa hiệu quả các kênh Performance Marketing: Google Ads, Meta Ads, TikTok Shop và Affiliate Network.
• Phân tích hành trình khách hàng (Funnel Analysis) và chỉ số CAC/LTV để tối ưu hóa ngân sách hàng tỷ đồng/tháng.
• Dẫn dắt đội ngũ 6 chuyên viên Digital Marketing thực hiện các chiến dịch mùa mua sắm lớn (11.11, 12.12, Tết).',
        N'• Tối thiểu 4 năm kinh nghiệm về Digital / Growth Marketing, trong đó có ít nhất 1 năm ở vị trí Team Lead.
• Thành thạo các công cụ phân tích số liệu: Google Analytics 4, AppsFlyer, Mixpanel và SQL cơ bản.
• Có tư duy số liệu (Data-driven mindset), nhạy bén với các xu hướng tiếp thị số và thương mại điện tử.
• Kỹ năng lãnh đạo, giao tiếp truyền cảm hứng và quản lý ngân sách chặt chẽ.',
        N'• Thu nhập từ 28 – 45 triệu VNĐ/tháng + Thưởng chỉ số tăng trưởng (KPI Bonus).
• Trợ cấp mua sắm ưu đãi nhân viên Tiki và các dịch vụ thuộc hệ sinh thái.
• Môi trường làm việc cởi mở, tôn trọng sáng kiến cá nhân và khuyến khích thử nghiệm cái mới.
• Chế độ du lịch công ty 5 sao và bảo hiểm chăm sóc sức khỏe toàn diện.',
        28000000, 45000000, 1, N'Toan thoi gian', N'Team Lead / Trưởng nhóm',
        '2026-10-15', '2026-12-25', N'Dang tuyen'
    );
END

-- 7.9 Vinamilk - Nhân sự
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Chuyên viên Tuyển dụng & Quản trị Nhân tài Cao cấp')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr@vinamilk.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Nhân sự'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 7'),
        N'Số 10 Tân Trào, Tân Phú, Quận 7, TP. Hồ Chí Minh',
        N'Chuyên viên Tuyển dụng & Quản trị Nhân tài Cao cấp',
        N'• Chịu trách nhiệm toàn trình quy trình thu hút nhân tài (Talent Acquisition) cho khối văn phòng và các nhà máy sản xuất.
• Xây dựng và duy trì mạng lưới ứng viên tiềm năng cho các vị trí quản lý và chuyên gia cấp cao.
• Triển khai các chiến dịch xây dựng thương hiệu nhà tuyển dụng (Employer Branding) tại các trường đại học danh tiếng.
• Phân tích số liệu tuyển dụng (Time-to-hire, Cost-per-hire) để tối ưu hóa nguồn lực nhân sự.',
        N'• Tối thiểu 3 năm kinh nghiệm trong lĩnh vực tuyển dụng nhân sự (đặc biệt ưu tiên ngành FMCG, Bán lẻ hoặc Sản xuất).
• Kỹ năng phỏng vấn dựa trên năng lực (Competency-based Interview) và thấu hiểu tâm lý nhân sự.
• Kỹ năng giao tiếp xuất sắc, tác phong chuyên nghiệp, tiếng Anh lưu loát.
• Tốt nghiệp Đại học chuyên ngành Quản trị nhân sự, Kinh tế, Ngoại thương hoặc Luật.',
        N'• Thu nhập từ 20 – 32 triệu VNĐ/tháng + Lương tháng 13 + Thưởng hiệu quả hoạt động kinh doanh hàng năm rất tốt.
• Được cấp phát sản phẩm dinh dưỡng Vinamilk định kỳ hàng tháng.
• Làm việc trong Top 1 Nơi làm việc tốt nhất Việt Nam với đầy đủ cơ sở vật chất hiện đại.
• Chế độ khám sức khỏe định kỳ VIP tại các bệnh viện hàng đầu.',
        20000000, 32000000, 2, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-11', '2027-01-10', N'Dang tuyen'
    );
END

-- 7.10 Enouvo Space & Technology Đà Nẵng - Mobile
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Kỹ sư Lập trình Di động (Flutter & iOS Swift)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr@enouvo.com')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'IT - Phần mềm'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Đà Nẵng' AND QuanHuyen = N'Sơn Trà'),
        N'15 Tạ Mỹ Duật, An Hải Bắc, Sơn Trà, TP. Đà Nẵng',
        N'Kỹ sư Lập trình Di động (Flutter & iOS Swift)',
        N'• Phát triển các ứng dụng di động đa nền tảng chất lượng cao cho khách hàng quốc tế (Úc, Singapore, Canada).
• Xây dựng giao diện mượt mà theo thiết kế Figma và kết nối hệ thống RESTful API / GraphQL.
• Tối ưu hiệu năng ứng dụng, tốc độ khởi động và quản lý bộ nhớ trên các thiết bị di động tầm trung và cao cấp.
• Đóng gói và phát hành ứng dụng lên App Store và Google Play Store tuân thủ các chính sách mới nhất.',
        N'• Tối thiểu 2 năm kinh nghiệm phát triển ứng dụng di động với Flutter hoặc Native iOS (Swift).
• Nắm vững kiến thức về State Management (Bloc, Provider, Riverpod) và Clean Architecture.
• Khả năng tự chủ trong công việc, ham học hỏi và tiếp thu công nghệ mới nhanh chóng.
• Tiếng Anh giao tiếp tốt trong môi trường làm việc quốc tế.',
        N'• Mức lương từ 18 – 35 triệu VNĐ/tháng tùy theo kinh nghiệm và trình độ thực tế.
• Không gian làm việc sáng tạo sát bờ biển Đà Nẵng, miễn phí trà, cafe và đồ ăn nhẹ.
• Cơ hội tham gia các sự kiện công nghệ và chương trình giao lưu văn hóa quốc tế.
• Chế độ du lịch hè thường niên và phụ cấp rèn luyện thể thao hàng tháng.',
        18000000, 35000000, 2, N'Toan thoi gian', N'Middle (2-4 năm)',
        '2026-10-17', '2027-02-28', N'Dang tuyen'
    );
END

-- 7.11 VNG Corporation - Remote QA Automation
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Chuyên viên Kỹ thuật Đảm bảo Chất lượng (QA Automation Playwright)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'recruitment@vng.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'IT - Phần mềm'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 1'),
        N'Làm việc từ xa (100% Remote toàn quốc)',
        N'Chuyên viên Kỹ thuật Đảm bảo Chất lượng (QA Automation Playwright)',
        N'• Xây dựng và duy trì khung kiểm thử tự động hóa (Automation Framework) cho các ứng dụng web và mobile với Playwright và Selenium.
• Viết kịch bản kiểm thử API tự động, tích hợp vào chu trình CI/CD pipeline để phát hiện lỗi sớm.
• Phối hợp với đội ngũ phát triển để tái hiện lỗi, phân tích nguyên nhân gốc rễ và đề xuất giải pháp cải thiện chất lượng sản phẩm.
• Tham gia kiểm thử hiệu năng (Performance/Stress Test) với k6 hoặc JMeter.',
        N'• Từ 2 đến 4 năm kinh nghiệm trong lĩnh vực kiểm thử phần mềm tự động (Automation Testing).
• Thành thạo lập trình JavaScript/TypeScript hoặc Python phục vụ viết mã kiểm thử tự động.
• Hiểu biết sâu sắc về các mô hình kiểm thử Agile, CI/CD và công cụ quản trị lỗi Jira.
• Tỉ mỉ, cẩn thận và có tư duy logic phản biện sắc bén.',
        N'• Thu nhập từ 20 – 35 triệu VNĐ/tháng, chế độ 100% Remote linh hoạt.
• Phụ cấp đường truyền Internet và thiết bị làm việc tại nhà.
• Toàn bộ chế độ bảo hiểm sức khỏe VIP và thưởng cuối năm như nhân viên làm việc tại văn phòng.',
        20000000, 35000000, 2, N'Tu xa', N'Middle (2-4 năm)',
        '2026-10-18', '2027-01-31', N'Dang tuyen'
    );
END

-- 7.12 Shopee - Bán hàng / Account Management
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Chuyên viên Tư vấn & Chăm sóc Khách hàng Doanh nghiệp (B2B Key Account)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'tuyendung@shopee.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Kinh doanh - Bán hàng'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 1'),
        N'Saigon Centre, 67 Lê Lợi, Bến Nghé, Quận 1',
        N'Chuyên viên Tư vấn & Chăm sóc Khách hàng Doanh nghiệp (B2B Key Account)',
        N'• Quản lý và phát triển mối quan hệ hợp tác với các nhãn hàng đối tác chiến lược (Official Stores/Shopee Mall).
• Tư vấn giải pháp tăng trưởng doanh số, tối ưu hóa gian hàng và tham gia các chiến dịch Mega Sale trên Shopee.
• Giải quyết các vướng mắc trong quá trình vận hành, logistics và xử lý khiếu nại của đối tác.
• Phân tích báo cáo kinh doanh định kỳ và đề xuất chiến lược phát triển ngành hàng.',
        N'• Tối thiểu 1-3 năm kinh nghiệm trong lĩnh vực B2B Sales, Account Management, E-commerce hoặc Dịch vụ khách hàng.
• Kỹ năng đàm phán, thuyết phục và xử lý tình huống linh hoạt.
• Giao tiếp tự tin, khả năng chịu áp lực doanh số và thái độ cầu thị.',
        N'• Mức lương từ 14 – 25 triệu VNĐ/tháng (Lương cứng + Thưởng hoa hồng theo doanh số).
• Được đào tạo bài bản về thương mại điện tử chuyên sâu từ tập đoàn Sea Group.
• Làm việc trong môi trường trẻ trung, sáng tạo và chế độ đãi ngộ hàng đầu ngành bán lẻ số.',
        14000000, 25000000, 4, N'Toan thoi gian', N'Chuyên viên',
        '2026-10-16', '2027-01-31', N'Dang tuyen'
    );
END

-- 7.13 Viettel Cyber Security & AI - Generative AI & LLM
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Senior Generative AI & LLM Engineer (RAG & PyTorch)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'ai-careers@viettel.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Phân tích dữ liệu & AI'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Nam Từ Liêm'),
        N'Tòa nhà The Light, Tố Hữu, Trung Văn, Nam Từ Liêm, Hà Nội',
        N'Senior Generative AI & LLM Engineer (RAG & PyTorch)',
        N'• Nghiên cứu, huấn luyện và tinh chỉnh (Fine-tuning) các mô hình ngôn ngữ lớn tiếng Việt và đa ngữ phục vụ khối doanh nghiệp.
• Xây dựng giải pháp hỏi đáp thông minh RAG (Retrieval-Augmented Generation) với Vector Database (Milvus/Qdrant) và LangChain.
• Tối ưu hóa suy luận mô hình (Quantization, TensorRT-LLM, vLLM) phục vụ hàng chục ngàn yêu cầu đồng thời.
• Tham gia công bố các bài báo khoa học và bằng sáng chế công nghệ AI tại các hội thảo quốc tế.',
        N'• Tối thiểu 3 năm kinh nghiệm về Machine Learning / Deep Learning, có kinh nghiệm thực chiến với PyTorch hoặc TensorFlow.
• Nắm vững kiến trúc Transformer, Prompt Engineering, RLHF và kỹ thuật đánh giá chất lượng mô hình LLM.
• Khả năng lập trình Python xuất sắc, tư duy thuật toán và toán học (Đại số tuyến tính, Xác suất thống kê) vững vàng.
• Tốt nghiệp Đại học / Thạc sĩ chuyên ngành Khoa học máy tính, Trí tuệ nhân tạo hoặc Toán tin.',
        N'• Mức thu nhập từ 40 – 70 triệu VNĐ/tháng + Thưởng nghiên cứu khoa học và sáng kiến kỹ thuật định kỳ.
• Làm việc trên hạ tầng siêu máy tính GPU NVIDIA H100/A100 hàng đầu Đông Nam Á.
• Cơ hội bảo vệ đề tài tiến sĩ và giao lưu cùng các chuyên gia AI đầu ngành.
• Gói bảo hiểm sức khỏe quốc tế và kỳ nghỉ dưỡng chuẩn quân đội cao cấp.',
        40000000, 70000000, 3, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-18', '2027-02-28', N'Dang tuyen'
    );
END

-- 7.14 Vinamilk - Kế toán Tổng hợp & Thuế
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Kế toán Tổng hợp & Lập Báo cáo Tài chính Thuế')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr@vinamilk.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Kế toán'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 7'),
        N'Tòa nhà Vinamilk, Số 10 Tân Trào, Tân Phú, Quận 7',
        N'Kế toán Tổng hợp & Lập Báo cáo Tài chính Thuế',
        N'• Kiểm tra, đối chiếu số liệu chi tiết và tổng hợp giữa các đơn vị nội bộ, kho bãi và nhà máy sản xuất.
• Lập tờ khai thuế GTGT, TNCN, TNDN và các báo cáo quyết toán thuế định kỳ theo đúng quy định pháp luật.
• Tham gia lập Báo cáo tài chính hợp nhất quý/năm theo chuẩn mực kế toán Việt Nam (VAS) và IFRS.
• Làm việc trực tiếp với đoàn thanh tra thuế và các kiểm toán viên độc lập Big 4.',
        N'• Tốt nghiệp Đại học chuyên ngành Kế toán - Kiểm toán, Tài chính doanh nghiệp (Kinh tế Quốc dân, ĐH Kinh tế TP.HCM...).
• Tối thiểu 3 năm kinh nghiệm ở vị trí Kế toán tổng hợp trong các doanh nghiệp sản xuất hoặc phân phối quy mô lớn.
• Sử dụng thành thạo phần mềm ERP SAP / Oracle và Excel nâng cao.
• Trung thực, cẩn trọng, chịu được áp lực cao trong các kỳ khóa sổ và quyết toán.',
        N'• Thu nhập từ 18 – 28 triệu VNĐ/tháng + Lương tháng 13 + Thưởng kết quả kinh doanh vượt trội.
• Phúc lợi sản phẩm sữa dinh dưỡng Vinamilk hàng tháng cho cả gia đình.
• Làm việc tại trụ sở chuẩn quốc tế, xe đưa đón theo tuyến và căng tin phục vụ ăn trưa miễn phí.
• Chế độ du lịch hè thường niên tại resort 5 sao.',
        18000000, 28000000, 2, N'Toan thoi gian', N'Chuyên viên',
        '2026-10-15', '2027-01-31', N'Dang tuyen'
    );
END

-- 7.15 MBBank - Quản lý Khách hàng Doanh nghiệp
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Chuyên viên Quản lý Khách hàng Doanh nghiệp Lớn (Corporate Banking RM)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr@mbbank.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Ngân hàng & Fintech'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Cầu Giấy'),
        N'MB Grand Tower, 63 Lê Văn Lương, Cầu Giấy, Hà Nội',
        N'Chuyên viên Quản lý Khách hàng Doanh nghiệp Lớn (Corporate Banking RM)',
        N'• Tìm kiếm, tiếp cận và phát triển danh mục khách hàng doanh nghiệp quy mô vừa và lớn (SME & Large Corporate).
• Thẩm định phương án kinh doanh, phân tích báo cáo tài chính và đề xuất hạn mức tín dụng phù hợp.
• Tư vấn các giải pháp tài trợ thương mại, thanh toán quốc tế, phái sinh tỷ giá và quản lý dòng tiền số B2B.
• Theo dõi tình hình sử dụng vốn, kiểm soát chất lượng tín dụng và phòng ngừa rủi ro nợ xấu.',
        N'• Tốt nghiệp Đại học chuyên ngành Tài chính - Ngân hàng, Ngoại thương, Kinh tế quốc tế.
• Có từ 2 đến 5 năm kinh nghiệm làm Quan hệ Khách hàng Doanh nghiệp (RM) tại các ngân hàng thương mại.
• Kỹ năng phân tích tài chính doanh nghiệp sắc bén, nắm vững luật các tổ chức tín dụng.
• Kỹ năng đàm phán, giao tiếp thuyết phục và khả năng mở rộng mạng lưới quan hệ kinh doanh tốt.',
        N'• Lương cứng 20 – 35 triệu VNĐ/tháng + Thưởng kinh doanh theo hiệu suất (Tổng thu nhập 35 – 55 triệu/tháng).
• Thưởng các ngày lễ, tết, sinh nhật ngân hàng từ 3 – 5 tháng lương/năm.
• Môi trường làm việc số năng động, hỗ trợ tối đa bởi hệ thống phê duyệt tự động eKYC / Smart Lending.
• Gói bảo hiểm MB Care và lãi suất vay mua nhà/xe ưu đãi đặc biệt cho cán bộ nhân viên.',
        20000000, 45000000, 3, N'Toan thoi gian', N'Chuyên viên',
        '2026-10-17', '2027-02-15', N'Dang tuyen'
    );
END

-- 7.16 MoMo - Product Owner
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Senior Product Owner / Trưởng nhóm Phát triển Sản phẩm Fintech')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'careers@momo.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Quản lý sản phẩm & Dự án'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 7'),
        N'Tòa nhà Phú Mỹ Hưng, Hoàng Văn Thái, Tân Phú, Quận 7',
        N'Senior Product Owner / Trưởng nhóm Phát triển Sản phẩm Fintech',
        N'• Chịu trách nhiệm về tầm nhìn, lộ trình phát triển (Product Roadmap) và hiệu quả kinh doanh của các sản phẩm thanh toán trên Ví MoMo.
• Phân tích hành vi người dùng, xác định các điểm nghẽn trải nghiệm và đề xuất các tính năng mới mang tính đột phá.
• Viết tài liệu đặc tả sản phẩm (PRD, User Stories, Acceptance Criteria) và quản lý Product Backlog.
• Dẫn dắt nhóm Scrum liên chức năng (Engineers, UI/UX Designers, QA, Data Analysts) hoàn thành Sprint đúng cam kết.',
        N'• Tối thiểu 4 năm kinh nghiệm làm Product Owner hoặc Product Manager cho các sản phẩm số (B2C Mobile App, Fintech, E-commerce).
• Am hiểu sâu sắc quy trình thanh toán trực tuyến, cổng thanh toán và các quy định pháp lý ngành Fintech.
• Tư duy lấy người dùng làm trung tâm (User-centric) kết hợp tư duy số liệu (Data-driven) mạnh mẽ.
• Chứng chỉ CSPO, PSPO hoặc kinh nghiệm triển khai Agile/Scrum bài bản là điểm cộng lớn.',
        N'• Mức lương từ 35 – 60 triệu VNĐ/tháng + Thưởng hiệu quả sản phẩm (Product Incentive).
• Được trao quyền tự chủ cao trong việc quyết định định hướng tính năng sản phẩm.
• Chính sách làm việc Hybrid linh hoạt, cấp phát MacBook Pro thế hệ mới.
• Chế độ chăm sóc sức khỏe toàn diện cho gia đình.',
        35000000, 60000000, 2, N'Toan thoi gian', N'Team Lead / Trưởng nhóm',
        '2026-10-18', '2027-01-20', N'Dang tuyen'
    );
END

-- 7.17 Viettel Cyber Security - Pentester
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Chuyên gia Đánh giá An toàn Thông tin & Pentest (Cybersecurity Specialist)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr@viettel.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'An toàn thông tin & Mạng'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Ba Đình'),
        N'Tòa nhà Viettel, Số 1 Giang Văn Minh, Kim Mã, Ba Đình, Hà Nội',
        N'Chuyên gia Đánh giá An toàn Thông tin & Pentest (Cybersecurity Specialist)',
        N'• Thực hiện kiểm thử xâm nhập (Penetration Testing) ứng dụng Web, API, Mobile và hệ thống hạ tầng mạng của các khách hàng trọng yếu.
• Phát hiện, khai thác và chứng minh các lỗ hổng bảo mật nghiêm trọng (OWASP Top 10, Zero-day) trước khi kẻ tấn công lợi dụng.
• Viết báo cáo đánh giá rủi ro kỹ thuật và tư vấn giải pháp khắc phục triệt để cho đội ngũ phát triển.
• Tham gia các chương trình Bug Bounty quốc tế và diễn tập thực chiến phòng thủ an ninh mạng Red Team / Blue Team.',
        N'• Tối thiểu 3 năm kinh nghiệm chuyên sâu về Penetration Testing, Ethical Hacking hoặc Security Assessment.
• Sở hữu các chứng chỉ bảo mật uy tín: OSCP, OSCE, CEH Practical, CISSP hoặc tương đương.
• Thành thạo các công cụ: Burp Suite Pro, Metasploit, Nmap, Wireshark và có khả năng viết mã khai thác (Exploit POC) bằng Python/C.
• Đam mê nghiên cứu bảo mật, tinh thần trách nhiệm và đạo đức nghề nghiệp chuẩn mực.',
        N'• Mức thu nhập từ 35 – 65 triệu VNĐ/tháng, thưởng đặc biệt khi tìm ra các lỗ hổng Zero-day quốc tế.
• Được tham gia các hội thảo bảo mật hàng đầu thế giới: Black Hat, DEF CON, HITB...
• Môi trường nghiên cứu làm chủ công nghệ cao cùng các chuyên gia bảo mật hàng đầu Việt Nam.
• Cơ hội thăng tiến rộng mở vào các vị trí Security Architect hoặc Head of Pentest.',
        35000000, 65000000, 2, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-17', '2027-02-28', N'Dang tuyen'
    );
END

-- 7.18 MISA - Tư vấn B2B SaaS
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Chuyên viên Tư vấn Giải pháp Phần mềm Kế toán & Quản trị Doanh nghiệp (B2B SaaS)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'tuyendung@misa.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Kinh doanh - Bán hàng'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Cầu Giấy'),
        N'Tòa nhà MISA, Ngõ 82 Duy Tân, Dịch Vọng Hậu, Cầu Giấy, Hà Nội',
        N'Chuyên viên Tư vấn Giải pháp Phần mềm Kế toán & Quản trị Doanh nghiệp (B2B SaaS)',
        N'• Tiếp cận các khách hàng doanh nghiệp (Giám đốc, Kế toán trưởng, HR Manager) qua dữ liệu khách hàng tiềm năng được cấp sẵn.
• Khảo sát nhu cầu quản lý thực tế, demo giới thiệu tính năng giải pháp chuyển đổi số (MISA AMIS, meInvoice, MISA SalaGov).
• Xây dựng báo giá, đàm phán hợp đồng, phối hợp bộ phận kỹ thuật triển khai và bàn giao phần mềm cho khách hàng.
• Chăm sóc khách hàng sau bán hàng, tái ký hợp đồng dịch vụ thuê bao đám mây (Cloud SaaS Subscription).',
        N'• Tốt nghiệp Cao đẳng/Đại học chuyên ngành Kinh tế, Quản trị kinh doanh, Tài chính kế toán hoặc CNTT.
• Có từ 1 năm kinh nghiệm bán hàng B2B, tư vấn giải pháp phần mềm, tài chính hoặc bảo hiểm.
• Kỹ năng giao tiếp tự tin, thuyết phục tốt, giọng nói truyền cảm và chịu được áp lực doanh số.
• Tinh thần chiến binh, mong muốn phát triển sự nghiệp trong ngành công nghệ thông tin.',
        N'• Lương cứng từ 12 – 18 triệu VNĐ + Hoa hồng doanh số cao không giới hạn (Thu nhập trung bình 20 – 40 triệu/tháng).
• Được đào tạo bài bản trong Học viện bán hàng MISA về kiến thức quản trị doanh nghiệp và kỹ năng chốt sale đỉnh cao.
• Môi trường làm việc văn hóa sẻ chia, trẻ trung và nhiều hoạt động văn nghệ thể thao sôi nổi.
• Cơ hội thăng tiến lên Trưởng nhóm / Trưởng phòng kinh doanh sau 6 tháng - 1 năm.',
        15000000, 35000000, 5, N'Toan thoi gian', N'Chuyên viên',
        '2026-10-18', '2027-01-31', N'Dang tuyen'
    );
END

-- 7.19 Masan WinCommerce - Supply Chain Supervisor
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Giám sát Điều phối Vận hành Chuỗi cung ứng & Kho bãi (Supply Chain Logistics)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'careers@winmart.masangroup.com')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Vận hành & Chuỗi cung ứng'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Bình Dương' AND QuanHuyen = N'Thủ Dầu Một'),
        N'Trung tâm Phân phối WinMart Miền Nam, KCN VSIP 1, Thuận An / Thủ Dầu Một, Bình Dương',
        N'Giám sát Điều phối Vận hành Chuỗi cung ứng & Kho bãi (Supply Chain Logistics)',
        N'• Quản lý và điều phối toàn bộ hoạt động nhập - lưu kho - soạn hàng - xuất hàng tại Trung tâm phân phối (DC) quy mô 30,000m2.
• Giám sát quy trình bảo quản hàng nông sản, thực phẩm tươi sống đạt chuẩn nhiệt độ và vệ sinh an toàn thực phẩm.
• Phối hợp với đội ngũ vận tải lập lộ trình giao hàng tối ưu, đảm bảo tỷ lệ giao hàng đúng giờ (On-time Delivery) trên 98% cho các siêu thị WinMart.
• Quản lý đội ngũ 40 nhân viên kho, phân công ca kíp và kiểm soát chi phí hao hụt hàng hóa.',
        N'• Tốt nghiệp Đại học chuyên ngành Logistics, Quản lý chuỗi cung ứng, Kinh tế hoặc Kỹ thuật công nghiệp.
• Tối thiểu 3 năm kinh nghiệm quản lý vận hành kho bãi hoặc chuỗi cung ứng tại các công ty bán lẻ hoặc 3PL lớn.
• Nắm vững các phần mềm quản lý kho WMS (Infor, Manhattan, SAP) và quy trình kiểm kê 5S.
• Khả năng xử lý sự cố linh hoạt, kỹ năng quản lý con người và chịu được môi trường làm việc ca linh hoạt.',
        N'• Thu nhập từ 20 – 35 triệu VNĐ/tháng + Phụ cấp ca đêm và thưởng hoàn thành chỉ số KPI kho.
• Xe đưa đón nhân viên hàng ngày từ trung tâm TP. Hồ Chí Minh đi Bình Dương.
• Ưu đãi giảm giá 15% khi mua sắm tại toàn bộ hệ thống siêu thị WinMart và WinMart+ trên toàn quốc.
• Bảo hiểm sức khỏe cao cấp và cơ hội thăng tiến lên Giám đốc Trung tâm phân phối.',
        20000000, 35000000, 2, N'Toan thoi gian', N'Team Lead / Trưởng nhóm',
        '2026-10-16', '2027-02-10', N'Dang tuyen'
    );
END

-- 7.20 FPT Software - Automotive Embedded Đà Nẵng
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Kỹ sư Lập trình Nhúng C/C++ cho Hệ thống Ô tô Thông minh (Automotive Embedded)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr.recruit@fptsoftware.com')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'IT - Phần mềm'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Đà Nẵng' AND QuanHuyen = N'Sơn Trà'),
        N'FPT Complex Đà Nẵng, Đường Nam Kỳ Khởi Nghĩa, Hòa Hải, Ngũ Hành Sơn / Sơn Trà',
        N'Kỹ sư Lập trình Nhúng C/C++ cho Hệ thống Ô tô Thông minh (Automotive Embedded)',
        N'• Tham gia thiết kế và lập trình phần mềm nhúng (Embedded Software) cho hệ thống điều khiển điện tử ô tô (ECU) của các hãng xe hàng đầu thế giới.
• Phát triển các module phần mềm theo kiến trúc AUTOSAR Classic / Adaptive trên ngôn ngữ C/C++.
• Thực hiện cấu hình và kiểm thử các giao thức truyền thông mạng trên xe: CAN, LIN, FlexRay, Automotive Ethernet.
• Phân tích yêu cầu chức năng theo chuẩn an toàn chức năng ISO 26262 và quy trình ASPICE.',
        N'• Tốt nghiệp Đại học chuyên ngành Điện tử viễn thông, Kỹ thuật máy tính, Cơ điện tử hoặc CNTT.
• Có từ 2 đến 5 năm kinh nghiệm lập trình C/C++ trên các dòng vi điều khiển 16/32-bit (STM32, NXP, Renesas, Infineon).
• Hiểu biết về hệ điều hành thời gian thực (RTOS, FreeRTOS) và kiến trúc vi xử lý ARM Cortex.
• Có kinh nghiệm với AUTOSAR hoặc chứng chỉ an toàn chức năng là một lợi thế cực lớn.',
        N'• Mức lương từ 22 – 45 triệu VNĐ/tháng (Thỏa thuận theo năng lực thực tế).
• Cơ hội làm việc onsite dài hạn tại Nhật Bản, Đức, Hàn Quốc hoặc Hoa Kỳ.
• Làm việc trong khuôn viên xanh FPT Complex Đà Nẵng hiện đại với sân bóng đá, bể bơi, phòng gym.
• Chế độ bảo hiểm FPT Care cho toàn gia đình và học bổng cho con em nhân viên tại FPT Schools.',
        22000000, 45000000, 4, N'Toan thoi gian', N'Middle (2-4 năm)',
        '2026-10-18', '2027-01-31', N'Dang tuyen'
    );
END

-- 7.21 VNG - Creative Designer
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Senior Graphic & Motion Designer (Sáng tạo Truyền thông Thương hiệu)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'recruitment@vng.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Thiết kế UI/UX & Sáng tạo'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Quận 7'),
        N'VNG Campus, Tân Thuận Đông, Quận 7, TP. Hồ Chí Minh',
        N'Senior Graphic & Motion Designer (Sáng tạo Truyền thông Thương hiệu)',
        N'• Sáng tạo các ấn phẩm đồ họa tĩnh và chuyển động (Motion Graphics, 2D/3D Animations) cho các chiến dịch marketing lớn của ZaloPay và VNGGames.
• Thiết kế Key Visual, Storyboard, Banner quảng cáo tương tác và Video viral đa nền tảng (TikTok, YouTube, Facebook).
• Giữ vững và nâng tầm tính đồng nhất nhận diện thương hiệu cho các sản phẩm công nghệ của tập đoàn.
• Phối hợp cùng Creative Director và Brand Managers lên ý tưởng kịch bản cho các sự kiện ra mắt sản phẩm mới.',
        N'• Tối thiểu 3 năm kinh nghiệm Graphic & Motion Design trong môi trường Agency sáng tạo hoặc công ty công nghệ.
• Thành thạo bộ công cụ Adobe Creative Cloud: After Effects, Premiere Pro, Photoshop, Illustrator và phần mềm 3D (Blender/Cinema 4D).
• Tư duy thẩm mỹ thị giác hiện đại, nhạy bén với phong cách thiết kế tương lai (Cyberpunk, Glassmorphism, 3D Clay).
• Đính kèm Portfolio/Showreel các sản phẩm thiết kế thực tế khi nộp hồ sơ.',
        N'• Thu nhập từ 22 – 38 triệu VNĐ/tháng + Thưởng chiến dịch dự án theo quý.
• Cấp phát máy trạm đồ họa chuyên dụng cấu hình khủng (Mac Studio M2 Max / PC RTX 4090).
• Môi trường tôn trọng tuyệt đối sự sáng tạo và cá tính nghệ thuật riêng biệt.
• Ăn 3 bữa miễn phí tại Campus 5 sao, phòng tập Yoga và rạp chiếu phim nội bộ.',
        22000000, 38000000, 2, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-17', '2027-02-15', N'Dang tuyen'
    );
END

-- 7.22 Tiki - SEO & Content Strategy
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Trưởng nhóm SEO & Chiến lược Nội dung Số (SEO & Content Strategy Lead)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'hr@tiki.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Marketing'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Bình Thạnh'),
        N'Tòa nhà Viettel Complex, 285 Cách Mạng Tháng Tám, Quận 10',
        N'Trưởng nhóm SEO & Chiến lược Nội dung Số (SEO & Content Strategy Lead)',
        N'• Xây dựng và thực thi chiến lược SEO tổng thể nhằm tăng trưởng lưu lượng truy cập tự nhiên (Organic Traffic) cho hàng triệu sản phẩm trên Tiki.vn.
• Tối ưu hóa Technical SEO chuyên sâu: Crawl Budget, Core Web Vitals, Schema Markup và kiến trúc liên kết nội bộ (Internal Linking).
• Định hướng chiến lược Content Marketing chuẩn SEO, dẫn dắt đội ngũ 5 cộng tác viên và biên tập viên nội dung số.
• Theo dõi thứ hạng từ khóa, phân tích đối thủ cạnh tranh bằng Ahrefs, SEMrush, Google Search Console và GA4.',
        N'• Tối thiểu 3 năm kinh nghiệm làm SEO chuyên nghiệp, có ít nhất 1 năm kinh nghiệm quản lý đội nhóm SEO.
• Đã từng triển khai thành công các dự án SEO quy mô lớn (Large-scale E-commerce Website trên 1 triệu organic visits/tháng).
• Hiểu rõ thuật toán xếp hạng của Google và xu hướng tìm kiếm AI Search (Generative Search Experience).
• Kỹ năng phân tích số liệu nhạy bén, khả năng phối hợp hiệu quả với đội ngũ lập trình Frontend và Product.',
        N'• Mức lương từ 20 – 32 triệu VNĐ/tháng + Thưởng chỉ số tăng trưởng lưu lượng truy cập quý.
• Cơ hội làm chủ chiến lược SEO cho một trong những nền tảng thương mại điện tử lớn nhất Việt Nam.
• Làm việc trong môi trường văn hóa mở, năng động, khuyến khích sáng kiến đổi mới.
• Chế độ du lịch hàng năm và bảo hiểm sức khỏe cao cấp Tiki Care.',
        20000000, 32000000, 1, N'Toan thoi gian', N'Team Lead / Trưởng nhóm',
        '2026-10-18', '2027-01-25', N'Dang tuyen'
    );
END

-- 7.23 Techcombank - Business Analyst
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Chuyên viên Phân tích Nghiệp vụ Tài chính - Ngân hàng (Business Analyst - BA)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'talent@techcombank.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'IT - Phần mềm'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'Hà Nội' AND QuanHuyen = N'Hoàn Kiếm'),
        N'Techcombank Tower, 6 Quang Trung, Hoàn Kiếm, Hà Nội',
        N'Chuyên viên Phân tích Nghiệp vụ Tài chính - Ngân hàng (Business Analyst - BA)',
        N'• Đóng vai trò cầu nối chuyên môn giữa các khối kinh doanh ngân hàng (Thẻ, Tín dụng, Tiền gửi số) và đội ngũ kỹ sư phát triển phần mềm.
• Khảo sát, thu thập yêu cầu người dùng, phân tích quy trình nghiệp vụ và xây dựng giải pháp số hóa toàn trình (Digital End-to-end).
• Soạn thảo tài liệu đặc tả yêu cầu kinh doanh (BRD), đặc tả chức năng phần mềm (FSD) và vẽ biểu đồ luồng quy trình UML/BPMN.
• Hỗ trợ đội ngũ QA/QC lên kịch bản kiểm thử và trực tiếp điều phối quy trình nghiệm thu người dùng (UAT).',
        N'• Tốt nghiệp Đại học chuyên ngành Tài chính ngân hàng, Hệ thống thông tin quản lý (MIS) hoặc Công nghệ thông tin.
• Tối thiểu 3 năm kinh nghiệm trong vai trò Business Analyst (BA) trong ngành Ngân hàng, Chứng khoán, Bảo hiểm hoặc Fintech.
• Hiểu biết sâu sắc về các sản phẩm ngân hàng bán lẻ: Core Banking, Internet Banking, Cho vay tiêu dùng tự động.
• Kỹ năng giao tiếp xuất sắc, tiếng Anh chuyên ngành lưu loát, tư duy logic phản biện mạch lạc.',
        N'• Thu nhập từ 25 – 45 triệu VNĐ/tháng + Lương tháng 13 + Thưởng kinh doanh định kỳ theo năng lực.
• Làm việc tại tòa nhà thông minh đẳng cấp Techcombank Tower trung tâm thủ đô Hà Nội.
• Cơ hội tham gia vào các dự án chuyển đổi số tài chính quy mô hàng trăm triệu USD.
• Chế độ vay ưu đãi đặc quyền dành cho cán bộ nhân viên và gói chăm sóc sức khỏe VIP.',
        25000000, 45000000, 3, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-18', '2027-02-20', N'Dang tuyen'
    );
END

-- 7.24 VNG Corporation - Big Data Engineer
IF NOT EXISTS (SELECT 1 FROM TinTuyenDung WHERE TieuDe = N'Senior Data Engineer / Kỹ sư Nền tảng Dữ liệu Lớn (Big Data - Spark & Kafka)')
BEGIN
    INSERT INTO TinTuyenDung (
        MaNTD, MaDanhMuc, MaDiaDiem, DiaChiChiTiet, TieuDe,
        MoTaCongViec, YeuCau, QuyenLoi,
        MucLuongMin, MucLuongMax, SoLuongTuyen, LoaiHinh, CapBac,
        NgayDang, NgayHetHan, TrangThai
    ) VALUES (
        (SELECT MaNTD FROM NhaTuyenDung WHERE MaNTD = (SELECT MaNguoiDung FROM NguoiDung WHERE Email = N'recruitment@vng.com.vn')),
        (SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc = N'Phân tích dữ liệu & AI'),
        (SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho = N'TP. Hồ Chí Minh' AND QuanHuyen = N'Tân Bình'),
        N'Khu Công nghệ cao / Tòa nhà Flemington, Lê Đại Hành, Quận 11 / Tân Bình',
        N'Senior Data Engineer / Kỹ sư Nền tảng Dữ liệu Lớn (Big Data - Spark & Kafka)',
        N'• Thiết kế, xây dựng và tối ưu hóa hạ tầng đường ống dữ liệu (Data Pipeline) xử lý hơn 10 tỷ bản ghi mỗi ngày cho hệ sinh thái Zalo & Game.
• Vận hành hệ thống xử lý dữ liệu thời gian thực (Real-time Streaming) với Apache Kafka, Flink và Spark Streaming.
• Xây dựng kiến trúc Data Lakehouse hiện đại trên nền tảng Apache Iceberg, Delta Lake và MinIO/Ceph Storage.
• Tối ưu hóa hiệu năng truy vấn trên các engine phân tán (Trino, ClickHouse, Apache Druid) phục vụ báo cáo và phân tích AI.',
        N'• Tối thiểu 4 năm kinh nghiệm làm Data Engineer hoặc Big Data Platform Engineer.
• Thành thạo lập trình Java/Scala hoặc Python trong xử lý dữ liệu phân tán với Apache Spark.
• Kinh nghiệm thực chiến sâu sắc với kiến trúc Data Warehouse, Data Lakehouse và điều phối luồng dữ liệu Apache Airflow.
• Nắm vững kiến thức tối ưu hóa bộ nhớ, I/O phân tán và giải quyết các bài toán tắc nghẽn cổ chai trong hệ thống dữ liệu lớn.',
        N'• Mức lương rất cạnh tranh từ 35 – 60 triệu VNĐ/tháng + Gói quyền chọn cổ phiếu ESOP hấp dẫn.
• Cơ hội giải quyết những bài toán dữ liệu lớn nhất Việt Nam với quy mô hàng triệu người dùng trực tuyến đồng thời.
• Trang bị thiết bị làm việc công nghệ cao nhất theo đề xuất cá nhân.
• Bảo hiểm y tế quốc tế cho nhân viên và người thân.',
        35000000, 60000000, 2, N'Toan thoi gian', N'Senior (4-7 năm)',
        '2026-10-18', '2027-02-28', N'Dang tuyen'
    );
END
GO

/* ============================================================
   8. GẮN KỸ NĂNG VÀO CÁC TIN TUYỂN DỤNG MỚI (Tin_KyNang)
   ============================================================ */
PRINT N'--> Đang liên kết kỹ năng chuyên môn cho các tin tuyển dụng...';

INSERT INTO Tin_KyNang (MaTin, MaKyNang)
SELECT j.MaTin, k.MaKyNang
FROM (VALUES
    -- 1. Lead Frontend Architect
    (N'Lead Frontend Architect (React.js & TypeScript)', N'React.js'),
    (N'Lead Frontend Architect (React.js & TypeScript)', N'TypeScript'),
    (N'Lead Frontend Architect (React.js & TypeScript)', N'Next.js'),
    (N'Lead Frontend Architect (React.js & TypeScript)', N'HTML/CSS'),
    (N'Lead Frontend Architect (React.js & TypeScript)', N'Design System'),

    -- 2. Senior Backend Engineer
    (N'Senior Backend Engineer (Golang & High-load Microservices)', N'Golang'),
    (N'Senior Backend Engineer (Golang & High-load Microservices)', N'Kafka'),
    (N'Senior Backend Engineer (Golang & High-load Microservices)', N'Redis'),
    (N'Senior Backend Engineer (Golang & High-load Microservices)', N'PostgreSQL'),
    (N'Senior Backend Engineer (Golang & High-load Microservices)', N'Docker'),

    -- 3. Senior UI/UX Product Designer
    (N'Senior UI/UX Product Designer (E-commerce Mobile App)', N'Figma'),
    (N'Senior UI/UX Product Designer (E-commerce Mobile App)', N'UI/UX Design'),
    (N'Senior UI/UX Product Designer (E-commerce Mobile App)', N'Design System'),

    -- 4. Kỹ sư Phần mềm Java Spring Boot
    (N'Kỹ sư Phần mềm Java Spring Boot & Cloud AWS', N'Java'),
    (N'Kỹ sư Phần mềm Java Spring Boot & Cloud AWS', N'Spring Boot'),
    (N'Kỹ sư Phần mềm Java Spring Boot & Cloud AWS', N'AWS'),
    (N'Kỹ sư Phần mềm Java Spring Boot & Cloud AWS', N'Docker'),
    (N'Kỹ sư Phần mềm Java Spring Boot & Cloud AWS', N'Tiếng Anh'),

    -- 5. Senior Data Analyst
    (N'Senior Data Analyst / Chuyên viên Phân tích Dữ liệu Ngân hàng số', N'SQL Server'),
    (N'Senior Data Analyst / Chuyên viên Phân tích Dữ liệu Ngân hàng số', N'Power BI'),
    (N'Senior Data Analyst / Chuyên viên Phân tích Dữ liệu Ngân hàng số', N'Python'),
    (N'Senior Data Analyst / Chuyên viên Phân tích Dữ liệu Ngân hàng số', N'Excel'),

    -- 6. DevOps Viettel
    (N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)', N'Docker'),
    (N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)', N'Kubernetes'),
    (N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)', N'AWS'),
    (N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)', N'CI/CD Automation'),

    -- 7. Senior Fullstack KMS
    (N'Senior Fullstack Engineer (.NET Core & Vue.js)', N'C#'),
    (N'Senior Fullstack Engineer (.NET Core & Vue.js)', N'.NET Core'),
    (N'Senior Fullstack Engineer (.NET Core & Vue.js)', N'Vue.js'),
    (N'Senior Fullstack Engineer (.NET Core & Vue.js)', N'SQL Server'),
    (N'Senior Fullstack Engineer (.NET Core & Vue.js)', N'Tiếng Anh'),

    -- 8. Growth Marketing Tiki
    (N'Growth Marketing Manager / Trưởng nhóm Marketing Tăng trưởng', N'Marketing'),
    (N'Growth Marketing Manager / Trưởng nhóm Marketing Tăng trưởng', N'SEO / SEM'),
    (N'Growth Marketing Manager / Trưởng nhóm Marketing Tăng trưởng', N'Google Analytics'),

    -- 9. Tuyển dụng Vinamilk
    (N'Chuyên viên Tuyển dụng & Quản trị Nhân tài Cao cấp', N'Quản trị nhân sự'),
    (N'Chuyên viên Tuyển dụng & Quản trị Nhân tài Cao cấp', N'Giao tiếp'),
    (N'Chuyên viên Tuyển dụng & Quản trị Nhân tài Cao cấp', N'Đàm phán & Thuyết trình'),

    -- 10. Flutter Enouvo
    (N'Kỹ sư Lập trình Di động (Flutter & iOS Swift)', N'Flutter'),
    (N'Kỹ sư Lập trình Di động (Flutter & iOS Swift)', N'React Native'),
    (N'Kỹ sư Lập trình Di động (Flutter & iOS Swift)', N'Tiếng Anh'),

    -- 11. QA Automation VNG
    (N'Chuyên viên Kỹ thuật Đảm bảo Chất lượng (QA Automation Playwright)', N'TypeScript'),
    (N'Chuyên viên Kỹ thuật Đảm bảo Chất lượng (QA Automation Playwright)', N'CI/CD Automation'),
    (N'Chuyên viên Kỹ thuật Đảm bảo Chất lượng (QA Automation Playwright)', N'JavaScript'),

    -- 12. B2B Account Shopee
    (N'Chuyên viên Tư vấn & Chăm sóc Khách hàng Doanh nghiệp (B2B Key Account)', N'Bán hàng B2B'),
    (N'Chuyên viên Tư vấn & Chăm sóc Khách hàng Doanh nghiệp (B2B Key Account)', N'Giao tiếp'),
    (N'Chuyên viên Tư vấn & Chăm sóc Khách hàng Doanh nghiệp (B2B Key Account)', N'Đàm phán & Thuyết trình'),

    -- 13. Generative AI Viettel
    (N'Senior Generative AI & LLM Engineer (RAG & PyTorch)', N'Python'),
    (N'Senior Generative AI & LLM Engineer (RAG & PyTorch)', N'Machine Learning'),
    (N'Senior Generative AI & LLM Engineer (RAG & PyTorch)', N'Generative AI & LLM'),
    (N'Senior Generative AI & LLM Engineer (RAG & PyTorch)', N'Tiếng Anh'),

    -- 14. Kế toán Vinamilk
    (N'Kế toán Tổng hợp & Lập Báo cáo Tài chính Thuế', N'Kế toán thuế'),
    (N'Kế toán Tổng hợp & Lập Báo cáo Tài chính Thuế', N'Kế toán tài chính & IFRS'),
    (N'Kế toán Tổng hợp & Lập Báo cáo Tài chính Thuế', N'Excel'),

    -- 15. Corporate Banking RM MBBank
    (N'Chuyên viên Quản lý Khách hàng Doanh nghiệp Lớn (Corporate Banking RM)', N'Đàm phán & Thuyết trình'),
    (N'Chuyên viên Quản lý Khách hàng Doanh nghiệp Lớn (Corporate Banking RM)', N'Bán hàng B2B'),
    (N'Chuyên viên Quản lý Khách hàng Doanh nghiệp Lớn (Corporate Banking RM)', N'Giao tiếp'),

    -- 16. Product Owner MoMo
    (N'Senior Product Owner / Trưởng nhóm Phát triển Sản phẩm Fintech', N'Quản lý sản phẩm (Product Management)'),
    (N'Senior Product Owner / Trưởng nhóm Phát triển Sản phẩm Fintech', N'UI/UX Design'),
    (N'Senior Product Owner / Trưởng nhóm Phát triển Sản phẩm Fintech', N'Đàm phán & Thuyết trình'),

    -- 17. Pentester Viettel
    (N'Chuyên gia Đánh giá An toàn Thông tin & Pentest (Cybersecurity Specialist)', N'An toàn thông tin (Cyber Security)'),
    (N'Chuyên gia Đánh giá An toàn Thông tin & Pentest (Cybersecurity Specialist)', N'Penetration Testing'),
    (N'Chuyên gia Đánh giá An toàn Thông tin & Pentest (Cybersecurity Specialist)', N'Python'),

    -- 18. B2B SaaS MISA
    (N'Chuyên viên Tư vấn Giải pháp Phần mềm Kế toán & Quản trị Doanh nghiệp (B2B SaaS)', N'Bán hàng B2B'),
    (N'Chuyên viên Tư vấn Giải pháp Phần mềm Kế toán & Quản trị Doanh nghiệp (B2B SaaS)', N'Giao tiếp'),
    (N'Chuyên viên Tư vấn Giải pháp Phần mềm Kế toán & Quản trị Doanh nghiệp (B2B SaaS)', N'Đàm phán & Thuyết trình'),

    -- 19. Supply Chain WinCommerce
    (N'Giám sát Điều phối Vận hành Chuỗi cung ứng & Kho bãi (Supply Chain Logistics)', N'Quản lý chuỗi cung ứng'),
    (N'Giám sát Điều phối Vận hành Chuỗi cung ứng & Kho bãi (Supply Chain Logistics)', N'Logistics & Kho bãi'),
    (N'Giám sát Điều phối Vận hành Chuỗi cung ứng & Kho bãi (Supply Chain Logistics)', N'Giao tiếp'),

    -- 20. Automotive Embedded FPT
    (N'Kỹ sư Lập trình Nhúng C/C++ cho Hệ thống Ô tô Thông minh (Automotive Embedded)', N'C/C++ Embedded'),
    (N'Kỹ sư Lập trình Nhúng C/C++ cho Hệ thống Ô tô Thông minh (Automotive Embedded)', N'Tiếng Anh'),

    -- 21. Motion Designer VNG
    (N'Senior Graphic & Motion Designer (Sáng tạo Truyền thông Thương hiệu)', N'Motion Graphics & Video Editing'),
    (N'Senior Graphic & Motion Designer (Sáng tạo Truyền thông Thương hiệu)', N'Adobe Photoshop & Illustrator'),
    (N'Senior Graphic & Motion Designer (Sáng tạo Truyền thông Thương hiệu)', N'UI/UX Design'),

    -- 22. SEO Lead Tiki
    (N'Trưởng nhóm SEO & Chiến lược Nội dung Số (SEO & Content Strategy Lead)', N'SEO / SEM'),
    (N'Trưởng nhóm SEO & Chiến lược Nội dung Số (SEO & Content Strategy Lead)', N'Google Analytics'),
    (N'Trưởng nhóm SEO & Chiến lược Nội dung Số (SEO & Content Strategy Lead)', N'Marketing'),

    -- 23. BA Techcombank
    (N'Chuyên viên Phân tích Nghiệp vụ Tài chính - Ngân hàng (Business Analyst - BA)', N'Business Analysis (BA)'),
    (N'Chuyên viên Phân tích Nghiệp vụ Tài chính - Ngân hàng (Business Analyst - BA)', N'SQL Server'),
    (N'Chuyên viên Phân tích Nghiệp vụ Tài chính - Ngân hàng (Business Analyst - BA)', N'Tiếng Anh'),

    -- 24. Big Data VNG
    (N'Senior Data Engineer / Kỹ sư Nền tảng Dữ liệu Lớn (Big Data - Spark & Kafka)', N'Apache Spark & Big Data'),
    (N'Senior Data Engineer / Kỹ sư Nền tảng Dữ liệu Lớn (Big Data - Spark & Kafka)', N'Kafka'),
    (N'Senior Data Engineer / Kỹ sư Nền tảng Dữ liệu Lớn (Big Data - Spark & Kafka)', N'Python'),
    (N'Senior Data Engineer / Kỹ sư Nền tảng Dữ liệu Lớn (Big Data - Spark & Kafka)', N'PostgreSQL')
) AS m(TieuDe, TenKyNang)
JOIN TinTuyenDung j ON j.TieuDe = m.TieuDe
JOIN KyNang k ON k.TenKyNang = m.TenKyNang
WHERE NOT EXISTS (
    SELECT 1 FROM Tin_KyNang tk WHERE tk.MaTin = j.MaTin AND tk.MaKyNang = k.MaKyNang
);
GO

/* ============================================================
   9. BỔ SUNG ỨNG TUYỂN THỰC TẾ (UngTuyen)
   Nhiều trạng thái: 'Cho duyet', 'Da xem', 'Phong van', 'Trung tuyen', 'Tu choi'
   ============================================================ */
PRINT N'--> Đang bổ sung dữ liệu nộp đơn ứng tuyển thực tế...';

INSERT INTO UngTuyen (MaHoSo, MaTin, NgayUngTuyen, TrangThai, GhiChu)
SELECT h.MaHoSo, j.MaTin, DATEADD(day, app.OffsetDays, GETDATE()), app.TrangThai, app.GhiChu
FROM (VALUES
    (N'dung.nguyen@gmail.com', N'CV Senior Backend Engineer (Go & Microservices)', N'Senior Backend Engineer (Golang & High-load Microservices)', -4, N'Phong van', N'Ứng viên có kiến thức chuyên sâu về Go Concurrency và Kafka. Đã mời phỏng vấn kỹ thuật vòng 2.'),
    (N'dung.nguyen@gmail.com', N'CV Cloud Solutions Architect', N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)', -7, N'Trung tuyen', N'Kết quả đánh giá bài test xuất sắc. Đã gửi Thư mời nhận việc (Offer Letter).'),
    (N'mai.le@gmail.com', N'Portfolio & CV Senior UI/UX Designer', N'Senior UI/UX Product Designer (E-commerce Mobile App)', -2, N'Da xem', N'Portfolio thiết kế ứng dụng mua sắm ấn tượng, visual thẩm mỹ tốt.'),
    (N'khoa.tran@gmail.com', N'CV Lead Data Analyst & BI Specialist', N'Senior Data Analyst / Chuyên viên Phân tích Dữ liệu Ngân hàng số', -3, N'Phong van', N'Kinh nghiệm 4 năm ngành ngân hàng, thành thạo SQL và Power BI. Đã lên lịch phỏng vấn ngày mai.'),
    (N'huong.pham@gmail.com', N'CV Chuyên viên Tuyển dụng & HRBP', N'Chuyên viên Tuyển dụng & Quản trị Nhân tài Cao cấp', -1, N'Cho duyet', N'Hồ sơ mới tiếp nhận, chờ đánh giá từ Trưởng phòng nhân sự.'),
    (N'tuan.vu@gmail.com', N'CV DevOps Engineer & CI/CD Specialist', N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)', -5, N'Da xem', N'Có chứng chỉ CKA và AWS Solutions Architect.'),
    (N'phuc.hoang@gmail.com', N'CV Mobile Engineer (Flutter & iOS)', N'Kỹ sư Lập trình Di động (Flutter & iOS Swift)', -6, N'Trung tuyen', N'Ứng viên hoàn thành tốt live coding, thái độ hợp tác tích cực.'),
    (N'ngoc.bui@gmail.com', N'CV Chuyên viên Chăm sóc Khách hàng & Vận hành', N'Chuyên viên Tư vấn & Chăm sóc Khách hàng Doanh nghiệp (B2B Key Account)', -1, N'Cho duyet', N'Ứng viên giao tiếp lưu loát, giọng chuẩn, có kinh nghiệm trực tổng đài.'),
    (N'phuong.tran@gmail.com', N'CV Kế toán trưởng & Quản trị Tài chính Doanh nghiệp', N'Kế toán Tổng hợp & Lập Báo cáo Tài chính Thuế', -2, N'Phong van', N'Ứng viên có 6 năm kinh nghiệm FMCG, nắm vững chuẩn mực VAS và ERP SAP.'),
    (N'hung.le@gmail.com', N'CV Senior Machine Learning & Generative AI Engineer', N'Senior Generative AI & LLM Engineer (RAG & PyTorch)', -3, N'Phong van', N'Đã có bài báo nghiên cứu về LLM Fine-tuning và kinh nghiệm thực chiến với PyTorch.'),
    (N'quynh.dao@gmail.com', N'CV Chuyên viên Quản lý Khách hàng Doanh nghiệp (SME & Corporate RM)', N'Chuyên viên Quản lý Khách hàng Doanh nghiệp Lớn (Corporate Banking RM)', -5, N'Trung tuyen', N'Đạt 130% KPI kinh doanh năm trước tại ngân hàng cũ, kỹ năng thẩm định xuất sắc.'),
    (N'duc.nguyen@gmail.com', N'CV Security Engineer & Penetration Tester (OSCP)', N'Chuyên gia Đánh giá An toàn Thông tin & Pentest (Cybersecurity Specialist)', -4, N'Da xem', N'Sở hữu chứng chỉ OSCP và có hồ sơ báo cáo lỗi Hall of Fame trên HackerOne.'),
    (N'thanh.vo@gmail.com', N'CV Quản lý Kho vận & Điều phối Chuỗi cung ứng', N'Giám sát Điều phối Vận hành Chuỗi cung ứng & Kho bãi (Supply Chain Logistics)', -2, N'Cho duyet', N'Kinh nghiệm 4 năm quản lý kho bán lẻ trên 20,000m2.'),
    (N'linh.do@gmail.com', N'CV Chuyên viên Phát triển Thị trường B2B', N'Chuyên viên Tư vấn Giải pháp Phần mềm Kế toán & Quản trị Doanh nghiệp (B2B SaaS)', -3, N'Phong van', N'Ứng viên nhiệt huyết, hiểu biết tốt về phần mềm kế toán.'),
    (N'an@gmail.com', N'CV Lập trình viên', N'Lead Frontend Architect (React.js & TypeScript)', -3, N'Da xem', N'Đang xem xét mức độ phù hợp với yêu cầu kiến trúc sư công nghệ.'),
    (N'an@gmail.com', N'CV Lập trình viên', N'Senior Fullstack Engineer (.NET Core & Vue.js)', -2, N'Phong van', N'Lên lịch phỏng vấn kiến trúc backend C# và Vue 3.'),
    (N'dung.nguyen@gmail.com', N'CV Senior Backend Engineer (Go & Microservices)', N'Senior Data Engineer / Kỹ sư Nền tảng Dữ liệu Lớn (Big Data - Spark & Kafka)', -1, N'Cho duyet', N'Ứng viên mong muốn mở rộng sang mảng kỹ thuật dữ liệu lớn Apache Spark.')
) AS app(Email, TenHoSo, TieuDe, OffsetDays, TrangThai, GhiChu)
JOIN NguoiDung u ON u.Email = app.Email
JOIN HoSo h ON h.MaUngVien = u.MaNguoiDung AND h.TenHoSo = app.TenHoSo
JOIN TinTuyenDung j ON j.TieuDe = app.TieuDe
WHERE NOT EXISTS (
    SELECT 1 FROM UngTuyen ut WHERE ut.MaHoSo = h.MaHoSo AND ut.MaTin = j.MaTin
);
GO

/* ============================================================
   10. BỔ SUNG VIỆC LÀM YÊU THÍCH (YeuThich)
   ============================================================ */
PRINT N'--> Đang bổ sung danh sách việc làm quan tâm/lưu lại...';

INSERT INTO YeuThich (MaUngVien, MaTin, NgayThem)
SELECT u.MaNguoiDung, j.MaTin, DATEADD(day, bm.OffsetDays, GETDATE())
FROM (VALUES
    (N'dung.nguyen@gmail.com', N'Kỹ sư Điện toán Đám mây & DevOps (AWS / Kubernetes)', -6),
    (N'dung.nguyen@gmail.com', N'Lead Frontend Architect (React.js & TypeScript)', -4),
    (N'dung.nguyen@gmail.com', N'Senior Data Engineer / Kỹ sư Nền tảng Dữ liệu Lớn (Big Data - Spark & Kafka)', -1),
    (N'mai.le@gmail.com', N'Senior UI/UX Product Designer (E-commerce Mobile App)', -2),
    (N'mai.le@gmail.com', N'Senior Graphic & Motion Designer (Sáng tạo Truyền thông Thương hiệu)', -1),
    (N'khoa.tran@gmail.com', N'Senior Data Analyst / Chuyên viên Phân tích Dữ liệu Ngân hàng số', -3),
    (N'khoa.tran@gmail.com', N'Chuyên viên Phân tích Nghiệp vụ Tài chính - Ngân hàng (Business Analyst - BA)', -2),
    (N'an@gmail.com', N'Senior Fullstack Engineer (.NET Core & Vue.js)', -1),
    (N'an@gmail.com', N'Chuyên viên Kỹ thuật Đảm bảo Chất lượng (QA Automation Playwright)', -2),
    (N'an@gmail.com', N'Kỹ sư Lập trình Nhúng C/C++ cho Hệ thống Ô tô Thông minh (Automotive Embedded)', -1),
    (N'phuc.hoang@gmail.com', N'Kỹ sư Lập trình Di động (Flutter & iOS Swift)', -5),
    (N'hung.le@gmail.com', N'Senior Generative AI & LLM Engineer (RAG & PyTorch)', -3),
    (N'duc.nguyen@gmail.com', N'Chuyên gia Đánh giá An toàn Thông tin & Pentest (Cybersecurity Specialist)', -4),
    (N'phuong.tran@gmail.com', N'Kế toán Tổng hợp & Lập Báo cáo Tài chính Thuế', -2)
) AS bm(Email, TieuDe, OffsetDays)
JOIN NguoiDung u ON u.Email = bm.Email
JOIN TinTuyenDung j ON j.TieuDe = bm.TieuDe
WHERE NOT EXISTS (
    SELECT 1 FROM YeuThich yt WHERE yt.MaUngVien = u.MaNguoiDung AND yt.MaTin = j.MaTin
);
GO

/* ============================================================
   11. BỔ SUNG THÔNG BÁO HỆ THỐNG THỰC TẾ (ThongBao)
   ============================================================ */
PRINT N'--> Đang bổ sung hệ thống thông báo đa chiều...';

INSERT INTO ThongBao (MaNguoiDung, NoiDung, LoaiThongBao, DaDoc, NgayTao)
SELECT u.MaNguoiDung, nb.NoiDung, nb.LoaiThongBao, nb.DaDoc, DATEADD(hour, nb.OffsetHours, GETDATE())
FROM (VALUES
    (N'dung.nguyen@gmail.com', N'Chúc mừng! Hồ sơ ứng tuyển vị trí Senior Backend Engineer của bạn đã được chuyển sang vòng Phỏng vấn kỹ thuật.', N'UngTuyen', 0, -2),
    (N'dung.nguyen@gmail.com', N'Bạn nhận được Thư mời nhận việc (Offer Letter) từ Viettel Solutions cho vị trí Kỹ sư Điện toán Đám mây.', N'Offer', 0, -6),
    (N'mai.le@gmail.com', N'Nhà tuyển dụng Shopee Việt Nam đã xem hồ sơ CV của bạn.', N'HoSo', 1, -12),
    (N'khoa.tran@gmail.com', N'Lịch phỏng vấn trực tuyến vị trí Senior Data Analyst tại Techcombank đã được gửi vào email của bạn.', N'PhongVan', 0, -5),
    (N'hung.le@gmail.com', N'Trung tâm Không gian mạng Viettel đã lên lịch phỏng vấn vị trí Senior Generative AI Engineer vào 14:00 Thứ Năm.', N'PhongVan', 0, -4),
    (N'quynh.dao@gmail.com', N'Chúc mừng! Bạn đã trúng tuyển vị trí Chuyên viên Quản lý Khách hàng Doanh nghiệp Lớn tại MBBank.', N'Offer', 0, -8),
    (N'recruitment@vng.com.vn', N'Có 02 ứng viên mới ứng tuyển vào vị trí Lead Frontend Architect (React.js & TypeScript).', N'TuyenDung', 0, -8),
    (N'careers@momo.vn', N'Ứng viên Nguyễn Tiến Dũng vừa nộp hồ sơ vào vị trí Senior Backend Engineer.', N'TuyenDung', 1, -24),
    (N'ai-careers@viettel.vn', N'Có ứng viên Lê Mạnh Hùng với chuyên môn LLM & PyTorch vừa ứng tuyển vào vị trí Senior Generative AI Engineer.', N'TuyenDung', 0, -10),
    (N'hr@mbbank.com.vn', N'Ứng viên Đào Thúy Quỳnh đã chấp nhận Thư mời nhận việc (Offer Letter) từ MBBank.', N'HeThong', 1, -30),
    (N'nam@trucha.local', N'Tin tuyển dụng của công ty bạn đã đạt hơn 120 lượt xem trong tuần này.', N'HeThong', 0, -36)
) AS nb(Email, NoiDung, LoaiThongBao, DaDoc, OffsetHours)
JOIN NguoiDung u ON u.Email = nb.Email
WHERE NOT EXISTS (
    SELECT 1 FROM ThongBao tb WHERE tb.MaNguoiDung = u.MaNguoiDung AND tb.NoiDung = nb.NoiDung
);
GO

/* ============================================================
   TỔNG KẾT VÀ BÁO CÁO DỮ LIỆU
   ============================================================ */
PRINT N'';
PRINT N'============================================================';
PRINT N'  ĐỒNG BỘ DỮ LIỆU MẪU THỰC TẾ THÀNH CÔNG!';
PRINT N'============================================================';

SELECT t.name AS [Tên Bảng], p.rows AS [Số lượng bản ghi]
FROM sys.tables t
JOIN sys.partitions p ON t.object_id = p.object_id AND p.index_id IN (0,1)
WHERE t.is_ms_shipped = 0
ORDER BY t.name;
GO

