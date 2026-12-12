-- ============================================================
-- SinemaDB - Sinema Otomasyonu ve Bilet Yönetim Sistemi
-- Veritabanı Oluşturma ve Örnek Veri Scripti
-- ============================================================
-- Bu script, sinema otomasyon sisteminin tüm tablolarını,
-- kısıtlamalarını, indekslerini ve örnek verilerini oluşturur.
-- ============================================================

USE master;
GO

-- Veritabanı zaten varsa sil ve yeniden oluştur
IF EXISTS (SELECT name FROM sys.databases WHERE name = N'SinemaDB')
BEGIN
    ALTER DATABASE SinemaDB SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    DROP DATABASE SinemaDB;
END
GO

CREATE DATABASE SinemaDB;
GO

USE SinemaDB;
GO

-- ============================================================
-- TABLO OLUŞTURMA (Bağımlılık sırasına göre)
-- ============================================================

-- ************************************************************
-- 1. TURLER (Film Türleri)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'TURLER')
BEGIN
    CREATE TABLE TURLER (
        TurID       INT IDENTITY(1,1) PRIMARY KEY,
        TurAdi      NVARCHAR(50)  NOT NULL,
        Aciklama    NVARCHAR(200) NULL,
        AktifMi     BIT           NOT NULL DEFAULT 1
    );
    PRINT N'TURLER tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 2. FILMLER (Filmler)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'FILMLER')
BEGIN
    CREATE TABLE FILMLER (
        FilmID        INT IDENTITY(1,1) PRIMARY KEY,
        FilmAdi       NVARCHAR(200) NOT NULL,
        OrijinalAdi   NVARCHAR(200) NULL,
        Aciklama      NVARCHAR(MAX) NULL,
        Sure          INT           NOT NULL, -- Dakika cinsinden süre
        VizyonTarihi  DATE          NULL,
        YasSiniri     NVARCHAR(10)  NULL,
        Dil           NVARCHAR(50)  NULL,
        PosterURL     NVARCHAR(500) NULL,
        AktifMi       BIT           NOT NULL DEFAULT 1
    );
    PRINT N'FILMLER tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 3. FILMTURLERI (Film-Tür İlişkisi, M:N)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'FILMTURLERI')
BEGIN
    CREATE TABLE FILMTURLERI (
        FilmID  INT NOT NULL,
        TurID   INT NOT NULL,
        CONSTRAINT PK_FILMTURLERI PRIMARY KEY (FilmID, TurID),
        CONSTRAINT FK_FILMTURLERI_FILMLER FOREIGN KEY (FilmID)
            REFERENCES FILMLER(FilmID) ON DELETE CASCADE,
        CONSTRAINT FK_FILMTURLERI_TURLER FOREIGN KEY (TurID)
            REFERENCES TURLER(TurID) ON DELETE CASCADE
    );
    PRINT N'FILMTURLERI tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 4. OYUNCULAR (Oyuncular)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'OYUNCULAR')
BEGIN
    CREATE TABLE OYUNCULAR (
        OyuncuID    INT IDENTITY(1,1) PRIMARY KEY,
        Ad          NVARCHAR(100) NOT NULL,
        Soyad       NVARCHAR(100) NOT NULL,
        DogumTarihi DATE          NULL,
        Uyruk       NVARCHAR(100) NULL,
        AktifMi     BIT           NOT NULL DEFAULT 1
    );
    PRINT N'OYUNCULAR tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 5. FILMOYUNCULAR (Film-Oyuncu İlişkisi, M:N)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'FILMOYUNCULAR')
BEGIN
    CREATE TABLE FILMOYUNCULAR (
        FilmID       INT            NOT NULL,
        OyuncuID     INT            NOT NULL,
        KarakterAdi  NVARCHAR(100)  NULL,
        CONSTRAINT PK_FILMOYUNCULAR PRIMARY KEY (FilmID, OyuncuID),
        CONSTRAINT FK_FILMOYUNCULAR_FILMLER FOREIGN KEY (FilmID)
            REFERENCES FILMLER(FilmID) ON DELETE CASCADE,
        CONSTRAINT FK_FILMOYUNCULAR_OYUNCULAR FOREIGN KEY (OyuncuID)
            REFERENCES OYUNCULAR(OyuncuID) ON DELETE CASCADE
    );
    PRINT N'FILMOYUNCULAR tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 6. YONETMENLER (Yönetmenler)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'YONETMENLER')
BEGIN
    CREATE TABLE YONETMENLER (
        YonetmenID  INT IDENTITY(1,1) PRIMARY KEY,
        Ad          NVARCHAR(100) NOT NULL,
        Soyad       NVARCHAR(100) NOT NULL,
        DogumTarihi DATE          NULL,
        Uyruk       NVARCHAR(100) NULL,
        AktifMi     BIT           NOT NULL DEFAULT 1
    );
    PRINT N'YONETMENLER tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 7. FILMYONETMENLER (Film-Yönetmen İlişkisi, M:N)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'FILMYONETMENLER')
BEGIN
    CREATE TABLE FILMYONETMENLER (
        FilmID      INT NOT NULL,
        YonetmenID  INT NOT NULL,
        CONSTRAINT PK_FILMYONETMENLER PRIMARY KEY (FilmID, YonetmenID),
        CONSTRAINT FK_FILMYONETMENLER_FILMLER FOREIGN KEY (FilmID)
            REFERENCES FILMLER(FilmID) ON DELETE CASCADE,
        CONSTRAINT FK_FILMYONETMENLER_YONETMENLER FOREIGN KEY (YonetmenID)
            REFERENCES YONETMENLER(YonetmenID) ON DELETE CASCADE
    );
    PRINT N'FILMYONETMENLER tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 8. SINEMALAR (Sinema Salonları)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'SINEMALAR')
BEGIN
    CREATE TABLE SINEMALAR (
        SinemaID   INT IDENTITY(1,1) PRIMARY KEY,
        SinemaAdi  NVARCHAR(200) NOT NULL,
        Adres      NVARCHAR(300) NULL,
        Il         NVARCHAR(50)  NULL,
        Ilce       NVARCHAR(50)  NULL,
        Sirket     NVARCHAR(100) NULL,
        AktifMi    BIT           NOT NULL DEFAULT 1
    );
    PRINT N'SINEMALAR tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 9. SALONLAR (Salon Bilgileri)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'SALONLAR')
BEGIN
    CREATE TABLE SALONLAR (
        SalonID    INT IDENTITY(1,1) PRIMARY KEY,
        SinemaID   INT           NOT NULL,
        SalonAdi   NVARCHAR(50)  NOT NULL,
        SalonTipi  NVARCHAR(50)  NULL,
        Kapasite   INT           NOT NULL,
        AktifMi    BIT           NOT NULL DEFAULT 1,
        CONSTRAINT FK_SALONLAR_SINEMALAR FOREIGN KEY (SinemaID)
            REFERENCES SINEMALAR(SinemaID) ON DELETE CASCADE
    );
    PRINT N'SALONLAR tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 10. KOLTUKLAR (Koltuk Bilgileri)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'KOLTUKLAR')
BEGIN
    CREATE TABLE KOLTUKLAR (
        KoltukID   INT IDENTITY(1,1) PRIMARY KEY,
        SalonID    INT           NOT NULL,
        SiraNo     NVARCHAR(5)   NOT NULL,
        KoltukNo   NVARCHAR(5)   NOT NULL,
        KoltukTipi NVARCHAR(20)  NOT NULL DEFAULT N'Normal', -- Normal, Ikili, Engelli
        AktifMi    BIT           NOT NULL DEFAULT 1,
        CONSTRAINT FK_KOLTUKLAR_SALONLAR FOREIGN KEY (SalonID)
            REFERENCES SALONLAR(SalonID) ON DELETE CASCADE,
        CONSTRAINT UQ_KOLTUKLAR_SALONID_SIRANO_KOLTUKNO
            UNIQUE (SalonID, SiraNo, KoltukNo)
    );
    PRINT N'KOLTUKLAR tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 11. BILETFIYATLARI (Bilet Fiyatları)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'BILETFIYATLARI')
