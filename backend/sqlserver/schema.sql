-- Chạy bằng SSMS trong một database MỚI dành riêng cho JobPortal V2.
-- Không chạy script này trên WebsiteTimViecLam của hệ thống cũ.

IF OBJECT_ID(N'dbo.users', N'U') IS NULL
CREATE TABLE dbo.users (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  email NVARCHAR(160) NOT NULL UNIQUE,
  password_hash NVARCHAR(100) NOT NULL,
  full_name NVARCHAR(120) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('CANDIDATE','EMPLOYER','ADMIN')),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','LOCKED')),
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
IF OBJECT_ID(N'dbo.sessions', N'U') IS NULL
CREATE TABLE dbo.sessions (
  token_hash VARCHAR(64) PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES dbo.users(id) ON DELETE CASCADE,
  expires_at DATETIME2 NOT NULL
);
GO
IF OBJECT_ID(N'dbo.companies', N'U') IS NULL
CREATE TABLE dbo.companies (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  owner_id BIGINT NOT NULL UNIQUE REFERENCES dbo.users(id),
  name NVARCHAR(160) NOT NULL,
  description NVARCHAR(MAX),
  location NVARCHAR(120),
  website NVARCHAR(250),
  license_path NVARCHAR(300),
  verification VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (verification IN ('PENDING','APPROVED','REJECTED'))
);
GO
IF OBJECT_ID(N'dbo.jobs', N'U') IS NULL
CREATE TABLE dbo.jobs (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES dbo.companies(id),
  title NVARCHAR(200) NOT NULL,
  description NVARCHAR(MAX) NOT NULL,
  requirements NVARCHAR(MAX),
  benefits NVARCHAR(MAX),
  location NVARCHAR(120) NOT NULL,
  category NVARCHAR(100) NOT NULL,
  work_type VARCHAR(20) NOT NULL CHECK (work_type IN ('ONSITE','HYBRID','REMOTE')),
  experience NVARCHAR(80),
  salary_min DECIMAL(14,0),
  salary_max DECIMAL(14,0),
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','CLOSED')),
  moderation_status VARCHAR(20) NOT NULL CONSTRAINT DF_jobs_moderation_status DEFAULT 'ALLOWED' CONSTRAINT CK_jobs_moderation_status CHECK (moderation_status IN ('ALLOWED','BLOCKED')),
  moderation_reason NVARCHAR(1200),
  moderated_by BIGINT REFERENCES dbo.users(id),
  moderated_at DATETIME2,
  expires_at DATE,
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
-- V001: also upgrade an existing JobPortal V2 database; never reopen existing CLOSED jobs.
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
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_jobs_status_created' AND object_id=OBJECT_ID(N'dbo.jobs'))
CREATE INDEX idx_jobs_status_created ON dbo.jobs(status,created_at);
GO
IF OBJECT_ID(N'dbo.resumes', N'U') IS NULL
CREATE TABLE dbo.resumes (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES dbo.users(id),
  title NVARCHAR(160) NOT NULL,
  summary NVARCHAR(MAX),
  skills NVARCHAR(MAX),
  experience NVARCHAR(MAX),
  education NVARCHAR(MAX),
  file_path NVARCHAR(300),
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
IF OBJECT_ID(N'dbo.applications', N'U') IS NULL
CREATE TABLE dbo.applications (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  job_id BIGINT NOT NULL REFERENCES dbo.jobs(id),
  resume_id BIGINT NOT NULL REFERENCES dbo.resumes(id),
  candidate_id BIGINT NOT NULL REFERENCES dbo.users(id),
  status VARCHAR(20) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','VIEWED','INTERVIEW','REJECTED','HIRED')),
  message NVARCHAR(1500),
  interview_at DATETIME2,
  interview_place NVARCHAR(250),
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT uq_applications_candidate_job UNIQUE (candidate_id,job_id)
);
GO
IF OBJECT_ID(N'dbo.bookmarks', N'U') IS NULL
CREATE TABLE dbo.bookmarks (
  user_id BIGINT NOT NULL REFERENCES dbo.users(id),
  job_id BIGINT NOT NULL REFERENCES dbo.jobs(id),
  CONSTRAINT pk_bookmarks PRIMARY KEY (user_id,job_id)
);
GO
IF OBJECT_ID(N'dbo.notifications', N'U') IS NULL
CREATE TABLE dbo.notifications (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES dbo.users(id),
  title NVARCHAR(160) NOT NULL,
  body NVARCHAR(800) NOT NULL,
  seen BIT NOT NULL DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
IF OBJECT_ID(N'dbo.blacklist', N'U') IS NULL
CREATE TABLE dbo.blacklist (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  term NVARCHAR(120) NOT NULL UNIQUE
);
GO
IF OBJECT_ID(N'dbo.job_reports', N'U') IS NULL
CREATE TABLE dbo.job_reports (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  job_id BIGINT NOT NULL REFERENCES dbo.jobs(id),
  reporter_id BIGINT NOT NULL REFERENCES dbo.users(id),
  reason NVARCHAR(1200) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','REVIEWED')),
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
  CONSTRAINT uq_job_reports_job_user UNIQUE (job_id,reporter_id)
);
GO
IF OBJECT_ID(N'dbo.plans', N'U') IS NULL
CREATE TABLE dbo.plans (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  name NVARCHAR(120) NOT NULL,
  description NVARCHAR(1200) NOT NULL,
  price DECIMAL(14,0) NOT NULL CHECK (price >= 0),
  duration_days INT NOT NULL CHECK (duration_days BETWEEN 1 AND 365),
  featured BIT NOT NULL DEFAULT 0,
  enabled BIT NOT NULL DEFAULT 1
);
GO
IF OBJECT_ID(N'dbo.payment_orders', N'U') IS NULL
CREATE TABLE dbo.payment_orders (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  employer_id BIGINT NOT NULL REFERENCES dbo.users(id),
  plan_id BIGINT NOT NULL REFERENCES dbo.plans(id),
  reference VARCHAR(50) NOT NULL UNIQUE,
  amount DECIMAL(14,0) NOT NULL,
  duration_days INT NOT NULL,
  featured BIT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID','CANCELLED')),
  confirmation_reference NVARCHAR(160),
  confirmed_by BIGINT REFERENCES dbo.users(id),
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
IF OBJECT_ID(N'dbo.subscriptions', N'U') IS NULL
CREATE TABLE dbo.subscriptions (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  company_id BIGINT NOT NULL REFERENCES dbo.companies(id),
  plan_id BIGINT NOT NULL REFERENCES dbo.plans(id),
  order_id BIGINT NOT NULL UNIQUE REFERENCES dbo.payment_orders(id),
  featured BIT NOT NULL,
  starts_at DATETIME2 NOT NULL,
  ends_at DATETIME2 NOT NULL
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_payment_confirmation_reference' AND object_id=OBJECT_ID(N'dbo.payment_orders'))
CREATE UNIQUE INDEX idx_payment_confirmation_reference ON dbo.payment_orders(confirmation_reference) WHERE confirmation_reference IS NOT NULL;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name='idx_subscriptions_company_dates' AND object_id=OBJECT_ID(N'dbo.subscriptions'))
CREATE INDEX idx_subscriptions_company_dates ON dbo.subscriptions(company_id,starts_at,ends_at);
GO
IF OBJECT_ID(N'dbo.articles', N'U') IS NULL
CREATE TABLE dbo.articles (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  title NVARCHAR(200) NOT NULL,
  excerpt NVARCHAR(1000) NOT NULL,
  body NVARCHAR(MAX) NOT NULL,
  published BIT NOT NULL DEFAULT 0,
  created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
);
GO
IF OBJECT_ID(N'dbo.banners', N'U') IS NULL
CREATE TABLE dbo.banners (
  id BIGINT IDENTITY(1,1) PRIMARY KEY,
  title NVARCHAR(160) NOT NULL,
  subtitle NVARCHAR(800) NOT NULL,
  target_url NVARCHAR(300) NOT NULL,
  enabled BIT NOT NULL DEFAULT 1
);
GO
IF OBJECT_ID(N'dbo.email_templates', N'U') IS NULL
CREATE TABLE dbo.email_templates (
  code VARCHAR(40) PRIMARY KEY,
  subject NVARCHAR(200) NOT NULL,
  body NVARCHAR(MAX) NOT NULL
);
GO
