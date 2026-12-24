// Mental Age-Style Brain Challenge Engine
// Seven short mini-games and a result read from the round just played

class BrainChallengeApp {
    constructor() {
        this.currentChallenge = 0;
        this.scores = []; // 0-100 per challenge
        this.records = {}; // what happened in each game; memory only
        this.reading = null;
        this.challengeScore = null;
        this.challenges = [
            'memory', 'reaction', 'pattern',
            'word', 'stroop', 'emotion', 'number'
        ];
        this.challengeIcons = ['🧩', '⚡', '🔷', '💬', '🎯', '😊', '🔢'];
        this._timers = [];
        this.autoStartConsumed = false;
        this.resultViewTracked = false;
        this.resultInlineAdLoaded = false;
        this.init();
    }

    hideLoader() {
        // Not on window load: that waits for ad, font and analytics files, which may never answer in some countries.
        const loader = document.getElementById('app-loader');
        if (loader) {
            loader.classList.add('hidden');
            setTimeout(() => loader.remove(), 300);
        }
    }

    async init() {
        try {
            if (window.i18n && typeof window.i18n.init === 'function') {
                await i18n.init();
            }
        } catch (e) {
            console.warn('i18n init failed:', e.message);
        }
        this.setupEventListeners();
        this.hideLoader();
        this.setupServiceWorker();
        this.configureGuideLink();
        this.configureRelatedLinks();
        this.tryAutoStart();
    }

    // ========== EVENT LISTENERS ==========

