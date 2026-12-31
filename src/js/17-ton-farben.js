        function applyTheme() {
            const light = state.cfg.theme === 'light';
            document.documentElement.dataset.theme = light ? 'light' : 'dark';
            document.querySelector('meta[name="theme-color"]').content = light ? '#f2f2f7' : '#000000';
            document.getElementById('cfg-theme').checked = !light;
            document.querySelectorAll('[data-theme-toggle]').forEach(button =>
                button.setAttribute('aria-label', light ? 'Dunkles Design einschalten' : 'Helles Design einschalten'));
        }

        function setTheme(theme) {
            state.cfg.theme = theme;
            saveState();
            applyTheme();
        }

        const soundOn = () => state.cfg.sound !== false;
        const sub26On = () => state.cfg.sub26 !== false;

        // Browser erlauben Ton erst nach einer Berührung; dabei werden die Dateien einmal geladen
        function unlockAudio() {
            if (!soundOn()) return;
            try {
                audio = audio || new (window.AudioContext || window.webkitAudioContext)();
                if (audio.state !== 'running') audio.resume();
                // Versionsnummer in der Adresse: sonst spielt das Handy nach einem Update noch alte Sounds aus dem Zwischenspeicher
                // Fehlt eine Datei, bleibt nur dieses eine Ereignis stumm
                sounds = sounds || Object.fromEntries(Object.entries(SOUND_FILES).map(([name, file]) => [name, fetch(soundUrl(file))
                    .then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error(`${file} fehlt`)))
                    .then(data => audio.decodeAudioData(data))
                    .catch(error => { console.warn(error); return null; })]));
            } catch {
                audio = null;
            }
        }

        // Spielt die Sounds nacheinander und liefert eine Funktion zum Stoppen
        function playSounds(names) {
            unlockAudio();
            const sources = [];
            let stopped = false;
            if (soundOn() && audio && sounds) Promise.all(names.map(name => sounds[name])).then(buffers => {
                if (stopped) return;
                let at = audio.currentTime;
                buffers.forEach((buffer, i) => {
                    if (!buffer) return;
                    const source = audio.createBufferSource();
                    source.buffer = buffer;
                    source.connect(audio.destination);
                    source.start(at);
                    sources.push(source);
                    at += SOUND_LEAD[names[i]] || buffer.duration;
                });
            });
            return () => {
                stopped = true;
                sources.forEach(source => source.stop());
            };
        }

        // Ereignisse eines Wurfs sammeln (z. B. Checkout und Leg) und danach gemeinsam abspielen
        function cueSound(name) {
            cues.push(name);
            if (cues.length > 1) return;
            queueMicrotask(() => {
                const names = cues;
                cues = [];
                stopCues();
                if (triggerSub26IfNeeded._stop) triggerSub26IfNeeded._stop();
                stopCues = playSounds(names);
            });
        }

