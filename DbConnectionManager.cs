using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;
using SinemaOtomasyon.Models;

namespace SinemaOtomasyon.Services;

public class DbConnectionManager
{
    private readonly IWebHostEnvironment _env;
    private readonly IConfiguration _config;
    private readonly object _lock = new();

    private string? _resolvedServer;
    private string _authMode = "Windows";
    private string? _username;
    private string? _password;

    private static readonly string[] CandidateServers =
    [
        "localhost",
        ".",
        @".\SQLEXPRESS",
        @"localhost\SQLEXPRESS",
        @"(localdb)\MSSQLLocalDB"
    ];

    public DbConnectionManager(IWebHostEnvironment env, IConfiguration config)
    {
        _env = env;
        _config = config;
        LoadSavedSettings();
    }

    private string LocalSettingsPath => Path.Combine(_env.ContentRootPath, "appsettings.Local.json");

    private void LoadSavedSettings()
    {
        try
        {
            if (File.Exists(LocalSettingsPath))
            {
                var json = File.ReadAllText(LocalSettingsPath);
                var saved = JsonSerializer.Deserialize<ConnectionUpdateRequest>(json);
                if (saved is not null && !string.IsNullOrWhiteSpace(saved.Server))
                {
                    _resolvedServer = saved.Server.Trim();
                    _authMode = string.IsNullOrWhiteSpace(saved.AuthMode) ? "Windows" : saved.AuthMode;
                    _username = saved.Username;
                    _password = saved.Password;
                    return;
                }
            }

            var cfgServer = _config["Database:Server"];
            if (!string.IsNullOrWhiteSpace(cfgServer) && !cfgServer.Equals("Auto", StringComparison.OrdinalIgnoreCase))
            {
                _resolvedServer = cfgServer;
            }
        }
        catch
        {
            // Ignore malformed local config and fall back to auto-detect
        }
    }

    public void UpdateConnectionSettings(ConnectionUpdateRequest req)
    {
        lock (_lock)
        {
            _resolvedServer = string.IsNullOrWhiteSpace(req.Server) || req.Server.Equals("Auto", StringComparison.OrdinalIgnoreCase)
                ? null
                : req.Server.Trim();
            _authMode = string.IsNullOrWhiteSpace(req.AuthMode) ? "Windows" : req.AuthMode;
            _username = req.Username;
            _password = req.Password;

            var json = JsonSerializer.Serialize(req, new JsonSerializerOptions { WriteIndented = true });
            File.WriteAllText(LocalSettingsPath, json);
        }
    }

