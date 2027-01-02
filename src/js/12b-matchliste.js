
        // ===== Profil: gespielte Matches und ein Match im Einzelnen =====
        let matchOpen = null;
        let matchLeg = 0;
        let matchGroup = '';
        let matchLimit = 20;
        let matchScroll = 0;

        const formatTime = time => new Date(time).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
        const gameTitle = g => X01.includes(g) ? g : modeTitle(g);
        const playerName = n => fold(n) === fold(BOT_NAME) ? BOT_NAME : n;
        function formatDuration(seconds) {
            const minutes = Math.round(seconds / 60);
            return seconds < 60 ? `${seconds} Sekunden` : minutes < 60 ? `${minutes} Min.` : `${Math.floor(minutes / 60)} Std. ${minutes % 60} Min.`;
        }

        // Ein älteres Match steht bei jedem Spieler mit derselben Zeit, daraus ergeben sich die Gegner
        function olderPlayers(t) {
            return Object.keys(state.stats || {}).filter(name => !withoutStats(name)).map(name => ({ name, x: olderMatches(name, new Set()).find(x => x.e === t) })).filter(p => p.x);
        }

        function scoreOf(entry) {
            if (!entry.old) {
                const use = entry.m.c.sets > 1 ? entry.r.sets : entry.r.legsWon;
                const other = use.filter((_, i) => i !== entry.i);
                return { own: use[entry.i], other, names: entry.m.p.filter((_, i) => i !== entry.i), unit: entry.m.c.sets > 1 ? 'Sets' : 'Legs' };
            }
            const rest = olderPlayers(entry.e).filter(p => p.name !== profileName);
            return { own: entry.t.legsWon, other: rest.length ? rest.map(p => p.x.t.legsWon) : [entry.t.legs - entry.t.legsWon], names: rest.map(p => p.name), unit: 'Legs' };
        }

        function matchesHtml() {
            const entries = entriesOf(profileName).reverse();
            if (matchOpen) {
                const entry = entries.find(x => x.id === matchOpen);
                if (entry) return entry.old ? olderHtml(entry) : matchHtml(entry);
                matchOpen = null;
            }
            if (!entries.length) return `<p class="chart-empty">${escapeHtml(profileName)} hat noch kein Match gespielt. Jedes beendete Match erscheint hier von selbst.</p>`;
            const groups = MODE_IDS.filter(id => entries.some(x => x.group === id));
            if (!groups.includes(matchGroup)) matchGroup = '';
            const list = entries.filter(x => !matchGroup || x.group === matchGroup);
            const shown = list.slice(0, matchLimit);
            return `
                ${groups.length > 1 ? `<div class="mode-row" role="group" aria-label="Spielmodus wählen"><button type="button" data-match-group="" aria-pressed="${!matchGroup}">Alle</button>${groups.map(id => `<button type="button" data-match-group="${id}" aria-pressed="${matchGroup === id}">${modeTitle(id)}</button>`).join('')}</div>` : ''}
                <p class="text-sm text-slate-400">${matchWord(list.length)}, das neueste zuerst</p>
                <ul class="match-list">${shown.map(x => {
                    const s = scoreOf(x);
                    const against = x.solo ? 'Allein gespielt' : s.names.length ? `gegen ${s.names.map(playerName).join(', ')}` : 'Gegner ohne Statistik';
                    const value = x.group === 'x01' ? `Ø ${fixed(avgOf(x.t))}` : '';
                    return `<li><button type="button" data-open-match="${x.id}">
                        <span class="match-mark ${x.solo ? '' : x.won ? 'won' : 'lost'}">${x.solo ? '–' : x.won ? 'S' : 'N'}<span class="sr-only">${x.solo ? '' : x.won ? 'gewonnen' : 'verloren'}</span></span>
                        <span class="match-main"><b>${escapeHtml(gameTitle(x.g))} ${escapeHtml(against)}</b><small>${formatTime(x.e)}${value ? ` · ${value}` : ''}</small></span>
                        <strong>${x.solo ? '' : `${s.own}:${s.other.length > 1 ? Math.max(...s.other) : s.other[0]}`}</strong><i aria-hidden="true">›</i></button></li>`;
                }).join('')}</ul>
                ${list.length > shown.length ? `<button type="button" class="wide-btn" data-match-more>Weitere ${Math.min(20, list.length - shown.length)} anzeigen</button>` : ''}
                <p class="text-xs text-slate-400">S: gewonnen, N: verloren. Bei mehreren Gegnern zählt rechts der beste.</p>`;
        }

        const factsHtml = list => `<dl class="fact-list">${list.filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('')}</dl>`;
        const backButton = () => '<button type="button" class="back-link" data-match-back>‹ Alle Matches</button>';

        function rulesText(m) {
            const c = m.c, parts = [];
            if (X01.includes(m.g)) parts.push(c.in === 'double' ? 'Double In' : '', c.out === 'double' ? 'Double Out' : 'Single Out', c.starts ? 'Handicap' : '');
            if (c.marks && m.g === 'cricket') parts.push(c.marks === 3 ? '' : `${c.marks}× zum Schließen`);
            if (c.target && m.g === 'bulljagd') parts.push(`bis ${c.target} Punkte`);
            if (c.rounds && m.g === 'chaos') parts.push(`${c.rounds} Runden`);
            if (c.limit && m.g === 'challenger') parts.push(`${c.limit} Strafpunkte`);
            return [gameTitle(m.g), ...parts.filter(Boolean)].join(', ');
        }

        // Statistik je Spieler: [Name, Wert]. Zeilen ohne jeden Wert fallen weg.
        function statRows(m, tallies, whole = true) {
            const perTurn = (t, k = 'pts', d = 1) => t.turns ? (t[k] / t.turns).toFixed(d) : '–';
            const rows = X01.includes(m.g) ? [
                ['Average', t => fixed(avgOf(t))], ['First 9 Average', t => fixed(f9Of(t))],
                ...(m.c.out === 'double' ? [['Checkout-Quote', t => fixed(coOf(t), 0, ' %')], ['Checkout-Chancen', t => t.coTry ? `${t.coHit} von ${t.coTry}` : '–']] : []),
                ['Höchstes Checkout', t => t.co || '–'], ['Höchste Aufnahme', t => t.best],
                ['180', t => t.h180], ['171–179', t => t.h171], ['140–170', t => t.h140], ['100–139', t => t.h100], ['Bust', t => t.bust],
                ...(whole ? [['Kürzestes Leg', t => t.bl ? `${t.bl} Darts` : '–']] : [])
            ] : {
                cricket: [['Marks pro Runde', t => perTurn(t, 'marks', 2)], ['Beste Aufnahme', t => t.best ? `${t.best} Marks` : '–'], ['Punkte', t => t.pts]],
                elim: [['Average', t => fixed(avgOf(t))], ['Höchste Aufnahme', t => t.best], ['Überworfen', t => t.bust]],
                bulljagd: [['Punkte je Aufnahme', t => perTurn(t)], ['Beste Aufnahme', t => t.best]],
                shanghai: [['Punkte je Aufnahme', t => perTurn(t)], ['Beste Aufnahme', t => t.best], ['Trefferquote', t => pct(t.hits, t.darts)]],
                halfit: [['Punkte je Aufnahme', t => perTurn(t)], ['Beste Aufnahme', t => t.best]],
                atc: [['Trefferquote', t => pct(t.hits, t.darts)], ['Treffer', t => t.hits]],
                killer: [['Leben genommen', t => t.hits]],
                catch40: [['Punkte', t => t.pts], ['Checkouts geschafft', t => `${t.hits} von ${t.turns}`]],
                chaos: [['Aufgaben geschafft', t => `${t.hits} von ${t.turns}`]],
                challenger: [['Punkte je Aufnahme', t => perTurn(t)], ['Höchste Aufnahme', t => t.best], ['Strafpunkte', t => t.pen]]
            }[m.g];
            return [...rows, ['Geworfene Darts', t => t.darts]].map(([label, f]) => [label, tallies.map(f)]).filter(([, values]) => values.some(v => ![0, '0', '0.0', '0.00', '–'].includes(v)));
        }

        const statTable = (names, rows) => `<div class="overflow-x-auto"><table class="stat-table duel-table"><tr><th></th>${names.map(n => `<th>${escapeHtml(n)}</th>`).join('')}</tr>${rows.map(([label, values]) => `<tr><th>${label}</th>${values.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table></div>`;

        function resultHtml(names, results, winner, note) {
            return `<div class="glass-card rounded-3xl p-4 sm:p-5">
                <p class="text-xs font-semibold text-slate-400">${note}</p>
                <ol class="result-list">${names.map((name, i) => `<li class="${i === winner ? 'winner' : ''}"><span>${escapeHtml(name)}${i === winner ? '<small>Sieger</small>' : ''}</span>${results.map(r => `<strong>${r[i]}</strong>`).join('')}</li>`).join('')}</ol></div>`;
        }

        function matchHtml({ m, r }) {
            const names = m.p.map(playerName);
            const sets = m.c.sets > 1;
            if (!r.legs[matchLeg]) matchLeg = 0;
            const unit = sets ? 'Ergebnis in Sets' : 'Ergebnis in Legs';
            const solo = names.length < 2;
            return `
                ${backButton()}
                ${resultHtml(names, [sets ? r.sets : r.legsWon], r.winner, `${escapeHtml(rulesText(m))} · ${unit}`)}
                ${factsHtml([
                    ['Datum', `${formatTime(m.e)} Uhr`], ['Spielmodus', rulesText(m)], m.k && ['Wettbewerb', m.k === 'ko' ? 'Turnier' : 'Liga'],
                    ['Spieler', names.map(n => n === BOT_NAME && m.c.bot ? `${n} (Ø ${m.c.bot})` : n).join(', ')],
                    m.c.starts && ['Startpunkte', names.map((n, i) => `${n} ${m.c.starts[i]}`).join(', ')],
                    ['Sets', sets ? `${r.sets.reduce((a, b) => a + b, 0)} gespielt, ${m.c.sets} zum Sieg` : '1'], ['Legs', `${r.legs.length} gespielt, ${m.c.legs} ${sets ? 'je Set' : 'zum Sieg'}`],
                    ['Gewinner', solo ? 'allein gespielt' : names[r.winner]],
                    ['Gesamtdauer', m.dur ? formatDuration(m.dur) : 'nicht messbar, das Match war unterbrochen'], ['Match-ID', m.id.toUpperCase()]
                ])}
                <div class="glass-card rounded-3xl p-4 sm:p-5 space-y-2"><h3 class="text-sm font-extrabold text-white">Statistik des Matches</h3>${statTable(names, statRows(m, r.total))}</div>
                <div class="glass-card rounded-3xl p-4 sm:p-5 space-y-3" id="leg-card">
                    <h3 class="text-sm font-extrabold text-white">Aufnahmen je Leg</h3>
                    <div class="leg-row" role="group" aria-label="Leg wählen">${r.legs.map((leg, i) => `<button type="button" data-match-leg="${i}" aria-pressed="${i === matchLeg}"><b>${sets ? `S${leg.set} L${leg.no}` : `Leg ${leg.no}`}</b><small>${escapeHtml(solo ? '' : names[leg.winner] || '–')}</small></button>`).join('')}</div>
                    ${legHtml(m, r.legs[matchLeg], names)}
                </div>`;
        }

        function legHtml(m, leg, names) {
            const x01 = X01.includes(m.g), rule = REPLAY[m.g];
            const label = v => rule && rule.label ? rule.label(v) : v;
            const startOf = i => x01 ? (m.c.starts || [])[i] || Number(m.g) : rule.start || 0;
            const rounds = Math.max(...leg.visits.map(v => v.round));
            const at = new Map(leg.visits.map(v => [`${v.round}/${v.p}`, v]));
            const cell = v => {
                if (!v) return '<td></td>';
                const shown = v.bust ? 'Bust' : v.finish ? `${v.pts} ✓` : v.show ?? v.pts;
                const note = v.finish ? `${v.text ? `${v.text}, ` : ''}${v.darts} ${v.darts === 1 ? 'Dart' : 'Darts'}` : v.text || '';
                const big = x01 && !v.bust ? v.pts === 180 ? ' top' : v.pts >= 100 ? ' high' : '' : '';
                return `<td class="${v.finish ? 'finish' : v.bust ? 'bust' : ''}${big}"><span><b>${shown}</b><em>${label(v.all[v.p])}</em></span>${note ? `<small>${escapeHtml(note)}</small>` : ''}</td>`;
            };
            const task = n => CHAOS_TASKS[leg.tasks[n - 1]] ? `<small>${CHAOS_TASKS[leg.tasks[n - 1]][0]}</small>` : '';
            return `
                <p class="text-sm text-slate-300">${names.length > 1 ? `${escapeHtml(names[leg.start])} beginnt. ` : ''}${leg.winner === null ? '' : `${escapeHtml(names[leg.winner])} gewinnt${x01 && leg.tally[leg.winner].bl ? ` mit ${leg.tally[leg.winner].bl} Darts` : ''}.`}</p>
                <div class="overflow-x-auto"><table class="visit-table">
                    <thead><tr><th>Nr.</th>${names.map(n => `<th>${escapeHtml(n)}</th>`).join('')}</tr>
                    <tr class="legend-row"><td></td>${names.map(() => `<td><span><b>${{ killer: 'Treffer', chaos: 'Aufgabe', atc: 'Treffer', cricket: 'Marks' }[m.g] || 'Punkte'}</b><em>${x01 ? 'Rest' : 'Stand'}</em></span></td>`).join('')}</tr></thead>
                    <tbody><tr><th>Start</th>${names.map((_, i) => `<td><span><b></b><em>${label(startOf(i))}</em></span></td>`).join('')}</tr>
                    ${Array.from({ length: rounds }, (_, n) => `<tr><th>${n + 1}${task(n + 1)}</th>${names.map((_, i) => cell(at.get(`${n + 1}/${i}`))).join('')}</tr>`).join('')}</tbody></table></div>
                <h4 class="text-sm font-bold text-white">Statistik dieses Legs</h4>
                ${statTable(names, statRows(m, leg.tally, false))}`;
        }

        // Matches aus der Zeit vor der Historie: Es gibt nur Werte je Leg, keine Aufnahmen
        function olderHtml(x) {
            const people = olderPlayers(x.e);
            const names = people.map(p => p.name);
            const same = people.every(p => p.x.legs.length === people[0].x.legs.length);
            const x01 = x.group === 'x01';
            const winner = people.findIndex(p => p.x.won);
            const unit = x01 ? { name: 'Ø', digits: 1 } : { ...MODE_VIEW[x.group].leg };
            return `
                ${backButton()}
                ${resultHtml(names, [people.map(p => p.x.t.legsWon)], x.solo ? -1 : winner, `${escapeHtml(gameTitle(x.g))} · Ergebnis in Legs`)}
                <p class="info-note">Dieses Match stammt aus der Zeit vor der Match-Historie. Gespeichert sind nur Werte je Leg. Einzelne Aufnahmen, Punktestände, Dauer, Sets und Match-ID gibt es dafür nicht.${names.length < 2 && !x.solo ? ' Der Gegner hat keine Statistik oder ist nicht mehr gespeichert.' : ''}</p>
                ${factsHtml([['Datum', `${formatTime(x.e)} Uhr`], ['Spielmodus', gameTitle(x.g)], ['Spieler', names.join(', ')], ['Legs', `${x.legs.length} gespielt`], ['Gewinner', x.solo ? 'allein gespielt' : winner >= 0 ? names[winner] : 'nicht gespeichert']])}
                ${x01 ? `<div class="glass-card rounded-3xl p-4 sm:p-5 space-y-2"><h3 class="text-sm font-extrabold text-white">Statistik des Matches</h3>${statTable(names, [['Average', people.map(p => fixed(avgOf(p.x.t)))], ['First 9 Average', people.map(p => fixed(f9Of(p.x.t)))], ['Höchste Aufnahme', people.map(p => p.x.t.best || '–')], ['Geworfene Darts', people.map(p => p.x.t.darts)]])}</div>` : ''}
                ${same ? `<div class="glass-card rounded-3xl p-4 sm:p-5 space-y-2"><h3 class="text-sm font-extrabold text-white">Werte je Leg</h3>${statTable(names, x.legs.map((_, i) => [`Leg ${i + 1}`, people.map(p => { const leg = p.x.legs[i]; return `${leg.w ? '✓ ' : ''}${unit.sign && !x01 ? unit.sign : x01 ? 'Ø ' : ''}${num(leg.a).toFixed(unit.digits)}${unit.unit || ''}, ${num(leg.d)} Darts`; })]))}</div>` : ''}`;
        }
