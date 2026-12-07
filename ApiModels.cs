namespace SinemaOtomasyon.Models;

public record DbStatusInfo(
    bool IsConnected,
    bool DatabaseExists,
    string ServerName,
    string ActiveServer,
    string DatabaseName,
    string? ErrorMessage,
    Dictionary<string, int> TableCounts
);

public record ConnectionUpdateRequest(string Server, string? AuthMode, string? Username, string? Password);

public record TurDto(int TurID, string TurAdi, string? Aciklama, bool AktifMi, int FilmSayisi = 0);

public record OyuncuDto(
    int OyuncuID,
    string Ad,
    string Soyad,
    string? DogumTarihi,
    string? Uyruk,
    bool AktifMi,
    string? KarakterAdi = null
);

public record YonetmenDto(
    int YonetmenID,
    string Ad,
    string Soyad,
    string? DogumTarihi,
    string? Uyruk,
    bool AktifMi
);

public record FilmDto(
    int FilmID,
    string FilmAdi,
    string? OrijinalAdi,
    string? Aciklama,
    int Sure,
    string? VizyonTarihi,
    string? YasSiniri,
    string? Dil,
    string? PosterURL,
    bool AktifMi,
    List<TurDto> Turler,
    List<YonetmenDto> Yonetmenler,
    List<OyuncuDto> Oyuncular,
    int AktifSeansSayisi = 0
);

public record FilmUpsertRequest(
    string FilmAdi,
    string? OrijinalAdi,
    string? Aciklama,
    int Sure,
    string? VizyonTarihi,
    string? YasSiniri,
    string? Dil,
    string? PosterURL,
    bool AktifMi,
    List<int>? TurIDs,
    List<int>? YonetmenIDs,
    List<FilmOyuncuInput>? Oyuncular
);

public record FilmOyuncuInput(int OyuncuID, string? KarakterAdi);

public record SinemaDto(
    int SinemaID,
    string SinemaAdi,
    string? Adres,
    string? Il,
    string? Ilce,
    string? Sirket,
    bool AktifMi,
    int SalonSayisi = 0,
    bool CarsambaKampanyasiVarMi = false
);

public record SalonDto(
    int SalonID,
    int SinemaID,
    string SinemaAdi,
    string SalonAdi,
    string? SalonTipi,
    int Kapasite,
    bool AktifMi,
    int MevcutKoltukSayisi = 0
);

public record KoltukDto(
    int KoltukID,
    int SalonID,
    string SiraNo,
    string KoltukNo,
    string KoltukTipi,
    bool AktifMi,
    bool DoluMu = false,
    string? SatilanBiletTipi = null
);

public record BiletFiyatDto(
    int FiyatID,
    int SinemaID,
    string SinemaAdi,
    string BiletTipi,
    string Format,
    string GunTipi,
    decimal Fiyat,
    string BaslangicTarihi,
    string? BitisTarihi,
    bool AktifMi
);

public record FiyatSecenegiDto(
    int FiyatID,
    string BiletTipi,
    string GunTipi,
    string Format,
    decimal Fiyat,
    decimal? NormalFiyat,
    decimal IndirimTutari
);

public record SeansDto(
    int SeansID,
    int FilmID,
    string FilmAdi,
    int FilmSure,
    string? YasSiniri,
    string? PosterURL,
    int SalonID,
    string SalonAdi,
    string? SalonTipi,
    int SalonKapasite,
    int SinemaID,
    string SinemaAdi,
    string? Il,
    string? Ilce,
    int FiyatID,
    string Tarih,
    string Saat,
    string GunAdi,
    bool CarsambaMi,
    bool CarsambaIndirimiAktifMi,
    string Format,
    string? Dil,
    bool AktifMi,
    decimal BaslangicFiyati,
    decimal? NormalTamFiyat,
    int DoluKoltukSayisi,
    int ToplamAktifKoltuk
);

public record SeansDetayDto(
    SeansDto Seans,
    List<KoltukDto> Koltuklar,
    List<FiyatSecenegiDto> FiyatSecenekleri
);

public record MusteriDto(
    int MusteriID,
    string Ad,
    string Soyad,
    string? Email,
    string? Telefon,
    string KayitTarihi,
    bool AktifMi,
    int ToplamBiletSayisi = 0
);

public record MusteriKayitRequest(
    string Ad,
    string Soyad,
    string? Email,
    string? Telefon,
    string? Sifre,
    bool AktifMi = true
);

