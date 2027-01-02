
        // ===== Profil: Reiter, Entwicklung über die Zeit und persönliche Rekorde =====
        let profileTab = 'values';
        let trendCount = 30;
        let trendGroup = 'x01';
        let trendStart = '';
        const PROFILE_TABS = [['values', 'Werte'], ['trend', 'Verlauf'], ['matches', 'Matches'], ['versus', 'Vergleich']];
        const TREND_COUNTS = [[10, '10'], [30, '30'], [50, '50'], [100, '100'], [0, 'Gesamt']];
        const ROLLING = 10;

        const tabsHtml = () => `<div class="profile-tabs" role="group" aria-label="Ansicht im Profil">${PROFILE_TABS.map(([id, label]) => `<button type="button" data-profile-tab="${id}" aria-pressed="${profileTab === id}">${label}</button>`).join('')}</div>`;
        const choiceRow = (attr, list, active, label) => `<div class="range-row" role="group" aria-label="${label}">${list.map(([value, text]) => `<button type="button" data-${attr}="${value}" aria-pressed="${String(value) === String(active)}">${text}</button>`).join('')}</div>`;
        const countRow = () => `<div class="filter-block"><p>Letzte Matches</p>${choiceRow('trend-count', TREND_COUNTS, trendCount, 'Letzte Matches')}</div>`;
        const lastOf = (list, n) => n ? list.slice(-n) : list;
        const fixed = (v, digits = 1, unit = '') => v === null || v === undefined ? '–' : `${v.toFixed(digits)}${unit}`;
        const matchWord = n => `${n} ${n === 1 ? 'Match' : 'Matches'}`;

        // Je Diagramm: Wert aus zusammengezählten Aufnahmen, welche Matches ihn kennen und wie er angezeigt wird
        const TRENDS = {
            avg: { title: 'Average', digits: 1, of: list => avgOf(sumTally(list)), has: x => x.t.darts > 0 },
            f9: { title: 'First 9 Average', digits: 1, of: list => f9Of(sumTally(list)), has: x => x.t.f9darts > 0 },
            win: { title: 'Gewinnquote', digits: 0, unit: ' %', share: true, of: winRate, has: x => !x.solo, one: x => x.won ? 'gewonnen' : 'verloren' },
            co: { title: 'Checkout-Quote', digits: 0, unit: ' %', share: true, of: list => coOf(sumTally(list)), has: x => x.t.coTry > 0, one: x => `${x.t.coHit} von ${x.t.coTry} Chancen` }
        };
        const HIGHS = [['h100', '100–139'], ['h140', '140–170'], ['h171', '171–179'], ['h180', '180']];

        function trendEntries() {
            return entriesOf(profileName).filter(x => x.group === trendGroup && (!trendStart || x.g === trendStart));
        }

        function trendHtml() {
            const entries = entriesOf(profileName);
            const groups = MODE_IDS.filter(id => entries.some(x => x.group === id));
            if (!groups.length) return `<p class="chart-empty">${escapeHtml(profileName)} hat noch kein Match gespielt. Der Verlauf beginnt mit dem ersten beendeten Match.</p>`;
            if (!groups.includes(trendGroup)) trendGroup = groups[0];
            const starts = trendGroup === 'x01' ? X01.filter(g => entries.some(x => x.g === g)) : [];
            if (!starts.includes(trendStart)) trendStart = '';
            const all = trendEntries();
            const list = lastOf(all, trendCount);
            const old = list.filter(x => x.old).length;
            const x01 = trendGroup === 'x01';
            const card = key => `<div class="glass-card rounded-3xl p-4 sm:p-5 space-y-2 trend-card" data-trend="${key}">
                <div class="trend-head"><h3 class="text-sm font-extrabold text-white">${TRENDS[key].title}</h3><strong></strong></div>
                <div class="avg-chart"></div><p class="trend-note"></p></div>`;
            return `
                ${groups.length > 1 ? `<div class="mode-row" role="group" aria-label="Spielmodus wählen">${groups.map(id => `<button type="button" data-trend-group="${id}" aria-pressed="${trendGroup === id}">${modeTitle(id)}</button>`).join('')}</div>` : ''}
                ${countRow()}
                ${starts.length > 1 ? `<div class="filter-block"><p>Startpunkte</p>${choiceRow('trend-start', [['', 'Alle'], ...starts.map(g => [g, g])], trendStart, 'Startpunkte')}</div>` : ''}
                <p class="text-sm text-slate-300" id="trend-range">${matchWord(list.length)}, ${formatDate(list[0].e)} bis ${formatDate(list[list.length - 1].e)}</p>
                ${old ? `<p class="info-note">${old === 1 ? 'Ein älteres Match hat' : `${old} ältere Matches haben`} keine einzelnen Aufnahmen gespeichert. ${x01 ? `${old === 1 ? 'Es zählt' : 'Sie zählen'} bei Average, First 9 und Gewinnquote mit, aber nicht bei Checkout-Quote und High Scores.` : ''}</p>` : ''}
                ${x01 ? `${card('avg')}${card('f9')}` : ''}${card('win')}${x01 ? `${card('co')}
                <div class="glass-card rounded-3xl p-4 sm:p-5 space-y-2 trend-card" data-trend="high">
                    <div class="trend-head"><h3 class="text-sm font-extrabold text-white">180er und High Scores</h3><strong></strong></div>
                    <div class="avg-chart"></div><ul class="trend-legend"></ul><p class="trend-note"></p></div>` : ''}
                ${x01 ? recordsHtml(all) : ''}
                <details class="glass-card rounded-3xl p-4 sm:p-5"><summary class="text-sm font-bold text-white">Als Tabelle anzeigen</summary><div class="mt-2 overflow-x-auto">${trendTable(list, x01)}</div></details>`;
        }

        function trendTable(list, x01) {
            const head = ['Datum', 'Spiel', 'Ergebnis', ...(x01 ? ['Ø', 'First 9', 'Checkout', ...HIGHS.map(h => h[1])] : [])];
            return `<table class="stat-table"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${[...list].reverse().map(x => `<tr><th>${formatDate(x.e)}</th><td>${x01 ? x.g : modeTitle(x.group)}</td><td>${x.solo ? 'allein' : x.won ? 'gewonnen' : 'verloren'}</td>${x01
                ? `<td>${fixed(avgOf(x.t))}</td><td>${fixed(f9Of(x.t))}</td><td>${x.t.coTry ? `${x.t.coHit}/${x.t.coTry}` : '–'}</td>${HIGHS.map(([k]) => `<td>${x.old ? '–' : x.t[k]}</td>`).join('')}` : ''}</tr>`).join('')}</table>`;
        }

        // ----- Diagramme -----
        function niceScale(values, share) {
            if (share) return { lo: 0, hi: 100, step: 25 };
            const min = Math.min(...values), max = Math.max(...values);
            const step = [5, 10, 20, 50].find(s => (max - min + 4) / s <= 4) || 100;
            return { lo: Math.max(0, Math.floor((min - 2) / step) * step), hi: Math.ceil((max + 2) / step) * step, step };
        }

        // Rahmen mit Achse, Hilfslinien und Anzeige beim Antippen; draw liefert die Zeichnung, tip den Text je Stelle
        function chartFrame(host, { count, lo, hi, step, label, axis, draw, tip, center }) {
            const width = Math.max(240, host.clientWidth), height = 190;
            const pad = { top: 12, right: center ? 10 : 42, bottom: 24, left: 34 };
            const w = width - pad.left - pad.right, h = height - pad.top - pad.bottom;
            const x = i => center ? pad.left + (i + .5) * w / count : pad.left + (count > 1 ? i * w / (count - 1) : w / 2);
            const y = v => pad.top + h - (v - lo) / (hi - lo) * h;
            const ticks = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
            const marks = [...new Set(count > 2 ? [0, Math.floor((count - 1) / 2), count - 1] : [0, count - 1])];
            const anchor = i => count === 1 ? 'middle' : i === 0 ? 'start' : i === count - 1 ? 'end' : 'middle';
            host.innerHTML = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" tabindex="0" role="img" aria-label="${escapeHtml(label)}. Mit den Pfeiltasten einzelne Werte ansehen.">
                ${ticks.map(v => `<line class="grid-line" x1="${pad.left}" x2="${pad.left + w}" y1="${y(v)}" y2="${y(v)}"/><text class="axis" x="${pad.left - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
                ${marks.map(i => `<text class="axis" x="${center && count > 1 ? (i === 0 ? pad.left : i === count - 1 ? pad.left + w : x(i)) : x(i)}" y="${height - 5}" text-anchor="${anchor(i)}">${axis(i)}</text>`).join('')}
                <g class="cursor" style="display:none"><line y1="${pad.top}" y2="${pad.top + h}"/></g>
                ${draw(x, y, w)}</svg><div class="chart-tip" style="display:none" role="status"></div>`;
            const svg = host.querySelector('svg'), line = svg.querySelector('.cursor'), box = host.querySelector('.chart-tip');
            let at = count - 1;
            const show = i => {
                at = Math.min(count - 1, Math.max(0, i));
                line.style.display = '';
                ['x1', 'x2'].forEach(k => line.firstElementChild.setAttribute(k, x(at)));
                box.replaceChildren(...tip(at).map((text, k) => Object.assign(document.createElement(k ? 'span' : 'strong'), { textContent: text })));
                box.style.display = '';
                box.style.left = `${Math.min(width - box.offsetWidth, Math.max(0, x(at) + (x(at) > width / 2 ? -box.offsetWidth - 10 : 10)))}px`;
                box.style.top = '8px';
            };
            const hide = () => { line.style.display = box.style.display = 'none'; };
            const nearest = e => {
                const rect = svg.getBoundingClientRect(), px = (e.clientX - rect.left) * width / rect.width - pad.left;
                return center ? Math.floor(px / w * count) : count > 1 ? Math.round(px / w * (count - 1)) : 0;
            };
            svg.addEventListener('pointerdown', e => show(nearest(e)));
            svg.addEventListener('pointermove', e => show(nearest(e)));
            svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
            svg.addEventListener('focus', () => show(at));
            svg.addEventListener('blur', hide);
            svg.addEventListener('keydown', e => {
                const move = { ArrowLeft: -1, ArrowRight: 1, Home: -count, End: count }[e.key];
                if (move === undefined) return;
                e.preventDefault();
                show(at + move);
            });
        }

        function drawTrends() {
            if (profileTab !== 'trend' || currentView !== 'profile') return;
            const all = trendEntries();
            const cards = document.querySelectorAll('#profile-body .trend-card');
            cards.forEach(card => card.dataset.trend === 'high' ? drawHighs(card, all) : drawTrend(card, all, TRENDS[card.dataset.trend]));
        }

        function drawTrend(card, all, trend) {
            const host = card.querySelector('.avg-chart'), note = card.querySelector('.trend-note'), head = card.querySelector('strong');
            // Der Zeitraum gilt für alle Diagramme gleich, auch wenn einem Match ein Wert fehlt
            const period = lastOf(all, trendCount);
            const list = period.filter(trend.has);
            const text = v => fixed(v, trend.digits, trend.unit);
            if (!list.length) {
                head.textContent = '–';
                host.classList.add('empty');
                host.innerHTML = '<p class="chart-empty">In diesem Zeitraum gibt es dafür noch keine gespeicherten Daten.</p>';
                note.textContent = '';
                return;
            }
            host.classList.remove('empty');
            const known = all.filter(trend.has);
            const first = known.length - list.length;
            const line = list.map((_, i) => trend.of(known.slice(Math.max(0, first + i + 1 - ROLLING), first + i + 1)));
            const single = trend.share ? [] : list.map(x => trend.of([x]));
            const scale = niceScale([...line, ...single], trend.share);
            const last = list.length - 1;
            const total = trend.of(list);
            head.textContent = text(total);
            chartFrame(host, {
                ...scale, count: list.length, label: `${trend.title}: ${matchWord(list.length)}, im Schnitt ${text(total)}, zuletzt ${text(line[last])}`,
                axis: i => formatDate(list[i].e),
                draw: (x, y) => `${single.map((v, i) => `<circle class="faint-dot" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${list.length > 60 ? 2 : 3}"/>`).join('')}
                    ${last ? `<path class="series" d="${line.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')}"/>` : ''}
                    <circle class="dot" cx="${x(last)}" cy="${y(line[last])}" r="4"/><text class="end-label" x="${x(last) + 8}" y="${y(line[last]) + 4}">${fixed(line[last], trend.digits)}</text>`,
                tip: i => [text(line[i]), `Schnitt aus ${matchWord(Math.min(ROLLING, first + i + 1))}`, `${formatDate(list[i].e)} · ${modeGroup(list[i].g) === 'x01' ? list[i].g : modeTitle(list[i].group)}`, `Dieses Match: ${trend.one ? trend.one(list[i]) : text(single[i])}`]
            });
            // Vergleich mit gleich vielen Matches davor
            const before = trendCount ? known.slice(Math.max(0, first - list.length), first) : [];
            const diff = before.length >= 5 && list.length >= 5 ? total - trend.of(before) : null;
            const unit = trend.share ? Math.abs(diff).toFixed(0) === '1' ? ' Prozentpunkt' : ' Prozentpunkte' : '';
            note.textContent = `Linie: Schnitt der jeweils letzten ${ROLLING} Matches${single.length ? ', Punkte: einzelne Matches' : ''}.${diff === null ? '' : Math.abs(diff) < .5 * 10 ** -trend.digits ? ` Genauso gut wie in den ${before.length} Matches davor.` : ` ${Math.abs(diff).toFixed(trend.digits)}${unit} ${diff > 0 ? 'besser' : 'schwächer'} als in den ${before.length} Matches davor.`}`;
        }

        function drawHighs(card, all) {
            const host = card.querySelector('.avg-chart'), note = card.querySelector('.trend-note'), head = card.querySelector('strong'), legend = card.querySelector('.trend-legend');
            const list = lastOf(all, trendCount).filter(x => !x.old);
            host.classList.toggle('empty', !list.length);
            if (!list.length) {
                head.textContent = '–';
                host.innerHTML = '<p class="chart-empty">In diesem Zeitraum gibt es dafür noch keine gespeicherten Aufnahmen.</p>';
                legend.innerHTML = note.textContent = '';
                return;
            }
            const sum = sumTally(list);
            const count = t => HIGHS.reduce((n, [k]) => n + t[k], 0);
            head.textContent = String(count(sum));
            legend.innerHTML = HIGHS.map(([k, label]) => `<li><i class="fill-${k}"></i>${label}<b>${sum[k]}</b></li>`).join('');
            // Viele Matches zu gleich großen Säulen zusammenfassen, gezählt vom neuesten Match
            const size = [1, 2, 5, 10, 20, 50, 100].find(n => list.length / n <= 15) || Math.ceil(list.length / 15);
            const groups = [];
            for (let end = list.length; end > 0; end -= size) groups.unshift(list.slice(Math.max(0, end - size), end));
            const sums = groups.map(sumTally);
            const top = Math.max(1, ...sums.map(count));
            const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(s => top / s <= 4) || 1000;
            chartFrame(host, {
                count: groups.length, lo: 0, hi: Math.ceil(top / step) * step, step, center: true,
                label: `180er und High Scores: ${HIGHS.map(([k, label]) => `${label}: ${sum[k]}`).join(', ')}`,
                axis: i => formatDate(groups[i][0].e),
                draw: (x, y, w) => {
                    const bar = Math.min(24, w / groups.length - 2);
                    return sums.map((t, i) => {
                        let base = 0;
                        const parts = HIGHS.filter(([k]) => t[k]);
                        return parts.map(([k], n) => {
                            const y1 = y(base + t[k]), y0 = y(base) - (base ? 2 : 0), left = x(i) - bar / 2, r = n === parts.length - 1 ? Math.min(4, (y0 - y1) / 2, bar / 2) : 0;
                            base += t[k];
                            return `<path class="fill-${k}" d="M${left} ${y0}V${y1 + r}Q${left} ${y1} ${left + r} ${y1}H${left + bar - r}Q${left + bar} ${y1} ${left + bar} ${y1 + r}V${y0}Z"/>`;
                        }).join('');
                    }).join('');
                },
                tip: i => [`${count(sums[i])} High Scores`, ...HIGHS.map(([k, label]) => `${label}: ${sums[i][k]}`), groups[i].length > 1 ? `${groups[i].length} Matches, ${formatDate(groups[i][0].e)}–${formatDate(groups[i][groups[i].length - 1].e)}` : formatDate(groups[i][0].e)]
            });
            note.textContent = `${size > 1 ? `Jede Säule fasst ${size} Matches zusammen, die erste kann weniger enthalten.` : 'Eine Säule je Match.'} Im Schnitt ${(count(sum) / list.length).toFixed(1)} je Match.`;
        }

        // ----- Rekorde -----
        function recordsHtml(all) {
            const rows = [];
            const a = state.stats?.[profileName] || {};
            const best = (list, value, low = false) => list.reduce((top, x) => {
                const v = value(x);
                return !v ? top : !top || (low ? v < top.v : v > top.v) ? { v, x } : top;
            }, null);
            // older: Bestwert aus der Zeit vor der Match-Historie, er hat kein Datum
            const add = (label, found, text, older, low = false) => {
                const wins = num(older) && (!found || (low ? older < found.v : older > found.v));
                if (wins || found) rows.push({ label, value: text(wins ? older : found.v), x: wins ? null : found.x });
            };
            const exact = all.filter(x => !x.old);
            const legs = exact.flatMap(x => x.r.legs.map(leg => ({ ...x, leg, lt: leg.tally[x.i] })));
            add('Bester Match-Average', best(all.filter(x => x.t.darts >= 15), x => avgOf(x.t)), v => v.toFixed(1));
            add('Beste First 9 in einem Leg', best([...legs.filter(x => x.lt.f9darts >= 9).map(x => ({ ...x, v: f9Of(x.lt) })), ...all.filter(x => x.old).flatMap(x => x.legs.filter(leg => num(leg.f) && leg.d >= 9).map(leg => ({ ...x, v: leg.f })))], x => x.v), v => v.toFixed(1));
            add('Höchste Aufnahme', best(all, x => x.t.best), String, trendStart ? 0 : a.best);
            add('Höchstes Checkout', best(exact, x => x.t.co), String, trendStart ? 0 : a.co);
            (trendStart ? [trendStart] : X01).forEach(g => add(`Kürzestes Leg ${g}`, best(all.filter(x => x.g === g && !(x.m && x.m.c.starts)).map(x => ({ ...x, v: x.old ? Math.min(...x.legs.filter(leg => leg.w).map(leg => num(leg.d) || Infinity)) : x.t.bl })).filter(x => Number.isFinite(x.v)), x => x.v, true), v => `${v} Darts`, 0, true));
            add('Meiste 180er in einem Match', best(exact, x => x.t.h180), String);
            add('Meiste Aufnahmen ab 100 in einem Match', best(exact, x => HIGHS.reduce((n, [k]) => n + x.t[k], 0)), String);
            let run = 0;
            const streak = rated(all).reduce((top, x) => {
                run = x.won ? run + 1 : 0;
                return run > (top ? top.v : 1) ? { v: run, x } : top;
            }, null);
            add('Längste Siegesserie', streak, v => matchWord(v));
            if (!rows.length) return '';
            return `<div class="glass-card rounded-3xl p-4 sm:p-5 space-y-2">
                <h3 class="text-sm font-extrabold text-white">Persönliche Rekorde${trendStart ? ` in ${trendStart}` : ''}</h3>
                <p class="trend-note">Aus dem gesamten Zeitraum. Tippe auf einen Rekord, um das Match zu öffnen.</p>
                <ul class="record-list">${rows.map(r => {
                    const inner = `<span>${r.label}<small>${r.x ? `${formatDate(r.x.e)}` : 'vor der Match-Historie'}</small></span><strong>${r.value}</strong>`;
                    return `<li>${r.x ? `<button type="button" data-open-match="${r.x.id}">${inner}<i aria-hidden="true">›</i></button>` : `<div>${inner}<i></i></div>`}</li>`;
                }).join('')}</ul></div>`;
        }