BEGIN
    CREATE TABLE BILETFIYATLARI (
        FiyatID          INT IDENTITY(1,1) PRIMARY KEY,
        SinemaID         INT            NOT NULL,
        BiletTipi        NVARCHAR(20)   NOT NULL, -- Tam, Ogrenci, Herkes
        Format           NVARCHAR(20)   NOT NULL, -- 2D, 3D, IMAX, 4DX, Starium, MPX, VIP
        GunTipi          NVARCHAR(20)   NOT NULL, -- Normal, Carsamba
        Fiyat            DECIMAL(10,2)  NOT NULL,
        BaslangicTarihi  DATE           NOT NULL,
        BitisTarihi      DATE           NULL,
        AktifMi          BIT            NOT NULL DEFAULT 1,
        CONSTRAINT FK_BILETFIYATLARI_SINEMALAR FOREIGN KEY (SinemaID)
            REFERENCES SINEMALAR(SinemaID) ON DELETE CASCADE
    );
    PRINT N'BILETFIYATLARI tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 12. SEANSLAR (Seans Bilgileri)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'SEANSLAR')
BEGIN
    CREATE TABLE SEANSLAR (
        SeansID  INT IDENTITY(1,1) PRIMARY KEY,
        FilmID   INT           NOT NULL,
        SalonID  INT           NOT NULL,
        FiyatID  INT           NOT NULL,
        Tarih    DATE          NOT NULL,
        Saat     TIME          NOT NULL,
        Format   NVARCHAR(20)  NULL,
        Dil      NVARCHAR(20)  NULL,
        AktifMi  BIT           NOT NULL DEFAULT 1,
        CONSTRAINT FK_SEANSLAR_FILMLER FOREIGN KEY (FilmID)
            REFERENCES FILMLER(FilmID),
        CONSTRAINT FK_SEANSLAR_SALONLAR FOREIGN KEY (SalonID)
            REFERENCES SALONLAR(SalonID),
        CONSTRAINT FK_SEANSLAR_BILETFIYATLARI FOREIGN KEY (FiyatID)
            REFERENCES BILETFIYATLARI(FiyatID)
    );
    PRINT N'SEANSLAR tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 13. MUSTERILER (Müşteri Bilgileri)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'MUSTERILER')
BEGIN
    CREATE TABLE MUSTERILER (
        MusteriID   INT IDENTITY(1,1) PRIMARY KEY,
        Ad          NVARCHAR(100) NOT NULL,
        Soyad       NVARCHAR(100) NOT NULL,
        Email       NVARCHAR(200) NULL,
        Telefon     NVARCHAR(20)  NULL,
        SifreHash   NVARCHAR(256) NULL,
        KayitTarihi DATETIME      NOT NULL DEFAULT GETDATE(),
        AktifMi     BIT           NOT NULL DEFAULT 1
    );
    PRINT N'MUSTERILER tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 14. ODEMELER (Ödeme Bilgileri)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'ODEMELER')
BEGIN
    CREATE TABLE ODEMELER (
        OdemeID       INT IDENTITY(1,1) PRIMARY KEY,
        OdemeTarihi   DATETIME       NOT NULL DEFAULT GETDATE(),
        Tutar         DECIMAL(10,2)  NOT NULL,
        OdemeYontemi  NVARCHAR(50)   NOT NULL, -- Kredi Kartı, Banka Havalesi, Nakit vb.
        OdemeDurumu   NVARCHAR(20)   NOT NULL, -- Basarili, Iptal, Iade
        IslemNo       NVARCHAR(50)   NULL,
        Aciklama      NVARCHAR(200)  NULL
    );
    PRINT N'ODEMELER tablosu oluşturuldu.';
END
GO

-- ************************************************************
-- 15. BILETLER (Bilet Bilgileri)
-- ************************************************************
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = N'BILETLER')
BEGIN
    CREATE TABLE BILETLER (
        BiletID          INT IDENTITY(1,1) PRIMARY KEY,
        MusteriID        INT            NOT NULL,
        SeansID          INT            NOT NULL,
        KoltukID         INT            NOT NULL,
        OdemeID          INT            NULL, -- Ödeme sonradan bağlanabilir
        BiletTipi        NVARCHAR(20)   NOT NULL,
        UygulananFiyat   DECIMAL(10,2)  NOT NULL,
        SatinAlmaTarihi  DATETIME       NOT NULL DEFAULT GETDATE(),
        BiletDurumu      NVARCHAR(20)   NOT NULL DEFAULT N'Aktif', -- Aktif, Iptal, Iade
        CONSTRAINT FK_BILETLER_MUSTERILER FOREIGN KEY (MusteriID)
            REFERENCES MUSTERILER(MusteriID),
        CONSTRAINT FK_BILETLER_SEANSLAR FOREIGN KEY (SeansID)
            REFERENCES SEANSLAR(SeansID),
        CONSTRAINT FK_BILETLER_KOLTUKLAR FOREIGN KEY (KoltukID)
            REFERENCES KOLTUKLAR(KoltukID),
        CONSTRAINT FK_BILETLER_ODEMELER FOREIGN KEY (OdemeID)
            REFERENCES ODEMELER(OdemeID)
    );
    PRINT N'BILETLER tablosu oluşturuldu.';
END
GO

-- ============================================================
-- FİLTRELENMİŞ UNIQUE INDEX
-- Aynı seansta aynı koltuğa yalnızca BİR aktif bilet olabilir.
-- İptal veya iade edilmiş biletler bu kısıtlamadan muaftır.
-- ============================================================
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = N'UQ_BILETLER_AKTIF_SEANS_KOLTUK')
BEGIN
    CREATE UNIQUE NONCLUSTERED INDEX UQ_BILETLER_AKTIF_SEANS_KOLTUK
        ON BILETLER (SeansID, KoltukID)
        WHERE BiletDurumu = N'Aktif';
    PRINT N'Filtrelenmiş unique index (UQ_BILETLER_AKTIF_SEANS_KOLTUK) oluşturuldu.';
END
GO

-- ============================================================
-- EK İNDEKSLER (Performans İçin)
-- ============================================================

-- Seans sorguları için film ve salon indeksi
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = N'IX_SEANSLAR_FILMID')
    CREATE NONCLUSTERED INDEX IX_SEANSLAR_FILMID ON SEANSLAR(FilmID);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = N'IX_SEANSLAR_SALONID')
    CREATE NONCLUSTERED INDEX IX_SEANSLAR_SALONID ON SEANSLAR(SalonID);
GO

IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = N'IX_SEANSLAR_TARIH')
    CREATE NONCLUSTERED INDEX IX_SEANSLAR_TARIH ON SEANSLAR(Tarih);
GO

-- Bilet sorguları için müşteri indeksi
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = N'IX_BILETLER_MUSTERIID')
    CREATE NONCLUSTERED INDEX IX_BILETLER_MUSTERIID ON BILETLER(MusteriID);
GO

-- Müşteri e-posta indeksi (hızlı giriş için)
IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = N'IX_MUSTERILER_EMAIL')
    CREATE NONCLUSTERED INDEX IX_MUSTERILER_EMAIL ON MUSTERILER(Email);
GO

PRINT N'Ek indeksler oluşturuldu.';
GO

-- ============================================================
-- ÖRNEK VERİ EKLEMESİ
-- ============================================================
PRINT N'Örnek veriler ekleniyor...';
GO