public record MusteriGirisRequest(string Email, string Sifre);

public record KoltukSecimiInput(int KoltukID, string BiletTipi);

public record BiletSatinAlmaRequest(
    int SeansID,
    int? MusteriID,
    MusteriKayitRequest? YeniMusteri,
    List<KoltukSecimiInput> Koltuklar,
    bool HemenOde,
    string? OdemeYontemi,
    string? Aciklama
);

public record BiletDetayDto(
    int BiletID,
    int MusteriID,
    string MusteriAdSoyad,
    string? MusteriEmail,
    string? MusteriTelefon,
    int SeansID,
    string FilmAdi,
    string SinemaAdi,
    string SalonAdi,
    string Tarih,
    string Saat,
    string Format,
    string? Dil,
    int KoltukID,
    string SiraNo,
    string KoltukNo,
    string KoltukTipi,
    int? OdemeID,
    string? IslemNo,
    string? OdemeYontemi,
    string? OdemeDurumu,
    string BiletTipi,
    decimal UygulananFiyat,
    string SatinAlmaTarihi,
    string BiletDurumu,
    bool CarsambaSeansiMi
);

public record OdemeDto(
    int OdemeID,
    string OdemeTarihi,
    decimal Tutar,
    string OdemeYontemi,
    string OdemeDurumu,
    string? IslemNo,
    string? Aciklama,
    int BagliBiletSayisi
);

public record SonradanOdemeRequest(List<int> BiletIDs, string OdemeYontemi, string? Aciklama);

public record BiletDurumDegistirRequest(string YeniDurum); // Iptal veya Iade

public record SeansUpsertRequest(
    int FilmID,
    int SalonID,
    int? FiyatID,
    string Tarih,
    string Saat,
    string? Format,
    string? Dil,
    bool AktifMi = true
);

public record BiletFiyatUpsertRequest(
    int SinemaID,
    string BiletTipi,
    string Format,
    string GunTipi,
    decimal Fiyat,
    string BaslangicTarihi,
    string? BitisTarihi,
    bool AktifMi = true
);

public record TopluCarsambaKampanyaRequest(
    int SinemaID,
    string Mod, // "SabitHerkes" veya "YuzdeIndirim"
    decimal Deger, // Sabit TL tutarı (örn. 160) veya indirim yüzdesi (örn. 30)
    string BaslangicTarihi,
    string? BitisTarihi
);

public record SalonUpsertRequest(
    int SinemaID,
    string SalonAdi,
    string? SalonTipi,
    int Kapasite,
    bool AktifMi = true,
    bool OtomatikKoltukOlustur = false,
    int SiraSayisi = 8,
    int SiraBasiKoltuk = 12,
    int EngelliKoltukSayisi = 0,
    bool SonSiraIkiliMi = false
);

public record KoltukTopluOlusturRequest(
    int SiraSayisi,
    int SiraBasiKoltuk,
    string VarsayilanTip, // Normal, Ikili
    int SonSiraEngelliSayisi,
    bool SonIkiSiraSagIkiliMi,
    bool MevcutlariTemizle
);

public record SinemaUpsertRequest(
    string SinemaAdi,
    string? Adres,
    string? Il,
    string? Ilce,
    string? Sirket,
    bool AktifMi = true
);

public record TurUpsertRequest(string TurAdi, string? Aciklama, bool AktifMi = true);
public record KisiUpsertRequest(string Ad, string Soyad, string? DogumTarihi, string? Uyruk, bool AktifMi = true);

public record DashboardSummaryDto(
    decimal ToplamHasilat,
    int AktifBiletSayisi,
    int IptalIadeBiletSayisi,
    int RezerveOdemeBekleyenSayisi,
    int AktifFilmSayisi,
    int AktifSeansSayisi,
    int ToplamMusteriSayisi,
    int CarsambaSatilanBilet,
    decimal CarsambaHasilat,
    int NormalGunSatilanBilet,
    decimal NormalGunHasilat,
    List<FilmSatisOzetDto> EnCokIzlenenFilmler,
    List<SinemaSatisOzetDto> SinemaBazliSatislar,
    List<BiletDetayDto> SonBiletler
);

public record FilmSatisOzetDto(int FilmID, string FilmAdi, int BiletAdedi, decimal Hasilat);
public record SinemaSatisOzetDto(int SinemaID, string SinemaAdi, string? Il, int BiletAdedi, decimal Hasilat, int SalonSayisi);
