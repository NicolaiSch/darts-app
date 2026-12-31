        function shuffle(list) {
            const copy = [...list];
            for (let i = copy.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [copy[i], copy[j]] = [copy[j], copy[i]];
            }
            return copy;
        }

        // Startplätze der ersten Runde; null = Freilos. Freilose werden über den Baum verteilt.
        function koSlots(names) {
            let order = [1, 2];
            while (order.length < names.length) {
                const sum = order.length * 2 + 1;
                order = order.flatMap(seed => [seed, sum - seed]);
            }
            const byes = new Set(Array.from({ length: order.length - names.length }, (_, i) => Math.floor(order.indexOf(i + 1) / 2)));
            const queue = [...names];
            return Array.from({ length: order.length / 2 }, (_, m) => [queue.shift(), byes.has(m) ? null : queue.shift()]).flat();
        }

        function koPlayers(round, index) {
            return round === 0
                ? state.ko.slots.slice(2 * index, 2 * index + 2)
                : [koWinner(round - 1, 2 * index), koWinner(round - 1, 2 * index + 1)];
        }

        function koWinner(round, index) {
            const result = state.ko.results[koKey(round, index)];
            if (result) return result.winner;
            if (round > 0) return null;
            const [a, b] = state.ko.slots.slice(2 * index, 2 * index + 2);
            return a && b ? null : a || b || null; // Freilos
        }

        function koChampion() {
            return koRounds() ? koWinner(koRounds() - 1, 0) : null;
        }

        // Alle Paarungen in Spielreihenfolge
        function koMatches() {
            return Array.from({ length: koRounds() }, (_, round) =>
                Array.from({ length: state.ko.slots.length / 2 ** (round + 1) }, (_, index) => [round, index])).flat();
        }

        function koRoundName(round) {
            return ['Finale', 'Halbfinale', 'Viertelfinale', 'Achtelfinale'][koRounds() - round - 1] || `Runde ${round + 1}`;
        }

        const koHasResults = () => Object.keys(state.ko.results).length > 0;

        function koMatchesSelection() {
            const entered = state.ko.slots.filter(Boolean);
            const names = participants();
            return entered.length === names.length && names.every(name => entered.includes(name));
        }

        function drawKo(random) {
            const names = participants();
            state.ko = { slots: names.length >= 2 ? koSlots(random ? shuffle(names) : names) : [], results: {} };
            saveState();
        }

        function ensureKo() {
            if (!koMatchesSelection() && !koHasResults() && !(game && game.ko)) drawKo(true);
            return participants().length >= 2 && koMatchesSelection();
        }

        function startKoMatch(round, index) {
            if (game && !game.finished) {
                showToast('Beende zuerst das laufende Match.', true);
                return;
            }
            if (!ensureKo()) {
                showView('bracket');
                showToast('Der Turnierbaum passt nicht zur Spielerauswahl. Bitte neu auslosen.', true);
                return;
            }
            const names = koPlayers(round, index);
            if (!names.every(Boolean) || !cricketReady()) return;
            activeLeagueFixtureId = null;
            buildGame(names, { ...state.cfg, koEnabled: true, leagueEnabled: false }, { ko: [round, index] });
        }

        function startNextKoMatch() {
            if (participants().length < 2) {
                showToast('Für ein Turnier werden mindestens 2 Spieler benötigt.', true);
                return;
            }
            if (!ensureKo()) {
                showView('bracket');
                showToast('Der Turnierbaum passt nicht zur Spielerauswahl. Bitte neu auslosen.', true);
                return;
            }
            const next = koMatches().find(([r, i]) => !state.ko.results[koKey(r, i)] && koPlayers(r, i).every(Boolean));
            if (next) {
                startKoMatch(...next);
                return;
            }
            showView('bracket');
            redrawKo(true);
        }

        function redrawKo(random) {
            if (game && game.ko) {
                showToast('Während eines Turniermatches kann nicht neu ausgelost werden.', true);
                return;
            }
            const apply = () => {
                drawKo(random);
                renderBracket();
            };
            if (!koHasResults()) {
                apply();
                return;
            }
            requestConfirmation(
                koChampion() ? 'Neues Turnier starten?' : 'Turnierbaum neu auslosen?',
                koChampion() ? `Turniersieger war ${koChampion()}. Alle Ergebnisse werden für das neue Turnier gelöscht.` : 'Alle bisherigen Turnierergebnisse werden gelöscht.',
                koChampion() ? 'Neues Turnier' : 'Neu auslosen',
                apply
            );
        }

        function showKoChampion() {
            const rows = koMatches().filter(([r, i]) => state.ko.results[koKey(r, i)]).map(([r, i]) => {
                const result = state.ko.results[koKey(r, i)];
                const [a, b] = koPlayers(r, i);
                return `<tr><th>${koRoundName(r)}</th><td>${escapeHtml(a)} ${num(result.score?.[0])} : ${num(result.score?.[1])} ${escapeHtml(b)}</td></tr>`;
            });
            openChampion('Turniersieger', koChampion(), `<table class="stat-table">${rows.reverse().join('')}</table>`);
        }

        function renderBracket() {
            const ok = ensureKo();
            const names = participants();
            const champion = koChampion();
            const running = game && game.ko ? koKey(...game.ko) : '';
            const editable = ok && !koHasResults() && !running;

            const warning = document.getElementById('ko-warning');
            warning.classList.toggle('hidden', ok);
            warning.textContent = names.length < 2
                ? 'Wähle im Setup mindestens 2 Spieler aus.'
                : 'Der Turnierbaum passt nicht mehr zur Spielerauswahl. Lose neu aus, um fortzufahren.';
            document.getElementById('ko-subtitle').textContent = editable
                ? 'Vor dem ersten Match kannst du die Plätze über die Auswahlfelder tauschen.'
                : `${state.ko.slots.filter(Boolean).length} Spieler · wer verliert, scheidet aus`;
            const banner = document.getElementById('ko-champion');
            banner.classList.toggle('hidden', !champion);
            banner.textContent = champion ? `👑 Turniersieger: ${champion}` : '';

            const playerRow = (round, index, side, name, result) => {
                if (round === 0 && editable && name) {
                    const slot = 2 * index + side;
                    return `<div class="ko-row"><select data-ko-slot="${slot}" aria-label="Paarung ${index + 1}, Platz ${side + 1}">${state.ko.slots.filter(Boolean)
                        .map(n => `<option value="${escapeHtml(n)}" ${n === name ? 'selected' : ''}>${escapeHtml(n)}</option>`).join('')}</select></div>`;
                }
                if (!name) return `<div class="ko-row empty"><span>${round === 0 ? 'Freilos' : 'offen'}</span></div>`;
                const won = result && result.winner === name;
                return `<div class="ko-row ${won ? 'winner' : ''}"><span class="truncate">${escapeHtml(name)}</span><span>${result ? num(result.score?.[side]) : ''}</span></div>`;
            };

            document.getElementById('ko-tree').innerHTML = Array.from({ length: koRounds() }, (_, round) => {
                const count = state.ko.slots.length / 2 ** (round + 1);
                const cells = Array.from({ length: count }, (_, index) => {
                    const [a, b] = koPlayers(round, index);
                    const result = state.ko.results[koKey(round, index)];
                    const next = state.ko.results[koKey(round + 1, Math.floor(index / 2))];
                    let action = '';
                    if (running === koKey(round, index)) action = '<span class="ko-running">läuft</span>';
                    else if (ok && a && b && !result) action = `<button type="button" data-ko-start="${koKey(round, index)}" class="ko-start">Starten</button>`;
                    else if (ok && result && !next) action = `<button type="button" data-ko-start="${koKey(round, index)}" class="ko-again">Nochmal</button>`;
                    return `<div class="ko-cell"><div class="ko-match">${playerRow(round, index, 0, a, result)}${playerRow(round, index, 1, b, result)}${action}</div></div>`;
                }).join('');
                return `<div class="ko-round"><h3>${koRoundName(round)}</h3><div class="ko-list">${cells}</div></div>`;
            }).join('');
        }

        function refreshLeagueViews() {
            renderSetup();
            if (currentView === 'league') renderLeague();
            if (currentView === 'bracket') renderBracket();
        }

        function changeLeagueFormat(format) {
            const nextFormat = format === 'single' ? 'single' : 'double';
            if (nextFormat === state.cfg.leagueFormat) return;
            if (game && game.cfg.leagueEnabled) {
                showToast('Das Ligaformat kann während eines Ligaspiels nicht geändert werden.', true);
                refreshLeagueViews();
                return;
            }

            const applyChange = () => {
                state.cfg.leagueFormat = nextFormat;
                state.league = {};
                generateLeagueSchedule(participants(), nextFormat);
                saveState();
                refreshLeagueViews();
            };
            if (leagueHasResults()) {
                requestConfirmation(
                    'Ligaformat ändern?',
                    'Der Spielplan und alle bisherigen Ligaergebnisse werden gelöscht.',
                    'Format ändern',
                    applyChange
                );
            } else {
                applyChange();
            }
        }

        function regenerateLeagueSchedule() {
            if (game && game.cfg.leagueEnabled) {
                showToast('Der Spielplan kann während eines Ligaspiels nicht geändert werden.', true);
                return;
            }
            const regenerate = () => {
                state.league = {};
                generateLeagueSchedule(participants(), state.cfg.leagueFormat || 'double');
                saveState();
                renderLeague();
                showToast('Spielplan neu erstellt; bisherige Ligaergebnisse wurden gelöscht.');
            };
            if (leagueHasResults()) {
                requestConfirmation(
                    'Spielplan neu erstellen?',
                    'Dabei werden der aktuelle Spielplan und alle gespeicherten Ligaergebnisse gelöscht.',
                    'Neu erstellen',
                    regenerate
                );
            } else {
                regenerate();
            }
        }

        function resetLeague() {
            if (game && game.cfg.leagueEnabled) {
                showToast('Die Liga kann während eines Ligaspiels nicht zurückgesetzt werden.', true);
                return;
            }
            const reset = () => {
                state.league = {};
                generateLeagueSchedule(participants(), state.cfg.leagueFormat || 'double');
                saveState();
                renderLeague();
                showToast('Liga und Ergebnisse wurden zurückgesetzt.');
            };
            if (leagueHasResults()) {
                requestConfirmation(
                    'Liga zurücksetzen?',
                    'Alle Ligastände und abgeschlossenen Spiele werden unwiderruflich gelöscht.',
                    'Liga zurücksetzen',
                    reset
                );
            } else {
                reset();
            }
        }

