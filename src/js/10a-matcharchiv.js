
        // ===== Gespeicherte Matches =====
        // Ein Match ist nur die Liste seiner Aufnahmen. Punktestände, Sieger und Durchschnitte rechnet 10b daraus nach.
        // { v, id, e: Ende, dur: Sekunden, g: Spiel, c: Regeln, p: [Namen], k: Liga oder Turnier, l: [Legs] }
        // Leg: { s: Platz des Beginners, v: Aufnahmen, w: Platz des Siegers (nicht bei X01), t: Chaos-Aufgaben }
        // Aufnahme: [Platz, …]. X01: [Platz, Punkte, Darts falls nicht 3], überworfen als negative Zahl, einzeln eingegebene Pfeile als „T20“.

        // ----- Mitschreiben während des Matches -----
        const LONG_BREAK = 10 * 60000;
        const newMatchId = () => `${Date.now().toString(36)}-${Array.from(crypto.getRandomValues(new Uint8Array(6)), n => (n % 36).toString(36)).join('')}`;
        const newMatchLog = () => ({ id: newMatchId(), startedAt: Date.now(), lastAt: Date.now(), log: [{ s: 0 }] });
        const dartCode = label => label === '25' ? 'S25' : label === 'Bull' ? 'D25' : label;
        const BULL_KEYS = Object.keys(BULL_HITS);

        // Nach einer langen Pause sagt die Zeit nichts mehr über die Spieldauer
        function logTime() {
            const now = Date.now();
            if (!(now >= game.lastAt && now - game.lastAt <= LONG_BREAK)) game.paused = true;
            game.lastAt = now;
        }

        function logVisit(codes) {
            if (!game.log) return;
            logTime();
            game.log.push([game.activeIdx, ...codes]);
        }

        // Alle Spiele außer X01: geworfene Pfeile stehen in game.turnDarts
        const TURN_CODE = {
            elim: d => d.c || dartCode(d.label),
            cricket: d => `${'SDT'[d.pts - 1]}${d.label.startsWith('Bull') ? 25 : parseInt(d.label, 10)}`,
            shanghai: d => parseInt(d.label, 10) || 0,
            killer: d => d.c,
            catch40: d => parseInt(d.label, 10) || 0,
            bulljagd: d => BULL_KEYS.findIndex(k => BULL_HITS[k].short === d.label)
        };
        function logTurn(always = false) {
            if (!game.log || isX01Mode() || game.turnLogged || !(always || game.turnDarts.length)) return;
            logVisit(game.turnDarts.flatMap(TURN_CODE[game.cfg.mode] || (d => d.pts)));
            game.turnLogged = true;
        }

        function logLegStart() {
            game.turnLogged = false;
            game.log?.push({ s: game.legStarter || 0 });
        }

        const logLegEnd = winnerIdx => game.log?.push({ w: winnerIdx, ...(game.cfg.mode === 'chaos' ? { t: game.chaosTasks } : {}) });

        // Nur was vom Üblichen abweicht oder zum Nachrechnen nötig ist
        function matchRules(cfg) {
            const rules = { sets: cfg.setsToWin, legs: cfg.legsPerSet };
            const mode = cfg.mode;
            if (X01.includes(mode)) {
                rules.out = cfg.x01Out === 'double' ? 'double' : 'single';
                if (cfg.x01In === 'double') rules.in = 'double';
                if (game.players.some(p => p.start !== Number(mode))) rules.starts = game.players.map(p => p.start);
                if (game.players.some(p => p.bot)) rules.bot = game.players.find(p => p.bot).bot;
            }
            if (mode === 'cricket') Object.assign(rules, { marks: Number(cfg.cricketMarks) || 3, fields: cricketFields(cfg) });
            if (mode === 'bulljagd') rules.target = bullTarget();
            if (mode === 'chaos') rules.rounds = cfg.chaosRounds;
            if (mode === 'challenger') rules.limit = challengerLimit();
            if (mode === 'killer') rules.nums = game.players.map(p => p.killerNum);
            return rules;
        }

        // Aus dem Mitschrieb werden Legs; abgebrochene fallen weg
        function loggedLegs() {
            const legs = [];
            let leg = null;
            game.log.forEach(x => {
                if (Array.isArray(x)) leg?.v.push(x);
                else if (x.s !== undefined) leg = { ...(x.s ? { s: x.s } : {}), v: [] };
                else if (x.w !== undefined && leg) {
                    if (!isX01Mode()) leg.w = x.w;
                    if (x.t) leg.t = x.t.slice(0, Math.max(...game.players.map((_, i) => leg.v.filter(v => v[0] === i).length)));
                    legs.push(leg);
                    leg = null;
                }
            });
            return legs;
        }

        // Gäste bleiben auf diesem Handy: im Match stehen sie nur als „Gast“, „Gast 2“ …
        function keepMatch() {
            if (!game.log || game.players.every(p => p.bot || withoutStats(p.name))) return;
            let guests = 0;
            const names = game.players.map(p => !isGuest(p.name) ? statsKey(p.name) : ++guests > 1 ? `${GUEST_NAME} ${guests}` : GUEST_NAME);
            const seconds = Math.round((game.endedAt - game.startedAt) / 1000);
            const m = {
                v: 1, id: game.id, e: game.endedAt, ...(!game.paused && seconds > 0 ? { dur: seconds } : {}), g: game.cfg.mode,
                c: matchRules(game.cfg), p: names, ...(game.ko ? { k: 'ko' } : game.cfg.leagueEnabled ? { k: 'liga' } : {}), l: loggedLegs()
            };
            // Liegt bis zum Ablegen im Archiv zusammen mit der Statistik im Spielstand, so geht beim Schließen nichts verloren
            state.unsaved = [...(state.unsaved || []), { scope: matchScope(), m }];
        }

        // Aus Datenbank und Sicherung nur übernehmen, was sich sicher nachrechnen lässt
        function cleanMatch(raw) {
            try {
                if (!raw || typeof raw !== 'object' || raw.v !== 1 || !/^[a-z0-9]{6,12}-[a-z0-9]{4,12}$/.test(raw.id)) return null;
                if (!Number.isFinite(raw.e) || raw.e < 1e12 || raw.e > 1e14 || !(X01.includes(raw.g) || MODE_IDS.includes(raw.g) && raw.g !== 'x01')) return null;
                const names = raw.p, seat = i => Number.isInteger(i) && i >= 0 && i < names.length;
                if (!Array.isArray(names) || !names.length || names.length > 64 || !names.every(n => typeof n === 'string' && n.trim() && n.length <= 80)) return null;
                const c = raw.c || {}, small = v => Number.isInteger(v) && v >= 0 && v <= 1001;
                const rules = { sets: clampCount(c.sets), legs: clampCount(c.legs) };
                if (X01.includes(raw.g)) rules.out = c.out === 'double' ? 'double' : 'single';
                if (c.in === 'double') rules.in = 'double';
                ['bot', 'marks', 'target', 'rounds', 'limit'].forEach(k => { if (small(c[k])) rules[k] = c[k]; });
                ['starts', 'nums', 'fields'].forEach(k => { if (Array.isArray(c[k]) && c[k].every(small) && c[k].length === (k === 'fields' ? 7 : names.length)) rules[k] = [...c[k]]; });
                const code = v => Number.isInteger(v) && Math.abs(v) <= 1001 || typeof v === 'string' && /^([SDT]\d{1,2}|[asm])$/.test(v);
                if (!Array.isArray(raw.l) || !raw.l.length || raw.l.length > 900) return null;
                const legs = raw.l.map(leg => {
                    if (!Array.isArray(leg.v) || !leg.v.every(v => Array.isArray(v) && v.length <= 4 && seat(v[0]) && v.slice(1).every(code))) throw new Error();
                    if (leg.s !== undefined && !seat(leg.s) || leg.w !== undefined && !seat(leg.w)) throw new Error();
                    return { ...(leg.s ? { s: leg.s } : {}), v: leg.v, ...(leg.w !== undefined ? { w: leg.w } : {}), ...(Array.isArray(leg.t) ? { t: leg.t.filter(t => CHAOS_TASKS[t]) } : {}) };
                });
                const m = { v: 1, id: raw.id, e: raw.e, ...(Number.isInteger(raw.dur) && raw.dur > 0 ? { dur: raw.dur } : {}), g: raw.g, c: rules, p: names.map(n => n.trim()), ...(['ko', 'liga'].includes(raw.k) ? { k: raw.k } : {}), l: legs };
                return replayMatch(m).winner === null ? null : m;
            } catch { return null; }
        }

        // ----- Archiv auf diesem Gerät (IndexedDB) -----
        // Jedes Match liegt unter seiner Nummer, deshalb gibt es keines doppelt. Die gemeinsamen Matches sind von den eigenen getrennt, wie die Statistik.
        let archive = null;
        let matches = new Map();
        let loadedScope = null;
        let matchesPulledAt = 0;
        const matchScope = () => loadCloud()?.code || '';
        const scopeRange = scope => IDBKeyRange.bound([scope], [scope, []]);

        function openArchive() {
            return archive = archive || new Promise((resolve, reject) => {
                const request = indexedDB.open('darts_by_nico_matches', 1);
                request.onupgradeneeded = () => {
                    request.result.createObjectStore('matches', { keyPath: ['scope', 'id'] });
                    request.result.createObjectStore('meta', { keyPath: 'scope' });
                };
                request.onsuccess = () => {
                    request.result.onversionchange = () => { request.result.close(); archive = null; };
                    request.result.onclose = () => { archive = null; };
                    resolve(request.result);
                };
                request.onerror = () => reject(request.error);
            }).catch(error => { archive = null; throw error; });
        }

        // work bekommt beide Ablagen; das Ergebnis gilt erst, wenn alles sicher geschrieben ist
        async function inArchive(mode, work) {
            const db = await openArchive();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(['matches', 'meta'], mode);
                const out = {};
                work(tx.objectStore('matches'), tx.objectStore('meta'), out);
                tx.oncomplete = () => resolve(out);
                tx.onerror = tx.onabort = () => reject(tx.error);
            });
        }

        const allMatches = () => {
            const scope = matchScope();
            const list = new Map(loadedScope === scope ? [...matches].map(([id, rec]) => [id, rec.m]) : []);
            (state.unsaved || []).filter(x => x.scope === scope && !list.has(x.m.id)).forEach(x => list.set(x.m.id, x.m));
            return [...list.values()].sort((a, b) => a.e - b.e);
        };
        const matchesWaiting = () => (state.unsaved || []).some(x => x.scope) || [...matches.values()].some(rec => rec.scope && !rec.up);

        async function loadMatches() {
            await flushMatches();
            const scope = matchScope();
            try {
                const got = await inArchive('readonly', (store, meta, out) => { store.getAll(scopeRange(scope)).onsuccess = e => { out.list = e.target.result; }; });
                if (scope !== matchScope()) return;
                const before = loadedScope === scope ? matches.size : -1;
                matches = new Map(got.list.map(rec => [rec.id, rec]));
                loadedScope = scope;
                if (before !== matches.size && currentView === 'profile') renderProfile();
            } catch (error) {
                console.warn('Gespeicherte Matches sind gerade nicht lesbar.', error);
            }
        }

        let flushing = null;
        // Neue Matches aus dem Spielstand ins Archiv legen. Klappt das nicht, bleiben sie im Spielstand.
        function flushMatches() {
            return flushing = (flushing || Promise.resolve()).then(async () => {
                const list = state.unsaved || [];
                if (!list.length) return;
                try {
                    const fresh = [];
                    await inArchive('readwrite', store => list.forEach(({ scope, m }) => {
                        store.get([scope, m.id]).onsuccess = e => {
                            const rec = e.target.result || { scope, id: m.id, up: 0, m };
                            if (!e.target.result) store.put(rec);
                            fresh.push(rec);
                        };
                    }));
                    fresh.filter(rec => rec.scope === loadedScope).forEach(rec => matches.set(rec.id, rec));
                    const done = new Set(list.map(x => `${x.scope}|${x.m.id}`));
                    state.unsaved = (state.unsaved || []).filter(x => !done.has(`${x.scope}|${x.m.id}`));
                    saveState();
                    cloudSoon();
                } catch (error) {
                    console.warn('Match bleibt vorerst im Spielstand.', error);
                }
            });
        }

        function dropMatches(scope) {
            state.unsaved = (state.unsaved || []).filter(x => x.scope !== scope);
            if (loadedScope === scope) matches = new Map();
            return inArchive('readwrite', (store, meta) => { store.delete(scopeRange(scope)); meta.delete(scope); }).catch(() => {});
        }

        // ----- Abgleich mit der Datenbank -----
        // Matches liegen neben den Ergebnis-Nummern in „ergebnisse“: Dort lässt die Datenbank nur Anlegen zu, kein Ändern.
        // „hochgeladen“ setzt der Server. Jedes Handy holt damit nur, was seit dem letzten Mal dazukam.
        const matchPath = (code, id) => `${groupPath(code)}/ergebnisse/m_${id}`;
        const STAMP = [{ fieldPath: 'hochgeladen', setToServerValue: 'REQUEST_TIME' }];

        async function pushMatches(code) {
            const { list } = await inArchive('readonly', (store, meta, out) => { store.getAll(scopeRange(code)).onsuccess = e => { out.list = e.target.result.filter(rec => !rec.up); }; });
            for (let i = 0; i < list.length; i += 20) {
                let part = list.slice(i, i + 20);
                // Über 900 KB nimmt die Datenbank nicht an, so ein Match bleibt auf diesem Handy
                const body = new Map(part.map(rec => [rec.id, JSON.stringify(rec.m)]));
                part = part.filter(rec => body.get(rec.id).length < 900000);
                for (let attempt = 0; part.length; attempt++) {
                    const done = await cloudCall(`${FIRESTORE}:commit`, { writes: part.map(rec => ({
                        update: { name: matchPath(code, rec.id), fields: { daten: { stringValue: body.get(rec.id) }, spieler: { stringValue: rec.m.p.join(', ') } } },
                        updateTransforms: STAMP, currentDocument: { exists: false }
                    })) });
                    if (done.ok) break;
                    // Schon da, etwa weil beim letzten Mal nur die Antwort verloren ging: nur den Rest senden
                    const got = attempt < 3 && [400, 403, 409].includes(done.status) && await cloudCall(`${FIRESTORE}:batchGet`, { documents: part.map(rec => matchPath(code, rec.id)), mask: { fieldPaths: ['spieler'] } });
                    const there = new Set(got && got.ok && Array.isArray(got.json) ? got.json.filter(x => x.found).map(x => x.found.name) : []);
                    if (!there.size) return cloudProblem(done);
                    part = part.filter(rec => !there.has(matchPath(code, rec.id)));
                }
                await inArchive('readwrite', store => list.slice(i, i + 20).forEach(rec => { rec.up = 1; store.put(rec); }));
                list.slice(i, i + 20).forEach(rec => { if (loadedScope === code) matches.set(rec.id, rec); });
            }
            return '';
        }

        const uploadedQuery = (from, extra) => ({ structuredQuery: {
            from: [{ collectionId: 'ergebnisse' }],
            where: { fieldFilter: { field: { fieldPath: 'hochgeladen' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: from } } },
            orderBy: [{ field: { fieldPath: 'hochgeladen' }, direction: 'ASCENDING' }, { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
            limit: 200, ...extra
        } });

        async function uploadedSince(code, from, extra = {}) {
            const docs = [];
            for (;;) {
                const last = docs[docs.length - 1];
                const r = await cloudCall(`${groupPath(code)}:runQuery`, uploadedQuery(from, { ...extra, ...(last ? { startAt: { values: [last.fields.hochgeladen, { referenceValue: last.name }], before: false } } : {}) }));
                if (!r.ok || !Array.isArray(r.json)) return { problem: cloudProblem(r) };
                const page = r.json.filter(x => x.document).map(x => x.document);
                docs.push(...page);
                if (page.length < 200) return { docs };
            }
        }

        async function syncMatches(force) {
            const c = loadCloud();
            if (!c || document.visibilityState !== 'visible') return '';
            const code = c.code;
            await flushMatches();
            if (loadedScope !== code) await loadMatches();
            // Ohne Archiv bleibt alles wie es ist, die Statistik läuft trotzdem
            if (loadedScope !== code) return '';
            const problem = await pushMatches(code);
            if (problem) return problem;
            if (!force && Date.now() - matchesPulledAt < (currentView === 'profile' ? 30000 : 180000)) return '';
            const { mark } = await inArchive('readonly', (store, meta, out) => { meta.get(code).onsuccess = e => { out.mark = e.target.result; }; });
            // Zwei Minuten überlappen, falls ein anderes Handy gerade gleichzeitig geschrieben hat
            const from = new Date(Math.max(0, Date.parse(mark?.seen || 0) - 120000)).toISOString();
            const { docs, problem: trouble } = await uploadedSince(code, from);
            if (trouble) return trouble;
            if (loadCloud()?.code !== code) return '';
            matchesPulledAt = Date.now();
            let changed = false;
            let fresh = new Map();
            let wiped = false;
            docs.forEach(doc => {
                if (doc.fields.zurueckgesetzt) {
                    fresh = new Map();
                    wiped = true;
                    return;
                }
                let m = null;
                try { m = cleanMatch(JSON.parse(doc.fields.daten.stringValue)); } catch { /* beschädigter Eintrag */ }
                if (m && doc.name.endsWith(`/m_${m.id}`)) fresh.set(m.id, { scope: code, id: m.id, up: 1, m });
            });
            // Für alle zurückgesetzt: Übertragene Matches gehen, noch nicht übertragene bleiben
            const gone = wiped ? [...matches.values()].filter(rec => rec.up && !fresh.has(rec.id)) : [];
            const added = [...fresh.values()].filter(rec => !matches.get(rec.id)?.up);
            changed = gone.length + added.length > 0;
            const seen = docs.length ? docs[docs.length - 1].fields.hochgeladen.timestampValue : mark?.seen;
            if (changed || seen !== mark?.seen) await inArchive('readwrite', (store, meta) => {
                gone.forEach(rec => store.delete([code, rec.id]));
                added.forEach(rec => store.put(rec));
                meta.put({ scope: code, seen });
            });
            if (!changed || loadedScope !== code) return '';
            gone.forEach(rec => matches.delete(rec.id));
            added.forEach(rec => matches.set(rec.id, rec));
            refreshShared();
            return '';
        }

        // Für alle Handys: Eine Marke sagt den anderen, dass alle Matches davor nicht mehr gelten
        async function resetSharedMatches() {
            try {
                const { code } = loadCloud();
                const mark = await cloudCall(`${FIRESTORE}:commit`, { writes: [{
                    update: { name: `${groupPath(code)}/ergebnisse/reset_${newMatchId()}`, fields: { zurueckgesetzt: { booleanValue: true } } },
                    updateTransforms: STAMP, currentDocument: { exists: false }
                }] });
                if (!mark.ok) throw new Error();
                const { docs, problem } = await uploadedSince(code, new Date(0).toISOString(), { select: { fields: [{ fieldPath: 'hochgeladen' }, { fieldPath: 'zurueckgesetzt' }] } });
                if (problem) throw new Error();
                const last = docs.findLastIndex(doc => doc.fields.zurueckgesetzt);
                const old = docs.slice(0, Math.max(0, last));
                for (let i = 0; i < old.length; i += 300) {
                    const done = await cloudCall(`${FIRESTORE}:commit`, { writes: old.slice(i, i + 300).map(doc => ({ delete: doc.name })) });
                    if (!done.ok) throw new Error();
                }
                if (!await syncStats(true)) throw new Error();
                return true;
            } catch {
                showToast('Die Statistik ist zurückgesetzt, aber nicht alle Matches ließen sich löschen. Versuche es noch einmal.', true);
                return false;
            }
        }