-- ------------------------------------------------------------
-- TURLER (Film Türleri)
-- ------------------------------------------------------------
INSERT INTO TURLER (TurAdi, Aciklama) VALUES
(N'Aksiyon',      N'Aksiyon ve macera dolu filmler'),
(N'Komedi',       N'Güldürü filmleri'),
(N'Dram',         N'Dramatik ve duygusal filmler'),
(N'Bilim Kurgu',  N'Bilim kurgu ve fantastik filmler'),
(N'Korku',        N'Korku ve gerilim filmleri'),
(N'Animasyon',    N'Animasyon ve çizgi filmler'),
(N'Romantik',     N'Romantik ve aşk filmleri'),
(N'Belgesel',     N'Belgesel filmler'),
(N'Gerilim',      N'Gerilim ve heyecan filmleri'),
(N'Tarih',        N'Tarihi filmler ve dönem dramaları'),
(N'Fantastik',    N'Fantastik ve hayal gücü filmleri'),
(N'Suç',          N'Suç ve polisiye filmleri');
GO

-- ------------------------------------------------------------
-- FILMLER (Filmler)
-- ------------------------------------------------------------
INSERT INTO FILMLER (FilmAdi, OrijinalAdi, Aciklama, Sure, VizyonTarihi, YasSiniri, Dil, PosterURL) VALUES
(N'Kuru Otlar Üstüne',
 N'About Dry Grasses',
 N'Doğu Anadolu''da bir kasabada öğretmenlik yapan Samet''in, tayin hayalleri ve karmaşık ilişkileriyle başa çıkma mücadelesini anlatan film.',
 197, '2023-06-23', N'13+', N'Türkçe',
 N'https://example.com/posters/kuru-otlar-ustune.jpg'),

(N'Yedinci Koğuştaki Mucize',
 N'Miracle in Cell No. 7',
 N'Zihinsel engelli bir babanın, haksız yere hapse girmesinin ardından kızıyla koğuşta yaşadığı mucizevi hikayeyi anlatan dram filmi.',
 132, '2019-10-18', N'7+', N'Türkçe',
 N'https://example.com/posters/yedinci-kogus.jpg'),

(N'Oppenheimer',
 N'Oppenheimer',
 N'Atom bombasının yaratıcısı J. Robert Oppenheimer''in hayatını ve Manhattan Projesi''ndeki rolünü anlatan biyografi filmi.',
 180, '2023-07-21', N'15+', N'İngilizce',
 N'https://example.com/posters/oppenheimer.jpg'),

(N'Dune: Çöl Gezegeni Bölüm İki',
 N'Dune: Part Two',
 N'Paul Atreides''in Fremen halkıyla birleşerek ailesinin intikamını almak için çıktığı destansı yolculuğu konu alan bilim kurgu filmi.',
 166, '2024-03-01', N'13+', N'İngilizce',
 N'https://example.com/posters/dune-part-two.jpg'),

(N'Ölümlü Dünya 2',
 N'Ölümlü Dünya 2',
 N'İki kardeşin maceralarını konu alan Türk fantastik komedi filminin devam halkası.',
 125, '2023-12-29', N'10+', N'Türkçe',
 N'https://example.com/posters/olumlu-dunya-2.jpg'),

(N'Inside Out 2 - Kafa Karışıklığı 2',
 N'Inside Out 2',
 N'Riley''nin ergenliğe girmesiyle birlikte yeni duyguların devreye girdiği animasyon filmi.',
 96, '2024-06-14', N'Genel', N'İngilizce',
 N'https://example.com/posters/inside-out-2.jpg'),

(N'Ayla: Ben Sevdikçe',
 N'Ayla: The Daughter of War',
 N'Kore Savaşı sırasında bir Türk askerinin küçük bir Koreli kızla olan gerçek hikayesini anlatan film.',
 125, '2017-10-27', N'7+', N'Türkçe',
 N'https://example.com/posters/ayla.jpg'),

(N'Gladyatör II',
 N'Gladiator II',
 N'Roma İmparatorluğu döneminde geçen efsanevi filmin devam halkası.',
 148, '2024-11-15', N'15+', N'İngilizce',
 N'https://example.com/posters/gladiator-2.jpg');
GO

-- ------------------------------------------------------------
-- FILMTURLERI (Film-Tür İlişkileri)
-- ------------------------------------------------------------
INSERT INTO FILMTURLERI (FilmID, TurID) VALUES
-- Kuru Otlar Üstüne: Dram
(1, 3),
-- Yedinci Koğuştaki Mucize: Dram, Komedi
(2, 3), (2, 2),
-- Oppenheimer: Dram, Tarih
(3, 3), (3, 10),
-- Dune 2: Bilim Kurgu, Aksiyon
(4, 4), (4, 1),
-- Ölümlü Dünya 2: Komedi, Fantastik
(5, 2), (5, 11),
-- Inside Out 2: Animasyon, Komedi
(6, 6), (6, 2),
-- Ayla: Dram, Tarih
(7, 3), (7, 10),
-- Gladyatör II: Aksiyon, Tarih, Dram
(8, 1), (8, 10), (8, 3);
GO

-- ------------------------------------------------------------
-- OYUNCULAR (Oyuncular)
-- ------------------------------------------------------------
INSERT INTO OYUNCULAR (Ad, Soyad, DogumTarihi, Uyruk) VALUES
(N'Deniz',     N'Celiloğlu',   '1981-11-17', N'Türk'),
(N'Merve',     N'Dizdar',      '1986-12-21', N'Türk'),
(N'Aras',      N'Bulut',       '1991-06-01', N'Türk'),
(N'Cillian',   N'Murphy',      '1976-05-25', N'İrlandalı'),
(N'Emily',     N'Blunt',       '1983-02-23', N'İngiliz'),
(N'Timothée',  N'Chalamet',    '1995-12-27', N'Amerikalı'),
(N'Zendaya',   N'Coleman',     '1996-09-01', N'Amerikalı'),
(N'Çetin',     N'Tekindor',    '1945-01-12', N'Türk'),
(N'İsmail',    N'Hacıoğlu',    '1984-05-19', N'Türk'),
(N'Paul',      N'Mescal',      '1996-02-02', N'İrlandalı'),
(N'Pedro',     N'Pascal',      '1975-04-02', N'Şilili'),
(N'Amy',       N'Poehler',     '1971-09-16', N'Amerikalı'),
(N'Maya',      N'Hawke',       '1998-07-08', N'Amerikalı'),
(N'Cem',       N'Yılmaz',      '1973-04-23', N'Türk'),
(N'Burak',     N'Özçivit',     '1984-12-24', N'Türk');
GO

-- ------------------------------------------------------------
-- FILMOYUNCULAR (Film-Oyuncu İlişkileri)
-- ------------------------------------------------------------
INSERT INTO FILMOYUNCULAR (FilmID, OyuncuID, KarakterAdi) VALUES
-- Kuru Otlar Üstüne
(1, 1, N'Samet'),
(1, 2, N'Nuray'),
-- Yedinci Koğuştaki Mucize
(2, 3, N'Memo'),
-- Oppenheimer
(3, 4, N'J. Robert Oppenheimer'),
(3, 5, N'Kitty Oppenheimer'),
-- Dune 2
(4, 6, N'Paul Atreides'),
(4, 7, N'Chani'),
-- Ölümlü Dünya 2
(5, 14, N'Ali Vefa'),
-- Inside Out 2
(6, 12, N'Neşe (Ses)'),
(6, 13, N'Endişe (Ses)'),
-- Ayla
(7, 9, N'Süleyman'),
-- Gladyatör II
(8, 10, N'Lucius'),
(8, 11, N'Marcus Acacius');
GO

-- ------------------------------------------------------------
-- YONETMENLER (Yönetmenler)
-- ------------------------------------------------------------
INSERT INTO YONETMENLER (Ad, Soyad, DogumTarihi, Uyruk) VALUES
(N'Nuri Bilge', N'Ceylan',     '1959-01-26', N'Türk'),
(N'Mehmet Ada', N'Öztekin',    '1981-06-15', N'Türk'),
(N'Christopher',N'Nolan',     '1970-07-30', N'İngiliz-Amerikalı'),
(N'Denis',      N'Villeneuve', '1967-10-03', N'Kanadalı'),
(N'Ali',        N'Taner',     '1975-03-10', N'Türk'),
(N'Kelsey',     N'Mann',      '1978-09-22', N'Amerikalı'),
(N'Can',        N'Ulkay',     '1982-11-05', N'Türk'),
(N'Ridley',     N'Scott',     '1937-11-30', N'İngiliz');
GO

