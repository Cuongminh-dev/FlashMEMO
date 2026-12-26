function openNameModal() {
    const input = document.getElementById('nameModalInput');
    input.value = document.getElementById('playerName').textContent;
    document.getElementById('nameModalOverlay').classList.remove('hidden');
    input.focus();
    input.select();
}
function closeNameModal() {
    document.getElementById('nameModalOverlay').classList.add('hidden');
}
function saveNameFromModal() {
    const input = document.getElementById('nameModalInput');
    let newName = input.value.trim();
    if (newName === '') return;
    const oldName = localStorage.getItem('playerName');
    localStorage.setItem('playerName', newName);
    renameInBoards(oldName, newName);
    document.getElementById('playerName').textContent = newName;
    closeNameModal();
}
document.getElementById('nameModalInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveNameFromModal();
});
function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.getElementById('themeToggle').textContent = theme === 'light' ? '🌙' : '☀️';
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', next);
    applyTheme(next);
}
function openHowToPlay(defaultTab = 'numbers') {
    const panel = document.getElementById('howToScreen');
    const backdrop = document.getElementById('howToBackdrop');
    if (!panel || !backdrop) return;

    const targetBtn = panel.querySelector(`[data-htp-tab="${defaultTab}"]`);
    switchHowToTab(defaultTab, targetBtn);

    panel.classList.remove('hidden');
    backdrop.classList.add('open');
    requestAnimationFrame(() => requestAnimationFrame(() => {
        panel.classList.add('open');
    }));
}

function closeHowToPlay() {
    const panel = document.getElementById('howToScreen');
    const backdrop = document.getElementById('howToBackdrop');
    if (!panel || !backdrop) return;

    panel.classList.remove('open');
    backdrop.classList.remove('open');
    setTimeout(() => {
        if (!panel.classList.contains('open')) {
            panel.classList.add('hidden');
        }
    }, 450);
}

function switchHowToTab(modeKey, tabBtn) {
    document.querySelectorAll('#howToScreen .htp-tab').forEach(btn => {
        btn.classList.toggle('active', btn === tabBtn || (!tabBtn && btn.dataset.htpTab === modeKey));
    });
    document.querySelectorAll('#howToScreen .htp-pane').forEach(pane => {
        pane.classList.toggle('active', pane.id === 'htp-' + modeKey);
    });
}

function goFromHowToToMenu() {
    closeHowToPlay();
    openMenuPanel();
}

document.addEventListener('DOMContentLoaded', () => {
    const howBtn = document.getElementById('titleHowBtn');
    if (howBtn) {
        howBtn.addEventListener('click', () => openHowToPlay('numbers'));
    }
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const panel = document.getElementById('howToScreen');
        if (panel && panel.classList.contains('open')) {
            closeHowToPlay();
        }
    }
});

applyTheme(localStorage.getItem('theme') || 'dark');
const NUMBER_CONFIG = {
    easy: { gridSize: 3, startCount: 3, observeTime: 4500, timeLimit: null },
    medium: { gridSize: 4, startCount: 5, observeTime: 3500, timeLimit: null },
    hard: { gridSize: 5, startCount: 6, observeTime: 2200, timeLimit: null, timePerCell: 2000, timeBonus: 4000 },
};
const PATH_CONFIG = {
    easy: { gridSize: 5, moveSpeed: 600, speedStep: 50, minSpeed: 280, minLen: 7, maxLen: 13, maxLenCap: 11, timePerCell: null, timeBonus: 0 },
    medium: { gridSize: 6, moveSpeed: 480, speedStep: 45, minSpeed: 220, minLen: 9, maxLen: 14, maxLenCap: 14, timePerCell: null, timeBonus: 0 },
    hard: { gridSize: 7, moveSpeed: 380, speedStep: 35, minSpeed: 175, minLen: 11, maxLen: 18, maxLenCap: 17, timePerCell: 1200, timeBonus: 3000 },
};
const MAZE_CONFIG = {
    easy: { gridSize: 10, observeTime: 10000, minRatio: 0.5, maxRatio: 0.7, timeLimit: 30000 },
    medium: { gridSize: 13, observeTime: 15000, minRatio: 0.6, maxRatio: 0.8, timeLimit: 60000 },
    hard: { gridSize: 15, observeTime: 20000, minRatio: 0.8, maxRatio: 1.0, timeLimit: 90000 },
};
const CONFIG_MAP = {
    numbers: NUMBER_CONFIG,
    path: PATH_CONFIG,
    maze: MAZE_CONFIG
};

