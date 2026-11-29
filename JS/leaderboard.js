const LEADERBOARD_MAX = 50;
const MODE_NAMES = { numbers: 'Ghi nhớ số', path: 'Ghi nhớ đường đi', maze: 'Mê cung bóng tối' };
const DIFF_NAMES = { easy: 'Dễ', medium: 'Trung bình', hard: 'Khó' };
let lastRank = -1;

function getBoardKey(mode = chosenMode, diff = chosenDiff) {
    return 'Board_' + mode + '_' + diff;
}

function getPlayerId() {
    let id = localStorage.getItem('playerId');
    if (!id) {
        id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
        localStorage.setItem('playerId', id);
    }
    return id;
}

function loadBoard(mode = chosenMode, diff = chosenDiff) {
    let raw;
    try {
        raw = JSON.parse(localStorage.getItem(getBoardKey(mode, diff))) || [];
    } catch (e) {
        return [];
    }

    const best = new Map();
    for (const e of raw) {
        const key = e.id || e.name;
        const cur = best.get(key);
        if (!cur || e.score > cur.score) best.set(key, e);
    }
    return [...best.values()].sort((a, b) => b.score - a.score || a.time - b.time);
}

function saveToBoard(points) {
    if (points <= 0) return -1;
    const id = getPlayerId();
    const name = localStorage.getItem('playerName') || 'Ẩn danh';

    const rows = new Map();
    for (const e of loadBoard()) rows.set(e.id || e.name, e);

    let entry = rows.get(id);
    if (!entry && rows.has(name) && !rows.get(name).id) {   // dòng cũ chưa có mã
        entry = rows.get(name);
        rows.delete(name);
    }

    if (!entry || points > entry.score) {
        entry = { id, name, score: points, time: Date.now() };
    } else {
        entry.id = id;
        entry.name = name;
    }
    rows.set(id, entry);

    const top = [...rows.values()]
        .sort((a, b) => b.score - a.score || a.time - b.time)
        .slice(0, LEADERBOARD_MAX);
    localStorage.setItem(getBoardKey(), JSON.stringify(top));
    return top.indexOf(entry);
}
function renameInBoards(oldName, newName) {
    const id = getPlayerId();
    Object.keys(localStorage)
        .filter(k => k.startsWith('Board_'))
        .forEach(k => {
            let rows;
            try {
                rows = JSON.parse(localStorage.getItem(k)) || [];
            } catch (e) {
                return;
            }
            rows.forEach(e => {
                if (e.id === id || (!e.id && e.name === oldName)) {
                    e.id = id;
                    e.name = newName;
                }
            });
            localStorage.setItem(k, JSON.stringify(rows));
        });
    renderLeaderboard();
}

function renderLeaderboard() {
    if (!chosenMode || !chosenDiff) return;
    const board = loadBoard();

    document.getElementById('lbTitle').textContent = 'Top 50 · ' + MODE_NAMES[chosenMode];
    document.getElementById('lbSub').textContent = 'Độ khó: ' + DIFF_NAMES[chosenDiff];

    const list = document.getElementById('lbList');
    list.innerHTML = '';

    if (board.length === 0) {
        const li = document.createElement('li');
        li.className = 'lb-empty';
        li.textContent = 'Chưa có điểm nào. Hãy là người đầu tiên!';
        list.appendChild(li);
        return;
    }

    board.forEach((entry, i) => {
        const li = document.createElement('li');
        const rank = document.createElement('span');
        const name = document.createElement('span');
        const sc = document.createElement('span');
        rank.className = 'lb-rank';
        name.className = 'lb-name';
        sc.className = 'lb-score';
        rank.textContent = i + 1;
        name.textContent = entry.name;
        sc.textContent = entry.score;
        li.append(rank, name, sc);
        list.appendChild(li);
    });
}