-- ------------------------------------------------------------
-- FILMYONETMENLER (Film-Yönetmen İlişkileri)
-- ------------------------------------------------------------
INSERT INTO FILMYONETMENLER (FilmID, YonetmenID) VALUES
(1, 1), -- Kuru Otlar Üstüne → Nuri Bilge Ceylan
(2, 2), -- Yedinci Koğuştaki Mucize → Mehmet Ada Öztekin
(3, 3), -- Oppenheimer → Christopher Nolan
(4, 4), -- Dune 2 → Denis Villeneuve
(5, 5), -- Ölümlü Dünya 2 → Ali Taner
(6, 6), -- Inside Out 2 → Kelsey Mann
(7, 7), -- Ayla → Can Ulkay
(8, 8); -- Gladyatör II → Ridley Scott
GO

-- ------------------------------------------------------------
-- SINEMALAR (Sinemalar)
-- ------------------------------------------------------------
INSERT INTO SINEMALAR (SinemaAdi, Adres, Il, Ilce, Sirket) VALUES
(N'Paribu Cineverse Zorlu Center',
 N'Zorlu Center AVM, Levazım Mah. Koru Sok. No:2',
 N'İstanbul', N'Beşiktaş', N'Paribu Cineverse'),

(N'CineMajestic Ankara',
 N'Ankamall AVM, Mevlana Blv. No:2',
 N'Ankara', N'Yenimahalle', N'CineMajestic'),

(N'Paribu Cineverse Optimum',
 N'Optimum AVM, Yeni Mahalle Mah. İstanbul Cad. No:72',
 N'İstanbul', N'Ataşehir', N'Paribu Cineverse'),

(N'CineBonus Marmara Forum',
 N'Marmara Forum AVM, Osmaniye Mah. Çobançeşme Koşuyolu Blv.',
 N'İstanbul', N'Bakırköy', N'CineBonus'),

(N'Paribu Cineverse Antalya',
 N'Terracity AVM, Fener Mah. Tekelioğlu Cad. No:55',
 N'Antalya', N'Muratpaşa', N'Paribu Cineverse');
GO

-- ------------------------------------------------------------
-- SALONLAR (Salonlar)
-- ------------------------------------------------------------
-- Sinema 1: Paribu Cineverse Zorlu Center
INSERT INTO SALONLAR (SinemaID, SalonAdi, SalonTipi, Kapasite) VALUES
(1, N'Salon 1',  N'IMAX',     180),
(1, N'Salon 2',  N'Starium',  150),
(1, N'Salon 3',  N'2D',       120),
(1, N'Salon 4',  N'4DX',       80),
(1, N'Salon 5',  N'VIP',       50);

-- Sinema 2: CineMajestic Ankara
INSERT INTO SALONLAR (SinemaID, SalonAdi, SalonTipi, Kapasite) VALUES
(2, N'Salon 1',  N'2D',       200),
(2, N'Salon 2',  N'3D',       150),
(2, N'Salon 3',  N'2D',       120);

-- Sinema 3: Paribu Cineverse Optimum
INSERT INTO SALONLAR (SinemaID, SalonAdi, SalonTipi, Kapasite) VALUES
(3, N'Salon 1',  N'MPX',      160),
(3, N'Salon 2',  N'2D',       130),
(3, N'Salon 3',  N'3D',       110),
(3, N'Salon 4',  N'2D',       100);

-- Sinema 4: CineBonus Marmara Forum
INSERT INTO SALONLAR (SinemaID, SalonAdi, SalonTipi, Kapasite) VALUES
(4, N'Salon 1',  N'2D',       180),
(4, N'Salon 2',  N'3D',       140);

-- Sinema 5: Paribu Cineverse Antalya
INSERT INTO SALONLAR (SinemaID, SalonAdi, SalonTipi, Kapasite) VALUES
(5, N'Salon 1',  N'IMAX',     170),
(5, N'Salon 2',  N'2D',       130),
(5, N'Salon 3',  N'2D',       100);
GO

-- ------------------------------------------------------------
-- KOLTUKLAR (Koltuklar)
-- Her salon için koltuklar oluşturuluyor
-- ------------------------------------------------------------

-- Salon 1 (SalonID=1, IMAX, Kapasite 180) - 10 sıra x 18 koltuk
-- Son sırada engelli ve ikili koltuklar bulunur
DECLARE @SalonID INT = 1;
DECLARE @SiraNo NVARCHAR(5);
DECLARE @KoltukNo INT;
DECLARE @KoltukTipi NVARCHAR(20);
DECLARE @SiraIndex INT = 0;
DECLARE @Siralar TABLE (Sira NVARCHAR(5));
INSERT INTO @Siralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E'),(N'F'),(N'G'),(N'H'),(N'I'),(N'J');

DECLARE sira_cursor CURSOR FOR SELECT Sira FROM @Siralar;
OPEN sira_cursor;
FETCH NEXT FROM sira_cursor INTO @SiraNo;

WHILE @@FETCH_STATUS = 0
BEGIN
    SET @SiraIndex = @SiraIndex + 1;
    SET @KoltukNo = 1;
    WHILE @KoltukNo <= 18
    BEGIN
        -- Son sırada (J) ilk 2 koltuk engelli koltuğu
        IF @SiraIndex = 10 AND @KoltukNo <= 2
            SET @KoltukTipi = N'Engelli';
        -- Son iki sırada (I, J) 17-18 numaralı koltuklar ikili koltuk
        ELSE IF @SiraIndex >= 9 AND @KoltukNo >= 17
            SET @KoltukTipi = N'Ikili';
        ELSE
            SET @KoltukTipi = N'Normal';

        INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
        VALUES (@SalonID, @SiraNo, CAST(@KoltukNo AS NVARCHAR(5)), @KoltukTipi);

        SET @KoltukNo = @KoltukNo + 1;
    END
    FETCH NEXT FROM sira_cursor INTO @SiraNo;
END

CLOSE sira_cursor;
DEALLOCATE sira_cursor;
GO

-- Salon 2 (SalonID=2, Starium, Kapasite 150) - 10 sıra x 15 koltuk
DECLARE @s2 INT = 2;
DECLARE @s2Sira NVARCHAR(5);
DECLARE @s2Koltuk INT;
DECLARE @s2Siralar TABLE (Sira NVARCHAR(5));
INSERT INTO @s2Siralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E'),(N'F'),(N'G'),(N'H'),(N'I'),(N'J');

DECLARE s2_cursor CURSOR FOR SELECT Sira FROM @s2Siralar;
OPEN s2_cursor;
FETCH NEXT FROM s2_cursor INTO @s2Sira;

WHILE @@FETCH_STATUS = 0
BEGIN
    SET @s2Koltuk = 1;
    WHILE @s2Koltuk <= 15
    BEGIN
        INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
        VALUES (@s2, @s2Sira, CAST(@s2Koltuk AS NVARCHAR(5)), N'Normal');
        SET @s2Koltuk = @s2Koltuk + 1;
    END
    FETCH NEXT FROM s2_cursor INTO @s2Sira;
END
CLOSE s2_cursor;
DEALLOCATE s2_cursor;
GO

-- Salon 3 (SalonID=3, 2D, Kapasite 120) - 8 sıra x 15 koltuk
DECLARE @s3 INT = 3;
DECLARE @s3Sira NVARCHAR(5);
DECLARE @s3Koltuk INT;
DECLARE @s3Siralar TABLE (Sira NVARCHAR(5));
INSERT INTO @s3Siralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E'),(N'F'),(N'G'),(N'H');

DECLARE s3_cursor CURSOR FOR SELECT Sira FROM @s3Siralar;
OPEN s3_cursor;
FETCH NEXT FROM s3_cursor INTO @s3Sira;

