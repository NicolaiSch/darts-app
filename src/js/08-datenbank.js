        // ===== Gemeinsame Statistik (Firebase Firestore) =====
        // Zugangsdaten für Web-Apps sind öffentlich. Den Schutz übernehmen die Regeln in der Datenbank und der Gruppencode.
        const FIREBASE = { project: 'darts-by-nico', key: 'AIzaSyDWZ1H3FN9LbI81ES9-TE7oOsDwSV58tZg' };
        const FIRESTORE = `projects/${FIREBASE.project}/databases/(default)/documents`;
        const CLOUD_KEY = 'darts_by_nico_cloud';
        const SUM_FIELDS = ['matches', 'wins', 'tracked', 'legsWon', 'leagues', 'cups', 'bobGames', 'pts', 'darts', 't60', 't100', 't140', 't180', 'marks', 'turns', 'f9pts', 'f9darts', 'coTry', 'coHit'];
        const MAX_FIELDS = ['best', 'co', 'bobBest'];
        const MIN_FIELDS = ['bl301', 'bl501', 'bl701'];
        const fold = name => String(name).trim().replace(/\s+/g, ' ').normalize('NFC').toLocaleLowerCase('de');
        // Name in der Schreibweise, unter der die Statistik geführt wird
        const statsKey = (name, stats = state.stats || {}) => Object.hasOwn(stats, name) ? name : Object.keys(stats).find(n => fold(n) === fold(name)) || name;
        const isGuest = name => /^gast( \d+)?$|\(gast\)$/.test(fold(name));
        const guestName = name => /^gast( \d+)?$/.test(fold(name)) ? fold(name).replace('gast', GUEST_NAME) : name;
        const withoutStats = name => isGuest(name) || fold(name) === fold(BOT_NAME);
        const hasStats = a => Boolean(a && (num(a.matches) || num(a.darts) || num(a.bobGames) || a.dbl || Object.keys(a.modes || {}).length));
        const intKeys = (map, max) => Object.keys(map && typeof map === 'object' ? map : {}).filter(k => /^\d{1,3}$/.test(k) && Number(k) <= max);

        let cloudBusy = null;
        let cloudTimer = 0;
        let cloudPulledAt = 0;
        let cloudError = '';

        // Immer frisch lesen: Die App kann in zwei Fenstern offen sein
        function loadCloud() {
            try {
                const c = JSON.parse(localStorage.getItem(CLOUD_KEY));
                return c && typeof c.code === 'string' && c.base ? c : null;
            } catch { return null; }
        }

        function saveCloud(c) {
            try {
                if (c) localStorage.setItem(CLOUD_KEY, JSON.stringify(c));
                else localStorage.removeItem(CLOUD_KEY);
                return true;
            } catch { return false; }
        }

        // Aus fremden Daten nur bekannte Zahlenfelder übernehmen
        function cleanStat(raw) {
            const a = { matches: 0, wins: 0, freq: {} };
            if (!raw || typeof raw !== 'object') return a;
            [...SUM_FIELDS, ...MAX_FIELDS, ...MIN_FIELDS].forEach(k => { if (Number(raw[k])) a[k] = Number(raw[k]); });
            intKeys(raw.freq, 180).forEach(k => { a.freq[k] = num(raw.freq[k]); });
            const doubles = intKeys(raw.dbl, 25);
            if (doubles.length) a.dbl = Object.fromEntries(doubles.map(k => [k, [num((raw.dbl[k] || [])[0]), num((raw.dbl[k] || [])[1])]]));
            const drills = intKeys(raw.drill, 25);
            if (drills.length) a.drill = Object.fromEntries(drills.map(k => [k, Object.fromEntries(intKeys(raw.drill[k], 30).map(l => [l, num(raw.drill[k][l])]))]));
            if (raw.modes && typeof raw.modes === 'object') MODE_IDS.forEach(id => {
                const values = mergeValues({}, raw.modes[id]);
                if (Object.keys(values).length) (a.modes = a.modes || {})[id] = values;
            });
            Object.entries(raw.vs && typeof raw.vs === 'object' ? raw.vs : {}).filter(([key]) => validRival(key)).forEach(([key, v]) => {
                (a.vs = a.vs || {})[key] = [num((v || [])[0]), num((v || [])[1])];
            });
            if (Array.isArray(raw.hist)) a.hist = trimLegs(raw.hist.filter(leg => leg && typeof leg === 'object')
                .map(leg => ({ a: num(leg.a), d: num(leg.d), w: leg.w ? 1 : 0, t: num(leg.t), m: String(leg.m).slice(0, 12), ...(leg.f !== undefined ? { f: num(leg.f) } : {}), ...(leg.b !== undefined ? { b: num(leg.b) } : {}), ...(leg.s ? { s: 1 } : {}) })));
            return a;
        }

        const legKey = leg => [leg.t, leg.m, leg.a, leg.d, leg.w].join('|');

        // Was seit dem Stand „before“ dazugekommen ist
        function statChange(before, now) {
            const b = before || {}, d = {};
            SUM_FIELDS.forEach(k => { if (num(now[k]) !== num(b[k])) d[k] = num(now[k]) - num(b[k]); });
            MAX_FIELDS.forEach(k => { if (num(now[k]) > num(b[k])) d[k] = num(now[k]); });
            MIN_FIELDS.forEach(k => { if (num(now[k]) && (!num(b[k]) || num(now[k]) < num(b[k]))) d[k] = num(now[k]); });
            Object.keys({ ...b.freq, ...now.freq }).forEach(k => {
                const v = num((now.freq || {})[k]) - num((b.freq || {})[k]);
                if (v) (d.freq = d.freq || {})[k] = v;
            });
            Object.keys({ ...b.dbl, ...now.dbl }).forEach(k => {
                const x = (now.dbl || {})[k] || [0, 0], y = (b.dbl || {})[k] || [0, 0];
                if (x[0] !== y[0] || x[1] !== y[1]) (d.dbl = d.dbl || {})[k] = [x[0] - y[0], x[1] - y[1]];
            });
            Object.entries(now.drill || {}).forEach(([k, bests]) => Object.entries(bests).forEach(([limit, v]) => {
                const old = ((b.drill || {})[k] || {})[limit];
                if (old === undefined || v > old) ((d.drill = d.drill || {})[k] = d.drill[k] || {})[limit] = v;
            }));
            Object.entries(now.modes || {}).forEach(([id, values]) => {
                const old = (b.modes || {})[id] || {};
                Object.entries(values).forEach(([k, v]) => {
                    const best = k.startsWith('max') ? v > num(old[k]) : k.startsWith('min') ? v && (!num(old[k]) || v < old[k]) : null;
                    if (best === null ? num(v) !== num(old[k]) : best) ((d.modes = d.modes || {})[id] = d.modes[id] || {})[k] = best === null ? num(v) - num(old[k]) : v;
                });
            });
            Object.entries(now.vs || {}).forEach(([key, v]) => {
                if (!Array.isArray(v) || !validRival(key)) return;
                const old = (b.vs || {})[key] || [0, 0];
                if (v[0] !== old[0] || v[1] !== old[1]) (d.vs = d.vs || {})[key] = [v[0] - old[0], v[1] - old[1]];
            });
            const known = new Map();
            (b.hist || []).forEach(leg => known.set(legKey(leg), (known.get(legKey(leg)) || 0) + 1));
            const added = (now.hist || []).filter(leg => {
                const left = known.get(legKey(leg)) || 0;
                if (left) known.set(legKey(leg), left - 1);
                return !left;
            });
            if (added.length) d.hist = added;
            return d;
        }

        function addChange(stat, d) {
            const a = cleanStat(stat);
            SUM_FIELDS.forEach(k => { if (d[k]) a[k] = Math.max(0, num(a[k]) + d[k]); });
            MAX_FIELDS.forEach(k => { if (d[k]) a[k] = Math.max(num(a[k]), d[k]); });
            MIN_FIELDS.forEach(k => { if (d[k]) a[k] = a[k] ? Math.min(a[k], d[k]) : d[k]; });
            Object.entries(d.freq || {}).forEach(([k, v]) => { a.freq[k] = Math.max(0, num(a.freq[k]) + v); });
            Object.entries(d.dbl || {}).forEach(([k, v]) => {
                a.dbl = a.dbl || {};
                const old = a.dbl[k] || [0, 0];
                a.dbl[k] = [Math.max(0, old[0] + v[0]), Math.max(0, old[1] + v[1])];
            });
            Object.entries(d.modes || {}).forEach(([id, values]) => { a.modes = a.modes || {}; a.modes[id] = mergeValues(a.modes[id], values); });
            Object.entries(d.vs || {}).forEach(([key, v]) => {
                const old = (a.vs = a.vs || {})[key] || [0, 0];
                a.vs[key] = [Math.max(0, old[0] + v[0]), Math.max(0, old[1] + v[1])];
            });
            Object.entries(d.drill || {}).forEach(([k, bests]) => Object.entries(bests).forEach(([limit, v]) => {
                a.drill = a.drill || {};
                const own = a.drill[k] = a.drill[k] || {};
                own[limit] = own[limit] === undefined ? v : Math.max(own[limit], v);
            }));
            if (d.hist) a.hist = trimLegs([...(a.hist || []), ...d.hist].sort((x, y) => x.t - y.t));
            return a;
        }

        // Änderungen je Spieler; ein neuer Name zählt auch ohne Würfe als Änderung
        function pendingChanges(base) {
            const changes = {};
            Object.entries(state.stats || {}).forEach(([name, stat]) => {
                if (withoutStats(name)) return;
                const old = base[statsKey(name, base)];
                const d = statChange(old, stat);
                if (!old || Object.keys(d).length) changes[name] = d;
            });
            return Object.keys(changes).length ? changes : null;
        }

        function withChanges(stats, changes) {
            const result = { ...stats };
            Object.entries(changes || {}).forEach(([name, d]) => {
                const key = statsKey(name, result);
                result[key] = addChange(result[key], d);
            });
            return result;
        }

        // ----- Verbindung zur Datenbank -----
        async function cloudCall(path, body) {
            const abort = new AbortController();
            const timer = setTimeout(() => abort.abort(), 12000);
            try {
                const response = await fetch(`https://firestore.googleapis.com/v1/${path}${path.includes('?') ? '&' : '?'}key=${FIREBASE.key}`, {
                    cache: 'no-store',
                    signal: abort.signal,
                    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
                });
                let json = {};
                try { json = await response.json(); } catch { /* leere Antwort */ }
                return { ok: response.ok, status: response.status, json, text: String((json.error || (json[0] || {}).error || {}).message || '') };
            } finally {
                clearTimeout(timer);
            }
        }

        function cloudProblem(r) {
            if (r.status === 404 && /database.*does not exist/i.test(r.text)) return 'Die Datenbank ist noch nicht angelegt (Schritt 2 der Anleitung).';
            if (r.status === 404) return 'Diesen Gruppencode gibt es nicht. Prüfe die Schreibweise.';
            if (r.status === 403 && /disabled|not been used/i.test(r.text)) return 'Die Datenbank ist noch nicht angelegt (Schritt 2 der Anleitung).';
            if (r.status === 403) return 'Kein Zugriff. Prüfe den Gruppencode und die Regeln in Firebase (Schritt 3 der Anleitung).';
            if (r.status === 429) return 'Das Tageslimit von Firebase ist erreicht. Morgen geht es automatisch weiter.';
            return `Die Datenbank antwortet nicht richtig (Fehler ${r.status}).`;
        }

        const groupPath = code => `${FIRESTORE}/gruppen/${code}`;
        // Gleicher Name ergibt immer dieselbe Kennung, so gibt es jede Person nur einmal
        const playerPath = (code, name) => `${groupPath(code)}/spieler/p_${encodeURIComponent(fold(name)).replace(/[^A-Za-z0-9]/g, c => c === '%' ? '-' : `_${c.charCodeAt(0).toString(16)}`)}`;
        const playerDoc = (path, name, stat) => ({ name: path, fields: { name: { stringValue: name }, daten: { stringValue: JSON.stringify(stat) } } });
        function readPlayer(doc) {
            const name = String(doc.fields?.name?.stringValue || '').trim();
            let stat = null;
            try { stat = JSON.parse(doc.fields?.daten?.stringValue || '{}'); } catch { /* beschädigter Eintrag zählt als leer */ }
            return { name, stat: cleanStat(stat) };
        }

        // Schreibt genau einmal: Ein Ergebnis mit derselben Nummer nimmt die Datenbank kein zweites Mal an
        async function pushChanges(code, { id, changes }) {
            const receipt = `${groupPath(code)}/ergebnisse/${id}`;
            const paths = Object.fromEntries(Object.keys(changes).map(name => [name, playerPath(code, name)]));
            for (let attempt = 0; attempt < 6; attempt++) {
                const got = await cloudCall(`${FIRESTORE}:batchGet`, { documents: [receipt, ...Object.values(paths)] });
                if (!got.ok || !Array.isArray(got.json)) return cloudProblem(got);
                const found = Object.fromEntries(got.json.filter(x => x.found).map(x => [x.found.name, x.found]));
                if (found[receipt]) return '';
                const writes = [{ update: { name: receipt, fields: { zeit: { timestampValue: new Date().toISOString() }, spieler: { stringValue: Object.keys(changes).join(', ') } } }, currentDocument: { exists: false } }];
                Object.entries(paths).forEach(([name, path]) => {
                    const doc = found[path];
                    const old = doc ? readPlayer(doc) : { name, stat: null };
                    writes.push({ update: playerDoc(path, old.name || name, addChange(old.stat, changes[name])), currentDocument: doc ? { updateTime: doc.updateTime } : { exists: false } });
                });
                const done = await cloudCall(`${FIRESTORE}:commit`, { writes });
                if (done.ok) return '';
                // Ein anderes Handy war schneller: neu lesen und noch einmal
                if (![400, 409].includes(done.status)) return cloudProblem(done);
                await new Promise(resolve => setTimeout(resolve, 150 + Math.random() * 400 * (attempt + 1)));
            }
            return 'Gerade schreiben mehrere Handys gleichzeitig. Es geht gleich weiter.';
        }

        async function listPlayers(code) {
            const docs = [];
            let token = '';
            do {
                const r = await cloudCall(`${groupPath(code)}/spieler?pageSize=300${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`);
                if (!r.ok) return { problem: cloudProblem(r) };
                docs.push(...(r.json.documents || []));
                token = r.json.nextPageToken || '';
            } while (token);
            return { docs };
        }

        // „Zurück“ im Doppel-Training nimmt gebuchte Treffer wieder heraus: erst danach abgleichen
        const cloudMustWait = () => currentView === 'training' && Boolean(state.training);

        function syncStats(force = false) {
            if (cloudBusy) {
                cloudBusy.again = true;
                return cloudBusy.promise;
            }
            const run = { again: false };
            cloudBusy = run;
            run.promise = (async () => {
                try {
                    do {
                        run.again = false;
                        // Bei zwei offenen Fenstern gleicht immer nur eines ab
                        cloudError = navigator.locks ? await navigator.locks.request(CLOUD_KEY, () => syncAll(force)) : await syncAll(force);
                    } while (run.again && !cloudError);
                } catch {
                    cloudError = 'offline';
                }
                cloudBusy = null;
                renderCloud();
                clearTimeout(cloudTimer);
                if (cloudError && loadCloud() && navigator.onLine !== false) cloudTimer = setTimeout(() => syncStats(), 30000);
                return !cloudError;
            })();
            renderCloud();
            return run.promise;
        }

        // Erst die Statistik, dann die gespeicherten Matches
        const syncAll = async force => await syncOnce(force) || await syncMatches(force);

        async function syncOnce(force) {
            let c = loadCloud();
            if (!c || cloudMustWait() || document.visibilityState !== 'visible') return '';
            const code = c.code;
            for (let i = 0; i < 5; i++) {
                if (!c.inflight) {
                    syncWindows();
                    const changes = pendingChanges(c.base);
                    if (!changes) break;
                    // Erst mit Nummer merken, dann senden: So zählt es auch nach einem Abbruch nur einmal
                    c.inflight = { id: `${Date.now().toString(36)}${Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join('')}`, changes };
                    c.base = withChanges(c.base, changes);
                    if (!saveCloud(c)) return 'Der Speicher auf diesem Handy ist voll.';
                }
                const sent = c.inflight.id;
                const problem = await pushChanges(code, c.inflight);
                if (problem) return problem;
                c = loadCloud();
                if (!c || c.code !== code) return '';
                if (c.inflight && c.inflight.id === sent) {
                    c.inflight = null;
                    saveCloud(c);
                }
                force = true;
            }
            if (!force && Date.now() - cloudPulledAt < 5000) return '';
            const { docs, problem } = await listPlayers(code);
            if (problem) return problem;
            c = loadCloud();
            if (!c || c.code !== code || c.inflight || cloudMustWait()) return '';
            syncWindows();
            const shared = {};
            docs.map(readPlayer).forEach(({ name, stat }) => { if (name && !withoutStats(name)) shared[name] = stat; });
            const own = pendingChanges(c.base);
            const before = { base: Object.keys(c.base), text: JSON.stringify([state.stats, state.roster, state.players]) };
            state.stats = withChanges(shared, own);
            c.base = shared;
            c.at = Date.now();
            adoptNames(c, Object.keys(shared), before.base);
            saveCloud(c);
            cloudPulledAt = Date.now();
            if (JSON.stringify([state.stats, state.roster, state.players]) !== before.text) {
                saveState();
                matchesPulledAt = 0;
                refreshShared();
            }
            return c.purge ? purgeRemoved(code, docs) : '';
        }

        // Entfernte Profile auch aus der Datenbank nehmen. Nach diesem Tag neu angelegte Spieler bleiben unberührt.
        async function purgeRemoved(code, docs) {
            const writes = docs.filter(doc => REMOVED.names.includes(fold(readPlayer(doc).name)) && String(doc.createTime) < REMOVED.before)
                .map(doc => ({ delete: doc.name, currentDocument: { updateTime: doc.updateTime } }));
            if (writes.length) {
                const done = await cloudCall(`${FIRESTORE}:commit`, { writes });
                if (!done.ok) return cloudProblem(done);
            }
            const c = loadCloud();
            if (!c || c.code !== code) return '';
            delete c.purge;
            saveCloud(c);
            return syncOnce(true);
        }

        // Spieler von anderen Handys erscheinen auch hier. Hier gelöschte kommen nicht von selbst zurück.
        function adoptNames(c, names, before) {
            const here = new Set(names.map(fold));
            // Auf einem anderen Handy entfernt (nur ohne Spiele möglich): auch hier aus der Auswahl nehmen
            const gone = new Set(before.map(fold).filter(n => !here.has(n) && !state.players.some(p => fold(p) === n)));
            state.roster = state.roster.filter(n => !gone.has(fold(n)));
            c.seen = c.seen.filter(n => here.has(n) || state.roster.some(r => fold(r) === n));
            const quiet = !game && !state.cfg.leagueEnabled && !state.cfg.koEnabled && !leagueHasResults();
            names.forEach(name => {
                const same = n => n !== name && fold(n) === fold(name);
                if (quiet && [...state.roster, ...state.players].some(same)) {
                    const rename = list => [...new Set(list.map(n => same(n) ? name : n))];
                    state.roster = rename(state.roster);
                    state.players = rename(state.players);
                    ['starts', 'killerNumbers'].forEach(key => Object.keys(state.cfg[key] || {}).filter(same).forEach(old => {
                        state.cfg[key][name] = state.cfg[key][old];
                        delete state.cfg[key][old];
                    }));
                }
                if (c.seen.includes(fold(name))) return;
                c.seen.push(fold(name));
                if (!state.roster.some(n => fold(n) === fold(name))) state.roster.push(name);
            });
        }

        function refreshShared() {
            if (currentView === 'setup' && !(document.activeElement && document.activeElement.closest('#cfg-settings, #player-list'))) {
                renderSetup();
                renderStats();
            }
            if (currentView === 'profile') renderProfile();
            if (currentView === 'training' && !state.training) renderTraining();
        }

        function cloudSoon() {
            if (!loadCloud()) return;
            clearTimeout(cloudTimer);
            cloudTimer = setTimeout(() => syncStats(), 300);
        }

        async function connectCloud(input) {
            const code = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (code.length < 10) return 'Der Gruppencode hat mindestens 10 Zeichen.';
            let r;
            try { r = await cloudCall(groupPath(code)); } catch { return 'Keine Verbindung zum Internet. Versuche es später noch einmal.'; }
            if (!r.ok) return cloudProblem(r);
            const old = state.stats || {};
            // Eigene Spieler mitbringen, die Beispielnamen nur, wenn sie schon gespielt haben
            const names = [...state.roster, ...state.players].filter(name => !withoutStats(name) && (!DEFAULT_ROSTER.includes(name) || hasStats(old[statsKey(name)])));
            if (!saveCloud({ code, base: {}, inflight: null, seen: [...new Set([...state.roster, ...state.players].map(fold))], local: old, at: 0 })) return 'Der Speicher auf diesem Handy ist voll.';
            state.stats = {};
            names.forEach(name => statsFor(name));
            saveState();
            await loadMatches();
            refreshShared();
            await syncStats(true);
            return '';
        }

        function disconnectCloud() {
            const c = loadCloud();
            if (!c) return;
            clearTimeout(cloudTimer);
            state.stats = cleanStats(c.local);
            dropMatches(c.code);
            saveCloud(null);
            loadMatches();
            cloudError = '';
            saveState();
            refreshShared();
            showToast('Verbindung getrennt. Du siehst wieder die Statistik von diesem Handy.');
        }

        // Zurücksetzen und Entfernen gilt für alle Handys und braucht deshalb Internet
        async function rewriteShared(match, change) {
            try {
                if (!await syncStats(true)) throw new Error();
                const { code } = loadCloud();
                for (let attempt = 0; attempt < 5; attempt++) {
                    const { docs, problem } = await listPlayers(code);
                    if (problem) throw new Error();
                    const writes = docs.map(doc => ({ doc, ...readPlayer(doc) })).filter(x => match(x.name)).map(({ doc, name, stat }) => {
                        const next = change(stat);
                        return { ...(next ? { update: playerDoc(doc.name, name, next) } : { delete: doc.name }), currentDocument: { updateTime: doc.updateTime } };
                    });
                    if (!writes.length) break;
                    const done = await cloudCall(`${FIRESTORE}:commit`, { writes });
                    if (done.ok) break;
                    if (![400, 409].includes(done.status) || attempt === 4) throw new Error();
                }
                await syncStats(true);
                return true;
            } catch {
                showToast('Das hat nicht geklappt. Dafür brauchst du eine Internetverbindung.', true);
                return false;
            }
        }

        function renderCloud(message = '') {
            const c = loadCloud();
            document.getElementById('cloud-off').classList.toggle('hidden', Boolean(c));
            document.getElementById('cloud-on').classList.toggle('hidden', !c);
            const status = document.getElementById('cloud-status');
            const waiting = c && Boolean(c.inflight || pendingChanges(c.base) || matchesWaiting());
            const at = c && c.at ? new Date(c.at).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
            status.textContent = message || (!c ? '' : cloudBusy ? 'Wird abgeglichen …'
                : cloudError ? `${cloudError === 'offline' ? 'Gerade keine Verbindung.' : cloudError}${waiting ? ' Neue Ergebnisse sind gespeichert und werden nachgereicht.' : ''}`
                : waiting ? 'Neue Ergebnisse werden gleich übertragen.' : `Verbunden. Zuletzt abgeglichen: ${at || 'noch nie'}.`);
            document.getElementById('cloud-code').textContent = c ? c.code : '';
        }

        function setupCloud(settings) {
            // Dieselbe Eingabe gibt es in den Einstellungen und in der Abfrage beim Öffnen
            const wire = (buttonId, inputId, tell, done) => {
                const button = document.getElementById(buttonId);
                const input = document.getElementById(inputId);
                const connect = async () => {
                    if (button.disabled) return;
                    button.disabled = true;
                    tell('Wird verbunden …');
                    const problem = await connectCloud(input.value);
                    button.disabled = false;
                    if (!problem) input.value = '';
                    tell(problem);
                    if (!problem) done();
                };
                button.addEventListener('click', connect);
                input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); connect(); } });
            };
            wire('cloud-connect-btn', 'cloud-input', renderCloud, () => {});
            const ask = document.getElementById('code-dialog');
            const askStatus = document.getElementById('code-status');
            wire('code-connect-btn', 'code-input', text => { askStatus.textContent = text; }, () => {
                ask.close();
                showToast(cloudError ? 'Der Code ist gespeichert. Abgeglichen wird, sobald die Verbindung steht.' : 'Verbunden. Du siehst jetzt die gemeinsame Statistik.');
            });
            document.getElementById('code-skip-btn').addEventListener('click', () => ask.close());
            document.getElementById('cloud-sync-btn').addEventListener('click', () => syncStats(true));
            document.getElementById('cloud-leave-btn').addEventListener('click', () => {
                settings.close();
                const c = loadCloud();
                const waiting = c && (c.inflight || pendingChanges(c.base) || matchesWaiting());
                requestConfirmation('Verbindung trennen?', `Dieses Handy zeigt dann wieder seine eigene Statistik. Die gemeinsame bleibt für die anderen erhalten.${waiting ? ' Achtung: Noch nicht übertragene Ergebnisse gehen verloren.' : ''}`, 'Trennen', disconnectCloud);
            });
            // In Auswahl und Profil regelmäßig nachsehen, damit neue Spieler anderer Handys von selbst erscheinen.
            // Nach 5 Minuten ohne Berührung ruht das, um Akku und Tageslimit zu schonen.
            let touchedAt = Date.now();
            ['pointerdown', 'keydown'].forEach(type => document.addEventListener(type, () => {
                const rested = Date.now() - touchedAt > 300000;
                touchedAt = Date.now();
                if (rested) cloudSoon();
            }, true));
            setInterval(() => {
                if (document.visibilityState === 'visible' && navigator.onLine !== false && ['setup', 'profile'].includes(currentView)
                    && Date.now() - touchedAt < 300000 && !cloudBusy && !cloudError && loadCloud()) syncStats();
            }, 10000);
            window.addEventListener('online', () => syncStats(true));
            document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cloudSoon(); });
            renderCloud();
            cloudSoon();
            askForCode(ask);
        }

        // Beim Öffnen nach dem Gruppencode fragen, solange keiner hinterlegt ist. Ein laufendes Match geht vor.
        function askForCode(ask) {
            try {
                if (loadCloud() || game || sessionStorage.getItem('darts_code_asked')) return;
            } catch { return; }
            const timer = setInterval(() => {
                if (document.getElementById('start-scene')) return;
                clearInterval(timer);
                if (loadCloud() || game || document.querySelector('dialog[open]')) return;
                sessionStorage.setItem('darts_code_asked', '1');
                ask.showModal();
            }, 100);
        }

