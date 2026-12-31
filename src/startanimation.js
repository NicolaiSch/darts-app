    (() => {
        const scene = document.getElementById('start-scene');
        const end = () => { scene.remove(); document.removeEventListener('keydown', end); };
        // Startanimation: Pfeil trifft das Bull und wird zum Schrägstrich im N des App-Symbols
        const START_LENGTH = 3;
        function drawStart(ctx, W, H, t) {
            const clamp = v => Math.max(0, Math.min(1, v));
            const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
            const out = v => 1 - Math.pow(1 - clamp(v), 3);
            const spring = v => v <= 0 ? 0 : 1 - Math.exp(-7 * v) * Math.cos(9 * v);
            const rand = i => { const v = Math.sin(i * 91.7 + 4.3) * 43758.5453; return v - Math.floor(v); };
            const HIT = 1.15;
            const leave = smooth((t - 2.62) / .38);
            const cx = W / 2, cy = H * .45, R = Math.min(W * .43, H * .36);
            const k = Math.min(W * .56, H * .34, 300) / 304;
            // Zum Schluss blendet die ganze Fläche aus und gibt die App frei
            ctx.canvas.style.opacity = 1 - leave;
            ctx.clearRect(0, 0, W, H);
            ctx.save();
            ctx.globalAlpha = 1;
            let g = ctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, '#1c1c21'); g.addColorStop(.75, '#000');
            ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

            const since = t - HIT, quake = since > 0 ? Math.exp(-since * 9) : 0;
            const away = smooth((t - 1.5) / .5);

            // Scheibe: baut sich im Kreis auf und fliegt nach dem Treffer auseinander
            if (away < 1) {
                const order = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
                const step = Math.PI / 10;
                ctx.save();
                ctx.translate(cx + Math.sin(since * 70) * 9 * quake, cy + Math.cos(since * 62) * 9 * quake);
                ctx.rotate((1 - out(t / .8)) * -.7);
                const push = 1 - .035 * quake;
                ctx.scale(push, push);
                for (let i = 0; i < 20; i++) {
                    const come = out((t - i * .022) / .42);
                    if (come <= 0) continue;
                    const mid = i * step - Math.PI / 2, a = mid - step / 2, b = mid + step / 2;
                    const fly = away * R * (.5 + .7 * rand(i)) + (1 - come) * R * .35;
                    ctx.save();
                    ctx.globalAlpha = come * (1 - away);
                    ctx.translate(Math.cos(mid) * fly, Math.sin(mid) * fly);
                    ctx.rotate(away * (rand(i + 30) - .5) * .9);
                    const ring = (r0, r1, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, 0, r1 * R, a, b); ctx.arc(0, 0, r0 * R, b, a, true); ctx.closePath(); ctx.fill(); };
                    const even = i % 2 === 0;
                    ring(.11, .8, even ? '#2a2a2e' : '#e9e9ee');
                    ring(.47, .53, even ? '#d3252b' : '#0a84ff');
                    ring(.76, .82, even ? '#d3252b' : '#0a84ff');
                    ctx.fillStyle = '#f5f5f7'; ctx.font = `600 ${R * .1}px -apple-system, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText(order[i], Math.cos(mid) * R * .92, Math.sin(mid) * R * .92);
                    ctx.restore();
                }
                const bull = out((t - .3) / .4);
                ctx.globalAlpha = (1 - away);
                ctx.fillStyle = '#0a84ff'; ctx.beginPath(); ctx.arc(0, 0, R * .1 * bull, 0, 7); ctx.fill();
                ctx.fillStyle = '#d3252b'; ctx.beginPath(); ctx.arc(0, 0, R * .05 * bull, 0, 7); ctx.fill();
                ctx.restore();
            }

            // Einschlag: Lichtring und Funken
            if (since > 0 && since < .6) {
                const q = since / .6;
                ctx.strokeStyle = `rgba(100,180,255,${(1 - q) * .9})`; ctx.lineWidth = 6 * (1 - q) + 1;
                ctx.beginPath(); ctx.arc(cx, cy, R * (.08 + 1.1 * out(q)), 0, 7); ctx.stroke();
                for (let i = 0; i < 22; i++) {
                    const a = rand(i) * 6.28, d = R * out(q) * (.25 + .75 * rand(i + 40));
                    ctx.fillStyle = `rgba(${i % 3 ? '255,255,255' : '90,175,255'},${1 - q})`;
                    ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d + q * q * 26, 2.6 * (1 - q) + .6, 0, 7); ctx.fill();
                }
            }

            // Das N: der Pfeil wandert von der Scheibe an seinen Platz im Symbol
            const move = smooth((t - 1.55) / .5);
            const zoom = 1 + .22 * leave;
            const tipX = cx + 98 * k * move, tipY = cy + (132 * k - H * .03) * move;
            ctx.save();
            ctx.translate(cx, cy); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
            [[104, 1.72], [352, 1.8]].forEach(([x, at]) => {
                const grow = spring((t - at) / .75);
                if (grow <= 0) return;
                const h = 264 * grow * k, bx = tipX + (x - 354) * k, by = tipY - 132 * k;
                ctx.fillStyle = '#fff'; ctx.globalAlpha = clamp(grow * 2);
                ctx.beginPath(); ctx[ctx.roundRect ? 'roundRect' : 'rect'](bx, by - h / 2, 56 * k, h, 17 * k); ctx.fill();
            });
            ctx.globalAlpha = 1;
            const dart = (back, size, alpha, gap) => {
                // back: Abstand vom Ziel entlang der Flugrichtung
                ctx.save();
                ctx.translate(tipX - .601 * back, tipY - .799 * back);
                ctx.rotate(since > 0 ? Math.sin(since * 48) * .07 * Math.exp(-since * 7) : 0);
                ctx.scale(k * size, k * size); ctx.translate(-354, -388);
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                [[195, 118], [246, 184], [240, 221], [257, 243], [271, 247], [327, 322], [354, 386], [299, 342], [243, 266], [243, 251], [227, 231], [189, 227], [140, 160], [181, 155]].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
                ctx.closePath(); ctx.lineJoin = 'round';
                if (gap > 0) { ctx.strokeStyle = '#0b0b0d'; ctx.lineWidth = 24 * gap; ctx.stroke(); }
                const f = ctx.createLinearGradient(170, 130, 340, 380); f.addColorStop(0, '#5ab4ff'); f.addColorStop(1, '#0a6cff');
                ctx.fillStyle = f; ctx.strokeStyle = f; ctx.lineWidth = 5; ctx.stroke(); ctx.fill();
                ctx.restore();
            };
            const FROM = HIT - .4;
            if (t > FROM) {
                const fly = v => { const q = clamp((v - FROM) / .4); return 1 - Math.pow(q, 1.6); };
                const far = Math.hypot(W, H) * .85;
                if (since < .08) for (let i = 6; i > 0; i--) { const r = fly(t - i * .014); if (t - i * .014 > FROM) dart(r * far, 1 + r * 1.7, .1, 0); }
                const r = fly(t);
                dart(r * far, 1 + r * 1.7, 1, smooth((t - 1.6) / .3));
            }
            // Schriftzug
            const word = smooth((t - 2) / .35);
            ctx.globalAlpha = word;
            ctx.fillStyle = '#f5f5f7'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
            ctx.font = `700 ${Math.min(34, W * .085)}px -apple-system, "SF Pro Display", system-ui, sans-serif`;
            ctx.fillText('Darts by Nico', cx, cy + 132 * k + Math.min(64, H * .1) + (1 - word) * 14);
            ctx.restore();
            ctx.restore();
        }

        let started = Date.now();
        try {
            // Nach einem Update lädt sich die App neu: dann geht es an derselben Stelle weiter
            const before = Number(sessionStorage.getItem('darts_start'));
            const reload = (performance.getEntriesByType('navigation')[0] || {}).type === 'reload';
            if (before && (reload || started - before < START_LENGTH * 1000)) started = before;
            else sessionStorage.setItem('darts_start', String(started));
            const saved = JSON.parse(localStorage.getItem('darts_by_nico_v1')) || {};
            // Ein laufendes Match soll sofort bereitstehen
            if (saved.activeGame || (saved.cfg && saved.cfg.startAnim === false)) return end();
        } catch { /* ohne Speicher läuft die Animation einfach */ }
        if (Date.now() - started >= START_LENGTH * 1000 || matchMedia('(prefers-reduced-motion: reduce)').matches) return end();
        scene.addEventListener('click', end);
        document.addEventListener('keydown', end);
        const canvas = scene.firstChild;
        const ctx = canvas.getContext('2d');
        const frame = () => {
            if (!scene.isConnected) return;
            const t = (Date.now() - started) / 1000;
            if (t < 0 || t >= START_LENGTH) return end();
            try {
                const width = scene.clientWidth, height = scene.clientHeight, ratio = Math.min(2, window.devicePixelRatio || 1);
                if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
                    canvas.width = Math.round(width * ratio);
                    canvas.height = Math.round(height * ratio);
                }
                ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
                scene.style.background = t > 2.6 ? 'none' : '#000';
                drawStart(ctx, width, height, t);
            } catch { return end(); }
            requestAnimationFrame(frame);
        };
        frame();
    })();