WHILE @@FETCH_STATUS = 0
BEGIN
    SET @s3Koltuk = 1;
    WHILE @s3Koltuk <= 15
    BEGIN
        INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
        VALUES (@s3, @s3Sira, CAST(@s3Koltuk AS NVARCHAR(5)), N'Normal');
        SET @s3Koltuk = @s3Koltuk + 1;
    END
    FETCH NEXT FROM s3_cursor INTO @s3Sira;
END
CLOSE s3_cursor;
DEALLOCATE s3_cursor;
GO

-- Salon 4 (SalonID=4, 4DX, Kapasite 80) - 8 sıra x 10 koltuk
DECLARE @s4 INT = 4;
DECLARE @s4Sira NVARCHAR(5);
DECLARE @s4Koltuk INT;
DECLARE @s4Siralar TABLE (Sira NVARCHAR(5));
INSERT INTO @s4Siralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E'),(N'F'),(N'G'),(N'H');

DECLARE s4_cursor CURSOR FOR SELECT Sira FROM @s4Siralar;
OPEN s4_cursor;
FETCH NEXT FROM s4_cursor INTO @s4Sira;

WHILE @@FETCH_STATUS = 0
BEGIN
    SET @s4Koltuk = 1;
    WHILE @s4Koltuk <= 10
    BEGIN
        INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
        VALUES (@s4, @s4Sira, CAST(@s4Koltuk AS NVARCHAR(5)), N'Normal');
        SET @s4Koltuk = @s4Koltuk + 1;
    END
    FETCH NEXT FROM s4_cursor INTO @s4Sira;
END
CLOSE s4_cursor;
DEALLOCATE s4_cursor;
GO

-- Salon 5 (SalonID=5, VIP, Kapasite 50) - 5 sıra x 10 koltuk (tümü ikili koltuk)
DECLARE @s5 INT = 5;
DECLARE @s5Sira NVARCHAR(5);
DECLARE @s5Koltuk INT;
DECLARE @s5Siralar TABLE (Sira NVARCHAR(5));
INSERT INTO @s5Siralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E');

DECLARE s5_cursor CURSOR FOR SELECT Sira FROM @s5Siralar;
OPEN s5_cursor;
FETCH NEXT FROM s5_cursor INTO @s5Sira;

WHILE @@FETCH_STATUS = 0
BEGIN
    SET @s5Koltuk = 1;
    WHILE @s5Koltuk <= 10
    BEGIN
        INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
        VALUES (@s5, @s5Sira, CAST(@s5Koltuk AS NVARCHAR(5)), N'Ikili');
        SET @s5Koltuk = @s5Koltuk + 1;
    END
    FETCH NEXT FROM s5_cursor INTO @s5Sira;
END
CLOSE s5_cursor;
DEALLOCATE s5_cursor;
GO

-- Salon 6 (SalonID=6, Sinema 2 - Salon 1, 2D, 200) - 10 sıra x 20 koltuk
DECLARE @s6 INT = 6;
DECLARE @s6Sira NVARCHAR(5);
DECLARE @s6Koltuk INT;
DECLARE @s6Siralar TABLE (Sira NVARCHAR(5));
INSERT INTO @s6Siralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E'),(N'F'),(N'G'),(N'H'),(N'I'),(N'J');

DECLARE s6_cursor CURSOR FOR SELECT Sira FROM @s6Siralar;
OPEN s6_cursor;
FETCH NEXT FROM s6_cursor INTO @s6Sira;

WHILE @@FETCH_STATUS = 0
BEGIN
    SET @s6Koltuk = 1;
    WHILE @s6Koltuk <= 20
    BEGIN
        INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
        VALUES (@s6, @s6Sira, CAST(@s6Koltuk AS NVARCHAR(5)), N'Normal');
        SET @s6Koltuk = @s6Koltuk + 1;
    END
    FETCH NEXT FROM s6_cursor INTO @s6Sira;
END
CLOSE s6_cursor;
DEALLOCATE s6_cursor;
GO

-- Salon 7 (SalonID=7, Sinema 2 - Salon 2, 3D, 150) - 10 sıra x 15 koltuk
DECLARE @s7 INT = 7;
DECLARE @s7Sira NVARCHAR(5);
DECLARE @s7Koltuk INT;
DECLARE @s7Siralar TABLE (Sira NVARCHAR(5));
INSERT INTO @s7Siralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E'),(N'F'),(N'G'),(N'H'),(N'I'),(N'J');

DECLARE s7_cursor CURSOR FOR SELECT Sira FROM @s7Siralar;
OPEN s7_cursor;
FETCH NEXT FROM s7_cursor INTO @s7Sira;

WHILE @@FETCH_STATUS = 0
BEGIN
    SET @s7Koltuk = 1;
    WHILE @s7Koltuk <= 15
    BEGIN
        INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
        VALUES (@s7, @s7Sira, CAST(@s7Koltuk AS NVARCHAR(5)), N'Normal');
        SET @s7Koltuk = @s7Koltuk + 1;
    END
    FETCH NEXT FROM s7_cursor INTO @s7Sira;
END
CLOSE s7_cursor;
DEALLOCATE s7_cursor;
GO

-- Salon 8 (SalonID=8, Sinema 2 - Salon 3, 2D, 120) - 8 sıra x 15 koltuk
DECLARE @s8 INT = 8;
DECLARE @s8Sira NVARCHAR(5);
DECLARE @s8Koltuk INT;
DECLARE @s8Siralar TABLE (Sira NVARCHAR(5));
INSERT INTO @s8Siralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E'),(N'F'),(N'G'),(N'H');

DECLARE s8_cursor CURSOR FOR SELECT Sira FROM @s8Siralar;
OPEN s8_cursor;
FETCH NEXT FROM s8_cursor INTO @s8Sira;

WHILE @@FETCH_STATUS = 0
BEGIN
    SET @s8Koltuk = 1;
    WHILE @s8Koltuk <= 15
    BEGIN
        INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
        VALUES (@s8, @s8Sira, CAST(@s8Koltuk AS NVARCHAR(5)), N'Normal');
        SET @s8Koltuk = @s8Koltuk + 1;
    END
    FETCH NEXT FROM s8_cursor INTO @s8Sira;
END
CLOSE s8_cursor;
DEALLOCATE s8_cursor;
GO

-- Salon 9-17: Kalan tüm salonlar için 8 sıra x 12 koltuk (toplu ekleme)
DECLARE @salonLoop INT = 9;
WHILE @salonLoop <= 17
BEGIN
    DECLARE @loopSira NVARCHAR(5);
    DECLARE @loopKoltuk INT;
    DECLARE @loopSiralar TABLE (Sira NVARCHAR(5));
    DELETE FROM @loopSiralar;
    INSERT INTO @loopSiralar VALUES (N'A'),(N'B'),(N'C'),(N'D'),(N'E'),(N'F'),(N'G'),(N'H');

    DECLARE loop_cursor CURSOR FOR SELECT Sira FROM @loopSiralar;
    OPEN loop_cursor;
    FETCH NEXT FROM loop_cursor INTO @loopSira;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @loopKoltuk = 1;
        WHILE @loopKoltuk <= 12
        BEGIN
            INSERT INTO KOLTUKLAR (SalonID, SiraNo, KoltukNo, KoltukTipi)
            VALUES (@salonLoop, @loopSira, CAST(@loopKoltuk AS NVARCHAR(5)), N'Normal');
            SET @loopKoltuk = @loopKoltuk + 1;
        END
        FETCH NEXT FROM loop_cursor INTO @loopSira;
    END
    CLOSE loop_cursor;
    DEALLOCATE loop_cursor;

    SET @salonLoop = @salonLoop + 1;
END
GO

PRINT N'Koltuklar oluşturuldu.';
GO

-- ------------------------------------------------------------
-- BILETFIYATLARI (Bilet Fiyatları)
-- ------------------------------------------------------------