    setupEventListeners() {
        const startBtn = document.getElementById('start-btn');
        if (startBtn) startBtn.addEventListener('click', () => this.startTest(startBtn.getAttribute('data-cta-surface') || 'intro_primary'));

        const retryBtn = document.getElementById('retry-btn');
        if (retryBtn) retryBtn.addEventListener('click', () => this.resetTest());

        // Language selector
        const langToggle = document.getElementById('lang-toggle');
        if (langToggle) langToggle.addEventListener('click', () => this.toggleLangMenu());

        document.querySelectorAll('.lang-option').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const lang = e.target.getAttribute('data-lang');
                if (lang) this.changeLang(lang);
            });
        });

        // Theme toggle
        this.initTheme();

        // Share buttons
        const shareDownload = document.getElementById('share-image-download');
        const shareTwitter = document.getElementById('share-twitter');
        const shareFacebook = document.getElementById('share-facebook');
        const shareCopy = document.getElementById('share-copy');
        if (shareDownload) shareDownload.addEventListener('click', () => this.downloadImage());
        if (shareTwitter) shareTwitter.addEventListener('click', () => this.shareTwitter());
        if (shareFacebook) shareFacebook.addEventListener('click', () => this.shareFacebook());
        if (shareCopy) shareCopy.addEventListener('click', () => this.shareCopy());

        this.setupGA();
    }

    setupGA() {
        if (typeof gtag !== 'undefined') {
            gtag('event', 'page_view', {
                page_title: 'Mental Age-Style Brain Challenge',
                page_location: window.location.href
            });
        }
    }

    trackEvent(eventName, params = {}) {
        const payload = Object.assign({ app_name: 'mental-age' }, params);
        if (typeof gtag === 'function') {
            gtag('event', eventName, payload);
        } else {
            window.dataLayer = window.dataLayer || [];
            window.dataLayer.push(Object.assign({ event: eventName }, payload));
        }
    }

    getUrlParam(name) {
        try {
            return new URLSearchParams(window.location.search || '').get(name) || '';
        } catch (error) {
            return '';
        }
    }

    getAutoStartSurface() {
        if (this.getUrlParam('start') !== '1') return '';
        return this.getUrlParam('surface') || this.getUrlParam('utm_content') || 'url_start';
    }

    tryAutoStart() {
        const surface = this.getAutoStartSurface();
        if (!surface || this.autoStartConsumed) return;
        const introScreen = document.getElementById('intro-screen');
        if (!introScreen || !introScreen.classList.contains('active')) return;
        this.autoStartConsumed = true;
        setTimeout(() => this.startTest(surface), 80);
    }

    toggleLangMenu() {
        const menu = document.getElementById('lang-menu');
        menu.classList.toggle('hidden');
    }

    async changeLang(lang) {
        await i18n.setLanguage(lang);
        this.configureGuideLink();
        this.configureRelatedLinks();
        document.getElementById('lang-menu').classList.add('hidden');
        // Re-render result if on result screen
        if (this.challengeScore !== null) {
            this.displayResult();
        }
    }

    configureGuideLink() {
        let lang = document.documentElement.lang || this.getUrlParam('lang') || 'en';
        const supported = ['ko', 'en', 'zh', 'hi', 'ru', 'ja', 'es', 'pt', 'id', 'tr', 'de', 'fr'];
        if (!supported.includes(lang)) lang = 'en';
        const localizedGuides = ['en', 'es', 'pt', 'zh'];
        const guideLang = localizedGuides.includes(lang) ? lang : 'en';
        const link = document.getElementById('mental-age-guide-link');
        const label = document.getElementById('mental-age-guide-label');
        const note = document.getElementById('result-boundary-note');
        if (link) {
            link.href = `/portal/blog/${guideLang}/mental-age-test-brain-quiz-guide.html?surface=mental_age_result_guide&source=mental_age_result`;
            link.onclick = () => {
                this.trackEvent('mental_age_guide_click', { surface: 'result_related', guide_locale: guideLang, app_locale: lang });
                this.trackEvent('content_cta_click', {
                    link_id: 'mental_age_guide_click',
                    link_text: (link.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
                    target_url: link.href || '',
                    source_page: 'mental_age_result'
                });
            };
        }
        if (label) label.textContent = i18n.t('result.guide_label');
        if (note) note.textContent = i18n.t('result.boundary_note');
    }

    configureRelatedLinks() {
        let lang = document.documentElement.lang || this.getUrlParam('lang') || 'en';
        const supported = ['ko', 'en', 'zh', 'hi', 'ru', 'ja', 'es', 'pt', 'id', 'tr', 'de', 'fr'];
        if (!supported.includes(lang)) lang = 'en';

        document.querySelectorAll('.related-tests a.related-card').forEach(link => {
            if (link.id === 'mental-age-guide-link') return;
            try {
                const u = new URL(link.getAttribute('href'), window.location.origin);
                u.searchParams.set('lang', lang);
                u.searchParams.set('source', 'mental_age_result');
                link.href = u.pathname + u.search;
            } catch (_) {}

            if (!link.dataset.trackedCta) {
                link.dataset.trackedCta = 'true';
                link.addEventListener('click', () => {
                    this.trackEvent('content_cta_click', {
                        link_id: 'mental_age_related_' + (link.getAttribute('href') || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30),
                        link_text: (link.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
                        target_url: link.href || '',
                        source_page: 'mental_age_result'
                    });
                });
            }
        });
    }

    // ========== FLOW CONTROL ==========

    startTest(ctaSurface = 'intro_primary') {
        this.trackEvent('mental_age_intro_start_click', {
            event_category: 'mental_age',
            cta_surface: ctaSurface
        });
        this.trackEvent('quiz_start', {
            event_category: 'mental_age',
            content_type: 'brain_challenge',
            cta_surface: ctaSurface
        });
        this.trackEvent('test_start', {
            content_type: 'brain_challenge',
            event_category: 'engagement',
            cta_surface: ctaSurface
        });
        this.currentChallenge = 0;
        this.scores = [];
        this.records = {};
        this.reading = null;
        this.challengeScore = null;
        this.resultViewTracked = false;
        this._clearTimers();
        this.showScreen('challenge-screen');
        this.runChallenge();
    }

    resetTest() {
        this.currentChallenge = 0;
        this.scores = [];
        this.records = {};
        this.reading = null;
        this.challengeScore = null;
        this._clearTimers();
        this.clearReading();
        this.showScreen('intro-screen');
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        const target = document.getElementById(screenId);
        if (target) target.classList.add('active');
        window.scrollTo(0, 0);
    }

    _clearTimers() {
        this._timers.forEach(t => clearTimeout(t));
        this._timers = [];
    }

    _setTimeout(fn, ms) {
        const id = setTimeout(fn, ms);
        this._timers.push(id);
        return id;
    }

    // ========== CHALLENGE RUNNER ==========

    runChallenge() {
        const idx = this.currentChallenge;
        if (idx >= this.challenges.length) {
            this.calculateResult();
            return;
        }

        // Update progress
        const progress = ((idx + 1) / this.challenges.length) * 100;
        const progressFill = document.getElementById('progress-fill');
        if (progressFill) progressFill.style.width = progress + '%';
        const currentEl = document.getElementById('current-challenge');
        if (currentEl) currentEl.textContent = idx + 1;

        // Show instruction
        this.showInstruction(idx, () => {
            const name = this.challenges[idx];
            switch (name) {
                case 'memory': this.runMemoryGrid(); break;
                case 'reaction': this.runReactionSpeed(); break;
                case 'pattern': this.runPatternRecognition(); break;
                case 'word': this.runWordAssociation(); break;
                case 'stroop': this.runStroopFocus(); break;
                case 'emotion': this.runEmotionalReading(); break;
                case 'number': this.runNumberMemory(); break;
            }
        });
    }

    showInstruction(idx, callback) {
        const overlay = document.getElementById('challenge-instruction');
        const icon = document.getElementById('instruction-icon');
        const title = document.getElementById('instruction-title');
        const text = document.getElementById('instruction-text');
        const countdown = document.getElementById('instruction-countdown');

        overlay.classList.remove('hidden');
        icon.textContent = this.challengeIcons[idx];
        title.textContent = i18n.t(`challenge.${this.challenges[idx]}_title`);
        text.textContent = i18n.t(`challenge.${this.challenges[idx]}_instruction`);

        let count = 3;
        countdown.textContent = count;

        const interval = setInterval(() => {
            count--;
            if (count <= 0) {
                clearInterval(interval);
                overlay.classList.add('hidden');
                callback();
            } else {
                countdown.textContent = count;
            }
        }, 800);

        this._timers.push(interval);
    }

    showScoreFeedback(score, callback) {
        const overlay = document.getElementById('score-feedback');
        const starsEl = document.getElementById('score-stars');
        const pointsEl = document.getElementById('score-points');
        const labelEl = document.getElementById('score-label');

        // Star rating: 1-3 stars
        let stars = 1;
        if (score >= 70) stars = 3;
        else if (score >= 40) stars = 2;

        const starStr = Array(stars).fill('\u2b50').join('') + Array(3 - stars).fill('\u2606').join('');
        starsEl.textContent = starStr;
        pointsEl.textContent = score + '/100';

        let labelKey = 'score.good';
        if (score >= 80) labelKey = 'score.excellent';
        else if (score >= 60) labelKey = 'score.great';
        else if (score >= 40) labelKey = 'score.good';
        else labelKey = 'score.keep_trying';
        labelEl.textContent = i18n.t(labelKey);

        overlay.classList.remove('hidden');

        this._setTimeout(() => {
            overlay.classList.add('hidden');
            callback();
        }, 1500);
    }

    finishChallenge(score, record) {
        // Clamp score
        score = Math.max(0, Math.min(100, Math.round(score)));
        this.scores.push(score);
        this.records[this.challenges[this.currentChallenge]] = record;

        this.showScoreFeedback(score, () => {
            this.currentChallenge++;
            this.runChallenge();
        });
    }

    // ========== CHALLENGE 1: MEMORY GRID ==========

    runMemoryGrid() {
        const area = document.getElementById('challenge-area');
        area.innerHTML = '';

        // Create 4x4 grid
        const grid = document.createElement('div');
        grid.className = 'memory-grid';

        const cells = [];
        for (let i = 0; i < 16; i++) {
            const cell = document.createElement('button');
            cell.className = 'memory-cell';
            cell.dataset.index = i;
            cell.setAttribute('aria-label', `Cell ${i + 1}`);
            cells.push(cell);
            grid.appendChild(cell);
        }
        area.appendChild(grid);

        // Pick 5 random cells to highlight
        const highlighted = [];
        while (highlighted.length < 5) {
            const r = Math.floor(Math.random() * 16);
            if (!highlighted.includes(r)) highlighted.push(r);
        }

        // Show highlighted cells for 3 seconds
        highlighted.forEach(i => cells[i].classList.add('highlighted'));

        this._setTimeout(() => {
            // Hide highlights, let user tap
            highlighted.forEach(i => cells[i].classList.remove('highlighted'));

            const selected = [];
            const recallStart = performance.now();
            let submitted = false;
            cells.forEach(cell => {
                cell.addEventListener('click', () => {
                    if (submitted) return;
                    const idx = parseInt(cell.dataset.index);
                    if (selected.includes(idx)) {
                        // Deselect
                        selected.splice(selected.indexOf(idx), 1);
                        cell.classList.remove('selected');
                    } else if (selected.length < 5) {
                        selected.push(idx);
                        cell.classList.add('selected');
                    }

                    // Auto submit when 5 selected
                    if (selected.length === 5) {
                        submitted = true;
                        const ms = performance.now() - recallStart;
                        this._setTimeout(() => {
                            // Show results
                            let correct = 0;
                            cells.forEach((c, ci) => {
                                if (highlighted.includes(ci) && selected.includes(ci)) {
                                    c.classList.add('correct');
                                    correct++;
                                } else if (selected.includes(ci) && !highlighted.includes(ci)) {
                                    c.classList.add('wrong');
                                } else if (highlighted.includes(ci)) {
                                    c.classList.add('highlighted');
                                }
                            });
                            this._setTimeout(() => {
                                this.finishChallenge((correct / 5) * 100, { hits: correct, ms });
                            }, 800);
                        }, 300);
                    }
                });
            });
        }, 3000);
    }

    // ========== CHALLENGE 2: REACTION SPEED ==========

    runReactionSpeed() {
        const area = document.getElementById('challenge-area');
        area.innerHTML = '';

        const box = document.createElement('button');
        box.type = 'button'; // so it also works from a keyboard
        box.className = 'reaction-area waiting';
        box.textContent = i18n.t('challenge.reaction_wait');
        area.appendChild(box);

        let state = 'waiting'; // waiting -> ready -> done
        let startTime = 0;
        let tooEarlyCount = 0;

        // Random delay 2-5 seconds, started over after an early tap
        let readyTimer = null;
        const waitForGreen = () => {
            readyTimer = this._setTimeout(() => {
                if (state === 'waiting') {
                    state = 'ready';
                    box.className = 'reaction-area ready';
                    box.textContent = i18n.t('challenge.reaction_tap');
                    startTime = performance.now();
                }
            }, 2000 + Math.random() * 3000);
        };
        waitForGreen();

        box.addEventListener('click', () => {
            if (state === 'waiting') {
                // Too early
                tooEarlyCount++;
                state = 'too-early';
                clearTimeout(readyTimer);
                box.className = 'reaction-area too-early';
                box.textContent = i18n.t('challenge.reaction_early');

                this._setTimeout(() => {
                    if (tooEarlyCount >= 3) {
                        // Give low score after 3 premature taps
                        this.finishChallenge(10, { ms: null, early: tooEarlyCount });
                    } else {
                        state = 'waiting';
                        box.className = 'reaction-area waiting';
                        box.textContent = i18n.t('challenge.reaction_wait');
                        waitForGreen();
                    }
                }, 1000);
            } else if (state === 'ready') {
                const reactionTime = performance.now() - startTime;
                state = 'done';
                box.className = 'reaction-area done';
                box.textContent = Math.floor(reactionTime) + 'ms';

                // Score: <200ms=100, 200-300ms=80, 300-400ms=60, 400-500ms=40, >500ms=20
                let score;
                if (reactionTime < 200) score = 100;
                else if (reactionTime < 300) score = 80;
                else if (reactionTime < 400) score = 60;
                else if (reactionTime < 500) score = 40;
                else score = 20;

                this._setTimeout(() => {
                    this.finishChallenge(score, { ms: reactionTime, early: tooEarlyCount });
                }, 800);
            }
        });
    }

    // ========== CHALLENGE 3: PATTERN RECOGNITION ==========

    runPatternRecognition() {
        const area = document.getElementById('challenge-area');
        const patterns = this._getPatternData();
        let round = 0;
        let totalScore = 0;
        const played = [];
        const totalRounds = 3;

        const runRound = () => {
            if (round >= totalRounds) {
                this.finishChallenge(totalScore / totalRounds, { rounds: played });
                return;
            }

            area.innerHTML = '';
            const p = patterns[round];

            // Round counter
            const counter = document.createElement('div');
            counter.className = 'round-counter';
            counter.textContent = `${round + 1}/${totalRounds}`;
            area.appendChild(counter);

            // Pattern display
            const display = document.createElement('div');
            display.className = 'pattern-display';
            p.sequence.forEach(item => {
                const el = document.createElement('div');
                el.className = 'pattern-item';
                el.textContent = item;
                display.appendChild(el);
            });
            // Mystery slot
            const mystery = document.createElement('div');
            mystery.className = 'pattern-item mystery';
            mystery.textContent = '?';
            display.appendChild(mystery);
            area.appendChild(display);

            // Options
            const options = document.createElement('div');
            options.className = 'pattern-options';
            const roundStart = performance.now();

            p.options.forEach(opt => {
                const btn = document.createElement('button');
                btn.className = 'pattern-option';
                btn.textContent = opt;
                btn.addEventListener('click', () => {
                    if (options.dataset.done) return; // a second Enter must not count twice
                    options.dataset.done = '1';
                    const elapsed = performance.now() - roundStart;
                    const isCorrect = opt === p.answer;
                    played.push({ ok: isCorrect, ms: elapsed });

                    options.querySelectorAll('button').forEach(b => {
                        b.style.pointerEvents = 'none';
                        if (b.textContent === p.answer) b.classList.add('correct');
                    });
                    if (!isCorrect) btn.classList.add('wrong');

                    // Score: correctness * speed bonus
                    let score = 0;
                    if (isCorrect) {
                        score = 70;
                        if (elapsed < 3000) score += 30;
                        else if (elapsed < 5000) score += 15;
                    }
                    totalScore += score;

                    this._setTimeout(() => {
                        round++;
                        runRound();
                    }, 700);
                });
                options.appendChild(btn);
            });
            area.appendChild(options);
        };

        runRound();
    }

    _getPatternData() {
        return [
            {
                sequence: ['⬛', '🔵', '⬛', '🔵', '⬛'],
                options: ['🔵', '⬛', '🔴'],
                answer: '🔵'
            },
            {
                sequence: ['🔴', '🔴', '🔵', '🔴', '🔴'],
                options: ['🔴', '🔵', '🟢'],
                answer: '🔵'
            },
            {
                sequence: ['⭐', '⭐', '🌙', '⭐', '⭐'],
                options: ['⭐', '🌙', '☀️'],
                answer: '🌙'
            }
        ];
    }

    // ========== CHALLENGE 4: WORD ASSOCIATION ==========

    runWordAssociation() {
        const area = document.getElementById('challenge-area');
        const words = this._getWordData();
        let round = 0;
        let totalScore = 0;
        const played = [];
        const totalRounds = 3;

        const runRound = () => {
            if (round >= totalRounds) {
                this.finishChallenge(totalScore / totalRounds, { rounds: played });
                return;
            }

            area.innerHTML = '';
            const w = words[round];

            // Round counter
            const counter = document.createElement('div');
            counter.className = 'round-counter';
            counter.textContent = `${round + 1}/${totalRounds}`;
            area.appendChild(counter);

            // Timer bar
            const timerBar = document.createElement('div');
            timerBar.className = 'timer-bar';
            const timerFill = document.createElement('div');
            timerFill.className = 'timer-bar-fill';
            timerBar.appendChild(timerFill);
            area.appendChild(timerBar);

            // Word display
            const wordEl = document.createElement('div');
            wordEl.className = 'word-display';
            wordEl.textContent = i18n.t(w.wordKey);
            area.appendChild(wordEl);

            // Options
            const options = document.createElement('div');
            options.className = 'word-options';
            const roundStart = performance.now();
            let answered = false;
            const timeLimit = 5000;

            w.options.forEach(opt => {
                const btn = document.createElement('button');
                btn.className = 'word-option';
                btn.textContent = i18n.t(opt.key);
                btn.addEventListener('click', () => {
                    if (answered) return;
                    answered = true;
                    clearInterval(timerInterval);
                    const elapsed = performance.now() - roundStart;
                    played.push({ ok: opt.correct, ms: elapsed });

                    options.querySelectorAll('button').forEach(b => {
                        b.style.pointerEvents = 'none';
                    });

                    if (opt.correct) {
                        btn.classList.add('correct');
                        let score = 60;
                        if (elapsed < 2000) score = 100;
                        else if (elapsed < 3500) score = 80;
                        totalScore += score;
                    } else {
                        btn.classList.add('wrong');
                        // Find correct and highlight
                        w.options.forEach((o, oi) => {
                            if (o.correct) {
                                options.children[oi].classList.add('correct');
                            }
                        });
                    }

                    this._setTimeout(() => {
                        round++;
                        runRound();
                    }, 700);
                });
                options.appendChild(btn);
            });
            area.appendChild(options);

            // Timer animation
            let elapsed = 0;
            const timerInterval = setInterval(() => {
                elapsed += 100;
                const pct = Math.max(0, 100 - (elapsed / timeLimit) * 100);
                timerFill.style.width = pct + '%';
                if (elapsed >= timeLimit && !answered) {
                    answered = true;
                    clearInterval(timerInterval);
                    played.push({ ok: false, timeout: true });
                    // Time's up
                    options.querySelectorAll('button').forEach(b => {
                        b.style.pointerEvents = 'none';
                    });
                    w.options.forEach((o, oi) => {
                        if (o.correct) {
                            options.children[oi].classList.add('correct');
                        }
                    });
                    this._setTimeout(() => {
                        round++;
                        runRound();
                    }, 700);
                }
            }, 100);
            this._timers.push(timerInterval);
        };

        runRound();
    }

    _getWordData() {
        return [
            {
                wordKey: 'word.sun',
                options: [
                    { key: 'word.moon', correct: true },
                    { key: 'word.table', correct: false },
                    { key: 'word.book', correct: false },
                    { key: 'word.car', correct: false }
                ]
            },
            {
                wordKey: 'word.ocean',
                options: [
                    { key: 'word.chair', correct: false },
                    { key: 'word.wave', correct: true },
                    { key: 'word.pen', correct: false },
                    { key: 'word.clock', correct: false }
                ]
            },
            {
                wordKey: 'word.fire',
                options: [
                    { key: 'word.ice', correct: true },
                    { key: 'word.shoe', correct: false },
                    { key: 'word.lamp', correct: false },
                    { key: 'word.ring', correct: false }
                ]
            }
        ];
    }

    // ========== CHALLENGE 5: STROOP FOCUS ==========

    runStroopFocus() {
        const area = document.getElementById('challenge-area');
        const rounds = this._getStroopData();
        let round = 0;
        let totalScore = 0;
        const played = [];
        const totalRounds = 5;

        const runRound = () => {
            if (round >= totalRounds) {
                this.finishChallenge(totalScore / totalRounds, { rounds: played });
                return;
            }

            area.innerHTML = '';
            const s = rounds[round];

            // Round counter
            const counter = document.createElement('div');
            counter.className = 'round-counter';
            counter.textContent = `${round + 1}/${totalRounds}`;
            area.appendChild(counter);

            // Instruction reminder
            const hint = document.createElement('div');
            hint.style.cssText = 'font-size:13px;color:var(--text-secondary);margin-bottom:12px;text-align:center;';
            hint.textContent = i18n.t('challenge.stroop_hint');
            area.appendChild(hint);

            // Stroop word (word in wrong color)
            const word = document.createElement('div');
            word.className = 'stroop-word';
            word.textContent = i18n.t(s.wordKey);
            word.style.color = s.displayColor;
            area.appendChild(word);

            // Options (color names)
            const options = document.createElement('div');
            options.className = 'stroop-options';
            const roundStart = performance.now();

            s.options.forEach(opt => {
                const btn = document.createElement('button');
                btn.className = 'stroop-option';
                btn.textContent = i18n.t(opt.key);
                btn.addEventListener('click', () => {
                    if (options.dataset.done) return; // a second Enter must not count twice
                    options.dataset.done = '1';
                    const elapsed = performance.now() - roundStart;
                    // trap: tapped the color the word names instead of the color shown
                    played.push({ ok: opt.isAnswer, ms: elapsed, trap: opt.key === s.wordKey });
                    options.querySelectorAll('button').forEach(b => b.style.pointerEvents = 'none');

                    if (opt.isAnswer) {
                        btn.classList.add('correct');
                        let score = 60;
                        if (elapsed < 2000) score = 100;
                        else if (elapsed < 3500) score = 80;
                        totalScore += score;
                    } else {
                        btn.classList.add('wrong');
                        s.options.forEach((o, oi) => {
                            if (o.isAnswer) options.children[oi].classList.add('correct');
                        });
                    }

                    this._setTimeout(() => {
                        round++;
                        runRound();
                    }, 600);
                });
                options.appendChild(btn);
            });
            area.appendChild(options);
        };

        runRound();
    }

    _getStroopData() {
        // Each: word is one color name, displayed in a DIFFERENT color
        // User must pick the DISPLAY COLOR
        return [
            {
                wordKey: 'color.red',
                displayColor: '#3b82f6',
                options: [
                    { key: 'color.red', isAnswer: false },
                    { key: 'color.blue', isAnswer: true },
                    { key: 'color.green', isAnswer: false },
                    { key: 'color.yellow', isAnswer: false }
                ]
            },
            {
                wordKey: 'color.green',
                displayColor: '#ef4444',
                options: [
                    { key: 'color.blue', isAnswer: false },
                    { key: 'color.green', isAnswer: false },
                    { key: 'color.red', isAnswer: true },
                    { key: 'color.yellow', isAnswer: false }
                ]
            },
            {
                wordKey: 'color.blue',
                displayColor: '#f59e0b',
                options: [
                    { key: 'color.yellow', isAnswer: true },
                    { key: 'color.blue', isAnswer: false },
                    { key: 'color.red', isAnswer: false },
                    { key: 'color.green', isAnswer: false }
                ]
            },
            {
                wordKey: 'color.yellow',
                displayColor: '#22c55e',
                options: [
                    { key: 'color.red', isAnswer: false },
                    { key: 'color.yellow', isAnswer: false },
                    { key: 'color.green', isAnswer: true },
                    { key: 'color.blue', isAnswer: false }
                ]
            },
            {
                wordKey: 'color.red',
                displayColor: '#22c55e',
                options: [
                    { key: 'color.green', isAnswer: true },
                    { key: 'color.red', isAnswer: false },
                    { key: 'color.blue', isAnswer: false },
                    { key: 'color.yellow', isAnswer: false }
                ]
            }
        ];
    }

    // ========== CHALLENGE 6: EMOTIONAL READING ==========

    runEmotionalReading() {
        const area = document.getElementById('challenge-area');
        const scenarios = this._getEmotionData();
        let round = 0;
        let totalScore = 0;
        const played = [];
        const totalRounds = 3;

        const runRound = () => {
            if (round >= totalRounds) {
                this.finishChallenge(totalScore / totalRounds, { rounds: played });
                return;
            }

            area.innerHTML = '';
            const e = scenarios[round];

            // Round counter
            const counter = document.createElement('div');
            counter.className = 'round-counter';
            counter.textContent = `${round + 1}/${totalRounds}`;
            area.appendChild(counter);

            // Emoji
            const emoji = document.createElement('div');
            emoji.className = 'emotion-emoji';
            emoji.textContent = e.emoji;
            area.appendChild(emoji);

            // Scenario text
            const scenario = document.createElement('div');
            scenario.className = 'emotion-scenario';
            scenario.textContent = i18n.t(e.scenarioKey);
            area.appendChild(scenario);

            // Options
            const options = document.createElement('div');
            options.className = 'emotion-options';

            e.options.forEach(opt => {
                const btn = document.createElement('button');
                btn.className = 'emotion-option';
                btn.textContent = i18n.t(opt.key);
                btn.addEventListener('click', () => {
                    if (options.dataset.done) return; // a second Enter must not count twice
                    options.dataset.done = '1';
                    played.push({ ok: opt.correct });
                    options.querySelectorAll('button').forEach(b => b.style.pointerEvents = 'none');

                    if (opt.correct) {
                        btn.classList.add('correct');
                        totalScore += 100;
                    } else {
                        btn.classList.add('wrong');
                        e.options.forEach((o, oi) => {
                            if (o.correct) options.children[oi].classList.add('correct');
                        });
                    }

                    this._setTimeout(() => {
                        round++;
                        runRound();
                    }, 700);
                });
                options.appendChild(btn);
            });
            area.appendChild(options);
        };

        runRound();
    }

    _getEmotionData() {
        return [
            {
                emoji: '😊👋',
                scenarioKey: 'emotion.scenario_1',
                options: [
                    { key: 'emotion.happy', correct: true },
                    { key: 'emotion.angry', correct: false },
                    { key: 'emotion.sad', correct: false },
                    { key: 'emotion.scared', correct: false }
                ]
            },
            {
                emoji: '😤💢',
                scenarioKey: 'emotion.scenario_2',
                options: [
                    { key: 'emotion.surprised', correct: false },
                    { key: 'emotion.frustrated', correct: true },
                    { key: 'emotion.bored', correct: false },
                    { key: 'emotion.happy', correct: false }
                ]
            },
            {
                emoji: '😰💦',
                scenarioKey: 'emotion.scenario_3',
                options: [
                    { key: 'emotion.excited', correct: false },
                    { key: 'emotion.calm', correct: false },
                    { key: 'emotion.anxious', correct: true },
                    { key: 'emotion.proud', correct: false }
                ]
            }
        ];
    }

    // ========== CHALLENGE 7: NUMBER MEMORY ==========

    runNumberMemory() {
        const area = document.getElementById('challenge-area');
        let digitCount = 3;
        let maxDigits = 7;
        let bestCorrect = 0;

        const runRound = () => {
            if (digitCount > maxDigits) {
                // Calculate score: 3 correct=20, 4=40, 5=60, 6=80, 7=100
                const score = Math.round((bestCorrect / maxDigits) * 100);
                this.finishChallenge(score, { best: bestCorrect, missed: null });
                return;
            }

            area.innerHTML = '';

            // Round counter
            const counter = document.createElement('div');
            counter.className = 'round-counter';
            counter.textContent = `${digitCount - 2}/${maxDigits - 2}`;
            area.appendChild(counter);

            // Generate random number
            let num = '';
            for (let i = 0; i < digitCount; i++) {
                num += Math.floor(Math.random() * 10);
            }

            // Display number
            const display = document.createElement('div');
            display.className = 'number-display';
            display.textContent = num;
            area.appendChild(display);

            // Show for (1 + 0.5 * digitCount) seconds
            const showTime = 1000 + digitCount * 500;

            this._setTimeout(() => {
                // Hide number, show input
                display.textContent = '?'.repeat(digitCount);
                display.style.color = 'var(--text-secondary)';

                const inputWrap = document.createElement('div');
                inputWrap.className = 'number-input-wrap';

                const input = document.createElement('input');
                input.type = 'text';
                input.inputMode = 'numeric';
                input.pattern = '[0-9]*';
                input.className = 'number-input';
                input.maxLength = digitCount;
                input.placeholder = '?'.repeat(digitCount);
                input.setAttribute('aria-label', i18n.t('challenge.number_input_label') || 'Enter the number');
                inputWrap.appendChild(input);

                const submit = document.createElement('button');
                submit.className = 'number-submit';
                submit.textContent = i18n.t('button.submit') || 'Submit';
                inputWrap.appendChild(submit);

                area.appendChild(inputWrap);
                input.focus();

                let checked = false;
                const checkAnswer = () => {
                    if (checked) return; // Enter pressed twice must not count twice
                    checked = true;
                    const answer = input.value.trim();
                    if (answer === num) {
                        bestCorrect = digitCount;
                        display.textContent = num;
                        display.style.color = 'var(--success-color)';
                        this._setTimeout(() => {
                            digitCount++;
                            runRound();
                        }, 600);
                    } else {
                        display.textContent = num;
                        display.style.color = 'var(--error-color)';
                        // End number memory
                        this._setTimeout(() => {
                            const score = Math.round((bestCorrect / maxDigits) * 100);
                            this.finishChallenge(score, { best: bestCorrect, missed: digitCount });
                        }, 800);
                    }
                };

                submit.addEventListener('click', checkAnswer);
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') checkAnswer();
                });
            }, showTime);
        };

        runRound();
    }

    // ========== RESULT ==========

    calculateResult() {
        // Transparent composite: arithmetic mean of the seven visible challenge scores.
        this.challengeScore = Math.round(this.scores.reduce((a, b) => a + b, 0) / this.scores.length);

        // GA4
        if (typeof gtag !== 'undefined') {
            gtag('event', 'test_complete', {
                app_name: 'mental-age',
                event_category: 'engagement'
            });
        }

        this.reading = BrainReading.describe(this.scores, this.records);
        this.showScreen('result-screen');
        this.displayResult();
        this.createConfetti();
    }

    displayResult() {
        const scoreEl = document.getElementById('result-score');
        if (scoreEl) scoreEl.textContent = this.challengeScore;

        const context = document.getElementById('result-context');
        if (context) context.textContent = i18n.t('result.score_context').replace('{score}', this.challengeScore);

        this.renderReading();

        // Radar chart
        this.drawRadarChart();

        // Score breakdown
        this.displayScoreBreakdown();

        this.ensureResultAdLoaded();
        this.configureRelatedLinks();
        if (!this.resultViewTracked) {
            this.resultViewTracked = true;
            const params = {
                surface: 'result_screen',
                lang: document.documentElement.lang || 'en'
            };
            this.trackEvent('result_view', params);
            this.trackEvent('mental_age_result_view', params);
        }
    }

    ensureResultAdLoaded() {
        // Auto Ads owns placement and paid-impression measurement.
    }

    // ========== READING OF THIS ROUND ==========

    readingText(key, values = {}) {
        return Object.entries(values).reduce(
            (text, [name, value]) => text.replace(`{${name}}`, value),
            i18n.t(`reading.${key}`)
        );
    }

    // Rounded down, so 1.96 s is never shown as 2.0 s beside "under 2 seconds".
    seconds(ms) {
        return new Intl.NumberFormat(i18n.getCurrentLanguage(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })
            .format(Math.floor(ms / 100) / 10);
    }

    // The measured values of one game.
    recordParts(game) {
        const r = this.records[game];
        const text = (key, values) => this.readingText(`record.${key}`, values);
        const rounds = r.rounds || [];
        const timed = rounds.filter(x => typeof x.ms === 'number');
        const parts = [];
        if (game === 'memory') {
            parts.push(text('squares', { n: r.hits }), text('pick', { s: this.seconds(r.ms) }));
        } else if (game === 'reaction') {
            if (r.ms !== null) parts.push(text('time', { n: Math.floor(r.ms) }));
            if (r.early) parts.push(text('early', { n: r.early }));
        } else if (game === 'number') {
            parts.push(r.best ? text('digits', { n: r.best }) : text('missed', { n: r.missed }));
        } else {
            parts.push(text('right', { n: rounds.filter(x => x.ok).length, t: rounds.length }));
            if (timed.length) parts.push(text('average', { s: this.seconds(timed.reduce((a, x) => a + x.ms, 0) / timed.length) }));
            const timeouts = rounds.filter(x => x.timeout).length;
            const traps = rounds.filter(x => x.trap).length;
            if (timeouts) parts.push(text('timeout', { n: timeouts }));
            if (traps) parts.push(text('trap', { n: traps }));
        }
        return parts.join(' · ');
    }

    renderReading() {
        const reading = this.reading;
        if (!reading) return;
        const text = (key, values) => this.readingText(key, values);
        const el = (tag, className, content) => {
            const node = document.createElement(tag);
            if (className) node.className = className;
            if (content) node.textContent = content;
            return node;
        };
        const gameName = game => i18n.t(`challenge.${game}_title`);
        const scoreOf = game => this.scores[this.challenges.indexOf(game)];
        const list = pairs => {
            const dl = el('dl', 'reading-values');
            pairs.forEach(([name, value]) => {
                const row = el('div');
                row.append(el('dt', '', name), el('dd', '', String(value)));
                dl.append(row);
            });
            return dl;
        };
        const play = (game, withRecord) => {
            const box = el('div', 'reading-game');
            const head = el('p', 'reading-name');
            head.append(el('span', '', gameName(game)), el('strong', '', String(scoreOf(game))));
            box.append(head);
            if (withRecord) box.append(el('p', 'reading-record', this.recordParts(game)));
            box.append(el('p', '', text(`play.${game}_${reading.outcome[game]}`)));
            return box;
        };

        document.getElementById('result-title').textContent = text(`title.${reading.title}`);
        const lead = [text(`spread.${reading.spread}`)];
        if (reading.kind) lead.push(text(`kind.${reading.kind}`));
        document.getElementById('result-tagline').replaceChildren(...lead.map(line => el('span', 'reading-line', line)));

        const cards = document.getElementById('reading-cards');
        cards.replaceChildren();
        if (!reading.even) {
            [['best', reading.tops], ['low', reading.lows]].forEach(([side, games]) => {
                const card = el('section', `reading-card reading-${side}`);
                card.append(el('h2', '', text(`label.${side}${games.length > 1 ? 'Tie' : ''}`)));
                if (games.length <= 2) games.forEach(game => card.append(play(game, true)));
                else card.append(list(games.map(game => [gameName(game), scoreOf(game)])));
                cards.append(card);
            });
        }
        const tip = el('section', 'reading-card reading-tip');
        tip.append(el('h2', '', text('label.tip')));
        if (reading.tip.game) tip.append(el('p', 'reading-record', gameName(reading.tip.game)));
        tip.append(el('p', '', text(`tip.${reading.tip.key}`)));
        cards.append(tip);

        const more = document.getElementById('reading-details');
        const { pace, flow, kinds } = reading;
        const block = (label, ...nodes) => {
            const section = el('section', 'reading-block');
            section.append(el('h3', '', text(`label.${label}`)), ...nodes);
            return section;
        };
        const paceParts = [text('record.right', { n: pace.right, t: pace.total })];
        if (pace.rightAvg !== null) paceParts.push(text('record.rightAvg', { s: this.seconds(pace.rightAvg) }));
        if (pace.wrongAvg !== null) paceParts.push(text('record.wrongAvg', { s: this.seconds(pace.wrongAvg) }));
        if (pace.timeouts) paceParts.push(text('record.timeout', { n: pace.timeouts }));
        const inSeconds = ms => text('record.average', { s: this.seconds(ms) });
        more.replaceChildren(
            block('kinds',
                el('p', 'reading-record', text('record.range', { a: reading.high, b: reading.low })),
                list(['choose', 'hold', 'tap'].map(k => [text(`label.${k}`), Math.round(kinds[k])]))),
            block('pace', el('p', 'reading-record', paceParts.join(' · ')), el('p', '', text(`pace.${pace.key}`))),
            block('flow',
                list([[text('label.firstThree'), Math.round(flow.first)], [text('label.lastThree'), Math.round(flow.last)]]),
                el('p', '', text(`flow.${flow.key}`)),
                list([[text('label.focusFirst'), inSeconds(flow.focusFirst)], [text('label.focusLast'), inSeconds(flow.focusLast)]]),
                el('p', '', text(`flow.${flow.focusKey}`)))
        );
        if (reading.others.length) {
            more.append(block(reading.even ? 'all' : 'others', ...reading.others.map(game => play(game, false))));
        }
        document.getElementById('reading-more-label').textContent = text('label.more');
    }

    clearReading() {
        ['result-title', 'result-tagline', 'reading-cards', 'reading-details', 'scores-list'].forEach(id => {
            document.getElementById(id)?.replaceChildren();
        });
        const more = document.getElementById('reading-more');
        if (more) more.open = false;
    }

    // A theme color for canvas drawing.
    themeColor(name) {
        return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    }

    // ========== RADAR CHART ==========

    drawRadarChart() {
        const canvas = document.getElementById('radar-chart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const cx = w / 2;
        const cy = h / 2;
        const radius = Math.min(w, h) / 2 - 52;

        ctx.clearRect(0, 0, w, h);

        const labels = this.challenges.map((c, i) =>
            i18n.t(`challenge.${c}_name`)
        );
        const values = this.scores.map(s => s / 100);
        const n = labels.length;
        const angleStep = (Math.PI * 2) / n;

        // Draw grid circles
        for (let level = 1; level <= 4; level++) {
            const r = (radius * level) / 4;
            ctx.beginPath();
            for (let i = 0; i <= n; i++) {
                const angle = (i % n) * angleStep - Math.PI / 2;
                const x = cx + r * Math.cos(angle);
                const y = cy + r * Math.sin(angle);
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.strokeStyle = this.themeColor('--t-line-strong');
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        // Draw axis lines
        for (let i = 0; i < n; i++) {
            const angle = i * angleStep - Math.PI / 2;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
            ctx.strokeStyle = this.themeColor('--t-line-strong');
            ctx.lineWidth = 1;
            ctx.stroke();
        }

        // Draw data polygon
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
            const idx = i % n;
            const angle = idx * angleStep - Math.PI / 2;
            const r = radius * values[idx];
            const x = cx + r * Math.cos(angle);
            const y = cy + r * Math.sin(angle);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = this.themeColor('--t-accent');
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = this.themeColor('--t-accent');
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw data points
        for (let i = 0; i < n; i++) {
            const angle = i * angleStep - Math.PI / 2;
            const r = radius * values[i];
            const x = cx + r * Math.cos(angle);
            const y = cy + r * Math.sin(angle);
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fillStyle = this.themeColor('--t-accent');
            ctx.fill();
        }

        // Draw labels
        ctx.fillStyle = this.themeColor('--t-body');
        ctx.font = '12px -apple-system, sans-serif';
        ctx.textAlign = 'center';
        for (let i = 0; i < n; i++) {
            const angle = i * angleStep - Math.PI / 2;
            const labelR = radius + 24;
            const x = cx + labelR * Math.cos(angle);
            const y = cy + labelR * Math.sin(angle);
            const half = ctx.measureText(labels[i]).width / 2 + 4; // keep long names inside the canvas
            ctx.fillText(labels[i], Math.min(w - half, Math.max(half, x)), y + 4);
        }
    }

    displayScoreBreakdown() {
        const list = document.getElementById('scores-list');
        if (!list) return;
        list.innerHTML = '';

        this.challenges.forEach((c, i) => {
            const row = document.createElement('div');
            row.className = 'score-row';

            const icon = document.createElement('div');
            icon.className = 'score-icon';
            icon.textContent = this.challengeIcons[i];

            const info = document.createElement('div');
            info.className = 'score-info';

            const name = document.createElement('div');
            name.className = 'score-name';
            name.textContent = i18n.t(`challenge.${c}_title`);

            const record = document.createElement('div');
            record.className = 'score-record';
            record.textContent = this.recordParts(c);

            const bar = document.createElement('div');
            bar.className = 'score-bar';
            const fill = document.createElement('div');
            fill.className = 'score-bar-fill';
            fill.style.width = '0%';
            bar.appendChild(fill);

            info.appendChild(name);
            info.appendChild(record);
            info.appendChild(bar);

            const value = document.createElement('div');
            value.className = 'score-value';
            value.textContent = this.scores[i];

            row.appendChild(icon);
            row.appendChild(info);
            row.appendChild(value);
            list.appendChild(row);

            // Animate bar fill
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    fill.style.width = this.scores[i] + '%';
                });
            });
        });
    }

    // ========== CONFETTI ==========

    createConfetti() {
        const container = document.getElementById('confetti-container');
        if (!container) return;
        container.innerHTML = '';

        const colors = ['#e040fb', '#ff69f8', '#00d4ff', '#ff6b6b', '#4ecdc4', '#ffd93d'];

        for (let i = 0; i < 30; i++) {
            const confetti = document.createElement('div');
            confetti.className = 'confetti';
            confetti.style.left = Math.random() * 100 + '%';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.animationDelay = Math.random() * 0.5 + 's';
            container.appendChild(confetti);
            setTimeout(() => confetti.remove(), 3500);
        }
    }

    // ========== SHARING ==========

    shareTwitter() {
        const template = i18n.t('share.twitterText') || 'I scored {score}/100 across seven brain mini-games. Try the same challenge!';
        const text = template
            .replace('{score}', this.challengeScore);
        const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(window.location.href)}`;
        window.open(url, '_blank', 'width=550,height=420');

        if (typeof gtag !== 'undefined') {
            gtag('event', 'share', { method: 'twitter' });
        }
    }

    shareFacebook() {
        const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`;
        window.open(url, '_blank', 'width=550,height=420');

        if (typeof gtag !== 'undefined') {
            gtag('event', 'share', { method: 'facebook' });
        }
    }

    shareCopy() {
        const template = i18n.t('share.copyText') || 'I scored {score}/100 across seven brain mini-games. {url}';
        const text = template
            .replace('{score}', this.challengeScore)
            .replace('{url}', window.location.href);

        navigator.clipboard.writeText(text).then(() => {
            alert(i18n.t('message.copy_success') || 'Copied!');
            if (typeof gtag !== 'undefined') {
                gtag('event', 'share', { method: 'copy' });
            }
        }).catch(() => {
            alert(i18n.t('message.copy_error') || 'Copy failed.');
        });
    }

    downloadImage() {
        const canvas = document.getElementById('result-canvas');
        if (!canvas) return;

        this.drawResultImage(canvas);

        // Download
        const link = document.createElement('a');
        link.download = 'brain-challenge-result.png';
        link.href = canvas.toDataURL('image/png');
        link.click();

        if (typeof gtag !== 'undefined') {
            gtag('event', 'download_image', {
                event_category: 'engagement'
            });
        }
    }

    // The picture people save: headline, the two key sentences and the seven scores.
    drawResultImage(canvas) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        const c = name => this.themeColor(name);
        const fonts = getComputedStyle(document.body).fontFamily || 'sans-serif';
        const { title, spread, kind } = this.reading;
        const lead = [this.readingText(`spread.${spread}`)];
        if (kind) lead.push(this.readingText(`kind.${kind}`));

        ctx.fillStyle = c('--t-bg');
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = c('--t-surface');
        ctx.fillRect(40, 40, w - 80, h - 80);
        ctx.fillStyle = c('--t-accent');
        ctx.fillRect(40, 40, w - 80, 10);
        ctx.textAlign = 'center';

        ctx.fillStyle = c('--t-muted');
        ctx.font = `600 30px ${fonts}`;
        ctx.fillText(i18n.t('share.canvasSubtitle'), w / 2, 112);
        ctx.fillStyle = c('--t-ink');
        ctx.font = `800 130px ${fonts}`;
        ctx.fillText(String(this.challengeScore), w / 2, 240);

        let y = this.fitCanvasText(ctx, title && this.readingText(`title.${title}`), { x: w / 2, y: 312, width: w - 180, size: 48, weight: 800, lines: 2, fonts });
        ctx.fillStyle = c('--t-body');
        lead.forEach(line => {
            y = this.fitCanvasText(ctx, line, { x: w / 2, y: y + 14, width: w - 180, size: 30, weight: 400, lines: 3, fonts });
        });

        const top = 690;
        const rowH = 43;
        this.challenges.forEach((game, i) => {
            const rowY = top + i * rowH;
            ctx.textAlign = 'left';
            ctx.fillStyle = c('--t-body');
            this.fitCanvasText(ctx, i18n.t(`challenge.${game}_title`), { x: 90, y: rowY + 20, width: 400, size: 26, weight: 600, lines: 1, fonts });
            ctx.fillStyle = c('--t-track');
            ctx.fillRect(510, rowY, 390, 22);
            ctx.fillStyle = c('--t-accent');
            ctx.fillRect(510, rowY, 390 * this.scores[i] / 100, 22);
            ctx.textAlign = 'right';
            ctx.fillStyle = c('--t-ink');
            ctx.font = `700 26px ${fonts}`;
            ctx.fillText(String(this.scores[i]), 990, rowY + 20);
        });

        ctx.textAlign = 'center';
        ctx.fillStyle = c('--t-muted');
        ctx.font = `600 24px ${fonts}`;
        ctx.fillText('dopabrain.com/mental-age/', w / 2, h - 62);
    }

    // Draws wrapped text no taller than `lines`, shrinking it when needed. Returns the y after the last line.
    fitCanvasText(ctx, text, { x, y, width, size, weight, lines, fonts }) {
        let rows;
        for (let px = size; ; px -= 2) {
            ctx.font = `${weight} ${px}px ${fonts}`;
            rows = this.wrapCanvasText(ctx, text, width);
            if ((rows.length <= lines && rows.every(row => ctx.measureText(row).width <= width)) || px <= 16) {
                rows.forEach((row, i) => ctx.fillText(row, x, y + i * px * 1.35));
                return y + rows.length * px * 1.35;
            }
        }
    }

    wrapCanvasText(ctx, text, width) {
        const lang = i18n.getCurrentLanguage();
        let words;
        if ((lang === 'ja' || lang === 'zh') && window.Intl && Intl.Segmenter) {
            // No spaces to break at; punctuation stays with the word before it.
            words = [];
            for (const { segment, isWordLike } of new Intl.Segmenter(lang, { granularity: 'word' }).segment(text)) {
                if (!isWordLike && words.length && !/[「“（]/.test(segment)) words[words.length - 1] += segment;
                else words.push(segment);
            }
        } else {
            words = lang === 'ja' || lang === 'zh' ? [...text] : text.split(/(?<= )/);
        }
        const rows = [''];
        words.forEach(word => {
            const next = rows[rows.length - 1] + word;
            if (rows[rows.length - 1] && ctx.measureText(next.trimEnd()).width > width) rows.push(word);
            else rows[rows.length - 1] = next;
        });
        return rows.map(row => row.trim());
    }

    // ========== THEME ==========

    initTheme() {
        const themeToggle = document.getElementById('theme-toggle');
        const html = document.documentElement;

        const savedTheme = localStorage.getItem('app-theme') || 'light';
        html.setAttribute('data-theme', savedTheme);
        this.updateThemeButton(savedTheme);

        if (themeToggle) {
            themeToggle.addEventListener('click', () => {
                const current = html.getAttribute('data-theme') || 'dark';
                const next = current === 'dark' ? 'light' : 'dark';
                html.setAttribute('data-theme', next);
                localStorage.setItem('app-theme', next);
                this.updateThemeButton(next);
                if (this.challengeScore !== null) this.drawRadarChart();
            });
        }
    }

    updateThemeButton(theme) {
        const btn = document.getElementById('theme-toggle');
        if (btn) {
            btn.textContent = theme === 'dark' ? '\u2600\ufe0f' : '\ud83c\udf19';
            btn.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
        }
    }

    // ========== SERVICE WORKER ==========

    setupServiceWorker() {
        if ('serviceWorker' in navigator) {
            // Parent or project-level SW
        }
    }
}

// Start app
let app;
document.addEventListener('DOMContentLoaded', () => {
    app = new BrainChallengeApp();
});
