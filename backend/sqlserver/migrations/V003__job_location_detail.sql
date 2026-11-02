/* Add the optional per-job street address without changing existing rows. */
IF COL_LENGTH(N'dbo.TinTuyenDung', N'DiaChiChiTiet') IS NULL
BEGIN
    ALTER TABLE dbo.TinTuyenDung
        ADD DiaChiChiTiet NVARCHAR(190) NULL;
END;
GO
