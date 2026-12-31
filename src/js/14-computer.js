        function toggleInput() {
            if (!game || game.finished || !isX01Mode()) return;
            switchInput(game.cfg.inputStyle === 'darts' ? 'numpad' : 'darts');
            renderMatch();
        }

        // Schon geworfene Einzelpfeile wandern beim Wechsel als Summe ins Numpad
        function switchInput(style) {
            let sum = 0;
            if (style === 'numpad' && game.turnDarts.length) {
                const p = game.players[game.activeIdx];
                sum = game.turnDarts.reduce((t, x) => t + x.pts, 0);
                p.score += sum; p.legPoints -= sum; p.setPoints -= sum;
                p.legDarts -= game.turnDarts.length; p.setDarts -= game.turnDarts.length;
                game.turnDarts = [];
            }
            numpadBuffer = sum ? String(sum) : '';
            game.cfg.inputStyle = state.cfg.inputStyle = style;
        }

        function botTurn() {
            clearTimeout(botTimer);
            const p = game && game.players[game.activeIdx];
            const active = Boolean(p && p.bot && !game.finished);
            document.body.classList.toggle('bot-turn', active);
            // Nach einem Abgleich wirft der Computer nur im anderen Fenster
            if (!active || syncing) return;
            botTimer = setTimeout(() => {
                if (currentView !== 'match' || !game || game.players[game.activeIdx] !== p) return;
                const needIn = game.cfg.x01In === 'double' && p.score === p.start;
                // Am Leg-Ende gehen Punkte verloren; der Zuschlag gleicht das aus, damit der angegebene Average stimmt
                let v = Math.round(p.bot * BOT_BOOST * (0.4 + Math.random() * 1.2));
                if (minDarts(p.score, game.cfg.x01Out === 'double') && Math.random() < p.bot / 200) v = p.score;
                else if (p.score - v < 2) v = Math.max(0, p.score - 32);
                v = Math.min(180, v);
                while (v > 0 && v !== p.score && (!minDarts(v, false) || (needIn && !minDarts(v, true)))) v -= 1;
                numpadBuffer = String(v);
                submitNumpadTurn();
            }, 900);
        }

