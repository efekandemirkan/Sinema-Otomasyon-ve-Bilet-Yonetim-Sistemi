using SinemaOtomasyon.Models;
using SinemaOtomasyon.Services;

namespace SinemaOtomasyon.Endpoints;

public static class AdminEndpoints
{
    public static void MapAdminEndpoints(this WebApplication app)
    {
        var admin = app.MapGroup("/api/admin");

        admin.MapGet("/dashboard", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetDashboardSummaryAsync()));

        // TURLER
        admin.MapGet("/turler", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetTurlerAsync(includeInactive: true)));

        admin.MapPost("/turler", async (TurUpsertRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertTurAsync(null, req);
            return Results.Ok(new { TurID = id });
        });

        admin.MapPut("/turler/{id:int}", async (int id, TurUpsertRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertTurAsync(id, req);
            return Results.Ok(new { TurID = id });
        });

        // OYUNCULAR
        admin.MapGet("/oyuncular", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetOyuncularAsync(includeInactive: true)));

        admin.MapPost("/oyuncular", async (KisiUpsertRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertOyuncuAsync(null, req);
            return Results.Ok(new { OyuncuID = id });
        });

        admin.MapPut("/oyuncular/{id:int}", async (int id, KisiUpsertRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertOyuncuAsync(id, req);
            return Results.Ok(new { OyuncuID = id });
        });

        // YONETMENLER
        admin.MapGet("/yonetmenler", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetYonetmenlerAsync(includeInactive: true)));

        admin.MapPost("/yonetmenler", async (KisiUpsertRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertYonetmenAsync(null, req);
            return Results.Ok(new { YonetmenID = id });
        });

        admin.MapPut("/yonetmenler/{id:int}", async (int id, KisiUpsertRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertYonetmenAsync(id, req);
            return Results.Ok(new { YonetmenID = id });
        });

        // FILMLER
        admin.MapGet("/filmler", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetFilmlerAsync(includeInactive: true)));

        admin.MapPost("/filmler", async (FilmUpsertRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertFilmAsync(null, req);
            return Results.Ok(new { FilmID = id });
        });

        admin.MapPut("/filmler/{id:int}", async (int id, FilmUpsertRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertFilmAsync(id, req);
            return Results.Ok(new { FilmID = id });
        });

        // SINEMALAR
        admin.MapGet("/sinemalar", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetSinemalarAsync(includeInactive: true)));

        admin.MapPost("/sinemalar", async (SinemaUpsertRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertSinemaAsync(null, req);
            return Results.Ok(new { SinemaID = id });
        });

        admin.MapPut("/sinemalar/{id:int}", async (int id, SinemaUpsertRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertSinemaAsync(id, req);
            return Results.Ok(new { SinemaID = id });
        });

        // SALONLAR & KOLTUKLAR
        admin.MapGet("/salonlar", async (int? sinemaId, SinemaRepository repo) =>
            Results.Ok(await repo.GetSalonlarAsync(sinemaId, includeInactive: true)));

        admin.MapPost("/salonlar", async (SalonUpsertRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertSalonAsync(null, req);
            return Results.Ok(new { SalonID = id });
        });

        admin.MapPut("/salonlar/{id:int}", async (int id, SalonUpsertRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertSalonAsync(id, req);
            return Results.Ok(new { SalonID = id });
        });

        admin.MapGet("/salonlar/{salonId:int}/koltuklar", async (int salonId, SinemaRepository repo) =>
            Results.Ok(await repo.GetSalonKoltuklariAsync(salonId)));

        admin.MapPost("/salonlar/{salonId:int}/koltuk-uret", async (int salonId, KoltukTopluOlusturRequest req, SinemaRepository repo) =>
        {
            var adet = await repo.GenerateSeatsForSalonAsync(salonId, req);
            return Results.Ok(new { OlusturulanKoltuk = adet });
        });

        admin.MapPut("/koltuklar/{koltukId:int}", async (int koltukId, KoltukUpdateInput req, SinemaRepository repo) =>
        {
            await repo.UpdateKoltukAsync(koltukId, req.KoltukTipi, req.AktifMi);
            return Results.Ok(new { KoltukID = koltukId });
        });

        // BILETFIYATLARI & ÇARŞAMBA KAMPANYASI
        admin.MapGet("/fiyatlar", async (int? sinemaId, SinemaRepository repo) =>
            Results.Ok(await repo.GetBiletFiyatlariAsync(sinemaId, includeInactive: true)));

        admin.MapPost("/fiyatlar", async (BiletFiyatUpsertRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertBiletFiyatAsync(null, req);
            return Results.Ok(new { FiyatID = id });
        });

        admin.MapPut("/fiyatlar/{id:int}", async (int id, BiletFiyatUpsertRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertBiletFiyatAsync(id, req);
            return Results.Ok(new { FiyatID = id });
        });

        admin.MapPost("/fiyatlar/carsamba-kampanya", async (TopluCarsambaKampanyaRequest req, SinemaRepository repo) =>
        {
            var count = await repo.ApplyTopluCarsambaKampanyasiAsync(req);
            return Results.Ok(new { GuncellenenFormatSayisi = count });
        });

        // SEANSLAR
        admin.MapGet("/seanslar", async (int? filmId, int? sinemaId, string? tarih, SinemaRepository repo) =>
            Results.Ok(await repo.GetSeanslarAsync(filmId, sinemaId, tarih, includeInactive: true)));

        admin.MapPost("/seanslar", async (SeansUpsertRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertSeansAsync(null, req);
            return Results.Ok(new { SeansID = id });
        });

        admin.MapPut("/seanslar/{id:int}", async (int id, SeansUpsertRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertSeansAsync(id, req);
            return Results.Ok(new { SeansID = id });
        });

        // MUSTERILER, BILETLER & ODEMELER
        admin.MapGet("/musteriler", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetMusterilerAsync(includeInactive: true)));

        admin.MapPost("/musteriler", async (MusteriKayitRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertMusteriAsync(null, req);
            return Results.Ok(new { MusteriID = id });
        });

        admin.MapPut("/musteriler/{id:int}", async (int id, MusteriKayitRequest req, SinemaRepository repo) =>
        {
            await repo.UpsertMusteriAsync(id, req);
            return Results.Ok(new { MusteriID = id });
        });

        admin.MapGet("/biletler", async (string? arama, string? durum, SinemaRepository repo) =>
            Results.Ok(await repo.GetBiletlerAsync(null, arama, durum)));

        admin.MapGet("/odemeler", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetOdemelerAsync()));
    }

    public record KoltukUpdateInput(string KoltukTipi, bool AktifMi);
}