-- ============================================================
-- Sinema 1: Paribu Cineverse Zorlu Center
-- ============================================================
-- Normal günler
INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi) VALUES
(1, N'Tam',     N'2D',       N'Normal',    200.00, '2024-01-01'),   -- FiyatID=1
(1, N'Ogrenci', N'2D',       N'Normal',    150.00, '2024-01-01'),   -- FiyatID=2
(1, N'Tam',     N'3D',       N'Normal',    250.00, '2024-01-01'),   -- FiyatID=3
(1, N'Ogrenci', N'3D',       N'Normal',    190.00, '2024-01-01'),   -- FiyatID=4
(1, N'Tam',     N'IMAX',     N'Normal',    350.00, '2024-01-01'),   -- FiyatID=5
(1, N'Ogrenci', N'IMAX',     N'Normal',    280.00, '2024-01-01'),   -- FiyatID=6
(1, N'Tam',     N'4DX',      N'Normal',    400.00, '2024-01-01'),   -- FiyatID=7
(1, N'Ogrenci', N'4DX',      N'Normal',    320.00, '2024-01-01'),   -- FiyatID=8
(1, N'Tam',     N'Starium',  N'Normal',    300.00, '2024-01-01'),   -- FiyatID=9
(1, N'Ogrenci', N'Starium',  N'Normal',    240.00, '2024-01-01'),   -- FiyatID=10
(1, N'Tam',     N'VIP',      N'Normal',    500.00, '2024-01-01'),   -- FiyatID=11
(1, N'Ogrenci', N'VIP',      N'Normal',    400.00, '2024-01-01');   -- FiyatID=12

-- Çarşamba Sinema Günü (Paribu Cineverse - herkes için sabit 160 TL)
INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi) VALUES
(1, N'Herkes',  N'2D',       N'Carsamba',  160.00, '2024-01-01'),   -- FiyatID=13
(1, N'Herkes',  N'3D',       N'Carsamba',  160.00, '2024-01-01'),   -- FiyatID=14
(1, N'Herkes',  N'IMAX',     N'Carsamba',  160.00, '2024-01-01'),   -- FiyatID=15
(1, N'Herkes',  N'4DX',      N'Carsamba',  160.00, '2024-01-01'),   -- FiyatID=16
(1, N'Herkes',  N'Starium',  N'Carsamba',  160.00, '2024-01-01'),   -- FiyatID=17
(1, N'Herkes',  N'VIP',      N'Carsamba',  160.00, '2024-01-01');   -- FiyatID=18

-- ============================================================
-- Sinema 2: CineMajestic Ankara
-- ============================================================
INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi) VALUES
(2, N'Tam',     N'2D',       N'Normal',    180.00, '2024-01-01'),   -- FiyatID=19
(2, N'Ogrenci', N'2D',       N'Normal',    130.00, '2024-01-01'),   -- FiyatID=20
(2, N'Tam',     N'3D',       N'Normal',    230.00, '2024-01-01'),   -- FiyatID=21
(2, N'Ogrenci', N'3D',       N'Normal',    170.00, '2024-01-01');   -- FiyatID=22

-- ============================================================
-- Sinema 3: Paribu Cineverse Optimum
-- ============================================================
INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi) VALUES
(3, N'Tam',     N'2D',       N'Normal',    190.00, '2024-01-01'),   -- FiyatID=23
(3, N'Ogrenci', N'2D',       N'Normal',    140.00, '2024-01-01'),   -- FiyatID=24
(3, N'Tam',     N'3D',       N'Normal',    240.00, '2024-01-01'),   -- FiyatID=25
(3, N'Ogrenci', N'3D',       N'Normal',    180.00, '2024-01-01'),   -- FiyatID=26
(3, N'Tam',     N'MPX',      N'Normal',    320.00, '2024-01-01'),   -- FiyatID=27
(3, N'Ogrenci', N'MPX',      N'Normal',    260.00, '2024-01-01');   -- FiyatID=28

-- Çarşamba fiyatları (Paribu Cineverse Optimum)
INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi) VALUES
(3, N'Herkes',  N'2D',       N'Carsamba',  160.00, '2024-01-01'),   -- FiyatID=29
(3, N'Herkes',  N'3D',       N'Carsamba',  160.00, '2024-01-01'),   -- FiyatID=30
(3, N'Herkes',  N'MPX',      N'Carsamba',  160.00, '2024-01-01');   -- FiyatID=31

-- ============================================================
-- Sinema 4: CineBonus Marmara Forum
-- ============================================================
INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi) VALUES
(4, N'Tam',     N'2D',       N'Normal',    170.00, '2024-01-01'),   -- FiyatID=32
(4, N'Ogrenci', N'2D',       N'Normal',    120.00, '2024-01-01'),   -- FiyatID=33
(4, N'Tam',     N'3D',       N'Normal',    220.00, '2024-01-01'),   -- FiyatID=34
(4, N'Ogrenci', N'3D',       N'Normal',    160.00, '2024-01-01');   -- FiyatID=35

-- ============================================================
-- Sinema 5: Paribu Cineverse Antalya
-- ============================================================
INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi) VALUES
(5, N'Tam',     N'2D',       N'Normal',    185.00, '2024-01-01'),   -- FiyatID=36
(5, N'Ogrenci', N'2D',       N'Normal',    135.00, '2024-01-01'),   -- FiyatID=37
(5, N'Tam',     N'IMAX',     N'Normal',    340.00, '2024-01-01'),   -- FiyatID=38
(5, N'Ogrenci', N'IMAX',     N'Normal',    270.00, '2024-01-01');   -- FiyatID=39

-- Çarşamba fiyatları (Paribu Cineverse Antalya)
INSERT INTO BILETFIYATLARI (SinemaID, BiletTipi, Format, GunTipi, Fiyat, BaslangicTarihi) VALUES
(5, N'Herkes',  N'2D',       N'Carsamba',  160.00, '2024-01-01'),   -- FiyatID=40
(5, N'Herkes',  N'IMAX',     N'Carsamba',  160.00, '2024-01-01');   -- FiyatID=41
GO

-- ------------------------------------------------------------
-- SEANSLAR (Seanslar)
-- ------------------------------------------------------------

-- ============================================================
-- Sinema 1, Salon 1 (SalonID=1, IMAX) - Normal günler
-- ============================================================
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(3, 1, 5, '2024-12-20', '11:00', N'IMAX',    N'İngilizce'),  -- SeansID=1:  Oppenheimer IMAX
(3, 1, 5, '2024-12-20', '15:00', N'IMAX',    N'İngilizce'),  -- SeansID=2
(3, 1, 5, '2024-12-20', '19:00', N'IMAX',    N'İngilizce'),  -- SeansID=3
(4, 1, 5, '2024-12-21', '13:00', N'IMAX',    N'İngilizce'),  -- SeansID=4:  Dune 2 IMAX
(4, 1, 5, '2024-12-21', '17:00', N'IMAX',    N'İngilizce'),  -- SeansID=5
(4, 1, 5, '2024-12-21', '21:00', N'IMAX',    N'İngilizce');  -- SeansID=6

-- Sinema 1, Salon 2 (SalonID=2, Starium)
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(1, 2, 9, '2024-12-20', '14:00', N'Starium', N'Türkçe'),     -- SeansID=7:  Kuru Otlar Üstüne
(8, 2, 9, '2024-12-20', '18:30', N'Starium', N'İngilizce');   -- SeansID=8:  Gladyatör II

-- Sinema 1, Salon 3 (SalonID=3, 2D)
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(2, 3, 1, '2024-12-20', '11:30', N'2D',      N'Türkçe'),     -- SeansID=9:  Yedinci Koğuştaki Mucize
(5, 3, 1, '2024-12-20', '14:30', N'2D',      N'Türkçe'),     -- SeansID=10: Ölümlü Dünya 2
(6, 3, 1, '2024-12-20', '17:00', N'2D',      N'Türkçe'),     -- SeansID=11: Inside Out 2
(7, 3, 1, '2024-12-20', '19:30', N'2D',      N'Türkçe');     -- SeansID=12: Ayla

