        // ----- Doppel-Training nach „Bob’s 27“ -----
        const TRAIN_TARGETS = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];
        const trainLabel = n => n === 25 ? 'Bull' : `D${n}`;
        const trainSpoken = n => n === 25 ? 'Bull' : `Doppel ${n}`;
        let trainName = null;

        const trainScore = hits => hits.reduce((sum, h, i) => sum + (h || -1) * 2 * TRAIN_TARGETS[i], 27);
        const trainOver = hits => trainScore(hits) <= 0;

        const hitSum = t => t.hits.reduce((sum, h) => sum + h, 0);
        const percent = (hits, darts) => darts ? `${Math.round(100 * hits / darts)} %` : '–';
        const DRILL_LIMITS = [10, 20, 30, 0];

        // Treffer in die Statistik übernehmen (sign -1 nimmt sie nach „Zurück“ wieder heraus)
        function bookTraining(t, sign) {
            if (!t.hits.length) return;
            const s = statsFor(t.player);
            s.dbl = s.dbl || {};
            t.hits.forEach((h, i) => {
                const n = t.drill || TRAIN_TARGETS[i];
                const d = s.dbl[n] = s.dbl[n] || [0, 0];
                d[0] += sign * h;
                d[1] += sign * 3;
            });
            if (!t.done) return;
            if (t.drill) {
                // Bestwert je Doppel und Rundenzahl; ohne Limit gibt es keinen
                if (!t.limit) return;
                const bests = s.drill = s.drill || {};
                const own = bests[t.drill] = bests[t.drill] || {};
                if (sign > 0) {
                    t.best = own[t.limit] ?? null;
                    own[t.limit] = Math.max(num(t.best), hitSum(t));
                } else if (t.best === null) {
                    delete own[t.limit];
                } else {
                    own[t.limit] = t.best;
                }
                return;
            }
            const score = trainScore(t.hits);
            s.bobGames = num(s.bobGames) + sign;
            if (sign > 0) {
                t.best = num(s.bobBest);
                s.bobBest = Math.max(t.best, score);
            } else {
                s.bobBest = t.best;
            }
        }

        function trainHit(h) {
            const t = state.training;
            if (!t || t.done) return;
            t.hits.push(h);
            const over = !t.drill && trainOver(t.hits);
            if (t.drill ? t.hits.length === t.limit : over || t.hits.length === TRAIN_TARGETS.length) {
                t.done = true;
                bookTraining(t, 1);
                cueSound(over ? 'bust' : 'set');
            } else {
                if (h === 3) cueSound('checkout');
            }
            saveState();
            renderTraining();
        }

        function doublesOverview(name, choose = false) {
            const dbl = (state.stats[statsKey(name)] || {}).dbl || {};
            const rows = TRAIN_TARGETS.map(n => ({ n, h: num((dbl[n] || [])[0]), t: num((dbl[n] || [])[1]) })).map(r => ({ ...r, q: r.t ? r.h / r.t : null }));
            const rated = rows.filter(r => r.t >= 9).sort((x, y) => y.q - x.q);
            const pct = r => `${trainLabel(r.n)} (${Math.round(r.q * 100)} %)`;
            const strong = rated[0], weak = rated[rated.length - 1];
            const hint = rated.length > 1 && strong.q > weak.q
                ? `Am stärksten: ${pct(strong)}. Zum Üben: ${pct(weak)}.`
                : 'Ab drei Runden pro Doppel siehst du hier dein stärkstes und schwächstes.';
            return `<div class="glass-card p-4 sm:p-5 space-y-3">
                <p class="text-xs text-slate-400 leading-relaxed">${choose ? 'Tippe auf ein Doppel, um nur dieses zu üben. ' : ''}${hint}</p>
                <ul class="double-grid">${rows.map(r => `<li>${choose ? `<button type="button" data-drill="${r.n}" aria-haspopup="dialog" aria-label="${trainSpoken(r.n)} üben, bisher ${r.t ? `${r.h} von ${r.t} getroffen` : 'nicht geworfen'}">` : '<div>'}<b>${trainLabel(r.n)}</b><span>${r.t ? `${Math.round(r.q * 100)} %` : '–'}</span><small>${r.t ? `${r.h} von ${r.t}` : 'offen'}</small><i style="--q:${r.t ? Math.round(r.q * 100) : 0}%"></i>${choose ? '</button>' : '</div>'}</li>`).join('')}</ul>
            </div>`;
        }

        // Auswahl der Rundenzahl für ein einzelnes Doppel
        function openDrill(n) {
            const bests = (((state.stats[statsKey(trainName || '')] || {}).drill) || {})[n] || {};
            document.getElementById('drill-title').textContent = `${trainLabel(n)} üben`;
            document.getElementById('drill-options').innerHTML = DRILL_LIMITS.map(limit => `
                <button type="button" data-drill-limit="${limit}" data-drill-target="${n}">
                    <b>${limit ? `${limit} Runden` : 'Ohne Limit'}</b>
                    <span>${limit ? `${limit * 3} Darts${bests[limit] === undefined ? '' : `, Bestwert ${bests[limit]} Treffer`}` : 'Du hörst auf, wann du willst'}</span>
                </button>`).join('');
            document.getElementById('drill-dialog').showModal();
        }

        function renderDrill(body, t) {
            const n = t.drill;
            const round = t.hits.length;
            const hits = hitSum(t);
            const total = ((state.stats[statsKey(t.player)] || {}).dbl || {})[n] || [0, 0];
            // Fertige Trainings stecken schon in der Statistik
            const all = t.done ? total : [total[0] + hits, total[1] + round * 3];
            // Mit Limit alle Runden zeigen, ohne Limit die letzten 20
            const cells = t.limit || 20;
            const from = t.limit ? 0 : Math.max(0, round - (t.done ? 20 : 19));
            const dots = `<ol class="train-dots${cells === 30 ? ' long' : ''}" style="--cols:${cells === 30 ? 15 : cells}" aria-label="${t.limit ? 'Runden' : 'Letzte Runden'}">${Array.from({ length: cells }, (_, k) => {
                const i = from + k;
                return `<li class="${i >= round ? (i === round && !t.done ? 'now' : '') : t.hits[i] ? 'hit' : 'miss'}" aria-label="Runde ${i + 1}: ${i < round ? `${t.hits[i]} Treffer` : 'offen'}">${i < round ? t.hits[i] : ''}</li>`;
            }).join('')}</ol>`;
            if (t.done) {
                const verdict = !t.limit ? '' : t.best === null ? 'Dein erster Wert für diese Rundenzahl.' : hits > t.best ? `Neuer Bestwert, vorher ${t.best}!` : hits === t.best ? 'Bestwert eingestellt!' : `Dein Bestwert bleibt ${t.best}.`;
                body.innerHTML = `
                    <div class="glass-card p-5 space-y-3 text-center">
                        <p class="text-sm font-semibold text-slate-400">${escapeHtml(t.player)}, ${trainLabel(n)}</p>
                        <p class="stat-hero">${hits} von ${round * 3}</p>
                        <p class="text-sm text-slate-300">${percent(hits, round * 3)} getroffen, insgesamt ${percent(...all)}. ${verdict}</p>
                        ${dots}
                        <button type="button" data-train-again class="train-main">Nochmal</button>
                        <div class="train-links"><button type="button" data-train-undo>${t.limit ? 'Letzte Eingabe zurücknehmen' : 'Weiter üben'}</button><button type="button" data-train-close>Fertig</button></div>
                    </div>`;
                return;
            }
            body.innerHTML = `
                <div class="train-head drill">
                    <div><small>${escapeHtml(t.player)}</small><strong>${round ? `${Math.round(100 * hits / (round * 3))}<span> %</span>` : '–'}</strong><small>${hits} von ${round * 3} Darts</small></div>
                    <div class="target"><small>Runde ${round + 1}${t.limit ? ` von ${t.limit}` : ''}</small><strong>${trainLabel(n)}</strong><small>gesamt ${percent(...all)}</small></div>
                </div>
                ${dots}
                <div class="train-keys" role="group" aria-label="Treffer auf ${trainSpoken(n)}">
                    ${[0, 1, 2, 3].map(h => `<button type="button" data-train-hit="${h}"><b>${h}</b><span>${h === 0 ? 'kein Treffer' : 'Treffer'}</span></button>`).join('')}
                </div>
                <div class="train-links"><button type="button" data-train-undo ${round ? '' : 'disabled'}>Zurück</button><button type="button" data-train-stop>Beenden</button></div>`;
        }

        function renderTraining() {
            const body = document.getElementById('training-body');
            const t = state.training;
            if (!t) {
                const names = [...new Set([...state.players, ...state.roster])].filter(name => !withoutStats(name));
                if (!names.includes(trainName)) trainName = names[0] || null;
                const s = (trainName && (state.stats || {})[statsKey(trainName)]) || {};
                body.innerHTML = trainName ? `
                    <div class="flex flex-wrap gap-2" role="group" aria-label="Spieler wählen">${names.map(name =>
                        `<button type="button" class="profile-chip" data-train-player="${escapeHtml(name)}" aria-pressed="${name === trainName}">${escapeHtml(name)}</button>`).join('')}</div>
                    <div class="glass-card p-4 sm:p-5 space-y-3">
                        <p class="text-sm text-slate-300 leading-relaxed">Du startest mit 27 Punkten und wirfst je drei Darts auf Doppel 1 bis 20 und zum Schluss auf Bull. Jeder Treffer bringt den Wert des Doppels. Triffst du gar nicht, wird er einmal abgezogen. Bei 0 oder weniger ist Schluss.</p>
                        <p class="text-sm font-semibold text-slate-400">${num(s.bobGames) ? `Bestwert: ${num(s.bobBest)} Punkte aus ${num(s.bobGames)} ${num(s.bobGames) === 1 ? 'Training' : 'Trainings'}` : 'Noch kein Training beendet.'}</p>
                        <button type="button" data-train-start class="train-main">Training starten</button>
                    </div>
                    <h3 class="text-sm font-extrabold text-white">Deine Doppel</h3>
                    ${doublesOverview(trainName, true)}
                    ${s.dbl ? '<div class="train-links"><button type="button" data-train-reset class="danger">Trainingsstatistik zurücksetzen</button></div>' : ''}`
                    : '<p class="chart-empty">Noch keine Spieler. Lege im Setup einen Spieler an.</p>';
                return;
            }
            if (t.drill) {
                renderDrill(body, t);
                return;
            }
            const score = trainScore(t.hits);
            const round = t.hits.length;
            const dots = `<ol class="train-dots" aria-label="Runden">${TRAIN_TARGETS.map((n, i) =>
                `<li class="${i >= round ? (i === round && !t.done ? 'now' : '') : t.hits[i] ? 'hit' : 'miss'}" aria-label="${trainLabel(n)}: ${i < round ? `${t.hits[i]} Treffer` : 'offen'}">${i < round ? t.hits[i] : ''}</li>`).join('')}</ol>`;
            if (t.done) {
                const over = trainOver(t.hits);
                body.innerHTML = `
                    <div class="glass-card p-5 space-y-3 text-center">
                        <p class="text-sm font-semibold text-slate-400">${escapeHtml(t.player)}</p>
                        <p class="stat-hero">${over ? 'Game over' : score}</p>
                        <p class="text-sm text-slate-300">${over ? `Bei ${trainLabel(TRAIN_TARGETS[round - 1])} waren die Punkte aufgebraucht.` : score > num(t.best) ? 'Geschafft, neuer Bestwert!' : `Geschafft! Dein Bestwert bleibt ${num(t.best)}.`} ${t.hits.reduce((x, h) => x + h, 0)} Treffer mit ${round * 3} Darts.</p>
                        ${dots}
                        <button type="button" data-train-again class="train-main">Nochmal</button>
                        <div class="train-links"><button type="button" data-train-undo>Letzte Eingabe zurücknehmen</button><button type="button" data-train-close>Fertig</button></div>
                    </div>`;
                return;
            }
            const n = TRAIN_TARGETS[round];
            body.innerHTML = `
                <div class="train-head">
                    <div><small>${escapeHtml(t.player)}</small><strong>${score}</strong><small>Punkte</small></div>
                    <div class="target"><small>Runde ${round + 1} von ${TRAIN_TARGETS.length}</small><strong>${trainLabel(n)}</strong><small>drei Darts</small></div>
                </div>
                ${dots}
                <div class="train-keys" role="group" aria-label="Treffer auf ${trainSpoken(n)}">
                    ${[0, 1, 2, 3].map(h => `<button type="button" data-train-hit="${h}"><b>${h}</b><span>${h === 0 ? 'kein Treffer' : 'Treffer'}</span><em>${h ? '+' : '−'}${(h || 1) * 2 * n}</em></button>`).join('')}
                </div>
                <div class="train-links"><button type="button" data-train-undo ${round ? '' : 'disabled'}>Zurück</button><button type="button" data-train-stop>Beenden</button></div>`;
        }

        function bindTraining() {
            const dialog = document.getElementById('drill-dialog');
            document.getElementById('drill-close-btn').addEventListener('click', () => dialog.close());
            dialog.addEventListener('click', e => {
                const r = dialog.getBoundingClientRect();
                if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
                const option = e.target.closest('[data-drill-limit]');
                if (!option) return;
                dialog.close();
                state.training = { player: trainName, hits: [], done: false, best: null, drill: Number(option.dataset.drillTarget), limit: Number(option.dataset.drillLimit) };
                saveState();
                syncWakeLock();
                renderTraining();
                window.scrollTo(0, 0);
            });
            document.getElementById('training-tile').addEventListener('click', () => showView('training'));
            document.getElementById('training-back-btn').addEventListener('click', () => {
                if (state.training && state.training.done) state.training = null;
                saveState();
                modeChosen = false;
                category = 'training';
                showView('setup');
            });
            document.getElementById('training-body').addEventListener('click', e => {
                const button = e.target.closest('button');
                if (!button) return;
                const t = state.training;
                const start = (player, extra = {}) => {
                    state.training = { player, hits: [], done: false, best: 0, ...extra };
                    syncWakeLock();
                };
                if (button.dataset.drill) return openDrill(Number(button.dataset.drill));
                if (button.dataset.trainHit) return trainHit(Number(button.dataset.trainHit));
                if ('trainReset' in button.dataset) {
                    const name = trainName;
                    requestConfirmation('Trainingsstatistik zurücksetzen?',
                        `Doppel-Quoten und Bestwerte von ${name} werden gelöscht. Average, Siege und alle anderen Statistiken bleiben erhalten.${loadCloud() ? ' Achtung: Das gilt für alle Handys der Gruppe.' : ''}`,
                        'Zurücksetzen', async () => {
                            if (loadCloud()) {
                                if (!await rewriteShared(n => fold(n) === fold(name), ({ dbl, drill, bobBest, bobGames, ...rest }) => rest)) return;
                                renderTraining();
                                showToast(`Trainingsstatistik von ${name} zurückgesetzt.`);
                                return;
                            }
                            const s = statsFor(name);
                            delete s.dbl;
                            delete s.drill;
                            delete s.bobBest;
                            delete s.bobGames;
                            saveState();
                            renderTraining();
                            showToast(`Trainingsstatistik von ${name} zurückgesetzt.`);
                        });
                    return;
                }
                if (button.dataset.trainPlayer) trainName = button.dataset.trainPlayer;
                else if ('trainStart' in button.dataset) start(trainName);
                else if ('trainAgain' in button.dataset) start(t.player, t.drill ? { drill: t.drill, limit: t.limit } : {});
                else if ('trainUndo' in button.dataset) {
                    stopCues();
                    const resume = t.done && t.drill && !t.limit;
                    if (t.done) bookTraining(t, -1);
                    t.done = false;
                    if (!resume) t.hits.pop();
                } else if ('trainClose' in button.dataset) {
                    trainName = t.player;
                    state.training = null;
                    cloudSoon();
                } else if ('trainStop' in button.dataset) {
                    const stop = () => {
                        bookTraining(t, 1);
                        trainName = t.player;
                        state.training = null;
                        saveState();
                        renderTraining();
                        cloudSoon();
                    };
                    if (t.hits.length && t.drill && !t.limit) {
                        t.done = true;
                        bookTraining(t, 1);
                        saveState();
                        syncWakeLock();
                        renderTraining();
                        return;
                    }
                    if (t.hits.length) return requestConfirmation('Training beenden?', 'Deine Treffer bis hierhin zählen für die Doppel-Quote. Ein Bestwert wird nicht gewertet.', 'Beenden', stop);
                    stop();
                    return;
                }
                saveState();
                syncWakeLock();
                renderTraining();
            });
        }

