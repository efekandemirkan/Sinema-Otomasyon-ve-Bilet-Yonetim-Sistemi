// ============================================================================
// CINEVERSE PRO - Tam Kapsamlı Admin Paneli (Tüm 15 SQL Tablosu & Kuralları)
// ============================================================================

const AdminApp = (function () {
    const state = {
        activeSection: 'dashboard',
        dbStatus: null,
        dashboard: null,
        turler: [],
        oyuncular: [],
        yonetmenler: [],
        filmler: [],
        sinemalar: [],
        salonlar: [],
        fiyatlar: [],
        seanslar: [],
        musteriler: [],
        biletler: [],
        odemeler: [],
        // Geçici modal form durumları
        filmSelectedTurler: new Set(),
        filmSelectedYonetmenler: new Set(),
        filmCastRows: [], // [{ OyuncuID, KarakterAdi }]
        selectedEditorSalonId: null,
        editorKoltuklar: []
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

    async function init() {
        const hash = window.location.hash.replace('#', '');
        if (hash && ['dashboard', 'filmler', 'seanslar', 'fiyatlar', 'sinemalar', 'biletler', 'musteriler', 'katalog', 'veritabani'].includes(hash)) {
            state.activeSection = hash;
        }
        await reloadAll(false);
    }

    async function reloadAll(showMsg = true) {
        try {
            const dbStatus = await api('/api/db/status');
            state.dbStatus = dbStatus;

            const dot = document.getElementById('adminDbDot');
            const txt = document.getElementById('adminDbText');
            if (dbStatus.IsConnected && dbStatus.DatabaseExists) {
                dot.className = 'status-dot online';
                txt.textContent = `SinemaDB (${dbStatus.ActiveServer})`;
            } else {
                dot.className = 'status-dot offline';
                txt.textContent = `Kurulum Gerekli (${dbStatus.ActiveServer})`;
                state.activeSection = 'veritabani';
                renderActiveSection();
                return;
            }

            const [dashboard, turler, oyuncular, yonetmenler, filmler, sinemalar, salonlar, fiyatlar, seanslar, musteriler, biletler, odemeler] =
                await Promise.all([
                    api('/api/admin/dashboard'),
                    api('/api/admin/turler'),
                    api('/api/admin/oyuncular'),
                    api('/api/admin/yonetmenler'),
                    api('/api/admin/filmler'),
                    api('/api/admin/sinemalar'),
                    api('/api/admin/salonlar'),
                    api('/api/admin/fiyatlar'),
                    api('/api/admin/seanslar'),
                    api('/api/admin/musteriler'),
                    api('/api/admin/biletler'),
                    api('/api/admin/odemeler')
                ]);

            Object.assign(state, { dashboard, turler, oyuncular, yonetmenler, filmler, sinemalar, salonlar, fiyatlar, seanslar, musteriler, biletler, odemeler });

            document.getElementById('cnt-filmler').textContent = filmler.length;
            document.getElementById('cnt-seanslar').textContent = seanslar.length;
            document.getElementById('cnt-fiyatlar').textContent = fiyatlar.length;
            document.getElementById('cnt-salonlar').textContent = salonlar.length;
            document.getElementById('cnt-biletler').textContent = biletler.length;
            document.getElementById('cnt-musteriler').textContent = musteriler.length;

            renderActiveSection();
            if (showMsg) toast('Tüm tablolar SQL Server üzerinden güncellendi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function switchSection(sec) {
        state.activeSection = sec;
        window.location.hash = sec;
        document.querySelectorAll('.admin-nav-item').forEach(b => {
            b.classList.toggle('active', b.dataset.sec === sec);
        });
        renderActiveSection();
    }

    function renderActiveSection() {
        document.querySelectorAll('.admin-nav-item').forEach(b => {
            b.classList.toggle('active', b.dataset.sec === state.activeSection);
        });

        switch (state.activeSection) {
            case 'dashboard': return renderDashboard();
            case 'filmler': return renderFilmler();
            case 'seanslar': return renderSeanslar();
            case 'fiyatlar': return renderFiyatlar();
            case 'sinemalar': return renderSinemalar();
            case 'biletler': return renderBiletler();
            case 'musteriler': return renderMusteriler();
            case 'katalog': return renderKatalog();
            case 'veritabani': return renderVeritabani();
        }
    }

    // =========================================================================
    // 1. DASHBOARD & ANALİTİK
    // =========================================================================

    function renderDashboard() {
        const d = state.dashboard;
        if (!d) return;

        const main = document.getElementById('adminMainContent');
        main.innerHTML = `
            <div class="section-header">
                <div>
                    <h2>📊 SinemaDB Canlı Yönetim Özeti</h2>
                    <p style="color:var(--text-secondary); font-size:0.88rem;">Veritabanından (SSMS) veya arayüzden yapılan tüm işlemler anlık hesaplanır.</p>
                </div>
                <div style="display:flex; gap:0.55rem;">
                    <button class="btn btn-emerald btn-sm" onclick="AdminApp.switchSection('fiyatlar')">★ Çarşamba Fiyatlarını Yönet</button>
                    <button class="btn btn-primary btn-sm" onclick="AdminApp.openSeansModal()">+ Yeni Seans Planla</button>
                </div>
            </div>

            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="kpi-label">Toplam Aktif Hasılat</div>
                    <div class="kpi-val" style="color:var(--gold-light);">${fmtTL(d.ToplamHasilat)}</div>
                    <div class="kpi-sub">${d.AktifBiletSayisi} Aktif Bilet Satışı</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">★ Çarşamba Günü Satışları</div>
                    <div class="kpi-val" style="color:var(--emerald);">${fmtTL(d.CarsambaHasilat)}</div>
                    <div class="kpi-sub">${d.CarsambaSatilanBilet} İndirimli Bilet (Normal Gün: ${d.NormalGunSatilanBilet} Bilet)</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Rezerve (Ödeme Bekleyen)</div>
                    <div class="kpi-val" style="color:#38bdf8;">${d.RezerveOdemeBekleyenSayisi}</div>
                    <div class="kpi-sub">OdemeID = NULL olan aktif biletler</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">İptal & İade Biletler</div>
                    <div class="kpi-val" style="color:#fb7185;">${d.IptalIadeBiletSayisi}</div>
                    <div class="kpi-sub">Koltukları otomatik boşa çıkarıldı</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-label">Aktif Film / Seans</div>
                    <div class="kpi-val">${d.AktifFilmSayisi} / ${d.AktifSeansSayisi}</div>
                    <div class="kpi-sub">${d.ToplamMusteriSayisi} Kayıtlı Müşteri</div>
                </div>
            </div>

            <div class="form-grid-2">
                <div class="panel-card">
                    <h3 style="margin-bottom:0.85rem; font-size:1.05rem;">🏆 Film Bazlı Gişe Performansı</h3>
                    <div class="table-wrap">
                        <table class="data-table">
                            <thead><tr><th>Film Adı</th><th>Aktif Bilet</th><th>Hasılat</th></tr></thead>
                            <tbody>
                                ${d.EnCokIzlenenFilmler.map(f => `
                                    <tr>
                                        <td><strong>${esc(f.FilmAdi)}</strong></td>
                                        <td><span class="badge badge-cyan">${f.BiletAdedi} Bilet</span></td>
                                        <td><strong>${fmtTL(f.Hasilat)}</strong></td>
                                    </tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="panel-card">
                    <h3 style="margin-bottom:0.85rem; font-size:1.05rem;">🏢 Sinema Bazlı Ciro & Salon Dağılımı</h3>
                    <div class="table-wrap">
                        <table class="data-table">
                            <thead><tr><th>Sinema</th><th>Salon</th><th>Satılan Bilet</th><th>Ciro</th></tr></thead>
                            <tbody>
                                ${d.SinemaBazliSatislar.map(s => `
                                    <tr>
                                        <td><strong>${esc(s.SinemaAdi)}</strong> <small style="color:var(--text-muted)">(${esc(s.Il || '')})</small></td>
                                        <td>${s.SalonSayisi}</td>
                                        <td>${s.BiletAdedi}</td>
                                        <td><strong style="color:var(--gold-light);">${fmtTL(s.Hasilat)}</strong></td>
                                    </tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // 2. FILMLER & M:N İLİŞKİLER (FILMTURLERI, FILMYONETMENLER, FILMOYUNCULAR)
    // =========================================================================

    function renderFilmler() {
        const main = document.getElementById('adminMainContent');
        main.innerHTML = `
            <div class="section-header">
                <div>
                    <h2>🎞️ Film Yönetimi (FILMLER + Tür, Yönetmen & Oyuncu İlişkileri)</h2>
                    <p style="color:var(--text-secondary); font-size:0.86rem;">M:N ara tabloları (<code>FILMTURLERI</code>, <code>FILMYONETMENLER</code>, <code>FILMOYUNCULAR.KarakterAdi</code>) tek ekrandan yönetilir.</p>
                </div>
                <button class="btn btn-primary" onclick="AdminApp.openFilmModal()">+ Yeni Film Ekle</button>
            </div>

            <div class="panel-card">
                <div class="table-wrap">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Film Adı / Orijinal Adı</th>
                                <th>Türler</th>
                                <th>Yönetmen</th>
                                <th>Süre / Yaş / Dil</th>
                                <th>Seans</th>
                                <th>Durum</th>
                                <th>İşlem</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${state.filmler.map(f => `
                                <tr>
                                    <td>#${f.FilmID}</td>
                                    <td>
                                        <strong>${esc(f.FilmAdi)}</strong>
                                        ${f.OrijinalAdi ? `<div style="font-size:0.75rem; color:var(--text-muted);">${esc(f.OrijinalAdi)}</div>` : ''}
                                    </td>
                                    <td>${f.Turler.map(t => `<span class="badge badge-muted" style="margin:1px;">${esc(t.TurAdi)}</span>`).join('')}</td>
                                    <td>${f.Yonetmenler.map(y => `${esc(y.Ad)} ${esc(y.Soyad)}`).join(', ') || '-'}</td>
                                    <td>${f.Sure} dk • <span class="badge badge-gold">${esc(f.YasSiniri || 'Genel')}</span> • ${esc(f.Dil || '-')}</td>
                                    <td>${f.AktifSeansSayisi}</td>
                                    <td>${f.AktifMi ? '<span class="badge badge-emerald">Aktif</span>' : '<span class="badge badge-crimson">Pasif</span>'}</td>
                                    <td><button class="btn btn-ghost btn-sm" onclick="AdminApp.openFilmModal(${f.FilmID})">Düzenle</button></td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function openFilmModal(filmId = null) {
        const f = filmId ? state.filmler.find(x => x.FilmID === filmId) : null;
        state.filmSelectedTurler = new Set((f?.Turler || []).map(t => t.TurID));
        state.filmSelectedYonetmenler = new Set((f?.Yonetmenler || []).map(y => y.YonetmenID));
        state.filmCastRows = (f?.Oyuncular || []).map(o => ({ OyuncuID: o.OyuncuID, KarakterAdi: o.KarakterAdi || '' }));

        document.getElementById('adminModalTitle').textContent = f ? `Filmi Düzenle (#${f.FilmID})` : 'Yeni Film Ekle';
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Film Adı *</label>
                    <input type="text" id="fmAd" class="input" value="${esc(f?.FilmAdi || '')}" />
                </div>
                <div class="field-group">
                    <label>Orijinal Adı</label>
                    <input type="text" id="fmOrj" class="input" value="${esc(f?.OrijinalAdi || '')}" />
                </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Süre (Dakika) *</label>
                    <input type="number" id="fmSure" class="input" value="${f?.Sure || 120}" min="1" />
                </div>
                <div class="field-group">
                    <label>Yaş Sınırı</label>
                    <select id="fmYas" class="select">
                        ${['Genel', '7+', '10+', '13+', '15+', '18+'].map(y => `<option value="${y}" ${(f?.YasSiniri || 'Genel') === y ? 'selected' : ''}>${y}</option>`).join('')}
                    </select>
                </div>
                <div class="field-group">
                    <label>Dil</label>
                    <input type="text" id="fmDil" class="input" value="${esc(f?.Dil || 'Türkçe')}" />
                </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Vizyon Tarihi</label>
                    <input type="date" id="fmVizyon" class="input" value="${esc(f?.VizyonTarihi || '')}" />
                </div>
                <div class="field-group">
                    <label>Poster URL (Boş bırakılırsa otomatik afiş üretilir)</label>
                    <input type="text" id="fmPoster" class="input" value="${esc(f?.PosterURL || '')}" placeholder="https://..." />
                </div>
                <div class="field-group">
                    <label>Durum (AktifMi)</label>
                    <select id="fmAktif" class="select">
                        <option value="true" ${f?.AktifMi !== false ? 'selected' : ''}>Aktif (Vizyonda)</option>
                        <option value="false" ${f?.AktifMi === false ? 'selected' : ''}>Pasif (Arşiv)</option>
                    </select>
                </div>
            </div>

            <div class="field-group" style="margin-bottom:0.9rem;">
                <label>Film Açıklaması</label>
                <textarea id="fmAciklama" class="textarea" rows="2">${esc(f?.Aciklama || '')}</textarea>
            </div>

            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Film Türleri Seçin (FILMTURLERI)</label>
                    <div class="chip-selector" id="fmTurChips">
                        ${state.turler.map(t => `<span class="chip-option ${state.filmSelectedTurler.has(t.TurID) ? 'selected' : ''}" onclick="AdminApp.toggleFilmChip('tur', ${t.TurID}, this)">${esc(t.TurAdi)}</span>`).join('')}
                    </div>
                </div>
                <div class="field-group">
                    <label>Yönetmen Seçin (FILMYONETMENLER)</label>
                    <div class="chip-selector" id="fmYonetmenChips">
                        ${state.yonetmenler.map(y => `<span class="chip-option ${state.filmSelectedYonetmenler.has(y.YonetmenID) ? 'selected' : ''}" onclick="AdminApp.toggleFilmChip('yonetmen', ${y.YonetmenID}, this)">${esc(y.Ad)} ${esc(y.Soyad)}</span>`).join('')}
                    </div>
                </div>
            </div>

            <div class="field-group" style="margin-bottom:1.1rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.35rem;">
                    <label>Oyuncu Kadrosu ve Karakter Adları (FILMOYUNCULAR)</label>
                    <button type="button" class="btn btn-ghost btn-sm" onclick="AdminApp.addCastRow()">+ Oyuncu Satırı Ekle</button>
                </div>
                <div id="fmCastContainer" style="display:flex; flex-direction:column; gap:0.45rem;"></div>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-primary" onclick="AdminApp.saveFilm(${f ? f.FilmID : 'null'})">💾 Filmi Kaydet</button>
            </div>
        `;
        renderCastRows();
        openModal();
    }

    function toggleFilmChip(kind, id, el) {
        const set = kind === 'tur' ? state.filmSelectedTurler : state.filmSelectedYonetmenler;
        if (set.has(id)) set.delete(id); else set.add(id);
        el.classList.toggle('selected', set.has(id));
    }

    function addCastRow() {
        const firstId = state.oyuncular[0]?.OyuncuID || 0;
        state.filmCastRows.push({ OyuncuID: firstId, KarakterAdi: '' });
        renderCastRows();
    }

    function removeCastRow(idx) {
        state.filmCastRows.splice(idx, 1);
        renderCastRows();
    }

    function renderCastRows() {
        const c = document.getElementById('fmCastContainer');
        if (!c) return;
        if (state.filmCastRows.length === 0) {
            c.innerHTML = `<div style="font-size:0.8rem; color:var(--text-muted);">Henüz oyuncu eklenmedi.</div>`;
            return;
        }
        c.innerHTML = state.filmCastRows.map((row, idx) => `
            <div style="display:grid; grid-template-columns: 1fr 1fr auto; gap:0.5rem;">
                <select class="select" onchange="AdminApp.updateCastRow(${idx}, 'OyuncuID', Number(this.value))">
                    ${state.oyuncular.map(o => `<option value="${o.OyuncuID}" ${o.OyuncuID === row.OyuncuID ? 'selected' : ''}>${esc(o.Ad)} ${esc(o.Soyad)} (${esc(o.Uyruk || '')})</option>`).join('')}
                </select>
                <input type="text" class="input" placeholder="Karakter Adı (Örn: Paul Atreides)" value="${esc(row.KarakterAdi)}"
                       oninput="AdminApp.updateCastRow(${idx}, 'KarakterAdi', this.value)" />
                <button type="button" class="btn btn-crimson btn-sm" onclick="AdminApp.removeCastRow(${idx})">✕</button>
            </div>
        `).join('');
    }

    function updateCastRow(idx, field, val) {
        if (state.filmCastRows[idx]) state.filmCastRows[idx][field] = val;
    }

    async function saveFilm(filmId) {
        try {
            const payload = {
                FilmAdi: document.getElementById('fmAd').value.trim(),
                OrijinalAdi: document.getElementById('fmOrj').value.trim() || null,
                Aciklama: document.getElementById('fmAciklama').value.trim() || null,
                Sure: Number(document.getElementById('fmSure').value),
                VizyonTarihi: document.getElementById('fmVizyon').value || null,
                YasSiniri: document.getElementById('fmYas').value || null,
                Dil: document.getElementById('fmDil').value.trim() || null,
                PosterURL: document.getElementById('fmPoster').value.trim() || null,
                AktifMi: document.getElementById('fmAktif').value === 'true',
                TurIDs: Array.from(state.filmSelectedTurler),
                YonetmenIDs: Array.from(state.filmSelectedYonetmenler),
                Oyuncular: state.filmCastRows
            };
            if (!payload.FilmAdi) throw new Error('Film adı boş bırakılamaz.');

            await api(filmId ? `/api/admin/filmler/${filmId}` : '/api/admin/filmler', {
                method: filmId ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast('Film ve ilişkili kadro kayıtları kaydedildi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    // =========================================================================
    // 3. SEANS PLANLAMA (SEANSLAR + ÇAKIŞMA KONTROLÜ + ÇARŞAMBA EŞLEŞTİRME)
    // =========================================================================

    function renderSeanslar() {
        const main = document.getElementById('adminMainContent');
        main.innerHTML = `
            <div class="section-header">
                <div>
                    <h2>🕒 Seans Planlama (SEANSLAR)</h2>
                    <p style="color:var(--text-secondary); font-size:0.86rem;">
                        Salon süre çakışma kontrolü ve Çarşamba günü seçildiğinde otomatik <code>Carsamba</code> <code>FiyatID</code> eşleştirmesi aktiftir.
                    </p>
                </div>
                <button class="btn btn-primary" onclick="AdminApp.openSeansModal()">+ Yeni Seans Ekle</button>
            </div>

            <div class="panel-card">
                <div class="table-wrap">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Tarih & Saat</th>
                                <th>Film</th>
                                <th>Sinema / Salon</th>
                                <th>Format & Dil</th>
                                <th>Geçerli Başlangıç Fiyatı</th>
                                <th>Doluluk</th>
                                <th>Durum</th>
                                <th>İşlem</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${state.seanslar.map(s => `
                                <tr>
                                    <td>#${s.SeansID}</td>
                                    <td>
                                        <strong>${esc(s.Tarih)}</strong> <span style="color:var(--gold-light); font-weight:800;">${esc(s.Saat)}</span>
                                        <div style="font-size:0.74rem; color:${s.CarsambaMi ? 'var(--emerald)' : 'var(--text-muted)'};">
                                            ${s.CarsambaMi ? '★ Çarşamba' : esc(s.GunAdi)}
                                        </div>
                                    </td>
                                    <td><strong>${esc(s.FilmAdi)}</strong> <small style="color:var(--text-muted);">(${s.FilmSure} dk)</small></td>
                                    <td>${esc(s.SinemaAdi)}<div style="font-size:0.75rem; color:var(--text-muted);">${esc(s.SalonAdi)}</div></td>
                                    <td><span class="badge badge-cyan">${esc(s.Format)}</span> ${esc(s.Dil || '')}</td>
                                    <td>
                                        ${s.CarsambaIndirimiAktifMi
                                            ? `<span class="badge badge-emerald">★ ${fmtTL(s.BaslangicFiyati)} (Carsamba)</span>`
                                            : `<strong>${fmtTL(s.BaslangicFiyati)}</strong> <small style="color:var(--text-muted)">(FiyatID #${s.FiyatID})</small>`}
                                    </td>
                                    <td>${s.DoluKoltukSayisi} / ${s.ToplamAktifKoltuk}</td>
                                    <td>${s.AktifMi ? '<span class="badge badge-emerald">Aktif</span>' : '<span class="badge badge-crimson">Pasif</span>'}</td>
                                    <td><button class="btn btn-ghost btn-sm" onclick="AdminApp.openSeansModal(${s.SeansID})">Düzenle</button></td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function openSeansModal(seansId = null) {
        const s = seansId ? state.seanslar.find(x => x.SeansID === seansId) : null;
        const defaultDate = s?.Tarih || new Date().toISOString().slice(0, 10);

        document.getElementById('adminModalTitle').textContent = s ? `Seansı Düzenle (#${s.SeansID})` : 'Yeni Seans Planla';
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Film Seçin *</label>
                    <select id="snFilm" class="select">
                        ${state.filmler.map(f => `<option value="${f.FilmID}" ${s?.FilmID === f.FilmID ? 'selected' : ''}>${esc(f.FilmAdi)} (${f.Sure} dk - ${esc(f.Dil || '')})</option>`).join('')}
                    </select>
                </div>
                <div class="field-group">
                    <label>Sinema & Salon Seçin *</label>
                    <select id="snSalon" class="select" onchange="AdminApp.onSeansSalonOrDateChange()">
                        ${state.salonlar.map(sl => `<option value="${sl.SalonID}" data-format="${esc(sl.SalonTipi || '2D')}" ${s?.SalonID === sl.SalonID ? 'selected' : ''}>${esc(sl.SinemaAdi)} — ${esc(sl.SalonAdi)} (${esc(sl.SalonTipi || '2D')})</option>`).join('')}
                    </select>
                </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Seans Tarihi *</label>
                    <input type="date" id="snTarih" class="input" value="${esc(defaultDate)}" onchange="AdminApp.onSeansSalonOrDateChange()" />
                </div>
                <div class="field-group">
                    <label>Seans Saati *</label>
                    <input type="time" id="snSaat" class="input" value="${esc(s?.Saat || '19:00')}" />
                </div>
                <div class="field-group">
                    <label>Gösterim Formatı</label>
                    <select id="snFormat" class="select">
                        ${['2D', '3D', 'IMAX', '4DX', 'Starium', 'MPX', 'VIP'].map(fmt => `<option value="${fmt}" ${(s?.Format || 'IMAX') === fmt ? 'selected' : ''}>${fmt}</option>`).join('')}
                    </select>
                </div>
            </div>

            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Gösterim Dili / Altyazı</label>
                    <input type="text" id="snDil" class="input" value="${esc(s?.Dil || 'Türkçe')}" />
                </div>
                <div class="field-group">
                    <label>Durum (AktifMi)</label>
                    <select id="snAktif" class="select">
                        <option value="true" ${s?.AktifMi !== false ? 'selected' : ''}>Aktif</option>
                        <option value="false" ${s?.AktifMi === false ? 'selected' : ''}>Pasif</option>
                    </select>
                </div>
            </div>

            <div id="snDayHint" style="margin-bottom:1rem; padding:0.75rem 1rem; border-radius:10px; background:var(--bg-card); font-size:0.85rem;"></div>

            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-primary" onclick="AdminApp.saveSeans(${s ? s.SeansID : 'null'})">💾 Seansı Kaydet</button>
            </div>
        `;
        if (!s) {
            const selOpt = document.getElementById('snSalon').selectedOptions[0];
            if (selOpt?.dataset.format) document.getElementById('snFormat').value = selOpt.dataset.format;
        }
        onSeansSalonOrDateChange();
        openModal();
    }

    function onSeansSalonOrDateChange() {
        const dtStr = document.getElementById('snTarih')?.value;
        const hint = document.getElementById('snDayHint');
        if (!dtStr || !hint) return;
        const [y, m, d] = dtStr.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const isWed = dt.getDay() === 3;

        if (isWed) {
            hint.style.border = '1px solid rgba(16,185,129,0.5)';
            hint.innerHTML = `<strong style="color:var(--emerald);">★ Seçilen tarih ÇARŞAMBA!</strong> Kaydedildiğinde bu sinema ve format için aktif bir <code>GunTipi = 'Carsamba'</code> tarifesi varsa <code>FiyatID</code> otomatik olarak Çarşamba indirimli tarifesine bağlanır.`;
        } else {
            hint.style.border = '1px solid var(--border)';
            hint.innerHTML = `Seçilen tarih normal gündür. Kaydedildiğinde sinema ve formatın <code>GunTipi = 'Normal'</code> tarifesi otomatik eşleştirilir.`;
        }
    }

    async function saveSeans(seansId) {
        try {
            const payload = {
                FilmID: Number(document.getElementById('snFilm').value),
                SalonID: Number(document.getElementById('snSalon').value),
                FiyatID: null,
                Tarih: document.getElementById('snTarih').value,
                Saat: document.getElementById('snSaat').value,
                Format: document.getElementById('snFormat').value,
                Dil: document.getElementById('snDil').value.trim() || null,
                AktifMi: document.getElementById('snAktif').value === 'true'
            };

            await api(seansId ? `/api/admin/seanslar/${seansId}` : '/api/admin/seanslar', {
                method: seansId ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast('Seans başarıyla kaydedildi!', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    // =========================================================================
    // 4. BILETFIYATLARI & ÇARŞAMBA SİNEMA GÜNÜ KAMPANYA YÖNETİCİSİ
    // =========================================================================

    function renderFiyatlar() {
        const main = document.getElementById('adminMainContent');
        main.innerHTML = `
            <div class="section-header">
                <div>
                    <h2>🏷️ Bilet Fiyatları & Çarşamba Günü Yönetimi (BILETFIYATLARI)</h2>
                    <p style="color:var(--text-secondary); font-size:0.86rem;">
                        Çarşamba günleri bilet fiyatlarının farklı olması kuralını tekil veya sinema bazlı toplu kampanya sihirbazıyla düzenleyebilirsiniz.
                    </p>
                </div>
                <button class="btn btn-primary" onclick="AdminApp.openFiyatModal()">+ Tekil Fiyat Kuralı Ekle</button>
            </div>

            <!-- TOPLU ÇARŞAMBA KAMPANYA SİHİRBAZI -->
            <div class="panel-card" style="border-color:rgba(16,185,129,0.45); background:linear-gradient(135deg, rgba(16,185,129,0.1), rgba(15,23,42,0.85));">
                <h3 style="color:#34d399; font-size:1.05rem; margin-bottom:0.35rem;">★ Hızlı Çarşamba Sinema Günü Kampanya Sihirbazı</h3>
                <p style="font-size:0.84rem; color:var(--text-secondary); margin-bottom:0.9rem;">
                    Seçtiğiniz sinemadaki tüm formatlar (2D, 3D, IMAX, 4DX, VIP vb.) için Çarşamba gününe özel sabit tek fiyat (örn. 160 ₺) veya % indirim uygular ve Çarşamba seanslarını otomatik günceller.
                </p>
                <div class="filter-grid" style="grid-template-columns: 1.4fr 1.2fr 0.9fr 0.9fr auto;">
                    <div class="field-group">
                        <label>Sinema Seçin</label>
                        <select id="wizSinema" class="select">
                            ${state.sinemalar.map(s => `<option value="${s.SinemaID}">${esc(s.SinemaAdi)} (${s.CarsambaKampanyasiVarMi ? 'Kampanya Var' : 'Kampanya Yok'})</option>`).join('')}
                        </select>
                    </div>
                    <div class="field-group">
                        <label>Kampanya Tipi</label>
                        <select id="wizMod" class="select">
                            <option value="SabitHerkes">Herkes İçin Tek Sabit Fiyat (₺)</option>
                            <option value="YuzdeIndirim">Normal Tam Fiyattan % İndirim</option>
                        </select>
                    </div>
                    <div class="field-group">
                        <label>Tutar (₺) veya Oran (%)</label>
                        <input type="number" id="wizDeger" class="input" value="160" min="1" step="5" />
                    </div>
                    <div class="field-group">
                        <label>Başlangıç Tarihi</label>
                        <input type="date" id="wizBaslangic" class="input" value="2024-01-01" />
                    </div>
                    <button class="btn btn-emerald" onclick="AdminApp.applyWednesdayWizard()">⚡ Kampanyayı Uygula</button>
                </div>
            </div>

            <div class="panel-card">
                <div class="table-wrap">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Sinema</th>
                                <th>Gün Tipi</th>
                                <th>Format</th>
                                <th>Bilet Tipi</th>
                                <th>Fiyat</th>
                                <th>Geçerlilik Aralığı</th>
                                <th>Durum</th>
                                <th>İşlem</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${state.fiyatlar.map(f => `
                                <tr>
                                    <td>#${f.FiyatID}</td>
                                    <td><strong>${esc(f.SinemaAdi)}</strong></td>
                                    <td>
                                        ${f.GunTipi === 'Carsamba'
                                            ? '<span class="badge badge-emerald">★ Carsamba</span>'
                                            : '<span class="badge badge-muted">Normal</span>'}
                                    </td>
                                    <td><span class="badge badge-cyan">${esc(f.Format)}</span></td>
                                    <td><span class="badge badge-gold">${esc(f.BiletTipi)}</span></td>
                                    <td><strong style="font-size:0.98rem;">${fmtTL(f.Fiyat)}</strong></td>
                                    <td style="font-size:0.8rem; color:var(--text-secondary);">
                                        ${esc(f.BaslangicTarihi)} → ${esc(f.BitisTarihi || 'Süresiz')}
                                    </td>
                                    <td>${f.AktifMi ? '<span class="badge badge-emerald">Aktif</span>' : '<span class="badge badge-crimson">Pasif</span>'}</td>
                                    <td><button class="btn btn-ghost btn-sm" onclick="AdminApp.openFiyatModal(${f.FiyatID})">Düzenle</button></td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    async function applyWednesdayWizard() {
        try {
            const payload = {
                SinemaID: Number(document.getElementById('wizSinema').value),
                Mod: document.getElementById('wizMod').value,
                Deger: Number(document.getElementById('wizDeger').value),
                BaslangicTarihi: document.getElementById('wizBaslangic').value || '2024-01-01',
                BitisTarihi: null
            };
            const res = await api('/api/admin/fiyatlar/carsamba-kampanya', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            await reloadAll(false);
            toast(`Çarşamba kampanyası ${res.GuncellenenFormatSayisi} salon formatına uygulandı!`, 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function openFiyatModal(fiyatId = null) {
        const f = fiyatId ? state.fiyatlar.find(x => x.FiyatID === fiyatId) : null;
        document.getElementById('adminModalTitle').textContent = f ? `Fiyat Kuralını Düzenle (#${f.FiyatID})` : 'Yeni Bilet Fiyat Kuralı Ekle';
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Sinema *</label>
                    <select id="bfSinema" class="select">
                        ${state.sinemalar.map(s => `<option value="${s.SinemaID}" ${f?.SinemaID === s.SinemaID ? 'selected' : ''}>${esc(s.SinemaAdi)}</option>`).join('')}
                    </select>
                </div>
                <div class="field-group">
                    <label>Gün Tipi (GunTipi) *</label>
                    <select id="bfGun" class="select">
                        <option value="Normal" ${f?.GunTipi !== 'Carsamba' ? 'selected' : ''}>Normal Günler</option>
                        <option value="Carsamba" ${f?.GunTipi === 'Carsamba' ? 'selected' : ''}>★ Carsamba (Çarşamba Sinema Günü)</option>
                    </select>
                </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Format *</label>
                    <select id="bfFormat" class="select">
                        ${['2D', '3D', 'IMAX', '4DX', 'Starium', 'MPX', 'VIP'].map(fmt => `<option value="${fmt}" ${(f?.Format || '2D') === fmt ? 'selected' : ''}>${fmt}</option>`).join('')}
                    </select>
                </div>
                <div class="field-group">
                    <label>Bilet Tipi *</label>
                    <select id="bfTip" class="select">
                        ${['Tam', 'Ogrenci', 'Herkes'].map(tp => `<option value="${tp}" ${(f?.BiletTipi || 'Tam') === tp ? 'selected' : ''}>${tp}</option>`).join('')}
                    </select>
                </div>
                <div class="field-group">
                    <label>Fiyat (₺) *</label>
                    <input type="number" id="bfFiyat" class="input" step="0.01" min="0" value="${f?.Fiyat ?? 200}" />
                </div>
            </div>

            <div class="form-grid-3" style="margin-bottom:1.1rem;">
                <div class="field-group">
                    <label>Başlangıç Tarihi *</label>
                    <input type="date" id="bfBas" class="input" value="${esc(f?.BaslangicTarihi || '2024-01-01')}" />
                </div>
                <div class="field-group">
                    <label>Bitiş Tarihi (Opsiyonel)</label>
                    <input type="date" id="bfBit" class="input" value="${esc(f?.BitisTarihi || '')}" />
                </div>
                <div class="field-group">
                    <label>Durum (AktifMi)</label>
                    <select id="bfAktif" class="select">
                        <option value="true" ${f?.AktifMi !== false ? 'selected' : ''}>Aktif</option>
                        <option value="false" ${f?.AktifMi === false ? 'selected' : ''}>Pasif</option>
                    </select>
                </div>
            </div>

            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-primary" onclick="AdminApp.saveFiyat(${f ? f.FiyatID : 'null'})">💾 Fiyatı Kaydet</button>
            </div>
        `;
        openModal();
    }

    async function saveFiyat(fiyatId) {
        try {
            const payload = {
                SinemaID: Number(document.getElementById('bfSinema').value),
                GunTipi: document.getElementById('bfGun').value,
                Format: document.getElementById('bfFormat').value,
                BiletTipi: document.getElementById('bfTip').value,
                Fiyat: Number(document.getElementById('bfFiyat').value),
                BaslangicTarihi: document.getElementById('bfBas').value,
                BitisTarihi: document.getElementById('bfBit').value || null,
                AktifMi: document.getElementById('bfAktif').value === 'true'
            };
            await api(fiyatId ? `/api/admin/fiyatlar/${fiyatId}` : '/api/admin/fiyatlar', {
                method: fiyatId ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast('Fiyat kuralı kaydedildi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    // =========================================================================
    // 5. SINEMALAR, SALONLAR & GÖRSEL KOLTUK DÜZENİ EDİTÖRÜ (KOLTUKLAR)
    // =========================================================================

    function renderSinemalar() {
        const main = document.getElementById('adminMainContent');
        if (!state.selectedEditorSalonId && state.salonlar.length > 0) {
            state.selectedEditorSalonId = state.salonlar[0].SalonID;
        }

        main.innerHTML = `
            <div class="section-header">
                <div>
                    <h2>🏢 Sinemalar, Salonlar & Koltuk Düzeni (SINEMALAR, SALONLAR, KOLTUKLAR)</h2>
                    <p style="color:var(--text-secondary); font-size:0.86rem;">
                        <code>UQ_KOLTUKLAR_SALONID_SIRANO_KOLTUKNO</code> kısıtlamasına uyumlu otomatik koltuk üretici ve tekil koltuk tipi (Normal, Ikili, Engelli) düzenleyici.
                    </p>
                </div>
                <div style="display:flex; gap:0.55rem;">
                    <button class="btn btn-ghost" onclick="AdminApp.openSinemaModal()">+ Yeni Sinema</button>
                    <button class="btn btn-primary" onclick="AdminApp.openSalonModal()">+ Yeni Salon Ekle</button>
                </div>
            </div>

            <div class="form-grid-2">
                <div class="panel-card">
                    <h3 style="margin-bottom:0.75rem; font-size:1rem;">Sinemalar (${state.sinemalar.length})</h3>
                    <div class="table-wrap">
                        <table class="data-table">
                            <thead><tr><th>Sinema</th><th>İl / İlçe</th><th>Şirket</th><th>Durum</th><th></th></tr></thead>
                            <tbody>
                                ${state.sinemalar.map(s => `
                                    <tr>
                                        <td><strong>${esc(s.SinemaAdi)}</strong></td>
                                        <td>${esc(s.Il || '')} / ${esc(s.Ilce || '')}</td>
                                        <td>${esc(s.Sirket || '-')}</td>
                                        <td>${s.AktifMi ? '<span class="badge badge-emerald">Aktif</span>' : '<span class="badge badge-crimson">Pasif</span>'}</td>
                                        <td><button class="btn btn-ghost btn-sm" onclick="AdminApp.openSinemaModal(${s.SinemaID})">Düzenle</button></td>
                                    </tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="panel-card">
                    <h3 style="margin-bottom:0.75rem; font-size:1rem;">Salonlar (${state.salonlar.length})</h3>
                    <div class="table-wrap" style="max-height:310px; overflow-y:auto;">
                        <table class="data-table">
                            <thead><tr><th>Sinema / Salon</th><th>Tip</th><th>Koltuk</th><th>İşlem</th></tr></thead>
                            <tbody>
                                ${state.salonlar.map(sl => `
                                    <tr>
                                        <td><strong>${esc(sl.SalonAdi)}</strong><div style="font-size:0.74rem; color:var(--text-muted);">${esc(sl.SinemaAdi)}</div></td>
                                        <td><span class="badge badge-cyan">${esc(sl.SalonTipi || '2D')}</span></td>
                                        <td>${sl.MevcutKoltukSayisi} / ${sl.Kapasite}</td>
                                        <td style="display:flex; gap:0.35rem;">
                                            <button class="btn btn-primary btn-sm" onclick="AdminApp.loadSeatEditor(${sl.SalonID})">💺 Koltuklar</button>
                                            <button class="btn btn-ghost btn-sm" onclick="AdminApp.openSalonModal(${sl.SalonID})">Düzenle</button>
                                        </td>
                                    </tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- KOLTUK DÜZENİ EDİTÖRÜ -->
            <div class="panel-card" id="seatEditorCard">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1rem;">
                    <div style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap;">
                        <h3 style="font-size:1.05rem;">💺 İnteraktif Salon Koltuk Editörü:</h3>
                        <select id="seatEditorSalonSelect" class="select" style="width:320px;" onchange="AdminApp.loadSeatEditor(Number(this.value))">
                            ${state.salonlar.map(sl => `<option value="${sl.SalonID}" ${sl.SalonID === state.selectedEditorSalonId ? 'selected' : ''}>${esc(sl.SinemaAdi)} — ${esc(sl.SalonAdi)} (${sl.MevcutKoltukSayisi} Koltuk)</option>`).join('')}
                        </select>
                    </div>
                    <button class="btn btn-emerald btn-sm" onclick="AdminApp.openSeatGeneratorModal()">⚡ Toplu Koltuk Düzeni Oluştur / Yenile</button>
                </div>
                <p style="font-size:0.8rem; color:var(--text-secondary); margin-bottom:0.9rem;">
                    Bir koltuğa tıklayarak tipini (<strong>Normal → Ikili → Engelli → Bakımda/Pasif</strong>) değiştirebilirsiniz.
                </p>
                <div id="seatEditorStage"></div>
            </div>
        `;

        if (state.selectedEditorSalonId) {
            loadSeatEditor(state.selectedEditorSalonId);
        }
    }

    async function loadSeatEditor(salonId) {
        state.selectedEditorSalonId = salonId;
        const sel = document.getElementById('seatEditorSalonSelect');
        if (sel) sel.value = String(salonId);

        const koltuklar = await api(`/api/admin/salonlar/${salonId}/koltuklar`);
        state.editorKoltuklar = koltuklar;

        const stage = document.getElementById('seatEditorStage');
        if (!stage) return;

        if (koltuklar.length === 0) {
            stage.innerHTML = `<div style="text-align:center; padding:2rem; color:var(--text-muted);">Bu salonda henüz koltuk oluşturulmamış. Sağ üstteki butondan otomatik oluşturabilirsiniz.</div>`;
            return;
        }

        const rowsMap = new Map();
        for (const k of koltuklar) {
            if (!rowsMap.has(k.SiraNo)) rowsMap.set(k.SiraNo, []);
            rowsMap.get(k.SiraNo).push(k);
        }

        let html = '<div class="hall-stage"><div class="screen-container"><div class="screen-arc"></div><div class="screen-label">PERDE</div></div><div class="seat-rows">';
        for (const [sira, list] of rowsMap.entries()) {
            html += `<div class="seat-row"><span class="row-label">${esc(sira)}</span>`;
            for (const k of list) {
                const cls = `seat-btn type-${k.KoltukTipi} ${!k.AktifMi ? 'inactive' : ''}`;
                const lbl = !k.AktifMi ? '✕' : (k.KoltukTipi === 'Engelli' ? `♿${k.KoltukNo}` : (k.KoltukTipi === 'Ikili' ? `♥${k.KoltukNo}` : k.KoltukNo));
                html += `<button class="${cls}" title="${esc(sira + k.KoltukNo)} (${esc(k.KoltukTipi)}, ${k.AktifMi ? 'Aktif' : 'Pasif'})" onclick="AdminApp.cycleKoltuk(${k.KoltukID})">${esc(lbl)}</button>`;
            }
            html += `<span class="row-label">${esc(sira)}</span></div>`;
        }
        html += '</div></div>';
        stage.innerHTML = html;
    }

    async function cycleKoltuk(koltukId) {
        const k = state.editorKoltuklar.find(x => x.KoltukID === koltukId);
        if (!k) return;

        let nextTip = k.KoltukTipi;
        let nextAktif = k.AktifMi;

        if (!k.AktifMi) {
            nextTip = 'Normal';
            nextAktif = true;
        } else if (k.KoltukTipi === 'Normal') {
            nextTip = 'Ikili';
        } else if (k.KoltukTipi === 'Ikili') {
            nextTip = 'Engelli';
        } else {
            nextAktif = false;
        }

        try {
            await api(`/api/admin/koltuklar/${koltukId}`, {
                method: 'PUT',
                body: JSON.stringify({ KoltukTipi: nextTip, AktifMi: nextAktif })
            });
            await loadSeatEditor(state.selectedEditorSalonId);
            toast(`Koltuk ${k.SiraNo}${k.KoltukNo} → ${nextAktif ? nextTip : 'Pasif (Bakımda)'}`, 'info');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function openSeatGeneratorModal() {
        const sl = state.salonlar.find(x => x.SalonID === state.selectedEditorSalonId);
        if (!sl) return;
        document.getElementById('adminModalTitle').textContent = `Toplu Koltuk Üretici — ${sl.SinemaAdi} (${sl.SalonAdi})`;
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Sıra Sayısı (A, B, C... Max 26)</label>
                    <input type="number" id="genSira" class="input" value="8" min="1" max="26" />
                </div>
                <div class="field-group">
                    <label>Sıra Başına Koltuk Sayısı (Max 40)</label>
                    <input type="number" id="genSutun" class="input" value="15" min="1" max="40" />
                </div>
            </div>
            <div class="form-grid-3" style="margin-bottom:1rem;">
                <div class="field-group">
                    <label>Varsayilan Koltuk Tipi</label>
                    <select id="genTip" class="select">
                        <option value="Normal" ${sl.SalonTipi !== 'VIP' ? 'selected' : ''}>Normal</option>
                        <option value="Ikili" ${sl.SalonTipi === 'VIP' ? 'selected' : ''}>Ikili (VIP Salon)</option>
                    </select>
                </div>
                <div class="field-group">
                    <label>Son Sırada Engelli Koltuk Adedi</label>
                    <input type="number" id="genEngelli" class="input" value="2" min="0" max="10" />
                </div>
                <div class="field-group">
                    <label>Son 2 Sıra Sağ Köşe İkili Olsun Mu?</label>
                    <select id="genIkiliKose" class="select">
                        <option value="true">Evet</option>
                        <option value="false">Hayır</option>
                    </select>
                </div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-emerald" onclick="AdminApp.runSeatGenerator(${sl.SalonID})">⚡ Koltukları Oluştur</button>
            </div>
        `;
        openModal();
    }

    async function runSeatGenerator(salonId) {
        try {
            const payload = {
                SiraSayisi: Number(document.getElementById('genSira').value),
                SiraBasiKoltuk: Number(document.getElementById('genSutun').value),
                VarsayilanTip: document.getElementById('genTip').value,
                SonSiraEngelliSayisi: Number(document.getElementById('genEngelli').value),
                SonIkiSiraSagIkiliMi: document.getElementById('genIkiliKose').value === 'true',
                MevcutlariTemizle: true
            };
            const res = await api(`/api/admin/salonlar/${salonId}/koltuk-uret`, {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast(`${res.OlusturulanKoltuk} koltuk başarıyla yapılandırıldı!`, 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function openSinemaModal(sinemaId = null) {
        const s = sinemaId ? state.sinemalar.find(x => x.SinemaID === sinemaId) : null;
        document.getElementById('adminModalTitle').textContent = s ? `Sinemayı Düzenle (#${s.SinemaID})` : 'Yeni Sinema Ekle';
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group"><label>Sinema Adı *</label><input id="smAd" class="input" value="${esc(s?.SinemaAdi || '')}" /></div>
                <div class="field-group"><label>Şirket / Zincir</label><input id="smSirket" class="input" value="${esc(s?.Sirket || 'Paribu Cineverse')}" /></div>
            </div>
            <div class="form-grid-3" style="margin-bottom:0.9rem;">
                <div class="field-group"><label>İl</label><input id="smIl" class="input" value="${esc(s?.Il || 'İstanbul')}" /></div>
                <div class="field-group"><label>İlçe</label><input id="smIlce" class="input" value="${esc(s?.Ilce || '')}" /></div>
                <div class="field-group">
                    <label>Durum</label>
                    <select id="smAktif" class="select">
                        <option value="true" ${s?.AktifMi !== false ? 'selected' : ''}>Aktif</option>
                        <option value="false" ${s?.AktifMi === false ? 'selected' : ''}>Pasif</option>
                    </select>
                </div>
            </div>
            <div class="field-group" style="margin-bottom:1.1rem;"><label>Açık Adres</label><input id="smAdres" class="input" value="${esc(s?.Adres || '')}" /></div>
            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-primary" onclick="AdminApp.saveSinema(${s ? s.SinemaID : 'null'})">💾 Kaydet</button>
            </div>
        `;
        openModal();
    }

    async function saveSinema(id) {
        try {
            const payload = {
                SinemaAdi: document.getElementById('smAd').value.trim(),
                Sirket: document.getElementById('smSirket').value.trim() || null,
                Il: document.getElementById('smIl').value.trim() || null,
                Ilce: document.getElementById('smIlce').value.trim() || null,
                Adres: document.getElementById('smAdres').value.trim() || null,
                AktifMi: document.getElementById('smAktif').value === 'true'
            };
            if (!payload.SinemaAdi) throw new Error('Sinema adı zorunludur.');
            await api(id ? `/api/admin/sinemalar/${id}` : '/api/admin/sinemalar', {
                method: id ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast('Sinema kaydedildi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function openSalonModal(salonId = null) {
        const sl = salonId ? state.salonlar.find(x => x.SalonID === salonId) : null;
        document.getElementById('adminModalTitle').textContent = sl ? `Salonu Düzenle (#${sl.SalonID})` : 'Yeni Salon Ekle';
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Bağlı Olduğu Sinema *</label>
                    <select id="slSinema" class="select">
                        ${state.sinemalar.map(s => `<option value="${s.SinemaID}" ${sl?.SinemaID === s.SinemaID ? 'selected' : ''}>${esc(s.SinemaAdi)}</option>`).join('')}
                    </select>
                </div>
                <div class="field-group"><label>Salon Adı *</label><input id="slAd" class="input" value="${esc(sl?.SalonAdi || 'Salon 1')}" /></div>
            </div>
            <div class="form-grid-3" style="margin-bottom:0.9rem;">
                <div class="field-group">
                    <label>Salon Tipi</label>
                    <select id="slTip" class="select">
                        ${['2D', '3D', 'IMAX', '4DX', 'Starium', 'MPX', 'VIP'].map(t => `<option value="${t}" ${(sl?.SalonTipi || '2D') === t ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                </div>
                <div class="field-group"><label>Kapasite</label><input type="number" id="slKap" class="input" value="${sl?.Kapasite || 120}" /></div>
                <div class="field-group">
                    <label>Durum</label>
                    <select id="slAktif" class="select">
                        <option value="true" ${sl?.AktifMi !== false ? 'selected' : ''}>Aktif</option>
                        <option value="false" ${sl?.AktifMi === false ? 'selected' : ''}>Pasif</option>
                    </select>
                </div>
            </div>
            ${!sl ? `
            <div class="panel-card" style="padding:0.85rem; margin-bottom:1rem;">
                <label style="display:flex; align-items:center; gap:0.5rem; font-weight:700; font-size:0.86rem; margin-bottom:0.65rem;">
                    <input type="checkbox" id="slAutoSeats" checked /> Oluştururken KOLTUKLAR tablosuna otomatik koltukları da ekle
                </label>
                <div class="form-grid-3">
                    <div class="field-group"><label>Sıra Sayısı</label><input type="number" id="slSira" class="input" value="8" /></div>
                    <div class="field-group"><label>Sıra Başı Koltuk</label><input type="number" id="slSutun" class="input" value="15" /></div>
                    <div class="field-group"><label>Engelli Koltuğu</label><input type="number" id="slEngelli" class="input" value="2" /></div>
                </div>
            </div>` : ''}
            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-primary" onclick="AdminApp.saveSalon(${sl ? sl.SalonID : 'null'})">💾 Kaydet</button>
            </div>
        `;
        openModal();
    }

    async function saveSalon(id) {
        try {
            const payload = {
                SinemaID: Number(document.getElementById('slSinema').value),
                SalonAdi: document.getElementById('slAd').value.trim(),
                SalonTipi: document.getElementById('slTip').value,
                Kapasite: Number(document.getElementById('slKap').value),
                AktifMi: document.getElementById('slAktif').value === 'true',
                OtomatikKoltukOlustur: !id && (document.getElementById('slAutoSeats')?.checked ?? false),
                SiraSayisi: Number(document.getElementById('slSira')?.value || 8),
                SiraBasiKoltuk: Number(document.getElementById('slSutun')?.value || 15),
                EngelliKoltukSayisi: Number(document.getElementById('slEngelli')?.value || 0),
                SonSiraIkiliMi: true
            };
            await api(id ? `/api/admin/salonlar/${id}` : '/api/admin/salonlar', {
                method: id ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast('Salon kaydedildi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    // =========================================================================
    // 6. BILETLER & ODEMELER YÖNETİMİ
    // =========================================================================

    function renderBiletler() {
        const main = document.getElementById('adminMainContent');
        main.innerHTML = `
            <div class="section-header">
                <div>
                    <h2>🎟️ Biletler & Ödeme Hareketleri (BILETLER & ODEMELER)</h2>
                    <p style="color:var(--text-secondary); font-size:0.86rem;">Bilet iptal/iade işlemlerinde koltuk anında serbest kalır ve bağlı ödeme kaydı otomatik senkronize edilir.</p>
                </div>
            </div>

            <div class="panel-card">
                <h3 style="margin-bottom:0.85rem; font-size:1rem;">Tüm Bilet Kayıtları (${state.biletler.length})</h3>
                <div class="table-wrap">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Bilet ID</th>
                                <th>Müşteri</th>
                                <th>Film & Seans</th>
                                <th>Salon / Koltuk</th>
                                <th>Tip & Fiyat</th>
                                <th>Ödeme (ODEMELER)</th>
                                <th>Durum</th>
                                <th>İşlem</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${state.biletler.map(b => `
                                <tr>
                                    <td>#${b.BiletID}</td>
                                    <td><strong>${esc(b.MusteriAdSoyad)}</strong><div style="font-size:0.74rem; color:var(--text-muted);">${esc(b.MusteriEmail || '')}</div></td>
                                    <td><strong>${esc(b.FilmAdi)}</strong><div style="font-size:0.74rem; color:var(--text-muted);">${esc(b.SinemaAdi)} • ${esc(b.Tarih)} ${esc(b.Saat)}</div></td>
                                    <td>${esc(b.SalonAdi)} — <strong style="color:var(--gold-light);">${esc(b.SiraNo)}${esc(b.KoltukNo)}</strong></td>
                                    <td><span class="badge badge-violet">${esc(b.BiletTipi)}</span> <strong>${fmtTL(b.UygulananFiyat)}</strong></td>
                                    <td>
                                        ${b.OdemeID
                                            ? `<span class="badge badge-muted">${esc(b.IslemNo || '#' + b.OdemeID)} • ${esc(b.OdemeYontemi)} (${esc(b.OdemeDurumu)})</span>`
                                            : `<button class="btn btn-emerald btn-sm" onclick="AdminApp.payTicket(${b.BiletID})">💳 Tahsil Et</button>`}
                                    </td>
                                    <td>
                                        <span class="badge ${b.BiletDurumu === 'Aktif' ? 'badge-emerald' : (b.BiletDurumu === 'Iptal' ? 'badge-crimson' : 'badge-gold')}">${esc(b.BiletDurumu)}</span>
                                    </td>
                                    <td style="display:flex; gap:0.35rem;">
                                        ${b.BiletDurumu === 'Aktif' ? `
                                            <button class="btn btn-ghost btn-sm" onclick="AdminApp.setTicketStatus(${b.BiletID}, 'Iade')">İade</button>
                                            <button class="btn btn-crimson btn-sm" onclick="AdminApp.setTicketStatus(${b.BiletID}, 'Iptal')">İptal</button>
                                        ` : `<button class="btn btn-ghost btn-sm" onclick="AdminApp.setTicketStatus(${b.BiletID}, 'Aktif')">Aktifleştir</button>`}
                                    </td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="panel-card">
                <h3 style="margin-bottom:0.85rem; font-size:1rem;">Ödeme Kayıtları — ODEMELER (${state.odemeler.length})</h3>
                <div class="table-wrap">
                    <table class="data-table">
                        <thead><tr><th>ID</th><th>İşlem No</th><th>Tarih</th><th>Yöntem</th><th>Tutar</th><th>Bilet Adedi</th><th>Durum</th><th>Açıklama</th></tr></thead>
                        <tbody>
                            ${state.odemeler.map(o => `
                                <tr>
                                    <td>#${o.OdemeID}</td>
                                    <td><code>${esc(o.IslemNo || '-')}</code></td>
                                    <td>${esc(o.OdemeTarihi)}</td>
                                    <td>${esc(o.OdemeYontemi)}</td>
                                    <td><strong>${fmtTL(o.Tutar)}</strong></td>
                                    <td>${o.BagliBiletSayisi}</td>
                                    <td><span class="badge ${o.OdemeDurumu === 'Basarili' ? 'badge-emerald' : (o.OdemeDurumu === 'Iptal' ? 'badge-crimson' : 'badge-gold')}">${esc(o.OdemeDurumu)}</span></td>
                                    <td style="color:var(--text-secondary); font-size:0.8rem;">${esc(o.Aciklama || '')}</td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    async function setTicketStatus(biletId, yeniDurum) {
        try {
            await api(`/api/biletler/${biletId}/durum`, {
                method: 'POST',
                body: JSON.stringify({ YeniDurum: yeniDurum })
            });
            await reloadAll(false);
            toast(`Bilet #${biletId} durumu '${yeniDurum}' olarak güncellendi.`, 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function payTicket(biletId) {
        const yontem = prompt('Tahsilat yöntemini giriniz (Kredi Kartı, Banka Kartı, Nakit):', 'Nakit');
        if (!yontem) return;
        try {
            await api('/api/biletler/odeme-tamamla', {
                method: 'POST',
                body: JSON.stringify({ BiletIDs: [biletId], OdemeYontemi: yontem, Aciklama: 'Admin Gişe Tahsilatı' })
            });
            await reloadAll(false);
            toast('Ödeme kaydı oluşturuldu ve bilete bağlandı.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    // =========================================================================
    // 7. MUSTERILER YÖNETİMİ
    // =========================================================================

    function renderMusteriler() {
        const main = document.getElementById('adminMainContent');
        main.innerHTML = `
            <div class="section-header">
                <h2>👥 Müşteri Yönetimi (MUSTERILER)</h2>
                <button class="btn btn-primary" onclick="AdminApp.openMusteriModal()">+ Yeni Müşteri Ekle</button>
            </div>
            <div class="panel-card">
                <div class="table-wrap">
                    <table class="data-table">
                        <thead><tr><th>ID</th><th>Ad Soyad</th><th>E-Posta</th><th>Telefon</th><th>Kayıt Tarihi</th><th>Aktif Bilet</th><th>Durum</th><th>İşlem</th></tr></thead>
                        <tbody>
                            ${state.musteriler.map(m => `
                                <tr>
                                    <td>#${m.MusteriID}</td>
                                    <td><strong>${esc(m.Ad)} ${esc(m.Soyad)}</strong></td>
                                    <td>${esc(m.Email || '-')}</td>
                                    <td>${esc(m.Telefon || '-')}</td>
                                    <td>${esc(m.KayitTarihi)}</td>
                                    <td>${m.ToplamBiletSayisi}</td>
                                    <td>${m.AktifMi ? '<span class="badge badge-emerald">Aktif</span>' : '<span class="badge badge-crimson">Pasif</span>'}</td>
                                    <td><button class="btn btn-ghost btn-sm" onclick="AdminApp.openMusteriModal(${m.MusteriID})">Düzenle</button></td>
                                </tr>`).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    function openMusteriModal(id = null) {
        const m = id ? state.musteriler.find(x => x.MusteriID === id) : null;
        document.getElementById('adminModalTitle').textContent = m ? `Müşteri Düzenle (#${m.MusteriID})` : 'Yeni Müşteri Ekle';
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group"><label>Ad *</label><input id="msAd" class="input" value="${esc(m?.Ad || '')}" /></div>
                <div class="field-group"><label>Soyad *</label><input id="msSoyad" class="input" value="${esc(m?.Soyad || '')}" /></div>
            </div>
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group"><label>E-Posta</label><input id="msEmail" class="input" value="${esc(m?.Email || '')}" /></div>
                <div class="field-group"><label>Telefon</label><input id="msTel" class="input" value="${esc(m?.Telefon || '')}" /></div>
            </div>
            <div class="form-grid-2" style="margin-bottom:1.1rem;">
                <div class="field-group"><label>Şifre (SHA-256 Hashlenir, boş bırakılırsa değişmez)</label><input type="password" id="msSifre" class="input" /></div>
                <div class="field-group">
                    <label>Durum</label>
                    <select id="msAktif" class="select">
                        <option value="true" ${m?.AktifMi !== false ? 'selected' : ''}>Aktif</option>
                        <option value="false" ${m?.AktifMi === false ? 'selected' : ''}>Pasif</option>
                    </select>
                </div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-primary" onclick="AdminApp.saveMusteri(${m ? m.MusteriID : 'null'})">💾 Kaydet</button>
            </div>
        `;
        openModal();
    }

    async function saveMusteri(id) {
        try {
            const payload = {
                Ad: document.getElementById('msAd').value.trim(),
                Soyad: document.getElementById('msSoyad').value.trim(),
                Email: document.getElementById('msEmail').value.trim() || null,
                Telefon: document.getElementById('msTel').value.trim() || null,
                Sifre: document.getElementById('msSifre').value || null,
                AktifMi: document.getElementById('msAktif').value === 'true'
            };
            await api(id ? `/api/admin/musteriler/${id}` : '/api/admin/musteriler', {
                method: id ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast('Müşteri kaydedildi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    // =========================================================================
    // 8. TURLER, OYUNCULAR & YONETMENLER
    // =========================================================================

    function renderKatalog() {
        const main = document.getElementById('adminMainContent');
        main.innerHTML = `
            <div class="section-header">
                <h2>🎭 Türler, Oyuncular & Yönetmenler (TURLER, OYUNCULAR, YONETMENLER)</h2>
                <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
                    <button class="btn btn-ghost btn-sm" onclick="AdminApp.openTurModal()">+ Yeni Tür</button>
                    <button class="btn btn-ghost btn-sm" onclick="AdminApp.openKisiModal('oyuncu')">+ Yeni Oyuncu</button>
                    <button class="btn btn-primary btn-sm" onclick="AdminApp.openKisiModal('yonetmen')">+ Yeni Yönetmen</button>
                </div>
            </div>

            <div class="form-grid-3">
                <div class="panel-card">
                    <h3 style="margin-bottom:0.75rem; font-size:0.98rem;">Film Türleri (${state.turler.length})</h3>
                    <div class="table-wrap" style="max-height:480px; overflow-y:auto;">
                        <table class="data-table">
                            <thead><tr><th>Tür</th><th>Film</th><th></th></tr></thead>
                            <tbody>
                                ${state.turler.map(t => `
                                    <tr>
                                        <td><strong>${esc(t.TurAdi)}</strong> ${!t.AktifMi ? '<span class="badge badge-crimson">Pasif</span>' : ''}</td>
                                        <td>${t.FilmSayisi}</td>
                                        <td><button class="btn btn-ghost btn-sm" onclick="AdminApp.openTurModal(${t.TurID})">Düzenle</button></td>
                                    </tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="panel-card">
                    <h3 style="margin-bottom:0.75rem; font-size:0.98rem;">Oyuncular (${state.oyuncular.length})</h3>
                    <div class="table-wrap" style="max-height:480px; overflow-y:auto;">
                        <table class="data-table">
                            <thead><tr><th>Ad Soyad</th><th>Uyruk</th><th></th></tr></thead>
                            <tbody>
                                ${state.oyuncular.map(o => `
                                    <tr>
                                        <td><strong>${esc(o.Ad)} ${esc(o.Soyad)}</strong> ${!o.AktifMi ? '<span class="badge badge-crimson">Pasif</span>' : ''}</td>
                                        <td>${esc(o.Uyruk || '-')}</td>
                                        <td><button class="btn btn-ghost btn-sm" onclick="AdminApp.openKisiModal('oyuncu', ${o.OyuncuID})">Düzenle</button></td>
                                    </tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="panel-card">
                    <h3 style="margin-bottom:0.75rem; font-size:0.98rem;">Yönetmenler (${state.yonetmenler.length})</h3>
                    <div class="table-wrap" style="max-height:480px; overflow-y:auto;">
                        <table class="data-table">
                            <thead><tr><th>Ad Soyad</th><th>Uyruk</th><th></th></tr></thead>
                            <tbody>
                                ${state.yonetmenler.map(y => `
                                    <tr>
                                        <td><strong>${esc(y.Ad)} ${esc(y.Soyad)}</strong> ${!y.AktifMi ? '<span class="badge badge-crimson">Pasif</span>' : ''}</td>
                                        <td>${esc(y.Uyruk || '-')}</td>
                                        <td><button class="btn btn-ghost btn-sm" onclick="AdminApp.openKisiModal('yonetmen', ${y.YonetmenID})">Düzenle</button></td>
                                    </tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }

    function openTurModal(id = null) {
        const t = id ? state.turler.find(x => x.TurID === id) : null;
        document.getElementById('adminModalTitle').textContent = t ? `Türü Düzenle (#${t.TurID})` : 'Yeni Film Türü Ekle';
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group"><label>Tür Adı *</label><input id="trAd" class="input" value="${esc(t?.TurAdi || '')}" /></div>
                <div class="field-group">
                    <label>Durum</label>
                    <select id="trAktif" class="select">
                        <option value="true" ${t?.AktifMi !== false ? 'selected' : ''}>Aktif</option>
                        <option value="false" ${t?.AktifMi === false ? 'selected' : ''}>Pasif</option>
                    </select>
                </div>
            </div>
            <div class="field-group" style="margin-bottom:1.1rem;"><label>Açıklama</label><input id="trAciklama" class="input" value="${esc(t?.Aciklama || '')}" /></div>
            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-primary" onclick="AdminApp.saveTur(${t ? t.TurID : 'null'})">💾 Kaydet</button>
            </div>
        `;
        openModal();
    }

    async function saveTur(id) {
        try {
            const payload = {
                TurAdi: document.getElementById('trAd').value.trim(),
                Aciklama: document.getElementById('trAciklama').value.trim() || null,
                AktifMi: document.getElementById('trAktif').value === 'true'
            };
            await api(id ? `/api/admin/turler/${id}` : '/api/admin/turler', {
                method: id ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast('Film türü kaydedildi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function openKisiModal(kind, id = null) {
        const list = kind === 'oyuncu' ? state.oyuncular : state.yonetmenler;
        const item = id ? list.find(x => (kind === 'oyuncu' ? x.OyuncuID : x.YonetmenID) === id) : null;
        const titleLabel = kind === 'oyuncu' ? 'Oyuncu' : 'Yönetmen';

        document.getElementById('adminModalTitle').textContent = item ? `${titleLabel} Düzenle` : `Yeni ${titleLabel} Ekle`;
        document.getElementById('adminModalBody').innerHTML = `
            <div class="form-grid-2" style="margin-bottom:0.9rem;">
                <div class="field-group"><label>Ad *</label><input id="ksAd" class="input" value="${esc(item?.Ad || '')}" /></div>
                <div class="field-group"><label>Soyad *</label><input id="ksSoyad" class="input" value="${esc(item?.Soyad || '')}" /></div>
            </div>
            <div class="form-grid-3" style="margin-bottom:1.1rem;">
                <div class="field-group"><label>Doğum Tarihi</label><input type="date" id="ksDob" class="input" value="${esc(item?.DogumTarihi || '')}" /></div>
                <div class="field-group"><label>Uyruk</label><input id="ksUyruk" class="input" value="${esc(item?.Uyruk || 'Türk')}" /></div>
                <div class="field-group">
                    <label>Durum</label>
                    <select id="ksAktif" class="select">
                        <option value="true" ${item?.AktifMi !== false ? 'selected' : ''}>Aktif</option>
                        <option value="false" ${item?.AktifMi === false ? 'selected' : ''}>Pasif</option>
                    </select>
                </div>
            </div>
            <div style="display:flex; justify-content:flex-end; gap:0.65rem;">
                <button class="btn btn-ghost" onclick="AdminApp.closeModal()">İptal</button>
                <button class="btn btn-primary" onclick="AdminApp.saveKisi('${kind}', ${id || 'null'})">💾 Kaydet</button>
            </div>
        `;
        openModal();
    }

    async function saveKisi(kind, id) {
        try {
            const payload = {
                Ad: document.getElementById('ksAd').value.trim(),
                Soyad: document.getElementById('ksSoyad').value.trim(),
                DogumTarihi: document.getElementById('ksDob').value || null,
                Uyruk: document.getElementById('ksUyruk').value.trim() || null,
                AktifMi: document.getElementById('ksAktif').value === 'true'
            };
            const endpoint = kind === 'oyuncu' ? 'oyuncular' : 'yonetmenler';
            await api(id ? `/api/admin/${endpoint}/${id}` : `/api/admin/${endpoint}`, {
                method: id ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            });
            closeModal();
            await reloadAll(false);
            toast('Kayıt güncellendi.', 'success');
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    // =========================================================================
    // 9. VERİTABANI BAĞLANTI & CANLI TABLO SAYILARI
    // =========================================================================

    function renderVeritabani() {
        const s = state.dbStatus;
        const main = document.getElementById('adminMainContent');
        const rows = Object.entries(s?.TableCounts || {}).map(([tbl, cnt]) =>
            `<tr><td><code>${esc(tbl)}</code></td><td><strong>${cnt} kayıt</strong></td></tr>`
        ).join('');

        main.innerHTML = `
            <div class="section-header">
                <div>
                    <h2>🗄️ MS SQL Server (SinemaDB) Bağlantı ve Şema Doğrulama</h2>
                    <p style="color:var(--text-secondary); font-size:0.86rem;">
                        Doğrudan SSMS üzerinden <code>INSERT</code> / <code>UPDATE</code> / <code>DELETE</code> yaptığınızda "Canlı Veriyi Yenile" butonu veya sayfa yenilemesi ile tüm değişiklikler anında arayüze yansır.
                    </p>
                </div>
            </div>

            <div class="form-grid-2">
                <div class="panel-card">
                    <h3 style="margin-bottom:0.85rem; font-size:1rem;">SQL Server Bağlantı Yapılandırması</h3>
                    ${s?.ErrorMessage ? `<div style="padding:0.75rem; background:rgba(225,29,72,0.15); border:1px solid var(--crimson); border-radius:8px; color:#fda4af; font-size:0.85rem; margin-bottom:0.85rem;">${esc(s.ErrorMessage)}</div>` : ''}
                    <div class="field-group" style="margin-bottom:0.75rem;">
                        <label>Sunucu Adı (Server / Instance)</label>
                        <input id="admSqlServer" class="input" value="${esc(s?.ActiveServer || 'localhost')}" />
                    </div>
                    <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
                        <button class="btn btn-primary btn-sm" onclick="AdminApp.saveConnection()">💾 Bağlantıyı Kaydet</button>
                        <button class="btn btn-emerald btn-sm" onclick="AdminApp.initSqlScript()">⚡ SinemaDB.sql'i Çalıştır (Kur / Sıfırla)</button>
                    </div>
                </div>

                <div class="panel-card">
                    <h3 style="margin-bottom:0.85rem; font-size:1rem;">Tablo Kayıt Sayıları (15 Tablo)</h3>
                    <div class="table-wrap">
                        <table class="data-table">
                            <thead><tr><th>Tablo Adı</th><th>Canlı Kayıt Sayısı</th></tr></thead>
                            <tbody>${rows || '<tr><td colspan="2">Veritabanı bağlantısı bekleniyor...</td></tr>'}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }

    async function saveConnection() {
        try {
            const srv = document.getElementById('admSqlServer').value.trim();
            await api('/api/db/connection', {
                method: 'POST',
                body: JSON.stringify({ Server: srv, AuthMode: 'Windows', Username: null, Password: null })
            });
            await reloadAll(true);
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    async function initSqlScript() {
        if (!confirm('SinemaDB.sql çalıştırılarak tüm tablolar ve örnek veriler yeniden oluşturulacaktır. Onaylıyor musunuz?')) return;
        try {
            const res = await api('/api/db/init', { method: 'POST' });
            toast(res.Message, 'success');
            await reloadAll(false);
        } catch (err) {
            toast(err.message, 'error');
        }
    }

    function openModal() {
        document.getElementById('adminModal').classList.add('open');
    }

    function closeModal() {
        document.getElementById('adminModal').classList.remove('open');
    }

    document.addEventListener('DOMContentLoaded', init);

    return {
        switchSection,
        reloadAll,
        openFilmModal,
        toggleFilmChip,
        addCastRow,
        removeCastRow,
        updateCastRow,
        saveFilm,
        openSeansModal,
        onSeansSalonOrDateChange,
        saveSeans,
        applyWednesdayWizard,
        openFiyatModal,
        saveFiyat,
        loadSeatEditor,
        cycleKoltuk,
        openSeatGeneratorModal,
        runSeatGenerator,
        openSinemaModal,
        saveSinema,
        openSalonModal,
        saveSalon,
        setTicketStatus,
        payTicket,
        openMusteriModal,
        saveMusteri,
        openTurModal,
        saveTur,
        openKisiModal,
        saveKisi,
        saveConnection,
        initSqlScript,
        closeModal
    };
})();