    private string BuildConnectionString(string server, string database, int timeoutSeconds = 15)
    {
        var builder = new SqlConnectionStringBuilder
        {
            DataSource = server,
            InitialCatalog = database,
            TrustServerCertificate = true,
            Encrypt = false,
            ConnectTimeout = timeoutSeconds,
            MultipleActiveResultSets = true
        };

        if (string.Equals(_authMode, "SqlAuth", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(_username))
        {
            builder.IntegratedSecurity = false;
            builder.UserID = _username;
            builder.Password = _password ?? string.Empty;
        }
        else
        {
            builder.IntegratedSecurity = true;
        }

        return builder.ConnectionString;
    }

    public async Task<string> EnsureServerResolvedAsync()
    {
        if (!string.IsNullOrWhiteSpace(_resolvedServer))
            return _resolvedServer;

        string? firstReachableServer = null;

        foreach (var candidate in CandidateServers)
        {
            try
            {
                await using var conn = new SqlConnection(BuildConnectionString(candidate, "master", timeoutSeconds: 2));
                await conn.OpenAsync();
                firstReachableServer ??= candidate;

                await using var cmd = new SqlCommand("SELECT CASE WHEN DB_ID(N'SinemaDB') IS NOT NULL THEN 1 ELSE 0 END", conn);
                var hasDb = Convert.ToInt32(await cmd.ExecuteScalarAsync()) == 1;
                if (hasDb)
                {
                    lock (_lock)
                    {
                        _resolvedServer = candidate;
                    }
                    return candidate;
                }
            }
            catch
            {
                // Try next candidate
            }
        }

        if (firstReachableServer is not null)
        {
            lock (_lock)
            {
                _resolvedServer = firstReachableServer;
            }
            return firstReachableServer;
        }

        return "localhost";
    }

    public async Task<SqlConnection> OpenConnectionAsync(string database = "SinemaDB")
    {
        var server = await EnsureServerResolvedAsync();
        var conn = new SqlConnection(BuildConnectionString(server, database));
        await conn.OpenAsync();
        return conn;
    }

    public async Task<DbStatusInfo> GetStatusAsync()
    {
        var server = await EnsureServerResolvedAsync();
        var counts = new Dictionary<string, int>();

        try
        {
            await using var masterConn = new SqlConnection(BuildConnectionString(server, "master", timeoutSeconds: 4));
            await masterConn.OpenAsync();

            string sqlServerName = server;
            await using (var nameCmd = new SqlCommand("SELECT COALESCE(@@SERVERNAME, @fallback)", masterConn))
            {
                nameCmd.Parameters.AddWithValue("@fallback", server);
                sqlServerName = Convert.ToString(await nameCmd.ExecuteScalarAsync()) ?? server;
            }

            bool dbExists;
            await using (var dbCmd = new SqlCommand("SELECT CASE WHEN DB_ID(N'SinemaDB') IS NOT NULL THEN 1 ELSE 0 END", masterConn))
            {
                dbExists = Convert.ToInt32(await dbCmd.ExecuteScalarAsync()) == 1;
            }

            if (!dbExists)
            {
                return new DbStatusInfo(
                    IsConnected: true,
                    DatabaseExists: false,
                    ServerName: sqlServerName,
                    ActiveServer: server,
                    DatabaseName: "SinemaDB",
                    ErrorMessage: "SQL Server bağlantısı başarılı ancak 'SinemaDB' veritabanı henüz oluşturulmamış. Tek tıkla SinemaDB.sql scriptini çalıştırabilirsiniz.",
                    TableCounts: counts
                );
            }

            await using var dbConn = new SqlConnection(BuildConnectionString(server, "SinemaDB", timeoutSeconds: 5));
            await dbConn.OpenAsync();

            const string countSql = @"
                SELECT N'TURLER' AS Tablo, COUNT(*) AS Adet FROM TURLER
                UNION ALL SELECT N'FILMLER', COUNT(*) FROM FILMLER
                UNION ALL SELECT N'FILMTURLERI', COUNT(*) FROM FILMTURLERI
                UNION ALL SELECT N'OYUNCULAR', COUNT(*) FROM OYUNCULAR
                UNION ALL SELECT N'FILMOYUNCULAR', COUNT(*) FROM FILMOYUNCULAR
                UNION ALL SELECT N'YONETMENLER', COUNT(*) FROM YONETMENLER
                UNION ALL SELECT N'FILMYONETMENLER', COUNT(*) FROM FILMYONETMENLER
                UNION ALL SELECT N'SINEMALAR', COUNT(*) FROM SINEMALAR
                UNION ALL SELECT N'SALONLAR', COUNT(*) FROM SALONLAR
                UNION ALL SELECT N'KOLTUKLAR', COUNT(*) FROM KOLTUKLAR
                UNION ALL SELECT N'BILETFIYATLARI', COUNT(*) FROM BILETFIYATLARI
                UNION ALL SELECT N'SEANSLAR', COUNT(*) FROM SEANSLAR
                UNION ALL SELECT N'MUSTERILER', COUNT(*) FROM MUSTERILER
                UNION ALL SELECT N'ODEMELER', COUNT(*) FROM ODEMELER
                UNION ALL SELECT N'BILETLER', COUNT(*) FROM BILETLER;";

            await using var countCmd = new SqlCommand(countSql, dbConn);
            await using var reader = await countCmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                counts[reader.GetString(0)] = reader.GetInt32(1);
            }

            return new DbStatusInfo(
                IsConnected: true,
                DatabaseExists: true,
                ServerName: sqlServerName,
                ActiveServer: server,
                DatabaseName: "SinemaDB",
                ErrorMessage: null,
                TableCounts: counts
            );
        }
        catch (Exception ex)
        {
            return new DbStatusInfo(
                IsConnected: false,
                DatabaseExists: false,
                ServerName: server,
                ActiveServer: server,
                DatabaseName: "SinemaDB",
                ErrorMessage: ex.Message,
                TableCounts: counts
            );
        }
    }

    public async Task<(bool Success, string Message, int BatchesExecuted)> ExecuteSinemaDbScriptAsync()
    {
        var scriptPath = Path.Combine(_env.ContentRootPath, "Database", "SinemaDB.sql");
        if (!File.Exists(scriptPath))
            return (false, $"SinemaDB.sql bulunamadı: {scriptPath}", 0);

        var sqlText = await File.ReadAllTextAsync(scriptPath);
        var batches = Regex.Split(sqlText, @"^\s*GO\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase)
            .Select(b => b.Trim())
            .Where(b => !string.IsNullOrWhiteSpace(b))
            .ToList();

        var server = await EnsureServerResolvedAsync();
        await using var conn = new SqlConnection(BuildConnectionString(server, "master", timeoutSeconds: 30));
        await conn.OpenAsync();

        int executed = 0;
        foreach (var batch in batches)
        {
            await using var cmd = new SqlCommand(batch, conn) { CommandTimeout = 60 };
            await cmd.ExecuteNonQueryAsync();
            executed++;
        }

        return (true, $"SinemaDB.sql başarıyla çalıştırıldı ({executed} SQL bloğu tamamlandı).", executed);
    }
}