let chosenMode = null;
let chosenDiff = null;

function selectMode(mode, el) {
    chosenMode = mode;
    document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('selected'));
    el.classList.add('selected');
    document.getElementById('diffLabel').style.display = 'block';
    document.getElementById('diffRow').classList.add('visible');
    updateStartButton();
}
function selectDiff(diff, el) {
    chosenDiff = diff;
    document.querySelectorAll('.diff-pill').forEach(c => c.classList.remove('selected'));
    el.classList.add('selected');
    updateStartButton();
}
function updateStartButton() {
    const btn = document.getElementById('startBtn');
    if (chosenMode && chosenDiff) {
        btn.classList.add('ready');
        btn.textContent = 'Bắt đầu chơi';
    }
    else {
        btn.classList.remove('ready');
        btn.textContent = 'Chọn dạng chơi và độ khó để bắt đầu';
    }
}
function openMenuPanel() {
    document.getElementById('menuScreen').classList.remove('hidden');
    requestAnimationFrame(() => requestAnimationFrame(() => {
        document.getElementById('menuScreen').classList.add('open');
        document.getElementById('menuBackdrop').classList.add('open');
    }));
}

function showMenu() {
    openMenuPanel();
}

function closeMenu() {
    document.getElementById('menuScreen').classList.remove('open');
    document.getElementById('menuBackdrop').classList.remove('open');
}
function backToMenu() {
    document.getElementById('gameScreen').classList.add('hidden');
    document.getElementById('titleScreen').classList.remove('hidden');
    openMenuPanel();
    document.getElementById('dirPad').classList.add('hidden');
    document.getElementById('dirHint').classList.add('hidden');
    mazeInputEnabled = false;
    clearTimeout(gameTimer);
    clearTimeout(pathAnimTimer);
    clearAnswerTimer();
    clearObserveCountdown();
    hideCard();
    score = 0; comboCount = 0; multiplier = 1;
    updateScoreDisplay();
}
let lives = 3, stage = 1, cfg = null;
let score = 0, comboCount = 0, multiplier = 1;
let cellCount = 0, answer = [], playerProgress = 0;
let gameTimer = null, answerTimer = null;
let mazeSize = 0, mazeWalls = null, mazeRow = 0, mazeCol = 0;
let mazeStartRow = 0, mazeStartCol = 0, mazeEndRow = 0, mazeEndCol = 0;
let mazeInputEnabled = false, mazeContainerRect = null, observeCountdownTimer = null;
let pathAnimTimer = null;
let currentMoveSpeed = 500;
function startGame() {
    if (!chosenMode || !chosenDiff) return;
    cfg = CONFIG_MAP[chosenMode][chosenDiff];
    lives = 3; stage = 1;
    score = 0; comboCount = 0; multiplier = 1;
    updateScoreDisplay();
    document.getElementById('menuScreen').classList.add('hidden');
    document.getElementById('menuScreen').classList.remove('open');
    document.getElementById('menuBackdrop').classList.remove('open');
    document.getElementById('titleScreen').classList.add('hidden');
    document.getElementById('gameScreen').classList.remove('hidden');
    renderLeaderboard();

    if (chosenMode === 'numbers') {
        cellCount = cfg.startCount;
        resetRules();
        startNumbersRound();
    }
    else if (chosenMode === 'path') {
        currentMoveSpeed = cfg.moveSpeed;
        playPathStage();
    }
    else {
        playMazeStage();
    }
}
function updateScoreDisplay() {
    document.getElementById('scoreDisplay').textContent = score + ' điểm';
    const comboEl = document.getElementById('comboDisplay');
    if (multiplier > 1) {
        comboEl.textContent = 'x' + multiplier + ' COMBO';
        comboEl.classList.remove('hidden');
        comboEl.style.animation = 'none';
        comboEl.offsetHeight;
        comboEl.style.animation = 'popCorrect 0.3s ease';
    } else {
        comboEl.classList.add('hidden');
    }
}
function updateHeader() {
    document.getElementById('livesDisplay').textContent = '❤️'.repeat(lives) + '🖤'.repeat(3 - lives);
    document.getElementById('stageDisplay').textContent = 'Màn ' + stage;
}
function handleSequencePick(pos, cellEl) {
    const expected = answer[playerProgress];
    if (pos === expected) {
        cellEl.classList.add('picked');
        cellEl.textContent = chosenMode === 'numbers' ? (numberLayout.indexOf(pos) + 1) : '●';
        cellEl.onclick = null;
        playerProgress++;
        registerCorrectPick();
        if (playerProgress === answer.length) { clearAnswerTimer(); onStageCleared(); }
    }
    else {
        onWrongPick(cellEl);
    }
}
function onWrongPick(cellEl) {

    cellEl.classList.add('wrong');

    resetCombo();
    loseLife();

    if (lives <= 0) return;

    const statusEl = document.getElementById('statusText');

    statusEl.textContent = 'Sai rồi! Hãy thử lại.';
    statusEl.className = 'error';

    // Ghi nhớ đường đi vẫn tiếp tục đếm giờ
    if (chosenMode !== 'path') {
        clearAnswerTimer();
    }
}
function loseLife() {
    lives--;
    updateHeader();
    if (lives <= 0) {
        const statusEl = document.getElementById('statusText');
        statusEl.textContent = 'Hết mạng! Bạn dừng lại ở màn ' + stage + '.';
        statusEl.className = 'error';
        document.querySelectorAll('.grid-cell').forEach(c => c.onclick = null);
        document.getElementById('dirPad').classList.add('hidden');
        document.getElementById('dirHint').classList.add('hidden');
        mazeInputEnabled = false;
        clearAnswerTimer();
        clearObserveCountdown();
        clearTimeout(gameTimer);
        clearTimeout(pathAnimTimer);
        gameTimer = setTimeout(showGameOver, 900);
    }
}
function startAnswerTimer() {
    clearAnswerTimer();
    if (!cfg.timeLimit) return;
    const timerEl = document.getElementById('timerDisplay');
    timerEl.classList.remove('hidden');
    let remaining = cfg.timeLimit;
    timerEl.textContent = (remaining / 1000).toFixed(1) + 's';
    answerTimer = setInterval(() => {
        remaining -= 100;
        if (remaining <= 0) {
            clearInterval(answerTimer);
            timerEl.classList.add('hidden');
            onTimeUp();
        } else {
            timerEl.textContent = (remaining / 1000).toFixed(1) + 's';
        }
    }, 100);
}

