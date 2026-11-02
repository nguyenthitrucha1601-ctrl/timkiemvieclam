-- SQL Server NVARCHAR(n) allows at most 4000 UTF-16 code units.
-- Keep the API's 6000-character email body limit by using NVARCHAR(MAX).
-- Apply only to an existing JobPortal V2 database; does not change row values.
IF OBJECT_ID(N'dbo.email_templates', N'U') IS NOT NULL
AND EXISTS (SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.email_templates') AND name=N'body' AND max_length<>-1)
ALTER TABLE dbo.email_templates ALTER COLUMN body NVARCHAR(MAX) NOT NULL;
GO
