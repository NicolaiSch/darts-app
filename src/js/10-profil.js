        // ----- Spielerprofil -----
        function openProfile(name) {
            if (name) profileName = name;
            matchOpen = null;
            loadMatches();
            showView('profile');
            window.scrollTo(0, 0);
        }

        const formatDate = time => num(time) ? new Date(num(time)).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '–';

