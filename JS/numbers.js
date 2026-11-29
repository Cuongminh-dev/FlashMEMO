let numberLayout = [];
const OBSERVE_MS_PER_CELL = 500;
function roundCount() { return Math.min(cellCount, cfg.gridSize * cfg.gridSize); }

function playSequenceStage(layout) {
    updateHeader();
    playerProgress = 0;
    const statusEl = document.getElementById('statusText');
    const size = cfg.gridSize;
    const count = roundCount();

    if (!layout) {                                        // chơi lại, hoặc gọi trực tiếp
        layout = findLayout(redRules, greenRule, count, size);
        if (!layout) {                                    // luật xanh không áp dụng được thì bỏ luật xanh
            greenRule = null;
            layout = findLayout(redRules, null, count, size) || randomLayout(count, size);
        }
    }
    numberLayout = layout;
    answer = computeNumberAnswer(numberLayout, size, getActiveRules());
    cfg.timeLimit = cfg.timePerCell ? answer.length * cfg.timePerCell + cfg.timeBonus : null;

    renderSequenceGrid(true);
    statusEl.textContent = 'Hãy ghi nhớ...';
    statusEl.className = 'active';
    clearTimeout(gameTimer);
    gameTimer = setTimeout(() => {
        renderSequenceGrid(false);
        statusEl.textContent = 'Chọn lại theo đúng thứ tự!';
        statusEl.className = 'active';
        startAnswerTimer();
    }, numberLayout.length * OBSERVE_MS_PER_CELL);
}

// Bắt đầu một lượt: bốc thẻ rồi vào màn chơi
function startNumbersRound(isRetry = false) {
    if (isRetry) {                                        // chơi lại cùng màn, giữ nguyên luật
        showCard({ title: 'MÀN ' + stage, onClose: () => playSequenceStage() });
        return;
    }
    greenRule = null;                                     // luật xanh chỉ có hiệu lực một màn
    nextNumbersCard(false);
}

function nextNumbersCard(playableOnly) {
    const size = cfg.gridSize;
    const count = roundCount();
    const type = pickCardType(stage, playableOnly);

    if (type === 'red') {
        const rule = drawRedRule(count, size);
        if (rule) {
            rule.no = nextRuleNo++;
            redRules.push(rule);
            showCard({
                title: 'LUẬT ' + rule.no, tag: 'LUẬT ĐỎ · LUÔN THỰC HIỆN TRƯỚC', kind: 'red',
                desc: rule.text, ms: CARD_RULE_MS, onClose: () => nextNumbersCard(true)
            });
            return;
        }
    } else if (type === 'remove') {
        const target = rndPick(redRules);
        redRules = redRules.filter(r => r.no !== target.no);
        showCard({
            title: 'XÓA LUẬT ' + target.no, tag: 'LUẬT ĐỎ ĐƯỢC GỠ BỎ', kind: 'amber',
            ms: 3000, onClose: () => nextNumbersCard(true)
        });
        return;
    } else if (type === 'green') {
        const drawn = drawGreenRule(count, size);
        if (drawn) {
            greenRule = drawn.rule;
            showCard({
                title: 'MÀN ' + stage, tag: 'LUẬT XANH · THỰC HIỆN TRONG MÀN NÀY', kind: 'green',
                desc: drawn.rule.text, ms: CARD_RULE_MS,
                onClose: () => playSequenceStage(drawn.layout)
            });
            return;
        }
    }
    showCard({ title: 'MÀN ' + stage, onClose: () => playSequenceStage() });
}
function renderSequenceGrid(showAnswer) {
    const grid = document.getElementById('gameGrid');
    grid.style.display = 'grid';
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${cfg.gridSize}, 1fr)`;
    grid.style.gridTemplateRows = `repeat(${cfg.gridSize}, 1fr)`;
    const total = cfg.gridSize * cfg.gridSize;
    for (let pos = 0; pos < total; pos++) {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        const idx = numberLayout.indexOf(pos);
        if (idx !== -1 && showAnswer) {
            cell.textContent = idx + 1;
        }
        if (!showAnswer) {
            cell.onclick = () => handleSequencePick(pos, cell);
        }
        grid.appendChild(cell);
    }
}