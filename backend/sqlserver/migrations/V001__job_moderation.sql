-- Apply in SSMS or sqlcmd before starting the updated API against an existing JobPortal V2 DB.
-- Idempotent, additive; preserves OPEN/CLOSED, applications, bookmarks and file references.
IF COL_LENGTH(N'dbo.jobs', N'moderation_status') IS NULL
ALTER TABLE dbo.jobs ADD moderation_status VARCHAR(20) NOT NULL CONSTRAINT DF_jobs_moderation_status DEFAULT 'ALLOWED' WITH VALUES;
GO
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name='CK_jobs_moderation_status' AND parent_object_id=OBJECT_ID(N'dbo.jobs'))
ALTER TABLE dbo.jobs ADD CONSTRAINT CK_jobs_moderation_status CHECK (moderation_status IN ('ALLOWED','BLOCKED'));
GO
IF COL_LENGTH(N'dbo.jobs', N'moderation_reason') IS NULL
ALTER TABLE dbo.jobs ADD moderation_reason NVARCHAR(1200);
GO
IF COL_LENGTH(N'dbo.jobs', N'moderated_by') IS NULL
ALTER TABLE dbo.jobs ADD moderated_by BIGINT REFERENCES dbo.users(id);
GO
IF COL_LENGTH(N'dbo.jobs', N'moderated_at') IS NULL
ALTER TABLE dbo.jobs ADD moderated_at DATETIME2;
GO
IF OBJECT_ID(N'dbo.job_moderation_history', N'U') IS NULL
CREATE TABLE dbo.job_moderation_history (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  job_id BIGINT NOT NULL REFERENCES dbo.jobs(id),
  status VARCHAR(20) NOT NULL CHECK (status IN ('ALLOWED','BLOCKED')),
  reason NVARCHAR(1200) NOT NULL,
  admin_id BIGINT NOT NULL REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_job_moderation_history_job' AND object_id=OBJECT_ID(N'dbo.job_moderation_history'))
CREATE INDEX idx_job_moderation_history_job ON dbo.job_moderation_history(job_id,id);
GO
