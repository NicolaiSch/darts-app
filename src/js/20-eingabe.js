        function showWinnerModal(winner) {
            const modal = document.getElementById('winner-modal');
            const nameEl = document.getElementById('winner-name');
            const subEl = document.getElementById('winner-subtitle');
            if (!modal || !nameEl || !subEl) return;
            nameEl.textContent = winner.name;
            subEl.textContent = `${game.ko ? koRoundName(game.ko[0]) + ' · ' : ''}${game.cfg.setsToWin > 1 ? `${winner.sets} Sets gewonnen` : num(game.matchLegs[winner.name]) > 1 ? `${game.matchLegs[winner.name]} Legs gewonnen` : 'Leg gewonnen'}`;
            renderWinnerStats();
            document.getElementById('winner-undo-btn').classList.toggle('hidden', !game.pending);
            const rematch = !(game.cfg.leagueEnabled || game.ko);
            document.getElementById('winner-rematch-btn').classList.toggle('hidden', !rematch);
            document.getElementById('winner-ok-btn').classList.toggle('primary', !rematch);
            openModal('winner-modal', rematch ? '#winner-rematch-btn' : '#winner-ok-btn');
        }

        function updateNumpadLivePreview() {
            const previewEl = document.getElementById('numpad-live-preview');
            const displayEl = document.getElementById('numpad-display');
            if (!game || !previewEl || !displayEl) return;

            const active = game.players[game.activeIdx];
            const typed = numpadBuffer === '' ? 0 : Number(numpadBuffer);
            displayEl.textContent = numpadBuffer === '' ? '0' : numpadBuffer;

            if (!active) {
                previewEl.textContent = '';
                return;
            }

            if (isX01Mode()) {
                const nextScore = active.score - typed;
                if (nextScore < 0 || (game.cfg.x01Out === 'double' && nextScore === 1)) {
                    previewEl.textContent = `Rest: ${nextScore} (Bust)`;
                } else {
                    const co = typed ? getOfficialCheckout(nextScore, 3) : '';
                    previewEl.textContent = `Rest: ${nextScore}${co ? `, dann ${co}` : ''}`;
                }
            } else {
                previewEl.textContent = `Neu: ${active.score + typed}`;
            }
        }

        function submitNumpadTurn(checkoutDarts = 0) {
            if (!game || game.finished || !isX01Mode()) return;
            const val = Number(numpadBuffer || '0');
            if (val > 180) {
                showToast('Maximal 180 Punkte.', true);
                return;
            }
            

            const me = game.players[game.activeIdx];
            const own = me.score;
            const needIn = game.cfg.x01In === 'double' && own === me.start;
            if (val > 0 && (!minDarts(val, false) || (needIn && !minDarts(val, true)) || (val === own && !minDarts(val, game.cfg.x01Out === 'double')))) {
                showToast(`${val} ist mit 3 Darts nicht möglich.`, true);
                return;
            }

            // Average und First 9 brauchen die genaue Zahl der Darts: bei einem Checkout nicht einfach drei annehmen
            if (val === own && !checkoutDarts && !me.bot && minDarts(val, game.cfg.x01Out === 'double') < 3) {
                showToast('Ausgecheckt? Tippe oben an, mit wie vielen Darts.');
                return;
            }
            const darts = checkoutDarts || 3;

            pushUndo();
            const p = game.players[game.activeIdx];
            const nextScore = p.score - val;
            const isBust = nextScore < 0 || (game.cfg.x01Out === 'double' && nextScore === 1);

            logVisit(isBust ? [-val] : darts < 3 ? [val, darts] : [val]);
            if (!isBust) {
                p.score = nextScore;
                p.legPoints += val;
                p.legDarts += darts;
                p.setPoints += val;
                p.setDarts += darts;
                recordTurn(p, val, darts, nextScore === 0);
                if (nextScore !== 0) triggerSub26IfNeeded(val);

                if (nextScore === 0) {
                    numpadBuffer = '';
                    awardLegWin(game.activeIdx);
                    renderMatch();
                    return;
                }
            } else {
                p.legDarts += 3;
                p.setDarts += 3;
                recordTurn(p, 0, 3);
                p.last = 'Bust';
                count(p, { bust: 1 });
                showToast(`Bust bei ${p.name}!`, true);
                cueSound('bust');
            }

            advanceTurn();
            renderMatch();
        }

        function addSingleDart(mult, val) {
            if (!game || game.finished || !(isX01Mode() || game.cfg.mode === 'elim')) return;
            if (game.turnDarts.length >= 3) {
                showToast('Bereits 3 Darts geworfen – bitte Next drücken.', true);
                return;
            }

            pushUndo();
            const p = game.players[game.activeIdx];
            const counts = game.cfg.x01In !== 'double' || p.score < p.start || mult === 2;
            const pts = counts ? mult * val : 0;
            const label = val === 25 ? (mult === 2 ? 'Bull' : '25') : `${mult === 3 ? 'T' : mult === 2 ? 'D' : 'S'}${val}`;
            if (game.cfg.mode === 'elim') {
                eliminationDart(p, mult * val, label);
                return;
            }
            const nextScore = p.score - pts;
            const isBust = nextScore < 0 || (game.cfg.x01Out === 'double' && (nextScore === 1 || (nextScore === 0 && mult !== 2)));

            if (isBust) {
                logVisit([...game.turnDarts, { label }].map(d => dartCode(d.label)));
                p.legDarts += 3 - game.turnDarts.length;
                p.setDarts += 3 - game.turnDarts.length;
                p.score += game.turnDarts.reduce((s, d) => s + d.pts, 0);
                p.legPoints -= game.turnDarts.reduce((s, d) => s + d.pts, 0);
                p.setPoints -= game.turnDarts.reduce((s, d) => s + d.pts, 0);
                recordTurn(p, 0, 3);
                p.last = 'Bust';
                count(p, { bust: 1 });
                game.turnDarts = [];
                showToast(`Bust bei ${p.name}!`, true);
                cueSound('bust');
                advanceTurn();
                renderMatch();
                return;
            }

            p.score = nextScore;
            p.legPoints += pts;
            p.legDarts += 1;
            p.setPoints += pts;
            p.setDarts += 1;
            game.turnDarts.push({ label, pts });

            if (nextScore === 0) {
                const sum = game.turnDarts.reduce((s, d) => s + d.pts, 0);
                logVisit(game.turnDarts.map(d => dartCode(d.label)));
                recordTurn(p, sum, game.turnDarts.length, true);
                awardLegWin(game.activeIdx);
            }

            renderMatch();
        }

        // Elimination: jeder Pfeil zählt einzeln, ein Gegner fällt auch im Vorbeigehen auf 0
        function eliminationDart(p, pts, label) {
            noteDarts(p, 1, 0, { maxTurn: 0 });
            const turnSum = game.turnDarts.reduce((s, d) => s + d.pts, 0) + pts;
            if (p.score + pts > 301) {
                p.score -= game.turnDarts.reduce((s, d) => s + d.pts, 0);
                game.turnDarts = [{ label: 'Bust', pts: 0, c: [...game.turnDarts.map(d => dartCode(d.label)), dartCode(label)] }];
                showToast(`Überworfen: ${p.name} bleibt bei ${p.score}.`, true);
                cueSound('bust');
                count(p, { bust: 1 });
                advanceTurn();
            } else {
                p.score += pts;
                game.turnDarts.push({ label, pts });
                if (p.score === 301) {
                    notePoints(p, turnSum);
                    awardLegWin(game.activeIdx);
                } else {
                    game.players.forEach(o => {
                        if (o !== p && pts > 0 && o.score === p.score) {
                            o.score = 0;
                            count(p, { kick: 1 });
                            showToast(`${o.name} fällt auf 0 zurück!`);
                        }
                    });
                }
            }
            renderMatch();
        }

        function confirmDartsTurn() {
            if (!game || game.finished) return;
            if (game.cfg.mode === 'elim') {
                if (game.turnDarts.reduce((s, d) => s + d.pts, 0) === 180) cueSound('max');
                pushUndo();
                const thrower = game.players[game.activeIdx];
                notePoints(thrower, game.turnDarts.reduce((s, d) => s + d.pts, 0));
                noteRest(thrower);
                advanceTurn();
                renderMatch();
                return;
            }
            if (!isX01Mode()) return;
            const sum = game.turnDarts.reduce((s, d) => s + d.pts, 0);
            triggerSub26IfNeeded(sum);
            pushUndo();
            const p = game.players[game.activeIdx];
            logVisit(game.turnDarts.map(d => dartCode(d.label)));
            p.legDarts += 3 - game.turnDarts.length;
            p.setDarts += 3 - game.turnDarts.length;
            recordTurn(p, sum, 3);
            advanceTurn();
            renderMatch();
        }

