        function minDarts(score, doubleOut) {
            const last = doubleOut ? DOUBLES : SCORES, all = [...SCORES];
            if (last.has(score)) return 1;
            if (all.some(a => last.has(score - a))) return 2;
            return all.some(a => all.some(b => last.has(score - a - b))) ? 3 : 0;
        }

        const stOf = p => p.st && p.st.hist ? p.st : (p.st = {
            pts: 0, darts: 0, best: 0, t60: 0, t100: 0, t140: 0, t180: 0, co: 0, bl: 0, marks: 0, turns: 0, freq: {},
            f9pts: 0, f9darts: 0, coTry: 0, coHit: 0, hist: [],
            ...p.st
        });
        const num = v => Number(v) || 0;
        const mpr = a => num(a.turns) ? (num(a.marks) / num(a.turns)).toFixed(2) : '–';

        // First 9: Anteil einer Aufnahme an den ersten neun Darts eines Legs. before = vorher im Leg geworfene Darts.
        // Average = Punkte / Darts * 3. Ein Bust zählt 0 Punkte mit 3 Darts, ein Checkout nur die geworfenen Darts,
        // ein Leg unter neun Darts mit den Darts, die es hatte.
        // Bei Double In beginnt First 9 mit der Aufnahme, in der das Start-Doppel sitzt. Alle Aufnahmen davor zählen nicht,
        // weder Punkte noch Darts. waited = Darts aus diesen Aufnahmen (in before enthalten).
        const first9Part = (pts, darts, before, waited = 0) => before - waited < 9 ? { pts, darts } : { pts: 0, darts: 0 };
        // Aufnahme ohne Start-Doppel? rest = Rest vor der Aufnahme
        const waitsForIn = (pts, rest, start, rule) => rule === 'double' && rest === start && !pts;

        function recordTurn(p, pts, darts, finish = false) {
            const s = stOf(p);
            p.last = pts;
            count(p, { turns: 1 });
            p.legBest = Math.max(num(p.legBest), pts);
            // p.legDarts enthält diese Aufnahme schon
            if (waitsForIn(pts, p.score + pts, p.start, game.cfg.x01In)) p.legWaited = num(p.legWaited) + darts;
            else {
                const first9 = first9Part(pts, darts, p.legDarts - darts, num(p.legWaited));
                s.f9pts += first9.pts;
                s.f9darts += first9.darts;
            }
            // Checkout-Quote: Aufnahmen, die mit Finish-Chance begonnen haben (nur Double Out)
            if (game.cfg.x01Out === 'double' && minDarts(p.score + pts, true)) {
                s.coTry += 1;
                if (finish) s.coHit += 1;
            }
            if (pts === 180) cueSound('max');
            else if (finish) cueSound('checkout');
            s.pts += pts;
            s.darts += darts;
            s.best = Math.max(s.best, pts);
            const tier = pts === 180 ? 't180' : pts >= 140 ? 't140' : pts >= 100 ? 't100' : pts >= 60 ? 't60' : '';
            if (tier) s[tier] += 1;
            if (finish) {
                s.co = Math.max(s.co, pts);
                s.bl = s.bl ? Math.min(s.bl, p.legDarts) : p.legDarts;
            } else if (pts > 0) {
                s.freq[pts] = (s.freq[pts] || 0) + 1;
            }
        }

