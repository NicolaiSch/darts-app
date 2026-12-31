    (() => {
        const APP_VERSION = '3.3.0';
        const STORAGE_KEY = 'darts_by_nico_v1';
        // Aufgaben: [Titel, Aufgabe, geschafft wenn …]. Neue Aufgaben nur hinten anfügen, laufende Matches merken sich die Nummer.
        const CHAOS_TASKS = [
            ['Schwache Hand', 'Wirf alle 3 Darts mit deiner schwachen Hand.', 'mindestens 20 Punkte'],
            ['Rot und Schwarz', 'Ziele nur auf rote oder schwarze Felder.', 'mindestens 2 Darts in Rot oder Schwarz'],
            ['Nur Double zählt', 'Ziele auf den äußeren schmalen Ring.', 'mindestens 1 Double'],
            ['Nur Triple zählt', 'Ziele auf den inneren schmalen Ring.', 'mindestens 1 Triple'],
            ['Ab ins Bull', 'Wirf alle 3 Darts auf das Bullseye.', 'mindestens 1 Dart in der 25 oder im Bull'],
            ['Falscher Fuß', 'Stell den anderen Fuß nach vorne als sonst.', 'mindestens 30 Punkte'],
            ['Auf einem Bein', 'Wirf alle 3 Darts auf einem Bein.', 'mindestens 20 Punkte'],
            ['Schritt zurück', 'Wirf einen großen Schritt hinter der Linie.', 'mindestens 20 Punkte'],
            ['Schnellwurf', 'Wirf alle 3 Darts innerhalb von 10 Sekunden.', 'mindestens 26 Punkte'],
            ['Gerade Zahlen', 'Triff nur gerade Zahlen.', 'mindestens 2 Darts in geraden Zahlen'],
            ['Ungerade Zahlen', 'Triff nur ungerade Zahlen, die 25 zählt mit.', 'mindestens 2 Darts in ungeraden Zahlen'],
            ['Doppelgänger', 'Triff dieselbe Zahl mehrmals.', 'mindestens 2 Darts in derselben Zahl'],
            ['Tiefstapler', 'Bleib so niedrig wie möglich. Jeder Dart muss Punkte bringen.', 'alle 3 Darts zusammen höchstens 20 Punkte'],
            ['Treppe', 'Jeder Dart muss mehr Punkte bringen als der davor.', '3 Darts in aufsteigender Reihenfolge'],
            ['Ansage', 'Sag vor jedem Dart laut, welche Zahl du triffst.', 'mindestens 1 Ansage stimmt'],
            ['Nachbarn', 'Triff zwei Zahlen, die auf der Scheibe nebeneinander liegen.', '2 Darts in Nachbarfeldern']
        ];
        const BONUS_TASKS = [
            ['Schwache Hand', 'Wirf alle 3 Darts mit deiner schwachen Hand.'],
            ['Rot und Schwarz', 'Nur rote und schwarze Felder zählen.'],
            ['Falscher Fuß', 'Stell den anderen Fuß nach vorne als sonst.']
        ];
        // Erst wenn jede Aufgabe dran war, darf sich eine wiederholen. Der Vorrat reicht auch für lange Stechen.
        function drawChaosTasks() {
            const list = [];
            while (list.length < 64) {
                const bag = shuffle(CHAOS_TASKS.map((_, i) => i));
                if (bag[0] === list[list.length - 1]) bag.reverse();
                list.push(...bag);
            }
            return list;
        }
        const chaosTask = () => CHAOS_TASKS[game.chaosTasks[(game.round - 1) % game.chaosTasks.length]];
        const challengerLimit = () => Number(game.cfg.challengerLimit) === 5 ? 5 : 3;

        // Bullseye-Jagd: Punkte je Treffer, alles andere zählt 0
        const BULL_HITS = {
            bull: { name: 'Bullseye', short: 'Bull', pts: 10 },
            outer: { name: 'Äußeres Bull', short: '25', pts: 5 },
            triple: { name: 'Triple', short: 'Triple', pts: 3 },
            double: { name: 'Double', short: 'Double', pts: 2 },
            miss: { name: 'Miss', short: 'Miss', pts: 0 }
        };
        const bullTarget = () => Number(game.cfg.bullTarget) === 50 ? 50 : 30;
        const CRICKET_FIELDS = [15, 16, 17, 18, 19, 20, 25];
        // Wählbar oder auslosbar: 1–20 und Bull (25)
        const CRICKET_POOL = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];
        const cricketLabel = f => f === 25 ? 'Bull' : String(f);
        const validCricketFields = list => Array.isArray(list) && list.length === 7 && new Set(list).size === 7 && list.every(f => CRICKET_POOL.includes(f));
        // Ältere gespeicherte Matches kennen nur die Standardzahlen
        const cricketFields = cfg => cfg.cricketFields || CRICKET_FIELDS;
        const HALFIT_TARGETS = ['15', '16', 'D', '17', '18', 'T', 'BULL'];
        const BOT_NAME = 'Computer';
        // Gäste gibt es nur auf diesem Handy, sie kommen in keine Statistik: „Gast“, „Gast 2“ oder „Tom (Gast)“
        const GUEST_NAME = 'Gast';
        const DEFAULT_ROSTER = ['Nico', 'Kai', 'Marki', 'Robin', 'Pasi', 'Dave'];
        // Mit Version 3.3.0 entfernte Profile. Später neu angelegte Spieler mit diesen Namen bleiben.
        const REMOVED = { names: ['alex', 'max', 'lisa'], before: '2027-01-01' };
        const BOT_BOOST = 1.25;

        // Mit höchstens 3 Darts erreichbare Summen in den Half-It-Runden „Double“ und „Triple“
        function threeDartSums(values) {
            const sums = new Set([0]);
            for (let i = 0; i < 3; i++) [...sums].forEach(a => values.forEach(v => sums.add(a + v)));
            return sums;
        }
        const HALFIT_SUMS = {
            D: threeDartSums([...Array.from({ length: 20 }, (_, i) => 2 * (i + 1)), 50]),
            T: threeDartSums(Array.from({ length: 20 }, (_, i) => 3 * (i + 1)))
        };
        // Runden nach der regulären Spielzeit sind Stechrunden
        const halfitTarget = round => HALFIT_TARGETS[round - 1] || 'BULL';
        const shanghaiTarget = round => Math.min(20, round);

        // Offizielle Checkout-Tabelle (Double-Out)
        const OFFICIAL_CHECKOUTS = {
            170: 'T20 · T20 · Bull', 167: 'T20 · T19 · Bull', 164: 'T20 · T18 · Bull',
            161: 'T20 · T17 · Bull', 160: 'T20 · T20 · D20', 158: 'T20 · T20 · D19',
            157: 'T20 · T19 · D20', 156: 'T20 · T20 · D18', 155: 'T20 · T19 · D19',
            154: 'T20 · T18 · D20', 153: 'T20 · T19 · D18', 152: 'T20 · T20 · D16',
            151: 'T20 · T17 · D20', 150: 'T20 · T18 · D18', 149: 'T20 · T19 · D16',
            148: 'T20 · T16 · D20', 147: 'T20 · T17 · D18', 146: 'T20 · T18 · D16',
            145: 'T20 · T15 · D20', 144: 'T20 · T20 · D12', 143: 'T20 · T17 · D16',
            142: 'T20 · T14 · D20', 141: 'T20 · T19 · D12', 140: 'T20 · T20 · D10',
            139: 'T19 · T14 · D20', 138: 'T20 · T18 · D12', 137: 'T20 · T19 · D10',
            136: 'T20 · T20 · D8', 135: 'T20 · T17 · D12', 134: 'T20 · T14 · D16',
            133: 'T20 · T19 · D8', 132: 'T20 · T16 · D12', 131: 'T20 · T13 · D16',
            130: 'T20 · T18 · D8', 129: 'T19 · T16 · D12', 128: 'T18 · T14 · D16',
            127: 'T20 · T17 · D8', 126: 'T19 · T19 · D6', 125: '25 · T20 · D20',
            124: 'T20 · T16 · D8', 123: 'T19 · T16 · D9', 122: 'T18 · T20 · D4',
            121: 'T20 · T11 · D14', 120: 'T20 · 20 · D20', 119: 'T19 · T12 · D13',
            118: 'T20 · 18 · D20', 117: 'T20 · 17 · D20', 116: 'T20 · 16 · D20',
            115: 'T20 · 15 · D20', 114: 'T20 · 14 · D20', 113: 'T20 · 13 · D20',
            112: 'T20 · 12 · D20', 111: 'T20 · 19 · D16', 110: 'T20 · 18 · D16',
            109: 'T20 · 17 · D16', 108: 'T20 · 16 · D16', 107: 'T19 · 18 · D16',
            106: 'T20 · 14 · D16', 105: 'T20 · 13 · D16', 104: 'T18 · 18 · D16',
            103: 'T20 · 11 · D16', 102: 'T20 · 10 · D16', 101: 'T20 · 9 · D16',
            100: 'T20 · D20', 99: 'T19 · 10 · D16', 98: 'T20 · D19', 97: 'T19 · D20',
            96: 'T20 · D18', 95: 'T19 · D19', 94: 'T18 · D20', 93: 'T19 · D18',
            92: 'T20 · D16', 91: 'T17 · D20', 90: 'T18 · D18', 89: 'T19 · D16',
            88: 'T16 · D20', 87: 'T17 · D18', 86: 'T18 · D16', 85: 'T15 · D20',
            84: 'T20 · D12', 83: 'T17 · D16', 82: 'Bull · D16', 81: 'T19 · D12',
            80: 'T20 · D10', 79: 'T19 · D11', 78: 'T18 · D12', 77: 'T19 · D10',
            76: 'T20 · D8', 75: 'T17 · D12', 74: 'T14 · D16', 73: 'T19 · D8',
            72: 'T16 · D12', 71: 'T13 · D16', 70: 'T18 · D8', 69: 'T19 · D6',
            68: 'T20 · D4', 67: 'T17 · D8', 66: 'T10 · D18', 65: 'T19 · D4',
            64: 'T16 · D8', 63: 'T13 · D12', 62: 'T10 · D16', 61: 'T15 · D8',
            60: '20 · D20', 59: '19 · D20', 58: '18 · D20', 57: '17 · D20',
            56: '16 · D20', 55: '15 · D20', 54: '14 · D20', 53: '13 · D20',
            52: '12 · D20', 51: '11 · D20', 50: 'Bull', 40: 'D20', 38: 'D19',
            36: 'D18', 34: 'D17', 32: 'D16', 30: 'D15', 28: 'D14', 26: 'D13',
            24: 'D12', 22: 'D11', 20: 'D10', 18: 'D9', 16: 'D8', 14: 'D7',
            12: 'D6', 10: 'D5', 8: 'D4', 6: 'D3', 4: 'D2', 2: 'D1'
        };
        for (let n = 3; n < 50; n++) {
            const d = n < 5 ? 1 : n < 9 ? 2 : n < 17 ? 4 : n < 33 ? 8 : 16;
            if (!OFFICIAL_CHECKOUTS[n]) OFFICIAL_CHECKOUTS[n] = `${n - 2 * d} · D${d}`;
        }

        // Üblich sind hier drei Darts; sind nur noch zwei übrig, geht es über Bull
        const TWO_DART_CHECKOUTS = { 110: 'T20 · Bull', 107: 'T19 · Bull', 104: 'T18 · Bull', 101: 'T17 · Bull' };

        let state = loadState();
        let game = null;
        let undoStack = [];
        let numpadBuffer = '';
        let currentView = 'setup';
        let draggedPlayerIdx = null;
        let dragSnapshotPlayers = null;
        let activeLeagueFixtureId = null;
        let storageWarningShown = false;
        let modalReturnFocus = null;
        let pendingConfirmation = null;
        let modeChosen = false;
        // Geöffnete Kategorie: null zeigt die Übersicht
        let category = null;
        const CATEGORIES = { party: 'Party-Spiele', training: 'Trainings-Spiele' };
        const categoryOf = mode => document.querySelector(`[data-games] [data-mode="${mode}"]`)?.closest('[data-games]').dataset.games || null;
        let turnChangedAt = -1000;
        let lastSaved = null;
        let syncing = false;
        let rosterEdit = false;
        const X01 = ['301', '501', '701'];
        let wakeLock = null;
        let botTimer = null;
        let audio = null;
        let sounds = null;
        let profileName = null;
        let profileRange = 50;
        let profileMode = 'all';
        let profileMetric = 'a';
        let profileVariant = '';
        let profileRival = '';

        function clampKillerNumber(val, fallback = 1) {
            const n = Number(val);
            if (!Number.isFinite(n)) return fallback;
            return Math.min(20, Math.max(1, Math.round(n)));
        }

        function randomizeKillerNumbers(players = state.players) {
            const pool = Array.from({ length: 20 }, (_, i) => i + 1);
            for (let i = pool.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [pool[i], pool[j]] = [pool[j], pool[i]];
            }
            const next = {};
            players.forEach((name, idx) => {
                next[name] = idx < pool.length ? pool[idx] : ((idx % 20) + 1);
            });
            state.cfg.killerNumbers = next;
        }

