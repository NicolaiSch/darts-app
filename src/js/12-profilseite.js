
        // ===== Profilseite: Übersicht und je Spielmodus eigene Werte =====
        const pct = (part, all) => num(all) ? `${Math.round(100 * num(part) / num(all))} %` : '–';
        const per = (sum, n, digits = 1, factor = 1) => num(n) ? (num(sum) / num(n) * factor).toFixed(digits) : '–';
        const whole = v => num(v).toLocaleString('de-DE');
        const orDash = v => num(v) || '–';
        const modeTitle = id => id === 'x01' ? 'X01' : id === 'drill' ? 'Doppel-Training' : document.querySelector(`#mode-tiles [data-mode="${id}"] .mode-name`).textContent;

        // Trefferquote je Ziel; Werte d<Ziel> Darts und h<Ziel> Treffer
        const targetBars = (v, targets, label = t => t === 25 ? 'Bull' : String(t)) => targets.filter(t => num(v[`d${t}`])).map(t => ({
            label: label(t), share: num(v[`h${t}`]) / v[`d${t}`], value: pct(v[`h${t}`], v[`d${t}`]),
            detail: `${label(t)}: ${num(v[`h${t}`])} von ${whole(v[`d${t}`])} Darts getroffen`
        }));
        // Anteile einer Auswahl, zum Beispiel Single, Double, Triple
        const shareBars = (v, list) => {
            const all = list.reduce((sum, [k]) => sum + num(v[k]), 0);
            return all ? list.map(([k, label]) => ({ label, share: num(v[k]) / all, value: whole(v[k]), detail: `${label}: ${whole(v[k])} von ${whole(all)}, das sind ${pct(v[k], all)}` })) : [];
        };
        // Geschafft je Aufgabe; Werte r<Ziel> Versuche und g<Ziel> geschafft
        const taskBars = (v, list) => list.filter(([k]) => num(v[`r${k}`])).map(([k, label]) => ({
            label, share: num(v[`g${k}`]) / v[`r${k}`], value: pct(v[`g${k}`], v[`r${k}`]), detail: `${label}: ${num(v[`g${k}`])} von ${v[`r${k}`]} Mal geschafft`
        }));
        const HIT_LIST = [['hs', 'Single'], ['hd', 'Double'], ['ht', 'Triple']];
        const hits = v => num(v.hs) + num(v.hd) + num(v.ht);

        const X01_RANGES = [[1, 39], [40, 59], [60, 79], [80, 99], [100, 139], [140, 179], [180, 180]];
        function scoreBars(a) {
            const freq = Object.entries(a.freq || {}).map(([k, n]) => [Number(k), num(n)]).filter(([, n]) => n > 0);
            const all = freq.reduce((sum, [, n]) => sum + n, 0);
            if (!all) return [];
            const rows = X01_RANGES.map(([from, to]) => {
                const list = freq.filter(([k]) => k >= from && k <= to).sort((x, y) => y[1] - x[1] || y[0] - x[0]);
                return { label: from === to ? '180' : `${from}–${to}`, n: list.reduce((sum, [, n]) => sum + n, 0), top: list.slice(0, 3) };
            });
            const most = Math.max(...rows.map(r => r.n));
            return rows.map(r => ({ label: r.label, share: r.n / most, value: whole(r.n),
                detail: r.n ? `${r.label}: ${pct(r.n, all)} aller Aufnahmen mit Punkten.${r.label === '180' ? '' : ` Am häufigsten: ${r.top.map(([k, n]) => `${k} (${n}×)`).join(', ')}`}` : `${r.label}: noch nie geworfen` }));
        }
        function startBars(a) {
            const rows = X01.map(m => {
                const legs = (Array.isArray(a.hist) ? a.hist : []).filter(leg => String(leg.m) === m);
                const darts = legs.reduce((sum, leg) => sum + num(leg.d), 0);
                return { m, legs, avg: darts ? legs.reduce((sum, leg) => sum + num(leg.a) * num(leg.d), 0) / darts : 0 };
            }).filter(r => r.legs.length);
            const top = Math.max(...rows.map(r => r.avg));
            return rows.map(r => ({ label: r.m, share: top ? r.avg / top : 0, value: `Ø ${r.avg.toFixed(1)}`,
                detail: `${r.m}: ${r.legs.length} Legs, ${r.legs.filter(leg => leg.w).length} gewonnen${num(a[`bl${r.m}`]) ? `, bestes Leg ${a[`bl${r.m}`]} Darts` : ''}` }));
        }

        // Je Modus: hero [Name, Wert], leg = Kennzahl im Verlauf, tiles [Name, Wert, Zusatz, Erklärung], bars [Titel, Zeilen]
        const MODE_VIEW = {
            x01: {
                hero: (v, a) => ['3-Dart-Average', per(a.pts, a.darts, 1, 3)],
                leg: { name: 'Average', sign: 'Ø ', digits: 1 },
                tiles: (v, a) => [
                    ['First 9 Average', per(a.f9pts, a.f9darts, 1, 3), '', 'Average der ersten neun Darts eines Legs, bei Double In ab der Aufnahme mit dem Start-Doppel. Zeigt, wie stark du ohne Checkout-Druck punktest.'],
                    ['Höchste Aufnahme', num(a.darts) ? num(a.best) : '–'],
                    ['Checkout-Quote', num(a.coTry) ? pct(a.coHit, a.coTry) : '–', num(a.coTry) ? `${num(a.coHit)} von ${a.coTry} Chancen` : 'bei Double Out', 'Ausgecheckte Aufnahmen im Verhältnis zu allen Aufnahmen, die mit einer Finish-Chance begonnen haben. Zählt nur bei Double Out.'],
                    ['Höchstes Checkout', orDash(a.co)],
                    ['180er', num(a.t180)],
                    ['140+', num(a.t140), '140 bis 179'],
                    ['100+', num(a.t100), '100 bis 139'],
                    ['60+', num(a.t60), '60 bis 99'],
                    ['Bust', num(v.bust), num(v.turns) ? `${pct(v.bust, v.turns)} der Aufnahmen` : ''],
                    ['Geworfene Darts', whole(a.darts)]
                ],
                bars: (v, a) => [['Deine Aufnahmen', scoreBars(a)], ['Nach Startpunkten', startBars(a)]]
            },
            cricket: {
                hero: v => ['Marks pro Runde', per(v.pts, v.turns, 2)],
                leg: { name: 'Marks pro Runde', sign: '', digits: 2 },
                tiles: v => [
                    ['Beste Aufnahme', num(v.maxTurn) ? `${v.maxTurn} Marks` : '–', '', 'Marks sind Treffer auf die Spielzahlen: Single 1, Double 2, Triple 3. Mehr als 9 in einer Aufnahme geht nicht.'],
                    ['Trefferquote', pct(hits(v), v.darts), 'Darts auf Spielzahlen'],
                    ['Meiste Punkte', num(v.maxScore), 'in einem Leg'],
                    ['Schnellster Sieg', num(v.minDarts) ? `${v.minDarts} Darts` : '–']
                ],
                bars: v => {
                    const rows = CRICKET_POOL.filter(f => num(v[`f${f}`])).sort((x, y) => (y === 25 ? -1 : x === 25 ? 1 : y - x));
                    const most = Math.max(...rows.map(f => v[`f${f}`]));
                    return [['Marks je Zahl', rows.map(f => ({ label: cricketLabel(f), share: v[`f${f}`] / most, value: whole(v[`f${f}`]), detail: `${cricketLabel(f)}: ${pct(v[`f${f}`], v.pts)} deiner Marks` }))], ['Single, Double, Triple', shareBars(v, HIT_LIST)]];
                }
            },
            chaos: {
                hero: v => ['Aufgaben geschafft', pct(v.pts, v.turns)],
                leg: { name: 'Geschafft', sign: '', digits: 0, unit: ' %' },
                tiles: v => [['Geschafft', num(v.pts), `von ${num(v.turns)} Aufgaben`], ['Beste Runde', num(v.maxScore), 'Aufgaben in einem Leg']],
                bars: v => [['Nach Aufgabe', taskBars(v, CHAOS_TASKS.map((task, i) => [i, task[0]])).sort((x, y) => y.share - x.share)]]
            },
            challenger: {
                hero: v => ['Punkte je Aufnahme', per(v.pts, v.turns)],
                leg: { name: 'Punkte je Aufnahme', sign: 'Ø ', digits: 1 },
                tiles: v => [
                    ['Vorgabe geschafft', num(v.goals) ? pct(num(v.goals) - num(v.pen), v.goals) : '–', `${num(v.goals) - num(v.pen)} von ${num(v.goals)}`],
                    ['Strafpunkte', num(v.pen)],
                    ['Genau getroffen', num(v.exact), '', 'So oft hast du die Vorgabe exakt geworfen und dem Nächsten eine Zusatzaufgabe beschert.'],
                    ['Höchste Aufnahme', num(v.maxTurn)]
                ],
                bars: () => []
            },
            killer: {
                hero: v => ['Trefferquote', pct(num(v.act) + num(v.hit), v.darts)],
                leg: { name: 'Trefferquote', sign: '', digits: 0, unit: ' %' },
                tiles: v => [
                    ['Leben genommen', num(v.hit)],
                    ['Gegner ausgeschaltet', num(v.kill)],
                    ['Selbsttreffer', num(v.self)],
                    ['Zum Killer geworden', num(v.act), '', 'So oft hast du dein eigenes Double getroffen und durftest danach angreifen.']
                ],
                bars: v => [['Deine Darts', shareBars(v, [['hit', 'Gegner'], ['act', 'Eigenes Double'], ['self', 'Selbsttreffer'], ['miss', 'Daneben']])]]
            },
            elim: {
                hero: v => ['3-Dart-Average', per(v.pts, v.darts, 1, 3)],
                leg: { name: 'Average', sign: 'Ø ', digits: 1 },
                tiles: v => [
                    ['Gegner auf 0 gesetzt', num(v.kick)],
                    ['Überworfen', num(v.bust), num(v.turns) ? `${pct(v.bust, v.turns)} der Aufnahmen` : ''],
                    ['Höchste Aufnahme', num(v.maxTurn)],
                    ['Schnellster Sieg', num(v.minDarts) ? `${v.minDarts} Darts` : '–']
                ],
                bars: () => []
            },
            halfit: {
                hero: v => ['Beste Punktzahl', orDash(v.maxScore)],
                leg: { name: 'Punkte', sign: '', digits: 0 },
                tiles: v => [['Halbiert', num(v.half), 'Runden ohne Treffer'], ['Beste Runde', num(v.maxTurn), 'Punkte']],
                bars: v => [['Ziel getroffen', taskBars(v, HALFIT_TARGETS.map(t => [t, { D: 'Double', T: 'Triple', BULL: 'Bull' }[t] || t]))]]
            },
            atc: {
                hero: v => ['Trefferquote', pct(hits(v), v.darts)],
                leg: { name: 'Trefferquote', sign: '', digits: 0, unit: ' %' },
                tiles: v => [
                    ['Schnellste Runde', num(v.minDarts) ? `${v.minDarts} Darts` : '–', '', 'So wenige Darts hast du von der 1 bis zum Bull gebraucht.'],
                    ['Treffer', whole(hits(v)), `von ${whole(v.darts)} Darts`],
                    ['Double', num(v.hd)], ['Triple', num(v.ht)]
                ],
                bars: v => [['Trefferquote je Zahl', targetBars(v, CRICKET_POOL)]]
            },
            shanghai: {
                hero: v => ['Beste Punktzahl', orDash(v.maxScore)],
                leg: { name: 'Punkte', sign: '', digits: 0 },
                tiles: v => [
                    ['Shanghai', num(v.shang), '', 'Single, Double und Triple derselben Zahl in einer Aufnahme. Damit gewinnst du sofort.'],
                    ['Trefferquote', pct(hits(v), v.darts)],
                    ['Beste Aufnahme', num(v.maxTurn), 'Punkte'],
                    ['Geworfene Darts', whole(v.darts)]
                ],
                bars: v => [['Trefferquote je Zahl', targetBars(v, CRICKET_POOL)], ['Single, Double, Triple', shareBars(v, HIT_LIST)]]
            },
            catch40: {
                hero: v => ['Checkouts geschafft', pct(num(v.c2) + num(v.c3) + num(v.c6), v.turns)],
                leg: { name: 'Punkte', sign: '', digits: 0 },
                tiles: v => [['Beste Punktzahl', orDash(v.maxScore), 'von 120'], ['Ziele gespielt', num(v.turns)]],
                bars: v => [['So hast du ausgecheckt', shareBars(v, [['c2', 'In 2 Darts'], ['c3', 'In 3 Darts'], ['c6', 'In 4–6 Darts'], ['c0', 'Nicht geschafft']])]]
            },
            bulljagd: {
                hero: v => ['Punkte je Aufnahme', per(v.pts, v.darts, 1, 3)],
                leg: { name: 'Punkte je Aufnahme', sign: 'Ø ', digits: 1 },
                tiles: v => [
                    ['Bullseye', num(v.kbull), `${pct(v.kbull, v.darts)} der Darts`],
                    ['Äußeres Bull', num(v.kouter), `${pct(v.kouter, v.darts)} der Darts`],
                    ['Beste Aufnahme', num(v.maxTurn), 'Punkte'],
                    ['Schnellster Sieg', num(v.minDarts) ? `${v.minDarts} Darts` : '–']
                ],
                bars: v => [['Deine Darts', shareBars(v, [['kbull', 'Bullseye'], ['kouter', 'Äußeres Bull'], ['ktriple', 'Triple'], ['kdouble', 'Double'], ['kmiss', 'Daneben']])]]
            }
        };

        const legsOf = (a, id) => (Array.isArray(a.hist) ? a.hist : []).filter(leg => modeGroup(leg.m) === id);
        const modeOf = (a, id) => (a.modes || {})[id] || {};
        const playedMode = (a, id) => id === 'drill' ? Boolean(a.dbl || num(a.bobGames)) : num(modeOf(a, id).darts) > 0 || legsOf(a, id).length > 0 || (id === 'x01' && num(a.darts) > 0);

        // Werte, die es in jedem Modus gibt
        function commonTiles(v) {
            return [
                ['Matches', num(v.w), `von ${num(v.m)} gewonnen`],
                ['Legs', num(v.lw), `von ${num(v.l)} gewonnen`],
                ...(num(v.solo) ? [['Allein gespielt', num(v.solo), '', 'Spiele ohne Gegner zählen nicht als Match oder Sieg.']] : [])
            ];
        }

        // rival: gleiche Kacheln eines zweiten Spielers, sie stehen klein darunter
        function tilesHtml(tiles, rival) {
            return `<div class="tile-group"><dl class="stat-tiles">${tiles.map(([label, value, note, info]) => {
                const other = rival && rival.tiles.find(t => t[0] === label);
                return `<div class="stat-tile"><dt>${label}</dt><dd>${value}</dd>${note ? `<dd class="stat-note">${note}</dd>` : ''}${rival ? `<dd class="stat-note rival">${escapeHtml(rival.name)}: ${other ? other[1] : '–'}</dd>` : ''}${info ? `<button type="button" class="tile-info" data-info="${escapeHtml(info)}" aria-expanded="false" aria-label="${label} erklären">?</button>` : ''}</div>`;
            }).join('')}</dl><p class="tile-note hidden" role="status"></p></div>`;
        }

        // Zeilen mit Balken. Antippen zeigt Einzelheiten oder öffnet den Modus.
        function barsHtml(title, rows) {
            return rows.length ? `<div class="glass-card p-4 sm:p-5 space-y-2 bars-card">
                <h3 class="text-sm font-extrabold text-white">${title}</h3>
                <p class="bar-detail" role="status">Tippe auf eine Zeile für Einzelheiten.</p>
                <ul class="value-bars">${rows.map(r => `<li><button type="button" ${r.open ? `data-profile-mode="${r.open}"` : `data-detail="${escapeHtml(r.detail)}" aria-pressed="false"`}><span>${escapeHtml(r.label)}</span><i aria-hidden="true"><b style="width:${Math.round(100 * Math.min(1, r.share))}%"></b></i><strong>${r.value}</strong></button></li>`).join('')}</ul>
            </div>` : '';
        }

        function rivalBars(a, id) {
            const total = {};
            Object.entries(a.vs || {}).forEach(([key, v]) => {
                if (!Array.isArray(v)) return;
                const cut = key.indexOf('|');
                const mode = key.slice(0, cut), name = key.slice(cut + 1);
                if (!validRival(key) || (id !== 'all' && mode !== id)) return;
                const t = total[name] = total[name] || { w: 0, n: 0, modes: [] };
                t.w += num(v[0]);
                t.n += num(v[1]);
                t.modes.push(`${modeTitle(mode)} ${num(v[0])}:${num(v[1]) - num(v[0])}`);
            });
            const names = [...Object.keys(state.stats || {}), ...state.roster, ...state.players];
            return Object.entries(total).filter(([, t]) => t.n > 0).sort((x, y) => y[1].n - x[1].n).map(([key, t]) => {
                const label = names.find(n => fold(n) === key) || key;
                return { label, share: t.w / t.n, value: `${t.w} : ${t.n - t.w}`, detail: `Gegen ${label}: ${pct(t.w, t.n)} gewonnen${id === 'all' ? ` (${t.modes.join(', ')})` : ` in ${t.n} ${t.n === 1 ? 'Match' : 'Matches'}`}` };
            });
        }

        function overviewHtml(a) {
            const played = MODE_IDS.filter(id => playedMode(a, id));
            const modeRows = played.map(id => ({ id, v: modeOf(a, id) })).sort((x, y) => num(y.v.m) - num(x.v.m))
                .map(({ id, v }) => ({ open: id, label: modeTitle(id), share: num(v.m) ? num(v.w) / v.m : 0, value: num(v.m) ? `${num(v.w)} von ${v.m}` : num(v.solo) ? 'allein' : 'ansehen' }));
            const older = num(a.matches) - MODE_IDS.reduce((sum, id) => sum + num(modeOf(a, id).m), 0);
            const favourite = modeRows[0] && num(modeOf(a, modeRows[0].open).m) ? modeRows[0].label : '–';
            return `
                <div class="glass-card rounded-3xl p-4 sm:p-5">
                    <p class="text-sm font-extrabold text-white truncate">${escapeHtml(profileName)}</p>
                    <p class="stat-hero">${pct(a.wins, a.matches)}</p>
                    <p class="text-xs font-semibold text-slate-400">Siegquote über alle Spiele</p>
                </div>
                ${tilesHtml([['Matches', num(a.wins), `von ${num(a.matches)} gewonnen`], ['Legs', num(a.legsWon), 'gewonnen'], ['Ligen', num(a.leagues), 'gewonnen'], ['Turniere', num(a.cups), 'gewonnen']])}
                <p class="text-sm text-slate-400">Meistgespielt: ${favourite}</p>
                ${modeRows.length ? barsHtml('Siege nach Spielmodus', modeRows).replace('Tippe auf eine Zeile für Einzelheiten.', 'Tippe auf einen Modus, um alle Werte zu sehen.') : '<p class="chart-empty">Noch keine Spiele. Die Werte entstehen nach dem ersten beendeten Match.</p>'}
                ${barsHtml('Direkter Vergleich', rivalBars(a, 'all'))}
                ${older > 0 ? `<p class="text-xs text-slate-400">${older === 1 ? 'Ein älteres Match lässt' : `${older} ältere Matches lassen`} sich keinem Modus zuordnen und ${older === 1 ? 'steht' : 'stehen'} nur hier.</p>` : ''}`;
        }

        function modeHtml(a, id, names) {
            const view = MODE_VIEW[id];
            const v = modeOf(a, id);
            const [heroName, hero] = view.hero(v, a);
            const others = names.filter(name => name !== profileName && playedMode((state.stats || {})[name] || {}, id));
            if (!others.includes(profileRival)) profileRival = '';
            const b = profileRival && state.stats[profileRival];
            const rival = b && { name: profileRival, tiles: [...view.tiles(modeOf(b, id), b), ...commonTiles(modeOf(b, id))] };
            const metrics = [['a', view.leg.name], ...(id === 'x01' ? [['f', 'First 9'], ['b', 'Höchste Aufnahme']] : []), ['d', 'Darts']];
            const variants = id === 'x01' ? X01.filter(m => legsOf(a, id).some(leg => String(leg.m) === m)) : [];
            if (!metrics.some(([key]) => key === profileMetric)) profileMetric = 'a';
            if (!variants.includes(profileVariant)) profileVariant = '';
            const segment = (attr, list, active) => list.map(([value, label]) => `<button type="button" data-${attr}="${value}" aria-pressed="${String(value) === String(active)}">${label}</button>`).join('');
            return `
                <div class="glass-card rounded-3xl p-4 sm:p-5">
                    <p class="text-sm font-extrabold text-white truncate">${escapeHtml(profileName)}, ${modeTitle(id)}</p>
                    <p class="stat-hero">${hero}</p>
                    <p class="text-xs font-semibold text-slate-400">${heroName}${b ? `, ${escapeHtml(profileRival)}: ${view.hero(modeOf(b, id), b)[1]}` : ''}</p>
                </div>
                ${others.length ? `<label class="compare-row"><span>Vergleichen mit</span><select id="profile-rival"><option value="">niemandem</option>${others.map(name => `<option value="${escapeHtml(name)}" ${name === profileRival ? 'selected' : ''}>${escapeHtml(name)}</option>`).join('')}</select></label>` : ''}
                ${tilesHtml([...view.tiles(v, a), ...commonTiles(v)], rival)}
                ${playedMode(a, id) ? `
                <div class="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
                    <h3 class="text-sm font-extrabold text-white">Verlauf je Leg</h3>
                    <div class="range-row" role="group" aria-label="Wert im Diagramm">${segment('metric', metrics, profileMetric)}</div>
                    <div class="range-row" role="group" aria-label="Zeitraum für das Diagramm">${segment('range', [[20, 'Letzte 20'], [50, 'Letzte 50'], [0, 'Alle']], profileRange)}</div>
                    ${variants.length > 1 ? `<div class="range-row" role="group" aria-label="Startpunkte">${segment('variant', [['', 'Alle Startpunkte'], ...variants.map(m => [m, m])], profileVariant)}</div>` : ''}
                    <div id="avg-chart" class="avg-chart"></div>
                    <p id="avg-trend" class="text-sm text-slate-300"></p>
                    <details>
                        <summary class="text-xs font-bold text-slate-400">Als Tabelle anzeigen</summary>
                        <div id="avg-table" class="mt-2 overflow-x-auto"></div>
                    </details>
                </div>
                ${view.bars(v, a).map(([title, rows]) => barsHtml(title, rows)).join('')}
                ${barsHtml('Direkter Vergleich', rivalBars(a, id))}` : `<p class="chart-empty">${escapeHtml(profileName)} hat ${modeTitle(id)} noch nicht gespielt.</p>`}`;
        }

        function drillHtml(a) {
            const all = Object.values(a.dbl || {}).reduce((sum, d) => [sum[0] + num(d[0]), sum[1] + num(d[1])], [0, 0]);
            return `
                <div class="glass-card rounded-3xl p-4 sm:p-5">
                    <p class="text-sm font-extrabold text-white truncate">${escapeHtml(profileName)}, Doppel-Training</p>
                    <p class="stat-hero">${percent(...all)}</p>
                    <p class="text-xs font-semibold text-slate-400">Doppelquote</p>
                </div>
                ${tilesHtml([['Bestwert Bob’s 27', num(a.bobGames) ? num(a.bobBest) : '–', 'Punkte'], ['Trainings', num(a.bobGames), 'Bob’s 27'], ['Doppel getroffen', whole(all[0]), `von ${whole(all[1])} Darts`]])}
                ${a.dbl ? doublesOverview(profileName) : ''}`;
        }

        function renderProfile() {
            const stats = state.stats || {};
            const names = [...new Set([...state.players, ...state.roster, ...Object.keys(stats)].map(name => statsKey(name)))].filter(name => !withoutStats(name));
            if (profileName) profileName = statsKey(profileName);
            if (!names.includes(profileName)) profileName = names.find(name => hasStats(stats[name])) || names[0] || null;
            document.getElementById('profile-back-btn').setAttribute('aria-label', game ? 'Zurück zum Match' : 'Zurück zum Setup');
            document.getElementById('profile-players').innerHTML = names.map(name =>
                `<button type="button" class="profile-chip" data-profile="${escapeHtml(name)}" aria-pressed="${name === profileName}">${escapeHtml(name)}</button>`).join('');

            const body = document.getElementById('profile-body');
            if (!profileName) {
                body.innerHTML = '<p class="chart-empty">Noch keine Spieler. Lege im Setup einen Spieler an.</p>';
                return;
            }
            if (profileTab !== 'values') {
                const left = body.querySelector('.mode-row')?.scrollLeft || 0;
                body.innerHTML = tabsHtml() + profileTabHtml();
                const row = body.querySelector('.mode-row');
                if (row) row.scrollLeft = left;
                drawTrends();
                return;
            }
            const a = stats[profileName] || {};
            // Gespielte Modi zuerst
            const modes = ['x01', ...MODE_IDS.slice(1), 'drill'].map(id => [id, playedMode(a, id)]).sort((x, y) => y[1] - x[1]);
            const scroll = body.querySelector('.mode-row')?.scrollLeft || 0;
            body.innerHTML = `${tabsHtml()}
                <div class="mode-row" role="group" aria-label="Spielmodus wählen">
                    <button type="button" data-profile-mode="all" aria-pressed="${profileMode === 'all'}">Übersicht</button>
                    ${modes.map(([id, played]) => `<button type="button" data-profile-mode="${id}" aria-pressed="${profileMode === id}" ${played ? '' : 'class="unplayed"'}>${modeTitle(id)}</button>`).join('')}
                </div>
                ${profileMode === 'all' ? overviewHtml(a) : profileMode === 'drill' ? drillHtml(a) : modeHtml(a, profileMode, names)}`;
            const row = body.querySelector('.mode-row');
            const active = row.querySelector('[aria-pressed="true"]');
            row.scrollLeft = scroll;
            if (active.offsetLeft < scroll || active.offsetLeft + active.offsetWidth > scroll + row.clientWidth) row.scrollLeft = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
            if (MODE_VIEW[profileMode]) renderAvgChart();
        }

        function bindProfile() {
            const body = document.getElementById('profile-body');
            body.addEventListener('click', e => {
                const btn = e.target.closest('button');
                if (!btn) return;
                const d = btn.dataset;
                if (d.info !== undefined) {
                    const group = btn.closest('.tile-group');
                    const open = btn.getAttribute('aria-expanded') !== 'true';
                    group.querySelectorAll('[data-info]').forEach(x => x.setAttribute('aria-expanded', String(x === btn && open)));
                    const note = group.querySelector('.tile-note');
                    note.classList.toggle('hidden', !open);
                    note.textContent = open ? d.info : '';
                    return;
                }
                if (d.detail !== undefined) {
                    const card = btn.closest('.bars-card');
                    card.querySelectorAll('[data-detail]').forEach(x => x.setAttribute('aria-pressed', String(x === btn)));
                    card.querySelector('.bar-detail').textContent = d.detail;
                    return;
                }
                const attr = ['profileMode', 'range', 'metric', 'variant'].find(key => d[key] !== undefined);
                if (!attr) return;
                const value = d[attr];
                if (attr === 'range') profileRange = Number(value);
                if (attr === 'metric') profileMetric = value;
                if (attr === 'variant') profileVariant = value;
                if (attr === 'profileMode') profileMode = value;
                const jump = attr === 'profileMode' && btn.closest('.bars-card');
                renderProfile();
                if (jump) window.scrollTo(0, 0);
                body.querySelector(`${attr === 'profileMode' ? '.mode-row' : '.range-row'} [data-${attr === 'profileMode' ? 'profile-mode' : attr}="${value}"]`)?.focus({ preventScroll: true });
            });
            body.addEventListener('change', e => {
                if (e.target.id !== 'profile-rival') return;
                profileRival = e.target.value;
                renderProfile();
                document.getElementById('profile-rival').focus({ preventScroll: true });
            });
        }

        function renderAvgChart() {
            const host = document.getElementById('avg-chart');
            if (!host) return;
            const a = state.stats?.[profileName] || {};
            const metric = { a: MODE_VIEW[profileMode].leg, f: { name: 'First 9', sign: 'Ø ', digits: 1 }, b: { name: 'Höchste Aufnahme', sign: '', digits: 0 }, d: { name: 'Darts', sign: '', digits: 0, unit: ' Darts', low: true } }[profileMetric];
            const text = v => `${metric.sign}${v.toFixed(metric.digits)}${metric.unit || ''}`;
            const all = legsOf(a, profileMode).filter(leg => (!profileVariant || String(leg.m) === profileVariant) && leg[profileMetric] !== undefined);
            const data = profileRange ? all.slice(-profileRange) : all;
            const table = document.getElementById('avg-table');
            const trend = document.getElementById('avg-trend');
            if (!data.length) {
                host.innerHTML = `<p class="chart-empty">${legsOf(a, profileMode).length ? 'Dieser Wert wird ab dem nächsten Match aufgezeichnet.' : 'Noch keine Legs aufgezeichnet. Der Verlauf beginnt mit dem nächsten beendeten Match.'}</p>`;
                table.innerHTML = trend.textContent = '';
                return;
            }

            const first = all.length - data.length + 1; // Nummer des ersten sichtbaren Legs
            const values = data.map(leg => num(leg[profileMetric]));
            const last = data.length - 1;
            const width = Math.max(240, host.clientWidth);
            const height = 230;
            const pad = { top: 18, right: 44, bottom: 24, left: 34 };
            const w = width - pad.left - pad.right;
            const h = height - pad.top - pad.bottom;
            const min = Math.min(...values);
            const max = Math.max(...values);
            const fine = metric.digits === 2;
            const room = fine ? 0.3 : 3;
            const step = (fine ? [0.5, 1, 2, 5] : [5, 10, 20, 30, 40, 50, 100, 200, 500]).find(s => (max - min + 3 * room) / s <= 4) || 1000;
            const lo = Math.max(0, Math.floor((min - room) / step) * step);
            const hi = Math.ceil((max + room) / step) * step;
            const x = i => pad.left + (last ? i * w / last : w / 2);
            const y = v => pad.top + h - (v - lo) / (hi - lo) * h;
            const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
            const labels = [...new Set(last > 2 ? [0, Math.round(last / 2), last] : [0, last])];
            const anchor = i => !last ? 'middle' : i === 0 ? 'start' : i === last ? 'end' : 'middle';
            const dense = last > 0 && w / last < 12; // viele Legs: nur Linie, Punkte beim Antippen
            const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length;
            const middle = mean(values);

            host.innerHTML = `
                <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" tabindex="0" role="img" aria-label="${metric.name} je Leg: ${data.length} Legs, zuletzt ${text(values[last])}. Mit den Pfeiltasten einzelne Legs ansehen.">
                    ${ticks.map(v => `<line class="grid-line" x1="${pad.left}" x2="${pad.left + w}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${pad.left - 6}" y="${y(v) + 4}" text-anchor="end">${fine && step < 1 ? v.toFixed(1) : v}</text>`).join('')}
                    ${labels.map(i => `<text class="axis" x="${x(i)}" y="${height - 5}" text-anchor="${anchor(i)}">Leg ${first + i}</text>`).join('')}
                    ${last ? `<line class="mean-line" x1="${pad.left}" x2="${pad.left + w}" y1="${y(middle)}" y2="${y(middle)}"/><path class="series" d="${values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')}"/>` : ''}
                    ${values.map((v, i) => !dense || i === last ? `<circle class="dot" cx="${x(i)}" cy="${y(v)}" r="4"/>` : '').join('')}
                    <text class="end-label" x="${x(last) + 8}" y="${y(values[last]) + 4}">${values[last].toFixed(metric.digits)}</text>
                    <g class="cursor" style="display:none"><line y1="${pad.top}" y2="${pad.top + h}"/><circle class="dot" r="5.5"/></g>
                </svg>
                <div class="chart-tip" style="display:none" role="status"><strong></strong><span></span><span></span></div>`;

            // Zusammenfassung des Zeitraums und Vergleich mit den Legs davor
            const before = all.slice(0, all.length - data.length).slice(-data.length).map(leg => num(leg[profileMetric]));
            const rated = data.filter(leg => !leg.s);
            const diff = before.length >= 5 ? middle - mean(before) : 0;
            const best = metric.low ? min : max;
            trend.textContent = `${data.length === 1 ? 'Ein Leg' : `${data.length} Legs`}: im Schnitt ${text(middle).replace('Ø ', '')}, bester Wert ${text(best).replace('Ø ', '')}${rated.length ? `, ${pct(rated.filter(leg => leg.w).length, rated.length)} gewonnen` : ''}.${before.length >= 5
                ? Math.abs(diff) < 0.5 * 10 ** -metric.digits ? ' Genauso gut wie in den Legs davor.' : ` ${Math.abs(diff).toFixed(metric.digits)} ${(diff > 0) !== Boolean(metric.low) ? 'besser' : 'schwächer'} als in den ${before.length} Legs davor.` : ''}`;

            const game1 = leg => profileMode === 'x01' ? leg.m || '' : modeTitle(profileMode);
            const result = leg => leg.s ? 'allein gespielt' : leg.w ? 'gewonnen' : 'verloren';
            table.innerHTML = `<table class="stat-table"><tr><th>Leg</th><th>Datum</th><th>Spiel</th><th>${metric.name}</th>${profileMetric === 'd' ? '' : '<th>Darts</th>'}<th>Ergebnis</th></tr>${data
                .map((leg, i) => `<tr><th>${first + i}</th><td>${formatDate(leg.t)}</td><td>${escapeHtml(game1(leg))}</td><td>${values[i].toFixed(metric.digits)}</td>${profileMetric === 'd' ? '' : `<td>${num(leg.d)}</td>`}<td>${result(leg)}</td></tr>`)
                .reverse().join('')}</table>`;

            const svg = host.querySelector('svg');
            const cursor = svg.querySelector('.cursor');
            const tip = host.querySelector('.chart-tip');
            let selected = last;
            const show = index => {
                selected = Math.min(last, Math.max(0, index));
                const leg = data[selected];
                const cx = x(selected);
                const cy = y(values[selected]);
                cursor.style.display = '';
                cursor.querySelector('line').setAttribute('x1', cx);
                cursor.querySelector('line').setAttribute('x2', cx);
                cursor.querySelector('circle').setAttribute('cx', cx);
                cursor.querySelector('circle').setAttribute('cy', cy);
                const [value, when, detail] = tip.children;
                value.textContent = text(values[selected]);
                when.textContent = `Leg ${first + selected} · ${formatDate(leg.t)} · ${game1(leg)}`;
                detail.textContent = `${num(leg.d)} Darts · ${result(leg)}`;
                tip.style.display = '';
                tip.style.left = `${Math.min(width - tip.offsetWidth, Math.max(0, cx - tip.offsetWidth / 2))}px`;
                tip.style.top = `${cy > height / 2 ? cy - tip.offsetHeight - 10 : cy + 12}px`;
            };
            const hide = () => {
                cursor.style.display = 'none';
                tip.style.display = 'none';
            };
            const nearest = event => {
                const rect = svg.getBoundingClientRect();
                return last ? Math.round(((event.clientX - rect.left) * width / rect.width - pad.left) / w * last) : 0;
            };
            svg.addEventListener('pointerdown', e => show(nearest(e)));
            svg.addEventListener('pointermove', e => show(nearest(e)));
            svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
            svg.addEventListener('focus', () => show(selected));
            svg.addEventListener('blur', hide);
            svg.addEventListener('keydown', e => {
                const move = { ArrowLeft: -1, ArrowRight: 1, Home: -data.length, End: data.length }[e.key];
                if (move === undefined) return;
                e.preventDefault();
                show(selected + move);
            });
        }

