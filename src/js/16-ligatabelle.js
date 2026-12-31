        // Heimrecht und Reihenfolge so anpassen, dass möglichst niemand zweimal nacheinander Heimspiel hat
        function balanceHomeGames(fixtures) {
            const measure = () => {
                const home = {};
                let doubles = 0;
                let backToBack = 0;
                fixtures.forEach((f, i) => {
                    if (home[f.home]) doubles += 1;
                    home[f.home] = true;
                    home[f.away] = false;
                    const prev = fixtures[i - 1];
                    if (prev && [prev.home, prev.away].some(name => name === f.home || name === f.away)) backToBack += 1;
                });
                return [doubles, backToBack];
            };
            const pairs = {};
            fixtures.forEach(f => {
                const key = [f.home, f.away].sort().join('|');
                (pairs[key] = pairs[key] || []).push(f);
            });
            const lists = Object.values(pairs);
            const flip = list => list.forEach(f => { [f.home, f.away] = [f.away, f.home]; });
            const swap = (i, j) => { [fixtures[i], fixtures[j]] = [fixtures[j], fixtures[i]]; };
            const random = n => Math.floor(Math.random() * n);
            let [doubles, limit] = measure();
            const start = Date.now();
            while (doubles > 0 && Date.now() - start < 300) {
                let undo;
                if (Math.random() < 0.5) {
                    const list = lists[random(lists.length)];
                    flip(list);
                    undo = () => flip(list);
                } else {
                    const i = random(fixtures.length);
                    const j = random(fixtures.length);
                    if (fixtures[i].leg !== fixtures[j].leg) continue;
                    swap(i, j);
                    undo = () => swap(i, j);
                }
                const [next, backToBack] = measure();
                if (next <= doubles && backToBack <= limit) doubles = next;
                else undo();
            }
            fixtures.forEach((f, i) => { f.matchNumber = i + 1; });
        }

        // Average über alle Ligaspiele, 0 = noch keine Würfe erfasst
        function leagueAverage(name) {
            let pts = 0, darts = 0;
            (state.leagueSchedule.fixtures || []).filter(f => f.completed).forEach(f => {
                const t = f.home === name ? f.homeThrows : f.away === name ? f.awayThrows : null;
                if (Array.isArray(t)) { pts += num(t[0]); darts += num(t[1]); }
            });
            return darts ? Math.round(pts / darts * 300) / 100 : 0;
        }

        // Punktgleiche ordnen: direkter Vergleich, dann Average, dann Leg-Differenz.
        // note erklärt, warum ein Spieler vor dem nächsten steht; tied = völlig gleich mit dem nächsten.
        function rankTied(rows) {
            if (rows.length < 2) return rows;
            const names = rows.map(r => r.name);
            const mutual = (state.leagueSchedule.fixtures || []).filter(f => f.completed && names.includes(f.home) && names.includes(f.away));
            const wins = r => mutual.filter(f => f.winner === r.name).length;
            const criteria = [
                [wins, (x, y) => `direkter Vergleich ${wins(x)}:${wins(y)}${rows.length > 2 ? ' Siege unter den Punktgleichen' : ''}`],
                [r => r.avg, () => 'besserer Average', () => rows.every(r => r.avg)],
                [r => r.diff, () => 'bessere Leg-Differenz']
            ];
            for (const [value, text, usable] of criteria) {
                if (usable && !usable()) continue;
                const levels = [...new Set(rows.map(value))].sort((x, y) => y - x);
                if (levels.length < 2) continue;
                const groups = levels.map(level => rankTied(rows.filter(r => value(r) === level)));
                groups.slice(0, -1).forEach((group, i) => {
                    const upper = group[group.length - 1], lower = groups[i + 1][0];
                    upper.note = `Punktgleich, vor ${lower.name}: ${text(upper, lower)}`;
                });
                return groups.flat();
            }
            rows.slice(0, -1).forEach(r => { r.tied = true; });
            return rows;
        }

        function leagueRanking() {
            const names = state.leagueSchedule.players || [];
            const rows = Object.entries(state.league)
                .filter(([name]) => names.includes(name))
                .map(([name, r]) => ({ name, ...r, diff: r.legsFor - r.legsAgainst, avg: leagueAverage(name) }));
            return [...new Set(rows.map(r => r.points))].sort((a, b) => b - a)
                .flatMap(points => rankTied(rows.filter(r => r.points === points)));
        }

        function leagueChampions() {
            const rows = leagueRanking();
            const end = rows.findIndex(r => !r.tied);
            return rows.slice(0, end + 1).map(r => r.name);
        }

        function openChampion(label, name, tableHtml) {
            document.getElementById('champion-label').textContent = label;
            document.getElementById('champion-name').textContent = name;
            document.getElementById('champion-table').innerHTML = tableHtml;
            openModal('champion-modal', '#champion-ok-btn');
        }

        function showChampion() {
            const rows = leagueRanking();
            if (!rows.length) return;
            openChampion('Liga-Sieger', leagueChampions().join(' & '), `<table class="stat-table"><tr><th>Spieler</th><th>Sp</th><th>S</th><th>Legs</th><th>Ø</th><th>Pkt</th></tr>${rows
                .map((r, i) => `<tr><th>${i + 1}. ${escapeHtml(r.name)}</th><td>${Number(r.played) || 0}</td><td>${Number(r.wins) || 0}</td><td>${Number(r.legsFor) || 0}:${Number(r.legsAgainst) || 0}</td><td>${r.avg ? r.avg.toFixed(2) : '–'}</td><td>${Number(r.points) || 0}</td></tr>`).join('')}</table>${rows[0].note ? `<p class="league-note">${escapeHtml(rows[0].note)}</p>` : ''}`);
        }

        function newSeason() {
            state.league = {};
            generateLeagueSchedule(participants(), state.cfg.leagueFormat || 'double');
            saveState();
            showView('league');
            showToast('Neue Saison gestartet.');
        }

        function offerNewSeason() {
            requestConfirmation(
                'Neue Saison starten?',
                `Alle Spiele sind gespielt (Meister: ${leagueChampions().join(' & ')}). Tabelle und Spielplan werden für die neue Saison zurückgesetzt.`,
                'Neue Saison',
                newSeason
            );
        }

        const soundUrl = file => `${file}?v=${APP_VERSION}`;
        const SOUND_FILES = {
            sub: './uboot.mp3',
            bust: './sound-bust.mp3',
            max: './sound-180.mp3',
            checkout: './sound-checkout.mp3',
            leg: './sound-leg.mp3',
            set: './sound-set.mp3'
        };
        // Nach so vielen Sekunden darf der nächste Sound einsetzen
        const SOUND_LEAD = { checkout: 1, max: 2.4 };
        let cues = [];
        let stopCues = () => {};

