        function triggerSub26IfNeeded(points) {
            if (points !== 26 || !sub26On() || !game || !isX01Mode()) return;
            endSub26(true);
            stopCues();
            triggerSub26IfNeeded._stop = playSounds(['sub']);
            const scene = document.getElementById('sub26-scene');
            const canvas = scene.querySelector('canvas');
            const ctx = canvas.getContext('2d');
            scene.classList.remove('hidden');
            // Wer Bewegungen am Gerät reduziert hat, sieht ein Standbild
            const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
            const start = performance.now();
            const frame = () => {
                const t = (performance.now() - start) / 1000;
                if (t >= SUB_LENGTH) {
                    endSub26(false);
                    return;
                }
                const { width, height } = scene.getBoundingClientRect();
                const ratio = Math.min(2, window.devicePixelRatio || 1);
                if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
                    canvas.width = Math.round(width * ratio);
                    canvas.height = Math.round(height * ratio);
                }
                ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
                drawSub(ctx, width, height, still ? 2 : t);
                triggerSub26IfNeeded._frame = requestAnimationFrame(frame);
            };
            frame();
        }

        function endSub26(silence) {
            cancelAnimationFrame(triggerSub26IfNeeded._frame);
            document.getElementById('sub26-scene').classList.add('hidden');
            if (silence && triggerSub26IfNeeded._stop) triggerSub26IfNeeded._stop();
            triggerSub26IfNeeded._stop = null;
        }

        // Zeichnet ein Bild der U-Boot-Szene zum Zeitpunkt t (Sekunden)
        const SUB_LENGTH = 5;
        const DIVE_AT = 2.6;
        function drawSub(ctx, W, H, t) {
            const clamp = v => Math.max(0, Math.min(1, v));
            const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
            const out = v => 1 - Math.pow(1 - clamp(v), 3);
            const rand = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
            const show = smooth(t / .6) * (1 - smooth((t - 4.45) / .55));
            const surface = H - H * .57 * show;
            const amp = Math.min(9, H * .011);
            const wave = (x, time, shift = 0) => amp * (Math.sin(x * .017 - time * 2.1 + shift) + .55 * Math.sin(x * .031 - time * 2.9 + shift * 2));
            const S = Math.min(W * .66, H * .5, 440) / 240;
            const at = time => {
                const dive = clamp((time - DIVE_AT) / 1.8);
                const d = dive * dive * (1.6 - .6 * dive);
                const x = -W * .45 + (W * .95) * out((time - .2) / 2.1) + W * .16 * d;
                const calm = 1 - smooth(dive * 3);
                return {
                    x, d, y: H * .43 + H * .57 * (1 - smooth(time / .6)) + (wave(x, time) * .8 - 4 * S) * calm + d * (H * .57 + 130 * S),
                    r: (Math.cos(x * .017 - time * 2.1) * -.035) * calm + .3 * smooth(dive * 2.2) * (1 - .45 * smooth((dive - .55) * 2.2))
                };
            };
            const body = (shift, lift) => {
                ctx.beginPath(); ctx.moveTo(0, H + 2);
                for (let x = 0; x <= W + 6; x += 6) ctx.lineTo(x, surface - lift + wave(x, t, shift));
                ctx.lineTo(W + 6, H + 2); ctx.closePath();
            };
            ctx.clearRect(0, 0, W, H);
            ctx.fillStyle = `rgba(3,10,22,${.62 * show})`; ctx.fillRect(0, 0, W, H);

            // Hintere Wellen und Wasser
            body(2.4, amp * 1.9); ctx.fillStyle = '#0b5fa5'; ctx.fill();
            let g = ctx.createLinearGradient(0, surface, 0, H);
            g.addColorStop(0, '#0f7cc4'); g.addColorStop(.45, '#0a4f8f'); g.addColorStop(1, '#05254d');
            body(0, 0); ctx.fillStyle = g; ctx.fill();
            ctx.save(); body(0, 0); ctx.clip();
            // Lichtstrahlen
            for (let i = 0; i < 5; i++) {
                const x = W * (.05 + i * .24) + Math.sin(t * .5 + i * 2) * W * .03, w = W * (.05 + .05 * rand(i));
                const l = ctx.createLinearGradient(0, surface, 0, surface + H * .45);
                l.addColorStop(0, 'rgba(190,232,255,.2)'); l.addColorStop(1, 'rgba(190,232,255,0)');
                ctx.fillStyle = l; ctx.beginPath(); ctx.moveTo(x, surface - 20); ctx.lineTo(x + w, surface - 20);
                ctx.lineTo(x + w * 2 - W * .14, H); ctx.lineTo(x - W * .16, H); ctx.fill();
            }
            ctx.restore();

            const p = at(t);
            // Sonarwellen, passend zu den drei Tönen
            ctx.save(); body(0, 0); ctx.clip();
            [1.2, 2.3, 3.4].forEach(ping => {
                const from = at(ping);
                for (let i = 0; i < 3; i++) {
                    const q = (t - ping - i * .14) / 1.2;
                    if (q <= 0 || q >= 1) continue;
                    ctx.strokeStyle = `rgba(150,235,255,${.75 * (1 - q) * (1 - q)})`; ctx.lineWidth = 3 * S;
                    ctx.beginPath(); ctx.arc(from.x + 60 * S, from.y + 26 * S, 24 * S + out(q) * W * .75, 0, 7); ctx.stroke();
                }
            });
            ctx.restore();

            drawHull(ctx, p, S, t, clamp((t - DIVE_AT) / .7));

            // Vorderes Wasser liegt durchscheinend über dem Rumpf
            ctx.save();
            g = ctx.createLinearGradient(0, surface, 0, H);
            g.addColorStop(0, 'rgba(20,130,200,.42)'); g.addColorStop(.5, 'rgba(8,72,132,.4)'); g.addColorStop(1, 'rgba(4,30,64,.78)');
            body(0, 0); ctx.fillStyle = g; ctx.fill();
            ctx.beginPath();
            for (let x = 0; x <= W + 6; x += 6) ctx[x ? 'lineTo' : 'moveTo'](x, surface + wave(x, t));
            ctx.strokeStyle = 'rgba(215,242,255,.85)'; ctx.lineWidth = 2.5; ctx.stroke();
            ctx.restore();

            // Gischt an Bug und Heck, beim Abtauchen Schaum über dem Turm
            const speed = clamp((2.4 - t) / 1.6) * clamp((t - .35) / .25);
            for (let i = 0; i < 26; i++) {
                const life = (t * (1.3 + rand(i)) + rand(i + 50)) % 1, bow = i % 2;
                const x = p.x + (bow ? 108 + life * 26 : -112 - life * 95) * S, y = surface + wave(x, t) - Math.sin(life * 3.14) * (bow ? 20 : 7) * S * rand(i + 9);
                ctx.fillStyle = `rgba(255,255,255,${speed * (1 - life) * .85})`; ctx.beginPath(); ctx.arc(x, y, (2 + 4 * rand(i + 20)) * S, 0, 7); ctx.fill();
            }
            const foam = smooth((t - DIVE_AT - .2) / .3) * (1 - smooth((t - 3.8) / .6));
            for (let i = 0; i < 34; i++) {
                const sx = at(Math.min(t, 3.47)).x + (rand(i) - .5) * 190 * S * (.6 + .5 * foam), y = surface + wave(sx, t) + Math.sin(t * 7 + i) * 2;
                ctx.fillStyle = `rgba(240,251,255,${foam * (.35 + .5 * rand(i + 3))})`; ctx.beginPath(); ctx.ellipse(sx, y, (5 + 9 * rand(i + 7)) * S, (2.5 + 3 * rand(i + 8)) * S, 0, 0, 7); ctx.fill();
            }

            // Luftblasen steigen dort auf, wo das Boot gerade war
            for (let i = 0; i < 90; i++) {
                const born = DIVE_AT + .08 + 1.8 * rand(i + 100), age = t - born;
                if (age <= 0) continue;
                const from = at(born), r = (2 + 7 * rand(i + 200) * rand(i + 300)) * S * (1 + age * .25);
                const x = from.x + (rand(i + 400) - .5) * 200 * S + Math.sin(age * 5 + i) * 6 * S, y = from.y + 10 * S - age * (125 + 125 * rand(i + 500)) * S;
                if (y < surface + wave(x, t) + r) continue;
                const a = .85 * show;
                ctx.fillStyle = `rgba(190,232,255,${.22 * a})`; ctx.strokeStyle = `rgba(230,248,255,${a})`; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
                ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(x - r * .35, y - r * .35, r * .22, 0, 7); ctx.fill();
            }
        }

        function drawHull(ctx, p, S, t, lamp) {
            const fill = (c, path) => { ctx.fillStyle = c; ctx.beginPath(); path(); ctx.fill(); };
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(S, S);
            // Scheinwerfer beim Abtauchen
            if (lamp > 0) {
                const l = ctx.createLinearGradient(110, 0, 300, 0);
                l.addColorStop(0, `rgba(255,240,180,${.6 * lamp})`); l.addColorStop(1, 'rgba(255,240,180,0)');
                fill(l, () => { ctx.moveTo(112, 14); ctx.lineTo(300, -34); ctx.lineTo(300, 74); ctx.lineTo(112, 24); });
            }
            // Schraube: dreht sich, daher wechselnde Breite
            const spin = Math.sin(t * 22);
            fill('#c9a24a', () => { ctx.ellipse(-126, 18 - 11, 3.5, 11 * Math.abs(spin) + 1, 0, 0, 7); ctx.ellipse(-126, 18 + 11, 3.5, 11 * Math.abs(spin) + 1, 0, 0, 7); });
            fill('#7a828c', () => ctx.rect(-130, 15, 16, 6));
            // Ruder
            fill('#59626d', () => { ctx.moveTo(-116, 12); ctx.lineTo(-122, -12); ctx.lineTo(-104, -12); ctx.lineTo(-88, 8); });
            fill('#59626d', () => { ctx.moveTo(-116, 24); ctx.lineTo(-122, 46); ctx.lineTo(-104, 46); ctx.lineTo(-88, 28); });
            // Sehrohr und Mast
            ctx.strokeStyle = '#8d97a3'; ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.moveTo(14, -34); ctx.lineTo(14, -68); ctx.lineTo(25, -68); ctx.stroke();
            fill('#9fe3ff', () => ctx.arc(27, -68, 3.4, 0, 7));
            ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-4, -34); ctx.lineTo(-4, -56); ctx.stroke();
            // Turm
            let g = ctx.createLinearGradient(0, -38, 0, 0); g.addColorStop(0, '#aab4bf'); g.addColorStop(1, '#6f7a86');
            fill(g, () => { ctx.moveTo(-26, 0); ctx.lineTo(-20, -33); ctx.quadraticCurveTo(-19, -38, -13, -38); ctx.lineTo(28, -38); ctx.quadraticCurveTo(35, -38, 37, -31); ctx.lineTo(46, 0); });
            ctx.fillStyle = '#fff'; ctx.font = '700 23px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('26', 10, -11);
            // Rumpf, unten rot
            const hull = () => { ctx.moveTo(-118, 18); ctx.bezierCurveTo(-92, -6, -60, -9, -30, -9); ctx.lineTo(70, -9); ctx.bezierCurveTo(104, -9, 120, 4, 120, 18); ctx.bezierCurveTo(120, 34, 102, 45, 70, 45); ctx.lineTo(-30, 45); ctx.bezierCurveTo(-62, 45, -92, 40, -118, 18); };
            g = ctx.createLinearGradient(0, -9, 0, 45); g.addColorStop(0, '#c3ccd5'); g.addColorStop(.52, '#7b8692'); g.addColorStop(.53, '#c8322f'); g.addColorStop(1, '#7d1716');
            fill(g, hull);
            ctx.save(); ctx.beginPath(); hull(); ctx.clip();
            fill('rgba(255,255,255,.35)', () => ctx.rect(-120, -6, 240, 4));
            ctx.strokeStyle = 'rgba(30,38,48,.28)'; ctx.lineWidth = 1.4;
            [-62, -18, 40, 84].forEach(x => { ctx.beginPath(); ctx.moveTo(x, -9); ctx.lineTo(x, 45); ctx.stroke(); });
            ctx.restore();
            // Bullaugen
            [-44, -8, 28, 64].forEach(x => {
                fill('#3f4853', () => ctx.arc(x, 8, 8, 0, 7));
                fill('#ffe08a', () => ctx.arc(x, 8, 5.4, 0, 7));
                fill('rgba(255,255,255,.8)', () => ctx.arc(x - 1.8, 6.2, 1.5, 0, 7));
            });
            fill('#fff2bf', () => ctx.arc(113, 19, 4.5, 0, 7));
            ctx.restore();
        }

