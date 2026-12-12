# 🎬 Sinemasyon — Sinema Otomasyonu ve Bilet Yönetim Sistemi

Modern sinema salonu işletmeciliği, vizyon takibi, dinamik fiyatlandırma, seans planlama ve uçtan uca güvenli biletleme süreçlerini dijitalleştirmek amacıyla **ASP.NET Core (.NET 9)** ve **Microsoft SQL Server (`SinemaDB`)** ile geliştirilmiş kapsamlı bir sinema otomasyon ve yönetim sistemidir.

---

## 📌 Proje Genel Özeti

**Sinemasyon**; sinema zincirleri, çoklu salon yapıları ve izleyiciler arasındaki tüm gişe ve yönetim operasyonlarını tek bir web platformunda birleştirir. Sistem, `SinemaDB` veritabanındaki **15 ilişkisel tablo, kısıtlama ve iş kuralıyla** %100 canlı (önbelleksiz) senkronize çalışır; hem doğrudan SQL Server (SSMS) üzerinden yapılan veri girişlerini anında yansıtır hem de 15 tablonun tamamını yönetebilen bir **Admin Paneli** sunar.

---

## ✨ Temel Özellikler

### 🎟️ Müşteri & Gişe Web Arayüzü (`/`)
- **Öne Çıkan Filmler Hero Slider:** Vizyondaki ve ön satıştaki filmleri süreli otomatik geçiş, poster şeridi ve canlı salon formatı rozetleriyle sergiler.
- **Gelişmiş Filtreleme & Kronolojik Tarih Şeridi:** Sinema şubesi, film türü, gösterim formatı (`2D`, `3D`, `IMAX`, `4DX`, `Starium`, `MPX`, `VIP`), film/oyuncu/yönetmen araması ve Çarşamba günlerini vurgulayan tarih seçimi.
- **İnteraktif 3D Salon & Koltuk Haritası:** `KOLTUKLAR` tablosundan anlık çizilen salon düzeninde `Normal`, `Ikili` (VIP) ve `Engelli` koltuk tipleri ile dolu/bakımda koltukların görsel ayrımı.
- **Çarşamba Sinema Günü & Dinamik Fiyatlandırma Motoru:**
  - Normal günlerde her koltuk için ayrı ayrı `Tam` / `Ogrenci` bilet tipi seçimi.
  - Çarşamba günlerinde kampanyalı sinemalarda `GunTipi = 'Carsamba'` (`Herkes`) tarifesinin otomatik devreye girmesi ve normal tam fiyatla karşılaştırmalı indirim gösterimi.
- **Esnek Ödeme, Rezervasyon, İptal & İade:**
  - Tek ödeme kaydı (`ODEMELER`, `TXN-YYYY-NNNNN`) altında çoklu bilet kesme (1-to-N ilişki) veya `OdemeID = NULL` ile rezervasyon yapıp sonradan ödeme bağlama.
  - Bilet **İptal (`Iptal`)** veya **İade (`Iade`)** edildiğinde koltuğun anında tekrar satışa açılması ve bağlı ödeme durumunun senkronize edilmesi.
  - Satın alma sonrası yazdırılabilir **Dijital Sinema Bileti** görünümü.

### ⚙️ Tam Kapsamlı Admin Paneli (`/admin`)
- **Canlı Analitik Dashboard:** Toplam hasılat, aktif/iptal/iade/rezerve bilet sayıları, Çarşamba vs Normal gün satış karşılaştırması, film ve sinema bazlı gişe performansı.
- **Film & Kadro Yönetimi:** `FILMLER` ile birlikte M:N ara tablolarının (`FILMTURLERI`, `FILMYONETMENLER`, `FILMOYUNCULAR.KarakterAdi`) tek ekrandan yönetimi.
- **Akıllı Seans Planlama:** `FILMLER.Sure` bilgisine göre **salon saat çakışma kontrolü** ve seçilen tarihin Çarşamba/Normal olmasına göre otomatik `FiyatID` eşleştirmesi.
- **Hızlı Çarşamba Kampanya Sihirbazı:** Seçilen sinemadaki tüm formatlara tek tıkla sabit Çarşamba fiyatı veya `%` indirim tanımlama.
- **İnteraktif Salon Koltuk Editörü & Toplu Koltuk Üretici:** Görsel harita üzerinden koltuk tipini (`Normal` / `Ikili` / `Engelli` / `Pasif`) değiştirme veya sıra × sütun bazlı toplu koltuk oluşturma.
- **Canlı SQL Server Durum Paneli:** Tüm 15 tablonun anlık kayıt sayıları, bağlantı yapılandırması ve tek tıkla `SinemaDB.sql` kurulumu.

---

