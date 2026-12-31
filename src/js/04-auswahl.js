        function syncRuleVisibility() {
            const mode = state.cfg.mode;
            const isX01 = X01.includes(mode);
            ['cfg-x01-in-wrap', 'cfg-bot-wrap', 'cfg-handicap-wrap'].forEach(id => document.getElementById(id).classList.toggle('hidden', !isX01));
            document.getElementById('cfg-x01-out-wrap').classList.toggle('hidden', !isX01);
            document.getElementById('cfg-input-style-wrap').classList.toggle('hidden', !isX01);
            ['cfg-cricket-wrap', 'cfg-cricket-numbers-wrap'].forEach(id => document.getElementById(id).classList.toggle('hidden', mode !== 'cricket'));
            renderCricketPick();
            document.getElementById('cfg-bull-wrap').classList.toggle('hidden', mode !== 'bulljagd');
            document.getElementById('cfg-chaos-wrap').classList.toggle('hidden', mode !== 'chaos');
            document.getElementById('cfg-challenger-wrap').classList.toggle('hidden', mode !== 'challenger');
            document.getElementById('cfg-killer-wrap').classList.toggle('hidden', mode !== 'killer');
            document.getElementById('cfg-league-format-wrap').classList.toggle('hidden', !state.cfg.leagueEnabled);

            document.getElementById('setup-select').classList.toggle('hidden', modeChosen);
            document.getElementById('setup-config').classList.toggle('hidden', !modeChosen);
            document.getElementById('category-start').classList.toggle('hidden', Boolean(category));
            document.getElementById('setup-stats').classList.toggle('hidden', Boolean(category));
            document.getElementById('category-page').classList.toggle('hidden', !category);
            document.getElementById('category-title').textContent = CATEGORIES[category] || '';
            document.querySelectorAll('[data-games]').forEach(el => el.classList.toggle('hidden', el.dataset.games !== category));
            document.getElementById('cfg-mode-wrap').classList.toggle('hidden', !X01.includes(mode));
            document.getElementById('setup-title').textContent = X01.includes(mode) ? 'X01' : document.querySelector(`#mode-tiles [data-mode="${mode}"] div`).textContent;
            document.querySelectorAll('#mode-tiles [data-mode]').forEach(tile => {
                tile.classList.toggle('active', modeChosen && tile.dataset.mode === mode);
            });
        }

        // Jede Zahl nur einmal: gewählte Zahlen behalten, sonst die nächste freie vergeben
        function assignKillerNumbers(players, configured = {}) {
            const used = new Set();
            const result = {};
            players.forEach(name => {
                const wanted = Number(configured[name]) ? clampKillerNumber(configured[name]) : 0;
                if (wanted && !used.has(wanted)) {
                    result[name] = wanted;
                    used.add(wanted);
                }
            });
            players.forEach((name, idx) => {
                if (result[name]) return;
                let free = 1;
                while (free <= 20 && used.has(free)) free += 1;
                result[name] = free <= 20 ? free : (idx % 20) + 1;
                used.add(result[name]);
            });
            return result;
        }

        function renderKillerSetup() {
            const grid = document.getElementById('killer-numbers-grid');
            if (!grid) return;
            state.cfg.killerNumbers = { ...(state.cfg.killerNumbers || {}), ...assignKillerNumbers(state.players, state.cfg.killerNumbers || {}) };
            grid.innerHTML = state.players.map(name => {
                const num = state.cfg.killerNumbers[name];
                return `
                    <label class="flex items-center justify-between gap-2 rounded-xl bg-slate-950/90 border border-slate-800 px-3 py-2">
                        <span class="text-xs font-bold text-slate-200 truncate">${escapeHtml(name)}</span>
                        <input type="number" inputmode="numeric" min="1" max="20" data-killer-player="${escapeHtml(name)}" value="${num}" class="w-16 rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-center text-xs font-black text-amber-300">
                    </label>
                `;
            }).join('');
        }

        const handicapOn = () => Boolean(state.cfg.handicap) && X01.includes(state.cfg.mode);

        // Zahlen für Cricket: Hinweis zur Auslosung oder Tasten für die eigene Auswahl
        function renderCricketPick() {
            const { mode, cricketNumbers, cricketCustom } = state.cfg;
            document.getElementById('cfg-cricket-numbers').value = cricketNumbers;
            document.getElementById('cfg-cricket-pick').classList.toggle('hidden', mode !== 'cricket' || cricketNumbers === 'standard');
            const missing = 7 - cricketCustom.length;
            document.getElementById('cricket-pick-text').textContent = cricketNumbers === 'random'
                ? 'Zu jedem Match werden 7 Zahlen aus 1 bis 20 und Bull ausgelost. Sie gelten für alle Legs.'
                : missing ? `Wähle noch ${missing} ${missing === 1 ? 'Zahl' : 'Zahlen'} aus.` : '7 von 7 gewählt. Zum Tauschen zuerst eine Zahl abwählen.';
            document.getElementById('cricket-pick-grid').innerHTML = cricketNumbers !== 'custom' ? '' : CRICKET_POOL.map(f =>
                `<button type="button" data-cricket-pick="${f}" aria-pressed="${cricketCustom.includes(f)}">${cricketLabel(f)}</button>`).join('');
        }

        // Zahlen für das neue Match festlegen, aufsteigend und Bull zuletzt
        function drawCricketFields(cfg) {
            if (cfg.cricketNumbers === 'custom') return [...cfg.cricketCustom];
            if (cfg.cricketNumbers !== 'random') return [...CRICKET_FIELDS];
            return shuffle(CRICKET_POOL).slice(0, 7).sort((a, b) => a - b);
        }

        // Mit unvollständiger eigener Auswahl startet kein Match
        function cricketReady() {
            const { mode, cricketNumbers, cricketCustom } = state.cfg;
            if (mode !== 'cricket' || cricketNumbers !== 'custom' || validCricketFields(cricketCustom)) return true;
            modeChosen = true;
            category = categoryOf(mode);
            showView('setup');
            document.getElementById('setup-more').open = true;
            document.getElementById('cfg-cricket-pick').scrollIntoView({ block: 'center' });
            showToast('Wähle zuerst 7 Zahlen für Cricket aus.', true);
            return false;
        }

        // Nur Regeln des gewählten Spiels und die gemeinsamen Einstellungen; Ton und Design bleiben
        function resetRules() {
            const own = {
                cricket: ['cricketMarks', 'cricketNumbers', 'cricketCustom'],
                killer: ['killerNumbers'],
                bulljagd: ['bullTarget'],
                chaos: ['chaosRounds'],
                challenger: ['challengerLimit']
            };
            const x01 = ['mode', 'x01Start', 'x01Out', 'x01In', 'bot', 'handicap', 'starts', 'inputStyle'];
            const keys = ['setsToWin', 'legsPerSet', 'leagueEnabled', 'koEnabled', ...(X01.includes(state.cfg.mode) ? x01 : own[state.cfg.mode] || [])];
            // Das Liga-Format gehört zum Spielplan: mit Ergebnissen bleibt es
            if (!leagueHasResults()) keys.push('leagueFormat');
            const standard = defaultState().cfg;
            keys.forEach(key => { state.cfg[key] = standard[key]; });
            saveState();
            showView('setup');
            showToast('Die Standardeinstellungen sind wieder aktiv.');
        }

        // Kurzfassung der Regeln über „Anpassen“
        function setupSummary() {
            const c = state.cfg;
            const parts = [];
            if (X01.includes(c.mode)) {
                parts.push(c.mode, c.x01Out === 'double' ? 'Double Out' : 'Straight Out');
                if (c.x01In === 'double') parts.push('Double In');
            }
            if (c.mode === 'cricket') {
                if (c.cricketNumbers === 'random') parts.push('7 zufällige Zahlen');
                if (c.cricketNumbers === 'custom') parts.push(c.cricketCustom.length === 7 ? `Zahlen ${c.cricketCustom.map(cricketLabel).join(' ')}` : `erst ${c.cricketCustom.length} von 7 Zahlen gewählt`);
                parts.push(`${c.cricketMarks}× zum Schließen`);
            }
            if (c.mode === 'chaos') parts.push(`${c.chaosRounds} Runden`);
            if (c.mode === 'challenger') parts.push(`aus nach ${c.challengerLimit} Strafpunkten`);
            if (c.mode === 'bulljagd') parts.push(`bis ${c.bullTarget} Punkte`);
            if (c.setsToWin > 1) parts.push(`${c.setsToWin} Gewinnsätze`);
            parts.push(`${c.legsPerSet} ${c.legsPerSet === 1 ? 'Gewinnleg' : 'Gewinnlegs'}`);
            if (botLevel()) parts.push(`Computer Ø ${botLevel()}`);
            if (handicapOn()) parts.push('Handicap');
            if (X01.includes(c.mode) && c.inputStyle === 'darts') parts.push('Einzelpfeile');
            if (c.mode === 'killer') parts.push('Killer-Zahlen');
            parts.push(c.leagueEnabled ? 'Liga' : c.koEnabled ? 'K.-o.-Turnier' : 'Einzelmatch');
            return parts.join(', ');
        }

        function renderSetup() {
            updateRoster();
            // Gäste stehen nur in der Auswahl, solange sie mitspielen
            if ([...state.players, ...state.roster].some(isGuest)) {
                state.players = [...new Set(state.players.map(guestName))];
                state.roster = state.roster.filter(name => !isGuest(name));
            }
            const { cfg, players, roster } = state;
            document.getElementById('cfg-mode').value = cfg.mode;
            document.getElementById('cfg-x01-out').value = cfg.x01Out;
            document.getElementById('cfg-x01-in').value = cfg.x01In;
            document.getElementById('cfg-bot').value = cfg.bot;
            document.getElementById('cfg-handicap').checked = Boolean(cfg.handicap);
            document.getElementById('cfg-sound').checked = soundOn();
            document.getElementById('cfg-theme').checked = cfg.theme !== 'light';
            applyTheme();
            document.getElementById('cfg-cricket-marks').value = String(cfg.cricketMarks);
            document.getElementById('cfg-bull-target').value = String(cfg.bullTarget);
            document.getElementById('cfg-chaos-rounds').value = String(cfg.chaosRounds);
            document.getElementById('cfg-challenger-limit').value = String(cfg.challengerLimit);
            document.getElementById('cfg-input-style').value = cfg.inputStyle;
            document.getElementById('cfg-sets').value = String(cfg.setsToWin);
            document.getElementById('cfg-legs').value = String(cfg.legsPerSet);
            document.getElementById('cfg-tournament').value = cfg.leagueEnabled ? 'league' : cfg.koEnabled ? 'ko' : 'none';
            document.getElementById('cfg-league-format').value = cfg.leagueFormat || 'double';
            
            syncRuleVisibility();
            renderKillerSetup();

            const listEl = document.getElementById('player-list');
            document.getElementById('player-order').classList.toggle('hidden', players.length < 2 && !handicapOn());
            listEl.innerHTML = players.map((name, idx) => `
                <li data-idx="${idx}" draggable="true">
                    <span class="order-num">${idx + 1}</span>
                    <span class="order-name">${escapeHtml(name)}</span>
                    ${state.cfg.handicap && X01.includes(state.cfg.mode) ? `<input type="number" inputmode="numeric" data-start="${idx}" min="2" max="1001" value="${Number((state.cfg.starts || {})[name]) || ''}" placeholder="${state.cfg.mode}" aria-label="Startpunkte (Handicap) für ${escapeHtml(name)}" class="w-16 rounded-lg bg-slate-800 border border-slate-700 px-2 py-1 text-xs font-bold text-white">` : ''}
                    <button type="button" data-move-up="${idx}" aria-label="${escapeHtml(name)} nach oben" ${idx === 0 ? 'disabled' : ''}>↑</button>
                    <button type="button" data-move-down="${idx}" aria-label="${escapeHtml(name)} nach unten" ${idx === players.length - 1 ? 'disabled' : ''}>↓</button>
                </li>
            `).join('');

            const botHint = document.getElementById('bot-hint');
            document.getElementById('guest-hint').classList.toggle('hidden', !players.some(isGuest));
            botHint.classList.toggle('hidden', !botLevel());
            botHint.textContent = botLevel() ? `+ ${BOT_NAME} (Ø ${botLevel()}) spielt mit` : '';

            renderStats();
            const rosterEl = document.getElementById('saved-roster');
            // Mitspieler ohne gespeicherten Eintrag bleiben sichtbar, solange sie mitspielen
            const names = [...new Set([...roster, ...players])];
            if (!roster.length) rosterEdit = false;
            const edit = document.getElementById('roster-edit-btn');
            edit.textContent = rosterEdit ? 'Fertig' : 'Bearbeiten';
            edit.setAttribute('aria-pressed', String(rosterEdit));
            edit.classList.toggle('hidden', !roster.length);
            document.getElementById('setup-summary').textContent = setupSummary();
            rosterEl.innerHTML = (rosterEdit ? roster : names).map(name => {
                const label = escapeHtml(name);
                const active = players.includes(name);
                return rosterEdit
                    ? `<button type="button" class="roster-chip delete" data-roster-delete="${label}" aria-label="${label} löschen">${label}<i aria-hidden="true">✕</i></button>`
                    : `<button type="button" class="roster-chip${isGuest(name) ? ' guest' : ''}" data-roster-toggle="${label}" aria-pressed="${active}">${active ? '<i aria-hidden="true">✓</i>' : ''}${label}</button>`;
            }).join('');
        }

        // Computergegner (nur X01): spielt auch in Liga und Turnier mit
        function botLevel() {
            return X01.includes(state.cfg.mode) ? Number(state.cfg.bot) || 0 : 0;
        }

        function participants() {
            const names = state.players.map(name => String(name).trim()).filter(Boolean);
            if (botLevel()) names.push(BOT_NAME);
            return [...new Set(names)];
        }

