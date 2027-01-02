        function calcAvg(pts, darts) {
            if (!darts) return '0.0';
            return ((pts / darts) * 3).toFixed(1);
        }

        function awardLegWin(winnerIdx) {
            const winner = game.players[winnerIdx];
            const loser = game.players.find((_, idx) => idx !== winnerIdx);
            logTurn();
            logLegEnd(winnerIdx);
            game.matchLegs = game.matchLegs || {};
            game.matchLegs[winner.name] = (game.matchLegs[winner.name] || 0) + 1;
            game.matchLegs[loser ? loser.name : ''] = game.matchLegs[loser ? loser.name : ''] || 0;
            winner.legs += 1;
            game.players.forEach((player, idx) => {
                const leg = legSummary(player, idx === winnerIdx);
                if (leg) stOf(player).hist.push(leg);
            });

            cueSound(winner.legs >= game.cfg.legsPerSet ? 'set' : 'leg');
            if (winner.legs >= game.cfg.legsPerSet) {
                winner.sets += 1;
                game.players.forEach(p => {
                    p.legs = 0;
                    p.setPoints = 0;
                    p.setDarts = 0;
                });
            }

            if (winner.sets >= game.cfg.setsToWin) {
                game.finished = true;
                game.winner = winner.name;
                game.endedAt = Date.now();
                const winnerMatchLegs = game.matchLegs[winner.name] || 0;
                const loserMatchLegs = loser ? (game.matchLegs[loser.name] || 0) : 0;
                game.legsAtMatchEnd = { winnerLegs: winnerMatchLegs, loserLegs: loserMatchLegs };
                game.pending = true;
                showWinnerModal(winner);
                return;
            }

            game.legStarter = ((game.legStarter || 0) + 1) % game.players.length;
            resetLegScores();
            showToast(`Leg geht an ${winner.name}.`);
        }

        function resetLegScores() {
            const isX01 = isX01Mode();
            game.players.forEach(p => {
                p.score = isX01 ? (p.start || Number(game.cfg.mode)) : (game.cfg.mode === 'halfit' ? 40 : 0);
                p.legPoints = 0;
                p.legDarts = 0;
                p.legBest = 0;
                p.legWaited = 0;
                p.atcTarget = 1;
                cricketFields(game.cfg).forEach(f => { p.marks[f] = 0; });
                p.killerActive = false;
                p.lives = 3;
                p.eliminated = false;
                p.penalties = 0;
                p.catchStage = 0;
                p.catchStageDarts = 0;
                p.shanghaiHits = {};
                // Stand zu Legbeginn merken, falls das Leg abgebrochen wird
                p.legMark = { setPoints: p.setPoints, setDarts: p.setDarts, st: p.st ? JSON.parse(JSON.stringify(p.st)) : null };
            });
            game.tiebreak = null;
            if (game.cfg.mode === 'chaos') game.chaosTasks = drawChaosTasks();
            game.challenge = null;
            game.bonusTask = null;
            game.turnDarts = [];
            game.halfitUsedTarget = false;
            game.finished = false;
            game.winner = null;
            game.round = 1;
            game.activeIdx = game.legStarter || 0;
            logLegStart();
            turnChangedAt = performance.now();
        }

        function contenders() {
            return game.tiebreak || game.players.map((_, i) => i);
        }

        // Punktbester gewinnt; bei Gleichstand werfen nur die Führenden eine weitere Runde
        function decideByScore() {
            const list = contenders();
            const best = Math.max(...list.map(i => game.players[i].score));
            const leaders = list.filter(i => game.players[i].score === best);
            if (leaders.length === 1) {
                awardLegWin(leaders[0]);
                return;
            }
            const order = i => (i - (game.legStarter || 0) + game.players.length) % game.players.length;
            game.tiebreak = leaders;
            game.activeIdx = [...leaders].sort((a, b) => order(a) - order(b))[0];
            showToast(`Gleichstand! Stechen: ${leaders.map(i => game.players[i].name).join(', ')}`);
        }

        function advanceTurn() {
            logTurn(true);
            game.turnLogged = false;
            if (!isX01Mode()) game.players[game.activeIdx].last = game.turnDarts.map(d => d.label).join(' ') || '–';
            game.turnDarts = [];
            game.halfitUsedTarget = false;
            numpadBuffer = '';
            turnChangedAt = performance.now();
            const rel = i => (i - (game.legStarter || 0) + game.players.length) % game.players.length;

            if (game.cfg.mode === 'killer' || game.cfg.mode === 'challenger') {
                const aliveIndices = game.players
                    .map((p, idx) => (!p.eliminated ? idx : -1))
                    .filter(idx => idx >= 0);

                if (aliveIndices.length === 1) {
                    const winnerIdx = aliveIndices[0];
                    game.activeIdx = winnerIdx;
                    awardLegWin(winnerIdx);
                    return;
                }
                if (aliveIndices.length === 0) {
                    game.finished = true;
                    showToast('Alle Spieler sind ausgeschieden.', true);
                    return;
                }

                let nextIdx = game.activeIdx;
                for (let i = 0; i < game.players.length; i++) {
                    nextIdx = (nextIdx + 1) % game.players.length;
                    if (!game.players[nextIdx].eliminated) break;
                }
                if (rel(nextIdx) <= rel(game.activeIdx)) {
                    game.round += 1;
                }
                game.activeIdx = nextIdx;
                return;
            }

            let nextIdx = game.activeIdx;
            do {
                nextIdx = (nextIdx + 1) % game.players.length;
            } while (game.tiebreak && !game.tiebreak.includes(nextIdx));
            const newRound = rel(nextIdx) <= rel(game.activeIdx);
            if (newRound) game.round += 1;
            game.activeIdx = nextIdx;
            if (!newRound) return;

            const mode = game.cfg.mode;
            if (((mode === 'shanghai' || mode === 'halfit') && game.round > 7) ||
                (mode === 'chaos' && game.round > game.cfg.chaosRounds) ||
                (mode === 'catch40' && contenders().every(i => game.players[i].catchStage >= 40))) {
                decideByScore();
            }
        }

        function checkKillerWinner() {
            if (!game || game.cfg.mode !== 'killer' || game.finished) return false;
            const alive = game.players
                .map((p, idx) => (!p.eliminated ? { p, idx } : null))
                .filter(Boolean);
            if (alive.length === 1) {
                logTurn();
                game.activeIdx = alive[0].idx;
                awardLegWin(alive[0].idx);
                return true;
            }
            return false;
        }

        function checkCricketWinner() {
            if (!game || game.cfg.mode !== 'cricket' || game.finished) return false;
            const req = Number(game.cfg.cricketMarks) || 3;
            for (let idx = 0; idx < game.players.length; idx++) {
                const p = game.players[idx];
                const closed = cricketFields(game.cfg).every(f => (p.marks[f] || 0) >= req);
                const leads = game.players.every((op, opIdx) =>
                    opIdx === idx || p.score >= op.score);
                if (closed && leads) {
                    logTurn();
                    game.activeIdx = idx;
                    awardLegWin(idx);
                    return true;
                }
            }
            return false;
        }

        function checkShanghaiWinner() {
            if (!game || game.cfg.mode !== 'shanghai' || game.finished) return false;
            const p = game.players[game.activeIdx];
            const target = shanghaiTarget(game.round);
            if (p.shanghaiHits && p.shanghaiHits[target] && [1, 2, 3].every(v => p.shanghaiHits[target][v])) {
                count(p, { shang: 1 });
                awardLegWin(game.activeIdx);
                return true;
            }
            return false;
        }

