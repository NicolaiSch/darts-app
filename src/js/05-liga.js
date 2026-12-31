        function ensureLeague(name) {
            if (!state.league[name]) {
                state.league[name] = { played: 0, wins: 0, legsFor: 0, legsAgainst: 0, points: 0 };
            }
        }

        function buildRoundRobinRounds(players) {
            const list = [...players];
            if (list.length < 2) return [];
            const hasBye = list.length % 2 === 1;
            if (hasBye) list.push('__BYE__');

            const n = list.length;
            const rounds = [];
            const fixed = list[0];
            let rotating = list.slice(1);

            for (let r = 0; r < n - 1; r++) {
                const current = [fixed, ...rotating];
                const matches = [];
                for (let i = 0; i < n / 2; i++) {
                    const a = current[i];
                    const b = current[n - 1 - i];
                    if (a === '__BYE__' || b === '__BYE__') continue;
                    const home = (r + i) % 2 === 0 ? a : b;
                    const away = (r + i) % 2 === 0 ? b : a;
                    matches.push({ home, away, leg: 1 });
                }
                rounds.push(matches);
                rotating = [rotating[rotating.length - 1], ...rotating.slice(0, -1)];
            }
            return rounds;
        }

        function scheduleBlock(blockFixtures, format, startOffset = 0, seedLastPlayedAt = null) {
            const remaining = blockFixtures.map((f, idx) => ({
                id: `fix_${format}_${f.leg}_${startOffset + idx}_${f.home}_${f.away}`,
                round: f.round,
                leg: f.leg,
                home: f.home,
                away: f.away,
                completed: false,
                winner: null,
                legsScore: null
            }));

            const scheduled = [];
            const lastPlayedAt = { ...(seedLastPlayedAt || {}) };
            const playCount = {};

            while (remaining.length) {
                let bestIdx = 0;
                let bestCost = Infinity;

                for (let i = 0; i < remaining.length; i++) {
                    const f = remaining[i];
                    const pos = startOffset + scheduled.length;
                    const gapA = lastPlayedAt[f.home] === undefined ? 999 : (pos - lastPlayedAt[f.home]);
                    const gapB = lastPlayedAt[f.away] === undefined ? 999 : (pos - lastPlayedAt[f.away]);

                    // Starke Strafe für Back-to-Back-Spiele (gap === 1) und Ausgleich langer Wartezeiten
                    const backToBackPenalty = (gapA === 1 ? 1000 : 0) + (gapB === 1 ? 1000 : 0);
                    const waitPenalty = (gapA > 2 ? (gapA - 2) * 18 : 0) + (gapB > 2 ? (gapB - 2) * 18 : 0);
                    const balancePenalty = ((playCount[f.home] || 0) + (playCount[f.away] || 0)) * 6;
                    const cost = backToBackPenalty + waitPenalty + balancePenalty;

                    if (cost < bestCost) {
                        bestCost = cost;
                        bestIdx = i;
                    }
                }

                const [picked] = remaining.splice(bestIdx, 1);
                scheduled.push(picked);
                const actualPos = startOffset + scheduled.length - 1;
                lastPlayedAt[picked.home] = actualPos;
                lastPlayedAt[picked.away] = actualPos;
                playCount[picked.home] = (playCount[picked.home] || 0) + 1;
                playCount[picked.away] = (playCount[picked.away] || 0) + 1;
            }

            const finalLastPlayedAt = {};
            scheduled.forEach((f, idx) => {
                const actualPos = startOffset + idx;
                finalLastPlayedAt[f.home] = actualPos;
                finalLastPlayedAt[f.away] = actualPos;
            });

            return { scheduled, lastPlayedAt: finalLastPlayedAt };
        }

        function generateLeagueSchedule(players = participants(), format = state.cfg.leagueFormat || 'double') {
            const uniquePlayers = Array.from(new Set((players || []).map(p => String(p).trim()).filter(Boolean)));
            if (uniquePlayers.length < 2) {
                state.leagueSchedule = { format, players: uniquePlayers, fixtures: [] };
                return;
            }

            const firstLegRounds = buildRoundRobinRounds(uniquePlayers);
            const firstLegRaw = [];
            firstLegRounds.forEach((matches, rIdx) => {
                matches.forEach(m => firstLegRaw.push({ ...m, round: rIdx + 1 }));
            });

            const secondLegRaw = [];
            if (format !== 'single') {
                firstLegRounds.forEach((matches, rIdx) => {
                    matches.forEach(m => {
                        secondLegRaw.push({
                            home: m.away,
                            away: m.home,
                            leg: 2,
                            round: firstLegRounds.length + rIdx + 1
                        });
                    });
                });
            }

            // Erst alle Hinspiele, danach alle Rückspiele – jeweils mit minimaler Wartezeit
            const firstLegBlock = scheduleBlock(firstLegRaw, format, 0, null);
            const secondLegBlock = format !== 'single'
                ? scheduleBlock(secondLegRaw, format, firstLegBlock.scheduled.length, firstLegBlock.lastPlayedAt)
                : { scheduled: [] };

            const fixtures = [...firstLegBlock.scheduled, ...secondLegBlock.scheduled].map((f, idx) => ({
                ...f,
                matchNumber: idx + 1
            }));

            balanceHomeGames(fixtures);
uniquePlayers.forEach(ensureLeague);
            state.leagueSchedule = { format, players: uniquePlayers, fixtures };
        }

        function leagueHasResults() {
            return (state.leagueSchedule.fixtures || []).some(fixture => fixture.completed) ||
                Object.values(state.league || {}).some(row => Number(row.played) > 0);
        }

        function leagueScheduleMatchesSelection() {
            const scheduledPlayers = state.leagueSchedule.players || [];
            const selectedPlayers = participants();
            return state.leagueSchedule.format === (state.cfg.leagueFormat || 'double') &&
                scheduledPlayers.length === selectedPlayers.length &&
                scheduledPlayers.every(name => selectedPlayers.includes(name));
        }

        function ensureLeagueSchedule(force = false) {
            const format = state.cfg.leagueFormat || 'double';
            const players = participants();
            const hasFixtures = Boolean(state.leagueSchedule.fixtures?.length);
            // Ohne Ergebnisse geht nichts verloren: Spielplan an die Auswahl anpassen
            const stale = !hasFixtures || !leagueScheduleMatchesSelection();
            const playing = game && game.cfg.leagueEnabled;
            if (force || (stale && !playing && !leagueHasResults() && players.length >= 2)) {
                state.league = {};
                generateLeagueSchedule(players, format);
                saveState();
                return true;
            }
            if (!hasFixtures && !leagueHasResults() && players.length < 2) return true;
            return leagueScheduleMatchesSelection();
        }

        function startLeagueFixture(fixtureId) {
            if (game && !game.finished) {
                showToast('Beende zuerst das laufende Match, bevor du ein anderes Ligaspiel startest.', true);
                return;
            }
            if (!ensureLeagueSchedule(false)) {
                showView('league');
                showToast('Der Spielplan passt nicht zur Spielerauswahl. Bitte erstelle ihn neu.', true);
                return;
            }
            const fix = (state.leagueSchedule.fixtures || []).find(f => f.id === fixtureId);
            if (!fix || !cricketReady()) return;

            activeLeagueFixtureId = fixtureId;
            buildGame([fix.home, fix.away], { ...state.cfg, leagueEnabled: true, koEnabled: false }, { fixtureId });
        }