function clearAnswerTimer() {
    if (answerTimer) { clearInterval(answerTimer); answerTimer = null; }
    document.getElementById('timerDisplay').classList.add('hidden');
}

function onTimeUp() {

    if (chosenMode === 'path') {
        inputEnabled = false;
    }
    const statusEl = document.getElementById('statusText');
    statusEl.textContent = 'Hết giờ!';
    statusEl.className = 'error';
    if (chosenMode === 'maze') {
        mazeInputEnabled = false;
        clearFog();
    }
    loseLife();
    if (lives <= 0) return;
    gameTimer = setTimeout(restartCurrentStage, 1200);
}
function onStageCleared() {
    const statusEl = document.getElementById('statusText');
    statusEl.textContent = 'Chính xác! Sang màn tiếp theo...';
    statusEl.className = 'success';
    stage++;
    updateHeader();

    if (chosenMode === 'numbers') {
        if (stage % 2 === 1) cellCount++;
        gameTimer = setTimeout(startNumbersRound, 1200);
    } else if (chosenMode === 'path') {
        if (stage % 2 === 1) {
            currentMoveSpeed = Math.max(cfg.minSpeed, currentMoveSpeed - cfg.speedStep);
        }
        gameTimer = setTimeout(playPathStage, 1200);
    } else {
        gameTimer = setTimeout(playMazeStage, 1200);
    }
}
function registerCorrectPick() {
    comboCount++;
    multiplier = Math.min(5, 1 + Math.floor(comboCount / 5));
    score += 1 * multiplier;
    updateScoreDisplay();
}

