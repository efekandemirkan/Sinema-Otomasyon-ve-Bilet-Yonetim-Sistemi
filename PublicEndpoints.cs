using SinemaOtomasyon.Models;
using SinemaOtomasyon.Services;

namespace SinemaOtomasyon.Endpoints;

public static class PublicEndpoints
{
    public static void MapPublicEndpoints(this WebApplication app)
    {
        var api = app.MapGroup("/api");

        api.MapGet("/db/status", async (DbConnectionManager db) =>
            Results.Ok(await db.GetStatusAsync()));

        api.MapPost("/db/connection", async (ConnectionUpdateRequest req, DbConnectionManager db) =>
        {
            db.UpdateConnectionSettings(req);
            return Results.Ok(await db.GetStatusAsync());
        });

        api.MapPost("/db/init", async (DbConnectionManager db) =>
        {
            var (success, message, batches) = await db.ExecuteSinemaDbScriptAsync();
            if (!success)
                return Results.BadRequest(new { Error = message });
            var status = await db.GetStatusAsync();
            return Results.Ok(new { Message = message, BatchesExecuted = batches, Status = status });
        });

        api.MapGet("/turler", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetTurlerAsync(includeInactive: false)));

        api.MapGet("/filmler", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetFilmlerAsync(includeInactive: false)));

        api.MapGet("/sinemalar", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetSinemalarAsync(includeInactive: false)));

        api.MapGet("/seanslar", async (int? filmId, int? sinemaId, string? tarih, SinemaRepository repo) =>
            Results.Ok(await repo.GetSeanslarAsync(filmId, sinemaId, tarih, includeInactive: false)));

        api.MapGet("/seanslar/{seansId:int}", async (int seansId, SinemaRepository repo) =>
        {
            var detay = await repo.GetSeansDetayAsync(seansId);
            return detay is null ? Results.NotFound(new { Error = "Seans bulunamadı." }) : Results.Ok(detay);
        });

        api.MapGet("/fiyatlar", async (int? sinemaId, SinemaRepository repo) =>
            Results.Ok(await repo.GetBiletFiyatlariAsync(sinemaId, includeInactive: false)));

        api.MapGet("/musteriler", async (SinemaRepository repo) =>
            Results.Ok(await repo.GetMusterilerAsync(includeInactive: false)));

        api.MapPost("/musteriler/giris", async (MusteriGirisRequest req, SinemaRepository repo) =>
        {
            var musteri = await repo.AuthenticateMusteriAsync(req);
            return musteri is null
                ? Results.BadRequest(new { Error = "E-posta veya şifre hatalı ya da hesap aktif değil." })
                : Results.Ok(musteri);
        });

        api.MapPost("/musteriler/kayit", async (MusteriKayitRequest req, SinemaRepository repo) =>
        {
            var id = await repo.UpsertMusteriAsync(null, req);
            var list = await repo.GetMusterilerAsync(includeInactive: false);
            return Results.Ok(list.First(x => x.MusteriID == id));
        });

        api.MapPost("/biletler/satin-al", async (BiletSatinAlmaRequest req, SinemaRepository repo) =>
        {
            var biletler = await repo.PurchaseTicketsAsync(req);
            return Results.Ok(biletler);
        });

        api.MapGet("/biletler/sorgula", async (int? musteriId, string? arama, string? durum, SinemaRepository repo) =>
            Results.Ok(await repo.GetBiletlerAsync(musteriId, arama, durum)));

        api.MapPost("/biletler/{biletId:int}/durum", async (int biletId, BiletDurumDegistirRequest req, SinemaRepository repo) =>
        {
            await repo.ChangeTicketStatusAsync(biletId, req.YeniDurum);
            var updated = (await repo.GetBiletlerAsync(biletIds: [biletId])).FirstOrDefault();
            return Results.Ok(updated);
        });

        api.MapPost("/biletler/odeme-tamamla", async (SonradanOdemeRequest req, SinemaRepository repo) =>
        {
            var odeme = await repo.CompletePendingPaymentAsync(req);
            return Results.Ok(odeme);
        });
    }
}
