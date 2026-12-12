// ============================================================================
// CINEVERSE PRO - Dinamik Sinematik Afiş (Poster) Motoru
// SinemaDB.sql içindeki https://example.com/... URL'lerini veya yeni eklenen
// filmleri estetik sinema afişlerine dönüştürür; gerçek resim URL'lerini doğrudan yükler.
// ============================================================================

window.PosterEngine = (function () {
    const THEMES = [
        { match: /oppenheimer/i, bg1: '#0a0502', bg2: '#7c2d12', accent: '#f97316', glow: '#fbbf24', motif: 'atomic', tag: 'BIOGRAPHY • IMAX 70MM' },
        { match: /dune/i, bg1: '#140c04', bg2: '#78350f', accent: '#f59e0b', glow: '#fde68a', motif: 'dunes', tag: 'SCI-FI EPIC • ARRAKIS' },
        { match: /kuru otlar/i, bg1: '#0f172a', bg2: '#422006', accent: '#eab308', glow: '#fef08a', motif: 'steppe', tag: 'CANNES SELECTION • DRAM' },
        { match: /yedinci ko[gğ]u[sş]/i, bg1: '#0c1222', bg2: '#1e3a8a', accent: '#60a5fa', glow: '#fde047', motif: 'stars', tag: 'DUYGUSAL • MUCİZE HİKAYE' },
        { match: /[oö]l[uü]ml[uü] d[uü]nya/i, bg1: '#18051c', bg2: '#831843', accent: '#f43f5e', glow: '#fb7185', motif: 'neon', tag: 'AKSİYON • KOMEDİ' },
        { match: /inside out|kafa kar[ıi][sş][ıi]kl[ıi][gğ][ıi]/i, bg1: '#170d2e', bg2: '#4c1d95', accent: '#a855f7', glow: '#38bdf8', motif: 'orbs', tag: 'PIXAR ANIMATION • AİLE' },
        { match: /ayla/i, bg1: '#1a0808', bg2: '#7f1d1d', accent: '#ef4444', glow: '#fca5a5', motif: 'crescent', tag: 'GERÇEK HİKAYE • TARİH' },
        { match: /gladyat[oö]r|gladiator/i, bg1: '#140a05', bg2: '#57190c', accent: '#d97706', glow: '#fcd34d', motif: 'colosseum', tag: 'ROMA İMPARATORLUĞU • AKSİYON' }
    ];

    const FALLBACK_PALETTES = [
        { bg1: '#090d16', bg2: '#1e293b', accent: '#f59e0b', glow: '#fbbf24', motif: 'spotlight' },
        { bg1: '#130712', bg2: '#4c0519', accent: '#e11d48', glow: '#fda4af', motif: 'spotlight' },
        { bg1: '#041311', bg2: '#064e3b', accent: '#10b981', glow: '#6ee7b7', motif: 'spotlight' },
        { bg1: '#0c0a1d', bg2: '#312e81', accent: '#818cf8', glow: '#c7d2fe', motif: 'spotlight' }
    ];

    function escapeXml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }

    function wrapTitle(title, maxCharsPerLine = 16) {
        const words = String(title || 'Sinema Filmi').trim().split(/\s+/);
        const lines = [];
        let current = '';
        for (const w of words) {
            if ((current + ' ' + w).trim().length <= maxCharsPerLine || !current) {
                current = (current + ' ' + w).trim();
            } else {
                lines.push(current);
                current = w;
            }
        }
        if (current) lines.push(current);
        return lines.slice(0, 3);
    }

    function renderMotif(motif, accent, glow) {
        switch (motif) {
            case 'atomic':
                return `
                    <circle cx="200" cy="240" r="105" fill="${accent}" opacity="0.22"/>
                    <circle cx="200" cy="240" r="65" fill="${glow}" opacity="0.35"/>
                    <circle cx="200" cy="240" r="26" fill="#fff7ed" opacity="0.85"/>
                    <ellipse cx="200" cy="240" rx="150" ry="36" fill="none" stroke="${glow}" stroke-width="1.5" opacity="0.45" transform="rotate(-18 200 240)"/>
                    <ellipse cx="200" cy="240" rx="150" ry="36" fill="none" stroke="${accent}" stroke-width="1.5" opacity="0.45" transform="rotate(24 200 240)"/>
                    <path d="M90 380 L200 295 L310 380 Z" fill="#070402" opacity="0.85"/>`;
            case 'dunes':
                return `
                    <circle cx="265" cy="145" r="34" fill="${glow}" opacity="0.8"/>
                    <circle cx="145" cy="185" r="16" fill="${accent}" opacity="0.65"/>
                    <path d="M0 320 Q110 250 230 305 T400 285 L400 460 L0 460 Z" fill="${accent}" opacity="0.35"/>
                    <path d="M0 365 Q160 295 290 350 T400 335 L400 500 L0 500 Z" fill="#1c0d04" opacity="0.88"/>`;
            case 'steppe':
                return `
                    <path d="M0 290 Q120 265 240 290 T400 275 L400 500 L0 500 Z" fill="#fefce8" opacity="0.14"/>
                    <g stroke="${glow}" stroke-width="1.6" opacity="0.55">
                        <line x1="80" y1="360" x2="95" y2="250"/><line x1="115" y1="365" x2="108" y2="268"/>
                        <line x1="275" y1="355" x2="292" y2="242"/><line x1="305" y1="362" x2="318" y2="265"/>
                    </g>
                    <circle cx="200" cy="215" r="46" fill="${accent}" opacity="0.22"/>`;
            case 'stars':
                return `
                    <circle cx="110" cy="140" r="2.5" fill="#fff"/><circle cx="280" cy="120" r="3" fill="${glow}"/>
                    <circle cx="215" cy="165" r="2" fill="#fff"/><circle cx="320" cy="205" r="2.5" fill="#fff"/>
                    <circle cx="85" cy="220" r="2" fill="${glow}"/><circle cx="165" cy="110" r="1.8" fill="#fff"/>
                    <path d="M200 155 L212 190 L248 190 L219 211 L230 245 L200 224 L170 245 L181 211 L152 190 L188 190 Z" fill="${glow}" opacity="0.65"/>`;
            case 'neon':
                return `
                    <polygon points="200,115 315,305 85,305" fill="none" stroke="${accent}" stroke-width="4" opacity="0.7"/>
                    <polygon points="200,145 290,295 110,295" fill="none" stroke="${glow}" stroke-width="2" opacity="0.55"/>
                    <circle cx="200" cy="235" r="42" fill="${accent}" opacity="0.3"/>`;
            case 'orbs':
                return `
                    <circle cx="145" cy="195" r="52" fill="#facc15" opacity="0.65"/>
                    <circle cx="255" cy="185" r="46" fill="#f97316" opacity="0.65"/>
                    <circle cx="195" cy="265" r="48" fill="#38bdf8" opacity="0.55"/>
                    <circle cx="255" cy="270" r="34" fill="#ec4899" opacity="0.55"/>
                    <circle cx="135" cy="275" r="32" fill="#a855f7" opacity="0.55"/>`;
            case 'crescent':
                return `
                    <path d="M225 135 A75 75 0 1 0 285 255 A60 60 0 1 1 225 135 Z" fill="${glow}" opacity="0.78"/>
                    <polygon points="265,175 271,192 289,192 275,202 280,219 265,209 250,219 255,202 241,192 259,192" fill="${glow}" opacity="0.85"/>`;
            case 'colosseum':
                return `
                    <circle cx="200" cy="215" r="88" fill="none" stroke="${accent}" stroke-width="3" opacity="0.55"/>
                    <path d="M95 315 L305 315 L290 220 L110 220 Z" fill="#1a0904" opacity="0.7" stroke="${glow}" stroke-width="1.5"/>
                    <rect x="132" y="242" width="22" height="50" rx="11" fill="${accent}" opacity="0.55"/>
                    <rect x="189" y="242" width="22" height="50" rx="11" fill="${accent}" opacity="0.55"/>
                    <rect x="246" y="242" width="22" height="50" rx="11" fill="${accent}" opacity="0.55"/>`;
            default:
                return `
                    <polygon points="200,70 65,360 335,360" fill="${glow}" opacity="0.12"/>
                    <circle cx="200" cy="215" r="68" fill="none" stroke="${accent}" stroke-width="2" opacity="0.5"/>
                    <circle cx="200" cy="215" r="34" fill="${accent}" opacity="0.28"/>`;
        }
    }

    function generateSvgDataUri(film) {
        const title = film?.FilmAdi || 'Sinema Filmi';
        let theme = THEMES.find(t => t.match.test(title));
        if (!theme) {
            let hash = 0;
            for (let i = 0; i < title.length; i++) hash = ((hash << 5) - hash) + title.charCodeAt(i);
            const fb = FALLBACK_PALETTES[Math.abs(hash) % FALLBACK_PALETTES.length];
            const turText = (film?.Turler || []).map(x => x.TurAdi).slice(0, 2).join(' • ').toUpperCase();
            theme = { ...fb, tag: turText || 'CINEVERSE SELECTION' };
        }

        const lines = wrapTitle(title, 15);
        const startY = 420 - (lines.length - 1) * 34;
        const titleSvg = lines.map((ln, idx) =>
            `<text x="200" y="${startY + idx * 38}" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, system-ui, sans-serif" font-weight="800" font-size="30" letter-spacing="0.5">${escapeXml(ln.toUpperCase())}</text>`
        ).join('');

        const director = (film?.Yonetmenler && film.Yonetmenler.length > 0)
            ? `YÖNETMEN: ${film.Yonetmenler.map(y => `${y.Ad} ${y.Soyad}`).join(', ').toUpperCase()}`
            : (film?.OrijinalAdi ? film.OrijinalAdi.toUpperCase() : '');

        const metaLine = [
            film?.Sure ? `${film.Sure} DK` : '',
            film?.Dil ? film.Dil.toUpperCase() : '',
            film?.YasSiniri ? film.YasSiniri : ''
        ].filter(Boolean).join('  •  ');

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600" width="400" height="600">
            <defs>
                <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${theme.bg1}"/>
                    <stop offset="52%" stop-color="${theme.bg2}"/>
                    <stop offset="100%" stop-color="#05060a"/>
                </linearGradient>
                <linearGradient id="vignette" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#000" stop-opacity="0.35"/>
                    <stop offset="45%" stop-color="#000" stop-opacity="0"/>
                    <stop offset="85%" stop-color="#05060a" stop-opacity="0.92"/>
                    <stop offset="100%" stop-color="#05060a" stop-opacity="1"/>
                </linearGradient>
            </defs>
            <rect width="400" height="600" fill="url(#bgGrad)"/>
            ${renderMotif(theme.motif, theme.accent, theme.glow)}
            <rect width="400" height="600" fill="url(#vignette)"/>
            <rect x="18" y="18" width="364" height="564" rx="8" fill="none" stroke="${theme.accent}" stroke-opacity="0.28" stroke-width="1"/>
            <text x="200" y="48" text-anchor="middle" fill="${theme.glow}" font-family="Segoe UI, system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="3">${escapeXml(theme.tag)}</text>
            ${titleSvg}
            <line x1="135" y1="492" x2="265" y2="492" stroke="${theme.accent}" stroke-opacity="0.6" stroke-width="1.5"/>
            <text x="200" y="520" text-anchor="middle" fill="#cbd5e1" font-family="Segoe UI, system-ui, sans-serif" font-size="11.5" font-weight="600" letter-spacing="1.4">${escapeXml(director)}</text>
            <text x="200" y="552" text-anchor="middle" fill="${theme.glow}" font-family="Segoe UI, system-ui, sans-serif" font-size="11" font-weight="700" letter-spacing="2">${escapeXml(metaLine)}</text>
        </svg>`;

        return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    }

    function isPlaceholderUrl(url) {
        if (!url || typeof url !== 'string') return true;
        const trimmed = url.trim();
        if (!trimmed) return true;
        if (/example\.com/i.test(trimmed)) return true;
        return false;
    }

    function getPosterSrc(film) {
        if (!isPlaceholderUrl(film?.PosterURL)) {
            return film.PosterURL.trim();
        }
        return generateSvgDataUri(film);
    }

    return {
        getPosterSrc,
        generateSvgDataUri,
        isPlaceholderUrl
    };
})();
