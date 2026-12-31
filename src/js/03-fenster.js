        function escapeHtml(str) {
            return String(str).replace(/[&<>"']/g, m => ({
                '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
            }[m]));
        }

        function showToast(msg, isError = false) {
            const el = document.getElementById('toast-banner');
            if (!el) {
                console.error(msg);
                return;
            }
            el.textContent = msg;
            el.setAttribute('role', isError ? 'alert' : 'status');
            el.setAttribute('aria-live', isError ? 'assertive' : 'polite');
            el.className = `rounded-2xl border px-4 py-3 text-sm font-semibold transition ${
                isError
                    ? 'toast-error'
                    : 'toast-info'
            }`;
            el.classList.remove('hidden');
            placeToast(el);
            clearTimeout(showToast._t);
            showToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
        }

        // Im Match liegt die Meldung über der Aufnahme-Zeile oder den Durchschnitten, nie über „Zurück“ oder den Tasten
        function placeToast(el) {
            requestAnimationFrame(() => {
                el.style.cssText = '';
                if (currentView !== 'match') return;
                const card = document.getElementById('turn-summary-card');
                const box = (card.offsetHeight ? card : document.getElementById('scoreboard-grid')).getBoundingClientRect();
                el.style.left = `${box.left}px`;
                el.style.width = `${box.width}px`;
                el.style.top = `${box.bottom - el.offsetHeight}px`;
            });
        }

        function openModal(id, focusSelector) {
            const modal = document.getElementById(id);
            if (!modal) return;
            modalReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
            modal.classList.remove('hidden');
            const focusTarget = modal.querySelector(focusSelector) || modal.querySelector('[aria-modal="true"]');
            focusTarget?.focus();
        }

        function closeModal(id, restoreFocus = true) {
            const modal = document.getElementById(id);
            if (modal) modal.classList.add('hidden');
            const focusTarget = modalReturnFocus;
            modalReturnFocus = null;
            if (restoreFocus && focusTarget?.isConnected) focusTarget.focus();
        }

        function requestConfirmation(title, description, confirmLabel, onConfirm) {
            document.getElementById('confirm-action-title').textContent = title;
            document.getElementById('confirm-action-description').textContent = description;
            document.getElementById('confirm-action-btn').textContent = confirmLabel;
            pendingConfirmation = onConfirm;
            openModal('confirm-action-modal', '#cancel-confirm-action-btn');
        }

        function isActiveDialog(modal) {
            return modal && !modal.classList.contains('hidden');
        }

        function bindDialogAccessibility() {
            document.addEventListener('keydown', event => {
                const modal = ['leave-match-modal', 'confirm-action-modal', 'winner-modal', 'champion-modal']
                    .map(id => document.getElementById(id))
                    .find(isActiveDialog);
                if (!modal) return;

                if (event.key === 'Escape' && modal.id !== 'winner-modal') {
                    event.preventDefault();
                    if (modal.id === 'confirm-action-modal') cancelConfirmation();
                    else closeModal(modal.id);
                    return;
                }

                if (event.key !== 'Tab') return;
                const dialog = modal.querySelector('[aria-modal="true"]');
                const focusable = [...dialog.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
                if (!focusable.length) {
                    event.preventDefault();
                    dialog.focus();
                    return;
                }
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            });
        }

        function isX01Mode() {
            return game && X01.includes(game.cfg.mode);
        }

        function getOfficialCheckout(score, dartsLeft) {
            if (score < 2 || score > 170 || dartsLeft < 1) return '';
            const route = OFFICIAL_CHECKOUTS[score];
            if (!route) return '';
            const parts = route.split(' · ');
            if (parts.length > dartsLeft) return dartsLeft === 2 ? TWO_DART_CHECKOUTS[score] || '' : '';
            return route;
        }

        function showView(view) {
            if (view !== currentView) window.scrollTo(0, 0);
            currentView = view;
            applyTheme();
            syncWakeLock();
            document.body.classList.toggle('match-active', view === 'match');
            ['setup', 'rules', 'match', 'league', 'bracket', 'profile', 'training'].forEach(name =>
                document.getElementById(`view-${name}`).classList.toggle('hidden', view !== name));

            const leagueActive = Boolean(state.cfg.leagueEnabled || (game && game.cfg.leagueEnabled));
            const koActive = Boolean(state.cfg.koEnabled || (game && game.ko));
            document.getElementById('nav-league-btn').classList.toggle('hidden', !leagueActive);
            document.getElementById('nav-bracket-btn').classList.toggle('hidden', !koActive);
            const tournamentBtn = document.getElementById('setup-league-btn');
            tournamentBtn.classList.toggle('hidden', !leagueActive && !koActive);
            tournamentBtn.textContent = koActive ? 'Turnierbaum anzeigen' : 'Liga anzeigen';
            document.getElementById('nav-match-btn').classList.toggle('hidden', !game);

            ['setup', 'rules', 'match', 'league', 'bracket', 'profile'].forEach(name => {
                const button = document.getElementById(`nav-${name}-btn`);
                if (view === name || (view === 'training' && name === 'setup')) button.setAttribute('aria-current', 'page');
                else button.removeAttribute('aria-current');
            });

            if (view === 'setup') renderSetup();
            if (view === 'match') renderMatch();
            if (view === 'league') renderLeague();
            if (view === 'bracket') renderBracket();
            if (view === 'profile') renderProfile();
            if (view === 'training') renderTraining();
            cloudSoon();
        }

        function requestNavigateToSetup() {
            // Ein laufendes Match nie ungefragt verlassen, egal aus welcher Ansicht
            if (game) {
                openModal('leave-match-modal', '#cancel-leave-btn');
            } else {
                modeChosen = false;
                category = null;
                showView('setup');
            }
        }

        function isValidSavedGame(saved) {
            const supportedModes = ['elim', '701', '501', '301', 'atc', 'cricket', 'shanghai', 'halfit', 'killer', 'catch40', 'bulljagd', 'chaos', 'challenger'];
            return Boolean(
                saved &&
                typeof saved === 'object' &&
                saved.cfg &&
                supportedModes.includes(saved.cfg.mode) &&
                (saved.cfg.mode !== 'chaos' || (Array.isArray(saved.chaosTasks) && saved.chaosTasks.length > 0 && saved.chaosTasks.every(i => CHAOS_TASKS[i]))) &&
                (saved.cfg.mode !== 'challenger' || ((saved.challenge === null || Number.isInteger(saved.challenge)) && (saved.bonusTask === null || Boolean(BONUS_TASKS[saved.bonusTask])) && saved.players.every(p => Number.isInteger(p.penalties)))) &&
                (saved.cfg.cricketFields === undefined || validCricketFields(saved.cfg.cricketFields)) &&
                Array.isArray(saved.players) &&
                saved.players.length > 0 &&
                Number.isInteger(saved.activeIdx) &&
                saved.activeIdx >= 0 &&
                saved.activeIdx < saved.players.length &&
                Array.isArray(saved.turnDarts) &&
                saved.players.every(player =>
                    player &&
                    typeof player.name === 'string' &&
                    Number.isFinite(Number(player.score)) &&
                    (saved.cfg.mode !== 'cricket' || (player.marks && typeof player.marks === 'object'))
                )
            );
        }

        function restoreActiveGame(announce = true) {
            if (!isValidSavedGame(state.activeGame)) {
                if (state.activeGame) {
                    state.activeGame = null;
                    state.activeUndoStack = [];
                    state.activeNumpadBuffer = '';
                    saveState();
                }
                return false;
            }

            game = state.activeGame;
            undoStack = state.activeUndoStack.filter(entry => typeof entry === 'string').slice(-60);
            numpadBuffer = state.activeNumpadBuffer;
            activeLeagueFixtureId = game.fixtureId || null;
            category = categoryOf(game.cfg.mode);
            showView('match');

            if (game.finished) {
                const winner = game.players.find(player => player.name === game.winner);
                if (winner) showWinnerModal(winner);
            } else if (announce) {
                showToast('Das laufende Match wurde wiederhergestellt.');
            }
            return true;
        }

        function clearActiveGame() {
            game = null;
            undoStack = [];
            numpadBuffer = '';
            activeLeagueFixtureId = null;
            saveState();
        }

