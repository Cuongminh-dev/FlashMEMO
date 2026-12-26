let inputEnabled = false
function getNeighbors(pos, size) {
    const row = Math.floor(pos / size), col = pos % size, result = [];
    if (row > 0) result.push(pos - size);
    if (row < size - 1) result.push(pos + size);
    if (col > 0) result.push(pos - 1);
    if (col < size - 1) result.push(pos + 1);
    return result;
}
function generatePathToLastRow(size, minLen, maxLen) {
    maxLen = Math.max(maxLen, size);
    minLen = Math.min(minLen, maxLen);
    while (true) {
        const startCol = Math.floor(Math.random() * size);
        let stack = [startCol];
        let visited = new Set([startCol]);
        let reached = false;

        while (true) {
            const current = stack[stack.length - 1];
            const curRow = Math.floor(current / size);
            if (curRow === size - 1) {
                reached = true;
                break;
            }

            const neighbors = getNeighbors(current, size).filter(n => !visited.has(n));
            if (neighbors.length === 0) {
                stack.pop();
                if (stack.length === 0) break;
                continue;
            }
            const next = neighbors[Math.floor(Math.random() * neighbors.length)];
            stack.push(next);
            visited.add(next);
        }
        if (reached && stack.length >= minLen && stack.length <= maxLen) return stack;
    }
}
function buildEmptyGrid(size) {
    const grid = document.getElementById('gameGrid');
    grid.style.display = 'grid';
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
    grid.style.gridTemplateRows = `repeat(${size}, 1fr)`;
    for (let pos = 0; pos < size * size; pos++) {
        const cell = document.createElement('div');
        cell.className = 'grid-cell';
        cell.onclick = () => {
            if (!inputEnabled || playerProgress >= answer.length) {
                return;
            }

            handleSequencePick(pos, cell);

            if (playerProgress === answer.length || lives <= 0) {
                inputEnabled = false;
            }
        };
        grid.appendChild(cell);
    }
}

// =======================================
// 1. XÁC ĐỊNH BIẾN THỂ CỦA MÀN CHƠI
// =======================================

function pathModifiers(diff, level) {

    // Màn lẻ: Chơi bình thường
    if (level % 2 !== 0) {
        return {
            decoy: false,
            portal: false
        };
    }

    // Màn chẵn: Chọn ngẫu nhiên 1 trong 2 biến thể
    const isDecoy = Math.random() < 0.5;

    return {
        decoy: isDecoy,
        portal: !isDecoy
    };
}


// =======================================
// 2. TẠO ĐƯỜNG ĐI VÀ CÁC BIẾN THỂ
// =======================================

function makePathRound(config, diff, level) {
    const { decoy, portal } = pathModifiers(diff, level);

    const size = config.gridSize;

    const max = Math.min(
        config.maxLenCap,
        config.maxLen + Math.floor((level - 1) / 2)
    );

    // ===== CẤU HÌNH SỐ LƯỢNG CỔNG =====
    const pairCount = portal ? {
        easy: 2,
        medium: 2,
        hard: 3
    }[diff] : 0;

    // Sinh thêm 3 ô cho mỗi lần dịch chuyển
    const extra = pairCount * 3;

    const steps = generatePathToLastRow(
        size,
        config.minLen + extra,
        max + extra
    );

    // ===== TẠO CỔNG DỊCH CHUYỂN =====
    const portalCells = new Set();

    let first = 1; // Không đặt cổng tại ô S

    for (let left = pairCount; left > 0; left--) {

        // Đảm bảo đủ vị trí cho những cổng còn lại
        const last = steps.length - 6 * left;

        const entry = first + Math.floor(
            Math.random() * (last - first + 1)
        );

        // Loại bỏ 3 ô giữa cổng vào và cổng ra
        steps.splice(entry + 1, 3);

        // Đánh dấu hai đầu cổng
        portalCells.add(steps[entry]);
        portalCells.add(steps[entry + 1]);

        // Giữa hai cặp cổng có ít nhất 1 ô thường
        first = entry + 3;
    }

    // ===== TẠO DỮ LIỆU HIỂN THỊ =====
    const frames = steps.map(pos => ({
        pos,
        isPortal: portalCells.has(pos),
        fake: null
    }));

    // ===== TẠO BÓNG GIẢ =====
    if (decoy) {

        // Cấu hình số lượng bóng giả
        const count = {
            easy: 2,
            medium: 3,
            hard: 4
        }[diff];

        const slots = frames
            .slice(1, -1)
            .filter(f => !f.isPortal);

        const free = Array.from(
            { length: size * size },
            (_, i) => i
        ).filter(pos => !steps.includes(pos));

        const pick = arr =>
            arr[Math.floor(Math.random() * arr.length)];

        for (let j = 0; j < count; j++) {

            const from = Math.floor(
                j * slots.length / count
            );

            const to = Math.floor(
                (j + 1) * slots.length / count
            );

            const frame = pick(slots.slice(from, to));

            const near = getNeighbors(frame.pos, size)
                .filter(p => free.includes(p));

            frame.fake = pick(near.length ? near : free);

            free.splice(free.indexOf(frame.fake), 1);
        }
    }

    return { steps, frames, decoy, portal };
}


