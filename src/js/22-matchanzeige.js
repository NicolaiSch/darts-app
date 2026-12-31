        // Double und Triple gelten nur für den nächsten Pfeil
        let dartMult = 1;

        function renderDartsBoard() {
            const prefix = { 1: '', 2: 'D', 3: 'T' }[dartMult];
            const key = (mult, value, label, extra = '') => `<button type="button" data-dart-mult="${mult}" data-dart-val="${value}" ${extra}>${label}</button>`;
            const clear = game.turnDarts.length === 0;
            document.getElementById('darts-clear-turn-btn').disabled = clear;
            const grid = document.getElementById('darts-keys');
            grid.dataset.mult = dartMult;
            grid.innerHTML = `
                <div class="mult-row" role="group" aria-label="Feld">
                    ${[[1, 'Single'], [2, 'Double'], [3, 'Triple']].map(([m, name]) => `<button type="button" data-mult="${m}" aria-pressed="${dartMult === m}">${name}</button>`).join('')}
                </div>
                <div class="num-grid">
                    ${Array.from({ length: 20 }, (_, i) => key(dartMult, i + 1, `${prefix}${i + 1}`)).join('')}
                </div>
                <div class="bull-row">
                    ${dartMult === 1 ? key(1, 25, '25') : ''}
                    ${key(2, 25, 'Bull', dartMult === 3 ? 'disabled' : '')}
                    ${key(0, 0, 'Miss')}
                </div>`;
        }

        const atcLabel = p => p.atcTarget > 20 ? 'Bull' : p.atcTarget;

        function renderMatch() {
            if (!game) return;
            const isX01 = isX01Mode();
            const active = game.players[game.activeIdx];
            const dartsLeft = Math.max(1, 3 - game.turnDarts.length);

            const modeBadge = document.getElementById('match-mode-badge');
            if (modeBadge) {
                if (active) {
                    modeBadge.textContent = isX01
                        ? `${active.name} · Rest ${active.score} · S:${active.sets} L:${active.legs}`
                        : `${active.name} · ${game.cfg.mode === 'challenger' ? `${active.penalties} Strafpunkte` : `${active.score} Pkt`} · S:${active.sets} L:${active.legs}`;
                } else {
                    modeBadge.textContent = game.cfg.mode.toUpperCase();
                }
            }
            document.getElementById('match-round-badge').textContent = `${game.tiebreak ? 'Stechen · ' : ''}Runde ${game.round}`;
            document.getElementById('match-format-badge').textContent = `Sets ${game.cfg.setsToWin} · Legs ${game.cfg.legsPerSet}`;
            document.getElementById('undo-btn').disabled = undoStack.length === 0;
            const announcement = document.getElementById('match-status-announcement');
            if (announcement && active) {
                const standing = game.cfg.mode === 'chaos' ? `Aufgabe: ${chaosTask()[0]}. ${active.score} geschafft` : game.cfg.mode === 'challenger' ? `${game.challenge === null ? 'Gibt vor' : `Mindestens ${game.challenge}`}. ${active.penalties} Strafpunkte` : game.cfg.mode === 'killer' ? `${active.lives} Leben` : game.cfg.mode === 'atc' ? `Ziel ${atcLabel(active)}` : `Punktestand ${active.score}`;
                announcement.textContent = `${active.name} am Zug. ${standing}. Runde ${game.round}.`;
            }

            const sb = document.getElementById('scoreboard-grid');
            const rotate = game.players.length > 4 ? game.activeIdx : 0;
            if (sb.dataset.active !== String(rotate)) { sb.scrollLeft = 0; sb.dataset.active = rotate; }
            sb.classList.toggle('many-players', game.players.length > 4);
            sb.classList.toggle('few-players', game.players.length <= 2);
            sb.classList.toggle('over-two', game.players.length > 2 && innerWidth <= 640);
            sb.innerHTML = game.players.map((_, i) => {
                const idx = (i + rotate) % game.players.length;
                const p = game.players[idx];
                const isActive = idx === game.activeIdx;
                const req = Number(game.cfg.cricketMarks) || 3;
                const cricketMini = game.cfg.mode === 'cricket' ? `
                    <div class="mt-1.5 sm:mt-2.5 flex flex-wrap gap-1">
                        ${cricketFields(game.cfg).map(f => {
                            const m = p.marks[f] || 0;
                            const closed = m >= req;
                            return `<span class="rounded-md sm:rounded-lg px-1.5 py-0.5 text-[10px] sm:text-[11px] font-bold ${closed ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30' : 'bg-slate-800 text-slate-300'}">${f === 25 ? 'B' : f}:${closed ? 'ZU' : m}</span>`;
                        }).join('')}
                    </div>
                ` : '';

                const isKiller = game.cfg.mode === 'killer';
                const killerMini = isKiller
                    ? `<div class="mt-1 text-[11px] sm:text-xs font-bold ${p.eliminated ? 'text-rose-400' : 'text-amber-300'}">${p.eliminated ? 'Ausgeschieden' : p.killerActive ? `Killer · D${p.killerNum}` : `Erst D${p.killerNum} treffen`}</div>`
                    : '';
                const scoreHtml = isKiller
                    ? `<div class="score-num score-lives mt-1" role="img" aria-label="${p.lives} Leben">${'<span>♥\uFE0E</span>'.repeat(p.lives)}${'<span class="lost">♥\uFE0E</span>'.repeat(3 - p.lives)}</div>`
                    : game.cfg.mode === 'challenger' ? `<div class="score-num mt-1 font-bold tabular-nums">${p.penalties}<span class="of">/${challengerLimit()}</span></div>`
                    : `<div class="score-num mt-1 font-bold tabular-nums">${game.cfg.mode === 'atc' ? atcLabel(p) : p.score}</div>`;
                const watching = game.tiebreak && !game.tiebreak.includes(idx);

                return `
                    <div class="glass-card rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 ${isActive ? 'player-active' : ''} ${p.eliminated || watching ? 'opacity-50' : ''}">
                        <div class="flex items-center justify-between gap-1.5">
                            <span class="text-xs sm:text-base font-extrabold text-white truncate">${escapeHtml(p.name)}</span>
                            <span class="text-[10px] sm:text-xs font-bold text-slate-400 shrink-0">${game.cfg.setsToWin > 1 ? `Sets ${p.sets} · ` : ''}Legs ${p.legs}</span>
                        </div>
                        ${scoreHtml}
                        <div class="mt-1 flex flex-wrap items-center justify-between gap-x-2 text-[11px] sm:text-xs text-slate-400">
                            ${isX01 ? `<span>Leg Ø ${calcAvg(p.legPoints, p.legDarts)}</span><span>Set Ø ${calcAvg(p.setPoints, p.setDarts)}</span>` : game.cfg.mode === 'cricket' ? `<span class="mpr">Marks/Runde ${mpr(stOf(p))}</span>` : game.cfg.mode === 'atc' ? '<span>Nächstes Ziel</span>' : game.cfg.mode === 'chaos' ? '<span>Aufgaben geschafft</span>' : game.cfg.mode === 'challenger' ? `<span>${p.eliminated ? 'Ausgeschieden' : 'Strafpunkte'}</span>` : game.cfg.mode === 'bulljagd' ? `<span>${p.score >= bullTarget() ? 'Ziel erreicht' : `Noch ${bullTarget() - p.score}`}</span>` : ''}
                            <span class="w-full">Zuletzt: ${p.last ?? '–'}</span>
                        </div>
                        ${cricketMini}
                        ${killerMini}
                    </div>
                `;
            }).join('');

            const turnCard = document.getElementById('turn-summary-card');
            const isCricket = game.cfg.mode === 'cricket';
            turnCard.classList.toggle('hidden', isX01 ? game.cfg.inputStyle !== 'darts' : !isCricket && !['elim', 'bulljagd'].includes(game.cfg.mode));
            document.getElementById('turn-darts-pills').innerHTML = game.turnDarts.length
                ? game.turnDarts.map(d => `<span class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-black text-sky-200">${escapeHtml(d.label)}</span>`).join('')
                : '—';
            document.getElementById('turn-sum').textContent = isCricket
                ? `${game.turnDarts.reduce((s, d) => s + d.pts, 0)} Marks`
                : String(game.turnDarts.reduce((s, d) => s + d.pts, 0));
            const numpadPanel = document.getElementById('input-numpad-panel');
            const dartsPanel = document.getElementById('input-darts-panel');
            const specialPanel = document.getElementById('input-special-panel');

            if (!isX01 && game.cfg.mode !== 'elim') {
                numpadPanel.classList.add('hidden');
                dartsPanel.classList.add('hidden');
                specialPanel.classList.remove('hidden');
                renderSpecialPanel();
            } else if (game.cfg.mode === 'elim' || game.cfg.inputStyle === 'darts') {
                numpadPanel.classList.add('hidden');
                dartsPanel.classList.remove('hidden');
                specialPanel.classList.add('hidden');
                renderDartsBoard();
            } else {
                numpadPanel.classList.remove('hidden');
                dartsPanel.classList.add('hidden');
                specialPanel.classList.add('hidden');
                bindNumpadButtons();
                updateNumpadLivePreview();
            }
            renderAssist();
            saveState();
            botTurn();
        }

