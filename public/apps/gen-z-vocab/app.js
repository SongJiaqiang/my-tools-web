(() => {
  'use strict';

  const WORDS = window.VOCAB_WORDS || [];
  const CATEGORIES = window.VOCAB_CATEGORIES || [];
  const WORD_MAP = new Map(WORDS.map(w => [w.uid, w]));
  const CAT_MAP = new Map(CATEGORIES.map(c => [c.id, c]));

  const STORAGE_KEY = 'genz_vocab_lab_v1';
  const RANKS = [
    { xp: 0, name: 'Normie' },
    { xp: 100, name: 'Lurker' },
    { xp: 300, name: 'Valid' },
    { xp: 700, name: 'Main Character' },
    { xp: 1400, name: 'Goated' },
    { xp: 2500, name: 'God-Tier' },
  ];

  // ---------- Persistent State ----------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      theme: 'dark',
      sound: true,
      slowSpeech: false,
      xp: 0,
      streak: 1,
      lastStudyDate: todayKey(),
      matchBestMs: null,
      progress: {}, // uid -> { status: 'to_learn'|'learning'|'mastered', intervalDays, dueAt, reps, bookmarked }
    };
  }

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  let state = loadState();
  if (!state.progress) state.progress = {};

  function saveState() {
    // Update daily streak if active today
    const today = todayKey();
    if (state.lastStudyDate !== today) {
      const prev = new Date(state.lastStudyDate + 'T00:00:00');
      const now = new Date(today + 'T00:00:00');
      const diffDays = Math.round((now - prev) / 86400000);
      state.streak = diffDays === 1 ? (state.streak || 0) + 1 : 1;
      state.lastStudyDate = today;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function getProg(uid) {
    if (!state.progress[uid]) {
      state.progress[uid] = { status: 'to_learn', intervalDays: 0, dueAt: 0, reps: 0, bookmarked: false };
    }
    return state.progress[uid];
  }

  function addXP(amount) {
    state.xp = (state.xp || 0) + amount;
    saveState();
    updateDashboard();
  }

  // ---------- Web Audio SFX & Speech Synthesis ----------
  let audioCtx = null;
  function playSfx(kind) {
    if (!state.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      const tone = (freq, dur, type = 'sine', gain = 0.12, delay = 0) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + delay);
        g.gain.setValueAtTime(0.0001, now + delay);
        g.gain.exponentialRampToValueAtTime(gain, now + delay + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
        osc.connect(g);
        g.connect(audioCtx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.02);
      };
      if (kind === 'flip') {
        tone(420, 0.08, 'triangle', 0.09);
        tone(640, 0.09, 'sine', 0.07, 0.03);
      } else if (kind === 'ok') {
        tone(587.3, 0.14, 'sine', 0.12, 0);
        tone(880, 0.22, 'sine', 0.13, 0.07);
      } else if (kind === 'wrong') {
        tone(220, 0.14, 'sawtooth', 0.07, 0);
        tone(175, 0.18, 'sawtooth', 0.07, 0.08);
      } else if (kind === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.24, 'triangle', 0.12, i * 0.075));
      } else if (kind === 'pop') {
        tone(520, 0.07, 'sine', 0.08);
      }
    } catch (_) {}
  }

  function speakText(text) {
    if (!('speechSynthesis' in window)) {
      showToast('Browser speech synthesis unavailable');
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/💀/g, '').replace(/—/g, ', '));
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(v => /en[-_]US/i.test(v.lang) && /Samantha|Ava|Google US|Natural/i.test(v.name))
      || voices.find(v => /en[-_]US/i.test(v.lang))
      || voices.find(v => /^en/i.test(v.lang));
    if (preferred) u.voice = preferred;
    u.lang = 'en-US';
    u.rate = state.slowSpeech ? 0.80 : 1.0;
    window.speechSynthesis.speak(u);
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
  }

  // ---------- Global Filters & App Mode ----------
  const ui = {
    mode: 'flashcards',
    vol: 'all', // 'all' | 1 | 2
    cat: 0,     // 0 = all, 1..5
    fcDeckMode: 'srs',
    fcQueue: [],
    fcIndex: 0,
    fcFlipped: false,
    quizType: 'meaning',
    quizQuestions: [],
    quizIdx: 0,
    quizScore: 0,
    quizCombo: 0,
    quizMissed: [],
    quizAnswered: false,
    matchTiles: [],
    matchSelected: null,
    matchMatchedCount: 0,
    matchStartMs: 0,
    matchTimerId: null,
    typingPool: [],
    typingWord: null,
    typingHintLevel: 0,
    typingStreak: 0,
    typingSolved: 0,
    vaultStatus: 'all',
    vaultQuery: '',
    vaultScope: 'all',     // 'all' | 'word' | 'example' | 'meaning'
    vaultSort: 'default',  // 'default' | 'az' | 'za' | 'len_asc' | 'len_desc'
    vaultView: 'list',     // 'list' | 'grid'
    detailList: [],
    detailIdx: 0,
    gsResults: [],
    gsActiveIdx: 0,
  };

  function getLetterCount(term) {
    // Count alphanumeric letters in the term (ignoring spaces, punctuation, emoji)
    const stripped = String(term).replace(/[^a-zA-Z0-9]/g, '');
    return stripped.length;
  }

  function getScopedWords() {
    return WORDS.filter(w => {
      if (ui.vol !== 'all' && w.vol !== Number(ui.vol)) return false;
      if (ui.cat !== 0 && w.chapter !== ui.cat) return false;
      return true;
    });
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function highlightExample(text, highlights) {
    let safe = escapeHtml(text);
    const sorted = (highlights || []).slice().sort((a, b) => b.length - a.length);
    for (const h of sorted) {
      const esc = escapeHtml(h).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      safe = safe.replace(new RegExp(`(${esc})`, 'gi'), '<span class="slang-hl">$1</span>');
    }
    return safe;
  }

  function blankOutExample(text, highlights) {
    let safe = escapeHtml(text);
    const sorted = (highlights || []).slice().sort((a, b) => b.length - a.length);
    let replaced = false;
    for (const h of sorted) {
      const esc = escapeHtml(h).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(esc, 'gi');
      if (re.test(safe)) {
        safe = safe.replace(re, '<span class="blank-slot">________</span>');
        replaced = true;
      }
    }
    if (!replaced) safe += ' <span class="blank-slot">________</span>';
    return safe;
  }

  function renderWordFamilyChips(container, chips) {
    container.innerHTML = (chips || []).map(c =>
      `<span class="wf-chip"><span class="wf-pos">${escapeHtml(c.pos)}</span><span>${escapeHtml(c.forms)}</span></span>`
    ).join('');
  }

  function renderChatBubbles(container, word) {
    const bubbles = word.bubbles || [{ speaker: 'A', name: 'Maya', text: word.example }];
    container.innerHTML = bubbles.map((b, i) => {
      const isRight = bubbles.length > 1 && i === 1;
      return `
        <div class="chat-row ${isRight ? 'right' : ''}">
          <span class="chat-sender">${escapeHtml(b.name)}</span>
          <div class="chat-bubble">${highlightExample(b.text, word.highlights)}</div>
        </div>
      `;
    }).join('');
  }

  // ---------- Dashboard & Category Pills ----------
  function renderCategoryPills() {
    const wrap = document.getElementById('categoryPills');
    const pills = [
      `<button class="cat-pill ${ui.cat === 0 ? 'active' : ''}" data-cat="0" style="--cat-color: var(--accent)">✨ All Categories</button>`
    ];
    for (const c of CATEGORIES) {
      pills.push(
        `<button class="cat-pill ${ui.cat === c.id ? 'active' : ''}" data-cat="${c.id}" style="--cat-color: ${c.color}">${c.emoji} ${escapeHtml(c.short)}</button>`
      );
    }
    wrap.innerHTML = pills.join('');
    wrap.querySelectorAll('.cat-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.cat = Number(btn.dataset.cat);
        playSfx('pop');
        renderCategoryPills();
        onScopeChanged();
      });
    });
  }

  function updateDashboard() {
    const scoped = getScopedWords();
    let mastered = 0, learning = 0, toLearn = 0, due = 0;
    const now = Date.now();
    for (const w of scoped) {
      const p = getProg(w.uid);
      if (p.status === 'mastered') mastered++;
      else if (p.status === 'learning') learning++;
      else toLearn++;
      if (p.status !== 'mastered' || (p.dueAt && p.dueAt <= now)) due++;
    }
    const pct = scoped.length ? Math.round((mastered / scoped.length) * 100) : 0;
    document.getElementById('masteryPct').textContent = `${pct}%`;
    document.getElementById('masteryRing').style.strokeDashoffset = String(113.1 * (1 - pct / 100));
    document.getElementById('masteryCount').textContent = `${mastered} / ${scoped.length} Mastered`;
    document.getElementById('learningSub').textContent = `${learning} learning · ${toLearn} to learn`;
    document.getElementById('dueBadge').textContent = String(due);
    const allBadge = document.getElementById('allWordsBadge');
    if (allBadge) allBadge.textContent = String(scoped.length);
    document.getElementById('streakCount').textContent = `${state.streak || 1} Day${(state.streak || 1) > 1 ? 's' : ''}`;
    document.getElementById('xpCount').textContent = `${state.xp || 0} XP`;

    let rank = RANKS[0].name;
    for (const r of RANKS) { if ((state.xp || 0) >= r.xp) rank = r.name; }
    document.getElementById('rankLabel').textContent = `Rank: ${rank}`;
  }

  function onScopeChanged() {
    updateDashboard();
    buildFlashcardQueue();
    if (ui.mode === 'quiz') startQuizRound();
    if (ui.mode === 'match') startMatchGame();
    if (ui.mode === 'typing') nextTypingWord(true);
    if (ui.mode === 'vault') renderVault();
  }

  // ---------- MODE 1: FLASHCARDS ----------
  function buildFlashcardQueue(customList = null) {
    let list = customList ? customList.slice() : getScopedWords();
    const now = Date.now();
    if (!customList) {
      if (ui.fcDeckMode === 'to_learn') {
        list = list.filter(w => getProg(w.uid).status !== 'mastered');
      } else if (ui.fcDeckMode === 'bookmarked') {
        list = list.filter(w => getProg(w.uid).bookmarked);
      } else if (ui.fcDeckMode === 'srs') {
        // Priority: due learning -> to_learn -> due mastered -> everything else
        const dueLearning = list.filter(w => { const p = getProg(w.uid); return p.status === 'learning' && p.dueAt <= now; });
        const fresh = list.filter(w => getProg(w.uid).status === 'to_learn');
        const dueMastered = list.filter(w => { const p = getProg(w.uid); return p.status === 'mastered' && p.dueAt <= now; });
        const rest = list.filter(w => !dueLearning.includes(w) && !fresh.includes(w) && !dueMastered.includes(w));
        list = [...dueLearning, ...fresh, ...dueMastered, ...rest];
      } else {
        list = shuffle(list);
      }
    }
    ui.fcQueue = list;
    ui.fcIndex = 0;
    ui.fcFlipped = false;
    renderFlashcard();
  }

  function renderFlashcard() {
    const cardEl = document.getElementById('fcCard');
    cardEl.classList.toggle('flipped', ui.fcFlipped);
    document.getElementById('fcHintBox').classList.add('hidden');

    if (!ui.fcQueue.length) {
      document.getElementById('fcCounter').textContent = '0 / 0';
      document.getElementById('fcTerm').textContent = 'No cards in this filter!';
      document.getElementById('fcEmoji').textContent = '🎉';
      document.getElementById('fcVolTag').textContent = 'DONE';
      document.getElementById('fcCatTag').textContent = 'Switch filter or volume to keep studying';
      document.getElementById('fcStatusTag').textContent = 'Clear';
      return;
    }

    const w = ui.fcQueue[ui.fcIndex];
    const p = getProg(w.uid);
    const volLabel = `VOL ${w.vol} · #${String(w.num).padStart(2, '0')}`;

    document.getElementById('fcCounter').textContent = `${ui.fcIndex + 1} / ${ui.fcQueue.length}`;
    document.getElementById('fcVolTag').textContent = volLabel;
    document.getElementById('fcVolTagBack').textContent = volLabel;
    document.getElementById('fcCatTag').textContent = w.category;

    const stEl = document.getElementById('fcStatusTag');
    stEl.className = `status-dot-tag st-${p.status}`;
    stEl.textContent = p.status === 'mastered' ? '✓ Mastered' : (p.status === 'learning' ? '● Learning' : '○ To Learn');

    const bmBtn = document.getElementById('fcBookmarkBtn');
    bmBtn.textContent = p.bookmarked ? '★' : '☆';
    bmBtn.classList.toggle('bookmarked', !!p.bookmarked);

    document.getElementById('fcEmoji').textContent = w.emoji;
    document.getElementById('fcTerm').textContent = w.term;
    document.getElementById('fcBackTerm').textContent = w.term;

    // Hint preview
    document.getElementById('fcHintPhoto').src = w.photo;
    renderWordFamilyChips(document.getElementById('fcHintChips'), w.wordFamily);

    // Back content
    document.getElementById('fcPhoto').src = w.photo;
    document.getElementById('fcPhotoBadge').textContent = `📸 ${w.photoCaption || w.category}`;
    document.getElementById('fcMeaning').textContent = w.meaning;
    renderWordFamilyChips(document.getElementById('fcWordFamily'), w.wordFamily);
    renderChatBubbles(document.getElementById('fcChatBubbles'), w);
  }

  function flipFlashcard() {
    if (!ui.fcQueue.length) return;
    ui.fcFlipped = !ui.fcFlipped;
    playSfx('flip');
    document.getElementById('fcCard').classList.toggle('flipped', ui.fcFlipped);
  }

  function rateFlashcard(rating) {
    if (!ui.fcQueue.length) return;
    const w = ui.fcQueue[ui.fcIndex];
    const p = getProg(w.uid);
    const DAY = 86400000;
    const now = Date.now();
    p.reps = (p.reps || 0) + 1;

    if (rating === 'again') {
      p.status = 'learning';
      p.intervalDays = 0;
      p.dueAt = now;
      // Re-insert 3 cards ahead so you actually practice it again soon!
      const insertAt = Math.min(ui.fcQueue.length, ui.fcIndex + 4);
      ui.fcQueue.splice(insertAt, 0, w);
      playSfx('wrong');
      showToast('Re-queued in 3 cards — you got this!');
    } else if (rating === 'hard') {
      p.status = 'learning';
      p.intervalDays = 1;
      p.dueAt = now + 1 * DAY;
      addXP(10);
      playSfx('pop');
      showToast('Scheduled in 1 day (+10 XP)');
    } else if (rating === 'good') {
      p.status = p.reps >= 2 ? 'mastered' : 'learning';
      p.intervalDays = 3;
      p.dueAt = now + 3 * DAY;
      addXP(15);
      playSfx('ok');
      showToast(p.status === 'mastered' ? 'Marked Mastered! (+15 XP)' : 'Scheduled in 3 days (+15 XP)');
    } else if (rating === 'easy') {
      p.status = 'mastered';
      p.intervalDays = 7;
      p.dueAt = now + 7 * DAY;
      addXP(20);
      playSfx('ok');
      showToast('Mastered! Next review in 7 days (+20 XP)');
    }

    saveState();
    updateDashboard();
    ui.fcFlipped = false;
    ui.fcIndex = (ui.fcIndex + 1) % ui.fcQueue.length;
    renderFlashcard();
  }

  // ---------- MODE 2: QUIZ ARENA ----------
  function startQuizRound() {
    const pool = getScopedWords();
    if (pool.length < 4) {
      showToast('Need at least 4 words in current filter for quiz');
      return;
    }
    const picks = shuffle(pool).slice(0, Math.min(10, pool.length));
    ui.quizQuestions = picks.map(target => {
      const distractors = shuffle(pool.filter(x => x.uid !== target.uid)).slice(0, 3);
      return { target, options: shuffle([target, ...distractors]) };
    });
    ui.quizIdx = 0;
    ui.quizScore = 0;
    ui.quizCombo = 0;
    ui.quizMissed = [];
    ui.quizAnswered = false;
    document.getElementById('quizActiveView').classList.remove('hidden');
    document.getElementById('quizSummaryView').classList.add('hidden');
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const q = ui.quizQuestions[ui.quizIdx];
    const total = ui.quizQuestions.length;
    ui.quizAnswered = false;

    document.getElementById('quizProgress').textContent = `Q ${ui.quizIdx + 1} / ${total}`;
    document.getElementById('quizCombo').textContent = `🔥 ${ui.quizCombo}× Streak`;
    document.getElementById('quizBarFill').style.width = `${((ui.quizIdx + 1) / total) * 100}%`;
    document.getElementById('quizFeedback').classList.add('hidden');

    document.getElementById('quizPhoto').src = q.target.photo;
    document.getElementById('quizCatBadge').textContent = `Vol ${q.target.vol} · ${q.target.category}`;

    const kicker = document.getElementById('quizKicker');
    const qEl = document.getElementById('quizQuestion');
    const audioBtn = document.getElementById('quizAudioPlay');
    audioBtn.classList.add('hidden');

    if (ui.quizType === 'meaning') {
      kicker.textContent = '📖 WHICH GEN-Z TERM MATCHES THIS MEANING?';
      qEl.textContent = q.target.meaning;
    } else if (ui.quizType === 'context') {
      kicker.textContent = '💬 FILL IN THE MISSING SLANG IN THIS CHAT:';
      qEl.innerHTML = blankOutExample(q.target.example, q.target.highlights);
    } else {
      kicker.textContent = '🎧 LISTEN TO THE SENTENCE & PICK THE TERM YOU HEAR:';
      qEl.textContent = 'Click Play and identify the Gen-Z vocabulary word used!';
      audioBtn.classList.remove('hidden');
      speakText(q.target.example);
    }

    const optsWrap = document.getElementById('quizOptions');
    optsWrap.innerHTML = q.options.map((opt, idx) => `
      <button class="quiz-opt" data-uid="${opt.uid}" data-idx="${idx}">
        <span class="opt-key">${idx + 1}</span>
        <span>${opt.emoji} ${escapeHtml(opt.term)}</span>
      </button>
    `).join('');

    optsWrap.querySelectorAll('.quiz-opt').forEach(btn => {
      btn.addEventListener('click', () => handleQuizAnswer(btn.dataset.uid));
    });
  }

  function handleQuizAnswer(chosenUid) {
    if (ui.quizAnswered) return;
    ui.quizAnswered = true;
    const q = ui.quizQuestions[ui.quizIdx];
    const correct = chosenUid === q.target.uid;

    document.querySelectorAll('#quizOptions .quiz-opt').forEach(btn => {
      btn.disabled = true;
      if (btn.dataset.uid === q.target.uid) btn.classList.add('opt-correct');
      else if (btn.dataset.uid === chosenUid) btn.classList.add('opt-wrong');
      else btn.classList.add('opt-dim');
    });

    const p = getProg(q.target.uid);
    if (correct) {
      ui.quizScore++;
      ui.quizCombo++;
      const gain = 15 + Math.min(20, ui.quizCombo * 3);
      addXP(gain);
      if (p.status === 'to_learn') p.status = 'learning';
      saveState();
      playSfx('ok');
      document.getElementById('fbTitle').textContent = `✅ Correct! (+${gain} XP)`;
    } else {
      ui.quizCombo = 0;
      ui.quizMissed.push(q.target);
      p.status = 'learning';
      saveState();
      playSfx('wrong');
      document.getElementById('fbTitle').textContent = `❌ The answer was: ${q.target.term}`;
    }

    document.getElementById('quizCombo').textContent = `🔥 ${ui.quizCombo}× Streak`;
    document.getElementById('fbExplain').innerHTML = `<strong>${escapeHtml(q.target.term)}:</strong> ${escapeHtml(q.target.meaning)} — <em>"${escapeHtml(q.target.example)}"</em>`;
    document.getElementById('quizFeedback').classList.remove('hidden');
    document.getElementById('quizNextBtn').textContent = ui.quizIdx === ui.quizQuestions.length - 1 ? 'See Results 🏆' : 'Next Question →';
    updateDashboard();
  }

  function showQuizSummary() {
    document.getElementById('quizActiveView').classList.add('hidden');
    document.getElementById('quizSummaryView').classList.remove('hidden');
    const total = ui.quizQuestions.length;
    const pct = Math.round((ui.quizScore / total) * 100);
    playSfx('win');

    document.getElementById('summaryEmoji').textContent = pct >= 90 ? '🏆' : (pct >= 70 ? '🔥' : '💪');
    document.getElementById('summaryHeadline').textContent = pct === 100 ? 'Effortless 10/10 — Left No Crumbs!' : (pct >= 70 ? 'Slayed That Round!' : 'Keep Locking In!');
    document.getElementById('summarySub').textContent = `You scored ${ui.quizScore} / ${total} (${pct}%).`;

    const missedWrap = document.getElementById('summaryMissedWrap');
    const reviewBtn = document.getElementById('summaryReviewMissedBtn');
    if (ui.quizMissed.length) {
      missedWrap.classList.remove('hidden');
      reviewBtn.classList.remove('hidden');
      document.getElementById('summaryMissedChips').innerHTML = ui.quizMissed
        .map(w => `<span class="missed-chip">${w.emoji} ${escapeHtml(w.term)}</span>`).join('');
    } else {
      missedWrap.classList.add('hidden');
      reviewBtn.classList.add('hidden');
    }
  }

  // ---------- MODE 3: MATCH SPRINT ----------
  function startMatchGame() {
    clearInterval(ui.matchTimerId);
    const pool = getScopedWords();
    const picks = shuffle(pool).slice(0, Math.min(6, pool.length));
    const tiles = [];
    for (const w of picks) {
      tiles.push({ id: `t-${w.uid}`, uid: w.uid, kind: 'term', text: `${w.emoji} ${w.term}` });
      tiles.push({ id: `m-${w.uid}`, uid: w.uid, kind: 'meaning', text: w.meaning });
    }
    ui.matchTiles = shuffle(tiles);
    ui.matchSelected = null;
    ui.matchMatchedCount = 0;
    ui.matchStartMs = performance.now();

    document.getElementById('matchWinBox').classList.add('hidden');
    document.getElementById('matchGrid').classList.remove('hidden');
    document.getElementById('matchPairs').textContent = `0 / ${picks.length}`;
    document.getElementById('matchBest').textContent = state.matchBestMs ? `${(state.matchBestMs / 1000).toFixed(1)}s` : '--';

    const grid = document.getElementById('matchGrid');
    grid.innerHTML = ui.matchTiles.map((t, idx) => `
      <button class="match-tile tile-${t.kind}" data-idx="${idx}">
        <span>${escapeHtml(t.text)}</span>
      </button>
    `).join('');

    grid.querySelectorAll('.match-tile').forEach(btn => {
      btn.addEventListener('click', () => handleMatchClick(Number(btn.dataset.idx), btn));
    });

    ui.matchTimerId = setInterval(() => {
      const sec = (performance.now() - ui.matchStartMs) / 1000;
      document.getElementById('matchTimer').textContent = `${sec.toFixed(1)}s`;
    }, 100);
  }

  function handleMatchClick(idx, el) {
    const tile = ui.matchTiles[idx];
    if (el.classList.contains('matched')) return;

    if (!ui.matchSelected) {
      ui.matchSelected = { idx, tile, el };
      el.classList.add('selected');
      playSfx('pop');
      return;
    }

    if (ui.matchSelected.idx === idx) {
      el.classList.remove('selected');
      ui.matchSelected = null;
      return;
    }

    const first = ui.matchSelected;
    ui.matchSelected = null;

    if (first.tile.uid === tile.uid && first.tile.kind !== tile.kind) {
      first.el.classList.remove('selected');
      first.el.classList.add('matched');
      el.classList.add('matched');
      ui.matchMatchedCount++;
      playSfx('ok');
      const totalPairs = ui.matchTiles.length / 2;
      document.getElementById('matchPairs').textContent = `${ui.matchMatchedCount} / ${totalPairs}`;

      if (ui.matchMatchedCount === totalPairs) {
        clearInterval(ui.matchTimerId);
        const elapsed = performance.now() - ui.matchStartMs;
        let recordMsg = '';
        if (!state.matchBestMs || elapsed < state.matchBestMs) {
          state.matchBestMs = elapsed;
          recordMsg = ' 🏆 New Personal Best!';
        }
        addXP(60);
        playSfx('win');
        document.getElementById('matchBest').textContent = `${(state.matchBestMs / 1000).toFixed(1)}s`;
        document.getElementById('matchGrid').classList.add('hidden');
        document.getElementById('matchWinBox').classList.remove('hidden');
        document.getElementById('matchWinTitle').textContent = `Board Cleared in ${(elapsed / 1000).toFixed(1)}s!`;
        document.getElementById('matchWinSub').textContent = `+60 XP earned.${recordMsg}`;
      }
    } else {
      first.el.classList.remove('selected');
      first.el.classList.add('wrong');
      el.classList.add('wrong');
      playSfx('wrong');
      setTimeout(() => {
        first.el.classList.remove('wrong');
        el.classList.remove('wrong');
      }, 360);
    }
  }

  // ---------- MODE 4: CHAT CLOZE (TYPING RECALL) ----------
  function nextTypingWord(resetPool = false) {
    if (resetPool || !ui.typingPool.length) {
      ui.typingPool = shuffle(getScopedWords());
    }
    const w = ui.typingPool.pop();
    ui.typingWord = w;
    ui.typingHintLevel = 0;

    document.getElementById('typePhoto').src = w.photo;
    document.getElementById('typeCatBadge').textContent = `Vol ${w.vol} · ${w.category}`;
    document.getElementById('typeSentence').innerHTML = blankOutExample(w.example, w.highlights);
    document.getElementById('typeMeaning').textContent = w.meaning;

    const inp = document.getElementById('typeInput');
    inp.value = '';
    inp.focus();
    const fb = document.getElementById('typeFeedback');
    fb.className = 'type-feedback hidden';
  }

  function normalizeAns(s) {
    return String(s).toLowerCase().replace(/[’'`".,!?;:—–-]/g, '').replace(/\s+/g, ' ').trim();
  }

  function checkTypingAnswer(e) {
    e.preventDefault();
    const w = ui.typingWord;
    if (!w) return;
    const raw = document.getElementById('typeInput').value;
    const userNorm = normalizeAns(raw);
    if (!userNorm) return;

    // Accept the main term, base before slash/parens, or any highlight form used in the sentence!
    const valid = new Set([normalizeAns(w.term)]);
    w.term.split('/').forEach(part => valid.add(normalizeAns(part.replace(/\([^)]*\)/g, ''))));
    valid.add(normalizeAns(w.term.replace(/\([^)]*\)/g, '')));
    (w.highlights || []).forEach(h => valid.add(normalizeAns(h)));

    const fb = document.getElementById('typeFeedback');
    if (valid.has(userNorm)) {
      ui.typingStreak++;
      ui.typingSolved++;
      addXP(20);
      const p = getProg(w.uid);
      if (p.status === 'to_learn') p.status = 'learning';
      saveState();
      playSfx('ok');
      document.getElementById('typeStreak').textContent = `🔥 ${ui.typingStreak} Streak`;
      document.getElementById('typeScore').textContent = `Solved: ${ui.typingSolved}`;
      document.getElementById('typeSentence').innerHTML = highlightExample(w.example, w.highlights);
      fb.className = 'type-feedback ok';
      fb.textContent = `✅ Nailed it! "${w.term}" (+20 XP) — Loading next...`;
      setTimeout(() => nextTypingWord(false), 1250);
    } else {
      ui.typingStreak = 0;
      document.getElementById('typeStreak').textContent = `🔥 0 Streak`;
      playSfx('wrong');
      fb.className = 'type-feedback err';
      fb.textContent = `Not quite — try a Letter Hint or check the meaning clue!`;
    }
  }

  // ---------- MODE 5: ALL VOCABULARY LIST & VAULT ----------
  function matchesVaultQuery(w, q, scope) {
    if (!q) return true;
    const termHay = `${w.term} ${w.wordFamilyRaw || ''}`.toLowerCase();
    const meanHay = w.meaning.toLowerCase();
    const exHay = w.example.toLowerCase();
    if (scope === 'word') return termHay.includes(q);
    if (scope === 'example') return exHay.includes(q);
    if (scope === 'meaning') return meanHay.includes(q);
    return termHay.includes(q) || meanHay.includes(q) || exHay.includes(q) || w.category.toLowerCase().includes(q);
  }

  function sortVocabList(list, sortKey) {
    const arr = list.slice();
    if (sortKey === 'az') {
      arr.sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }) || a.vol - b.vol);
    } else if (sortKey === 'za') {
      arr.sort((a, b) => b.term.localeCompare(a.term, undefined, { sensitivity: 'base' }) || a.vol - b.vol);
    } else if (sortKey === 'len_asc') {
      arr.sort((a, b) => getLetterCount(a.term) - getLetterCount(b.term) || a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }));
    } else if (sortKey === 'len_desc') {
      arr.sort((a, b) => getLetterCount(b.term) - getLetterCount(a.term) || a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }));
    } else {
      arr.sort((a, b) => a.vol - b.vol || a.num - b.num);
    }
    return arr;
  }

  function renderVault() {
    const rawQ = ui.vaultQuery.trim();
    const q = rawQ.toLowerCase();
    const filtered = getScopedWords().filter(w => {
      const p = getProg(w.uid);
      if (ui.vaultStatus === 'bookmarked' && !p.bookmarked) return false;
      if (['to_learn', 'learning', 'mastered'].includes(ui.vaultStatus) && p.status !== ui.vaultStatus) return false;
      return matchesVaultQuery(w, q, ui.vaultScope);
    });

    const list = sortVocabList(filtered, ui.vaultSort);
    ui.detailList = list;
    document.getElementById('vaultCount').textContent = `${list.length} word${list.length === 1 ? '' : 's'}`;

    const listWrap = document.getElementById('vaultListWrap');
    const listEl = document.getElementById('vaultList');
    const grid = document.getElementById('vaultGrid');

    const isList = ui.vaultView === 'list';
    listWrap.classList.toggle('hidden', !isList);
    grid.classList.toggle('hidden', isList);

    if (!list.length) {
      const emptyHtml = `<div style="grid-column:1/-1;text-align:center;padding:48px;color:var(--text-muted);font-weight:700;">No words match your current filter. Try clearing the search or switching scope/status.</div>`;
      listEl.innerHTML = emptyHtml;
      grid.innerHTML = emptyHtml;
      return;
    }

    if (isList) {
      listEl.innerHTML = list.map((w, idx) => {
        const p = getProg(w.uid);
        const stText = p.status === 'mastered' ? '✓ Mastered' : (p.status === 'learning' ? '● Learning' : 'To Learn');
        const letters = getLetterCount(w.term);
        const termHtml = (ui.vaultScope === 'all' || ui.vaultScope === 'word') ? highlightMatch(w.term, rawQ) : escapeHtml(w.term);
        const meanHtml = (ui.vaultScope === 'all' || ui.vaultScope === 'meaning') ? highlightMatch(w.meaning, rawQ) : escapeHtml(w.meaning);
        const exHtml = (ui.vaultScope === 'all' || ui.vaultScope === 'example') ? highlightMatch(w.example, rawQ) : escapeHtml(w.example);
        return `
          <div class="vocab-row" data-uid="${w.uid}" data-idx="${idx}">
            <div class="vr-term-col">
              <span class="vr-emoji">${w.emoji}</span>
              <div class="vr-term-meta">
                <div class="vr-term">${termHtml}</div>
                <div class="vr-sub">V${w.vol} · #${String(w.num).padStart(2, '0')} · ${escapeHtml(CAT_MAP.get(w.chapter)?.short || w.category)}</div>
              </div>
            </div>
            <div class="vr-len-col">
              <span class="len-pill" title="${letters} letters">${letters} ${letters === 1 ? 'letter' : 'letters'}</span>
            </div>
            <div class="vr-desc-col">
              <div class="vr-meaning">${meanHtml}</div>
              <div class="vr-example">💬 "${exHtml}"</div>
            </div>
            <div class="vr-actions-col">
              <button class="vc-status-btn st-${p.status}" data-action="cycle" data-uid="${w.uid}" title="Click to change status">${stText}</button>
              <button class="mini-icon" data-action="speak" data-uid="${w.uid}" title="Pronounce">🔊</button>
              <button class="mini-icon" data-action="study" data-uid="${w.uid}" title="Practice in Flashcards">🃏</button>
              <button class="mini-icon ${p.bookmarked ? 'bookmarked' : ''}" data-action="bookmark" data-uid="${w.uid}" title="Bookmark">${p.bookmarked ? '★' : '☆'}</button>
            </div>
          </div>
        `;
      }).join('');
    } else {
      grid.innerHTML = list.map((w, idx) => {
        const p = getProg(w.uid);
        const stText = p.status === 'mastered' ? '✓ Mastered' : (p.status === 'learning' ? '● Learning' : 'To Learn');
        const letters = getLetterCount(w.term);
        return `
          <article class="vault-card" data-uid="${w.uid}" data-idx="${idx}">
            <div class="vault-card-img">
              <img src="${w.photo}" alt="${escapeHtml(w.term)}" loading="lazy" />
              <div class="vc-top-overlay">
                <span class="vc-mini-vol">V${w.vol} · #${String(w.num).padStart(2, '0')} · ${letters}L</span>
                <button class="vc-status-btn st-${p.status}" data-action="cycle" data-uid="${w.uid}" title="Click to change status">${stText}</button>
              </div>
              <div class="vc-title-overlay">
                <span style="font-size:22px">${w.emoji}</span>
                <h3>${highlightMatch(w.term, rawQ)}</h3>
              </div>
            </div>
            <div class="vault-card-body">
              <p class="vc-meaning">${highlightMatch(w.meaning, rawQ)}</p>
              <div class="vr-example" style="margin-top:0">💬 "${highlightMatch(w.example, rawQ)}"</div>
              <div class="vc-footer">
                <span class="vc-cat">${escapeHtml(CAT_MAP.get(w.chapter)?.short || w.category)}</span>
                <div class="vc-actions">
                  <button class="mini-icon" data-action="speak" data-uid="${w.uid}" title="Pronounce">🔊</button>
                  <button class="mini-icon" data-action="study" data-uid="${w.uid}" title="Flashcards">🃏</button>
                  <button class="mini-icon ${p.bookmarked ? 'bookmarked' : ''}" data-action="bookmark" data-uid="${w.uid}" title="Bookmark">${p.bookmarked ? '★' : '☆'}</button>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join('');
    }
  }

  // ---------- Global Quick Search ----------
  function highlightMatch(text, query) {
    const safe = escapeHtml(text);
    if (!query) return safe;
    const esc = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safe.replace(new RegExp(`(${esc})`, 'gi'), '<mark class="gs-mark">$1</mark>');
  }

  function runGlobalSearch(rawQuery) {
    const q = rawQuery.trim().toLowerCase();
    const dd = document.getElementById('globalSearchDropdown');
    const cnt = document.getElementById('globalSearchCount');
    const clr = document.getElementById('globalSearchClear');

    if (!q) {
      ui.gsResults = [];
      dd.classList.add('hidden');
      cnt.classList.add('hidden');
      clr.classList.add('hidden');
      return;
    }

    clr.classList.remove('hidden');
    // Score matches: exact/startsWith term > contains term > meaning/wordFamily/example
    const scored = [];
    for (const w of WORDS) {
      const termLow = w.term.toLowerCase();
      const meanLow = w.meaning.toLowerCase();
      const wfLow = (w.wordFamilyRaw || '').toLowerCase();
      const exLow = w.example.toLowerCase();
      const catLow = w.category.toLowerCase();
      let score = 0;
      if (termLow === q) score = 100;
      else if (termLow.startsWith(q)) score = 80;
      else if (termLow.includes(q)) score = 60;
      else if (wfLow.includes(q)) score = 40;
      else if (meanLow.includes(q)) score = 30;
      else if (exLow.includes(q) || catLow.includes(q)) score = 15;
      if (score > 0) scored.push({ w, score });
    }
    scored.sort((a, b) => b.score - a.score || a.w.vol - b.w.vol || a.w.num - b.w.num);

    ui.gsResults = scored.map(x => x.w);
    ui.gsActiveIdx = 0;
    cnt.textContent = `${ui.gsResults.length} match${ui.gsResults.length === 1 ? '' : 'es'}`;
    cnt.classList.remove('hidden');

    renderGlobalSearchDropdown(rawQuery.trim());
    dd.classList.remove('hidden');
  }

  function renderGlobalSearchDropdown(queryText) {
    const dd = document.getElementById('globalSearchDropdown');
    if (!ui.gsResults.length) {
      dd.innerHTML = `<div class="gs-empty">No Gen-Z words found for "${escapeHtml(queryText)}". Try another keyword or meaning!</div>`;
      return;
    }

    const shown = ui.gsResults.slice(0, 8);
    const qLow = queryText.toLowerCase();
    const itemsHtml = shown.map((w, idx) => {
      const p = getProg(w.uid);
      const stBadge = p.status === 'mastered' ? '✓ Mastered' : (p.status === 'learning' ? '● Learning' : 'To Learn');
      const exMatched = w.example.toLowerCase().includes(qLow);
      return `
        <div class="gs-item ${idx === ui.gsActiveIdx ? 'active' : ''}" data-uid="${w.uid}" data-idx="${idx}" role="option">
          <img class="gs-thumb" src="${w.photo}" alt="" />
          <div class="gs-item-main">
            <div class="gs-item-top">
              <span>${w.emoji}</span>
              <span class="gs-term">${highlightMatch(w.term, queryText)}</span>
              <span class="gs-vol">V${w.vol} · #${String(w.num).padStart(2, '0')} · ${getLetterCount(w.term)}L</span>
              <span class="gs-vol">${stBadge}</span>
            </div>
            <div class="gs-meaning">${highlightMatch(w.meaning, queryText)}</div>
            ${exMatched ? `<div class="gs-example-snip">💬 "${highlightMatch(w.example, queryText)}"</div>` : ''}
          </div>
          <div class="gs-item-actions">
            <button class="gs-act-btn" data-gs-action="speak" data-uid="${w.uid}" title="Pronounce">🔊</button>
            <button class="gs-act-btn" data-gs-action="study" data-uid="${w.uid}" title="Jump to Flashcard">🃏 Study</button>
          </div>
        </div>
      `;
    }).join('');

    const footerHtml = `
      <div class="gs-footer">
        <span>Showing ${shown.length} of ${ui.gsResults.length} matches · ↑↓ navigate · Enter open</span>
        <button class="gs-all-btn" id="gsViewAllVault">View all in All Words List →</button>
      </div>
    `;
    dd.innerHTML = itemsHtml + footerHtml;
  }

  function closeGlobalSearch(clearInput = false) {
    document.getElementById('globalSearchDropdown').classList.add('hidden');
    if (clearInput) {
      document.getElementById('globalSearchInput').value = '';
      document.getElementById('globalSearchCount').classList.add('hidden');
      document.getElementById('globalSearchClear').classList.add('hidden');
      ui.gsResults = [];
    }
  }

  function jumpToFlashcard(uid) {
    const w = WORD_MAP.get(uid);
    if (!w) return;
    closeGlobalSearch(false);
    // Ensure volume/category includes this word if needed
    if (ui.vol !== 'all' && ui.vol !== w.vol) {
      ui.vol = 'all';
      document.querySelectorAll('.vol-btn').forEach(b => b.classList.toggle('active', b.dataset.vol === 'all'));
    }
    if (ui.cat !== 0 && ui.cat !== w.chapter) {
      ui.cat = 0;
      renderCategoryPills();
    }
    updateDashboard();
    switchMode('flashcards');
    const rest = getScopedWords().filter(x => x.uid !== w.uid);
    ui.fcQueue = [w, ...rest];
    ui.fcIndex = 0;
    ui.fcFlipped = false;
    renderFlashcard();
    playSfx('pop');
    showToast(`Jumped to "${w.term}" in Flashcards!`);
  }

  function openSearchResultModal(uid) {
    const idx = ui.gsResults.findIndex(w => w.uid === uid);
    if (idx === -1) return;
    ui.detailList = ui.gsResults.slice();
    closeGlobalSearch(false);
    openDetail(idx);
  }

  // ---------- Word Detail Modal ----------
  function openDetail(idx) {
    if (!ui.detailList.length) return;
    ui.detailIdx = (idx + ui.detailList.length) % ui.detailList.length;
    const w = ui.detailList[ui.detailIdx];
    const p = getProg(w.uid);

    document.getElementById('detailPhoto').src = w.photo;
    document.getElementById('detailVolTag').textContent = `VOL ${w.vol} · #${String(w.num).padStart(2, '0')}`;
    document.getElementById('detailCatTag').textContent = w.category;
    document.getElementById('detailEmoji').textContent = w.emoji;
    document.getElementById('detailTerm').textContent = w.term;
    document.getElementById('detailMeaning').textContent = w.meaning;
    renderWordFamilyChips(document.getElementById('detailWf'), w.wordFamily);
    renderChatBubbles(document.getElementById('detailChat'), w);

    const bm = document.getElementById('detailBookmark');
    bm.textContent = p.bookmarked ? '★' : '☆';
    bm.classList.toggle('bookmarked', !!p.bookmarked);

    document.querySelectorAll('#detailModal .status-cycle-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.setstatus === p.status);
    });

    const nextRev = p.dueAt ? `Next review: ${new Date(p.dueAt).toLocaleDateString()}` : 'Not reviewed yet';
    document.getElementById('detailSrsInfo').textContent = `${p.reps || 0} reviews · ${nextRev}`;
    document.getElementById('detailModal').classList.remove('hidden');
  }

  // ---------- Export / Import Progress ----------
  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCsvTracker() {
    const header = ['Volume', '#', 'Category', 'Word / Phrase', 'Meaning', 'Word Family', 'Example Sentence', 'Mastery Status', 'Bookmarked'];
    const esc = v => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [header.map(esc).join(',')];
    for (const w of WORDS) {
      const p = getProg(w.uid);
      const st = p.status === 'mastered' ? 'Mastered' : (p.status === 'learning' ? 'Learning' : 'To Learn');
      rows.push([`Vol ${w.vol}`, w.num, w.category, w.term, w.meaning, w.wordFamilyRaw, w.example, st, p.bookmarked ? 'Yes' : 'No'].map(esc).join(','));
    }
    downloadFile('gen_z_vocab_200_study_tracker.csv', '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
    showToast('Exported 200-word CSV study tracker!');
  }

  // ---------- Event Wiring ----------
  function switchMode(mode) {
    ui.mode = mode;
    document.querySelectorAll('.mode-tab').forEach(t => {
      const active = t.dataset.mode === mode;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.mode-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${mode}`));
    clearInterval(ui.matchTimerId);

    if (mode === 'flashcards') renderFlashcard();
    if (mode === 'quiz') startQuizRound();
    if (mode === 'match') startMatchGame();
    if (mode === 'typing') nextTypingWord(true);
    if (mode === 'vault') renderVault();
  }

  function applyThemeAndToggles() {
    document.documentElement.setAttribute('data-theme', state.theme || 'dark');
    document.getElementById('btnThemeToggle').textContent = state.theme === 'light' ? '🌙' : '☀️';
    document.getElementById('btnSoundToggle').textContent = state.sound ? '🔊' : '🔇';
    document.getElementById('btnSlowSpeech').classList.toggle('active-toggle', !!state.slowSpeech);
  }

  function init() {
    applyThemeAndToggles();
    renderCategoryPills();
    updateDashboard();
    buildFlashcardQueue();

    // Mode tabs
    document.querySelectorAll('.mode-tab').forEach(btn => {
      btn.addEventListener('click', () => { playSfx('pop'); switchMode(btn.dataset.mode); });
    });
    document.getElementById('brandHome').addEventListener('click', () => switchMode('flashcards'));

    // Volume switcher
    document.querySelectorAll('.vol-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.vol = btn.dataset.vol === 'all' ? 'all' : Number(btn.dataset.vol);
        document.querySelectorAll('.vol-btn').forEach(b => b.classList.toggle('active', b === btn));
        playSfx('pop');
        onScopeChanged();
      });
    });

    // Header toggles
    document.getElementById('btnThemeToggle').addEventListener('click', () => {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
      saveState();
      applyThemeAndToggles();
    });
    document.getElementById('btnSoundToggle').addEventListener('click', () => {
      state.sound = !state.sound;
      saveState();
      applyThemeAndToggles();
      showToast(state.sound ? 'Sound effects ON' : 'Sound effects muted');
    });
    document.getElementById('btnSlowSpeech').addEventListener('click', () => {
      state.slowSpeech = !state.slowSpeech;
      saveState();
      applyThemeAndToggles();
      showToast(state.slowSpeech ? 'Slow ESL speech (0.80×)' : 'Normal speech speed (1.0×)');
    });

    // Flashcards controls
    document.querySelectorAll('#fcDeckFilter .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.fcDeckMode = btn.dataset.deck;
        document.querySelectorAll('#fcDeckFilter .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
        playSfx('pop');
        buildFlashcardQueue();
      });
    });
    document.getElementById('fcShuffleBtn').addEventListener('click', () => {
      ui.fcQueue = shuffle(ui.fcQueue);
      ui.fcIndex = 0;
      ui.fcFlipped = false;
      playSfx('pop');
      renderFlashcard();
      showToast('Deck shuffled!');
    });
    document.getElementById('fcFlipBtn').addEventListener('click', flipFlashcard);
    document.getElementById('fcFlipBackBtn').addEventListener('click', flipFlashcard);
    document.getElementById('fcHintBtn').addEventListener('click', () => {
      document.getElementById('fcHintBox').classList.toggle('hidden');
      playSfx('pop');
    });
    document.getElementById('fcSpeakFront').addEventListener('click', (e) => {
      e.stopPropagation();
      if (ui.fcQueue[ui.fcIndex]) speakText(ui.fcQueue[ui.fcIndex].ttsTerm || ui.fcQueue[ui.fcIndex].term);
    });
    const speakEx = () => { if (ui.fcQueue[ui.fcIndex]) speakText(ui.fcQueue[ui.fcIndex].example); };
    document.getElementById('fcSpeakExample').addEventListener('click', speakEx);
    document.getElementById('fcMiniSpeak').addEventListener('click', speakEx);
    document.getElementById('fcBookmarkBtn').addEventListener('click', () => {
      const w = ui.fcQueue[ui.fcIndex];
      if (!w) return;
      const p = getProg(w.uid);
      p.bookmarked = !p.bookmarked;
      saveState();
      playSfx('pop');
      renderFlashcard();
      showToast(p.bookmarked ? 'Saved to Bookmarks ★' : 'Removed from Bookmarks');
    });
    document.querySelectorAll('.srs-btn').forEach(btn => {
      btn.addEventListener('click', () => rateFlashcard(btn.dataset.rate));
    });
    document.getElementById('fcPrevBtn').addEventListener('click', () => {
      if (!ui.fcQueue.length) return;
      ui.fcFlipped = false;
      ui.fcIndex = (ui.fcIndex - 1 + ui.fcQueue.length) % ui.fcQueue.length;
      renderFlashcard();
    });
    document.getElementById('fcNextBtn').addEventListener('click', () => {
      if (!ui.fcQueue.length) return;
      ui.fcFlipped = false;
      ui.fcIndex = (ui.fcIndex + 1) % ui.fcQueue.length;
      renderFlashcard();
    });

    // Quiz controls
    document.querySelectorAll('#quizTypeGroup .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.quizType = btn.dataset.qtype;
        document.querySelectorAll('#quizTypeGroup .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
        startQuizRound();
      });
    });
    document.getElementById('quizRestartBtn').addEventListener('click', startQuizRound);
    document.getElementById('quizAudioPlay').addEventListener('click', () => {
      const q = ui.quizQuestions[ui.quizIdx];
      if (q) speakText(q.target.example);
    });
    document.getElementById('quizNextBtn').addEventListener('click', () => {
      if (ui.quizIdx < ui.quizQuestions.length - 1) {
        ui.quizIdx++;
        renderQuizQuestion();
      } else {
        showQuizSummary();
      }
    });
    document.getElementById('summaryNewBtn').addEventListener('click', startQuizRound);
    document.getElementById('summaryReviewMissedBtn').addEventListener('click', () => {
      const missed = ui.quizMissed.slice();
      switchMode('flashcards');
      buildFlashcardQueue(missed);
      showToast(`Practicing ${missed.length} missed word(s)!`);
    });

    // Match controls
    document.getElementById('matchNewBtn').addEventListener('click', startMatchGame);
    document.getElementById('matchPlayAgainBtn').addEventListener('click', startMatchGame);

    // Typing controls
    document.getElementById('typeForm').addEventListener('submit', checkTypingAnswer);
    document.getElementById('typeSkipBtn').addEventListener('click', () => {
      ui.typingStreak = 0;
      document.getElementById('typeStreak').textContent = '🔥 0 Streak';
      nextTypingWord(false);
    });
    document.getElementById('typeHintBtn').addEventListener('click', () => {
      const w = ui.typingWord;
      if (!w) return;
      ui.typingHintLevel++;
      const target = (w.highlights && w.highlights[0]) || w.term;
      const chars = Math.min(target.length, ui.typingHintLevel === 1 ? 2 : Math.ceil(target.length * 0.55));
      const masked = target.slice(0, chars) + target.slice(chars).replace(/[A-Za-z0-9]/g, '•');
      const fb = document.getElementById('typeFeedback');
      fb.className = 'type-feedback';
      fb.style.border = '1px solid var(--accent2)';
      fb.textContent = `💡 Hint: ${masked} (${target.length} chars)`;
    });
    document.getElementById('typeSpeakBtn').addEventListener('click', () => {
      if (ui.typingWord) speakText(ui.typingWord.ttsTerm || ui.typingWord.term);
    });
    document.getElementById('typeRevealBtn').addEventListener('click', () => {
      const w = ui.typingWord;
      if (!w) return;
      document.getElementById('typeSentence').innerHTML = highlightExample(w.example, w.highlights);
      const fb = document.getElementById('typeFeedback');
      fb.className = 'type-feedback ok';
      fb.textContent = `Answer: "${w.term}" — Click Skip or type it once to lock it into memory!`;
    });

    // All Words / Vault controls
    document.getElementById('vaultSearch').addEventListener('input', (e) => {
      ui.vaultQuery = e.target.value;
      renderVault();
    });
    document.querySelectorAll('#vaultSearchScope .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.vaultScope = btn.dataset.scope;
        document.querySelectorAll('#vaultSearchScope .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
        playSfx('pop');
        renderVault();
      });
    });
    document.querySelectorAll('#vaultSortGroup .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.vaultSort = btn.dataset.sort;
        document.querySelectorAll('#vaultSortGroup .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
        playSfx('pop');
        renderVault();
      });
    });
    document.querySelectorAll('#vaultViewToggle .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.vaultView = btn.dataset.view;
        document.querySelectorAll('#vaultViewToggle .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
        playSfx('pop');
        renderVault();
      });
    });
    document.querySelectorAll('#vaultStatusFilter .seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ui.vaultStatus = btn.dataset.vstatus;
        document.querySelectorAll('#vaultStatusFilter .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderVault();
      });
    });

    const handleVaultClick = (e) => {
      const actBtn = e.target.closest('[data-action]');
      if (actBtn) {
        e.stopPropagation();
        const uid = actBtn.dataset.uid;
        const w = WORD_MAP.get(uid);
        const p = getProg(uid);
        if (actBtn.dataset.action === 'speak') {
          speakText(w.ttsTerm || w.term);
        } else if (actBtn.dataset.action === 'study') {
          jumpToFlashcard(uid);
        } else if (actBtn.dataset.action === 'bookmark') {
          p.bookmarked = !p.bookmarked;
          saveState();
          playSfx('pop');
          renderVault();
        } else if (actBtn.dataset.action === 'cycle') {
          const order = ['to_learn', 'learning', 'mastered'];
          p.status = order[(order.indexOf(p.status) + 1) % order.length];
          if (p.status === 'mastered') addXP(15);
          saveState();
          updateDashboard();
          playSfx('pop');
          renderVault();
        }
        return;
      }
      const item = e.target.closest('.vocab-row, .vault-card');
      if (item) openDetail(Number(item.dataset.idx));
    };
    document.getElementById('vaultList').addEventListener('click', handleVaultClick);
    document.getElementById('vaultGrid').addEventListener('click', handleVaultClick);

    // Detail Modal controls
    document.getElementById('detailClose').addEventListener('click', () => document.getElementById('detailModal').classList.add('hidden'));
    document.getElementById('detailModal').addEventListener('click', (e) => {
      if (e.target.id === 'detailModal') document.getElementById('detailModal').classList.add('hidden');
    });
    document.getElementById('detailPrev').addEventListener('click', () => openDetail(ui.detailIdx - 1));
    document.getElementById('detailNext').addEventListener('click', () => openDetail(ui.detailIdx + 1));
    document.getElementById('detailSpeakTerm').addEventListener('click', () => {
      const w = ui.detailList[ui.detailIdx];
      if (w) speakText(w.ttsTerm || w.term);
    });
    document.getElementById('detailSpeakEx').addEventListener('click', () => {
      const w = ui.detailList[ui.detailIdx];
      if (w) speakText(w.example);
    });
    document.getElementById('detailBookmark').addEventListener('click', () => {
      const w = ui.detailList[ui.detailIdx];
      if (!w) return;
      const p = getProg(w.uid);
      p.bookmarked = !p.bookmarked;
      saveState();
      openDetail(ui.detailIdx);
      renderVault();
    });
    document.querySelectorAll('#detailModal .status-cycle-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const w = ui.detailList[ui.detailIdx];
        if (!w) return;
        getProg(w.uid).status = btn.dataset.setstatus;
        saveState();
        updateDashboard();
        openDetail(ui.detailIdx);
        renderVault();
      });
    });

    // Export Modal controls
    document.getElementById('btnExportModal').addEventListener('click', () => document.getElementById('exportModal').classList.remove('hidden'));
    document.getElementById('exportClose').addEventListener('click', () => document.getElementById('exportModal').classList.add('hidden'));
    document.getElementById('exportModal').addEventListener('click', (e) => {
      if (e.target.id === 'exportModal') document.getElementById('exportModal').classList.add('hidden');
    });
    document.getElementById('btnExportCsv').addEventListener('click', exportCsvTracker);
    document.getElementById('btnExportJson').addEventListener('click', () => {
      downloadFile('gen_z_vocab_progress_backup.json', JSON.stringify(state, null, 2), 'application/json');
      showToast('Backup saved!');
    });
    document.getElementById('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (parsed && parsed.progress) {
            state = parsed;
            saveState();
            applyThemeAndToggles();
            onScopeChanged();
            document.getElementById('exportModal').classList.add('hidden');
            showToast('Progress restored!');
          }
        } catch (_) {
          showToast('Invalid JSON backup file');
        }
      };
      reader.readAsText(file);
    });
    document.getElementById('btnResetProgress').addEventListener('click', () => {
      if (!confirm('Reset all mastery status, XP, and SRS schedules?')) return;
      state.progress = {};
      state.xp = 0;
      state.matchBestMs = null;
      saveState();
      onScopeChanged();
      document.getElementById('exportModal').classList.add('hidden');
      showToast('Progress reset');
    });

    // Global Quick Search wiring
    const gsInput = document.getElementById('globalSearchInput');
    const gsDropdown = document.getElementById('globalSearchDropdown');
    gsInput.addEventListener('input', (e) => runGlobalSearch(e.target.value));
    gsInput.addEventListener('focus', () => {
      if (gsInput.value.trim()) runGlobalSearch(gsInput.value);
    });
    document.getElementById('globalSearchClear').addEventListener('click', () => {
      closeGlobalSearch(true);
      gsInput.focus();
    });
    gsInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeGlobalSearch(true);
        gsInput.blur();
        return;
      }
      const shownCount = Math.min(8, ui.gsResults.length);
      if (!shownCount) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        ui.gsActiveIdx = (ui.gsActiveIdx + 1) % shownCount;
        renderGlobalSearchDropdown(gsInput.value.trim());
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        ui.gsActiveIdx = (ui.gsActiveIdx - 1 + shownCount) % shownCount;
        renderGlobalSearchDropdown(gsInput.value.trim());
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = ui.gsResults[ui.gsActiveIdx];
        if (chosen) openSearchResultModal(chosen.uid);
      }
    });
    gsDropdown.addEventListener('click', (e) => {
      const viewAll = e.target.closest('#gsViewAllVault');
      if (viewAll) {
        const q = gsInput.value.trim();
        closeGlobalSearch(false);
        ui.vaultQuery = q;
        document.getElementById('vaultSearch').value = q;
        switchMode('vault');
        return;
      }
      const actBtn = e.target.closest('[data-gs-action]');
      if (actBtn) {
        e.stopPropagation();
        const uid = actBtn.dataset.uid;
        if (actBtn.dataset.gsAction === 'speak') {
          const w = WORD_MAP.get(uid);
          if (w) speakText(w.ttsTerm || w.term);
        } else if (actBtn.dataset.gsAction === 'study') {
          jumpToFlashcard(uid);
        }
        return;
      }
      const row = e.target.closest('.gs-item');
      if (row) openSearchResultModal(row.dataset.uid);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.global-search-box')) closeGlobalSearch(false);
    });

    // Global Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        gsInput.focus();
        gsInput.select();
        return;
      }
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key === '/') {
        e.preventDefault();
        gsInput.focus();
        return;
      }
      if (e.key === 'Escape') {
        document.getElementById('detailModal').classList.add('hidden');
        document.getElementById('exportModal').classList.add('hidden');
        return;
      }
      if (ui.mode === 'flashcards') {
        if (e.code === 'Space') { e.preventDefault(); flipFlashcard(); }
        else if (e.key === 'ArrowRight') document.getElementById('fcNextBtn').click();
        else if (e.key === 'ArrowLeft') document.getElementById('fcPrevBtn').click();
        else if (e.key.toLowerCase() === 's') document.getElementById('fcSpeakFront').click();
        else if (e.key.toLowerCase() === 'h') document.getElementById('fcHintBtn').click();
        else if (e.key.toLowerCase() === 'b') document.getElementById('fcBookmarkBtn').click();
        else if (ui.fcFlipped && ['1', '2', '3', '4'].includes(e.key)) {
          rateFlashcard(['again', 'hard', 'good', 'easy'][Number(e.key) - 1]);
        }
      } else if (ui.mode === 'quiz') {
        if (['1', '2', '3', '4'].includes(e.key) && !ui.quizAnswered) {
          const btn = document.querySelectorAll('#quizOptions .quiz-opt')[Number(e.key) - 1];
          if (btn) btn.click();
        } else if (e.key === 'Enter' && ui.quizAnswered) {
          document.getElementById('quizNextBtn').click();
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
