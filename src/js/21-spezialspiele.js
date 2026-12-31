        // Jede Aufnahme ist die Vorgabe für den nächsten Spieler
        function submitChallenge(p) {
            if (!numpadBuffer) {
                showToast('Gib zuerst deine Punkte ein, ohne Treffer eine 0.', true);
                return;
            }
            const val = Number(numpadBuffer);
            if (val > 0 && !minDarts(val, false)) {
                showToast(`${val} ist mit 3 Darts nicht möglich.`, true);
                return;
            }
            pushUndo();
            const goal = game.challenge;
            const failed = goal !== null && val < goal;
            const exact = goal !== null && val === goal && val > 0;
            if (failed) {
                p.penalties += 1;
                p.eliminated = p.penalties >= challengerLimit();
                showToast(p.eliminated ? `${p.name} ist ausgeschieden.` : `Strafpunkt für ${p.name}.`, true);
            }
            noteDarts(p, 3, val, { goals: goal === null ? 0 : 1, pen: failed ? 1 : 0, exact: exact ? 1 : 0 });
            game.challenge = val;
            game.bonusTask = exact ? Math.floor(Math.random() * BONUS_TASKS.length) : null;
            game.turnDarts.push({ label: failed ? `${val} (Strafpunkt)` : String(val), pts: val, darts: 3 });
            advanceTurn();
            if (exact && !game.finished) showToast(`Genau ${val}! ${game.players[game.activeIdx].name} bekommt eine Zusatzaufgabe.`);
            renderMatch();
        }

        function isCricketFieldDead(field) {
            const req = Number(game.cfg.cricketMarks) || 3;
            return game.players.every(p => (p.marks[field] || 0) >= req);
        }

        function renderSpecialPanel() {
            const panel = document.getElementById('input-special-panel');
            const mode = game.cfg.mode;
            panel.dataset.mode = mode;
            panel.dataset.inputType = '';
            const p = game.players[game.activeIdx];

            if (mode === 'atc') {
                const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                const locked = dartsUsed >= 3;
                panel.innerHTML = `
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-black text-white">Around the Clock · ${escapeHtml(p.name)} (Ziel: ${p.atcTarget > 20 ? 'Bull' : p.atcTarget})</span>
                        <span class="text-xs text-slate-400">Darts übrig: ${Math.max(0, 3 - dartsUsed)}/3</span>
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <button type="button" data-atc="hit" ${locked ? 'disabled' : ''} class="rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 py-3.5 text-sm font-black text-slate-950">Ziel getroffen</button>
                        <button type="button" data-atc="double" ${locked ? 'disabled' : ''} class="rounded-2xl bg-slate-700 hover:bg-slate-600 disabled:opacity-40 py-3.5 text-sm font-black text-white">Double (+2)</button>
                        <button type="button" data-atc="triple" ${locked || p.atcTarget > 20 ? 'disabled' : ''} class="rounded-2xl bg-slate-700 hover:bg-slate-600 disabled:opacity-40 py-3.5 text-sm font-black text-white">Triple (+3)</button>
                        <button type="button" data-atc="miss" ${locked ? 'disabled' : ''} class="rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 py-3.5 text-sm font-bold text-slate-200">Miss</button>
                    </div>
                    <button type="button" data-special-ok class="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 py-3.5 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
                `;
                return;
            }

            if (mode === 'cricket') {
                const req = Number(game.cfg.cricketMarks) || 3;
                const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                const dartsLeft = Math.max(0, 3 - dartsUsed);
                const locked = dartsLeft <= 0;
                const turnChips = game.turnDarts.length
                    ? game.turnDarts.map(d => `<span class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-black text-sky-200">${escapeHtml(d.label)}</span>`).join('')
                    : '<span class="text-xs text-slate-400">Noch keine Eingabe</span>';
                panel.innerHTML = `
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-black text-white">Cricket · ${escapeHtml(p.name)} (${req}× zum Schließen)</span>
                        <span class="text-xs text-slate-400">Darts übrig: ${dartsLeft}/3</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-900/70 border border-slate-800 px-3 py-2">
                        <span class="text-[11px] font-black text-slate-400">Aktuelle Aufnahme:</span>
                        ${turnChips}
                    </div>
                    <div class="cricket-fields grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                        ${cricketFields(game.cfg).map(f => {
                            const dead = isCricketFieldDead(f);
                            const label = f === 25 ? 'Bull' : String(f);
                            return `
                                <div class="cricket-field rounded-2xl bg-slate-900 border border-slate-700 p-2.5 space-y-1.5 ${dead ? 'cricket-dead' : ''}">
                                    <div class="cricket-field-title text-center text-sm font-black text-white">${label} ${dead ? '· ZU' : ''}</div>
                                    <div class="cricket-field-actions grid ${f === 25 ? 'grid-cols-2' : 'grid-cols-3'} gap-1">
                                        <button type="button" data-cricket-field="${f}" data-cricket-marks="1" ${locked ? 'disabled' : ''} class="rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-40 py-1.5 text-xs font-black">1×</button>
                                        <button type="button" data-cricket-field="${f}" data-cricket-marks="2" ${locked ? 'disabled' : ''} class="rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-40 py-1.5 text-xs font-black">2×</button>
                                        ${f === 25 ? '' : `<button type="button" data-cricket-field="${f}" data-cricket-marks="3" ${locked ? 'disabled' : ''} class="rounded-lg bg-slate-800 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-40 py-1.5 text-xs font-black">3×</button>`}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                    <button type="button" data-special-ok class="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 py-3.5 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
                `;
                return;
            }

            if (mode === 'shanghai') {
                const target = shanghaiTarget(game.round);
                const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                const locked = dartsUsed >= 3;
                panel.innerHTML = `
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-black text-white">${game.tiebreak ? 'Stechen' : 'Shanghai'} · ${escapeHtml(p.name)} (Ziel: ${target})</span>
                        <span class="text-xs text-slate-400">Darts übrig: ${Math.max(0, 3 - dartsUsed)}/3</span>
                    </div>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <button type="button" data-shanghai="1" ${locked ? 'disabled' : ''} class="rounded-2xl bg-slate-800 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-40 py-3.5 text-sm font-black">Single (${target})</button>
                        <button type="button" data-shanghai="2" ${locked ? 'disabled' : ''} class="rounded-2xl bg-slate-800 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-40 py-3.5 text-sm font-black">Double (${target * 2})</button>
                        <button type="button" data-shanghai="3" ${locked ? 'disabled' : ''} class="rounded-2xl bg-slate-800 hover:bg-sky-500 hover:text-slate-950 disabled:opacity-40 py-3.5 text-sm font-black">Triple (${target * 3})</button>
                        <button type="button" data-shanghai="0" ${locked ? 'disabled' : ''} class="rounded-2xl bg-slate-900 hover:bg-slate-700 border border-slate-700 disabled:opacity-40 py-3.5 text-sm font-bold">Miss</button>
                    </div>
                    <button type="button" data-special-ok class="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 py-3.5 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
                `;
                return;
            }

            if (mode === 'halfit') {
                const target = halfitTarget(game.round);
                const isSpecial = target === 'D' || target === 'T';
                panel.dataset.inputType = isSpecial ? 'numpad' : '';
                const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                const dartsLeft = Math.max(0, 3 - dartsUsed);

                if (!isSpecial) {
                    const locked = game.halfitUsedTarget || dartsLeft <= 0;
                    panel.innerHTML = `
                        <div class="flex items-center justify-between">
                            <span class="text-sm font-black text-white">${game.tiebreak ? 'Stechen' : 'Half-It'} · ${escapeHtml(p.name)} (Ziel: ${target})</span>
                            <span class="text-xs text-slate-400">1×–${target === 'BULL' ? 6 : 9}× Treffer</span>
                        </div>
                        <div class="grid grid-cols-5 gap-2">
                            ${Array.from({ length: target === 'BULL' ? 6 : 9 }, (_, i) => i + 1).map(n => {
                                const neededDarts = Math.ceil(n / (target === 'BULL' ? 2 : 3));
                                const tooManyDarts = neededDarts > dartsLeft;
                                return `
                                    <button type="button" data-halfit-hits="${n}" ${locked || tooManyDarts ? 'disabled' : ''} class="rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 py-3 text-sm font-black text-slate-950">${n}×</button>
                                `;
                            }).join('')}
                            <button type="button" data-halfit-hits="0" ${locked ? 'disabled' : ''} class="rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 disabled:opacity-40 py-3 text-sm font-black text-rose-200">Miss</button>
                        </div>
                        <button type="button" data-special-ok class="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 py-3.5 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
                    `;
                } else {
                    panel.innerHTML = `
                        <div class="flex items-center justify-between">
                            <span class="text-sm font-black text-white">Half-It · ${escapeHtml(p.name)} (Ziel: ${target === 'D' ? 'Double' : 'Triple'})</span>
                        </div>
                        <div class="rounded-2xl bg-slate-950 border border-slate-800 px-4 py-3 flex items-center justify-between">
                            <span class="text-xs font-bold text-slate-500">PUNKTE</span>
                            <span class="numpad-value text-2xl font-black text-white">${numpadBuffer || '0'}</span>
                        </div>
                        <div class="grid grid-cols-3 gap-2">
                            ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" data-num="${n}" class="rounded-2xl bg-slate-800 hover:bg-slate-700 py-3 text-lg font-black">${n}</button>`).join('')}
                            <button type="button" data-num-clear class="rounded-2xl bg-rose-500/20 py-3 text-sm font-black text-rose-200">C</button>
                            <button type="button" data-num="0" class="rounded-2xl bg-slate-800 hover:bg-slate-700 py-3 text-lg font-black">0</button>
                            <button type="button" data-halfit-numpad-ok class="rounded-2xl bg-emerald-500 hover:bg-emerald-400 py-3 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
                        </div>
                    `;
                    bindNumpadButtons();
                }
                return;
            }

            if (mode === 'killer') {
                const dartsUsed = game.turnDarts.reduce((s, d) => s + (d.darts || 1), 0);
                const dartsLeft = Math.max(0, 3 - dartsUsed);
                const locked = dartsLeft <= 0;
                const activateBtn = p.killerActive
                    ? ''
                    : `<button type="button" data-killer="activate" ${locked ? 'disabled' : ''} class="rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 py-3.5 text-sm font-black text-slate-950">Eigenes Double (Aktivieren)</button>`;
                const selfBtn = p.killerActive
                    ? `<button type="button" data-killer="self" ${locked ? 'disabled' : ''} class="rounded-2xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/40 disabled:opacity-40 py-3.5 text-sm font-black text-rose-200">Selbsttreffer</button>`
                    : '';
                const rivals = game.players.filter((op, i) => i !== game.activeIdx && !op.eliminated).length;
                const opponentsHtml = p.killerActive
                    ? `<div class="killer-opponents grid gap-2${rivals > 3 ? ' wide' : ''}">
                        ${game.players.map((op, i) => i === game.activeIdx || op.eliminated ? '' : `
                            <button type="button" data-killer-hit="${i}" ${locked ? 'disabled' : ''} aria-label="Treffer auf ${escapeHtml(op.name)}, D${op.killerNum}, noch ${op.lives} Leben">
                                <b>${escapeHtml(op.name)}</b><span>D${op.killerNum} <i>${'♥\uFE0E'.repeat(op.lives)}</i></span>
                            </button>
                        `).join('')}
                    </div>`
                    : '';
                panel.innerHTML = `
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-black text-white">Killer · ${escapeHtml(p.name)} (D${p.killerNum})</span>
                        <span class="text-xs text-slate-400">Darts übrig: ${dartsLeft}/3</span>
                    </div>
                    ${opponentsHtml}
                    <div class="grid grid-cols-2 gap-2.5${p.killerActive ? ' killer-own' : ''}">
                        ${activateBtn}
                        ${selfBtn}
                        <button type="button" data-killer="miss" ${locked ? 'disabled' : ''} class="rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 py-3.5 text-sm font-bold text-slate-200">Miss</button>
                    </div>
                    <button type="button" data-special-ok class="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 py-3.5 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
                `;
                return;
            }

            if (mode === 'chaos') {
                const [title, text, goal] = chaosTask();
                const key = `${game.round}/${game.players.map(x => x.legs + x.sets).join()}`;
                const fresh = panel.dataset.task !== key;
                panel.dataset.task = key;
                panel.innerHTML = `
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-black text-white">${game.tiebreak ? 'Stechen' : 'Chaos Darts'} · ${escapeHtml(p.name)}</span>
                        <span class="text-xs text-slate-400">${game.tiebreak ? 'Zusatzrunde' : `Runde ${game.round} von ${game.cfg.chaosRounds}`}</span>
                    </div>
                    <div class="task-card${fresh ? ' fresh' : ''}">
                        <h3>${title}</h3>
                        <p>${text}</p>
                        <p class="goal"><b>Geschafft:</b> ${goal}</p>
                    </div>
                    <div class="chaos-keys">
                        <button type="button" data-chaos="0">Nicht geschafft</button>
                        <button type="button" data-chaos="1">Geschafft</button>
                    </div>
                `;
                return;
            }

            if (mode === 'challenger') {
                panel.dataset.inputType = 'numpad';
                const bonus = BONUS_TASKS[game.bonusTask];
                const open = game.challenge === null;
                panel.innerHTML = `
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-black text-white">${escapeHtml(p.name)} ${open ? 'gibt vor' : 'ist dran'}</span>
                        <span class="text-xs text-slate-400">Punkte mit 3 Darts</span>
                    </div>
                    ${bonus ? `<div class="bonus-card"><b>Zusatzaufgabe: ${bonus[0]}</b><span>${bonus[1]}</span></div>` : ''}
                    <div class="challenge-row">
                        <div><small>${open ? 'Vorgabe' : 'Mindestens'}</small><strong>${open ? '–' : game.challenge}</strong></div>
                        <div><small>Geworfen</small><strong class="numpad-value">${numpadBuffer || '–'}</strong></div>
                    </div>
                    <div class="grid grid-cols-3 gap-2">
                        ${[1,2,3,4,5,6,7,8,9].map(n => `<button type="button" data-num="${n}" class="rounded-2xl bg-slate-800 hover:bg-slate-700 py-3 text-lg font-black">${n}</button>`).join('')}
                        <button type="button" data-num-clear class="rounded-2xl bg-rose-500/20 py-3 text-sm font-black text-rose-200">C</button>
                        <button type="button" data-num="0" class="rounded-2xl bg-slate-800 hover:bg-slate-700 py-3 text-lg font-black">0</button>
                        <button type="button" data-challenge-ok class="rounded-2xl bg-emerald-500 hover:bg-emerald-400 py-3 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
                    </div>
                `;
                bindNumpadButtons();
                return;
            }

            if (mode === 'bulljagd') {
                const locked = game.turnDarts.length >= 3;
                panel.innerHTML = `
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-black text-white">Bullseye-Jagd · ${escapeHtml(p.name)}</span>
                        <span class="text-xs text-slate-400">Darts übrig: ${3 - game.turnDarts.length}/3</span>
                    </div>
                    <div class="bull-keys">
                        ${Object.entries(BULL_HITS).map(([hit, h]) => `<button type="button" data-bull-hit="${hit}" ${locked ? 'disabled' : ''}><b>${h.name}</b><span>${h.pts ? `${h.pts} Punkte` : 'auch Single, 0 Punkte'}</span></button>`).join('')}
                    </div>
                    <button type="button" data-special-ok class="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 py-3.5 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
                `;
                return;
            }

            // Catch 40 (61-100), im Stechen ab 101
            const target = 61 + p.catchStage;
            const resultRecorded = game.turnDarts.length > 0;
            panel.innerHTML = `
                <div class="flex items-center justify-between">
                    <span class="text-sm font-black text-white">${game.tiebreak ? 'Stechen' : 'Hasenjagd (Catch 40)'} · ${escapeHtml(p.name)} (Ziel: ${target})</span>
                    <span class="text-xs text-slate-400">Darts am Ziel: ${p.catchStageDarts}/6</span>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <button type="button" data-catch-darts="2" ${resultRecorded ? 'disabled' : ''} class="rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 py-3.5 text-sm font-black text-slate-950">In 2 Darts (3 Pkt)</button>
                    <button type="button" data-catch-darts="3" ${resultRecorded ? 'disabled' : ''} class="rounded-2xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 py-3.5 text-sm font-black text-slate-950">In 3 Darts (2 Pkt)</button>
                    <button type="button" data-catch-darts="6" ${resultRecorded ? 'disabled' : ''} class="rounded-2xl bg-slate-700 hover:bg-slate-600 disabled:opacity-40 py-3.5 text-sm font-black text-white">In 4–6 Darts (1 Pkt)</button>
                    <button type="button" data-catch-darts="0" ${resultRecorded ? 'disabled' : ''} class="rounded-2xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 py-3.5 text-sm font-bold text-slate-200">Nicht geschafft</button>
                </div>
                <button type="button" data-special-ok ${resultRecorded ? '' : 'disabled'} class="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 py-3.5 text-base font-black text-slate-950"><span class="next">Next<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M13 5l7 7-7 7"/></svg></span></button>
            `;
        }

