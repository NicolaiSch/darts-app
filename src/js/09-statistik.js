        function statsFor(name) {
            state.stats = state.stats || {};
            const key = statsKey(name);
            return state.stats[key] || (state.stats[key] = { matches: 0, wins: 0, freq: {} });
        }

        function saveMatchStats() {
            const mode = game.cfg.mode;
            // Gleiche Zeit wie im gespeicherten Match, daran erkennt das Profil zusammengehörige Legs
            const now = game.endedAt || Date.now();
            game.players.forEach(p => {
                if (p.bot || isGuest(p.name)) return;
                const a = statsFor(p.name);
                const s = stOf(p);
                ['pts', 'darts', 't60', 't100', 't140', 't180', 'marks', 'turns', 'f9pts', 'f9darts', 'coTry', 'coHit'].forEach(k => { a[k] = num(a[k]) + num(s[k]); });
                // tracked: Matches, für die auch First 9, Checkout-Quote, Legs und Verlauf erfasst sind
                // Wer allein spielt, sammelt nur Wurfwerte, keine Spiele und Siege
                const solo = game.players.length < 2;
                if (!solo) {
                    a.matches = num(a.matches) + 1;
                    if (p.name === game.winner) a.wins = num(a.wins) + 1;
                    a.tracked = num(a.tracked) + 1;
                    a.legsWon = num(a.legsWon) + num(game.matchLegs[p.name]);
                }
                a.hist = trimLegs([...(Array.isArray(a.hist) ? a.hist : []), ...s.hist.map(leg => ({ ...leg, t: now, m: mode, ...(solo ? { s: 1 } : {}) }))]);
                saveModeValues(a, p, s);
                a.best = Math.max(num(a.best), s.best);
                a.co = Math.max(num(a.co), s.co);
                if (isX01Mode() && s.bl) a['bl' + mode] = a['bl' + mode] ? Math.min(a['bl' + mode], s.bl) : s.bl;
                a.freq = a.freq || {};
                Object.entries(s.freq).forEach(([k, v]) => { a.freq[k] = num(a.freq[k]) + v; });
            });
            saveState();
        }

        

        function renderAssist() {
            const bar = document.getElementById('checkout-bar');
            const p = game.players[game.activeIdx];
            const dbl = game.cfg.x01Out === 'double';
            const left = game.cfg.inputStyle === 'darts' ? 3 - game.turnDarts.length : 3;
            const min = isX01Mode() && !game.finished ? minDarts(p.score, dbl) : 0;
            const show = min > 0 && min <= left;
            const route = show && dbl ? getOfficialCheckout(p.score, left) : '';
            bar.classList.toggle('hidden', !show);
            const toggle = document.getElementById('input-toggle-btn');
            toggle.classList.toggle('hidden', !isX01Mode());
            toggle.textContent = game.cfg.inputStyle === 'darts' ? 'Numpad' : 'Einzelpfeile';
            bar.innerHTML = show ? `<div class="route">${route ? `<small>Checkout ${p.score}</small><strong>${route}</strong>` : `<strong>Checkout ${p.score}</strong>`}</div>` + [1, 2, 3].filter(d => d >= min && d <= left)
                .map(d => `<button type="button" data-co="${d}" aria-label="Ausgecheckt mit ${d} Dart${d > 1 ? 's' : ''}">✓ ${d} Dart${d > 1 ? 's' : ''}</button>`).join('') : '';
            
        }

        function checkout(d) {
            if (!game || game.finished || !isX01Mode()) return;
            const p = game.players[game.activeIdx];
            if (game.cfg.inputStyle !== 'darts') {
                numpadBuffer = String(p.score);
                submitNumpadTurn(d);
                numpadBuffer = '';
                renderMatch();
                return;
            }
            pushUndo();
            const rest = p.score;
            const sum = rest + game.turnDarts.reduce((t, x) => t + x.pts, 0);
            p.score = 0;
            p.legPoints += rest;
            p.setPoints += rest;
            p.legDarts += d;
            p.setDarts += d;
            logVisit([sum, game.turnDarts.length + d]);
            recordTurn(p, sum, game.turnDarts.length + d, true);
            awardLegWin(game.activeIdx);
            renderMatch();
        }

        function renderWinnerStats() {
            const rows = [['Legs', p => num(game.matchLegs[p.name])]];
            if (isX01Mode()) rows.push(
                ['Match Ø', p => calcAvg(stOf(p).pts, stOf(p).darts)],
                ['Höchste Aufnahme', p => stOf(p).best],
                ['60+', p => stOf(p).t60], ['100+', p => stOf(p).t100], ['140+', p => stOf(p).t140], ['180', p => stOf(p).t180],
                ['Höchstes Checkout', p => stOf(p).co || '–'],
                ['Bestes Leg (Darts)', p => stOf(p).bl || '–']);
            if (game.cfg.mode === 'cricket') rows.push(['Marks pro Runde', p => mpr(stOf(p))]);
            // Zeilen ohne einen einzigen Wert weglassen, die Legs bleiben immer stehen
            const shown = rows.filter(([, f], i) => i === 0 || game.players.some(p => ![0, '0', '0.0', '0.00', '–'].includes(f(p))));
            document.getElementById('winner-stats').innerHTML = `<table class="stat-table"><tr><th></th>${game.players.map(p => `<th>${escapeHtml(p.name)}</th>`).join('')}</tr>${shown
                .map(([label, f]) => `<tr><th>${label}</th>${game.players.map(p => `<td>${f(p)}</td>`).join('')}</tr>`).join('')}</table>`;
        }

        function renderStats() {
            const rows = Object.entries(state.stats || {}).filter(([name, a]) => !withoutStats(name) && (hasStats(a) || num(a.bobGames)));
            const head = ['Spieler', 'Spiele', 'Siege', 'Ø', 'Best', '100+', '140+', '180', 'Checkout', 'Leg 701', 'Leg 501', 'Leg 301', 'Marks/R.'];
            document.getElementById('stats-table').innerHTML = rows.length
                ? `<table class="stat-table"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${rows.map(([name, a]) => `<tr><th><button type="button" class="profile-link" data-profile="${escapeHtml(name)}">${escapeHtml(name)}</button></th>${[num(a.matches), num(a.wins), calcAvg(num(a.pts), num(a.darts)), num(a.best), num(a.t100), num(a.t140), num(a.t180), num(a.co) || '–', num(a.bl701) || '–', num(a.bl501) || '–', num(a.bl301) || '–', mpr(a)].map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table>`
                : '<p class="text-xs text-slate-400">Noch keine Daten. Die Statistik entsteht nach dem ersten beendeten Match.</p>';
        }

        // ----- Werte je Spielmodus: stats[Name].modes[Modus] -----
        // Alle Werte werden addiert, nur „max…“ und „min…“ behalten den Bestwert.
        // Häufige Namen: turns Aufnahmen, darts, pts Punkte, m Matches, w Siege, l Legs, lw gewonnene Legs, solo allein gespielt
        const MODE_IDS = ['x01', 'cricket', 'chaos', 'challenger', 'killer', 'elim', 'halfit', 'atc', 'shanghai', 'catch40', 'bulljagd'];
        const HIT_KEYS = { 1: 'hs', 2: 'hd', 3: 'ht' };
        const modeGroup = mode => X01.includes(String(mode)) ? 'x01' : String(mode);
        const validRival = key => MODE_IDS.includes(key.split('|')[0]) && key.includes('|') && key.length < 80;

        function mergeValues(old, add) {
            const a = { ...old };
            Object.entries(add && typeof add === 'object' ? add : {}).forEach(([k, raw]) => {
                const v = num(raw);
                if (!v || !/^[a-z0-9]{1,14}$/i.test(k)) return;
                a[k] = k.startsWith('max') ? Math.max(num(a[k]), v) : k.startsWith('min') ? (num(a[k]) ? Math.min(a[k], v) : v) : Math.max(0, num(a[k]) + v);
            });
            return a;
        }

        // Je Modus die letzten Legs behalten: X01 300, alle anderen 100
        function trimLegs(legs) {
            const left = {};
            return legs.slice().reverse().filter(leg => {
                const id = modeGroup(leg.m);
                left[id] = (left[id] ?? (id === 'x01' ? 300 : 100)) - 1;
                return left[id] >= 0;
            }).reverse();
        }

        // Die Zähler hängen am Spieler im Match. „Zurück“ und „Leg abbrechen“ nehmen sie deshalb mit zurück.
        function count(p, add) {
            const s = stOf(p);
            s.x = mergeValues(s.x, add);
        }

        // Vor dem Eintragen in game.turnDarts aufrufen
        function noteDarts(p, darts, pts, add = {}) {
            count(p, { turns: game.turnDarts.length ? 0 : 1, darts, pts, maxTurn: game.turnDarts.reduce((s, d) => s + d.pts, 0) + pts, ...add });
        }

        const notePoints = (p, pts) => count(p, { pts, maxTurn: pts });

        // Ziel mit Single, Double oder Triple getroffen (0 = daneben)
        const noteTarget = (p, target, mult, pts) => noteDarts(p, 1, pts, { [`d${target}`]: 1, ...(mult ? { [`h${target}`]: 1, [HIT_KEYS[mult]]: 1 } : {}) });

        // Nicht eingegebene Pfeile sind Fehlwürfe
        function noteRest(p, key) {
            const left = 3 - game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
            if (left > 0) noteDarts(p, left, 0, key ? { [key]: left } : {});
        }

        function noteNext(p) {
            const mode = game.cfg.mode;
            if (mode === 'catch40') return;
            if (mode === 'halfit' && !game.halfitUsedTarget) count(p, { [`r${halfitTarget(game.round)}`]: 1, half: 1 });
            noteRest(p, { atc: `d${p.atcTarget > 20 ? 25 : p.atcTarget}`, shanghai: `d${shanghaiTarget(game.round)}`, bulljagd: 'kmiss', killer: 'miss' }[mode]);
        }

        // Kennzahl eines Legs für den Verlauf im Profil
        const LEG_VALUE = {
            cricket: v => v.pts / v.turns,
            chaos: v => 100 * v.pts / v.turns,
            challenger: v => v.pts / v.turns,
            killer: v => 100 * (num(v.act) + num(v.hit)) / v.darts,
            elim: v => 3 * v.pts / v.darts,
            atc: v => 100 * (num(v.hs) + num(v.hd) + num(v.ht)) / v.darts,
            bulljagd: v => 3 * v.pts / v.darts,
            shanghai: (v, p) => p.score,
            halfit: (v, p) => p.score,
            catch40: (v, p) => p.score
        };

        function legSummary(p, won) {
            const s = stOf(p);
            const start = (p.legMark && p.legMark.st) || {};
            const round = v => Math.round(num(v) * 100) / 100;
            if (isX01Mode()) {
                if (!p.legDarts) return null;
                const darts = num(s.f9darts) - num(start.f9darts);
                return { a: round(p.legPoints / p.legDarts * 3), d: p.legDarts, w: won ? 1 : 0, ...(darts > 0 ? { f: round((num(s.f9pts) - num(start.f9pts)) / darts * 3) } : {}), b: num(p.legBest) };
            }
            const v = Object.fromEntries(Object.entries(s.x || {}).filter(([k]) => !/^(max|min)/.test(k)).map(([k, value]) => [k, value - num((start.x || {})[k])]));
            if (!num(v.darts)) return null;
            count(p, { maxScore: p.score, ...(won ? { minDarts: v.darts } : {}) });
            return { a: round(LEG_VALUE[game.cfg.mode]({ ...v, pts: num(v.pts) }, p)), d: v.darts, w: won ? 1 : 0 };
        }

        function saveModeValues(a, p, s) {
            const id = modeGroup(game.cfg.mode);
            const own = num(game.matchLegs[p.name]);
            const won = p.name === game.winner ? 1 : 0;
            a.modes = a.modes || {};
            a.modes[id] = mergeValues(mergeValues(a.modes[id], s.x), game.players.length < 2 ? { solo: 1 }
                : { m: 1, w: won, l: Object.values(game.matchLegs).reduce((sum, n) => sum + num(n), 0), lw: own });
            // Direkter Vergleich: nur eins gegen eins und nur gegen Spieler mit Statistik
            const rival = game.players.length === 2 && game.players.find(x => x !== p);
            if (!rival || rival.bot || withoutStats(rival.name)) return;
            const key = `${id}|${fold(rival.name)}`;
            const old = (a.vs = a.vs || {})[key] || [0, 0];
            if (validRival(key)) a.vs[key] = [old[0] + won, old[1] + 1];
        }
