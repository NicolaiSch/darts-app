        function cancelConfirmation() {
            pendingConfirmation = null;
            closeModal('confirm-action-modal');
            refreshLeagueViews();
        }

        function bindNumpadButtons() {
            document.querySelectorAll('#numpad-clear-btn, [data-num-clear]').forEach(clearBtn => {
                if (clearBtn.dataset.bound) return;
                clearBtn.dataset.bound = '1';
                const applyClear = () => {
                    numpadBuffer = '';
                    updateNumpadLivePreview();
                    renderMatch();
                };
                clearBtn.addEventListener('pointerdown', e => {
                    e.preventDefault();
                    applyClear();
                });
                clearBtn.addEventListener('click', e => {
                    if (e.detail !== 0) return;
                    applyClear();
                });
            });

            document.querySelectorAll('[data-num]').forEach(btn => {
                if (btn.dataset.bound) return;
                btn.dataset.bound = '1';

                const applyDigit = () => {
                    if (numpadBuffer.length >= 3) return;
                    const next = `${numpadBuffer}${btn.dataset.num}`;
                    if (Number(next) > 180) {
                        showToast('Maximal 180 Punkte pro Aufnahme.', true);
                        return;
                    }
                    numpadBuffer = next;
                    updateNumpadLivePreview();
                    renderMatch();
                };

                btn.addEventListener('pointerdown', e => {
                    e.preventDefault();
                    applyDigit();
                });
                btn.addEventListener('click', e => {
                    if (e.detail !== 0) return;
                    applyDigit();
                });
            });
        }

        function bindEvents() {
            document.getElementById('nav-setup-btn').addEventListener('click', requestNavigateToSetup);
            document.getElementById('match-exit-btn').addEventListener('click', requestNavigateToSetup);
            document.getElementById('nav-rules-btn').addEventListener('click', () => showView('rules'));
            document.getElementById('rules-back-btn').addEventListener('click', requestNavigateToSetup);
            document.getElementById('nav-league-btn').addEventListener('click', () => showView('league'));
            document.getElementById('setup-league-btn').addEventListener('click', () => showView(state.cfg.koEnabled || (game && game.ko) ? 'bracket' : 'league'));
            document.getElementById('nav-match-btn').addEventListener('click', () => showView('match'));
            document.getElementById('export-data-btn').addEventListener('click', exportBackup);
            document.getElementById('import-data-btn').addEventListener('click', () => {
                document.getElementById('import-data-file').click();
            });
            document.getElementById('import-data-file').addEventListener('change', async event => {
                settings.close();
                const input = event.target;
                const file = input.files?.[0];
                input.value = '';
                if (file) await importBackupFile(file);
            });

            document.getElementById('mode-tiles').addEventListener('click', e => {
                const group = e.target.closest('[data-category]');
                if (group || e.target.closest('#category-back-btn')) {
                    category = group ? group.dataset.category : null;
                    renderSetup();
                    window.scrollTo(0, 0);
                    return;
                }
                const tile = e.target.closest('[data-mode]');
                if (!tile) return;
                state.cfg.mode = tile.dataset.mode === 'x01' ? state.cfg.x01Start : tile.dataset.mode;
                modeChosen = true;
                rosterEdit = false;
                document.getElementById('setup-more').open = false;
                saveState();
                renderSetup();
                window.scrollTo(0, 0);
            });

            document.getElementById('cfg-mode').addEventListener('change', e => {
                state.cfg.x01Start = e.target.value;
                state.cfg.mode = e.target.value;
                saveState();
                renderSetup();
            });

            document.getElementById('cfg-x01-out').addEventListener('change', e => {
                state.cfg.x01Out = e.target.value;
                saveState();
            });

            document.getElementById('cfg-theme').addEventListener('change', e => {
                setTheme(e.target.checked ? 'dark' : 'light');
            });
            document.querySelectorAll('[data-theme-toggle]').forEach(button => button.addEventListener('click', () =>
                setTheme(state.cfg.theme === 'light' ? 'dark' : 'light')));
            const settings = document.getElementById('settings-dialog');
            document.getElementById('settings-btn').addEventListener('click', () => {
                document.getElementById('cfg-sound').checked = soundOn();
                document.getElementById('cfg-sub26').checked = sub26On();
                document.getElementById('cfg-start-anim').checked = state.cfg.startAnim !== false;
                renderCloud();
                settings.showModal();
            });
            document.getElementById('settings-close-btn').addEventListener('click', () => settings.close());
            // Tippen neben das Fenster schließt es
            settings.addEventListener('click', e => {
                const r = settings.getBoundingClientRect();
                if (e.target === settings && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) settings.close();
            });
            document.getElementById('cfg-start-anim').addEventListener('change', e => {
                state.cfg.startAnim = e.target.checked;
                saveState();
            });
            document.getElementById('cfg-sub26').addEventListener('change', e => {
                state.cfg.sub26 = e.target.checked;
                saveState();
            });
            document.getElementById('sub26-scene').addEventListener('click', () => endSub26(true));
            document.getElementById('cfg-sound').addEventListener('change', e => {
                state.cfg.sound = e.target.checked;
                saveState();
                if (e.target.checked) cueSound('checkout');
                else stopCues();
            });
            document.getElementById('cfg-chaos-rounds').addEventListener('change', e => {
                state.cfg.chaosRounds = Number(e.target.value);
                saveState();
            });
            document.getElementById('cfg-challenger-limit').addEventListener('change', e => {
                state.cfg.challengerLimit = Number(e.target.value);
                saveState();
            });
            document.getElementById('cfg-bull-target').addEventListener('change', e => {
                state.cfg.bullTarget = Number(e.target.value) === 50 ? 50 : 30;
                saveState();
            });
            document.getElementById('cfg-cricket-marks').addEventListener('change', e => {
                state.cfg.cricketMarks = Number(e.target.value) || 3;
                saveState();
            });

            document.getElementById('cfg-cricket-numbers').addEventListener('change', e => {
                state.cfg.cricketNumbers = e.target.value;
                saveState();
                renderCricketPick();
            });
            document.getElementById('cricket-pick-grid').addEventListener('click', e => {
                const button = e.target.closest('[data-cricket-pick]');
                if (!button) return;
                const field = Number(button.dataset.cricketPick);
                const picked = state.cfg.cricketCustom;
                if (!picked.includes(field) && picked.length >= 7) {
                    showToast('Es sind schon 7 Zahlen. Wähle zuerst eine ab.', true);
                    return;
                }
                state.cfg.cricketCustom = CRICKET_POOL.filter(f => f === field ? !picked.includes(f) : picked.includes(f));
                saveState();
                renderCricketPick();
                document.getElementById('setup-summary').textContent = setupSummary();
                document.querySelector(`[data-cricket-pick="${field}"]`).focus();
            });

            document.getElementById('cfg-input-style').addEventListener('change', e => {
                state.cfg.inputStyle = e.target.value;
                saveState();
            });

            document.getElementById('cfg-sets').addEventListener('change', e => {
                state.cfg.setsToWin = clampCount(e.target.value);
                e.target.value = String(state.cfg.setsToWin);
                saveState();
            });

            document.getElementById('cfg-legs').addEventListener('change', e => {
                state.cfg.legsPerSet = clampCount(e.target.value);
                e.target.value = String(state.cfg.legsPerSet);
                saveState();
            });

            

            document.getElementById('cfg-tournament').addEventListener('change', e => {
                state.cfg.leagueEnabled = e.target.value === 'league';
                state.cfg.koEnabled = e.target.value === 'ko';
                if (state.cfg.leagueEnabled) ensureLeagueSchedule(false);
                if (state.cfg.koEnabled) ensureKo();
                saveState();
                showView('setup');
            });

            document.getElementById('cfg-league-format').addEventListener('change', e => {
                changeLeagueFormat(e.target.value);
            });

            document.getElementById('cfg-reset-btn').addEventListener('click', () => {
                requestConfirmation('Einstellungen zurücksetzen?', `Die Spielregeln für ${document.getElementById('setup-title').textContent} werden auf Standard gesetzt. Spieler, Statistik und Turnierergebnisse bleiben erhalten.`, 'Zurücksetzen', resetRules);
            });

            document.getElementById('killer-randomize-btn').addEventListener('click', () => {
                randomizeKillerNumbers(state.players);
                saveState();
                renderKillerSetup();
            });

            document.getElementById('killer-numbers-grid').addEventListener('change', e => {
                const input = e.target.closest('[data-killer-player]');
                if (!input) return;
                const playerName = input.dataset.killerPlayer;
                const val = clampKillerNumber(input.value, 1);
                state.cfg.killerNumbers = state.cfg.killerNumbers || {};
                const owner = state.players.find(name => name !== playerName && Number(state.cfg.killerNumbers[name]) === val);
                if (owner) {
                    showToast(`Die ${val} gehört schon ${owner}.`, true);
                    input.value = String(state.cfg.killerNumbers[playerName]);
                    return;
                }
                input.value = String(val);
                state.cfg.killerNumbers[playerName] = val;
                saveState();
            });

            document.getElementById('cancel-leave-btn').addEventListener('click', () => {
                closeModal('leave-match-modal');
            });
            document.getElementById('confirm-leave-btn').addEventListener('click', () => {
                closeModal('leave-match-modal', false);
                clearActiveGame();
                modeChosen = false;
                showView('setup');
                document.getElementById('start-match-btn').focus();
            });

            document.getElementById('winner-ok-btn').addEventListener('click', () => {
                closeModal('winner-modal', false);
                const wasLeague = Boolean(game && game.cfg && game.cfg.leagueEnabled);
                const wasKo = Boolean(game && game.ko);
                commitResult();
                clearActiveGame();
                if (wasKo) {
                    modeChosen = false;
                    const champion = koChampion();
                    showView(champion ? 'setup' : 'bracket');
                    if (champion) showKoChampion();
                    else document.querySelector('#ko-tree [data-ko-start]')?.focus();
                    return;
                }
                const fixtures = state.leagueSchedule.fixtures || [];
                const champion = wasLeague && fixtures.length > 0 && fixtures.every(f => f.completed);
                modeChosen = false;
                showView(wasLeague && !champion ? 'league' : 'setup');
                if (champion) showChampion();
                else document.getElementById(wasLeague ? 'league-format-select' : 'start-match-btn').focus();
            });

            document.getElementById('cancel-confirm-action-btn').addEventListener('click', cancelConfirmation);
            document.getElementById('confirm-action-btn').addEventListener('click', () => {
                const action = pendingConfirmation;
                pendingConfirmation = null;
                closeModal('confirm-action-modal');
                action?.();
            });

            const addPlayer = () => {
                const input = document.getElementById('new-player-name');
                const typed = input.value.trim().replace(/\s+/g, ' ');
                if (!typed) return;
                // Gleicher Name in anderer Schreibweise ist derselbe Spieler
                const same = n => fold(n) === fold(typed);
                const known = [...state.players, ...state.roster, ...Object.keys(state.stats || {})];
                const name = known.find(n => n === typed) || known.find(same) || guestName(typed);
                if (state.players.includes(name)) showToast(`„${name}“ spielt schon mit.`);
                else if (isGuest(name)) showToast(`„${name}“ spielt mit, ohne Statistik.`);
                else if (name !== typed) showToast(`„${name}“ gibt es schon und spielt jetzt mit.`);
                if (name.toLowerCase() === BOT_NAME.toLowerCase()) {
                    showToast(`„${BOT_NAME}“ ist für den Computergegner reserviert.`, true);
                    return;
                }
                if (!state.players.includes(name)) state.players.push(name);
                if (!isGuest(name) && !state.roster.includes(name)) state.roster.push(name);
                input.value = '';
                // Neue Spieler gleich für alle Handys der Gruppe anlegen
                if (loadCloud() && !isGuest(name)) statsFor(name);
                saveState();
                renderSetup();
                cloudSoon();
            };
            document.getElementById('add-player-btn').addEventListener('click', addPlayer);
            // Mit Namen im Feld: „Tom (Gast)“, sonst der nächste freie „Gast 2“
            document.getElementById('add-guest-btn').addEventListener('click', () => {
                const input = document.getElementById('new-player-name');
                const typed = input.value.trim().replace(/\s+/g, ' ');
                const taken = name => state.players.some(n => fold(n) === fold(name));
                let name = !typed ? GUEST_NAME : isGuest(typed) ? guestName(typed) : `${typed} (${GUEST_NAME})`;
                const stem = typed && !isGuest(typed) ? typed : '';
                for (let i = 2; taken(name); i++) name = stem ? `${stem} ${i} (${GUEST_NAME})` : `${GUEST_NAME} ${i}`;
                state.players.push(name);
                input.value = '';
                saveState();
                renderSetup();
            });
            document.getElementById('new-player-name').addEventListener('keydown', e => {
                if (e.key !== 'Enter' || e.isComposing) return;
                e.preventDefault();
                addPlayer();
            });

            document.getElementById('player-list').addEventListener('click', e => {
                const up = e.target.closest('[data-move-up]');
                const down = e.target.closest('[data-move-down]');
                if (up) {
                    const i = Number(up.dataset.moveUp);
                    if (i > 0) [state.players[i - 1], state.players[i]] = [state.players[i], state.players[i - 1]];
                } else if (down) {
                    const i = Number(down.dataset.moveDown);
                    if (i < state.players.length - 1) [state.players[i + 1], state.players[i]] = [state.players[i], state.players[i + 1]];
                } else return;
                saveState();
                renderSetup();
            });

            const playerListEl = document.getElementById('player-list');
            playerListEl.addEventListener('dragstart', e => {
                const item = e.target.closest('li[data-idx]');
                if (!item) return;
                draggedPlayerIdx = Number(item.dataset.idx);
                dragSnapshotPlayers = [...state.players];
                item.classList.add('opacity-60', 'border-sky-400');
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(draggedPlayerIdx));
                }
            });

            playerListEl.addEventListener('dragover', e => {
                const item = e.target.closest('li[data-idx]');
                if (!item || draggedPlayerIdx === null) return;
                e.preventDefault();
                if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';

                const targetIdx = Number(item.dataset.idx);
                if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx >= state.players.length) return;

                const rect = item.getBoundingClientRect();
                const insertAfter = e.clientY > rect.top + rect.height / 2;
                let nextIdx = insertAfter ? targetIdx + 1 : targetIdx;
                if (draggedPlayerIdx < nextIdx) nextIdx -= 1;
                nextIdx = Math.max(0, Math.min(state.players.length - 1, nextIdx));

                if (nextIdx !== draggedPlayerIdx) {
                    const [moved] = state.players.splice(draggedPlayerIdx, 1);
                    state.players.splice(nextIdx, 0, moved);
                    draggedPlayerIdx = nextIdx;
                    renderSetup();
                    const updatedItem = playerListEl.querySelector(`li[data-idx="${draggedPlayerIdx}"]`);
                    if (updatedItem) updatedItem.classList.add('opacity-60', 'border-sky-400');
                }
            });

            playerListEl.addEventListener('drop', e => {
                e.preventDefault();
                if (draggedPlayerIdx !== null) {
                    saveState();
                }
                draggedPlayerIdx = null;
                dragSnapshotPlayers = null;
            });

            playerListEl.addEventListener('dragend', () => {
                if (dragSnapshotPlayers && draggedPlayerIdx !== null) {
                    saveState();
                }
                draggedPlayerIdx = null;
                dragSnapshotPlayers = null;
                playerListEl.querySelectorAll('li[data-idx]').forEach(li => {
                    li.classList.remove('opacity-60', 'border-sky-400', 'bg-slate-800/90');
                });
            });

            document.getElementById('roster-edit-btn').addEventListener('click', () => {
                rosterEdit = !rosterEdit;
                renderSetup();
            });
            document.getElementById('saved-roster').addEventListener('click', e => {
                const delBtn = e.target.closest('[data-roster-delete]');
                if (delBtn) {
                    const name = delBtn.dataset.rosterDelete;
                    requestConfirmation('Spieler löschen?', loadCloud() ? `„${name}“ wird auf diesem Handy aus den gespeicherten Spielern gelöscht. Die gemeinsame Statistik bleibt erhalten.` : `„${name}“ wird aus den gespeicherten Spielern gelöscht. Die Statistik bleibt erhalten.`, 'Löschen', () => {
                        state.roster = state.roster.filter(n => n !== name);
                        if (state.players.length > 1) {
                            state.players = state.players.filter(n => n !== name);
                        }
                        const key = statsKey(name);
                        if (loadCloud() && !hasStats(state.stats[key])) rewriteShared(n => fold(n) === fold(name), stat => hasStats(stat) ? stat : null);
                        saveState();
                        renderSetup();
                        showToast(`"${name}" aus gespeicherten Spielern gelöscht.`);
                    });
                    return;
                }

                const btn = e.target.closest('[data-roster-toggle]');
                if (!btn) return;
                const name = btn.dataset.rosterToggle;
                const idx = state.players.indexOf(name);
                if (idx >= 0) {
                    if (state.players.length > 1) state.players.splice(idx, 1);
                    else showToast('Mindestens ein Spieler muss mitspielen.', true);
                } else {
                    state.players.push(name);
                }
                saveState();
                renderSetup();
            });

            document.getElementById('setup-more').addEventListener('change', () => {
                document.getElementById('setup-summary').textContent = setupSummary();
            });
            document.getElementById('start-match-btn').addEventListener('click', startMatch);
            document.getElementById('undo-btn').addEventListener('click', doUndo);
            const matchMenu = document.getElementById('match-menu');
            document.getElementById('match-menu-btn').addEventListener('click', () => matchMenu.showModal());
            // Jede Auswahl und ein Tippen daneben schließen das Menü
            matchMenu.addEventListener('click', e => {
                const r = matchMenu.getBoundingClientRect();
                const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
                if (e.target.closest('button') || (e.target === matchMenu && outside)) matchMenu.close();
            }, true);
            document.getElementById('new-leg-btn').addEventListener('click', () => {
                if (!game) return;
                pushUndo();
                game.players.forEach(player => {
                    const mark = player.legMark;
                    if (mark) {
                        player.setPoints = mark.setPoints;
                        player.setDarts = mark.setDarts;
                        player.st = mark.st ? JSON.parse(JSON.stringify(mark.st)) : null;
                    } else {
                        player.setPoints -= player.legPoints;
                        player.setDarts -= player.legDarts;
                    }
                });
                game.log?.push({ x: 1 });
                resetLegScores();
                renderMatch();
            });

            // Doppeltipp: Direkt nach dem Wechsel schließt „Next“ keine leere Aufnahme für den nächsten Spieler ab
            document.getElementById('view-match').addEventListener('click', e => {
                if (!game || numpadBuffer || game.turnDarts.length || performance.now() - turnChangedAt > 700) return;
                if (e.target.closest('#numpad-ok-btn, #numpad-noscore-btn, #darts-ok-btn, #darts-noscore-btn, [data-special-ok], [data-halfit-numpad-ok], [data-chaos], [data-challenge-ok]')) e.stopPropagation();
            }, true);
            bindNumpadButtons();
            document.getElementById('numpad-ok-btn').addEventListener('click', () => submitNumpadTurn());
            document.getElementById('input-toggle-btn').addEventListener('click', toggleInput);
            document.addEventListener('pointerdown', unlockAudio, true);
            // Bei Touch zählt erst das Loslassen als Berührung, die Ton erlaubt
            document.addEventListener('pointerup', unlockAudio, true);
            document.addEventListener('click', unlockAudio, true);
            document.getElementById('numpad-noscore-btn').addEventListener('click', () => {
                numpadBuffer = '0';
                submitNumpadTurn();
            });
            document.getElementById('darts-noscore-btn').addEventListener('click', () => {
                if (!game || game.finished) return;
                if (game.turnDarts.length) document.getElementById('darts-clear-turn-btn').click();
                confirmDartsTurn();
            });
            document.getElementById('cfg-handicap').addEventListener('change', e => {
                state.cfg.handicap = e.target.checked;
                saveState();
                renderSetup();
            });
            document.getElementById('champion-ok-btn').addEventListener('click', () => {
                closeModal('champion-modal', false);
                state.cfg.leagueEnabled = false;
                state.cfg.koEnabled = false;
                saveState();
                showView('setup');
            });
            document.getElementById('setup-back-btn').addEventListener('click', () => {
                modeChosen = false;
                renderSetup();
                window.scrollTo(0, 0);
            });
            document.addEventListener('visibilitychange', syncWakeLock);
            window.addEventListener('storage', syncWindows);
            document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncWindows(); });
            window.addEventListener('focus', () => {
                syncWindows();
                if (currentView === 'match') botTurn();
            });
            document.getElementById('winner-rematch-btn').addEventListener('click', () => {
                closeModal('winner-modal', false);
                commitResult();
                clearActiveGame();
                startMatch();
            });
            document.getElementById('cfg-x01-in').addEventListener('change', e => { state.cfg.x01In = e.target.value; saveState(); });
            document.getElementById('cfg-bot').addEventListener('change', e => { state.cfg.bot = e.target.value; saveState(); renderSetup(); });
            document.getElementById('player-list').addEventListener('change', e => {
                const input = e.target.closest('[data-start]');
                if (!input) return;
                const name = state.players[Number(input.dataset.start)];
                state.cfg.starts = state.cfg.starts || {};
                if (input.value) {
                    input.value = state.cfg.starts[name] = Math.min(1001, Math.max(2, Math.round(Number(input.value))));
                } else {
                    delete state.cfg.starts[name];
                }
                saveState();
            });
            document.getElementById('winner-undo-btn').addEventListener('click', () => {
                closeModal('winner-modal', false);
                doUndo();
            });
            
            document.getElementById('checkout-bar').addEventListener('click', e => {
                const btn = e.target.closest('[data-co]');
                if (btn) checkout(Number(btn.dataset.co));
            });
            document.getElementById('reset-stats-btn').addEventListener('click', () => requestConfirmation(
                ...(loadCloud() ? ['Für alle zurücksetzen?', 'Achtung: Die Statistiken und gespeicherten Matches aller Spieler werden auf allen Handys der Gruppe gelöscht. Das lässt sich nicht rückgängig machen.', 'Für alle löschen'] : ['Statistik zurücksetzen?', 'Alle Spielerstatistiken und gespeicherten Matches werden gelöscht.', 'Zurücksetzen']),
                async () => {
                    if (loadCloud()) {
                        if (await rewriteShared(() => true, () => cleanStat()) && await resetSharedMatches()) showToast('Die gemeinsame Statistik ist zurückgesetzt.');
                        return;
                    }
                    state.stats = {};
                    dropMatches('');
                    saveState();
                    renderStats();
                }));

            document.getElementById('darts-keys').addEventListener('click', e => {
                const mult = e.target.closest('[data-mult]:not([data-dart-mult])');
                if (mult && mult.tagName === 'BUTTON') {
                    const next = Number(mult.dataset.mult);
                    dartMult = dartMult === next ? 1 : next;
                    renderDartsBoard();
                    document.querySelector(`#darts-keys [data-mult="${dartMult}"][aria-pressed]`).focus();
                    return;
                }
                const btn = e.target.closest('[data-dart-mult]');
                if (!btn) return;
                dartMult = 1;
                addSingleDart(Number(btn.dataset.dartMult), Number(btn.dataset.dartVal));
            });
            document.getElementById('darts-clear-turn-btn').addEventListener('click', () => {
                if (!game) return;
                if (game.cfg.mode === 'elim') {
                    for (let i = game.turnDarts.length; i > 0; i--) doUndo();
                    return;
                }
                pushUndo();
                const p = game.players[game.activeIdx];
                const sum = game.turnDarts.reduce((s, d) => s + d.pts, 0);
                p.score += sum;
                p.legPoints -= sum;
                p.setPoints -= sum;
                p.legDarts -= game.turnDarts.length;
                p.setDarts -= game.turnDarts.length;
                game.turnDarts = [];
                renderMatch();
            });
            document.getElementById('darts-ok-btn').addEventListener('click', confirmDartsTurn);

            document.getElementById('input-special-panel').addEventListener('click', e => {
                if (!game || game.finished) return;
                const p = game.players[game.activeIdx];

                if (e.target.closest('[data-special-ok]')) {
                    pushUndo();
                    if (game.cfg.mode === 'cricket' && !game.turnDarts.length) stOf(p).turns += 1;
                    noteNext(p);
                    if (game.cfg.mode === 'halfit' && !game.halfitUsedTarget) p.score = Math.ceil(p.score / 2);
                    advanceTurn();
                    renderMatch();
                    return;
                }

                const chaosBtn = e.target.closest('[data-chaos]');
                if (chaosBtn) {
                    pushUndo();
                    const done = chaosBtn.dataset.chaos === '1';
                    if (done) p.score += 1;
                    const task = game.chaosTasks[(game.round - 1) % game.chaosTasks.length];
                    noteDarts(p, 3, done ? 1 : 0, { [`r${task}`]: 1, [`g${task}`]: done ? 1 : 0 });
                    game.turnDarts.push({ label: done ? 'Geschafft' : 'Nicht geschafft', pts: done ? 1 : 0, darts: 3 });
                    advanceTurn();
                    renderMatch();
                    return;
                }

                if (e.target.closest('[data-challenge-ok]')) {
                    submitChallenge(p);
                    return;
                }

                const bullBtn = e.target.closest('[data-bull-hit]');
                if (bullBtn) {
                    const hit = BULL_HITS[bullBtn.dataset.bullHit];
                    if (!hit || game.turnDarts.length >= 3) return;
                    pushUndo();
                    noteDarts(p, 1, hit.pts, { [`k${bullBtn.dataset.bullHit}`]: 1 });
                    game.turnDarts.push({ label: hit.short, pts: hit.pts, darts: 1 });
                    p.score += hit.pts;
                    // Wer das Ziel zuerst erreicht, gewinnt sofort, auch mitten in der Aufnahme
                    if (p.score >= bullTarget()) awardLegWin(game.activeIdx);
                    renderMatch();
                    return;
                }

                const atcBtn = e.target.closest('[data-atc]');
                if (atcBtn) {
                    const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                    if (dartsUsed >= 3) {
                        showToast('Bereits 3 Darts geworfen – bitte Next drücken.', true);
                        return;
                    }
                    pushUndo();
                    const act = atcBtn.dataset.atc;
                    const step = act === 'triple' ? 3 : act === 'double' ? 2 : act === 'hit' ? 1 : 0;
                    noteTarget(p, p.atcTarget > 20 ? 25 : p.atcTarget, step, step);
                    game.turnDarts.push({ label: act, pts: step, darts: 1 });
                    if (step > 0) {
                        p.atcTarget = p.atcTarget > 20 ? 22 : Math.min(21, p.atcTarget + step);
                        p.score = Math.min(21, p.atcTarget);
                        if (p.atcTarget === 22) {
                            awardLegWin(game.activeIdx);
                            renderMatch();
                            return;
                        }
                    }
                    renderMatch();
                    return;
                }

                const cBtn = e.target.closest('[data-cricket-field]');
                if (cBtn) {
                    const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                    if (dartsUsed >= 3) {
                        showToast('Maximal 3 Darts pro Aufnahme bei Cricket – bitte Next drücken.', true);
                        return;
                    }
                    pushUndo();
                    const field = Number(cBtn.dataset.cricketField);
                    const marks = Number(cBtn.dataset.cricketMarks);
                    const req = Number(game.cfg.cricketMarks) || 3;
                    const cur = p.marks[field] || 0;
                    const next = cur + marks;
                    const overflow = Math.max(0, next - req);
                    noteDarts(p, 1, marks, { [`f${field}`]: marks, [HIT_KEYS[marks]]: 1 });
                    p.marks[field] = Math.min(req, next);
                    if (overflow > 0 && game.players.some((op, i) => i !== game.activeIdx && (op.marks[field] || 0) < req)) {
                        p.score += overflow * field;
                    }
                    stOf(p).marks += marks;
                    if (!game.turnDarts.length) stOf(p).turns += 1;
                    game.turnDarts.push({ label: `${field === 25 ? 'Bull' : field}×${marks}`, pts: marks, darts: 1 });
                    if (checkCricketWinner()) {
                        renderMatch();
                        return;
                    }
                    renderMatch();
                    return;
                }

                const sBtn = e.target.closest('[data-shanghai]');
                if (sBtn) {
                    const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                    if (dartsUsed >= 3) {
                        showToast('Bereits 3 Darts geworfen – bitte Next drücken.', true);
                        return;
                    }
                    pushUndo();
                    const mult = Number(sBtn.dataset.shanghai);
                    const target = shanghaiTarget(game.round);
                    noteTarget(p, target, mult, mult * target);
                    p.score += mult * target;
                    game.turnDarts.push({ label: mult ? `${mult}×${target}` : 'Miss', pts: mult * target, darts: 1 });
                    if (mult > 0) {
                        p.shanghaiHits = p.shanghaiHits || {};
                        p.shanghaiHits[target] = p.shanghaiHits[target] || {};
                        p.shanghaiHits[target][mult] = true;
                    }
                    if (checkShanghaiWinner()) {
                        renderMatch();
                        return;
                    }
                    renderMatch();
                    return;
                }

                const hBtn = e.target.closest('[data-halfit-hits]');
                if (hBtn) {
                    const hits = Number(hBtn.dataset.halfitHits);
                    const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                    const dartsLeft = Math.max(0, 3 - dartsUsed);
                    const perDart = halfitTarget(game.round) === 'BULL' ? 2 : 3;
                    const neededDarts = hits === 0 ? dartsLeft : Math.ceil(hits / perDart);

                    if (game.halfitUsedTarget || dartsLeft <= 0 || neededDarts > dartsLeft) {
                        showToast('Maximal 3 Darts pro Aufnahme bei Half-It.', true);
                        return;
                    }

                    pushUndo();
                    const target = halfitTarget(game.round);
                    const val = target === 'BULL' ? 25 : Number(target);
                    noteDarts(p, neededDarts, hits * val, { [`r${target}`]: 1, [`g${target}`]: hits ? 1 : 0, half: hits ? 0 : 1 });
                    if (hits === 0) {
                        p.score = Math.ceil(p.score / 2);
                        game.turnDarts.push({ label: 'Miss', pts: 0, darts: 3 });
                    } else {
                        p.score += hits * val;
                        game.turnDarts.push({ label: `${target}×${hits}`, pts: hits * val, darts: neededDarts });
                    }
                    game.halfitUsedTarget = true;
                    renderMatch();
                    return;
                }

                if (e.target.closest('[data-halfit-numpad-ok]')) {
                    const target = halfitTarget(game.round);
                    const val = Number(numpadBuffer || '0');
                    if (!HALFIT_SUMS[target].has(val)) {
                        showToast(`${val} ist mit 3 ${target === 'D' ? 'Doubles' : 'Triples'} nicht möglich.`, true);
                        return;
                    }
                    pushUndo();
                    noteDarts(p, 3, val, { [`r${target}`]: 1, [`g${target}`]: val ? 1 : 0, half: val ? 0 : 1 });
                    if (val === 0) {
                        p.score = Math.ceil(p.score / 2);
                    } else {
                        p.score += val;
                    }
                    game.turnDarts.push({ label: val === 0 ? 'Miss' : `${val} Pkt`, pts: val, darts: 3 });
                    game.halfitUsedTarget = true;
                    numpadBuffer = '';
                    advanceTurn();
                    renderMatch();
                    return;
                }

                const kAct = e.target.closest('[data-killer]');
                if (kAct) {
                    const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                    if (dartsUsed >= 3) {
                        showToast('Maximal 3 Darts pro Aufnahme bei Killer – bitte Next drücken.', true);
                        return;
                    }
                    const kind = kAct.dataset.killer;
                    if (kind === 'self' && !p.killerActive) {
                        showToast('Zuerst eigenes Double aktivieren.', true);
                        return;
                    }
                    pushUndo();
                    noteDarts(p, 1, 0, { [{ activate: 'act', self: 'self' }[kind] || 'miss']: 1 });
                    if (kind === 'activate') p.killerActive = true;
                    if (kind === 'self') {
                        p.lives -= 1;
                        if (p.lives <= 0) {
                            p.lives = 0;
                            p.eliminated = true;
                        }
                    }
                    game.turnDarts.push({ label: kind === 'activate' ? `D${p.killerNum}` : kind === 'self' ? 'Selbst -1' : 'Miss', pts: 0, darts: 1, c: { activate: 'a', self: 's' }[kind] || 'm' });
                    if (checkKillerWinner()) {
                        renderMatch();
                        return;
                    }
                    if (p.eliminated) {
                        showToast(`${p.name} ist ausgeschieden.`);
                        advanceTurn();
                    }
                    renderMatch();
                    return;
                }

                const kHit = e.target.closest('[data-killer-hit]');
                if (kHit) {
                    if (!p.killerActive) {
                        showToast('Zuerst eigenes Double aktivieren.', true);
                        return;
                    }
                    const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                    if (dartsUsed >= 3) {
                        showToast('Maximal 3 Darts pro Aufnahme bei Killer – bitte Next drücken.', true);
                        return;
                    }
                    pushUndo();
                    const targetIdx = Number(kHit.dataset.killerHit);
                    const target = game.players[targetIdx];
                    if (target) {
                        target.lives -= 1;
                        noteDarts(p, 1, 0, { hit: 1, kill: target.lives <= 0 ? 1 : 0 });
                        if (target.lives <= 0) {
                            target.lives = 0;
                            target.eliminated = true;
                        }
                        game.turnDarts.push({ label: `${target.name} -1`, pts: 0, darts: 1, c: targetIdx });
                    }
                    if (checkKillerWinner()) {
                        renderMatch();
                        return;
                    }
                    renderMatch();
                    return;
                }

                const catchBtn = e.target.closest('[data-catch-darts]');
                if (catchBtn) {
                    if (game.turnDarts.length > 0) {
                        showToast('Pro Zug ist nur ein Catch-40-Ergebnis möglich. Bitte Next drücken.', true);
                        return;
                    }
                    pushUndo();
                    const d = Number(catchBtn.dataset.catchDarts);
                    const points = d === 2 ? 3 : d === 3 ? 2 : d >= 4 ? 1 : 0;
                    noteDarts(p, d || 6, points, { [`c${d}`]: 1 });
                    p.score += points;
                    p.catchStageDarts = d === 0 ? 0 : (d >= 4 ? 6 : d);
                    p.catchStage += 1;
                    game.turnDarts.push({
                        label: d === 0 ? 'Nicht geschafft' : `${d} Darts`,
                        pts: points,
                        darts: d || 6
                    });
                    // Letztes Ergebnis einer Runde ab dem 40. Ziel: sofort auswerten (Sieger oder Stechen)
                    if (contenders().every(i => game.players[i].catchStage >= 40 && game.players[i].catchStage === p.catchStage)) {
                        advanceTurn();
                    }
                    renderMatch();
                }
            });

            document.getElementById('league-format-select').addEventListener('change', e => {
                changeLeagueFormat(e.target.value);
            });

            document.getElementById('regenerate-league-btn').addEventListener('click', regenerateLeagueSchedule);

            document.getElementById('league-fixtures-list').addEventListener('click', e => {
                const btn = e.target.closest('[data-start-fixture]');
                if (!btn) return;
                startLeagueFixture(btn.dataset.startFixture);
            });

            document.getElementById('reset-league-btn').addEventListener('click', resetLeague);
            document.getElementById('new-season-btn').addEventListener('click', offerNewSeason);

            document.getElementById('nav-profile-btn').addEventListener('click', () => openProfile());
            document.getElementById('profile-back-btn').addEventListener('click', () => showView(game ? 'match' : 'setup'));
            document.getElementById('stats-table').addEventListener('click', e => {
                const btn = e.target.closest('[data-profile]');
                if (btn) openProfile(btn.dataset.profile);
            });
            document.getElementById('profile-players').addEventListener('click', e => {
                const btn = e.target.closest('[data-profile]');
                if (!btn) return;
                profileName = btn.dataset.profile;
                matchOpen = null;
                matchLimit = 20;
                renderProfile();
                document.querySelector('#profile-players [aria-pressed="true"]')?.focus();
            });
            bindProfile();
            bindMatchViews();
            window.addEventListener('resize', () => { if (currentView === 'profile') { renderAvgChart(); drawTrends(); } });

            document.getElementById('nav-bracket-btn').addEventListener('click', () => showView('bracket'));
            document.getElementById('ko-random-btn').addEventListener('click', () => redrawKo(true));
            document.getElementById('ko-order-btn').addEventListener('click', () => redrawKo(false));
            document.getElementById('ko-tree').addEventListener('click', e => {
                const btn = e.target.closest('[data-ko-start]');
                if (btn) startKoMatch(...btn.dataset.koStart.split('-').map(Number));
            });
            document.getElementById('ko-tree').addEventListener('change', e => {
                const select = e.target.closest('[data-ko-slot]');
                if (!select) return;
                // Tauschen: der gewählte Spieler wechselt auf diesen Platz
                const slot = Number(select.dataset.koSlot);
                const other = state.ko.slots.indexOf(select.value);
                if (other < 0) return;
                [state.ko.slots[slot], state.ko.slots[other]] = [state.ko.slots[other], state.ko.slots[slot]];
                saveState();
                renderBracket();
                document.querySelector(`#ko-tree [data-ko-slot="${slot}"]`)?.focus();
            });
        }

        document.addEventListener('DOMContentLoaded', () => {
            document.querySelectorAll('[data-app-version]').forEach(el => {
                el.textContent = `v${APP_VERSION}`;
            });

            bindEvents();
            bindTraining();
            bindDialogAccessibility();
            try { lastSaved = localStorage.getItem(STORAGE_KEY); } catch { /* kein Speicher */ }
            if (!restoreActiveGame()) showView('setup');
            loadMatches();

            installManifest();
            setupOffline();
            setupCloud(document.getElementById('settings-dialog'));
            if (sessionStorage.getItem('dartsUpdate') === APP_VERSION) {
                sessionStorage.removeItem('dartsUpdate');
                showToast(`App auf v${APP_VERSION} aktualisiert.`);
            }
            checkForUpdate();
            
        });
    })();
