
        // ===== Auswertung gespeicherter Matches: alles wird aus den Aufnahmen nachgerechnet =====
        const SUMS = ['turns', 'darts', 'pts', 'f9pts', 'f9darts', 'coTry', 'coHit', 'h100', 'h140', 'h171', 'h180', 'bust', 'legs', 'legsWon', 'marks', 'pen', 'hits'];
        const newTally = () => ({ ...Object.fromEntries(SUMS.map(k => [k, 0])), best: 0, co: 0, bl: 0 });
        function addTally(sum, t) {
            SUMS.forEach(k => { sum[k] += num(t[k]); });
            sum.best = Math.max(sum.best, num(t.best));
            sum.co = Math.max(sum.co, num(t.co));
            if (t.bl) sum.bl = sum.bl ? Math.min(sum.bl, t.bl) : t.bl;
            return sum;
        }
        const avgOf = t => t.darts ? 3 * t.pts / t.darts : null;
        const f9Of = t => t.f9darts ? 3 * t.f9pts / t.f9darts : null;
        const coOf = t => t.coTry ? 100 * t.coHit / t.coTry : null;

        const codeValue = code => {
            const hit = /^([SDT])(\d+)$/.exec(code);
            return hit ? { S: 1, D: 2, T: 3 }[hit[1]] * Number(hit[2]) : 0;
        };
        const codeText = code => code === 'D25' ? 'Bull' : !codeValue(code) ? '0' : code.replace('S', '');

        // X01: eine Aufnahme ab dem Rest „left“
        function x01Visit(codes, left, start, rules) {
            const out = rules.out === 'double';
            if (typeof codes[0] === 'number') {
                const bust = codes[0] < 0;
                const pts = bust ? 0 : codes[0];
                return { pts, darts: codes[1] || 3, left: left - pts, bust, finish: !bust && left === pts };
            }
            let rest = left;
            let bust = false;
            codes.forEach(code => {
                if (rules.in === 'double' && rest === start && code[0] !== 'D') return;
                rest -= codeValue(code);
                bust = bust || rest < 0 || (out && (rest === 1 || (rest === 0 && code[0] !== 'D')));
            });
            return { pts: bust ? 0 : left - rest, darts: !bust && !rest ? codes.length : 3, left: bust ? left : rest, bust, finish: !bust && !rest, text: codes.map(codeText).join(' ') };
        }

        // Alle anderen Spiele: Die Aufnahme verändert den Spielstand s und liefert Punkte, Darts und Text
        const REPLAY = {
            cricket: {
                init: m => m.p.map(() => ({})),
                visit(m, s, i, codes) {
                    const req = m.c.marks || 3;
                    let pts = 0, marks = 0;
                    codes.forEach(code => {
                        const field = Number(code.slice(1)), hit = { S: 1, D: 2, T: 3 }[code[0]];
                        const next = num(s.extra[i][field]) + hit;
                        if (next > req && s.extra.some((o, k) => k !== i && num(o[field]) < req)) pts += (next - req) * field;
                        s.extra[i][field] = Math.min(req, next);
                        marks += hit;
                    });
                    s.score[i] += pts;
                    return { pts, marks, rank: marks, darts: 3, text: codes.map(codeText).join(' ') || 'kein Treffer', show: `${marks} ${marks === 1 ? 'Mark' : 'Marks'}` };
                }
            },
            elim: {
                visit(m, s, i, codes) {
                    const from = s.score[i];
                    let bust = false;
                    const kicked = [];
                    codes.forEach(code => {
                        const v = codeValue(code);
                        if (s.score[i] + v > 301) { bust = true; return; }
                        s.score[i] += v;
                        if (v && s.score[i] < 301) s.score.forEach((x, k) => { if (k !== i && x === s.score[i]) { s.score[k] = 0; kicked.push(m.p[k]); } });
                    });
                    const pts = bust ? 0 : s.score[i] - from;
                    if (bust) s.score[i] = from;
                    return { pts, bust, darts: bust ? codes.length : 3, text: [codes.map(codeText).join(' '), ...kicked.map(n => `${n} auf 0`)].join(', ') };
                }
            },
            shanghai: {
                visit(m, s, i, codes) {
                    const target = shanghaiTarget(s.turns[i]);
                    const pts = codes.reduce((sum, c) => sum + c * target, 0);
                    s.score[i] += pts;
                    return { pts, hits: codes.filter(Boolean).length, darts: 3, text: `Ziel ${target}: ${codes.map(c => ['daneben', 'Single', 'Double', 'Triple'][c]).join(', ') || 'daneben'}` };
                }
            },
            halfit: {
                start: 40,
                visit(m, s, i, codes) {
                    const pts = codes.reduce((sum, c) => sum + c, 0);
                    s.score[i] = pts ? s.score[i] + pts : Math.ceil(s.score[i] / 2);
                    const target = halfitTarget(s.turns[i]);
                    return { pts, darts: 3, text: `Ziel ${{ D: 'Double', T: 'Triple', BULL: 'Bull' }[target] || target}${pts ? '' : ', halbiert'}` };
                }
            },
            atc: {
                start: 1,
                visit(m, s, i, codes) {
                    codes.forEach(step => { if (step) s.score[i] = s.score[i] > 20 ? 22 : Math.min(21, s.score[i] + step); });
                    const hits = codes.filter(Boolean).length;
                    return { pts: codes.reduce((a, b) => a + b, 0), hits, darts: 3, show: `${hits} ${hits === 1 ? 'Treffer' : 'Treffer'}`, text: codes.map(c => ['daneben', 'Treffer', 'Double', 'Triple'][c]).join(', ') || 'daneben' };
                },
                label: v => v > 21 ? 'fertig' : v > 20 ? 'Ziel Bull' : `Ziel ${v}`
            },
            killer: {
                start: 3,
                visit(m, s, i, codes) {
                    let hits = 0;
                    const text = codes.map(c => {
                        if (c === 'a') return 'wird Killer';
                        if (c === 's') { s.score[i] = Math.max(0, s.score[i] - 1); return 'Selbsttreffer'; }
                        if (c === 'm') return 'daneben';
                        if (!(c in s.score)) return '';
                        s.score[c] = Math.max(0, s.score[c] - 1);
                        hits += 1;
                        return `${m.p[c]} −1`;
                    });
                    return { pts: 0, rank: hits, hits, darts: s.score[i] ? 3 : codes.length, show: hits ? `${hits} Leben` : '–', text: text.join(', ') || 'daneben' };
                },
                label: v => v ? `${v} Leben` : 'raus'
            },
            catch40: {
                visit(m, s, i, codes) {
                    const d = num(codes[0]), pts = d === 2 ? 3 : d === 3 ? 2 : d ? 1 : 0;
                    s.score[i] += pts;
                    return { pts, hits: d ? 1 : 0, darts: d || 6, text: `Ziel ${60 + s.turns[i]}: ${d ? `in ${d > 3 ? '4–6' : d} Darts` : 'nicht geschafft'}` };
                }
            },
            bulljagd: {
                visit(m, s, i, codes) {
                    const darts = codes.map(c => BULL_HITS[BULL_KEYS[c]] || BULL_HITS.miss);
                    const pts = darts.reduce((sum, d) => sum + d.pts, 0);
                    s.score[i] += pts;
                    return { pts, darts: 3, text: darts.map(d => d.short).join(' ') || 'daneben' };
                }
            },
            chaos: {
                visit(m, s, i, codes) {
                    const pts = codes[0] ? 1 : 0;
                    s.score[i] += pts;
                    return { pts, hits: pts, darts: 3, show: pts ? '✓' : '✗', text: pts ? 'geschafft' : 'nicht geschafft' };
                }
            },
            challenger: {
                init: () => null,
                visit(m, s, i, codes) {
                    const pts = num(codes[0]), failed = s.extra !== null && pts < s.extra;
                    if (failed) s.score[i] += 1;
                    const text = s.extra === null ? 'Vorgabe' : failed ? 'Strafpunkt' : pts === s.extra && pts ? 'genau getroffen' : 'geschafft';
                    s.extra = pts;
                    return { pts, pen: failed ? 1 : 0, darts: 3, text };
                },
                label: v => `${v} Strafp.`
            }
        };
        // Hier endet die letzte Aufnahme mit dem entscheidenden Pfeil
        const STOPS_EARLY = ['cricket', 'elim', 'atc', 'killer', 'bulljagd'];

        const replayed = new WeakMap();
        function replayMatch(m) {
            if (replayed.has(m)) return replayed.get(m);
            const x01 = X01.includes(m.g);
            const rule = REPLAY[m.g];
            const seats = m.p.map((_, i) => i);
            const total = seats.map(newTally);
            const legsNow = seats.map(() => 0), sets = seats.map(() => 0), legsWon = seats.map(() => 0);
            const startOf = i => x01 ? (m.c.starts || [])[i] || Number(m.g) : rule.start || 0;
            let winner = null, setNo = 1, legNo = 1;
            const legs = m.l.map(leg => {
                const s = { score: seats.map(startOf), turns: seats.map(() => 0), extra: rule && rule.init ? rule.init(m) : null };
                const tally = seats.map(newTally);
                const thrown = seats.map(() => 0), waited = seats.map(() => 0);
                let won = x01 ? null : leg.w ?? null;
                const visits = leg.v.map(([i, ...codes], index) => {
                    const t = tally[i];
                    s.turns[i] += 1;
                    let visit;
                    if (x01) {
                        const before = s.score[i];
                        visit = x01Visit(codes, before, startOf(i), m.c);
                        s.score[i] = visit.left;
                        if (waitsForIn(visit.pts, before, startOf(i), m.c.in)) waited[i] += visit.darts;
                        else {
                            const first = first9Part(visit.pts, visit.darts, thrown[i], waited[i]);
                            t.f9pts += first.pts;
                            t.f9darts += first.darts;
                        }
                        if (m.c.out === 'double' && minDarts(before, true)) {
                            t.coTry += 1;
                            if (visit.finish) t.coHit += 1;
                        }
                        const p = visit.pts;
                        const high = p === 180 ? 'h180' : p > 170 ? 'h171' : p >= 140 ? 'h140' : p >= 100 ? 'h100' : '';
                        if (high) t[high] += 1;
                        if (visit.finish) {
                            won = i;
                            t.co = p;
                            t.bl = thrown[i] + visit.darts;
                        }
                    } else {
                        visit = rule.visit(m, s, i, codes);
                        if (index === leg.v.length - 1 && STOPS_EARLY.includes(m.g)) visit.darts = codes.length;
                        ['marks', 'pen', 'hits'].forEach(k => { t[k] += num(visit[k]); });
                    }
                    thrown[i] += visit.darts;
                    t.turns += 1;
                    t.darts += visit.darts;
                    t.pts += visit.pts;
                    t.best = Math.max(t.best, visit.rank ?? visit.pts);
                    if (visit.bust) t.bust += 1;
                    return { ...visit, p: i, round: s.turns[i], all: [...s.score] };
                });
                const info = { start: num(leg.s), set: setNo, no: legNo, winner: won, visits, tally, score: s.score, tasks: leg.t || [] };
                tally.forEach((t, i) => {
                    t.legs = 1;
                    t.legsWon = i === won ? 1 : 0;
                    addTally(total[i], t);
                });
                if (won !== null) {
                    legsWon[won] += 1;
                    legsNow[won] += 1;
                    legNo += 1;
                    if (legsNow[won] >= m.c.legs) {
                        sets[won] += 1;
                        legsNow.fill(0);
                        setNo += 1;
                        legNo = 1;
                    }
                    if (sets[won] >= m.c.sets) winner = won;
                }
                return info;
            });
            const result = { legs, total, sets, legsWon, winner };
            replayed.set(m, result);
            return result;
        }

        // ----- Matches eines Spielers, älteste zuerst -----
        // Vor der Match-Historie gab es nur Werte je Leg. Legs mit derselben Zeit gehören zum selben Match.
        function olderMatches(name, known) {
            const list = (state.stats?.[name] || {}).hist || [];
            const groups = new Map();
            (Array.isArray(list) ? list : []).forEach(leg => {
                if (known.has(leg.t)) return;
                groups.set(leg.t, [...(groups.get(leg.t) || []), leg]);
            });
            // Der Verlauf ist begrenzt, sein ältestes Match kann angeschnitten sein
            const cut = {};
            list.forEach(leg => { const id = modeGroup(leg.m); cut[id] = cut[id] || { n: 0, t: leg.t }; cut[id].n += 1; });
            return [...groups].filter(([t, legs]) => { const c = cut[modeGroup(legs[0].m)]; return !(c.t === t && c.n >= (modeGroup(legs[0].m) === 'x01' ? 300 : 100)); }).map(([t, legs]) => {
                const tally = newTally();
                legs.forEach(leg => {
                    // Ohne f ist First 9 für dieses Leg nicht erfasst, 0 ist dagegen ein echter Wert
                    const first = leg.f !== undefined ? Math.min(9, num(leg.d)) : 0;
                    addTally(tally, { darts: num(leg.d), pts: Math.round(num(leg.a) * num(leg.d) / 3), f9pts: Math.round(num(leg.f) * first / 3), f9darts: first, legs: 1, legsWon: leg.w ? 1 : 0, best: num(leg.b) });
                });
                return { old: true, id: `alt-${t}`, e: t, g: String(legs[0].m), group: modeGroup(legs[0].m), t: tally, solo: Boolean(legs[0].s), won: Boolean(legs[legs.length - 1].w), legs };
            });
        }

        function entriesOf(name) {
            const key = fold(name);
            const own = allMatches().map(m => ({ m, i: m.p.findIndex(n => fold(n) === key) })).filter(x => x.i >= 0).map(({ m, i }) => {
                const r = replayMatch(m);
                return { m, i, id: m.id, e: m.e, g: m.g, group: modeGroup(m.g), t: r.total[i], solo: m.p.length < 2, won: r.winner === i, r };
            });
            const known = new Set(own.map(x => x.e));
            return [...olderMatches(name, known), ...own].sort((a, b) => a.e - b.e);
        }

        const sumTally = entries => entries.reduce((sum, x) => addTally(sum, x.t), newTally());
        const rated = entries => entries.filter(x => !x.solo);
        const winRate = entries => { const list = rated(entries); return list.length ? 100 * list.filter(x => x.won).length / list.length : null; };