// =======================================
// 3. TRÌNH CHIẾU ĐƯỜNG ĐI
// =======================================

function animatePathReveal(frames, stepDuration, onDone) {
    const cells = document
        .getElementById('gameGrid')
        .children;

    let i = 0;

    // Xóa hiệu ứng của ô trước đó
    function clear(pos) {
        if (pos === null) return;

        cells[pos].classList.remove(
            'path-lit',
            'path-decoy',
            'path-portal'
        );

        cells[pos].textContent = '';
    }

    function step() {

        // Xóa cả ô thật và ô giả trước đó
        if (i > 0) {
            clear(frames[i - 1].pos);
            clear(frames[i - 1].fake);
        }

        // Đã trình chiếu xong
        if (i === frames.length) {
            pathAnimTimer = setTimeout(
                onDone,
                stepDuration
            );
            return;
        }

        const f = frames[i];
        const cell = cells[f.pos];

        // Hiển thị ô thật hoặc cổng dịch chuyển
        cell.classList.add(
            f.isPortal ? 'path-portal' : 'path-lit'
        );

        // Hiển thị ký hiệu
        if (f.isPortal) {
            cell.textContent = '◎';
        }
        else if (i === 0) {
            cell.textContent = 'S';
        }
        else if (i === frames.length - 1) {
            cell.textContent = 'E';
        }

        // Hiển thị bóng giả cùng lúc
        if (f.fake !== null) {
            cells[f.fake].classList.add('path-decoy');
            cells[f.fake].textContent = '×';
        }

        i++;

        // Cổng hiển thị tối thiểu 350 ms
        // để người chơi nhận biết được vị trí
        const delay = f.isPortal
            ? Math.max(350, stepDuration)
            : stepDuration;

        pathAnimTimer = setTimeout(step, delay);
    }

    step();
}


// =======================================
// 4. KHỞI TẠO MÀN CHƠI
// =======================================

function playPathStage() {

    clearTimeout(gameTimer);
    clearTimeout(pathAnimTimer);
    clearAnswerTimer();

    updateHeader();

    playerProgress = 0;
    inputEnabled = false;

    const status = document.getElementById('statusText');

    // Tạo màn chơi
    const round = makePathRound(
        cfg,
        chosenDiff,
        stage
    );

    // Đáp án chỉ chứa đường đi thật
    answer = round.steps;

    // Giữ nguyên cách tính thời gian hiện tại
    cfg.timeLimit = cfg.timePerCell
        ? answer.length * cfg.timePerCell + cfg.timeBonus
        : null;

    buildEmptyGrid(cfg.gridSize);

    // Bắt đầu trình chiếu
    function reveal() {

        status.textContent = 'Hãy ghi nhớ đường đi...';
        status.className = 'active';

        animatePathReveal(
            round.frames,
            currentMoveSpeed,
            () => {

                inputEnabled = true;

                status.textContent =
                    'Vẽ lại đúng đường đi!';

                startAnswerTimer();
            }
        );
    }

    // ===================================
    // THÔNG BÁO BIẾN THỂ
    // ===================================

    const tags = [];
    const hints = [];

    if (round.decoy) {
        tags.push('BÓNG GIẢ');

        const fakeCount = round.frames
            .filter(f => f.fake !== null).length;

        hints.push(
            `Có ${fakeCount} bóng giả xuất hiện. ` +
            `Hãy bỏ qua các ô tím có dấu × và ghi nhớ đường đi thật.`
        );
    }

    if (round.portal) {
        tags.push('CỔNG DỊCH CHUYỂN');

        const portalCount = round.frames
            .filter(f => f.isPortal).length / 2;

        hints.push(
            `Có ${portalCount} cặp cổng dịch chuyển. ` +
            `Bấm các ô vàng ◎ theo thứ tự xuất hiện, ` +
            `bỏ qua các ô ở giữa mỗi cặp cổng.`
        );
    }

    // Màn bình thường thì chơi luôn
    if (!tags.length) {
        return reveal();
    }

    // Tận dụng modal có sẵn của game
    showCard({
        title: 'MÀN ' + stage,
        tag: tags.join(' + '),
        desc: hints.join(' '),
        wait: true,
        onClose: reveal
    });
}