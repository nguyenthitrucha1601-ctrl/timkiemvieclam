param([string]$OutputPath, [string]$Server = 'localhost')
$ErrorActionPreference = 'Stop'
# Read-only snapshot: output contains row counts and hashes, never user fields/passwords.
$query = @'
SET NOCOUNT ON;
DECLARE @table sysname, @order nvarchar(max), @sql nvarchar(max);
DECLARE tables CURSOR LOCAL FAST_FORWARD FOR
SELECT name FROM sys.tables WHERE is_ms_shipped=0 AND name<>'sysdiagrams' ORDER BY name;
OPEN tables;
FETCH NEXT FROM tables INTO @table;
WHILE @@FETCH_STATUS=0
BEGIN
  SELECT @order=STRING_AGG(CONVERT(nvarchar(max),QUOTENAME(c.name)),',') WITHIN GROUP (ORDER BY ic.key_ordinal)
  FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id
  JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
  WHERE i.object_id=OBJECT_ID(QUOTENAME(@table)) AND i.is_primary_key=1;
  SET @sql=N'SELECT N'''+REPLACE(@table,'''','''''')+N''' AS [TableName],COUNT_BIG(*) AS [Rows],CONVERT(varchar(64),HASHBYTES(''SHA2_256'',(SELECT * FROM '+QUOTENAME(@table)+N' ORDER BY '+@order+N' FOR JSON PATH,INCLUDE_NULL_VALUES)),2) AS [Hash] FROM '+QUOTENAME(@table);
  EXEC sp_executesql @sql;
  FETCH NEXT FROM tables INTO @table;
END
CLOSE tables;
DEALLOCATE tables;
'@
$snapshot = & sqlcmd -S $Server -E -C -d WebsiteTimViecLam -Q $query -W -b
if ($LASTEXITCODE -ne 0) { throw 'Snapshot SQL Server failed.' }
if ($OutputPath) { $snapshot | Set-Content -LiteralPath $OutputPath -Encoding UTF8 }
else { $snapshot }
