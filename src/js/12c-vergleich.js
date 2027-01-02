
        // ===== Profil: zwei Spieler vergleichen =====
        // Verglichen wird nur innerhalb derselben Regeln, zum Beispiel 501 mit Double Out gegen 501 mit Double Out.
        let versusName = '';
        let versusKey = '';
        const ENOUGH = { matches: 5, chances: 10 };

        // Handicap-Matches und ältere Matches ohne gespeicherte Regeln haben keinen Schlüssel und bleiben draußen
        function versusKeyOf(x) {
            if (x.old || x.m.c.starts) return '';
            return x.group === 'x01' ? `${x.g}|${x.m.c.in || 'straight'}|${x.m.c.out}` : x.g;
        }
        function versusTitle(key) {
            const [g, start, out] = key.split('|');
            return out ? `${g}, ${start === 'double' ? 'Double In, ' : ''}${out === 'double' ? 'Double Out' : 'Single Out'}` : modeTitle(g);
        }

        function versusHtml() {
            const names = Object.keys(state.stats || {}).filter(n => !withoutStats(n) && n !== profileName);
            const others = [...new Set([...state.players, ...state.roster].map(n => statsKey(n)).concat(names))].filter(n => !withoutStats(n) && n !== profileName);
            if (!others.length) return '<p class="chart-empty">Für einen Vergleich brauchst du mindestens zwei Spieler.</p>';
            const mine = entriesOf(profileName);
            if (!others.includes(versusName)) {
                const met = n => mine.filter(x => x.m && x.m.p.some(p => fold(p) === fold(n))).length;
                versusName = [...others].sort((a, b) => met(b) - met(a))[0];
            }
            const rivalEntries = entriesOf(versusName);
            const count = (list, key) => list.filter(x => versusKeyOf(x) === key).length;
            const keys = [...new Set([...mine, ...rivalEntries].map(versusKeyOf).filter(Boolean))].map(key => ({ key, a: count(mine, key), b: count(rivalEntries, key) }))
                .filter(k => k.a && k.b).sort((x, y) => Math.min(y.a, y.b) - Math.min(x.a, x.b) || y.a + y.b - x.a - x.b);
            if (!keys.some(k => k.key === versusKey)) versusKey = keys.length ? keys[0].key : '';
            const pick = `<label class="compare-row"><span>${escapeHtml(profileName)} gegen</span><select id="versus-name">${others.map(n => `<option value="${escapeHtml(n)}" ${n === versusName ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('')}</select></label>`;
            const oldMeetings = meetingsOverall();
            if (!keys.length) return `${pick}
                <p class="info-note">${escapeHtml(profileName)} und ${escapeHtml(versusName)} haben noch keinen Spielmodus mit denselben Regeln gespielt, zu dem Aufnahmen gespeichert sind. Ältere Matches ohne gespeicherte Regeln lassen sich nicht fair vergleichen.</p>${oldMeetings}`;
            return `${pick}
                <label class="compare-row"><span>Spielmodus</span><select id="versus-key">${keys.map(k => `<option value="${k.key}" ${k.key === versusKey ? 'selected' : ''}>${escapeHtml(versusTitle(k.key))} (${k.a}/${k.b})</option>`).join('')}</select></label>
                ${countRow()}
                ${versusTable(mine, rivalEntries)}
                ${oldMeetings}`;
        }

        // Bilanz über alle Regeln, auch aus der Zeit vor der Historie
        function meetingsOverall() {
            const rows = Object.entries((state.stats?.[profileName] || {}).vs || {}).filter(([key, v]) => Array.isArray(v) && num(v[1]) && validRival(key) && key.slice(key.indexOf('|') + 1) === fold(versusName))
                .map(([key, v]) => ({ label: modeTitle(key.split('|')[0]), share: v[0] / v[1], value: `${v[0]} : ${v[1] - v[0]}`, detail: `${modeTitle(key.split('|')[0])}: ${pct(v[0], v[1])} gewonnen in ${matchWord(v[1])}` }));
            return barsHtml('Alle direkten Begegnungen', rows);
        }

        function versusTable(mine, theirs) {
            const pickList = list => lastOf(list.filter(x => versusKeyOf(x) === versusKey), trendCount);
            const lists = [pickList(mine), pickList(theirs)];
            const t = lists.map(sumTally);
            // Siege gegen den Computer sagen nichts über den Vergleich zweier Menschen
            const games = lists.map(list => list.filter(x => !x.solo && !x.m.p.some(n => fold(n) === fold(BOT_NAME))));
            const x01 = versusKey.includes('|');
            const few = (i, n = lists[i].length) => n < ENOUGH.matches ? `erst ${n} von ${ENOUGH.matches} Matches` : '';
            const share = (label, hits) => [label, [0, 1].map(i => ({ v: t[i].turns ? 100 * hits(t[i]) / t[i].turns : null, text: fixed(t[i].turns ? 100 * hits(t[i]) / t[i].turns : null, 1, ' %'), note: `${hits(t[i])} von ${t[i].turns} Aufnahmen`, few: few(i) }))];
            const rows = [
                ...(x01 ? [
                    ['Average', [0, 1].map(i => ({ v: avgOf(t[i]), text: fixed(avgOf(t[i])), note: `${whole(t[i].darts)} Darts`, few: few(i) }))],
                    ['First 9 Average', [0, 1].map(i => ({ v: f9Of(t[i]), text: fixed(f9Of(t[i])), note: `${t[i].legs} Legs`, few: few(i) }))],
                    ...(versusKey.endsWith('|double') ? [['Checkout-Quote', [0, 1].map(i => ({ v: coOf(t[i]), text: fixed(coOf(t[i]), 0, ' %'), note: `${t[i].coHit} von ${t[i].coTry} Chancen`, few: t[i].coTry < ENOUGH.chances ? `erst ${t[i].coTry} von ${ENOUGH.chances} Chancen` : few(i) }))]] : []),
                    share('Aufnahmen ab 100', s => s.h100 + s.h140 + s.h171 + s.h180), share('Aufnahmen ab 140', s => s.h140 + s.h171 + s.h180),
                    share('Aufnahmen ab 171', s => s.h171 + s.h180), share('180er', s => s.h180),
                    ['Höchstes Checkout', [0, 1].map(i => ({ v: t[i].co || null, text: t[i].co || '–', note: '', few: few(i) }))]
                ] : []),
                ['Gewinnquote', [0, 1].map(i => { const v = winRate(games[i]); return { v, text: fixed(v, 0, ' %'), note: `${games[i].filter(x => x.won).length} von ${games[i].length} gewonnen`, few: few(i, games[i].length) }; })]
            ];
            const direct = lists[0].filter(x => x.m.p.length === 2 && x.m.p.some(n => fold(n) === fold(versusName)));
            const won = direct.filter(x => x.won).length;
            const thin = rows.some(([, pair]) => pair.some(c => c.few));
            return `
                <div class="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
                    <p class="text-xs font-semibold text-slate-400">${escapeHtml(versusTitle(versusKey))} · ${lists[0].length} und ${matchWord(lists[1].length)}</p>
                    <div class="versus-table" role="table" aria-label="Vergleich">
                        <div class="versus-head" role="row"><b role="columnheader">${escapeHtml(profileName)}</b><span role="columnheader"></span><b role="columnheader">${escapeHtml(versusName)}</b></div>
                        ${rows.map(([label, pair]) => {
                            const fair = pair.every(c => !c.few && c.v !== null);
                            const cell = i => { const c = pair[i]; const lead = fair && c.v > pair[1 - i].v && c.text !== pair[1 - i].text; return `<div role="cell" class="${c.few ? 'few' : lead ? 'lead' : ''}"><strong>${c.text}${lead ? '<span class="sr-only"> (besser)</span>' : ''}</strong><small>${c.few || c.note}</small></div>`; };
                            return `<div role="row">${cell(0)}<span role="rowheader">${label}</span>${cell(1)}</div>`;
                        }).join('')}
                        <div role="row"><div role="cell" class="${won > direct.length - won ? 'lead' : ''}"><strong>${won}</strong><small>Siege</small></div><span role="rowheader">Direkte Begegnungen</span><div role="cell" class="${won < direct.length - won ? 'lead' : ''}"><strong>${direct.length - won}</strong><small>Siege</small></div></div>
                    </div>
                    <p class="trend-note">${thin ? `Graue Werte beruhen auf zu wenigen Daten. Ab ${ENOUGH.matches} Matches und ${ENOUGH.chances} Checkout-Chancen je Spieler zeigt die App, wer vorne liegt.` : 'Blau markiert ist der bessere Wert.'} Handicap-Matches zählen hier nicht, bei der Gewinnquote auch keine Spiele gegen den Computer.</p>
                </div>`;
        }

        // ----- Bedienung der neuen Reiter -----
        function profileTabHtml() {
            return { trend: trendHtml, matches: matchesHtml, versus: versusHtml }[profileTab]();
        }

        function bindMatchViews() {
            const body = document.getElementById('profile-body');
            body.addEventListener('click', e => {
                const btn = e.target.closest('button');
                if (!btn) return;
                const d = btn.dataset;
                let focus = '';
                const again = (attr, value) => { focus = `[data-${attr}="${value}"]`; };
                if (d.profileTab !== undefined) { profileTab = d.profileTab; matchOpen = null; again('profile-tab', profileTab); }
                else if (d.trendCount !== undefined) { trendCount = Number(d.trendCount); again('trend-count', trendCount); }
                else if (d.trendGroup !== undefined) { trendGroup = d.trendGroup; again('trend-group', trendGroup); }
                else if (d.trendStart !== undefined) { trendStart = d.trendStart; again('trend-start', trendStart); }
                else if (d.matchGroup !== undefined) { matchGroup = d.matchGroup; matchLimit = 20; again('match-group', matchGroup); }
                else if (d.matchMore !== undefined) matchLimit += 20;
                else if (d.matchLeg !== undefined) { matchLeg = Number(d.matchLeg); again('match-leg', matchLeg); }
                else if (d.openMatch !== undefined) { matchScroll = profileTab === 'matches' ? window.scrollY : 0; matchOpen = d.openMatch; matchLeg = 0; profileTab = 'matches'; focus = '[data-match-back]'; }
                else if (d.matchBack !== undefined) { again('open-match', matchOpen); matchOpen = null; }
                else return;
                const legs = body.querySelector('.leg-row')?.scrollLeft || 0;
                renderProfile();
                if (d.matchLeg !== undefined) body.querySelector('.leg-row').scrollLeft = legs;
                if (d.openMatch !== undefined) window.scrollTo(0, 0);
                if (d.matchBack !== undefined) window.scrollTo(0, matchScroll);
                if (focus) body.querySelector(focus)?.focus({ preventScroll: true });
            });
            body.addEventListener('change', e => {
                if (e.target.id === 'versus-name') versusName = e.target.value;
                else if (e.target.id === 'versus-key') versusKey = e.target.value;
                else return;
                const id = e.target.id;
                renderProfile();
                document.getElementById(id).focus({ preventScroll: true });
            });
        }