## 🗄️ Veritabanı Mimarisi (`SinemaDB`)

Sistem, 3. Normal Form (3NF) ve yüksek veri bütünlüğü ilkelerine göre tasarlanmış **15 ilişkisel tablodan** oluşur:

| Modül | Tablolar |
| :--- | :--- |
| **Katalog & İçerik** | `FILMLER`, `TURLER`, `FILMTURLERI`, `OYUNCULAR`, `FILMOYUNCULAR`, `YONETMENLER`, `FILMYONETMENLER` |
| **Lokasyon & Kapasite** | `SINEMALAR`, `SALONLAR`, `KOLTUKLAR` |
| **Operasyon & Biletleme** | `SEANSLAR`, `BILETFIYATLARI`, `BILETLER` |
| **Kullanıcı & Finans** | `MUSTERILER`, `ODEMELER` |

### 🔑 Kritik Veritabanı Kuralları ve Güvenlik
- **Filtrelenmiş Unique Index (`UQ_BILETLER_AKTIF_SEANS_KOLTUK`):** `(SeansID, KoltukID)` benzersizliği yalnızca `BiletDurumu = N'Aktif'` olan biletler için uygulanır; böylece aynı koltuğa çifte satış (double booking) kesin olarak engellenirken iptal/iade edilen koltuklar yeniden satılabilir.
- **Koltuk Benzersizliği (`UQ_KOLTUKLAR_SALONID_SIRANO_KOLTUKNO`):** Aynı salonda aynı sıra ve koltuk numarasının tekrarlanması veritabanı düzeyinde engellenir.
- **Transaction Bütünlüğü:** Bilet kesme, ödeme bağlama ve iptal/iade işlemleri `Serializable` SQL Transaction ile yürütülür; hata durumunda `Rollback` yapılır.
- **Güvenlik:** Tüm SQL sorguları parametreli (`SqlCommand.Parameters`) olarak SQL Injection'a karşı korunur; müşteri parolaları (`MUSTERILER.SifreHash`) **SHA-256** ile özetlenir.

---

## 🛠️ Kullanılan Teknolojiler (Tech Stack)

- **Backend:** C#, ASP.NET Core (.NET 9 Minimal API)
- **Veritabanı & Veri Erişimi:** Microsoft SQL Server (T-SQL), ADO.NET (`Microsoft.Data.SqlClient`)
- **Frontend:** HTML5, CSS3 (Responsive Koyu Sinematik Tema & Animasyonlar), Vanilla JavaScript (ES6+), SVG
- **Versiyon Kontrolü:** Git & GitHub

---

## 📂 Proje Klasör Yapısı

```text
SinemaOtomasyon/
├── Database/
│   └── SinemaDB.sql              # 15 tablo, indeksler ve örnek veri scripti
├── Models/
│   └── ApiModels.cs              # Tüm DTO ve istek/yanıt modelleri
├── Services/
│   ├── DbConnectionManager.cs    # Otomatik SQL Server tespiti ve script çalıştırıcı
│   └── SinemaRepository.cs       # T-SQL sorguları, Çarşamba fiyat motoru ve iş kuralları
├── Endpoints/
│   ├── PublicEndpoints.cs        # Müşteri & gişe REST API uç noktaları
│   └── AdminEndpoints.cs         # Admin paneli CRUD & analitik uç noktaları
├── wwwroot/
│   ├── index.html                # Müşteri & gişe arayüzü
│   ├── admin.html                # Admin yönetim paneli
│   ├── css/styles.css            # Tasarım sistemi ve animasyonlar
│   ├── images/logo.svg           # Sinemasyon vektör logosu
│   └── js/                       # app.js, admin.js, posters.js
├── Properties/launchSettings.json
├── appsettings.json
├── Program.cs
└── SinemaOtomasyon.csproj
```

---

## 🚀 Kurulum ve Çalıştırma

### Gereksinimler
- [.NET 9 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)
- Microsoft SQL Server (`localhost`, `.\SQLEXPRESS` veya LocalDB)

### Adımlar
1. Projeyi klonlayın veya indirin:
   ```bash
   git clone https://github.com/efekandemirkan/Sinema-Otomasyonu.git
   cd Sinema-Otomasyonu
   ```
2. Veritabanını kurun:
   - `Database/SinemaDB.sql` dosyasını **SSMS** üzerinde çalıştırın *(veya uygulamayı başlattıktan sonra Admin Paneli → SQL Server & Tablolar ekranından tek tıkla kurun)*.
3. Uygulamayı başlatın:
   ```bash
   dotnet run
   ```
4. Tarayıcınızdan erişin:
   - **Müşteri & Gişe Ekranı:** `http://localhost:5021`
   - **Admin Paneli:** `http://localhost:5021/admin`
