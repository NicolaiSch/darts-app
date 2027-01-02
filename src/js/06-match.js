        function buildGame(names, cfg, extra = {}) {
            const level = X01.includes(cfg.mode) ? Number(cfg.bot) || 0 : 0;
            cfg.killerNumbers = assignKillerNumbers(names, cfg.killerNumbers || {});
            if (cfg.mode === 'cricket') cfg.cricketFields = drawCricketFields(cfg);
            undoStack = [];
            numpadBuffer = '';
            category = categoryOf(cfg.mode);
            game = {
                cfg,
                fixtureId: null,
                round: 1,
                activeIdx: 0,
                turnDarts: [],
                halfitUsedTarget: false,
                finished: false,
                winner: null,
                matchLegs: {},
                tiebreak: null,
                players: names.map((name, i) => createPlayerState(name, i, cfg)),
                chaosTasks: cfg.mode === 'chaos' ? drawChaosTasks() : null,
                challenge: null,
                bonusTask: null,
                ...newMatchLog(),
                ...extra
            };
            game.players.forEach(p => {
                if (level && p.name === BOT_NAME) p.bot = level;
            });
            showView('match');
            if (cfg.mode === 'cricket' && cfg.cricketNumbers === 'random') showToast(`Ausgelost: ${cfg.cricketFields.map(cricketLabel).join(', ')}`);
        }

        function createPlayerState(name, idx, cfg) {
            const startScore = X01.includes(cfg.mode)
                ? ((cfg.handicap && Number((cfg.starts || {})[name])) || Number(cfg.mode))
                : (cfg.mode === 'halfit' ? 40 : 0);

            const marks = {};
            cricketFields(cfg).forEach(f => { marks[f] = 0; });

            const configuredKiller = cfg.killerNumbers && cfg.killerNumbers[name];
            const killerNum = clampKillerNumber(configuredKiller, (idx % 20) + 1);

            return {
                name,
                score: startScore,
                start: startScore,
                sets: 0,
                legs: 0,
                legPoints: 0,
                legDarts: 0,
                setPoints: 0,
                setDarts: 0,
                atcTarget: 1,
                marks,
                killerNum,
                killerActive: false,
                lives: 3,
                eliminated: false,
                penalties: 0,
                catchStage: 0,
                catchStageDarts: 0,
                shanghaiHits: {},
                legMark: { setPoints: 0, setDarts: 0, st: null }
            };
        }

        function startMatch() {
            if (!cricketReady()) return;
            if (state.cfg.leagueEnabled) {
                if (participants().length < 2) {
                    showToast('Für den 1v1-Ligamodus werden mindestens 2 Spieler benötigt.', true);
                    return;
                }
                if (!ensureLeagueSchedule(false)) {
                    showView('league');
                    showToast('Der Spielplan passt nicht zur Spielerauswahl. Bitte erstelle ihn neu.', true);
                    return;
                }
                const nextFix = (state.leagueSchedule.fixtures || []).find(f => !f.completed);
                if (!nextFix) {
                    showView('league');
                    offerNewSeason();
                    return;
                }
                startLeagueFixture(nextFix.id);
                return;
            }
            if (state.cfg.koEnabled) {
                startNextKoMatch();
                return;
            }

            const players = state.players.length ? [...state.players] : ['Spieler 1'];
            if (['killer', 'challenger'].includes(state.cfg.mode) && players.length < 2) {
                showToast(`${state.cfg.mode === 'killer' ? 'Killer' : 'Der Herausforderer'} braucht mindestens zwei Spieler.`, true);
                return;
            }
            activeLeagueFixtureId = null;
            buildGame(botLevel() ? [...players, BOT_NAME] : players, { ...state.cfg });
        }

        function pushUndo() {
            if (!game) return;
            // Die Aufnahmen wachsen nur an: Für „Zurück“ reicht es, ihre Anzahl zu merken
            undoStack.push(JSON.stringify({ game: { ...game, log: undefined }, numpadBuffer, ...(game.log ? { cut: game.log.length } : {}) }));
            if (undoStack.length > 60) undoStack.shift();
        }

        function doUndo() {
            if (!undoStack.length) return;
            stopCues();
            dartMult = 1;
            const log = game.log;
            let snap;
            do { snap = JSON.parse(undoStack.pop()); } while (undoStack.length && snap.game.players[snap.game.activeIdx].bot);
            const style = game.cfg.inputStyle;
            game = snap.game;
            if (log && snap.cut !== undefined) game.log = log.slice(0, snap.cut);
            numpadBuffer = snap.numpadBuffer || '';
            if (isX01Mode() && game.cfg.inputStyle !== style) switchInput(style);
            renderMatch();
        }

        const SCORES = new Set([25, 50]);
        const DOUBLES = new Set([50]);
        for (let n = 1; n <= 20; n++) { [n, 2 * n, 3 * n].forEach(v => SCORES.add(v)); DOUBLES.add(2 * n); }

