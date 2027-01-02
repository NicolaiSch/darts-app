        function defaultState() {
            return {
                cfg: {
                    mode: '501',
                    x01Out: 'double',
                    cricketMarks: 3,
                    bullTarget: 30,
                    chaosRounds: 10,
                    challengerLimit: 3,
                    cricketNumbers: 'standard',
                    cricketCustom: [...CRICKET_FIELDS],
                    killerNumbers: {},
                    inputStyle: 'numpad',
                    setsToWin: 1,
                    legsPerSet: 3,
                    x01Start: '501',
                    leagueEnabled: false,
                    leagueFormat: 'double',
                    x01In: 'straight',
                    bot: '0',
                    handicap: false,
                    starts: {},
                    koEnabled: false
                },
                players: ['Nico', 'Kai'],
                roster: [...DEFAULT_ROSTER],
                rosterV: 2,
                league: {},
                stats: {},
                ko: { slots: [], results: {} },
                training: null,
                defaultsV: 2,
                leagueSchedule: {
                    format: 'double',
                    players: [],
                    fixtures: []
                },
                activeGame: null,
                activeUndoStack: [],
                activeNumpadBuffer: ''
            };
        }

        function applyNewDefaults(saved, cfg) {
            // einmalig für vorhandene Installationen; eine laufende Liga bleibt unverändert
            if (saved.defaultsV || cfg.leagueEnabled) return cfg;
            const mode = ['301', '701'].includes(cfg.mode) ? '501' : cfg.mode;
            return { ...cfg, mode, x01Start: '501', legsPerSet: 3, setsToWin: 1 };
        }

        function clampCount(value) {
            return Math.min(15, Math.max(1, Math.round(Number(value) || 1)));
        }

        function sanitizeConfig(cfg) {
            return {
                ...cfg,
                setsToWin: clampCount(cfg.setsToWin),
                legsPerSet: clampCount(cfg.legsPerSet),
                bullTarget: Number(cfg.bullTarget) === 50 ? 50 : 30,
                chaosRounds: [15, 20].includes(Number(cfg.chaosRounds)) ? Number(cfg.chaosRounds) : 10,
                challengerLimit: Number(cfg.challengerLimit) === 5 ? 5 : 3,
                cricketNumbers: ['random', 'custom'].includes(cfg.cricketNumbers) ? cfg.cricketNumbers : 'standard',
                cricketCustom: Array.isArray(cfg.cricketCustom) ? CRICKET_POOL.filter(f => cfg.cricketCustom.includes(f)).slice(0, 7) : [...CRICKET_FIELDS],
                leagueEnabled: Boolean(cfg.leagueEnabled),
                koEnabled: Boolean(cfg.koEnabled) && !cfg.leagueEnabled
            };
        }

        function cleanKo(ko) {
            const valid = ko && Array.isArray(ko.slots) && [2, 4, 8, 16, 32, 64].includes(ko.slots.length) &&
                ko.slots.every(slot => slot === null || typeof slot === 'string') &&
                ko.results && typeof ko.results === 'object' && !Array.isArray(ko.results);
            return valid ? ko : { slots: [], results: {} };
        }

        // Laufendes Doppel-Training: { player, hits: [0–3 je Runde], done, best }
        // Einzelnes Doppel üben: zusätzlich drill (1–20 oder 25 für Bull) und limit (Runden, 0 = ohne Limit)
        function cleanTraining(t) {
            const drill = t && t.drill !== undefined;
            if (drill && !((Number.isInteger(t.drill) && t.drill >= 1 && t.drill <= 20 || t.drill === 25) && [0, 10, 20, 30].includes(t.limit))) return null;
            return t && typeof t === 'object' && typeof t.player === 'string' && Array.isArray(t.hits) &&
                t.hits.length <= (drill ? t.limit || 5000 : 21) && t.hits.every(h => [0, 1, 2, 3].includes(h)) ? t : null;
        }

        function cleanStats(stats) {
            return stats && typeof stats === 'object' && !Array.isArray(stats) ? stats : {};
        }

        function loadState() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (!raw) return defaultState();
                const parsed = JSON.parse(raw);
                const def = defaultState();
                if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return def;
                const savedConfig = parsed.cfg && typeof parsed.cfg === 'object' && !Array.isArray(parsed.cfg)
                    ? parsed.cfg
                    : {};
                const savedSchedule = parsed.leagueSchedule && typeof parsed.leagueSchedule === 'object'
                    ? parsed.leagueSchedule
                    : {};
                return {
                    ...def,
                    ...parsed,
                    cfg: sanitizeConfig(applyNewDefaults(parsed, { ...def.cfg, ...savedConfig })),
                    stats: cleanStats(parsed.stats),
                    ko: cleanKo(parsed.ko),
                    training: cleanTraining(parsed.training),
                    rosterV: parsed.rosterV || 1,
                    defaultsV: 2,
                    players: Array.isArray(parsed.players)
                        ? parsed.players.filter(name => typeof name === 'string' && name.trim()).map(name => name.trim())
                        : def.players,
                    roster: Array.isArray(parsed.roster)
                        ? parsed.roster.filter(name => typeof name === 'string' && name.trim()).map(name => name.trim())
                        : def.roster,
                    league: parsed.league && typeof parsed.league === 'object' && !Array.isArray(parsed.league)
                        ? parsed.league
                        : {},
                    leagueSchedule: {
                        ...def.leagueSchedule,
                        ...savedSchedule,
                        players: Array.isArray(savedSchedule.players) ? savedSchedule.players : [],
                        fixtures: Array.isArray(savedSchedule.fixtures) ? savedSchedule.fixtures : []
                    },
                    activeGame: parsed.activeGame || null,
                    activeUndoStack: Array.isArray(parsed.activeUndoStack) ? parsed.activeUndoStack : [],
                    activeNumpadBuffer: typeof parsed.activeNumpadBuffer === 'string' ? parsed.activeNumpadBuffer : ''
                };
            } catch {
                return defaultState();
            }
        }

        // Einmal je Handy: Alex, Max und Lisa entfernen, die neue Runde eintragen.
        // Läuft gerade ein Match, eine Liga oder ein Turnier, geschieht es erst danach.
        function updateRoster() {
            if (state.rosterV >= 2 || game || leagueHasResults() || (state.cfg.koEnabled && Object.keys(state.ko.results).length)) return;
            const stay = name => !REMOVED.names.includes(fold(name));
            const add = DEFAULT_ROSTER.slice(1).filter(name => !state.roster.some(n => fold(n) === fold(name)));
            state.roster = [...state.roster.filter(stay), ...add];
            state.players = state.players.filter(stay);
            DEFAULT_ROSTER.filter(name => state.players.length < 2 && !state.players.includes(name) && state.roster.includes(name)).slice(0, 2 - state.players.length).forEach(name => state.players.push(name));
            if (!state.players.length) state.players = [state.roster[0]];
            Object.keys(state.stats).filter(name => !stay(name)).forEach(name => { delete state.stats[name]; });
            state.rosterV = 2;
            const c = loadCloud();
            if (c) {
                Object.keys(c.local || {}).filter(name => !stay(name)).forEach(name => { delete c.local[name]; });
                // Wer inzwischen neu angelegt wurde, soll wieder erscheinen
                c.seen = c.seen.filter(stay);
                c.purge = true;
                saveCloud(c);
            }
            saveState();
            cloudSoon();
        }

        function saveState() {
            if (syncing) return;
            state.activeGame = game;
            state.activeUndoStack = undoStack.slice(-60);
            state.activeNumpadBuffer = numpadBuffer;
            try {
                const data = JSON.stringify(state);
                localStorage.setItem(STORAGE_KEY, data);
                lastSaved = data;
                storageWarningShown = false;
            } catch (error) {
                console.error('App-Daten konnten nicht im Browser gespeichert werden.', error);
                if (!storageWarningShown && document.getElementById('toast-banner')) {
                    storageWarningShown = true;
                    showToast('Speichern fehlgeschlagen. Prüfe den verfügbaren Browser-Speicher.', true);
                }
            }
        }

        // Ist die App doppelt offen: den Stand übernehmen, den das andere Fenster gespeichert hat
        function syncWindows() {
            let raw = null;
            try { raw = localStorage.getItem(STORAGE_KEY); } catch { return; }
            if (!raw || raw === lastSaved) return;
            lastSaved = raw;
            syncing = true;
            state = loadState();
            game = isValidSavedGame(state.activeGame) ? state.activeGame : null;
            undoStack = game ? state.activeUndoStack.filter(entry => typeof entry === 'string') : [];
            numpadBuffer = game ? state.activeNumpadBuffer : '';
            activeLeagueFixtureId = game?.fixtureId || null;
            dartMult = 1;
            const open = isActiveDialog(document.getElementById('winner-modal'));
            if (open && !(game && game.finished)) closeModal('winner-modal', false);
            showView(!game && currentView === 'match' ? 'setup' : currentView);
            const winner = game && game.finished && !open && currentView === 'match' && game.players.find(p => p.name === game.winner);
            if (winner) showWinnerModal(winner);
            syncing = false;
            loadMatches();
        }

        function parseBackup(payload) {
            if (!payload || payload.schemaVersion !== 1 || !payload.data || typeof payload.data !== 'object') {
                throw new Error('Die Sicherungsdatei hat kein unterstütztes Format.');
            }
            const data = payload.data;
            if (!Array.isArray(data.players) || !Array.isArray(data.roster) ||
                !data.cfg || typeof data.cfg !== 'object' || Array.isArray(data.cfg) ||
                !data.league || typeof data.league !== 'object' || Array.isArray(data.league) ||
                !data.leagueSchedule || typeof data.leagueSchedule !== 'object' || Array.isArray(data.leagueSchedule)) {
                throw new Error('Die Sicherungsdatei enthält unvollständige App-Daten.');
            }
            if (!['elim', '701', '501', '301', 'atc', 'cricket', 'shanghai', 'halfit', 'killer', 'catch40', 'bulljagd', 'chaos', 'challenger'].includes(data.cfg.mode) ||
                !['numpad', 'darts'].includes(data.cfg.inputStyle) ||
                !['single', 'double'].includes(data.leagueSchedule.format)) {
                throw new Error('Die Sicherungsdatei enthält ungültige Einstellungen.');
            }

            const uniqueNames = names => [...new Set(names
                .filter(name => typeof name === 'string' && name.trim())
                .map(name => name.trim()))];
            const players = uniqueNames(data.players);
            if (!players.length) throw new Error('Die Sicherung muss mindestens einen Spieler enthalten.');
            if (!Array.isArray(data.leagueSchedule.players) || !Array.isArray(data.leagueSchedule.fixtures)) {
                throw new Error('Der Liga-Spielplan in der Sicherung ist ungültig.');
            }
            if (data.leagueSchedule.fixtures.some(fixture =>
                !fixture || typeof fixture !== 'object' ||
                typeof fixture.id !== 'string' ||
                typeof fixture.home !== 'string' ||
                typeof fixture.away !== 'string' ||
                typeof fixture.completed !== 'boolean'
            )) {
                throw new Error('Ein Spiel im Liga-Spielplan ist ungültig.');
            }
            if (Object.values(data.league).some(row =>
                !row || typeof row !== 'object' ||
                !['played', 'wins', 'legsFor', 'legsAgainst', 'points'].every(key => Number.isFinite(Number(row[key])) && Number(row[key]) >= 0)
            )) {
                throw new Error('Die Ligastände in der Sicherung sind ungültig.');
            }
            if (data.activeUndoStack !== undefined && !Array.isArray(data.activeUndoStack)) {
                throw new Error('Die Undo-Historie in der Sicherung ist ungültig.');
            }
            if (data.activeGame && !isValidSavedGame(data.activeGame)) {
                throw new Error('Der gespeicherte Spielstand in der Sicherung ist ungültig.');
            }
            const undoHistory = [];
            for (const entry of data.activeUndoStack || []) {
                if (typeof entry !== 'string') throw new Error('Die Undo-Historie in der Sicherung ist ungültig.');
                let snapshot;
                try {
                    snapshot = JSON.parse(entry);
                } catch {
                    throw new Error('Die Undo-Historie in der Sicherung ist beschädigt.');
                }
                if (!isValidSavedGame(snapshot.game) || typeof snapshot.numpadBuffer !== 'string') {
                    throw new Error('Ein Spielstand in der Undo-Historie ist ungültig.');
                }
                undoHistory.push(entry);
            }

            const defaults = defaultState();
            const buffer = typeof data.activeNumpadBuffer === 'string' &&
                /^\d{0,3}$/.test(data.activeNumpadBuffer) &&
                Number(data.activeNumpadBuffer || 0) <= 180
                ? data.activeNumpadBuffer
                : '';
            return {
                ...defaults,
                ...data,
                cfg: sanitizeConfig({ ...defaults.cfg, ...data.cfg }),
                stats: cleanStats(data.stats),
                ko: cleanKo(data.ko),
                training: cleanTraining(data.training),
                players,
                roster: uniqueNames(data.roster),
                league: data.league,
                leagueSchedule: {
                    ...defaults.leagueSchedule,
                    ...data.leagueSchedule,
                    players: uniqueNames(data.leagueSchedule.players),
                    fixtures: data.leagueSchedule.fixtures
                },
                activeGame: data.activeGame || null,
                activeUndoStack: undoHistory.slice(-60),
                unsaved: [],
                activeNumpadBuffer: buffer
            };
        }

        async function exportBackup() {
            const backupData = {
                ...state,
                unsaved: [],
                activeGame: game,
                activeUndoStack: undoStack.slice(-60),
                activeNumpadBuffer: numpadBuffer
            };
            const payload = {
                schemaVersion: 1,
                appVersion: APP_VERSION,
                exportedAt: new Date().toISOString(),
                data: backupData,
                matches: allMatches()
            };
            const fileName = `darts-by-nico-backup-${new Date().toISOString().slice(0, 10)}.json`;
            const file = new File([JSON.stringify(payload, null, 2)], fileName, { type: 'application/json' });
            document.getElementById('settings-dialog').close();
            // Als App auf dem iPhone sind Downloads unzuverlässig: dort das Teilen-Menü („In Dateien sichern“)
            if (navigator.standalone && navigator.canShare && navigator.canShare({ files: [file] })) {
                try {
                    await navigator.share({ files: [file] });
                    showToast('Sicherung wurde exportiert.');
                    return;
                } catch (error) {
                    if (error.name === 'AbortError') return;
                }
            }
            const url = URL.createObjectURL(file);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast('Sicherung wurde exportiert.');
        }

        async function importBackupFile(file) {
            try {
                if (file.size > 30 * 1024 * 1024) {
                    throw new Error('Die Sicherungsdatei ist größer als 30 MB.');
                }
                const text = await file.text();
                const payload = JSON.parse(text);
                const backup = parseBackup(payload);
                const saved = (Array.isArray(payload.matches) ? payload.matches : []).map(cleanMatch).filter(Boolean);
                requestConfirmation(
                    'Sicherung importieren?',
                    `Die aktuellen Spieler-, Liga- und Matchdaten werden durch die Daten aus der Datei ersetzt.${loadCloud() ? ' Die gemeinsame Statistik bleibt unverändert.' : ''}`,
                    'Importieren',
                    () => {
                        const cloud = loadCloud();
                        if (cloud) {
                            cloud.local = backup.stats;
                            backup.stats = state.stats;
                            saveCloud(cloud);
                        }
                        // Matches kommen nur dazu, die Nummer verhindert doppelte. Noch nicht abgelegte bleiben erhalten.
                        backup.unsaved = [...(state.unsaved || []), ...saved.map(m => ({ scope: '', m }))];
                        state = backup;
                        game = null;
                        undoStack = [];
                        numpadBuffer = '';
                        activeLeagueFixtureId = null;
                        if (!restoreActiveGame(false)) showView('setup');
                        saveState();
                        flushMatches();
                        showToast(game ? 'Sicherung importiert und Match wiederhergestellt.' : 'Sicherung importiert.');
                        const focusId = game ? (game.finished ? 'winner-ok-btn' : 'undo-btn') : 'start-match-btn';
                        document.getElementById(focusId).focus();
                    }
                );
            } catch (error) {
                console.error('Sicherung konnte nicht importiert werden.', error);
                showToast(error instanceof SyntaxError
                    ? 'Die Sicherungsdatei enthält kein gültiges JSON.'
                    : error.message || 'Die Sicherungsdatei konnte nicht gelesen werden.', true);
            }
        }

