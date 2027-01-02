        function revertFixture(fix) {
            const [wl, ll] = String(fix.legsScore || '0:0').split(':').map(Number);
            const loser = fix.home === fix.winner ? fix.away : fix.home;
            const sub = (name, d) => {
                const row = state.league[name];
                if (row) Object.entries(d).forEach(([k, v]) => { row[k] = Math.max(0, num(row[k]) - num(v)); });
            };
            sub(fix.winner, { played: 1, wins: 1, points: 1, legsFor: wl, legsAgainst: ll });
            sub(loser, { played: 1, legsFor: ll, legsAgainst: wl });
        }

        // Titel nur einmal zählen, auch wenn das letzte Spiel wiederholt wird
        function settleTitle(tournament, champions, key) {
            const humans = champions.filter(name => !withoutStats(name));
            const before = tournament.titled || [];
            const bump = (name, delta) => {
                const a = statsFor(name);
                a[key] = Math.max(0, num(a[key]) + delta);
            };
            before.filter(name => !humans.includes(name)).forEach(name => bump(name, -1));
            humans.filter(name => !before.includes(name)).forEach(name => bump(name, 1));
            tournament.titled = humans;
        }

        function commitResult() {
            if (!game || !game.pending) return;
            game.pending = false;
            if (game.cfg.leagueEnabled) {
                const fix = (state.leagueSchedule.fixtures || []).find(f => f.id === game.fixtureId);
                if (fix && fix.completed) revertFixture(fix);
                const { winnerLegs, loserLegs } = game.legsAtMatchEnd;
                const loser = game.players.find(p => p.name !== game.winner);
                const add = (name, d) => {
                    ensureLeague(name);
                    Object.entries(d).forEach(([k, v]) => { state.league[name][k] += v; });
                };
                add(game.winner, { played: 1, wins: 1, points: 1, legsFor: winnerLegs, legsAgainst: loserLegs });
                if (loser) add(loser.name, { played: 1, legsFor: loserLegs, legsAgainst: winnerLegs });
                // Punkte und Darts je Spiel merken, daraus entsteht der Liga-Average
                const throws = name => {
                    const p = game.players.find(x => x.name === name);
                    return p && isX01Mode() ? [num(stOf(p).pts), num(stOf(p).darts)] : null;
                };
                if (fix) Object.assign(fix, { completed: true, winner: game.winner, legsScore: `${winnerLegs}:${loserLegs}`, homeThrows: throws(fix.home), awayThrows: throws(fix.away) });
            }
            if (game.ko) {
                const [round, index] = game.ko;
                const score = game.players.map(p => game.cfg.setsToWin > 1 ? num(p.sets) : num(game.matchLegs[p.name]));
                state.ko.results[koKey(round, index)] = { winner: game.winner, score };
            }
            keepMatch();
            saveMatchStats();
            flushMatches();
            const fixtures = state.leagueSchedule.fixtures || [];
            if (game.cfg.leagueEnabled && fixtures.length && fixtures.every(f => f.completed)) {
                settleTitle(state.leagueSchedule, leagueChampions(), 'leagues');
            }
            if (game.ko && koChampion()) settleTitle(state.ko, [koChampion()], 'cups');
            saveState();
            cloudSoon();
        }