-- Sinema 1, Salon 4 (SalonID=4, 4DX)
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(4, 4, 7, '2024-12-20', '13:00', N'4DX',     N'İngilizce'),  -- SeansID=13: Dune 2 4DX
(8, 4, 7, '2024-12-20', '17:00', N'4DX',     N'İngilizce');  -- SeansID=14: Gladyatör II 4DX

-- Sinema 1, Salon 5 (SalonID=5, VIP)
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(3, 5, 11, '2024-12-20', '20:00', N'VIP',    N'İngilizce');  -- SeansID=15: Oppenheimer VIP

-- ============================================================
-- Çarşamba Seansları (Sinema 1, 25 Aralık 2024 = Çarşamba)
-- ============================================================
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(2, 3, 13, '2024-12-25', '11:00', N'2D',     N'Türkçe'),     -- SeansID=16: Yedinci Koğuştaki Mucize (Çarşamba)
(5, 3, 13, '2024-12-25', '14:00', N'2D',     N'Türkçe'),     -- SeansID=17: Ölümlü Dünya 2 (Çarşamba)
(6, 3, 13, '2024-12-25', '16:30', N'2D',     N'Türkçe');     -- SeansID=18: Inside Out 2 (Çarşamba)

INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(4, 1, 15, '2024-12-25', '13:00', N'IMAX',   N'İngilizce'),  -- SeansID=19: Dune 2 IMAX (Çarşamba)
(4, 1, 15, '2024-12-25', '17:00', N'IMAX',   N'İngilizce');  -- SeansID=20: Dune 2 IMAX (Çarşamba)

-- ============================================================
-- Sinema 2 (CineMajestic Ankara) seansları
-- ============================================================
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(1, 6, 19, '2024-12-20', '12:00', N'2D',     N'Türkçe'),     -- SeansID=21: Kuru Otlar Üstüne
(2, 6, 19, '2024-12-20', '16:30', N'2D',     N'Türkçe'),     -- SeansID=22: Yedinci Koğuştaki Mucize
(5, 6, 19, '2024-12-20', '19:00', N'2D',     N'Türkçe');     -- SeansID=23: Ölümlü Dünya 2

INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(4, 7, 21, '2024-12-20', '14:00', N'3D',     N'İngilizce'),  -- SeansID=24: Dune 2 3D
(8, 7, 21, '2024-12-20', '18:00', N'3D',     N'İngilizce');  -- SeansID=25: Gladyatör II 3D

INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(6, 8, 19, '2024-12-20', '11:00', N'2D',     N'Türkçe'),     -- SeansID=26: Inside Out 2
(7, 8, 19, '2024-12-20', '13:30', N'2D',     N'Türkçe');     -- SeansID=27: Ayla

-- ============================================================
-- Sinema 3 (Paribu Cineverse Optimum) seansları
-- ============================================================
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(3, 9, 27, '2024-12-21', '14:00', N'MPX',    N'İngilizce'),  -- SeansID=28: Oppenheimer MPX
(4, 9, 27, '2024-12-21', '18:30', N'MPX',    N'İngilizce');  -- SeansID=29: Dune 2 MPX

INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(2, 10, 23, '2024-12-21', '11:00', N'2D',    N'Türkçe'),     -- SeansID=30: Yedinci Koğuştaki Mucize
(5, 10, 23, '2024-12-21', '14:00', N'2D',    N'Türkçe');     -- SeansID=31: Ölümlü Dünya 2

-- ============================================================
-- Sinema 5 (Paribu Cineverse Antalya) seansları
-- ============================================================
INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(4, 15, 38, '2024-12-22', '15:00', N'IMAX',  N'İngilizce'),  -- SeansID=32: Dune 2 IMAX
(8, 15, 38, '2024-12-22', '19:00', N'IMAX',  N'İngilizce');  -- SeansID=33: Gladyatör II IMAX

INSERT INTO SEANSLAR (FilmID, SalonID, FiyatID, Tarih, Saat, Format, Dil) VALUES
(1, 16, 36, '2024-12-22', '12:00', N'2D',    N'Türkçe'),     -- SeansID=34: Kuru Otlar Üstüne
(6, 16, 36, '2024-12-22', '16:00', N'2D',    N'Türkçe');     -- SeansID=35: Inside Out 2
GO

-- ------------------------------------------------------------
-- MUSTERILER (Müşteriler)
-- ------------------------------------------------------------
INSERT INTO MUSTERILER (Ad, Soyad, Email, Telefon, SifreHash, KayitTarihi) VALUES
(N'Ahmet',    N'Yılmaz',     N'ahmet.yilmaz@email.com',     N'05321234567',
 N'8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', '2024-01-15 10:30:00'),

(N'Elif',     N'Kaya',       N'elif.kaya@email.com',         N'05359876543',
 N'2c26b46b68ffc68ff99b453c1d30413413422d706483bfa0f98a5e886266e7ae', '2024-02-20 14:15:00'),

(N'Mehmet',   N'Demir',      N'mehmet.demir@email.com',      N'05441112233',
 N'fcde2b2edba56bf408601fb721fe9b5c338d10ee429ea04fae5511b68fbf8fb9', '2024-03-10 09:00:00'),

(N'Zeynep',   N'Çelik',      N'zeynep.celik@email.com',      N'05553334455',
 N'f1d2d2f924e986ac86fdf7b36c94bcdf32beec15f5ef4c003d254d085b05a4db', '2024-04-05 16:45:00'),

(N'Burak',    N'Şahin',      N'burak.sahin@email.com',       N'05067778899',
 N'ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb', '2024-05-12 11:20:00'),

(N'Ayşe',     N'Arslan',     N'ayse.arslan@email.com',       N'05429990011',
 N'3e23e8160039594a33894f6564e1b1348bbd7a0088d42c4acb73eeaed59c009d', '2024-06-01 08:00:00'),

(N'Emre',     N'Özkan',      N'emre.ozkan@email.com',        N'05312223344',
 N'2e7d2c03a9507ae265ecf5b5356885a53393a2029d241394997265a1a25aefc6', '2024-07-18 13:30:00'),

(N'Fatma',    N'Yıldız',     N'fatma.yildiz@email.com',      N'05464445566',
 N'18ac3e7343f016890c510e93f935261169d9e3f565436429830faf0934f4f8e4', '2024-08-22 17:10:00');
GO

