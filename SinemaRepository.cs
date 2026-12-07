using System.Data;
using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Data.SqlClient;
using SinemaOtomasyon.Models;

namespace SinemaOtomasyon.Services;

public class SinemaRepository
{
    private readonly DbConnectionManager _db;
    private static readonly CultureInfo TrCulture = new("tr-TR");

    public SinemaRepository(DbConnectionManager db)
    {
        _db = db;
    }

    public static string ComputeSha256(string raw)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(raw));
        return Convert.ToHexStringLower(bytes);
    }

    private static string GunAdiGetir(DateTime dt) => dt.DayOfWeek switch
    {
        DayOfWeek.Monday => "Pazartesi",
        DayOfWeek.Tuesday => "Salı",
        DayOfWeek.Wednesday => "Çarşamba",
        DayOfWeek.Thursday => "Perşembe",
        DayOfWeek.Friday => "Cuma",
        DayOfWeek.Saturday => "Cumartesi",
        DayOfWeek.Sunday => "Pazar",
        _ => dt.ToString("dddd", TrCulture)
    };

    // =========================================================================
    // 1. TURLER, OYUNCULAR, YONETMENLER
    // =========================================================================

    public async Task<List<TurDto>> GetTurlerAsync(bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();
        var sql = @"
            SELECT t.TurID, t.TurAdi, t.Aciklama, t.AktifMi,
                   (SELECT COUNT(*) FROM FILMTURLERI ft INNER JOIN FILMLER f ON f.FilmID = ft.FilmID WHERE ft.TurID = t.TurID AND f.AktifMi = 1) AS FilmSayisi
            FROM TURLER t
            WHERE (@inc = 1 OR t.AktifMi = 1)
            ORDER BY t.TurAdi;";

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);

        var list = new List<TurDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new TurDto(
                r.GetInt32(0),
                r.GetString(1),
                r.IsDBNull(2) ? null : r.GetString(2),
                r.GetBoolean(3),
                r.GetInt32(4)
            ));
        }
        return list;
    }

    public async Task<int> UpsertTurAsync(int? id, TurUpsertRequest req)
    {
        await using var conn = await _db.OpenConnectionAsync();
        if (id is null or <= 0)
        {
            const string sql = @"
                INSERT INTO TURLER (TurAdi, Aciklama, AktifMi)
                OUTPUT INSERTED.TurID
                VALUES (@ad, @aciklama, @aktif);";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@ad", req.TurAdi.Trim());
            cmd.Parameters.AddWithValue("@aciklama", (object?)req.Aciklama?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }
        else
        {
            const string sql = @"
                UPDATE TURLER
                SET TurAdi = @ad, Aciklama = @aciklama, AktifMi = @aktif
                WHERE TurID = @id;";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id.Value);
            cmd.Parameters.AddWithValue("@ad", req.TurAdi.Trim());
            cmd.Parameters.AddWithValue("@aciklama", (object?)req.Aciklama?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            await cmd.ExecuteNonQueryAsync();
            return id.Value;
        }
    }

    public async Task<List<OyuncuDto>> GetOyuncularAsync(bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            SELECT OyuncuID, Ad, Soyad, DogumTarihi, Uyruk, AktifMi
            FROM OYUNCULAR
            WHERE (@inc = 1 OR AktifMi = 1)
            ORDER BY Ad, Soyad;";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);

        var list = new List<OyuncuDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new OyuncuDto(
                r.GetInt32(0),
                r.GetString(1),
                r.GetString(2),
                r.IsDBNull(3) ? null : r.GetDateTime(3).ToString("yyyy-MM-dd"),
                r.IsDBNull(4) ? null : r.GetString(4),
                r.GetBoolean(5)
            ));
        }
        return list;
    }

    public async Task<int> UpsertOyuncuAsync(int? id, KisiUpsertRequest req)
    {
        await using var conn = await _db.OpenConnectionAsync();
        object dob = DateTime.TryParse(req.DogumTarihi, out var dt) ? dt.Date : DBNull.Value;

        if (id is null or <= 0)
        {
            const string sql = @"
                INSERT INTO OYUNCULAR (Ad, Soyad, DogumTarihi, Uyruk, AktifMi)
                OUTPUT INSERTED.OyuncuID
                VALUES (@ad, @soyad, @dob, @uyruk, @aktif);";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@ad", req.Ad.Trim());
            cmd.Parameters.AddWithValue("@soyad", req.Soyad.Trim());
            cmd.Parameters.AddWithValue("@dob", dob);
            cmd.Parameters.AddWithValue("@uyruk", (object?)req.Uyruk?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }
        else
        {
            const string sql = @"
                UPDATE OYUNCULAR
                SET Ad = @ad, Soyad = @soyad, DogumTarihi = @dob, Uyruk = @uyruk, AktifMi = @aktif
                WHERE OyuncuID = @id;";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id.Value);
            cmd.Parameters.AddWithValue("@ad", req.Ad.Trim());
            cmd.Parameters.AddWithValue("@soyad", req.Soyad.Trim());
            cmd.Parameters.AddWithValue("@dob", dob);
            cmd.Parameters.AddWithValue("@uyruk", (object?)req.Uyruk?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            await cmd.ExecuteNonQueryAsync();
            return id.Value;
        }
    }

    public async Task<List<YonetmenDto>> GetYonetmenlerAsync(bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            SELECT YonetmenID, Ad, Soyad, DogumTarihi, Uyruk, AktifMi
            FROM YONETMENLER
            WHERE (@inc = 1 OR AktifMi = 1)
            ORDER BY Ad, Soyad;";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);

        var list = new List<YonetmenDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new YonetmenDto(
                r.GetInt32(0),
                r.GetString(1),
                r.GetString(2),
                r.IsDBNull(3) ? null : r.GetDateTime(3).ToString("yyyy-MM-dd"),
                r.IsDBNull(4) ? null : r.GetString(4),
                r.GetBoolean(5)
            ));
        }
        return list;
    }

    public async Task<int> UpsertYonetmenAsync(int? id, KisiUpsertRequest req)
    {
        await using var conn = await _db.OpenConnectionAsync();
        object dob = DateTime.TryParse(req.DogumTarihi, out var dt) ? dt.Date : DBNull.Value;

        if (id is null or <= 0)
        {
            const string sql = @"
                INSERT INTO YONETMENLER (Ad, Soyad, DogumTarihi, Uyruk, AktifMi)
                OUTPUT INSERTED.YonetmenID
                VALUES (@ad, @soyad, @dob, @uyruk, @aktif);";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@ad", req.Ad.Trim());
            cmd.Parameters.AddWithValue("@soyad", req.Soyad.Trim());
            cmd.Parameters.AddWithValue("@dob", dob);
            cmd.Parameters.AddWithValue("@uyruk", (object?)req.Uyruk?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }
        else
        {
            const string sql = @"
                UPDATE YONETMENLER
                SET Ad = @ad, Soyad = @soyad, DogumTarihi = @dob, Uyruk = @uyruk, AktifMi = @aktif
                WHERE YonetmenID = @id;";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id.Value);
            cmd.Parameters.AddWithValue("@ad", req.Ad.Trim());
            cmd.Parameters.AddWithValue("@soyad", req.Soyad.Trim());
            cmd.Parameters.AddWithValue("@dob", dob);
            cmd.Parameters.AddWithValue("@uyruk", (object?)req.Uyruk?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            await cmd.ExecuteNonQueryAsync();
            return id.Value;
        }
    }

    // =========================================================================
    // 2. FILMLER & M:N İLİŞKİLER (FILMTURLERI, FILMYONETMENLER, FILMOYUNCULAR)
    // =========================================================================

    public async Task<List<FilmDto>> GetFilmlerAsync(bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();

        var turlerByFilm = new Dictionary<int, List<TurDto>>();
        await using (var cmdT = new SqlCommand(@"
            SELECT ft.FilmID, t.TurID, t.TurAdi, t.Aciklama, t.AktifMi
            FROM FILMTURLERI ft
            INNER JOIN TURLER t ON t.TurID = ft.TurID
            WHERE (@inc = 1 OR t.AktifMi = 1);", conn))
        {
            cmdT.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);
            await using var r = await cmdT.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                var fid = r.GetInt32(0);
                if (!turlerByFilm.TryGetValue(fid, out var list))
                    turlerByFilm[fid] = list = [];
                list.Add(new TurDto(r.GetInt32(1), r.GetString(2), r.IsDBNull(3) ? null : r.GetString(3), r.GetBoolean(4)));
            }
        }

        var yonetmenByFilm = new Dictionary<int, List<YonetmenDto>>();
        await using (var cmdY = new SqlCommand(@"
            SELECT fy.FilmID, y.YonetmenID, y.Ad, y.Soyad, y.DogumTarihi, y.Uyruk, y.AktifMi
            FROM FILMYONETMENLER fy
            INNER JOIN YONETMENLER y ON y.YonetmenID = fy.YonetmenID
            WHERE (@inc = 1 OR y.AktifMi = 1);", conn))
        {
            cmdY.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);
            await using var r = await cmdY.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                var fid = r.GetInt32(0);
                if (!yonetmenByFilm.TryGetValue(fid, out var list))
                    yonetmenByFilm[fid] = list = [];
                list.Add(new YonetmenDto(
                    r.GetInt32(1), r.GetString(2), r.GetString(3),
                    r.IsDBNull(4) ? null : r.GetDateTime(4).ToString("yyyy-MM-dd"),
                    r.IsDBNull(5) ? null : r.GetString(5),
                    r.GetBoolean(6)
                ));
            }
        }

        var oyuncuByFilm = new Dictionary<int, List<OyuncuDto>>();
        await using (var cmdO = new SqlCommand(@"
            SELECT fo.FilmID, o.OyuncuID, o.Ad, o.Soyad, o.DogumTarihi, o.Uyruk, o.AktifMi, fo.KarakterAdi
            FROM FILMOYUNCULAR fo
            INNER JOIN OYUNCULAR o ON o.OyuncuID = fo.OyuncuID
            WHERE (@inc = 1 OR o.AktifMi = 1);", conn))
        {
            cmdO.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);
            await using var r = await cmdO.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                var fid = r.GetInt32(0);
                if (!oyuncuByFilm.TryGetValue(fid, out var list))
                    oyuncuByFilm[fid] = list = [];
                list.Add(new OyuncuDto(
                    r.GetInt32(1), r.GetString(2), r.GetString(3),
                    r.IsDBNull(4) ? null : r.GetDateTime(4).ToString("yyyy-MM-dd"),
                    r.IsDBNull(5) ? null : r.GetString(5),
                    r.GetBoolean(6),
                    r.IsDBNull(7) ? null : r.GetString(7)
                ));
            }
        }

        const string filmSql = @"
            SELECT f.FilmID, f.FilmAdi, f.OrijinalAdi, f.Aciklama, f.Sure,
                   f.VizyonTarihi, f.YasSiniri, f.Dil, f.PosterURL, f.AktifMi,
                   (SELECT COUNT(*) FROM SEANSLAR s WHERE s.FilmID = f.FilmID AND s.AktifMi = 1) AS AktifSeansSayisi
            FROM FILMLER f
            WHERE (@inc = 1 OR f.AktifMi = 1)
            ORDER BY f.AktifMi DESC, f.VizyonTarihi DESC, f.FilmID DESC;";

        var filmler = new List<FilmDto>();
        await using (var cmdF = new SqlCommand(filmSql, conn))
        {
            cmdF.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);
            await using var r = await cmdF.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                var fid = r.GetInt32(0);
                filmler.Add(new FilmDto(
                    fid,
                    r.GetString(1),
                    r.IsDBNull(2) ? null : r.GetString(2),
                    r.IsDBNull(3) ? null : r.GetString(3),
                    r.GetInt32(4),
                    r.IsDBNull(5) ? null : r.GetDateTime(5).ToString("yyyy-MM-dd"),
                    r.IsDBNull(6) ? null : r.GetString(6),
                    r.IsDBNull(7) ? null : r.GetString(7),
                    r.IsDBNull(8) ? null : r.GetString(8),
                    r.GetBoolean(9),
                    turlerByFilm.GetValueOrDefault(fid, []),
                    yonetmenByFilm.GetValueOrDefault(fid, []),
                    oyuncuByFilm.GetValueOrDefault(fid, []),
                    r.GetInt32(10)
                ));
            }
        }

        return filmler;
    }

    public async Task<int> UpsertFilmAsync(int? filmId, FilmUpsertRequest req)
    {
        if (req.Sure <= 0)
            throw new InvalidOperationException("Film süresi 0 dakikadan büyük olmalıdır.");

        await using var conn = await _db.OpenConnectionAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            object vizyon = DateTime.TryParse(req.VizyonTarihi, out var dt) ? dt.Date : DBNull.Value;
            int targetId;

            if (filmId is null or <= 0)
            {
                const string insertSql = @"
                    INSERT INTO FILMLER (FilmAdi, OrijinalAdi, Aciklama, Sure, VizyonTarihi, YasSiniri, Dil, PosterURL, AktifMi)
                    OUTPUT INSERTED.FilmID
                    VALUES (@ad, @orj, @aciklama, @sure, @vizyon, @yas, @dil, @poster, @aktif);";
                await using var cmd = new SqlCommand(insertSql, conn, tx);
                cmd.Parameters.AddWithValue("@ad", req.FilmAdi.Trim());
                cmd.Parameters.AddWithValue("@orj", (object?)req.OrijinalAdi?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@aciklama", (object?)req.Aciklama?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@sure", req.Sure);
                cmd.Parameters.AddWithValue("@vizyon", vizyon);
                cmd.Parameters.AddWithValue("@yas", (object?)req.YasSiniri?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@dil", (object?)req.Dil?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@poster", (object?)req.PosterURL?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
                targetId = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            }
            else
            {
                targetId = filmId.Value;
                const string updateSql = @"
                    UPDATE FILMLER
                    SET FilmAdi = @ad, OrijinalAdi = @orj, Aciklama = @aciklama, Sure = @sure,
                        VizyonTarihi = @vizyon, YasSiniri = @yas, Dil = @dil, PosterURL = @poster, AktifMi = @aktif
                    WHERE FilmID = @id;";
                await using var cmd = new SqlCommand(updateSql, conn, tx);
                cmd.Parameters.AddWithValue("@id", targetId);
                cmd.Parameters.AddWithValue("@ad", req.FilmAdi.Trim());
                cmd.Parameters.AddWithValue("@orj", (object?)req.OrijinalAdi?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@aciklama", (object?)req.Aciklama?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@sure", req.Sure);
                cmd.Parameters.AddWithValue("@vizyon", vizyon);
                cmd.Parameters.AddWithValue("@yas", (object?)req.YasSiniri?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@dil", (object?)req.Dil?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@poster", (object?)req.PosterURL?.Trim() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
                await cmd.ExecuteNonQueryAsync();
            }

            if (req.TurIDs is not null)
            {
                await using (var del = new SqlCommand("DELETE FROM FILMTURLERI WHERE FilmID = @fid;", conn, tx))
                {
                    del.Parameters.AddWithValue("@fid", targetId);
                    await del.ExecuteNonQueryAsync();
                }
                foreach (var tid in req.TurIDs.Distinct())
                {
                    await using var ins = new SqlCommand("INSERT INTO FILMTURLERI (FilmID, TurID) VALUES (@fid, @tid);", conn, tx);
                    ins.Parameters.AddWithValue("@fid", targetId);
                    ins.Parameters.AddWithValue("@tid", tid);
                    await ins.ExecuteNonQueryAsync();
                }
            }

            if (req.YonetmenIDs is not null)
            {
                await using (var del = new SqlCommand("DELETE FROM FILMYONETMENLER WHERE FilmID = @fid;", conn, tx))
                {
                    del.Parameters.AddWithValue("@fid", targetId);
                    await del.ExecuteNonQueryAsync();
                }
                foreach (var yid in req.YonetmenIDs.Distinct())
                {
                    await using var ins = new SqlCommand("INSERT INTO FILMYONETMENLER (FilmID, YonetmenID) VALUES (@fid, @yid);", conn, tx);
                    ins.Parameters.AddWithValue("@fid", targetId);
                    ins.Parameters.AddWithValue("@yid", yid);
                    await ins.ExecuteNonQueryAsync();
                }
            }

            if (req.Oyuncular is not null)
            {
                await using (var del = new SqlCommand("DELETE FROM FILMOYUNCULAR WHERE FilmID = @fid;", conn, tx))
                {
                    del.Parameters.AddWithValue("@fid", targetId);
                    await del.ExecuteNonQueryAsync();
                }
                foreach (var oy in req.Oyuncular.DistinctBy(x => x.OyuncuID))
                {
                    await using var ins = new SqlCommand("INSERT INTO FILMOYUNCULAR (FilmID, OyuncuID, KarakterAdi) VALUES (@fid, @oid, @kar);", conn, tx);
                    ins.Parameters.AddWithValue("@fid", targetId);
                    ins.Parameters.AddWithValue("@oid", oy.OyuncuID);
                    ins.Parameters.AddWithValue("@kar", (object?)oy.KarakterAdi?.Trim() ?? DBNull.Value);
                    await ins.ExecuteNonQueryAsync();
                }
            }

            await tx.CommitAsync();
            return targetId;
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    // =========================================================================
    // 3. SINEMALAR, SALONLAR, KOLTUKLAR
    // =========================================================================

    public async Task<List<SinemaDto>> GetSinemalarAsync(bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            SELECT s.SinemaID, s.SinemaAdi, s.Adres, s.Il, s.Ilce, s.Sirket, s.AktifMi,
                   (SELECT COUNT(*) FROM SALONLAR sl WHERE sl.SinemaID = s.SinemaID AND (@inc = 1 OR sl.AktifMi = 1)) AS SalonSayisi,
                   CASE WHEN EXISTS (
                       SELECT 1 FROM BILETFIYATLARI bf
                       WHERE bf.SinemaID = s.SinemaID AND bf.GunTipi = N'Carsamba' AND bf.AktifMi = 1
                   ) THEN 1 ELSE 0 END AS CarsambaVarMi
            FROM SINEMALAR s
            WHERE (@inc = 1 OR s.AktifMi = 1)
            ORDER BY s.Il, s.SinemaAdi;";

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);

        var list = new List<SinemaDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new SinemaDto(
                r.GetInt32(0),
                r.GetString(1),
                r.IsDBNull(2) ? null : r.GetString(2),
                r.IsDBNull(3) ? null : r.GetString(3),
                r.IsDBNull(4) ? null : r.GetString(4),
                r.IsDBNull(5) ? null : r.GetString(5),
                r.GetBoolean(6),
                r.GetInt32(7),
                r.GetInt32(8) == 1
            ));
        }
        return list;
    }

    public async Task<int> UpsertSinemaAsync(int? id, SinemaUpsertRequest req)
    {
        await using var conn = await _db.OpenConnectionAsync();
        if (id is null or <= 0)
        {
            const string sql = @"
                INSERT INTO SINEMALAR (SinemaAdi, Adres, Il, Ilce, Sirket, AktifMi)
                OUTPUT INSERTED.SinemaID
                VALUES (@ad, @adres, @il, @ilce, @sirket, @aktif);";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@ad", req.SinemaAdi.Trim());
            cmd.Parameters.AddWithValue("@adres", (object?)req.Adres?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@il", (object?)req.Il?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@ilce", (object?)req.Ilce?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@sirket", (object?)req.Sirket?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }
        else
        {
            const string sql = @"
                UPDATE SINEMALAR
                SET SinemaAdi = @ad, Adres = @adres, Il = @il, Ilce = @ilce, Sirket = @sirket, AktifMi = @aktif
                WHERE SinemaID = @id;";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id.Value);
            cmd.Parameters.AddWithValue("@ad", req.SinemaAdi.Trim());
            cmd.Parameters.AddWithValue("@adres", (object?)req.Adres?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@il", (object?)req.Il?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@ilce", (object?)req.Ilce?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@sirket", (object?)req.Sirket?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            await cmd.ExecuteNonQueryAsync();
            return id.Value;
        }
    }

    public async Task<List<SalonDto>> GetSalonlarAsync(int? sinemaId = null, bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            SELECT sl.SalonID, sl.SinemaID, sn.SinemaAdi, sl.SalonAdi, sl.SalonTipi, sl.Kapasite, sl.AktifMi,
                   (SELECT COUNT(*) FROM KOLTUKLAR k WHERE k.SalonID = sl.SalonID AND k.AktifMi = 1) AS MevcutKoltuk
            FROM SALONLAR sl
            INNER JOIN SINEMALAR sn ON sn.SinemaID = sl.SinemaID
            WHERE (@sinemaId IS NULL OR sl.SinemaID = @sinemaId)
              AND (@inc = 1 OR (sl.AktifMi = 1 AND sn.AktifMi = 1))
            ORDER BY sn.SinemaAdi, sl.SalonAdi;";

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@sinemaId", (object?)sinemaId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);

        var list = new List<SalonDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new SalonDto(
                r.GetInt32(0),
                r.GetInt32(1),
                r.GetString(2),
                r.GetString(3),
                r.IsDBNull(4) ? null : r.GetString(4),
                r.GetInt32(5),
                r.GetBoolean(6),
                r.GetInt32(7)
            ));
        }
        return list;
    }

    public async Task<int> UpsertSalonAsync(int? id, SalonUpsertRequest req)
    {
        await using var conn = await _db.OpenConnectionAsync();
        int salonId;

        if (id is null or <= 0)
        {
            const string sql = @"
                INSERT INTO SALONLAR (SinemaID, SalonAdi, SalonTipi, Kapasite, AktifMi)
                OUTPUT INSERTED.SalonID
                VALUES (@sid, @ad, @tip, @kap, @aktif);";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@sid", req.SinemaID);
            cmd.Parameters.AddWithValue("@ad", req.SalonAdi.Trim());
            cmd.Parameters.AddWithValue("@tip", (object?)req.SalonTipi?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@kap", req.Kapasite);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            salonId = Convert.ToInt32(await cmd.ExecuteScalarAsync());

            if (req.OtomatikKoltukOlustur && req.SiraSayisi > 0 && req.SiraBasiKoltuk > 0)
            {
                var defaultSeatType = string.Equals(req.SalonTipi, "VIP", StringComparison.OrdinalIgnoreCase) ? "Ikili" : "Normal";
                await GenerateSeatsForSalonAsync(salonId, new KoltukTopluOlusturRequest(
                    req.SiraSayisi,
                    req.SiraBasiKoltuk,
                    defaultSeatType,
                    req.EngelliKoltukSayisi,
                    req.SonSiraIkiliMi,
                    MevcutlariTemizle: false
                ));
            }
        }
        else
        {
            salonId = id.Value;
            const string sql = @"
                UPDATE SALONLAR
                SET SinemaID = @sid, SalonAdi = @ad, SalonTipi = @tip, Kapasite = @kap, AktifMi = @aktif
                WHERE SalonID = @id;";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", salonId);
            cmd.Parameters.AddWithValue("@sid", req.SinemaID);
            cmd.Parameters.AddWithValue("@ad", req.SalonAdi.Trim());
            cmd.Parameters.AddWithValue("@tip", (object?)req.SalonTipi?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@kap", req.Kapasite);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            await cmd.ExecuteNonQueryAsync();
        }

        return salonId;
    }

    public async Task<List<KoltukDto>> GetSalonKoltuklariAsync(int salonId)
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            SELECT KoltukID, SalonID, SiraNo, KoltukNo, KoltukTipi, AktifMi
            FROM KOLTUKLAR
            WHERE SalonID = @sid
            ORDER BY LEN(SiraNo), SiraNo, TRY_CAST(KoltukNo AS INT), KoltukNo;";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@sid", salonId);

        var list = new List<KoltukDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new KoltukDto(
                r.GetInt32(0),
                r.GetInt32(1),
                r.GetString(2),
                r.GetString(3),
                r.GetString(4),
                r.GetBoolean(5)
            ));
        }
        return list;
    }

    public async Task<int> GenerateSeatsForSalonAsync(int salonId, KoltukTopluOlusturRequest req)
    {
        if (req.SiraSayisi is < 1 or > 26 || req.SiraBasiKoltuk is < 1 or > 40)
            throw new InvalidOperationException("Sıra sayısı (1-26) ve sıra başı koltuk sayısı (1-40) aralığında olmalıdır.");

        await using var conn = await _db.OpenConnectionAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            if (req.MevcutlariTemizle)
            {
                // Bilet kesilmemiş koltukları sil, bilet kesilmiş olanları koru (FK_BILETLER_KOLTUKLAR kuralı)
                const string delSql = @"
                    DELETE FROM KOLTUKLAR
                    WHERE SalonID = @sid
                      AND NOT EXISTS (SELECT 1 FROM BILETLER b WHERE b.KoltukID = KOLTUKLAR.KoltukID);";
                await using var delCmd = new SqlCommand(delSql, conn, tx);
                delCmd.Parameters.AddWithValue("@sid", salonId);
                await delCmd.ExecuteNonQueryAsync();
            }

            int affected = 0;
            for (int rIdx = 0; rIdx < req.SiraSayisi; rIdx++)
            {
                string siraNo = ((char)('A' + rIdx)).ToString();
                for (int cIdx = 1; cIdx <= req.SiraBasiKoltuk; cIdx++)
                {
                    string koltukTipi = req.VarsayilanTip;
                    if (rIdx == req.SiraSayisi - 1 && cIdx <= req.SonSiraEngelliSayisi)
                        koltukTipi = "Engelli";
                    else if (req.SonIkiSiraSagIkiliMi && rIdx >= Math.Max(0, req.SiraSayisi - 2) && cIdx > req.SiraBasiKoltuk - 2)
                        koltukTipi = "Ikili";

                    // UQ_KOLTUKLAR_SALONID_SIRANO_KOLTUKNO kuralına uyumlu MERGE/UPSERT
                    const string upsertSql = @"
                        IF EXISTS (SELECT 1 FROM KOLTUKLAR WHERE SalonID = @sid AND SiraNo = @sira AND KoltukNo = @no)
                        BEGIN
                            UPDATE KOLTUKLAR SET KoltukTipi = @tip, AktifMi = 1
                            WHERE SalonID = @sid AND SiraNo = @sira AND KoltukNo = @no;
                        END
                        ELSE
                        BEGIN
                            INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi, AktifMi)
                            VALUES (@sid, @sira, @no, @tip, 1);
                        END";
                    await using var cmd = new SqlCommand(upsertSql, conn, tx);
                    cmd.Parameters.AddWithValue("@sid", salonId);
                    cmd.Parameters.AddWithValue("@sira", siraNo);
                    cmd.Parameters.AddWithValue("@no", cIdx.ToString());
                    cmd.Parameters.AddWithValue("@tip", koltukTipi);
                    await cmd.ExecuteNonQueryAsync();
                    affected++;
                }
            }

            await using (var capCmd = new SqlCommand(@"
                UPDATE SALONLAR
                SET Kapasite = (SELECT COUNT(*) FROM KOLTUKLAR WHERE SalonID = @sid AND AktifMi = 1)
                WHERE SalonID = @sid;", conn, tx))
            {
                capCmd.Parameters.AddWithValue("@sid", salonId);
                await capCmd.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            return affected;
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task UpdateKoltukAsync(int koltukId, string koltukTipi, bool aktifMi)
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            UPDATE KOLTUKLAR SET KoltukTipi = @tip, AktifMi = @aktif WHERE KoltukID = @id;
            UPDATE SALONLAR SET Kapasite = (SELECT COUNT(*) FROM KOLTUKLAR k WHERE k.SalonID = SALONLAR.SalonID AND k.AktifMi = 1)
            WHERE SalonID = (SELECT SalonID FROM KOLTUKLAR WHERE KoltukID = @id);";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@id", koltukId);
        cmd.Parameters.AddWithValue("@tip", koltukTipi);
        cmd.Parameters.AddWithValue("@aktif", aktifMi);
        await cmd.ExecuteNonQueryAsync();
    }

    // =========================================================================
    // 4. BILETFIYATLARI & ÇARŞAMBA HALK GÜNÜ FİYATLANDIRMA MOTORU
    // =========================================================================

    public async Task<List<BiletFiyatDto>> GetBiletFiyatlariAsync(int? sinemaId = null, bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            SELECT bf.FiyatID, bf.SinemaID, s.SinemaAdi, bf.BiletTipi, bf.Format, bf.GunTipi,
                   bf.Fiyat, bf.BaslangicTarihi, bf.BitisTarihi, bf.AktifMi
            FROM BILETFIYATLARI bf
            INNER JOIN SINEMALAR s ON s.SinemaID = bf.SinemaID
            WHERE (@sid IS NULL OR bf.SinemaID = @sid)
              AND (@inc = 1 OR bf.AktifMi = 1)
            ORDER BY s.SinemaAdi, bf.GunTipi DESC, bf.Format, bf.BiletTipi;";

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@sid", (object?)sinemaId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);

        var list = new List<BiletFiyatDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new BiletFiyatDto(
                r.GetInt32(0),
                r.GetInt32(1),
                r.GetString(2),
                r.GetString(3),
                r.GetString(4),
                r.GetString(5),
                r.GetDecimal(6),
                r.GetDateTime(7).ToString("yyyy-MM-dd"),
                r.IsDBNull(8) ? null : r.GetDateTime(8).ToString("yyyy-MM-dd"),
                r.GetBoolean(9)
            ));
        }
        return list;
    }

    public async Task<int> UpsertBiletFiyatAsync(int? id, BiletFiyatUpsertRequest req)
    {
        if (req.Fiyat < 0)
            throw new InvalidOperationException("Bilet fiyatı negatif olamaz.");
        if (!DateTime.TryParse(req.BaslangicTarihi, out var baslangic))
            throw new InvalidOperationException("Geçerli bir başlangıç tarihi giriniz.");

        object bitis = DBNull.Value;
        if (!string.IsNullOrWhiteSpace(req.BitisTarihi))
        {
            if (!DateTime.TryParse(req.BitisTarihi, out var bitisDt))
                throw new InvalidOperationException("Geçerli bir bitiş tarihi giriniz.");
            if (bitisDt.Date < baslangic.Date)
                throw new InvalidOperationException("Bitiş tarihi başlangıç tarihinden önce olamaz.");
            bitis = bitisDt.Date;
        }

        await using var conn = await _db.OpenConnectionAsync();
        if (id is null or <= 0)
        {
            const string sql = @"
                INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi, BitisTarihi, AktifMi)
                OUTPUT INSERTED.FiyatID
                VALUES (@sid, @tip, @fmt, @gun, @fiyat, @bas, @bit, @aktif);";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@sid", req.SinemaID);
            cmd.Parameters.AddWithValue("@tip", req.BiletTipi.Trim());
            cmd.Parameters.AddWithValue("@fmt", req.Format.Trim());
            cmd.Parameters.AddWithValue("@gun", req.GunTipi.Trim());
            cmd.Parameters.AddWithValue("@fiyat", req.Fiyat);
            cmd.Parameters.AddWithValue("@bas", baslangic.Date);
            cmd.Parameters.AddWithValue("@bit", bitis);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }
        else
        {
            const string sql = @"
                UPDATE BILETFIYATLARI
                SET SinemaID = @sid, BiletTipi = @tip, Format = @fmt, GunTipi = @gun,
                    Fiyat = @fiyat, BaslangicTarihi = @bas, BitisTarihi = @bit, AktifMi = @aktif
                WHERE FiyatID = @id;";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id.Value);
            cmd.Parameters.AddWithValue("@sid", req.SinemaID);
            cmd.Parameters.AddWithValue("@tip", req.BiletTipi.Trim());
            cmd.Parameters.AddWithValue("@fmt", req.Format.Trim());
            cmd.Parameters.AddWithValue("@gun", req.GunTipi.Trim());
            cmd.Parameters.AddWithValue("@fiyat", req.Fiyat);
            cmd.Parameters.AddWithValue("@bas", baslangic.Date);
            cmd.Parameters.AddWithValue("@bit", bitis);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            await cmd.ExecuteNonQueryAsync();
            return id.Value;
        }
    }

    public async Task<int> ApplyTopluCarsambaKampanyasiAsync(TopluCarsambaKampanyaRequest req)
    {
        if (!DateTime.TryParse(req.BaslangicTarihi, out var baslangic))
            baslangic = new DateTime(2024, 1, 1);
        object bitis = DateTime.TryParse(req.BitisTarihi, out var bDt) ? bDt.Date : DBNull.Value;

        await using var conn = await _db.OpenConnectionAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            // Sinemadaki mevcut aktif Normal formatları ve Tam fiyatlarını çek
            var formats = new List<(string Format, decimal NormalTamFiyat)>();
            await using (var fCmd = new SqlCommand(@"
                SELECT Format, MAX(CASE WHEN BiletTipi = N'Tam' THEN Fiyat ELSE Fiyat END) AS RefFiyat
                FROM BILETFIYATLARI
                WHERE SinemaID = @sid AND GunTipi = N'Normal' AND AktifMi = 1
                GROUP BY Format;", conn, tx))
            {
                fCmd.Parameters.AddWithValue("@sid", req.SinemaID);
                await using var r = await fCmd.ExecuteReaderAsync();
                while (await r.ReadAsync())
                    formats.Add((r.GetString(0), r.GetDecimal(1)));
            }

            // Eğer Normal fiyat tablosu boşsa sinemanın salon tiplerinden üret
            if (formats.Count == 0)
            {
                await using var sCmd = new SqlCommand(@"
                    SELECT DISTINCT COALESCE(SalonTipi, N'2D') FROM SALONLAR WHERE SinemaID = @sid AND AktifMi = 1;", conn, tx);
                sCmd.Parameters.AddWithValue("@sid", req.SinemaID);
                await using var r = await sCmd.ExecuteReaderAsync();
                while (await r.ReadAsync())
                    formats.Add((r.GetString(0), 200m));
            }

            int updated = 0;
            foreach (var (fmt, refFiyat) in formats)
            {
                decimal yeniFiyat = string.Equals(req.Mod, "YuzdeIndirim", StringComparison.OrdinalIgnoreCase)
                    ? Math.Round(refFiyat * (100m - Math.Clamp(req.Deger, 1m, 90m)) / 100m, 2)
                    : req.Deger;

                const string upsertSql = @"
                    IF EXISTS (SELECT 1 FROM BILETFIYATLARI WHERE SinemaID = @sid AND Format = @fmt AND GunTipi = N'Carsamba' AND BiletTipi = N'Herkes')
                    BEGIN
                        UPDATE BILETFIYATLARI
                        SET Fiyat = @fiyat, BaslangicTarihi = @bas, BitisTarihi = @bit, AktifMi = 1
                        WHERE SinemaID = @sid AND Format = @fmt AND GunTipi = N'Carsamba' AND BiletTipi = N'Herkes';
                    END
                    ELSE
                    BEGIN
                        INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi, BitisTarihi, AktifMi)
                        VALUES (@sid, N'Herkes', @fmt, N'Carsamba', @fiyat, @bas, @bit, 1);
                    END";

                await using var cmd = new SqlCommand(upsertSql, conn, tx);
                cmd.Parameters.AddWithValue("@sid", req.SinemaID);
                cmd.Parameters.AddWithValue("@fmt", fmt);
                cmd.Parameters.AddWithValue("@fiyat", yeniFiyat);
                cmd.Parameters.AddWithValue("@bas", baslangic.Date);
                cmd.Parameters.AddWithValue("@bit", bitis);
                await cmd.ExecuteNonQueryAsync();
                updated++;
            }

            // Bu sinemadaki Çarşamba günü olan aktif seansların FiyatID referansını da otomatik senkronize et!
            const string syncSeansSql = @"
                UPDATE s
                SET s.FiyatID = bf.FiyatID
                FROM SEANSLAR s
                INNER JOIN SALONLAR sl ON sl.SalonID = s.SalonID
                INNER JOIN BILETFIYATLARI bf ON bf.SinemaID = sl.SinemaID
                    AND bf.Format = COALESCE(s.Format, sl.SalonTipi, N'2D')
                    AND bf.GunTipi = N'Carsamba'
                    AND bf.AktifMi = 1
                WHERE sl.SinemaID = @sid
                  AND ((DATEDIFF(DAY, '19000103', s.Tarih) % 7 + 7) % 7) = 0;";
            // Not: 1900-01-03 Çarşamba günüdür, DATEDIFF % 7 == 0 dil/DATEFIRST bağımsız Çarşamba kontrolü yapar!
            await using (var syncCmd = new SqlCommand(syncSeansSql, conn, tx))
            {
                syncCmd.Parameters.AddWithValue("@sid", req.SinemaID);
                await syncCmd.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            return updated;
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    /// <summary>
    /// Seans tarihine (Çarşamba vs Normal), sinemaya, formata ve geçerlilik tarih aralığına göre
    /// uygulanabilir bilet tiplerini ve fiyatları hesaplar.
    /// </summary>
    private static async Task<List<FiyatSecenegiDto>> ResolveSeansPricingInternalAsync(
        SqlConnection conn,
        SqlTransaction? tx,
        int sinemaId,
        string format,
        DateTime seansTarih,
        int fallbackFiyatId)
    {
        bool isCarsamba = seansTarih.DayOfWeek == DayOfWeek.Wednesday;

        const string sql = @"
            SELECT FiyatID, BiletTipi, GunTipi, Format, Fiyat
            FROM BILETFIYATLARI
            WHERE SinemaID = @sid
              AND Format = @fmt
              AND AktifMi = 1
              AND BaslangicTarihi <= @tarih
              AND (BitisTarihi IS NULL OR BitisTarihi >= @tarih)
            ORDER BY Fiyat DESC;";

        var rows = new List<(int FiyatID, string BiletTipi, string GunTipi, string Format, decimal Fiyat)>();
        await using (var cmd = new SqlCommand(sql, conn, tx))
        {
            cmd.Parameters.AddWithValue("@sid", sinemaId);
            cmd.Parameters.AddWithValue("@fmt", format);
            cmd.Parameters.AddWithValue("@tarih", seansTarih.Date);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                rows.Add((r.GetInt32(0), r.GetString(1), r.GetString(2), r.GetString(3), r.GetDecimal(4)));
            }
        }

        decimal? normalTam = rows
            .Where(x => x.GunTipi.Equals("Normal", StringComparison.OrdinalIgnoreCase) && x.BiletTipi.Equals("Tam", StringComparison.OrdinalIgnoreCase))
            .Select(x => (decimal?)x.Fiyat)
            .FirstOrDefault();

        var secenekler = new List<FiyatSecenegiDto>();

        if (isCarsamba)
        {
            var carsambaRows = rows.Where(x => x.GunTipi.Equals("Carsamba", StringComparison.OrdinalIgnoreCase)).ToList();
            if (carsambaRows.Count > 0)
            {
                foreach (var cr in carsambaRows)
                {
                    var indirim = normalTam.HasValue && normalTam.Value > cr.Fiyat ? normalTam.Value - cr.Fiyat : 0m;
                    secenekler.Add(new FiyatSecenegiDto(cr.FiyatID, cr.BiletTipi, cr.GunTipi, cr.Format, cr.Fiyat, normalTam, indirim));
                }
                return secenekler;
            }
        }

        var normalRows = rows.Where(x => x.GunTipi.Equals("Normal", StringComparison.OrdinalIgnoreCase)).ToList();
        if (normalRows.Count > 0)
        {
            foreach (var nr in normalRows)
            {
                var indirim = normalTam.HasValue && normalTam.Value > nr.Fiyat ? normalTam.Value - nr.Fiyat : 0m;
                secenekler.Add(new FiyatSecenegiDto(nr.FiyatID, nr.BiletTipi, nr.GunTipi, nr.Format, nr.Fiyat, normalTam, indirim));
            }
            return secenekler;
        }

        // Fallback: SEANSLAR.FiyatID satırını doğrudan oku
        await using (var fbCmd = new SqlCommand("SELECT FiyatID, BiletTipi, GunTipi, Format, Fiyat FROM BILETFIYATLARI WHERE FiyatID = @fid;", conn, tx))
        {
            fbCmd.Parameters.AddWithValue("@fid", fallbackFiyatId);
            await using var r = await fbCmd.ExecuteReaderAsync();
            if (await r.ReadAsync())
            {
                secenekler.Add(new FiyatSecenegiDto(r.GetInt32(0), r.GetString(1), r.GetString(2), r.GetString(3), r.GetDecimal(4), null, 0m));
            }
        }

        return secenekler;
    }

    // =========================================================================
    // 5. SEANSLAR & İNTERAKTİF KOLTUK DURUMU
    // =========================================================================

    public async Task<List<SeansDto>> GetSeanslarAsync(
        int? filmId = null,
        int? sinemaId = null,
        string? tarih = null,
        bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();

        // 1900-01-03 = Çarşamba. DATEDIFF(DAY, '19000103', s.Tarih) % 7 = 0 her dil ayarında Çarşamba demektir!
        const string sql = @"
            SELECT s.SeansID, s.FilmID, f.FilmAdi, f.Sure, f.YasSiniri, f.PosterURL,
                   s.SalonID, sl.SalonAdi, sl.SalonTipi, sl.Kapasite,
                   sn.SinemaID, sn.SinemaAdi, sn.Il, sn.Ilce,
                   s.FiyatID, s.Tarih, s.Saat,
                   COALESCE(s.Format, bf.Format, sl.SalonTipi, N'2D') AS EfektifFormat,
                   s.Dil, s.AktifMi,
                   bf.Fiyat AS BaseFiyat,
                   bf.GunTipi AS BaseGunTipi,
                   (
                       SELECT TOP 1 bfCars.Fiyat
                       FROM BILETFIYATLARI bfCars
                       WHERE bfCars.SinemaID = sn.SinemaID
                         AND bfCars.Format = COALESCE(s.Format, bf.Format, sl.SalonTipi, N'2D')
                         AND bfCars.GunTipi = N'Carsamba'
                         AND bfCars.AktifMi = 1
                         AND bfCars.BaslangicTarihi <= s.Tarih
                         AND (bfCars.BitisTarihi IS NULL OR bfCars.BitisTarihi >= s.Tarih)
                       ORDER BY bfCars.Fiyat ASC
                   ) AS CarsambaFiyati,
                   (
                       SELECT TOP 1 bfNormMin.Fiyat
                       FROM BILETFIYATLARI bfNormMin
                       WHERE bfNormMin.SinemaID = sn.SinemaID
                         AND bfNormMin.Format = COALESCE(s.Format, bf.Format, sl.SalonTipi, N'2D')
                         AND bfNormMin.GunTipi = N'Normal'
                         AND bfNormMin.AktifMi = 1
                         AND bfNormMin.BaslangicTarihi <= s.Tarih
                         AND (bfNormMin.BitisTarihi IS NULL OR bfNormMin.BitisTarihi >= s.Tarih)
                       ORDER BY bfNormMin.Fiyat ASC
                   ) AS NormalEnDusukFiyat,
                   (
                       SELECT TOP 1 bfNormTam.Fiyat
                       FROM BILETFIYATLARI bfNormTam
                       WHERE bfNormTam.SinemaID = sn.SinemaID
                         AND bfNormTam.Format = COALESCE(s.Format, bf.Format, sl.SalonTipi, N'2D')
                         AND bfNormTam.GunTipi = N'Normal'
                         AND bfNormTam.BiletTipi = N'Tam'
                         AND bfNormTam.AktifMi = 1
                   ) AS NormalTamFiyat,
                   (SELECT COUNT(*) FROM BILETLER b WHERE b.SeansID = s.SeansID AND b.BiletDurumu = N'Aktif') AS DoluKoltuk,
                   (SELECT COUNT(*) FROM KOLTUKLAR k WHERE k.SalonID = s.SalonID AND k.AktifMi = 1) AS ToplamAktifKoltuk
            FROM SEANSLAR s
            INNER JOIN FILMLER f ON f.FilmID = s.FilmID
            INNER JOIN SALONLAR sl ON sl.SalonID = s.SalonID
            INNER JOIN SINEMALAR sn ON sn.SinemaID = sl.SinemaID
            INNER JOIN BILETFIYATLARI bf ON bf.FiyatID = s.FiyatID
            WHERE (@fid IS NULL OR s.FilmID = @fid)
              AND (@sid IS NULL OR sn.SinemaID = @sid)
              AND (@tarih IS NULL OR s.Tarih = @tarih)
              AND (@inc = 1 OR (s.AktifMi = 1 AND f.AktifMi = 1 AND sl.AktifMi = 1 AND sn.AktifMi = 1))
            ORDER BY s.Tarih ASC, s.Saat ASC, sn.SinemaAdi ASC;";

        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@fid", (object?)filmId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@sid", (object?)sinemaId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@tarih", DateTime.TryParse(tarih, out var tDt) ? tDt.Date : DBNull.Value);
        cmd.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);

        var list = new List<SeansDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            var seansTarih = r.GetDateTime(15);
            var saatSpan = r.GetTimeSpan(16);
            bool carsambaMi = seansTarih.DayOfWeek == DayOfWeek.Wednesday;
            decimal baseFiyat = r.GetDecimal(20);
            decimal? carsambaFiyat = r.IsDBNull(22) ? null : r.GetDecimal(22);
            decimal? normalMin = r.IsDBNull(23) ? null : r.GetDecimal(23);
            decimal? normalTam = r.IsDBNull(24) ? null : r.GetDecimal(24);

            bool carsambaIndirimiAktif = carsambaMi && carsambaFiyat.HasValue;
            decimal baslangicFiyat = carsambaIndirimiAktif
                ? carsambaFiyat!.Value
                : (normalMin ?? baseFiyat);

            list.Add(new SeansDto(
                SeansID: r.GetInt32(0),
                FilmID: r.GetInt32(1),
                FilmAdi: r.GetString(2),
                FilmSure: r.GetInt32(3),
                YasSiniri: r.IsDBNull(4) ? null : r.GetString(4),
                PosterURL: r.IsDBNull(5) ? null : r.GetString(5),
                SalonID: r.GetInt32(6),
                SalonAdi: r.GetString(7),
                SalonTipi: r.IsDBNull(8) ? null : r.GetString(8),
                SalonKapasite: r.GetInt32(9),
                SinemaID: r.GetInt32(10),
                SinemaAdi: r.GetString(11),
                Il: r.IsDBNull(12) ? null : r.GetString(12),
                Ilce: r.IsDBNull(13) ? null : r.GetString(13),
                FiyatID: r.GetInt32(14),
                Tarih: seansTarih.ToString("yyyy-MM-dd"),
                Saat: saatSpan.ToString(@"hh\:mm"),
                GunAdi: GunAdiGetir(seansTarih),
                CarsambaMi: carsambaMi,
                CarsambaIndirimiAktifMi: carsambaIndirimiAktif,
                Format: r.GetString(17),
                Dil: r.IsDBNull(18) ? null : r.GetString(18),
                AktifMi: r.GetBoolean(19),
                BaslangicFiyati: baslangicFiyat,
                NormalTamFiyat: normalTam,
                DoluKoltukSayisi: r.GetInt32(25),
                ToplamAktifKoltuk: r.GetInt32(26)
            ));
        }

        return list;
    }

    public async Task<SeansDetayDto?> GetSeansDetayAsync(int seansId)
    {
        var allMatch = await GetSeanslarAsync(includeInactive: true);
        var seans = allMatch.FirstOrDefault(x => x.SeansID == seansId);
        if (seans is null)
            return null;

        await using var conn = await _db.OpenConnectionAsync();

        // UQ_BILETLER_AKTIF_SEANS_KOLTUK kuralı: yalnızca BiletDurumu = 'Aktif' olan biletler koltuğu dolu yapar!
        // 'Iptal' ve 'Iade' biletlerin olduğu koltuklar tekrar satın alınabilir (Boş görünür).
        const string seatSql = @"
            SELECT k.KoltukID, k.SalonID, k.SiraNo, k.KoltukNo, k.KoltukTipi, k.AktifMi,
                   b.BiletID, b.BiletTipi
            FROM KOLTUKLAR k
            LEFT JOIN BILETLER b
                ON b.KoltukID = k.KoltukID
               AND b.SeansID = @seansId
               AND b.BiletDurumu = N'Aktif'
            WHERE k.SalonID = @salonId
            ORDER BY LEN(k.SiraNo), k.SiraNo, TRY_CAST(k.KoltukNo AS INT), k.KoltukNo;";

        var koltuklar = new List<KoltukDto>();
        await using (var cmd = new SqlCommand(seatSql, conn))
        {
            cmd.Parameters.AddWithValue("@seansId", seansId);
            cmd.Parameters.AddWithValue("@salonId", seans.SalonID);
            await using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                bool dolu = !r.IsDBNull(6);
                koltuklar.Add(new KoltukDto(
                    r.GetInt32(0),
                    r.GetInt32(1),
                    r.GetString(2),
                    r.GetString(3),
                    r.GetString(4),
                    r.GetBoolean(5),
                    DoluMu: dolu,
                    SatilanBiletTipi: r.IsDBNull(7) ? null : r.GetString(7)
                ));
            }
        }

        var seansTarih = DateTime.ParseExact(seans.Tarih, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        var fiyatSecenekleri = await ResolveSeansPricingInternalAsync(
            conn, null, seans.SinemaID, seans.Format, seansTarih, seans.FiyatID);

        return new SeansDetayDto(seans, koltuklar, fiyatSecenekleri);
    }

    public async Task<int> UpsertSeansAsync(int? seansId, SeansUpsertRequest req)
    {
        if (!DateTime.TryParse(req.Tarih, out var tarihDt))
            throw new InvalidOperationException("Geçerli bir seans tarihi giriniz.");
        if (!TimeSpan.TryParse(req.Saat, out var saatSpan))
            throw new InvalidOperationException("Geçerli bir seans saati giriniz (Örn: 14:30).");

        await using var conn = await _db.OpenConnectionAsync();

        // Film süresini ve salon/sinema bilgilerini al
        int filmSure;
        string filmDil;
        await using (var fCmd = new SqlCommand("SELECT Sure, COALESCE(Dil, N'Türkçe') FROM FILMLER WHERE FilmID = @fid;", conn))
        {
            fCmd.Parameters.AddWithValue("@fid", req.FilmID);
            await using var r = await fCmd.ExecuteReaderAsync();
            if (!await r.ReadAsync())
                throw new InvalidOperationException("Seçilen film bulunamadı.");
            filmSure = r.GetInt32(0);
            filmDil = r.GetString(1);
        }

        int sinemaId;
        string salonTipi;
        await using (var sCmd = new SqlCommand("SELECT SinemaID, COALESCE(SalonTipi, N'2D') FROM SALONLAR WHERE SalonID = @sid;", conn))
        {
            sCmd.Parameters.AddWithValue("@sid", req.SalonID);
            await using var r = await sCmd.ExecuteReaderAsync();
            if (!await r.ReadAsync())
                throw new InvalidOperationException("Seçilen salon bulunamadı.");
            sinemaId = r.GetInt32(0);
            salonTipi = r.GetString(1);
        }

        string format = string.IsNullOrWhiteSpace(req.Format) ? salonTipi : req.Format.Trim();
        string dil = string.IsNullOrWhiteSpace(req.Dil) ? filmDil : req.Dil.Trim();

        // Salon Çakışma Kontrolü (Aynı salonda aynı tarihte aktif başka bir film sürerken seans koyulamaz)
        if (req.AktifMi)
        {
            const string overlapSql = @"
                SELECT s.SeansID, f.FilmAdi, s.Saat, f.Sure
                FROM SEANSLAR s
                INNER JOIN FILMLER f ON f.FilmID = s.FilmID
                WHERE s.SalonID = @salonId
                  AND s.Tarih = @tarih
                  AND s.AktifMi = 1
                  AND (@currentId IS NULL OR s.SeansID <> @currentId);";

            await using var ovCmd = new SqlCommand(overlapSql, conn);
            ovCmd.Parameters.AddWithValue("@salonId", req.SalonID);
            ovCmd.Parameters.AddWithValue("@tarih", tarihDt.Date);
            ovCmd.Parameters.AddWithValue("@currentId", (object?)seansId ?? DBNull.Value);

            var yeniBas = saatSpan.TotalMinutes;
            var yeniBit = yeniBas + filmSure;

            await using var r = await ovCmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                var mevSaat = r.GetTimeSpan(2);
                var mevSure = r.GetInt32(3);
                var mevBas = mevSaat.TotalMinutes;
                var mevBit = mevBas + mevSure;

                if (yeniBas < mevBit && mevBas < yeniBit)
                {
                    var bitisStr = TimeSpan.FromMinutes(mevBit % 1440).ToString(@"hh\:mm");
                    throw new InvalidOperationException(
                        $"Salon saat çakışması! Bu salonda {mevSaat:hh\\:mm} - {bitisStr} saatleri arasında '{r.GetString(1)}' ({mevSure} dk) seansı bulunuyor.");
                }
            }
        }

        // Tarihe göre (Çarşamba vs Normal) otomatik FiyatID eşleştirme
        bool isCarsamba = tarihDt.DayOfWeek == DayOfWeek.Wednesday;
        int resolvedFiyatId = req.FiyatID ?? 0;

        const string autoFiyatSql = @"
            SELECT TOP 1 FiyatID
            FROM BILETFIYATLARI
            WHERE SinemaID = @sinemaId
              AND Format = @fmt
              AND GunTipi = @gunTipi
              AND AktifMi = 1
              AND BaslangicTarihi <= @tarih
              AND (BitisTarihi IS NULL OR BitisTarihi >= @tarih)
            ORDER BY CASE WHEN BiletTipi IN (N'Herkes', N'Tam') THEN 0 ELSE 1 END, FiyatID ASC;";

        await using (var afCmd = new SqlCommand(autoFiyatSql, conn))
        {
            afCmd.Parameters.AddWithValue("@sinemaId", sinemaId);
            afCmd.Parameters.AddWithValue("@fmt", format);
            afCmd.Parameters.AddWithValue("@gunTipi", isCarsamba ? "Carsamba" : "Normal");
            afCmd.Parameters.AddWithValue("@tarih", tarihDt.Date);
            var autoObj = await afCmd.ExecuteScalarAsync();
            if (autoObj is not null && autoObj != DBNull.Value)
            {
                resolvedFiyatId = Convert.ToInt32(autoObj);
            }
        }

        if (resolvedFiyatId <= 0)
        {
            // Normal gün veya sinemadaki herhangi bir geçerli tarifeye fallback yap
            await using var anyCmd = new SqlCommand(@"
                SELECT TOP 1 FiyatID FROM BILETFIYATLARI
                WHERE SinemaID = @sinemaId AND AktifMi = 1
                ORDER BY CASE WHEN Format = @fmt THEN 0 ELSE 1 END,
                         CASE WHEN GunTipi = N'Normal' THEN 0 ELSE 1 END,
                         FiyatID ASC;", conn);
            anyCmd.Parameters.AddWithValue("@sinemaId", sinemaId);
            anyCmd.Parameters.AddWithValue("@fmt", format);
            var anyObj = await anyCmd.ExecuteScalarAsync();
            if (anyObj is null || anyObj == DBNull.Value)
                throw new InvalidOperationException("Bu sinema için tanımlı aktif bir bilet fiyatı bulunamadı. Önce Bilet Fiyatları sekmesinden fiyat tanımlayınız.");
            resolvedFiyatId = Convert.ToInt32(anyObj);
        }

        if (seansId is null or <= 0)
        {
            const string insSql = @"
                INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil, AktifMi)
                OUTPUT INSERTED.SeansID
                VALUES (@fid, @sid, @fiyatId, @tarih, @saat, @fmt, @dil, @aktif);";
            await using var cmd = new SqlCommand(insSql, conn);
            cmd.Parameters.AddWithValue("@fid", req.FilmID);
            cmd.Parameters.AddWithValue("@sid", req.SalonID);
            cmd.Parameters.AddWithValue("@fiyatId", resolvedFiyatId);
            cmd.Parameters.AddWithValue("@tarih", tarihDt.Date);
            cmd.Parameters.AddWithValue("@saat", saatSpan);
            cmd.Parameters.AddWithValue("@fmt", format);
            cmd.Parameters.AddWithValue("@dil", dil);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }
        else
        {
            const string updSql = @"
                UPDATE SEANSLAR
                SET FilmID = @fid, SalonID = @sid, FiyatID = @fiyatId, Tarih = @tarih,
                    Saat = @saat, Format = @fmt, Dil = @dil, AktifMi = @aktif
                WHERE SeansID = @id;";
            await using var cmd = new SqlCommand(updSql, conn);
            cmd.Parameters.AddWithValue("@id", seansId.Value);
            cmd.Parameters.AddWithValue("@fid", req.FilmID);
            cmd.Parameters.AddWithValue("@sid", req.SalonID);
            cmd.Parameters.AddWithValue("@fiyatId", resolvedFiyatId);
            cmd.Parameters.AddWithValue("@tarih", tarihDt.Date);
            cmd.Parameters.AddWithValue("@saat", saatSpan);
            cmd.Parameters.AddWithValue("@fmt", format);
            cmd.Parameters.AddWithValue("@dil", dil);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            await cmd.ExecuteNonQueryAsync();
            return seansId.Value;
        }
    }

    // =========================================================================
    // 6. MUSTERILER (Üyelik, Giriş, Müşteri Listesi)
    // =========================================================================

    public async Task<List<MusteriDto>> GetMusterilerAsync(bool includeInactive = false)
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            SELECT m.MusteriID, m.Ad, m.Soyad, m.Email, m.Telefon, m.KayitTarihi, m.AktifMi,
                   (SELECT COUNT(*) FROM BILETLER b WHERE b.MusteriID = m.MusteriID AND b.BiletDurumu = N'Aktif') AS AktifBilet
            FROM MUSTERILER m
            WHERE (@inc = 1 OR m.AktifMi = 1)
            ORDER BY m.KayitTarihi DESC;";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@inc", includeInactive ? 1 : 0);

        var list = new List<MusteriDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new MusteriDto(
                r.GetInt32(0),
                r.GetString(1),
                r.GetString(2),
                r.IsDBNull(3) ? null : r.GetString(3),
                r.IsDBNull(4) ? null : r.GetString(4),
                r.GetDateTime(5).ToString("yyyy-MM-dd HH:mm"),
                r.GetBoolean(6),
                r.GetInt32(7)
            ));
        }
        return list;
    }

    public async Task<int> UpsertMusteriAsync(int? id, MusteriKayitRequest req)
    {
        await using var conn = await _db.OpenConnectionAsync();
        object sifreHash = string.IsNullOrWhiteSpace(req.Sifre) ? DBNull.Value : ComputeSha256(req.Sifre);

        if (id is null or <= 0)
        {
            if (!string.IsNullOrWhiteSpace(req.Email))
            {
                await using var chk = new SqlCommand("SELECT MusteriID FROM MUSTERILER WHERE Email = @em;", conn);
                chk.Parameters.AddWithValue("@em", req.Email.Trim());
                var existing = await chk.ExecuteScalarAsync();
                if (existing is not null && existing != DBNull.Value)
                    throw new InvalidOperationException("Bu e-posta adresi ile kayıtlı bir müşteri zaten var.");
            }

            const string sql = @"
                INSERT INTO MUSTERILER (Ad, Soyad, Email, Telefon, SifreHash, AktifMi)
                OUTPUT INSERTED.MusteriID
                VALUES (@ad, @soyad, @em, @tel, @hash, @aktif);";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@ad", req.Ad.Trim());
            cmd.Parameters.AddWithValue("@soyad", req.Soyad.Trim());
            cmd.Parameters.AddWithValue("@em", (object?)req.Email?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@tel", (object?)req.Telefon?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@hash", sifreHash);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }
        else
        {
            var sql = string.IsNullOrWhiteSpace(req.Sifre)
                ? @"UPDATE MUSTERILER SET Ad = @ad, Soyad = @soyad, Email = @em, Telefon = @tel, AktifMi = @aktif WHERE MusteriID = @id;"
                : @"UPDATE MUSTERILER SET Ad = @ad, Soyad = @soyad, Email = @em, Telefon = @tel, SifreHash = @hash, AktifMi = @aktif WHERE MusteriID = @id;";
            await using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id.Value);
            cmd.Parameters.AddWithValue("@ad", req.Ad.Trim());
            cmd.Parameters.AddWithValue("@soyad", req.Soyad.Trim());
            cmd.Parameters.AddWithValue("@em", (object?)req.Email?.Trim() ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@tel", (object?)req.Telefon?.Trim() ?? DBNull.Value);
            if (!string.IsNullOrWhiteSpace(req.Sifre))
                cmd.Parameters.AddWithValue("@hash", sifreHash);
            cmd.Parameters.AddWithValue("@aktif", req.AktifMi);
            await cmd.ExecuteNonQueryAsync();
            return id.Value;
        }
    }

    public async Task<MusteriDto?> AuthenticateMusteriAsync(MusteriGirisRequest req)
    {
        await using var conn = await _db.OpenConnectionAsync();
        var hash = ComputeSha256(req.Sifre);
        const string sql = @"
            SELECT MusteriID, Ad, Soyad, Email, Telefon, KayitTarihi, AktifMi
            FROM MUSTERILER
            WHERE Email = @em AND SifreHash = @hash AND AktifMi = 1;";
        await using var cmd = new SqlCommand(sql, conn);
        cmd.Parameters.AddWithValue("@em", req.Email.Trim());
        cmd.Parameters.AddWithValue("@hash", hash);
        await using var r = await cmd.ExecuteReaderAsync();
        if (!await r.ReadAsync())
            return null;

        return new MusteriDto(
            r.GetInt32(0), r.GetString(1), r.GetString(2),
            r.IsDBNull(3) ? null : r.GetString(3),
            r.IsDBNull(4) ? null : r.GetString(4),
            r.GetDateTime(5).ToString("yyyy-MM-dd HH:mm"),
            r.GetBoolean(6)
        );
    }

    // =========================================================================
    // 7. BILETLER & ODEMELER (Satın Alma, Rezervasyon, İptal, İade, Sonradan Ödeme)
    // =========================================================================

    public async Task<List<BiletDetayDto>> PurchaseTicketsAsync(BiletSatinAlmaRequest req)
    {
        if (req.Koltuklar is null || req.Koltuklar.Count == 0)
            throw new InvalidOperationException("Lütfen en az bir koltuk seçiniz.");

        var distinctSeats = req.Koltuklar.DistinctBy(x => x.KoltukID).ToList();
        if (distinctSeats.Count != req.Koltuklar.Count)
            throw new InvalidOperationException("Aynı koltuk birden fazla kez seçilemez.");

        await using var conn = await _db.OpenConnectionAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync(IsolationLevel.Serializable);

        try
        {
            // 1. Seans, Film, Salon ve Sinema aktiflik doğrulaması
            const string seansCheckSql = @"
                SELECT s.SalonID, sl.SinemaID, s.Tarih, s.FiyatID,
                       COALESCE(s.Format, bf.Format, sl.SalonTipi, N'2D') AS EfektifFormat,
                       f.FilmAdi, s.AktifMi, f.AktifMi, sl.AktifMi, sn.AktifMi
                FROM SEANSLAR s
                INNER JOIN FILMLER f ON f.FilmID = s.FilmID
                INNER JOIN SALONLAR sl ON sl.SalonID = s.SalonID
                INNER JOIN SINEMALAR sn ON sn.SinemaID = sl.SinemaID
                INNER JOIN BILETFIYATLARI bf ON bf.FiyatID = s.FiyatID
                WHERE s.SeansID = @seansId;";

            int salonId, sinemaId, baseFiyatId;
            DateTime seansTarih;
            string format, filmAdi;

            await using (var sCmd = new SqlCommand(seansCheckSql, conn, tx))
            {
                sCmd.Parameters.AddWithValue("@seansId", req.SeansID);
                await using var r = await sCmd.ExecuteReaderAsync();
                if (!await r.ReadAsync())
                    throw new InvalidOperationException("Seans bulunamadı.");
                if (!r.GetBoolean(6) || !r.GetBoolean(7) || !r.GetBoolean(8) || !r.GetBoolean(9))
                    throw new InvalidOperationException("Bu seans, salon veya film aktif olmadığı için bilet kesilemez.");

                salonId = r.GetInt32(0);
                sinemaId = r.GetInt32(1);
                seansTarih = r.GetDateTime(2);
                baseFiyatId = r.GetInt32(3);
                format = r.GetString(4);
                filmAdi = r.GetString(5);
            }

            // 2. Müşteri çözümle / oluştur
            int musteriId;
            if (req.MusteriID is > 0)
            {
                await using var mChk = new SqlCommand("SELECT AktifMi FROM MUSTERILER WHERE MusteriID = @mid;", conn, tx);
                mChk.Parameters.AddWithValue("@mid", req.MusteriID.Value);
                var mObj = await mChk.ExecuteScalarAsync();
                if (mObj is null || !Convert.ToBoolean(mObj))
                    throw new InvalidOperationException("Seçilen müşteri kaydı bulunamadı veya pasif durumda.");
                musteriId = req.MusteriID.Value;
            }
            else if (req.YeniMusteri is not null && !string.IsNullOrWhiteSpace(req.YeniMusteri.Ad) && !string.IsNullOrWhiteSpace(req.YeniMusteri.Soyad))
            {
                // E-posta zaten varsa mevcut aktif müşteriyi bağla, yoksa yeni müşteri oluştur
                int? foundId = null;
                if (!string.IsNullOrWhiteSpace(req.YeniMusteri.Email))
                {
                    await using var emCmd = new SqlCommand("SELECT MusteriID FROM MUSTERILER WHERE Email = @em AND AktifMi = 1;", conn, tx);
                    emCmd.Parameters.AddWithValue("@em", req.YeniMusteri.Email.Trim());
                    var emObj = await emCmd.ExecuteScalarAsync();
                    if (emObj is not null && emObj != DBNull.Value)
                        foundId = Convert.ToInt32(emObj);
                }

                if (foundId.HasValue)
                {
                    musteriId = foundId.Value;
                }
                else
                {
                    object hash = string.IsNullOrWhiteSpace(req.YeniMusteri.Sifre) ? DBNull.Value : ComputeSha256(req.YeniMusteri.Sifre);
                    const string mIns = @"
                        INSERT INTO MUSTERILER (Ad, Soyad, Email, Telefon, SifreHash, AktifMi)
                        OUTPUT INSERTED.MusteriID
                        VALUES (@ad, @soyad, @em, @tel, @hash, 1);";
                    await using var mCmd = new SqlCommand(mIns, conn, tx);
                    mCmd.Parameters.AddWithValue("@ad", req.YeniMusteri.Ad.Trim());
                    mCmd.Parameters.AddWithValue("@soyad", req.YeniMusteri.Soyad.Trim());
                    mCmd.Parameters.AddWithValue("@em", (object?)req.YeniMusteri.Email?.Trim() ?? DBNull.Value);
                    mCmd.Parameters.AddWithValue("@tel", (object?)req.YeniMusteri.Telefon?.Trim() ?? DBNull.Value);
                    mCmd.Parameters.AddWithValue("@hash", hash);
                    musteriId = Convert.ToInt32(await mCmd.ExecuteScalarAsync());
                }
            }
            else
            {
                throw new InvalidOperationException("Bilet kesebilmek için mevcut bir müşteri seçmeli veya yeni müşteri bilgilerini girmelisiniz.");
            }

            // 3. Seansın fiyat tarifesini (Çarşamba vs Normal kurallarıyla) çözümle
            var gecerliFiyatlar = await ResolveSeansPricingInternalAsync(conn, tx, sinemaId, format, seansTarih, baseFiyatId);
            if (gecerliFiyatlar.Count == 0)
                throw new InvalidOperationException("Bu seans için geçerli bir fiyat tarifesi bulunamadı.");

            // 4. Her koltuğun bu salona ait olduğunu, aktif olduğunu ve dolu olmadığını doğrula
            var hazirBiletler = new List<(int KoltukID, string BiletTipi, decimal Fiyat, string KoltukEtiketi)>();
            foreach (var secim in distinctSeats)
            {
                await using (var kCmd = new SqlCommand(@"
                    SELECT SalonID, SiraNo, KoltukNo, AktifMi
                    FROM KOLTUKLAR WHERE KoltukID = @kid;", conn, tx))
                {
                    kCmd.Parameters.AddWithValue("@kid", secim.KoltukID);
                    await using var kr = await kCmd.ExecuteReaderAsync();
                    if (!await kr.ReadAsync())
                        throw new InvalidOperationException($"Seçilen koltuk (#{secim.KoltukID}) bulunamadı.");
                    if (kr.GetInt32(0) != salonId)
                        throw new InvalidOperationException($"Koltuk {kr.GetString(1)}{kr.GetString(2)} bu seansın salonuna ait değil!");
                    if (!kr.GetBoolean(3))
                        throw new InvalidOperationException($"Koltuk {kr.GetString(1)}{kr.GetString(2)} şu anda kullanım dışı (pasif).");

                    string etiket = $"{kr.GetString(1)}{kr.GetString(2)}";
                    await kr.CloseAsync();

                    // Dolu mu? (UQ_BILETLER_AKTIF_SEANS_KOLTUK kuralı)
                    await using var bChk = new SqlCommand(@"
                        SELECT COUNT(*) FROM BILETLER
                        WHERE SeansID = @sid AND KoltukID = @kid AND BiletDurumu = N'Aktif';", conn, tx);
                    bChk.Parameters.AddWithValue("@sid", req.SeansID);
                    bChk.Parameters.AddWithValue("@kid", secim.KoltukID);
                    if (Convert.ToInt32(await bChk.ExecuteScalarAsync()) > 0)
                        throw new InvalidOperationException($"{etiket} numaralı koltuk dolu! Lütfen başka bir koltuk seçiniz.");

                    // Çarşamba günü 'Herkes' tarifesi aktifse otomatik 'Herkes' uygula, değilse seçilen BiletTipi'ni bul
                    var eslesenFiyat = gecerliFiyatlar.FirstOrDefault(f => f.BiletTipi.Equals(secim.BiletTipi, StringComparison.OrdinalIgnoreCase))
                        ?? gecerliFiyatlar.FirstOrDefault(f => f.BiletTipi.Equals("Herkes", StringComparison.OrdinalIgnoreCase))
                        ?? gecerliFiyatlar[0];

                    hazirBiletler.Add((secim.KoltukID, eslesenFiyat.BiletTipi, eslesenFiyat.Fiyat, etiket));
                }
            }

            decimal toplamTutar = hazirBiletler.Sum(x => x.Fiyat);
            int? odemeId = null;

            // 5. Hemen ödeme seçildiyse ODEMELER kaydı oluştur
            if (req.HemenOde)
            {
                string yontem = string.IsNullOrWhiteSpace(req.OdemeYontemi) ? "Kredi Kartı" : req.OdemeYontemi.Trim();
                int nextSeq;
                await using (var seqCmd = new SqlCommand("SELECT COALESCE(MAX(OdemeID), 0) + 1 FROM ODEMELER;", conn, tx))
                {
                    nextSeq = Convert.ToInt32(await seqCmd.ExecuteScalarAsync());
                }
                string islemNo = $"TXN-{DateTime.Now:yyyy}-{nextSeq:D5}";
                string aciklama = string.IsNullOrWhiteSpace(req.Aciklama)
                    ? $"{filmAdi} ({format}) - {string.Join(", ", hazirBiletler.Select(x => x.KoltukEtiketi))} koltuk ödemesi"
                    : req.Aciklama.Trim();

                const string odemeSql = @"
                    INSERT INTO ODEMELER (OdemeTarihi, Tutar, OdemeYontemi, OdemeDurumu, IslemNo, Aciklama)
                    OUTPUT INSERTED.OdemeID
                    VALUES (GETDATE(), @tutar, @yontem, N'Basarili', @islemNo, @aciklama);";
                await using var oCmd = new SqlCommand(odemeSql, conn, tx);
                oCmd.Parameters.AddWithValue("@tutar", toplamTutar);
                oCmd.Parameters.AddWithValue("@yontem", yontem);
                oCmd.Parameters.AddWithValue("@islemNo", islemNo);
                oCmd.Parameters.AddWithValue("@aciklama", aciklama);
                odemeId = Convert.ToInt32(await oCmd.ExecuteScalarAsync());
            }

            // 6. BILETLER tablosuna kayıtları ekle
            var olusanBiletIds = new List<int>();
            foreach (var hb in hazirBiletler)
            {
                const string biletSql = @"
                    INSERT INTO BILETLER (MusteriID, SeansID, KoltukID, OdemeID, BiletTipi, UygulananFiyat, SatinAlmaTarihi, BiletDurumu)
                    OUTPUT INSERTED.BiletID
                    VALUES (@mid, @sid, @kid, @oid, @tip, @fiyat, GETDATE(), N'Aktif');";
                await using var bCmd = new SqlCommand(biletSql, conn, tx);
                bCmd.Parameters.AddWithValue("@mid", musteriId);
                bCmd.Parameters.AddWithValue("@sid", req.SeansID);
                bCmd.Parameters.AddWithValue("@kid", hb.KoltukID);
                bCmd.Parameters.AddWithValue("@oid", (object?)odemeId ?? DBNull.Value);
                bCmd.Parameters.AddWithValue("@tip", hb.BiletTipi);
                bCmd.Parameters.AddWithValue("@fiyat", hb.Fiyat);
                olusanBiletIds.Add(Convert.ToInt32(await bCmd.ExecuteScalarAsync()));
            }

            await tx.CommitAsync();
            return await GetBiletlerAsync(biletIds: olusanBiletIds);
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            await tx.RollbackAsync();
            throw new InvalidOperationException("Seçtiğiniz koltuklardan biri az önce başka bir müşteri tarafından satın alındı! (UQ_BILETLER_AKTIF_SEANS_KOLTUK)");
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<List<BiletDetayDto>> GetBiletlerAsync(
        int? musteriId = null,
        string? arama = null,
        string? durum = null,
        List<int>? biletIds = null)
    {
        await using var conn = await _db.OpenConnectionAsync();

        var sb = new StringBuilder(@"
            SELECT b.BiletID, b.MusteriID, (m.Ad + N' ' + m.Soyad) AS MusteriAdSoyad, m.Email, m.Telefon,
                   b.SeansID, f.FilmAdi, sn.SinemaAdi, sl.SalonAdi, s.Tarih, s.Saat,
                   COALESCE(s.Format, sl.SalonTipi, N'2D') AS Format, s.Dil,
                   b.KoltukID, k.SiraNo, k.KoltukNo, k.KoltukTipi,
                   b.OdemeID, o.IslemNo, o.OdemeYontemi, o.OdemeDurumu,
                   b.BiletTipi, b.UygulananFiyat, b.SatinAlmaTarihi, b.BiletDurumu
            FROM BILETLER b
            INNER JOIN MUSTERILER m ON m.MusteriID = b.MusteriID
            INNER JOIN SEANSLAR s ON s.SeansID = b.SeansID
            INNER JOIN FILMLER f ON f.FilmID = s.FilmID
            INNER JOIN SALONLAR sl ON sl.SalonID = s.SalonID
            INNER JOIN SINEMALAR sn ON sn.SinemaID = sl.SinemaID
            INNER JOIN KOLTUKLAR k ON k.KoltukID = b.KoltukID
            LEFT JOIN ODEMELER o ON o.OdemeID = b.OdemeID
            WHERE (@mid IS NULL OR b.MusteriID = @mid)
              AND (@durum IS NULL OR b.BiletDurumu = @durum)
              AND (
                  @arama IS NULL
                  OR m.Email LIKE @likeArama
                  OR m.Telefon LIKE @likeArama
                  OR (m.Ad + N' ' + m.Soyad) LIKE @likeArama
                  OR o.IslemNo LIKE @likeArama
                  OR CAST(b.BiletID AS NVARCHAR(20)) = @arama
              )");

        if (biletIds is { Count: > 0 })
        {
            sb.Append($" AND b.BiletID IN ({string.Join(",", biletIds.Select((_, i) => $"@bid{i}"))})");
        }

        sb.Append(" ORDER BY b.SatinAlmaTarihi DESC, b.BiletID DESC;");

        await using var cmd = new SqlCommand(sb.ToString(), conn);
        cmd.Parameters.AddWithValue("@mid", (object?)musteriId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@durum", string.IsNullOrWhiteSpace(durum) ? DBNull.Value : durum.Trim());
        cmd.Parameters.AddWithValue("@arama", string.IsNullOrWhiteSpace(arama) ? DBNull.Value : arama.Trim());
        cmd.Parameters.AddWithValue("@likeArama", string.IsNullOrWhiteSpace(arama) ? DBNull.Value : $"%{arama.Trim()}%");

        if (biletIds is { Count: > 0 })
        {
            for (int i = 0; i < biletIds.Count; i++)
                cmd.Parameters.AddWithValue($"@bid{i}", biletIds[i]);
        }

        var list = new List<BiletDetayDto>();
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            var seansTarih = r.GetDateTime(9);
            list.Add(new BiletDetayDto(
                BiletID: r.GetInt32(0),
                MusteriID: r.GetInt32(1),
                MusteriAdSoyad: r.GetString(2),
                MusteriEmail: r.IsDBNull(3) ? null : r.GetString(3),
                MusteriTelefon: r.IsDBNull(4) ? null : r.GetString(4),
                SeansID: r.GetInt32(5),
                FilmAdi: r.GetString(6),
                SinemaAdi: r.GetString(7),
                SalonAdi: r.GetString(8),
                Tarih: seansTarih.ToString("yyyy-MM-dd"),
                Saat: r.GetTimeSpan(10).ToString(@"hh\:mm"),
                Format: r.GetString(11),
                Dil: r.IsDBNull(12) ? null : r.GetString(12),
                KoltukID: r.GetInt32(13),
                SiraNo: r.GetString(14),
                KoltukNo: r.GetString(15),
                KoltukTipi: r.GetString(16),
                OdemeID: r.IsDBNull(17) ? null : r.GetInt32(17),
                IslemNo: r.IsDBNull(18) ? null : r.GetString(18),
                OdemeYontemi: r.IsDBNull(19) ? null : r.GetString(19),
                OdemeDurumu: r.IsDBNull(20) ? null : r.GetString(20),
                BiletTipi: r.GetString(21),
                UygulananFiyat: r.GetDecimal(22),
                SatinAlmaTarihi: r.GetDateTime(23).ToString("yyyy-MM-dd HH:mm"),
                BiletDurumu: r.GetString(24),
                CarsambaSeansiMi: seansTarih.DayOfWeek == DayOfWeek.Wednesday
            ));
        }
        return list;
    }

    public async Task ChangeTicketStatusAsync(int biletId, string yeniDurum)
    {
        if (yeniDurum is not ("Iptal" or "Iade" or "Aktif"))
            throw new InvalidOperationException("Geçersiz bilet durumu. Sadece 'Aktif', 'Iptal' veya 'Iade' olabilir.");

        await using var conn = await _db.OpenConnectionAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            int? odemeId;
            string mevcutDurum;
            await using (var chk = new SqlCommand("SELECT OdemeID, BiletDurumu FROM BILETLER WHERE BiletID = @id;", conn, tx))
            {
                chk.Parameters.AddWithValue("@id", biletId);
                await using var r = await chk.ExecuteReaderAsync();
                if (!await r.ReadAsync())
                    throw new InvalidOperationException("Bilet bulunamadı.");
                odemeId = r.IsDBNull(0) ? null : r.GetInt32(0);
                mevcutDurum = r.GetString(1);
            }

            if (mevcutDurum == yeniDurum)
            {
                await tx.CommitAsync();
                return;
            }

            await using (var upd = new SqlCommand("UPDATE BILETLER SET BiletDurumu = @durum WHERE BiletID = @id;", conn, tx))
            {
                upd.Parameters.AddWithValue("@id", biletId);
                upd.Parameters.AddWithValue("@durum", yeniDurum);
                await upd.ExecuteNonQueryAsync();
            }

            // Bağlı ödeme varsa ve bu ödemeye bağlı başka Aktif bilet kalmadıysa ödeme durumunu da senkronize et
            if (odemeId.HasValue)
            {
                await using var remCmd = new SqlCommand(@"
                    SELECT COUNT(*), COALESCE(SUM(UygulananFiyat), 0)
                    FROM BILETLER
                    WHERE OdemeID = @oid AND BiletDurumu = N'Aktif';", conn, tx);
                remCmd.Parameters.AddWithValue("@oid", odemeId.Value);
                await using var rr = await remCmd.ExecuteReaderAsync();
                await rr.ReadAsync();
                int kalanAktif = rr.GetInt32(0);
                decimal kalanTutar = rr.GetDecimal(1);
                await rr.CloseAsync();

                if (kalanAktif == 0 && yeniDurum is "Iptal" or "Iade")
                {
                    await using var oUpd = new SqlCommand("UPDATE ODEMELER SET OdemeDurumu = @odurum WHERE OdemeID = @oid;", conn, tx);
                    oUpd.Parameters.AddWithValue("@oid", odemeId.Value);
                    oUpd.Parameters.AddWithValue("@odurum", yeniDurum);
                    await oUpd.ExecuteNonQueryAsync();
                }
                else if (kalanAktif > 0)
                {
                    await using var oUpd = new SqlCommand("UPDATE ODEMELER SET OdemeDurumu = N'Basarili', Tutar = @tutar WHERE OdemeID = @oid;", conn, tx);
                    oUpd.Parameters.AddWithValue("@oid", odemeId.Value);
                    oUpd.Parameters.AddWithValue("@tutar", kalanTutar);
                    await oUpd.ExecuteNonQueryAsync();
                }
            }

            await tx.CommitAsync();
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            await tx.RollbackAsync();
            throw new InvalidOperationException("Bu koltuk bu seansta başka bir aktif bilete satıldığı için bilet tekrar aktif edilemez!");
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<OdemeDto> CompletePendingPaymentAsync(SonradanOdemeRequest req)
    {
        if (req.BiletIDs is null || req.BiletIDs.Count == 0)
            throw new InvalidOperationException("Ödeme bağlanacak en az bir bilet seçilmelidir.");

        await using var conn = await _db.OpenConnectionAsync();
        await using var tx = (SqlTransaction)await conn.BeginTransactionAsync();

        try
        {
            decimal toplam = 0m;
            foreach (var bid in req.BiletIDs.Distinct())
            {
                await using var chk = new SqlCommand("SELECT UygulananFiyat, OdemeID, BiletDurumu FROM BILETLER WHERE BiletID = @id;", conn, tx);
                chk.Parameters.AddWithValue("@id", bid);
                await using var r = await chk.ExecuteReaderAsync();
                if (!await r.ReadAsync())
                    throw new InvalidOperationException($"Bilet #{bid} bulunamadı.");
                if (!r.IsDBNull(1))
                    throw new InvalidOperationException($"Bilet #{bid} için zaten ödeme yapılmış.");
                if (r.GetString(2) != "Aktif")
                    throw new InvalidOperationException($"Bilet #{bid} aktif olmadığı için ödeme bağlanamaz.");
                toplam += r.GetDecimal(0);
            }

            int nextSeq;
            await using (var seqCmd = new SqlCommand("SELECT COALESCE(MAX(OdemeID), 0) + 1 FROM ODEMELER;", conn, tx))
            {
                nextSeq = Convert.ToInt32(await seqCmd.ExecuteScalarAsync());
            }

            string islemNo = $"TXN-{DateTime.Now:yyyy}-{nextSeq:D5}";
            string yontem = string.IsNullOrWhiteSpace(req.OdemeYontemi) ? "Kredi Kartı" : req.OdemeYontemi.Trim();
            string aciklama = string.IsNullOrWhiteSpace(req.Aciklama)
                ? $"Rezerve bilet tahsilatı (#{string.Join(", #", req.BiletIDs.Distinct())})"
                : req.Aciklama.Trim();

            int odemeId;
            await using (var ins = new SqlCommand(@"
                INSERT INTO ODEMELER (OdemeTarihi, Tutar, OdemeYontemi, OdemeDurumu, IslemNo, Aciklama)
                OUTPUT INSERTED.OdemeID
                VALUES (GETDATE(), @tutar, @yontem, N'Basarili', @islemNo, @aciklama);", conn, tx))
            {
                ins.Parameters.AddWithValue("@tutar", toplam);
                ins.Parameters.AddWithValue("@yontem", yontem);
                ins.Parameters.AddWithValue("@islemNo", islemNo);
                ins.Parameters.AddWithValue("@aciklama", aciklama);
                odemeId = Convert.ToInt32(await ins.ExecuteScalarAsync());
            }

            foreach (var bid in req.BiletIDs.Distinct())
            {
                await using var upd = new SqlCommand("UPDATE BILETLER SET OdemeID = @oid WHERE BiletID = @id;", conn, tx);
                upd.Parameters.AddWithValue("@oid", odemeId);
                upd.Parameters.AddWithValue("@id", bid);
                await upd.ExecuteNonQueryAsync();
            }

            await tx.CommitAsync();
            return new OdemeDto(odemeId, DateTime.Now.ToString("yyyy-MM-dd HH:mm"), toplam, yontem, "Basarili", islemNo, aciklama, req.BiletIDs.Distinct().Count());
        }
        catch
        {
            await tx.RollbackAsync();
            throw;
        }
    }

    public async Task<List<OdemeDto>> GetOdemelerAsync()
    {
        await using var conn = await _db.OpenConnectionAsync();
        const string sql = @"
            SELECT o.OdemeID, o.OdemeTarihi, o.Tutar, o.OdemeYontemi, o.OdemeDurumu, o.IslemNo, o.Aciklama,
                   (SELECT COUNT(*) FROM BILETLER b WHERE b.OdemeID = o.OdemeID) AS BagliBilet
            FROM ODEMELER o
            ORDER BY o.OdemeTarihi DESC, o.OdemeID DESC;";

        var list = new List<OdemeDto>();
        await using var cmd = new SqlCommand(sql, conn);
        await using var r = await cmd.ExecuteReaderAsync();
        while (await r.ReadAsync())
        {
            list.Add(new OdemeDto(
                r.GetInt32(0),
                r.GetDateTime(1).ToString("yyyy-MM-dd HH:mm"),
                r.GetDecimal(2),
                r.GetString(3),
                r.GetString(4),
                r.IsDBNull(5) ? null : r.GetString(5),
                r.IsDBNull(6) ? null : r.GetString(6),
                r.GetInt32(7)
            ));
        }
        return list;
    }

    // =========================================================================
    // 8. ADMIN DASHBOARD ANALİTİK VE ÖZET RAPORLAR
    // =========================================================================

    public async Task<DashboardSummaryDto> GetDashboardSummaryAsync()
    {
        await using var conn = await _db.OpenConnectionAsync();

        decimal toplamHasilat = 0, carsambaHasilat = 0, normalHasilat = 0;
        int aktifBilet = 0, iptalIade = 0, rezerveBekleyen = 0, aktifFilm = 0, aktifSeans = 0, toplamMusteri = 0;
        int carsambaBilet = 0, normalBilet = 0;

        const string kpiSql = @"
            SELECT
                (SELECT COALESCE(SUM(UygulananFiyat), 0) FROM BILETLER WHERE BiletDurumu = N'Aktif') AS ToplamHasilat,
                (SELECT COUNT(*) FROM BILETLER WHERE BiletDurumu = N'Aktif') AS AktifBilet,
                (SELECT COUNT(*) FROM BILETLER WHERE BiletDurumu IN (N'Iptal', N'Iade')) AS IptalIade,
                (SELECT COUNT(*) FROM BILETLER WHERE BiletDurumu = N'Aktif' AND OdemeID IS NULL) AS RezerveBekleyen,
                (SELECT COUNT(*) FROM FILMLER WHERE AktifMi = 1) AS AktifFilm,
                (SELECT COUNT(*) FROM SEANSLAR WHERE AktifMi = 1) AS AktifSeans,
                (SELECT COUNT(*) FROM MUSTERILER WHERE AktifMi = 1) AS ToplamMusteri,
                (SELECT COUNT(*) FROM BILETLER b INNER JOIN SEANSLAR s ON s.SeansID = b.SeansID
                 WHERE b.BiletDurumu = N'Aktif' AND ((DATEDIFF(DAY, '19000103', s.Tarih) % 7 + 7) % 7) = 0) AS CarsambaBilet,
                (SELECT COALESCE(SUM(b.UygulananFiyat), 0) FROM BILETLER b INNER JOIN SEANSLAR s ON s.SeansID = b.SeansID
                 WHERE b.BiletDurumu = N'Aktif' AND ((DATEDIFF(DAY, '19000103', s.Tarih) % 7 + 7) % 7) = 0) AS CarsambaHasilat,
                (SELECT COUNT(*) FROM BILETLER b INNER JOIN SEANSLAR s ON s.SeansID = b.SeansID
                 WHERE b.BiletDurumu = N'Aktif' AND ((DATEDIFF(DAY, '19000103', s.Tarih) % 7 + 7) % 7) <> 0) AS NormalBilet,
                (SELECT COALESCE(SUM(b.UygulananFiyat), 0) FROM BILETLER b INNER JOIN SEANSLAR s ON s.SeansID = b.SeansID
                 WHERE b.BiletDurumu = N'Aktif' AND ((DATEDIFF(DAY, '19000103', s.Tarih) % 7 + 7) % 7) <> 0) AS NormalHasilat;";

        await using (var cmd = new SqlCommand(kpiSql, conn))
        await using (var r = await cmd.ExecuteReaderAsync())
        {
            if (await r.ReadAsync())
            {
                toplamHasilat = r.GetDecimal(0);
                aktifBilet = r.GetInt32(1);
                iptalIade = r.GetInt32(2);
                rezerveBekleyen = r.GetInt32(3);
                aktifFilm = r.GetInt32(4);
                aktifSeans = r.GetInt32(5);
                toplamMusteri = r.GetInt32(6);
                carsambaBilet = r.GetInt32(7);
                carsambaHasilat = r.GetDecimal(8);
                normalBilet = r.GetInt32(9);
                normalHasilat = r.GetDecimal(10);
            }
        }

        var topFilms = new List<FilmSatisOzetDto>();
        const string filmStatSql = @"
            SELECT f.FilmID, f.FilmAdi,
                   COUNT(b.BiletID) AS BiletAdedi,
                   COALESCE(SUM(b.UygulananFiyat), 0) AS Hasilat
            FROM FILMLER f
            LEFT JOIN SEANSLAR s ON s.FilmID = f.FilmID
            LEFT JOIN BILETLER b ON b.SeansID = s.SeansID AND b.BiletDurumu = N'Aktif'
            GROUP BY f.FilmID, f.FilmAdi
            ORDER BY BiletAdedi DESC, Hasilat DESC;";

        await using (var fCmd = new SqlCommand(filmStatSql, conn))
        await using (var r = await fCmd.ExecuteReaderAsync())
        {
            while (await r.ReadAsync())
                topFilms.Add(new FilmSatisOzetDto(r.GetInt32(0), r.GetString(1), r.GetInt32(2), r.GetDecimal(3)));
        }

        var sinemaStats = new List<SinemaSatisOzetDto>();
        const string sinemaStatSql = @"
            SELECT sn.SinemaID, sn.SinemaAdi, sn.Il,
                   COUNT(b.BiletID) AS BiletAdedi,
                   COALESCE(SUM(b.UygulananFiyat), 0) AS Hasilat,
                   (SELECT COUNT(*) FROM SALONLAR sl2 WHERE sl2.SinemaID = sn.SinemaID AND sl2.AktifMi = 1) AS SalonSayisi
            FROM SINEMALAR sn
            LEFT JOIN SALONLAR sl ON sl.SinemaID = sn.SinemaID
            LEFT JOIN SEANSLAR s ON s.SalonID = sl.SalonID
            LEFT JOIN BILETLER b ON b.SeansID = s.SeansID AND b.BiletDurumu = N'Aktif'
            GROUP BY sn.SinemaID, sn.SinemaAdi, sn.Il
            ORDER BY Hasilat DESC, BiletAdedi DESC;";

        await using (var sCmd = new SqlCommand(sinemaStatSql, conn))
        await using (var r = await sCmd.ExecuteReaderAsync())
        {
            while (await r.ReadAsync())
                sinemaStats.Add(new SinemaSatisOzetDto(
                    r.GetInt32(0), r.GetString(1), r.IsDBNull(2) ? null : r.GetString(2),
                    r.GetInt32(3), r.GetDecimal(4), r.GetInt32(5)));
        }

        var sonBiletler = (await GetBiletlerAsync()).Take(10).ToList();

        return new DashboardSummaryDto(
            toplamHasilat, aktifBilet, iptalIade, rezerveBekleyen,
            aktifFilm, aktifSeans, toplamMusteri,
            carsambaBilet, carsambaHasilat, normalBilet, normalHasilat,
            topFilms, sinemaStats, sonBiletler
        );
    }
}
