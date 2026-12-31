        function renderLeague() {
            const scheduleCurrent = ensureLeagueSchedule(false);
            const format = state.cfg.leagueFormat || 'double';
            const formatSelect = document.getElementById('league-format-select');
            if (formatSelect) formatSelect.value = format;
            const warningEl = document.getElementById('league-schedule-warning');
            if (warningEl) {
                warningEl.textContent = 'Der gespeicherte Spielplan passt nicht mehr zur aktuellen Spielerauswahl oder zum Spielformat. Erstelle den Spielplan neu, um fortzufahren.';
                warningEl.classList.toggle('hidden', scheduleCurrent);
            }

            const subtitle = document.getElementById('league-format-subtitle');
            if (subtitle) {
                subtitle.textContent = format === 'single'
                    ? 'Nur Hinspiele · 1v1-Paarungen mit minimaler Wartezeit'
                    : 'Hin- und Rückspiele · erst alle Hinspiele, dann alle Rückspiele';
            }

            const tbody = document.getElementById('league-table-body');
            const rows = leagueRanking();

            if (!rows.length) {
                tbody.innerHTML = '<tr><td colspan="7" class="py-6 text-center text-slate-400">Noch keine Liga-Ergebnisse vorhanden.</td></tr>';
            } else {
                tbody.innerHTML = rows.map((r, i) => `
                    <tr class="${r.note ? 'has-note' : ''}">
                        <td class="py-3 pr-1.5 sm:pr-3 font-black text-sky-400">${i + 1}</td>
                        <td class="league-name py-3 px-1.5 sm:px-3 font-bold text-white">${escapeHtml(r.name)}</td>
                        <td class="py-3 px-1.5 sm:px-3">${num(r.played)}</td>
                        <td class="py-3 px-1.5 sm:px-3">${num(r.wins)}</td>
                        <td class="py-3 px-1.5 sm:px-3 whitespace-nowrap">${num(r.legsFor)}:${num(r.legsAgainst)}</td>
                        <td class="py-3 px-1.5 sm:px-3">${r.avg ? r.avg.toFixed(2) : '–'}</td>
                        <td class="py-3 pl-1.5 sm:pl-3 text-right font-black text-emerald-300">${num(r.points)}</td>
                    </tr>${r.note ? `
                    <tr><td></td><td colspan="6" class="league-note px-1.5 sm:px-3 pb-3">${escapeHtml(r.note)}</td></tr>` : ''}
                `).join('');
            }

            const fixtures = state.leagueSchedule.fixtures || [];
            const completedCount = fixtures.filter(f => f.completed).length;
            const progressEl = document.getElementById('league-progress-label');
            if (progressEl) {
                progressEl.textContent = `${completedCount} / ${fixtures.length} Spiele erledigt`;
            }

            const seasonDone = fixtures.length > 0 && completedCount === fixtures.length;
            document.getElementById('league-season-done').classList.toggle('hidden', !seasonDone);
            if (seasonDone) {
                document.getElementById('league-season-text').textContent = `Saison beendet · Meister: ${leagueChampions().join(' & ')}`;
            }

            const listEl = document.getElementById('league-fixtures-list');
            if (!listEl) return;

            if (!fixtures.length) {
                listEl.innerHTML = '<div class="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 text-xs text-slate-400">Mindestens 2 Spieler im Setup auswählen, um einen 1v1-Spielplan zu erstellen.</div>';
                return;
            }

            listEl.innerHTML = fixtures.map(f => {
                const legLabel = f.leg === 1 ? 'Hinspiel' : 'Rückspiel';
                return `
                    <div class="rounded-2xl bg-slate-900/85 border ${f.completed ? 'border-emerald-500/30' : 'border-slate-700/80'} p-3.5 flex items-center justify-between gap-3">
                        <div class="min-w-0 space-y-1">
                            <div class="flex items-center gap-2 text-[11px] font-bold text-slate-400">
                                <span>#${f.matchNumber}</span>
                                <span class="rounded-md bg-slate-800 px-2 py-0.5 text-sky-300">${legLabel}</span>
                                ${f.completed ? `<span class="text-emerald-300">Sieger: ${escapeHtml(f.winner || '')}</span>` : ''}
                            </div>
                            <div class="text-sm font-black text-white truncate">
                                ${escapeHtml(f.home)} <span class="text-slate-500 font-semibold">vs</span> ${escapeHtml(f.away)}
                            </div>
                        </div>
                        <button type="button" data-start-fixture="${escapeHtml(f.id)}" ${scheduleCurrent ? '' : 'disabled'} class="shrink-0 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed ${
                            f.completed
                                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                        } px-3.5 py-2 text-xs font-black transition">
                            ${f.completed ? 'Nochmal' : 'Starten'}
                        </button>
                    </div>
                `;
            }).join('');
        }

        // ----- K.-o.-Turnierbaum -----
        const koKey = (round, index) => `${round}-${index}`;
        const koRounds = () => state.ko.slots.length ? Math.log2(state.ko.slots.length) : 0;