-- ------------------------------------------------------------
-- ODEMELER (Ödemeler)
-- ------------------------------------------------------------
INSERT INTO ODEMELER (OdemeTarihi, Tutar, OdemeYontemi, OdemeDurumu, IslemNo, Aciklama) VALUES
('2024-12-19 10:15:00', 350.00, N'Kredi Kartı',    N'Basarili', N'TXN-2024-00001', N'Oppenheimer IMAX bilet ödemesi'),
('2024-12-19 10:15:00', 280.00, N'Kredi Kartı',    N'Basarili', N'TXN-2024-00002', N'Oppenheimer IMAX öğrenci bilet ödemesi'),
('2024-12-19 11:30:00', 200.00, N'Banka Kartı',    N'Basarili', N'TXN-2024-00003', N'Yedinci Koğuştaki Mucize bilet ödemesi'),
('2024-12-19 14:00:00', 500.00, N'Kredi Kartı',    N'Basarili', N'TXN-2024-00004', N'Oppenheimer VIP bilet ödemesi'),
('2024-12-19 14:30:00', 400.00, N'Nakit',          N'Basarili', N'TXN-2024-00005', N'Dune 2 4DX bilet ödemesi'),
('2024-12-19 15:00:00', 300.00, N'Kredi Kartı',    N'Basarili', N'TXN-2024-00006', N'Kuru Otlar Üstüne Starium bilet ödemesi'),
('2024-12-19 16:00:00', 160.00, N'Banka Kartı',    N'Basarili', N'TXN-2024-00007', N'Çarşamba günü indirimli bilet ödemesi'),
('2024-12-19 16:30:00', 160.00, N'Kredi Kartı',    N'Basarili', N'TXN-2024-00008', N'Çarşamba günü indirimli bilet ödemesi'),
('2024-12-19 17:00:00', 320.00, N'Kredi Kartı',    N'Basarili', N'TXN-2024-00009', N'İki bilet - Çarşamba IMAX'),
('2024-12-19 09:00:00', 180.00, N'Nakit',          N'Basarili', N'TXN-2024-00010', N'CineMajestic Ankara bilet ödemesi'),
('2024-12-19 09:30:00', 230.00, N'Kredi Kartı',    N'Basarili', N'TXN-2024-00011', N'CineMajestic Ankara 3D bilet ödemesi'),
('2024-12-19 18:00:00', 190.00, N'Banka Kartı',    N'Basarili', N'TXN-2024-00012', N'Cineverse Optimum bilet ödemesi'),
('2024-12-19 12:00:00', 350.00, N'Kredi Kartı',    N'Iptal',    N'TXN-2024-00013', N'İptal edilen IMAX bilet ödemesi'),
('2024-12-19 13:00:00', 200.00, N'Kredi Kartı',    N'Iade',     N'TXN-2024-00014', N'İade edilen 2D bilet ödemesi'),
('2024-12-20 10:00:00', 340.00, N'Kredi Kartı',    N'Basarili', N'TXN-2024-00015', N'Antalya IMAX bilet ödemesi');
GO

-- ------------------------------------------------------------
-- BILETLER (Biletler)
-- KoltukID hesaplaması:
--   Salon 1 (18 koltuk x 10 sıra = 180): KoltukID 1-180
--   Salon 2 (15 koltuk x 10 sıra = 150): KoltukID 181-330
--   Salon 3 (15 koltuk x 8 sıra = 120):  KoltukID 331-450
--   Salon 4 (10 koltuk x 8 sıra = 80):   KoltukID 451-530
--   Salon 5 (10 koltuk x 5 sıra = 50):   KoltukID 531-580
--   Salon 6 (20 koltuk x 10 sıra = 200): KoltukID 581-780
--   Salon 7 (15 koltuk x 10 sıra = 150): KoltukID 781-930
--   Salon 8 (15 koltuk x 8 sıra = 120):  KoltukID 931-1050
--   Salon 9 (12 koltuk x 8 sıra = 96):   KoltukID 1051-1146
--   Salon 10 (12 koltuk x 8 sıra = 96):  KoltukID 1147-1242
--   ...
--   Salon 15 (12 koltuk x 8 sıra = 96):  KoltukID 1627-1722
--   Salon 16 (12 koltuk x 8 sıra = 96):  KoltukID 1723-1818
-- ------------------------------------------------------------
INSERT INTO BILETLER (MusteriID, SeansID, KoltukID, OdemeID, BiletTipi, UygulananFiyat, SatinAlmaTarihi, BiletDurumu) VALUES
-- Seans 1: Oppenheimer IMAX 11:00 (SalonID=1, KoltukID 1-180)
(1, 1, 85,  1,    N'Tam',     350.00, '2024-12-19 10:15:00', N'Aktif'),   -- Ahmet - Tam fiyat
(2, 1, 86,  2,    N'Ogrenci', 280.00, '2024-12-19 10:15:00', N'Aktif'),   -- Elif - Öğrenci
(3, 1, 87,  NULL, N'Tam',     350.00, '2024-12-19 10:20:00', N'Aktif'),   -- Mehmet

-- Seans 3: Oppenheimer IMAX 19:00
(4, 3, 90,  4,    N'Tam',     350.00, '2024-12-19 14:00:00', N'Aktif'),   -- Zeynep

-- Seans 9: Yedinci Koğuştaki Mucize 2D (SalonID=3, KoltukID 331-450)
(5, 9, 340, 3,    N'Tam',     200.00, '2024-12-19 11:30:00', N'Aktif'),   -- Burak

-- Seans 10: Ölümlü Dünya 2, 2D (SalonID=3)
(6, 10, 345, NULL, N'Tam',    200.00, '2024-12-19 12:00:00', N'Aktif'),   -- Ayşe

-- Seans 7: Kuru Otlar Üstüne Starium (SalonID=2, KoltukID 181-330)
(7, 7, 220, 6,    N'Tam',     300.00, '2024-12-19 15:00:00', N'Aktif'),   -- Emre

-- Seans 15: Oppenheimer VIP (SalonID=5, KoltukID 531-580)
(1, 15, 540, 4,   N'Tam',     500.00, '2024-12-19 14:00:00', N'Aktif'),   -- Ahmet - VIP

-- Seans 13: Dune 2 4DX (SalonID=4, KoltukID 451-530)
(8, 13, 460, 5,   N'Tam',     400.00, '2024-12-19 14:30:00', N'Aktif'),   -- Fatma

-- Çarşamba Seansları (25 Aralık)
-- Seans 16: Yedinci Koğuştaki Mucize Çarşamba 2D (SalonID=3)
(2, 16, 335, 7,   N'Herkes',  160.00, '2024-12-19 16:00:00', N'Aktif'),   -- Elif
(3, 16, 336, 8,   N'Herkes',  160.00, '2024-12-19 16:30:00', N'Aktif'),   -- Mehmet

-- Seans 19: Dune 2 IMAX Çarşamba (SalonID=1)
(4, 19, 91,  9,   N'Herkes',  160.00, '2024-12-19 17:00:00', N'Aktif'),   -- Zeynep
(5, 19, 92,  9,   N'Herkes',  160.00, '2024-12-19 17:00:00', N'Aktif'),   -- Burak

-- Sinema 2 (CineMajestic Ankara) biletleri
-- Seans 21: Kuru Otlar Üstüne 2D (SalonID=6, KoltukID 581-780)
(6, 21, 600, 10,  N'Tam',     180.00, '2024-12-19 09:00:00', N'Aktif'),   -- Ayşe

-- Seans 24: Dune 2 3D (SalonID=7, KoltukID 781-930)
(7, 24, 800, 11,  N'Tam',     230.00, '2024-12-19 09:30:00', N'Aktif'),   -- Emre

-- Sinema 3 (Cineverse Optimum) biletleri
-- Seans 30: Yedinci Koğuştaki Mucize 2D (SalonID=10, KoltukID 1147-1242)
(8, 30, 1150, 12, N'Tam',     190.00, '2024-12-19 18:00:00', N'Aktif'),   -- Fatma

-- İptal edilmiş bilet (aynı seans ve farklı koltuk)
(1, 1, 88,  13,   N'Tam',     350.00, '2024-12-19 12:00:00', N'Iptal'),   -- Ahmet - İptal

-- İade edilmiş bilet
(3, 9, 341, 14,   N'Tam',     200.00, '2024-12-19 13:00:00', N'Iade'),    -- Mehmet - İade

-- Sinema 5 (Antalya) biletleri
-- Seans 32: Dune 2 IMAX (SalonID=15, KoltukID 1627-1722)
(4, 32, 1630, 15, N'Tam',     340.00, '2024-12-20 10:00:00', N'Aktif');   -- Zeynep
GO

PRINT N'Örnek veriler başarıyla eklendi.';
GO

-- ============================================================
-- DOĞRULAMA SORGULARI
-- ============================================================
PRINT N'';
PRINT N'============================================================';
PRINT N'VERİTABANI DOĞRULAMA';
PRINT N'============================================================';

SELECT N'TURLER' AS Tablo, COUNT(*) AS KayitSayisi FROM TURLER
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
UNION ALL SELECT N'BILETLER', COUNT(*) FROM BILETLER;

PRINT N'';
PRINT N'SinemaDB veritabanı başarıyla oluşturuldu ve örnek veriler yüklendi!';
PRINT N'============================================================';
GO
