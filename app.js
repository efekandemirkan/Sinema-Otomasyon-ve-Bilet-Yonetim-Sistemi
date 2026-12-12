// ============================================================================
// CINEVERSE PRO - Müşteri & Gişe Bilet Otomasyon Arayüzü
// ============================================================================

const App = (function () {
    const state = {
        dbStatus: null,
        turler: [],
        filmler: [],
        sinemalar: [],
        seanslar: [],
        fiyatlar: [],
        musteriler: [],
        selectedDate: '', // '' = Tüm Tarihler
        activeSeansDetay: null,
        selectedSeats: [], // [{ KoltukID, SiraNo, KoltukNo, KoltukTipi, BiletTipi }]
        customerTab: 'existing', // 'existing' | 'login' | 'new'
        loggedInCustomer: null,
        hemenOde: true,
        heroSlides: [],
        heroIndex: 0,
        heroTimer: null,
        heroPaused: false
    };

    const fmtTL = (val) => new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' }).format(Number(val || 0));

    function esc(str) {
        const d = document.createElement('div');
        d.textContent = str ?? '';
        return d.innerHTML;
    }

    function toast(msg, type = 'info') {
        const c = document.getElementById('toastContainer');
        const el = document.createElement('div');
        el.className = `toast ${type}`;
        el.textContent = msg;
        c.appendChild(el);
        setTimeout(() => el.remove(), 4200);
    }

    async function api(url, options = {}) {
        const res = await fetch(url, {
            headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
            ...options
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            throw new Error(data.Error || data.error || `İstek başarısız (${res.status})`);
        }
        return data;
    }

    function formatDateTR(isoDate) {
        if (!isoDate) return '-';
        const [y, m, d] = isoDate.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        return dt.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
    }

    // =========================================================================
    // BAŞLATMA VE VERİ YÜKLEME (CANLI SQL SORGULARI)
    // =========================================================================

    async function init() {
        await checkDbAndLoad();
    }

    async function checkDbAndLoad() {
        try {
            const status = await api('/api/db/status');
            state.dbStatus = status;
            renderDbStatusPill(status);

            const banner = document.getElementById('dbAlertBanner');
            if (!status.IsConnected || !status.DatabaseExists) {
                banner.style.display = 'block';
                document.getElementById('dbAlertMessage').textContent =
                    status.ErrorMessage || 'MS SQL Server bağlantısını kontrol ediniz.';
                return;
            }
            banner.style.display = 'none';
            await loadCatalogData();
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function loadCatalogData() {
        const [turler, filmler, sinemalar, seanslar, fiyatlar, musteriler] = await Promise.all([
            api('/api/turler'),
            api('/api/filmler'),
            api('/api/sinemalar'),
            api('/api/seanslar'),
            api('/api/fiyatlar'),
            api('/api/musteriler')
        ]);

        state.turler = turler;
        state.filmler = filmler;
        state.sinemalar = sinemalar;
        state.seanslar = seanslar;
        state.fiyatlar = fiyatlar;
        state.musteriler = musteriler;

        populateFilters();
        initHeroCarousel();
        renderDateStrip();
        renderMovies();
        renderTariffs();
    }

    // =========================================================================
    // PARİBU TARZI SÜRELİ YANA KAYDIRMALI HERO SLIDER (Avengers, Spiderman, Dune)
    // =========================================================================

    function initHeroCarousel() {
        const priorities = [/avengers/i, /spider-?\s*man/i, /dune/i];
        const picked = [];

        for (const rx of priorities) {
            const found = state.filmler.find(f => rx.test(f.FilmAdi || '') || rx.test(f.OrijinalAdi || ''));
            if (found && !picked.some(p => p.FilmID === found.FilmID)) {
                picked.push(found);
            }
        }
        // 3'ten az bulunursa kalan aktif filmlerden tamamla
        for (const f of state.filmler) {
            if (picked.length >= 3) break;
            if (!picked.some(p => p.FilmID === f.FilmID)) picked.push(f);
        }

        state.heroSlides = picked;
        if (state.heroIndex >= picked.length) state.heroIndex = 0;

        renderHeroCarousel();
        startHeroTimer();

        const el = document.getElementById('heroCarousel');
        if (el && !el.dataset.boundHover) {
            el.dataset.boundHover = '1';
            el.addEventListener('mouseenter', () => {
                state.heroPaused = true;
                el.classList.add('paused');
                clearInterval(state.heroTimer);
            });
            el.addEventListener('mouseleave', () => {
                state.heroPaused = false;
                el.classList.remove('paused');
                startHeroTimer();
            });
        }
    }

    function startHeroTimer() {
        clearInterval(state.heroTimer);
        if (state.heroSlides.length <= 1 || state.heroPaused) return;
        state.heroTimer = setInterval(() => {
            state.heroIndex = (state.heroIndex + 1) % state.heroSlides.length;
            renderHeroCarousel();
        }, 6000);
    }

    function heroGoTo(idx) {
        if (!state.heroSlides.length) return;
        state.heroIndex = ((idx % state.heroSlides.length) + state.heroSlides.length) % state.heroSlides.length;
        renderHeroCarousel();
        startHeroTimer();
    }

    function heroNext() {
        heroGoTo(state.heroIndex + 1);
    }

    function heroPrev() {
        heroGoTo(state.heroIndex - 1);
    }

    function getHeroBackdropSrc(film) {
        if (/avengers/i.test(film.FilmAdi || '') || /avengers/i.test(film.OrijinalAdi || '')) {
            return 'https://images.thedirect.com/media/article_full/avengerslogo.jpg';
        }
        return PosterEngine.getPosterSrc(film);
    }

    function renderHeroCarousel() {
        const container = document.getElementById('heroCarousel');
        if (!container || state.heroSlides.length === 0) return;

        const film = state.heroSlides[state.heroIndex];
        const bgSrc = getHeroBackdropSrc(film);
        const filmSessions = state.seanslar.filter(s => s.FilmID === film.FilmID);
        const formats = [...new Set(filmSessions.map(s => s.Format))];
        const isPreSale = film.VizyonTarihi && film.VizyonTarihi > new Date().toISOString().slice(0, 10);
        const pillText = isPreSale ? 'ÖN SATIŞTA' : 'VİZYONDA';
        const headline = isPreSale
            ? `‘${film.FilmAdi}’<br/>Biletleri Ön Satışta!`
            : `‘${film.FilmAdi}’<br/>Şimdi Sinemalarda!`;

        const posterCardsHtml = state.heroSlides.map((slide, idx) => {
            const pSrc = PosterEngine.getPosterSrc(slide);
            const pFallback = PosterEngine.generateSvgDataUri(slide);
            return `
                <div class="hc-poster-card ${idx === state.heroIndex ? 'active' : ''}"
                     onclick="App.heroGoTo(${idx})"
                     title="${esc(slide.FilmAdi)}">
                    <img src="${pSrc}" alt="${esc(slide.FilmAdi)}"
                         onerror="this.onerror=null; this.src='${pFallback}';" />
                </div>`;
        }).join('');

        container.innerHTML = `
            <div class="hc-backdrop" style="background-image:url('${bgSrc}');"></div>
            <div class="hc-overlay"></div>
            <div class="hc-content">
                <div class="hc-info">
                    <div class="hc-pill">
                        <span>${pillText}</span>
                        <span>•</span>
                        <span>${esc(film.YasSiniri || 'Genel')}</span>
                        <span>•</span>
                        <span>${film.Sure} DK</span>
                    </div>
                    <h1 class="hc-title">${headline}</h1>
                    <p class="hc-desc">${esc(film.Aciklama || 'Sinema salonlarında eşsiz görüntü ve ses deneyimiyle izleyicilerle buluşuyor.')}</p>
                    <div class="hc-actions">
                        <button class="hc-btn-buy" onclick="App.openFilmModal(${film.FilmID})">Hemen Bilet Al</button>
                        <button class="hc-btn-outline" onclick="App.openFilmModal(${film.FilmID})">İncele</button>
                    </div>
                    <div class="hc-formats">
                        ${(formats.length ? formats : ['IMAX', '4DX', '2D']).map(fmt => `<span class="hc-format-tag">${esc(fmt)}</span>`).join('')}
                    </div>
                </div>

                <div class="hc-right">
                    <div class="hc-poster-rail">${posterCardsHtml}</div>
                    <div class="hc-controls">
                        <button class="hc-nav-circle" onclick="App.heroPrev()" aria-label="Önceki Film">‹</button>
                        <span class="hc-counter">${state.heroIndex + 1} / ${state.heroSlides.length}</span>
                        <button class="hc-nav-circle" onclick="App.heroNext()" aria-label="Sonraki Film">›</button>
                    </div>
                </div>
            </div>
            <div class="hc-progress-track">
                <div class="hc-progress-bar"></div>
            </div>
        `;
    }

    async function refreshAll() {
        await checkDbAndLoad();
        if (document.getElementById('view-tickets').style.display !== 'none') {
            await searchTickets();
        }
        toast('SQL Server (SinemaDB) verileri anlık olarak yenilendi.', 'success');
    }

    function renderDbStatusPill(status) {
        const dot = document.getElementById('dbDot');
        const txt = document.getElementById('dbStatusText');
        if (status.IsConnected && status.DatabaseExists) {
            dot.className = 'status-dot online';
            const totalFilms = status.TableCounts?.FILMLER ?? 0;
            const totalTickets = status.TableCounts?.BILETLER ?? 0;
            txt.textContent = `${totalFilms} Film, ${totalTickets} Bilet`;
        } else if (status.IsConnected && !status.DatabaseExists) {
            dot.className = 'status-dot warn';
            txt.textContent = `SQL Bağlı (${status.ActiveServer}) • SinemaDB Yok`;
        } else {
            dot.className = 'status-dot offline';
            txt.textContent = `SQL Bağlantı Hatası`;
        }
    }

    // =========================================================================
    // GÖRÜNÜM GEÇİŞLERİ VE FİLTRELER
    // =========================================================================

    function switchView(viewName) {
        ['movies', 'tariffs', 'tickets'].forEach(v => {
            document.getElementById(`view-${v}`).style.display = (v === viewName) ? 'block' : 'none';
        });
        document.querySelectorAll('.nav-btn[data-view]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.view === viewName);
        });
        if (viewName === 'tickets') {
            searchTickets();
        }
    }

    function populateFilters() {
        const sinemaSel = document.getElementById('filterSinema');
        const tariffSinemaSel = document.getElementById('tariffSinemaFilter');
        const curSinema = sinemaSel.value;

        const sinemaOpts = `<option value="">Tüm Sinemalar (${state.sinemalar.length})</option>` +
            state.sinemalar.map(s =>
                `<option value="${s.SinemaID}">${esc(s.SinemaAdi)} (${esc(s.Il || '')}${s.CarsambaKampanyasiVarMi ? ' ★ Çarşamba İndirimi' : ''})</option>`
            ).join('');

        sinemaSel.innerHTML = sinemaOpts;
        tariffSinemaSel.innerHTML = sinemaOpts;
        sinemaSel.value = curSinema;

        const turSel = document.getElementById('filterTur');
        const curTur = turSel.value;
        turSel.innerHTML = `<option value="">Tüm Türler (${state.turler.length})</option>` +
            state.turler.map(t => `<option value="${t.TurID}">${esc(t.TurAdi)}</option>`).join('');
        turSel.value = curTur;

        const custSel = document.getElementById('ticketCustomerSelect');
        const curCust = custSel.value;
        custSel.innerHTML = `<option value="">Tüm Müşteriler (${state.musteriler.length})</option>` +
            state.musteriler.map(m => `<option value="${m.MusteriID}">${esc(m.Ad)} ${esc(m.Soyad)} (${esc(m.Email || m.Telefon || '#' + m.MusteriID)})</option>`).join('');
        custSel.value = curCust;
    }

    function renderDateStrip() {
        const strip = document.getElementById('dateStrip');
        const sinemaFilter = document.getElementById('filterSinema').value;

        const relevantSessions = sinemaFilter
            ? state.seanslar.filter(s => String(s.SinemaID) === sinemaFilter)
            : state.seanslar;

        const dateMap = new Map();
        for (const s of relevantSessions) {
            if (!dateMap.has(s.Tarih)) {
                dateMap.set(s.Tarih, { tarih: s.Tarih, gunAdi: s.GunAdi, carsambaMi: s.CarsambaMi, count: 0, indirimVar: false });
            }
            const entry = dateMap.get(s.Tarih);
            entry.count++;
            if (s.CarsambaIndirimiAktifMi) entry.indirimVar = true;
        }

        const dates = Array.from(dateMap.values()).sort((a, b) => new Date(a.tarih).getTime() - new Date(b.tarih).getTime());
        const years = new Set(dates.map(d => d.tarih.slice(0, 4)));
        const showYear = years.size > 1;

        let html = `
            <button class="date-pill ${state.selectedDate === '' ? 'active' : ''}" onclick="App.selectDate('')">
                <span class="dp-day">TÜM GÜNLER</span>
                <span class="dp-date">Tüm Seanslar (${relevantSessions.length})</span>
            </button>
            <button class="date-pill carsamba ${state.selectedDate === 'CARSAMBA_ONLY' ? 'active' : ''}" onclick="App.selectDate('CARSAMBA_ONLY')">
                <span class="dp-day">★ ÖZEL KAMPANYA</span>
                <span class="dp-date">Sadece Çarşambalar</span>
                <span class="dp-tag">Halk Günü Tarifesi</span>
            </button>`;

        for (const d of dates) {
            const [y, m, day] = d.tarih.split('-').map(Number);
            const shortDate = new Date(y, m - 1, day).toLocaleDateString('tr-TR',
                showYear ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
            html += `
                <button class="date-pill ${d.carsambaMi ? 'carsamba' : ''} ${state.selectedDate === d.tarih ? 'active' : ''}"
                        onclick="App.selectDate('${d.tarih}')">
                    <span class="dp-day">${esc(d.gunAdi.toUpperCase())}</span>
                    <span class="dp-date">${esc(shortDate)} (${d.count})</span>
                    ${d.carsambaMi ? `<span class="dp-tag">★ Çarşamba Günü</span>` : ''}
                </button>`;
        }

        strip.innerHTML = html;
    }

    function selectDate(dt) {
        state.selectedDate = dt;
        renderDateStrip();
        renderMovies();
    }

    function onFilterChange() {
        renderDateStrip();
        renderMovies();
    }

    function filterWednesdaySessions() {
        switchView('movies');
        state.selectedDate = 'CARSAMBA_ONLY';
        renderDateStrip();
        renderMovies();
        document.getElementById('filterSection').scrollIntoView({ behavior: 'smooth' });
        toast('Çarşamba Sinema Günü seansları filtrelendi!', 'success');
    }

    function resetFilters() {
        document.getElementById('searchFilm').value = '';
        document.getElementById('filterSinema').value = '';
        document.getElementById('filterTur').value = '';
        document.getElementById('filterFormat').value = '';
        state.selectedDate = '';
        renderDateStrip();
        renderMovies();
    }

    function getFilteredSessionsForFilm(filmId) {
        const sinemaId = document.getElementById('filterSinema').value;
        const format = document.getElementById('filterFormat').value;

        return state.seanslar.filter(s => {
            if (s.FilmID !== filmId) return false;
            if (sinemaId && String(s.SinemaID) !== sinemaId) return false;
            if (format && s.Format.toUpperCase() !== format.toUpperCase()) return false;
            if (state.selectedDate === 'CARSAMBA_ONLY' && !s.CarsambaMi) return false;
            if (state.selectedDate && state.selectedDate !== 'CARSAMBA_ONLY' && s.Tarih !== state.selectedDate) return false;
            return true;
        });
    }

    // =========================================================================
    // FİLM KARTLARI VE FİLM DETAY MODALI
    // =========================================================================

    function renderMovies() {
        const grid = document.getElementById('moviesGrid');
        const q = document.getElementById('searchFilm').value.trim().toLowerCase();
        const turId = document.getElementById('filterTur').value;
        const sinemaId = document.getElementById('filterSinema').value;
        const format = document.getElementById('filterFormat').value;
        const hasSessionFilter = Boolean(sinemaId || format || state.selectedDate);

        const filteredFilms = state.filmler.filter(f => {
            if (turId && !f.Turler.some(t => String(t.TurID) === turId)) return false;
            if (q) {
                const hay = [
                    f.FilmAdi, f.OrijinalAdi, f.Dil,
                    ...f.Yonetmenler.map(y => `${y.Ad} ${y.Soyad}`),
                    ...f.Oyuncular.map(o => `${o.Ad} ${o.Soyad} ${o.KarakterAdi || ''}`)
                ].join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            if (hasSessionFilter && getFilteredSessionsForFilm(f.FilmID).length === 0) return false;
            return true;
        });

        document.getElementById('moviesCountBadge').textContent = `${filteredFilms.length} Film`;

        if (filteredFilms.length === 0) {
            grid.innerHTML = `
                <div class="panel-card" style="grid-column: 1 / -1; text-align:center; padding:3rem;">
                    <h3 style="margin-bottom:0.5rem;">Seçilen kriterlere uygun film veya seans bulunamadı</h3>
                    <p style="color:var(--text-secondary); margin-bottom:1rem;">Filtreleri temizleyebilir veya Admin Panelinden yeni seans/film ekleyebilirsiniz.</p>
                    <button class="btn btn-primary btn-sm" onclick="App.resetFilters()">Filtreleri Temizle</button>
                </div>`;
            return;
        }

        grid.innerHTML = filteredFilms.map(f => {
            const sessions = getFilteredSessionsForFilm(f.FilmID);
            const fallbackUri = PosterEngine.generateSvgDataUri(f);
            const posterSrc = PosterEngine.getPosterSrc(f);
            const hasCarsamba = sessions.some(s => s.CarsambaIndirimiAktifMi);

            const previewChips = sessions.slice(0, 4).map(s => `
                <span class="time-chip ${s.CarsambaIndirimiAktifMi ? 'carsamba-chip' : ''}"
                      onclick="event.stopPropagation(); App.openBookingModal(${s.SeansID})"
                      title="${esc(s.SinemaAdi)} • ${esc(s.SalonAdi)} (${formatDateTR(s.Tarih)} ${s.GunAdi})">
                    ${esc(s.Saat)} <small style="opacity:0.8;">${esc(s.Format)}</small>
                    ${s.CarsambaIndirimiAktifMi ? '★' : ''}
                </span>
            `).join('');

            return `
                <article class="movie-card" onclick="App.openFilmModal(${f.FilmID})">
                    <div class="poster-wrap">
                        <img src="${posterSrc}" alt="${esc(f.FilmAdi)}"
                             onerror="this.onerror=null; this.src='${fallbackUri}';" />
                        <div class="poster-badges">
                            <span class="badge badge-gold">${esc(f.YasSiniri || 'Genel')}</span>
                            ${hasCarsamba ? `<span class="badge badge-emerald">★ Çarşamba İndirimi</span>` : ''}
                        </div>
                    </div>
                    <div class="movie-body">
                        <h3 class="movie-title">${esc(f.FilmAdi)}</h3>
                        ${f.OrijinalAdi && f.OrijinalAdi !== f.FilmAdi ? `<div class="movie-orig">${esc(f.OrijinalAdi)}</div>` : ''}
                        <div class="movie-meta">
                            <span>⏱️ ${f.Sure} dk</span>
                            <span>•</span>
                            <span>🌐 ${esc(f.Dil || 'Türkçe')}</span>
                        </div>
                        <div class="movie-genres">
                            ${f.Turler.map(t => `<span class="badge badge-muted">${esc(t.TurAdi)}</span>`).join('')}
                        </div>
                        <div class="movie-showtimes-preview">
                            ${previewChips || `<span style="font-size:0.78rem; color:var(--text-muted);">Detay ve seanslar için tıklayın</span>`}
                            ${sessions.length > 4 ? `<span class="badge badge-gold">+${sessions.length - 4} seans</span>` : ''}
                        </div>
                    </div>
                </article>`;
        }).join('');
    }

    function openFilmModal(filmId) {
        const f = state.filmler.find(x => x.FilmID === filmId);
        if (!f) return;

        document.getElementById('filmModalTitle').textContent = f.FilmAdi;
        const posterSrc = PosterEngine.getPosterSrc(f);
        const fallbackUri = PosterEngine.generateSvgDataUri(f);
        const sessions = getFilteredSessionsForFilm(f.FilmID);
        const allFilmSessions = sessions.length > 0 ? sessions : state.seanslar.filter(s => s.FilmID === f.FilmID);

        // Sinema ve Tarih bazlı grupla
        const byCinema = new Map();
        for (const s of allFilmSessions) {
            const key = `${s.SinemaID}|${s.SinemaAdi}|${s.Il || ''} / ${s.Ilce || ''}`;
            if (!byCinema.has(key)) byCinema.set(key, []);
            byCinema.get(key).push(s);
        }

        let sessionsHtml = '';
        if (byCinema.size === 0) {
            sessionsHtml = `<div class="panel-card" style="text-align:center; color:var(--text-secondary);">Bu film için henüz aktif seans tanımlanmamış.</div>`;
        } else {
            for (const [key, list] of byCinema.entries()) {
                const [, sinemaAdi, konum] = key.split('|');
                sessionsHtml += `
                    <div class="panel-card" style="margin-bottom:0.9rem;">
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem; flex-wrap:wrap; gap:0.5rem;">
                            <div>
                                <strong style="font-size:1rem;">📍 ${esc(sinemaAdi)}</strong>
                                <span style="font-size:0.8rem; color:var(--text-muted); margin-left:0.5rem;">${esc(konum)}</span>
                            </div>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:0.65rem;">
                            ${list.map(s => {
                                const bosKoltuk = Math.max(0, s.ToplamAktifKoltuk - s.DoluKoltukSayisi);
                                return `
                                    <button class="btn btn-ghost" style="flex-direction:column; align-items:flex-start; gap:0.2rem; padding:0.65rem 0.95rem; border-color:${s.CarsambaIndirimiAktifMi ? 'rgba(16,185,129,0.55)' : 'var(--border)'};"
                                            onclick="App.closeModal('filmModal'); App.openBookingModal(${s.SeansID})">
                                        <div style="display:flex; align-items:center; gap:0.45rem; width:100%; justify-content:space-between;">
                                            <strong style="font-size:1.02rem; color:var(--gold-light);">${esc(s.Saat)}</strong>
                                            <span class="badge ${s.Format === 'IMAX' || s.Format === '4DX' ? 'badge-cyan' : (s.Format === 'VIP' ? 'badge-violet' : 'badge-muted')}">${esc(s.Format)}</span>
                                        </div>
                                        <div style="font-size:0.76rem; color:var(--text-secondary);">
                                            ${formatDateTR(s.Tarih)} (${esc(s.GunAdi)}) • ${esc(s.SalonAdi)}
                                        </div>
                                        <div style="font-size:0.78rem; margin-top:0.15rem;">
                                            ${s.CarsambaIndirimiAktifMi && s.NormalTamFiyat
                                                ? `<span class="price-old">${fmtTL(s.NormalTamFiyat)}</span> <strong style="color:var(--emerald);">★ ${fmtTL(s.BaslangicFiyati)}</strong>`
                                                : `<strong style="color:var(--text-primary);">${fmtTL(s.BaslangicFiyati)}'den</strong>`}
                                            <span style="color:var(--text-muted); margin-left:0.35rem;">(${bosKoltuk} boş)</span>
                                        </div>
                                    </button>`;
                            }).join('')}
                        </div>
                    </div>`;
            }
        }

        document.getElementById('filmModalBody').innerHTML = `
            <div style="display:grid; grid-template-columns: 240px 1fr; gap:1.6rem; margin-bottom:1.5rem;" class="film-detail-top">
                <div class="poster-wrap" style="border-radius:12px; border:1px solid var(--border);">
                    <img src="${posterSrc}" alt="${esc(f.FilmAdi)}" onerror="this.onerror=null; this.src='${fallbackUri}';" />
                </div>
                <div>
                    <div style="display:flex; flex-wrap:wrap; gap:0.45rem; margin-bottom:0.75rem;">
                        <span class="badge badge-gold">Yaş Sınırı: ${esc(f.YasSiniri || 'Genel')}</span>
                        <span class="badge badge-cyan">Süre: ${f.Sure} Dakika</span>
                        <span class="badge badge-muted">Dil: ${esc(f.Dil || '-')}</span>
                        ${f.VizyonTarihi ? `<span class="badge badge-muted">Vizyon: ${formatDateTR(f.VizyonTarihi)}</span>` : ''}
                    </div>
                    ${f.OrijinalAdi ? `<p style="color:var(--text-muted); font-size:0.88rem; margin-bottom:0.6rem;">Orijinal Adı: <strong>${esc(f.OrijinalAdi)}</strong></p>` : ''}
                    <p style="color:var(--text-primary); margin-bottom:1rem; line-height:1.65;">${esc(f.Aciklama || 'Açıklama bulunmuyor.')}</p>

                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:0.85rem;">
                        <div class="panel-card" style="padding:0.85rem; margin:0;">
                            <div style="font-size:0.74rem; color:var(--text-secondary); font-weight:700; text-transform:uppercase;">🎬 Yönetmen (YONETMENLER)</div>
                            <div style="margin-top:0.25rem; font-weight:700;">
                                ${f.Yonetmenler.map(y => `${esc(y.Ad)} ${esc(y.Soyad)}${y.Uyruk ? ` <small style="color:var(--text-muted)">(${esc(y.Uyruk)})</small>` : ''}`).join(', ') || '-'}
                            </div>
                        </div>
                        <div class="panel-card" style="padding:0.85rem; margin:0;">
                            <div style="font-size:0.74rem; color:var(--text-secondary); font-weight:700; text-transform:uppercase;">🎭 Oyuncu Kadrosu (FILMOYUNCULAR)</div>
                            <div style="margin-top:0.25rem; font-size:0.86rem;">
                                ${f.Oyuncular.map(o => `<strong>${esc(o.Ad)} ${esc(o.Soyad)}</strong>${o.KarakterAdi ? ` <span style="color:var(--gold-light);">(${esc(o.KarakterAdi)})</span>` : ''}`).join(' • ') || '-'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <h4 style="font-size:1.1rem; margin-bottom:0.85rem;">🎟️ Seans Seçin ve Koltuk Haritasını Açın (${allFilmSessions.length} Aktif Seans)</h4>
            ${sessionsHtml}
        `;

        openModal('filmModal');
    }

    // =========================================================================
    // 3D SALON KOLTUK HARİTASI & BİLET KESME (ÇARŞAMBA + NORMAL FİYAT MOTORU)
    // =========================================================================

    async function openBookingModal(seansId) {
        try {
            const detay = await api(`/api/seanslar/${seansId}`);
            state.activeSeansDetay = detay;
            state.selectedSeats = [];
            state.hemenOde = true;

            const s = detay.Seans;
            document.getElementById('bookingModalTitle').innerHTML =
                `🎬 ${esc(s.FilmAdi)} <span class="badge badge-cyan" style="margin-left:0.4rem;">${esc(s.Format)}</span>` +
                (s.CarsambaIndirimiAktifMi ? ` <span class="badge badge-emerald">★ Çarşamba Sinema Günü</span>` : '');

            document.getElementById('bookingModalSub').innerHTML =
                `📍 ${esc(s.SinemaAdi)} — <strong>${esc(s.SalonAdi)}</strong> • 📅 ${formatDateTR(s.Tarih)} (${esc(s.GunAdi)}) Saat <strong>${esc(s.Saat)}</strong> • 🌐 ${esc(s.Dil || 'Türkçe')} • Yaş Sınırı: <strong>${esc(s.YasSiniri || 'Genel')}</strong>`;

            renderBookingWorkspace();
            openModal('bookingModal');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function renderBookingWorkspace() {
        const { Seans: s, Koltuklar: koltuklar, FiyatSecenekleri: fiyatlar } = state.activeSeansDetay;

        // Koltukları sıra numarasına (A, B, C...) göre grupla
        const rowsMap = new Map();
        for (const k of koltuklar) {
            if (!rowsMap.has(k.SiraNo)) rowsMap.set(k.SiraNo, []);
            rowsMap.get(k.SiraNo).push(k);
        }

        let seatRowsHtml = '';
        for (const [siraNo, seats] of rowsMap.entries()) {
            const buttons = seats.map(k => {
                const isSelected = state.selectedSeats.some(x => x.KoltukID === k.KoltukID);
                let cls = `seat-btn type-${k.KoltukTipi}`;
                if (!k.AktifMi) cls += ' inactive';
                else if (k.DoluMu) cls += ' occupied';
                else if (isSelected) cls += ' selected';

                const disabled = (!k.AktifMi || k.DoluMu) ? 'disabled' : '';
                const label = k.KoltukTipi === 'Engelli' ? `♿${k.KoltukNo}` : (k.KoltukTipi === 'Ikili' ? `♥${k.KoltukNo}` : k.KoltukNo);
                const tipAciklama = !k.AktifMi
                    ? `${siraNo}${k.KoltukNo} (Kullanım Dışı)`
                    : k.DoluMu
                        ? `${siraNo}${k.KoltukNo} - DOLU (${k.SatilanBiletTipi || 'Satıldı'})`
                        : `${siraNo}${k.KoltukNo} (${k.KoltukTipi} Koltuk)`;

                return `<button class="${cls}" ${disabled} title="${esc(tipAciklama)}" onclick="App.toggleSeat(${k.KoltukID})">${esc(label)}</button>`;
            }).join('');

            seatRowsHtml += `
                <div class="seat-row">
                    <span class="row-label">${esc(siraNo)}</span>
                    ${buttons}
                    <span class="row-label">${esc(siraNo)}</span>
                </div>`;
        }

        const carsambaBanner = s.CarsambaIndirimiAktifMi ? `
            <div style="background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.45); border-radius:12px; padding:0.75rem 0.95rem; font-size:0.83rem;">
                <strong style="color:#34d399;">★ Çarşamba Halk Günü Tarifesi Aktif!</strong>
                <div style="color:#cbd5e1; margin-top:0.2rem;">
                    Bu seansta <code>GunTipi = 'Carsamba'</code> kuralı gereği bilet fiyatları otomatik indirimlidir
                    ${s.NormalTamFiyat ? `(Normal Tam: <span class="price-old">${fmtTL(s.NormalTamFiyat)}</span> → <strong>${fmtTL(s.BaslangicFiyati)}</strong>)` : ''}.
                </div>
            </div>` : '';

        const tarifelerBilgi = fiyatlar.map(f =>
            `<span class="badge ${f.GunTipi === 'Carsamba' ? 'badge-emerald' : 'badge-gold'}">${esc(f.BiletTipi)}: ${fmtTL(f.Fiyat)}</span>`
        ).join(' ');

        document.getElementById('bookingModalBody').innerHTML = `
            <div class="booking-modal-grid">
                <div class="hall-stage">
                    <div class="screen-container">
                        <div class="screen-arc"></div>
                        <div class="screen-label">SİNEMA PERDESİ (${esc(s.SalonAdi)} • ${esc(s.Format)})</div>
                    </div>

                    <div class="seat-rows">
                        ${seatRowsHtml || '<p style="color:var(--text-muted)">Bu salonda tanımlı koltuk bulunmuyor.</p>'}
                    </div>

                    <div class="seat-legend">
                        <span class="legend-item"><span class="legend-swatch" style="background:#1e263d;"></span> Boş (Normal)</span>
                        <span class="legend-item"><span class="legend-swatch" style="background:rgba(139,92,246,0.35); border-color:#a78bfa;"></span> ♥ İkili / VIP</span>
                        <span class="legend-item"><span class="legend-swatch" style="background:rgba(59,130,246,0.35); border-color:#60a5fa;"></span> ♿ Engelli Koltuğu</span>
                        <span class="legend-item"><span class="legend-swatch" style="background:linear-gradient(135deg,var(--gold),#ea580c);"></span> Seçiminiz</span>
                        <span class="legend-item"><span class="legend-swatch" style="background:rgba(225,29,72,0.35); border-color:#fb7185;"></span> Dolu (Aktif Bilet)</span>
                    </div>
                </div>

                <div class="checkout-panel" id="checkoutPanel">
                    ${carsambaBanner}
                    <div>
                        <div style="font-size:0.75rem; color:var(--text-secondary); font-weight:700; text-transform:uppercase; margin-bottom:0.35rem;">Geçerli Seans Tarifesi</div>
                        <div style="display:flex; flex-wrap:wrap; gap:0.35rem;">${tarifelerBilgi}</div>
                    </div>

                    <div id="selectedSeatsContainer"></div>

                    <hr style="border:none; border-top:1px solid var(--border);" />

                    <!-- MÜŞTERİ BİLGİSİ SEÇİMİ -->
                    <div>
                        <div style="font-size:0.75rem; color:var(--text-secondary); font-weight:700; text-transform:uppercase; margin-bottom:0.4rem;">Müşteri Seçimi (MUSTERILER)</div>
                        <div class="tab-switcher">
                            <button type="button" class="${state.customerTab === 'existing' ? 'active' : ''}" onclick="App.setCustomerTab('existing')">Kayıtlı Müşteri</button>
                            <button type="button" class="${state.customerTab === 'login' ? 'active' : ''}" onclick="App.setCustomerTab('login')">Üye Girişi</button>
                            <button type="button" class="${state.customerTab === 'new' ? 'active' : ''}" onclick="App.setCustomerTab('new')">Yeni Müşteri</button>
                        </div>
                        <div id="customerFormArea" style="margin-top:0.7rem;"></div>
                    </div>

                    <!-- ÖDEME YÖNTEMİ SEÇİMİ -->
                    <div>
                        <div style="font-size:0.75rem; color:var(--text-secondary); font-weight:700; text-transform:uppercase; margin-bottom:0.4rem;">Ödeme Durumu (ODEMELER)</div>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.45rem; margin-bottom:0.6rem;">
                            <button type="button" class="btn btn-sm ${state.hemenOde ? 'btn-primary' : 'btn-ghost'}" id="payNowBtn" onclick="App.setPayMode(true)">💳 Hemen Öde</button>
                            <button type="button" class="btn btn-sm ${!state.hemenOde ? 'btn-primary' : 'btn-ghost'}" id="payLaterBtn" onclick="App.setPayMode(false)" title="OdemeID NULL olarak rezerve eder">🕒 Sonradan Öde</button>
                        </div>
                        <div id="paymentMethodWrap">
                            <select id="checkoutOdemeYontemi" class="select">
                                <option value="Kredi Kartı">💳 Kredi Kartı</option>
                                <option value="Banka Kartı">🏦 Banka Kartı</option>
                                <option value="Nakit">💵 Nakit (Gişe)</option>
                                <option value="Banka Havalesi">📲 Banka Havalesi / EFT</option>
                            </select>
                        </div>
                    </div>

                    <div id="checkoutSummaryBox"></div>
                </div>
            </div>
        `;

        renderSelectedSeatsList();
        renderCustomerFormArea();
        setPayMode(state.hemenOde);
    }

    function toggleSeat(koltukId) {
        const { Koltuklar: koltuklar, FiyatSecenekleri: fiyatlar } = state.activeSeansDetay;
        const seat = koltuklar.find(k => k.KoltukID === koltukId);
        if (!seat || seat.DoluMu || !seat.AktifMi) return;

        const existingIdx = state.selectedSeats.findIndex(x => x.KoltukID === koltukId);
        if (existingIdx >= 0) {
            state.selectedSeats.splice(existingIdx, 1);
        } else {
            if (seat.KoltukTipi === 'Engelli') {
                toast(`${seat.SiraNo}${seat.KoltukNo} numaralı koltuk Engelli öncelikli koltuktur.`, 'info');
            }
            const defaultType = fiyatlar[0]?.BiletTipi || 'Tam';
            state.selectedSeats.push({
                KoltukID: seat.KoltukID,
                SiraNo: seat.SiraNo,
                KoltukNo: seat.KoltukNo,
                KoltukTipi: seat.KoltukTipi,
                BiletTipi: defaultType
            });
        }

        // Sadece buton sınıflarını ve özeti güncelle (form verileri kaybolmasın)
        document.querySelectorAll('#bookingModalBody .seat-btn').forEach(btn => {
            const onclickAttr = btn.getAttribute('onclick') || '';
            const m = onclickAttr.match(/toggleSeat\((\d+)\)/);
            if (m) {
                const kid = Number(m[1]);
                btn.classList.toggle('selected', state.selectedSeats.some(x => x.KoltukID === kid));
            }
        });

        renderSelectedSeatsList();
    }

    function changeSeatTicketType(koltukId, yeniTip) {
        const item = state.selectedSeats.find(x => x.KoltukID === koltukId);
        if (item) {
            item.BiletTipi = yeniTip;
            renderSelectedSeatsList();
        }
    }

    function renderSelectedSeatsList() {
        const container = document.getElementById('selectedSeatsContainer');
        const summaryBox = document.getElementById('checkoutSummaryBox');
        const { FiyatSecenekleri: fiyatlar } = state.activeSeansDetay;

        if (state.selectedSeats.length === 0) {
            container.innerHTML = `
                <div style="text-align:center; padding:1rem; background:var(--bg-surface); border:1px dashed var(--border); border-radius:10px; color:var(--text-muted); font-size:0.85rem;">
                    Sol taraftaki salon planından koltuk seçiniz.
                </div>`;
            summaryBox.innerHTML = `<button class="btn btn-primary" style="width:100%;" disabled>Koltuk Seçiniz</button>`;
            return;
        }

        let toplamTutar = 0;
        let toplamIndirim = 0;

        const itemsHtml = state.selectedSeats.map(sel => {
            const matched = fiyatlar.find(f => f.BiletTipi === sel.BiletTipi) || fiyatlar[0];
            const fiyat = matched ? matched.Fiyat : 0;
            const indirim = matched ? matched.IndirimTutari : 0;
            toplamTutar += fiyat;
            toplamIndirim += indirim;

            const selectHtml = fiyatlar.length > 1
                ? `<select class="select" style="width:auto; padding:0.28rem 0.55rem; font-size:0.8rem;" onchange="App.changeSeatTicketType(${sel.KoltukID}, this.value)">
                    ${fiyatlar.map(f => `<option value="${esc(f.BiletTipi)}" ${f.BiletTipi === sel.BiletTipi ? 'selected' : ''}>${esc(f.BiletTipi)} (${fmtTL(f.Fiyat)})</option>`).join('')}
                   </select>`
                : `<span class="badge badge-emerald">${esc(matched.BiletTipi)} (${fmtTL(fiyat)})</span>`;

            return `
                <div class="selected-seat-item">
                    <div>
                        <strong style="color:var(--gold-light);">Koltuk ${esc(sel.SiraNo)}${esc(sel.KoltukNo)}</strong>
                        <span style="font-size:0.74rem; color:var(--text-muted); margin-left:0.35rem;">(${esc(sel.KoltukTipi)})</span>
                    </div>
                    <div style="display:flex; align-items:center; gap:0.45rem;">
                        ${selectHtml}
                        <button type="button" class="btn btn-ghost btn-sm" style="padding:0.2rem 0.5rem;" onclick="App.toggleSeat(${sel.KoltukID})">✕</button>
                    </div>
                </div>`;
        }).join('');

        container.innerHTML = `<div style="display:flex; flex-direction:column; gap:0.45rem; max-height:210px; overflow-y:auto;">${itemsHtml}</div>`;

        summaryBox.innerHTML = `
            <div style="background:var(--bg-surface); border:1px solid var(--border); border-radius:12px; padding:0.85rem 1rem; margin-bottom:0.75rem;">
                <div style="display:flex; justify-content:space-between; font-size:0.84rem; color:var(--text-secondary);">
                    <span>Seçilen Koltuk Adedi</span>
                    <strong>${state.selectedSeats.length} Adet</strong>
                </div>
                ${toplamIndirim > 0 ? `
                <div style="display:flex; justify-content:space-between; font-size:0.84rem; color:var(--emerald); margin-top:0.25rem;">
                    <span>Kazancınız (İndirim)</span>
                    <strong>-${fmtTL(toplamIndirim)}</strong>
                </div>` : ''}
                <div style="display:flex; justify-content:space-between; align-items:baseline; margin-top:0.45rem; padding-top:0.45rem; border-top:1px solid var(--border);">
                    <span style="font-weight:700;">Toplam Tutar</span>
                    <strong style="font-size:1.35rem; color:var(--gold-light);">${fmtTL(toplamTutar)}</strong>
                </div>
            </div>
            <button type="button" class="btn btn-primary" style="width:100%; font-size:0.98rem;" onclick="App.completePurchase()">
                ${state.hemenOde ? `🎟️ Ödemeyi Tamamla & Bilet Kes (${fmtTL(toplamTutar)})` : `🕒 Koltukları Rezerve Et (${state.selectedSeats.length} Bilet)`}
            </button>
        `;
    }

    function setCustomerTab(tab) {
        state.customerTab = tab;
        document.querySelectorAll('#checkoutPanel .tab-switcher button').forEach((b, idx) => {
            const key = ['existing', 'login', 'new'][idx];
            b.classList.toggle('active', key === tab);
        });
        renderCustomerFormArea();
    }

    function renderCustomerFormArea() {
        const area = document.getElementById('customerFormArea');
        if (!area) return;

        if (state.customerTab === 'existing') {
            area.innerHTML = `
                <select id="checkoutMusteriSelect" class="select">
                    ${state.musteriler.map(m => `<option value="${m.MusteriID}">${esc(m.Ad)} ${esc(m.Soyad)} — ${esc(m.Email || m.Telefon || '')}</option>`).join('')}
                </select>`;
        } else if (state.customerTab === 'login') {
            if (state.loggedInCustomer) {
                area.innerHTML = `
                    <div style="padding:0.65rem 0.85rem; background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.4); border-radius:10px; display:flex; justify-content:space-between; align-items:center;">
                        <div>
                            <div style="font-size:0.75rem; color:#34d399;">Giriş Yapıldı</div>
                            <strong>${esc(state.loggedInCustomer.Ad)} ${esc(state.loggedInCustomer.Soyad)}</strong>
                        </div>
                        <button type="button" class="btn btn-ghost btn-sm" onclick="App.logoutCustomer()">Çıkış</button>
                    </div>`;
            } else {
                area.innerHTML = `
                    <div style="display:flex; flex-direction:column; gap:0.5rem;">
                        <input type="email" id="loginEmail" class="input" placeholder="E-posta (Örn: ahmet.yilmaz@email.com)" />
                        <div style="display:flex; gap:0.45rem;">
                            <input type="password" id="loginPass" class="input" placeholder="Şifre (Örnek: admin)" />
                            <button type="button" class="btn btn-emerald btn-sm" onclick="App.loginCustomer()">Doğrula</button>
                        </div>
                    </div>`;
            }
        } else {
            area.innerHTML = `
                <div style="display:flex; flex-direction:column; gap:0.5rem;">
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.45rem;">
                        <input type="text" id="newCustAd" class="input" placeholder="Ad *" />
                        <input type="text" id="newCustSoyad" class="input" placeholder="Soyad *" />
                    </div>
                    <input type="email" id="newCustEmail" class="input" placeholder="E-posta Adresi" />
                    <input type="tel" id="newCustTel" class="input" placeholder="Telefon (05XX...)" />
                </div>`;
        }
    }

    async function loginCustomer() {
        try {
            const email = document.getElementById('loginEmail').value.trim();
            const pass = document.getElementById('loginPass').value;
            const musteri = await api('/api/musteriler/giris', {
                method: 'POST',
                body: JSON.stringify({ Email: email, Sifre: pass })
            });
            state.loggedInCustomer = musteri;
            renderCustomerFormArea();
            toast(`Hoş geldiniz, ${musteri.Ad} ${musteri.Soyad}!`, 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function logoutCustomer() {
        state.loggedInCustomer = null;
        renderCustomerFormArea();
    }

    function setPayMode(hemenOde) {
        state.hemenOde = hemenOde;
        document.getElementById('payNowBtn')?.classList.toggle('btn-primary', hemenOde);
        document.getElementById('payNowBtn')?.classList.toggle('btn-ghost', !hemenOde);
        document.getElementById('payLaterBtn')?.classList.toggle('btn-primary', !hemenOde);
        document.getElementById('payLaterBtn')?.classList.toggle('btn-ghost', hemenOde);
        const wrap = document.getElementById('paymentMethodWrap');
        if (wrap) wrap.style.display = hemenOde ? 'block' : 'none';
        renderSelectedSeatsList();
    }

    async function completePurchase() {
        try {
            let musteriId = null;
            let yeniMusteri = null;

            if (state.customerTab === 'existing') {
                musteriId = Number(document.getElementById('checkoutMusteriSelect').value);
            } else if (state.customerTab === 'login') {
                if (!state.loggedInCustomer) {
                    toast('Lütfen önce üye girişini doğrulayın veya başka bir müşteri sekmesi seçin.', 'error');
                    return;
                }
                musteriId = state.loggedInCustomer.MusteriID;
            } else {
                const ad = document.getElementById('newCustAd').value.trim();
                const soyad = document.getElementById('newCustSoyad').value.trim();
                if (!ad || !soyad) {
                    toast('Yeni müşteri için Ad ve Soyad alanları zorunludur.', 'error');
                    return;
                }
                yeniMusteri = {
                    Ad: ad,
                    Soyad: soyad,
                    Email: document.getElementById('newCustEmail').value.trim() || null,
                    Telefon: document.getElementById('newCustTel').value.trim() || null,
                    Sifre: null,
                    AktifMi: true
                };
            }

            const payload = {
                SeansID: state.activeSeansDetay.Seans.SeansID,
                MusteriID: musteriId,
                YeniMusteri: yeniMusteri,
                Koltuklar: state.selectedSeats.map(s => ({ KoltukID: s.KoltukID, BiletTipi: s.BiletTipi })),
                HemenOde: state.hemenOde,
                OdemeYontemi: state.hemenOde ? document.getElementById('checkoutOdemeYontemi').value : null,
                Aciklama: null
            };

            const kesilenBiletler = await api('/api/biletler/satin-al', {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            closeModal('bookingModal');
            await checkDbAndLoad();
            showReceiptModal(kesilenBiletler);
            toast(`${kesilenBiletler.length} adet bilet başarıyla oluşturuldu!`, 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function showReceiptModal(biletler) {
        const stubs = biletler.map(b => renderTicketStubHtml(b, false)).join('');
        document.getElementById('receiptModalBody').innerHTML = `
            <p style="color:var(--text-secondary); font-size:0.9rem; margin-bottom:1rem;">
                Biletleriniz <code>BILETLER</code> ${biletler[0]?.OdemeID ? 've <code>ODEMELER</code> ' : ''}tablosuna kaydedildi:
            </p>
            ${stubs}
            <div style="display:flex; justify-content:flex-end; gap:0.65rem; margin-top:1rem;">
                <button class="btn btn-ghost" onclick="window.print()">🖨️ Yazdır</button>
                <button class="btn btn-primary" onclick="App.closeModal('receiptModal'); App.switchView('tickets');">🎟️ Biletlerim Ekranına Git</button>
            </div>
        `;
        openModal('receiptModal');
    }

    // =========================================================================
    // GÖRÜNÜM 2: SİNEMA BAZLI FİYAT TARİFELERİ & ÇARŞAMBA KARŞILAŞTIRMASI
    // =========================================================================

    function renderTariffs() {
        const container = document.getElementById('tariffsContainer');
        const sinemaId = document.getElementById('tariffSinemaFilter').value;

        const targetCinemas = sinemaId
            ? state.sinemalar.filter(s => String(s.SinemaID) === sinemaId)
            : state.sinemalar;

        container.innerHTML = targetCinemas.map(sinema => {
            const rows = state.fiyatlar.filter(f => f.SinemaID === sinema.SinemaID);
            const formats = [...new Set(rows.map(r => r.Format))];

            const tableRows = formats.map(fmt => {
                const tam = rows.find(r => r.Format === fmt && r.GunTipi === 'Normal' && r.BiletTipi === 'Tam');
                const ogr = rows.find(r => r.Format === fmt && r.GunTipi === 'Normal' && r.BiletTipi === 'Ogrenci');
                const cars = rows.find(r => r.Format === fmt && r.GunTipi === 'Carsamba');

                return `
                    <tr>
                        <td><span class="badge badge-cyan">${esc(fmt)}</span></td>
                        <td><strong>${tam ? fmtTL(tam.Fiyat) : '-'}</strong></td>
                        <td><strong>${ogr ? fmtTL(ogr.Fiyat) : '-'}</strong></td>
                        <td>
                            ${cars
                                ? `<span class="badge badge-emerald" style="font-size:0.85rem;">★ ${fmtTL(cars.Fiyat)} (${esc(cars.BiletTipi)})</span>`
                                : `<span style="color:var(--text-muted); font-size:0.82rem;">Standart Normal Gün Tarifesi Geçerli</span>`}
                        </td>
                        <td style="color:var(--text-muted); font-size:0.8rem;">
                            ${tam ? formatDateTR(tam.BaslangicTarihi) : (cars ? formatDateTR(cars.BaslangicTarihi) : '-')}
                        </td>
                    </tr>`;
            }).join('');

            return `
                <div class="panel-card">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.9rem; flex-wrap:wrap; gap:0.5rem;">
                        <div>
                            <h3 style="font-size:1.12rem;">🏢 ${esc(sinema.SinemaAdi)}</h3>
                            <div style="font-size:0.82rem; color:var(--text-secondary);">
                                ${esc(sinema.Sirket || '')} • ${esc(sinema.Adres || '')} (${esc(sinema.Il || '')} / ${esc(sinema.Ilce || '')})
                            </div>
                        </div>
                        ${sinema.CarsambaKampanyasiVarMi
                            ? `<span class="badge badge-emerald">★ Çarşamba Sinema Günü Kampanyası Aktif</span>`
                            : `<span class="badge badge-muted">Çarşamba Özel Tarifesi Tanımlı Değil</span>`}
                    </div>
                    <div class="table-wrap">
                        <table class="data-table">
                            <thead>
                                <tr>
                                    <th>Salon Formatı</th>
                                    <th>Normal Gün — Tam</th>
                                    <th>Normal Gün — Öğrenci</th>
                                    <th>★ Çarşamba Halk Günü Tarifesi</th>
                                    <th>Geçerlilik Başlangıcı</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tableRows || `<tr><td colspan="5" style="color:var(--text-muted);">Tanımlı tarife bulunmuyor.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </div>`;
        }).join('');
    }

    // =========================================================================
    // GÖRÜNÜM 3: BİLET SORGULAMA, İPTAL, İADE VE SONRADAN ÖDEME BAĞLAMA
    // =========================================================================

    async function searchTickets() {
        try {
            const musteriId = document.getElementById('ticketCustomerSelect').value;
            const arama = document.getElementById('ticketSearchInput').value.trim();
            const durum = document.getElementById('ticketStatusSelect').value;

            const params = new URLSearchParams();
            if (musteriId) params.set('musteriId', musteriId);
            if (arama) params.set('arama', arama);
            if (durum) params.set('durum', durum);

            const biletler = await api(`/api/biletler/sorgula?${params.toString()}`);
            const container = document.getElementById('ticketsResultContainer');

            if (biletler.length === 0) {
                container.innerHTML = `<div class="panel-card" style="text-align:center; padding:2.5rem; color:var(--text-secondary);">Arama kriterlerinize uygun bilet kaydı bulunamadı.</div>`;
                return;
            }

            container.innerHTML = biletler.map(b => renderTicketStubHtml(b, true)).join('');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function renderTicketStubHtml(b, showActions = true) {
        const durumBadge = b.BiletDurumu === 'Aktif'
            ? `<span class="badge badge-emerald">Aktif Bilet</span>`
            : b.BiletDurumu === 'Iptal'
                ? `<span class="badge badge-crimson">İptal Edildi</span>`
                : `<span class="badge badge-gold">Ücret İadesi Yapıldı</span>`;

        const odemeBilgi = b.OdemeID
            ? `<span class="badge badge-muted">💳 ${esc(b.OdemeYontemi)} • ${esc(b.IslemNo || '#' + b.OdemeID)} (${esc(b.OdemeDurumu)})</span>`
            : `<span class="badge badge-gold">🕒 Ödeme Bekliyor (Rezerve)</span>`;

        const actionsHtml = (showActions && b.BiletDurumu === 'Aktif') ? `
            <div style="display:flex; flex-wrap:wrap; gap:0.5rem; margin-top:0.85rem; padding-top:0.75rem; border-top:1px solid var(--border);">
                ${!b.OdemeID ? `<button class="btn btn-emerald btn-sm" onclick="App.payReservedTicket(${b.BiletID})">💳 Şimdi Ödeme Bağla</button>` : ''}
                <button class="btn btn-ghost btn-sm" onclick="App.changeTicketStatus(${b.BiletID}, 'Iade')">↩️ İade Et (Iade)</button>
                <button class="btn btn-crimson btn-sm" onclick="App.changeTicketStatus(${b.BiletID}, 'Iptal')">✕ Bileti İptal Et (Iptal)</button>
            </div>` : '';

        return `
            <div class="ticket-stub" style="${b.BiletDurumu !== 'Aktif' ? 'opacity:0.72; border-color:var(--border);' : ''}">
                <div class="ticket-stub-main">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.45rem;">
                        <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap;">
                            ${durumBadge}
                            <span class="badge badge-cyan">${esc(b.Format)}</span>
                            <span class="badge badge-violet">${esc(b.BiletTipi)}</span>
                            ${b.CarsambaSeansiMi ? `<span class="badge badge-emerald">★ Çarşamba Seansı</span>` : ''}
                        </div>
                        <span style="font-size:0.78rem; color:var(--text-muted);">Bilet #${b.BiletID} • ${esc(b.SatinAlmaTarihi)}</span>
                    </div>

                    <h3 style="font-size:1.15rem; margin-bottom:0.25rem;">🎬 ${esc(b.FilmAdi)}</h3>
                    <div style="font-size:0.86rem; color:var(--text-secondary); margin-bottom:0.55rem;">
                        📍 ${esc(b.SinemaAdi)} — <strong>${esc(b.SalonAdi)}</strong> • 📅 ${formatDateTR(b.Tarih)} Saat <strong>${esc(b.Saat)}</strong>
                    </div>

                    <div style="display:flex; flex-wrap:wrap; gap:0.6rem; align-items:center; font-size:0.84rem;">
                        <span>👤 <strong>${esc(b.MusteriAdSoyad)}</strong> ${b.MusteriEmail ? `(${esc(b.MusteriEmail)})` : ''}</span>
                        ${odemeBilgi}
                    </div>
                    ${actionsHtml}
                </div>

                <div class="ticket-stub-side">
                    <div style="font-size:0.7rem; color:var(--text-secondary); text-transform:uppercase; letter-spacing:1px;">KOLTUK</div>
                    <div style="font-size:1.65rem; font-weight:900; color:var(--gold-light); line-height:1.1; margin:0.2rem 0;">
                        ${esc(b.SiraNo)}${esc(b.KoltukNo)}
                    </div>
                    <div style="font-size:0.72rem; color:var(--text-muted); margin-bottom:0.5rem;">${esc(b.KoltukTipi)}</div>
                    <div style="font-size:1.05rem; font-weight:800; color:#fff;">${fmtTL(b.UygulananFiyat)}</div>
                </div>
            </div>`;
    }

    async function changeTicketStatus(biletId, yeniDurum) {
        const label = yeniDurum === 'Iptal' ? 'iptal etmek' : 'iade etmek';
        if (!confirm(`#${biletId} numaralı bileti ${label} istediğinize emin misiniz? Koltuk anında tekrar satışa açılacaktır.`)) return;

        try {
            await api(`/api/biletler/${biletId}/durum`, {
                method: 'POST',
                body: JSON.stringify({ YeniDurum: yeniDurum })
            });
            toast(`Bilet #${biletId} durumu '${yeniDurum}' olarak güncellendi ve koltuk boşa çıkarıldı.`, 'success');
            await checkDbAndLoad();
            await searchTickets();
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function payReservedTicket(biletId) {
        const yontem = prompt('Ödeme yöntemini giriniz (Kredi Kartı, Banka Kartı, Nakit):', 'Kredi Kartı');
        if (!yontem) return;
        try {
            const odeme = await api('/api/biletler/odeme-tamamla', {
                method: 'POST',
                body: JSON.stringify({ BiletIDs: [biletId], OdemeYontemi: yontem, Aciklama: null })
            });
            toast(`Ödeme tamamlandı! İşlem No: ${odeme.IslemNo}`, 'success');
            await searchTickets();
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    // =========================================================================
    // VERİTABANI BAĞLANTI & KURULUM MODALI
    // =========================================================================

    async function openDbModal() {
        const s = await api('/api/db/status');
        state.dbStatus = s;
        renderDbStatusPill(s);

        const countRows = Object.entries(s.TableCounts || {}).map(([tbl, cnt]) =>
            `<div style="display:flex; justify-content:space-between; padding:0.35rem 0.6rem; background:var(--bg-card); border-radius:7px; font-size:0.8rem;">
                <code>${esc(tbl)}</code><strong>${cnt} kayıt</strong>
             </div>`
        ).join('');

        document.getElementById('dbModalBody').innerHTML = `
            <div class="panel-card" style="margin-bottom:1rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
                    <strong>Aktif SQL Sunucusu: <code>${esc(s.ActiveServer)}</code></strong>
                    <span class="badge ${s.IsConnected && s.DatabaseExists ? 'badge-emerald' : 'badge-crimson'}">
                        ${s.IsConnected && s.DatabaseExists ? 'SinemaDB Hazır & Bağlı' : 'Kurulum / Bağlantı Gerekli'}
                    </span>
                </div>
                ${s.ErrorMessage ? `<p style="color:#fb7185; font-size:0.84rem; margin-bottom:0.65rem;">${esc(s.ErrorMessage)}</p>` : ''}

                <div class="form-grid-2" style="margin-top:0.75rem;">
                    <div class="field-group">
                        <label>SQL Server Sunucu Adı</label>
                        <input type="text" id="cfgSqlServer" class="input" value="${esc(s.ActiveServer)}" placeholder="localhost veya .\\SQLEXPRESS" />
                    </div>
                    <div class="field-group">
                        <label>Kimlik Doğrulama</label>
                        <select id="cfgAuthMode" class="select" onchange="document.getElementById('sqlAuthFields').style.display = this.value==='SqlAuth'?'grid':'none'">
                            <option value="Windows">Windows Authentication</option>
                            <option value="SqlAuth">SQL Server Authentication</option>
                        </select>
                    </div>
                </div>
                <div class="form-grid-2" id="sqlAuthFields" style="display:none; margin-top:0.65rem;">
                    <input type="text" id="cfgSqlUser" class="input" placeholder="Kullanıcı Adı (sa)" />
                    <input type="password" id="cfgSqlPass" class="input" placeholder="Şifre" />
                </div>
                <div style="display:flex; gap:0.6rem; margin-top:0.9rem; flex-wrap:wrap;">
                    <button class="btn btn-primary btn-sm" onclick="App.saveDbConnection()">💾 Bağlantıyı Kaydet & Test Et</button>
                    <button class="btn btn-emerald btn-sm" onclick="App.runSqlScript()">⚡ SinemaDB.sql'i Çalıştır (Sıfırdan Kur / Sıfırla)</button>
                </div>
            </div>

            ${countRows ? `
                <h4 style="font-size:0.9rem; margin-bottom:0.6rem; color:var(--text-secondary);">SinemaDB Canlı Tablo Kayıt Sayıları (15 Tablo)</h4>
                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:0.45rem;">${countRows}</div>
            ` : ''}
        `;
        openModal('dbModal');
    }

    async function saveDbConnection() {
        try {
            const payload = {
                Server: document.getElementById('cfgSqlServer').value.trim(),
                AuthMode: document.getElementById('cfgAuthMode').value,
                Username: document.getElementById('cfgSqlUser')?.value.trim() || null,
                Password: document.getElementById('cfgSqlPass')?.value || null
            };
            await api('/api/db/connection', { method: 'POST', body: JSON.stringify(payload) });
            closeModal('dbModal');
            await checkDbAndLoad();
            toast('SQL Server bağlantı ayarları güncellendi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function runSqlScript() {
        if (!confirm('SinemaDB.sql scripti çalıştırılarak veritabanı (15 tablo, kısıtlamalar ve örnek veriler) oluşturulacaktır. Devam edilsin mi?')) return;
        try {
            toast('SinemaDB.sql çalıştırılıyor, lütfen bekleyin...', 'info');
            const res = await api('/api/db/init', { method: 'POST' });
            closeModal('dbModal');
            await checkDbAndLoad();
            toast(res.Message, 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function openModal(id) {
        document.getElementById(id).classList.add('open');
    }

    function closeModal(id) {
        document.getElementById(id).classList.remove('open');
    }

    document.addEventListener('DOMContentLoaded', init);

    return {
        switchView,
        selectDate,
        onFilterChange,
        filterWednesdaySessions,
        resetFilters,
        renderMovies,
        renderTariffs,
        openFilmModal,
        openBookingModal,
        toggleSeat,
        changeSeatTicketType,
        setCustomerTab,
        loginCustomer,
        logoutCustomer,
        setPayMode,
        completePurchase,
        searchTickets,
        changeTicketStatus,
        payReservedTicket,
        openDbModal,
        saveDbConnection,
        runSqlScript,
        refreshAll,
        openModal,
        closeModal,
        heroGoTo,
        heroNext,
        heroPrev
    };
})();