function resetCombo() {
    comboCount = 0;
    multiplier = 1;
    updateScoreDisplay();
}
function getBestKey() {
    return 'Best_' + chosenMode + '_' + chosenDiff;
}
function getBestScore() {
    return Number(localStorage.getItem(getBestKey()) || 0);
}
function getMedal(points) {
    if (points >= 500) return '🥇';
    if (points >= 300) return '🥈';
    if (points >= 100) return '🥉';
    return '-';
}
function showGameOver() {
    lastRank = saveToBoard(score);
    renderLeaderboard();
    const best = Math.max(score, getBestScore());
    localStorage.setItem(getBestKey(), best);
    document.getElementById('goScore').textContent = score;
    document.getElementById('goBest').textContent = best;
    document.getElementById('goMedal').textContent = getMedal(score);
    document.getElementById('gameOverlay').classList.remove('hidden');
}
function playAgain() {
    document.getElementById('gameOverlay').classList.add('hidden');
    startGame();
}

function goToMenuFromGameOver() {
    document.getElementById('gameOverlay').classList.add('hidden');
    backToMenu();
}
function restartCurrentStage() {
    if (chosenMode === 'numbers') startNumbersRound(true);
    else if (chosenMode === 'path') playPathStage();
    else playMazeStage();
}
function initPlayerName() {
    let saved = localStorage.getItem('playerName');
    if (!saved) {
        saved = 'User' + Math.floor(1000 + Math.random() * 9000);
        localStorage.setItem('playerName', saved);
    }
    document.getElementById('playerName').textContent = saved;
}
initPlayerName();
function clearObserveCountdown() {
    if (observeCountdownTimer) {
        clearInterval(observeCountdownTimer);
        observeCountdownTimer = null;
    }
    document.getElementById('timerDisplay').classList.add('hidden');
}

let cardWaiting = false;
let cardOnClose = null;
const CARD_AUTO_MS = 1500;
const CARD_RULE_MS = 5000;

function showCard({ title, tag = '', kind = 'amber', desc = '', wait = false, ms = CARD_AUTO_MS, onClose }) {
    const card = document.getElementById('stageIntro');
    card.dataset.kind = kind;
    document.getElementById('stageIntroNumber').textContent = title;
    document.getElementById('stageIntroTag').textContent = tag;
    document.getElementById('stageIntroDesc').textContent = desc;
    document.getElementById('stageIntroTag').classList.toggle('hidden', !tag);
    document.getElementById('stageIntroDesc').classList.toggle('hidden', !desc);
    document.getElementById('stageIntroGo').classList.toggle('hidden', !wait);
    card.classList.remove('hidden');

    cardOnClose = onClose || null;
    cardWaiting = wait;
    clearTimeout(gameTimer);
    if (!wait) gameTimer = setTimeout(closeCard, ms);
}

function closeCard() {
    clearTimeout(gameTimer);
    document.getElementById('stageIntro').classList.add('hidden');
    const callback = cardOnClose;
    cardOnClose = null;          // chỉ chạy một lần
    cardWaiting = false;
    if (callback) callback();
}

function hideCard() {            // dùng khi thoát về menu giữa chừng
    clearTimeout(gameTimer);
    cardOnClose = null;
    cardWaiting = false;
    document.getElementById('stageIntro').classList.add('hidden');
}

document.addEventListener('keydown', (e) => {
    if (!cardWaiting) return;
    if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        closeCard();
    }
});