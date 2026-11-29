const LEADERBOARD_MAX = 50;
const MODE_NAMES = {
    numbers: 'Ghi nhớ số',
    path: 'Ghi nhớ đường đi',
    maze: 'Mê cung bóng tối'
};
const DIFF_NAMES = {
    easy: 'Dễ',
    medium: 'Trung bình',
    hard: 'Khó'
};

// Điền URL và Publishable / Anon Key của project Supabase vào đây
const SUPABASE_URL = 'https://roggqndadtbwcmdsnrra.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Uhcg386u29Sa1Nd5m0degA_h6d8V77I';

const supabaseClient = (
    window.supabase &&
    SUPABASE_URL.startsWith('https://') &&
    !SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_ANON_KEY.includes('YOUR_SUPABASE_ANON_KEY')
)
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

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

function loadLocalBoard(mode = chosenMode, diff = chosenDiff) {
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
    return [...best.values()]
        .sort((a, b) => b.score - a.score || (a.time || 0) - (b.time || 0))
        .slice(0, LEADERBOARD_MAX);
}

function saveLocalBoard(points, mode = chosenMode, diff = chosenDiff) {
    if (points <= 0) return -1;
    const id = getPlayerId();
    const name = localStorage.getItem('playerName') || 'Ẩn danh';

    const rows = new Map();
    for (const e of loadLocalBoard(mode, diff)) {
        rows.set(e.id || e.name, e);
    }

    let entry = rows.get(id);
    if (!entry && rows.has(name) && !rows.get(name).id) {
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
        .sort((a, b) => b.score - a.score || (a.time || 0) - (b.time || 0))
        .slice(0, LEADERBOARD_MAX);

    localStorage.setItem(getBoardKey(mode, diff), JSON.stringify(top));
    return top.findIndex(item => item.id === id);
}

async function fetchRemoteBoard(mode = chosenMode, diff = chosenDiff) {
    if (!supabaseClient || !mode || !diff) return null;

    const { data, error } = await supabaseClient
        .from('leaderboard_entries')
        .select('player_id, player_name, score, updated_at')
        .eq('mode', mode)
        .eq('diff', diff)
        .order('score', { ascending: false })
        .order('updated_at', { ascending: true })
        .limit(LEADERBOARD_MAX);

    if (error) {
        console.warn('Lỗi tải bảng xếp hạng Supabase:', error.message);
        return null;
    }

    return (data || []).map(row => ({
        id: row.player_id,
        name: row.player_name,
        score: row.score,
        time: new Date(row.updated_at).getTime()
    }));
}

async function saveToBoard(points) {
    if (points <= 0) return -1;

    const localRank = saveLocalBoard(points);
    if (!supabaseClient || !chosenMode || !chosenDiff) return localRank;

    const playerId = getPlayerId();
    const playerName = (localStorage.getItem('playerName') || 'Ẩn danh').trim() || 'Ẩn danh';

    try {
        const { data: existing, error: selectErr } = await supabaseClient
            .from('leaderboard_entries')
            .select('score')
            .eq('player_id', playerId)
            .eq('mode', chosenMode)
            .eq('diff', chosenDiff)
            .maybeSingle();

        if (selectErr) {
            console.warn('Lỗi kiểm tra điểm cũ:', selectErr.message);
            return localRank;
        }

        const prevBest = existing ? existing.score : 0;
        const nextScore = Math.max(prevBest, points);

        const { error: upsertErr } = await supabaseClient
            .from('leaderboard_entries')
            .upsert(
                {
                    player_id: playerId,
                    player_name: playerName,
                    mode: chosenMode,
                    diff: chosenDiff,
                    score: nextScore,
                    updated_at: points > prevBest ? new Date().toISOString() : undefined
                },
                { onConflict: 'player_id,mode,diff' }
            );

        if (upsertErr) {
            console.warn('Lỗi lưu điểm lên Supabase:', upsertErr.message);
            return localRank;
        }

        const remoteBoard = await fetchRemoteBoard(chosenMode, chosenDiff);
        if (remoteBoard) {
            localStorage.setItem(getBoardKey(chosenMode, chosenDiff), JSON.stringify(remoteBoard));
            return remoteBoard.findIndex(item => item.id === playerId);
        }
    } catch (err) {
        console.warn('Không thể kết nối Supabase:', err);
    }

    return localRank;
}

async function renameInBoards(oldName, newName) {
    const id = getPlayerId();
    const cleanName = newName.trim();
    if (!cleanName) return;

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
                    e.name = cleanName;
                }
            });
            localStorage.setItem(k, JSON.stringify(rows));
        });

    if (supabaseClient) {
        const { error } = await supabaseClient
            .from('leaderboard_entries')
            .update({ player_name: cleanName })
            .eq('player_id', id);

        if (error) {
            console.warn('Lỗi đổi tên trên Supabase:', error.message);
        }
    }

    await renderLeaderboard();
}

function drawLeaderboardRows(board) {
    const list = document.getElementById('lbList');
    list.innerHTML = '';

    if (!board || board.length === 0) {
        const li = document.createElement('li');
        li.className = 'lb-empty';
        li.textContent = 'Chưa có điểm nào. Hãy là người đầu tiên!';
        list.appendChild(li);
        return;
    }

    const myId = getPlayerId();
    board.forEach((entry, i) => {
        const li = document.createElement('li');
        if (entry.id && entry.id === myId) {
            li.classList.add('lb-me');
        }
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

async function renderLeaderboard() {
    if (!chosenMode || !chosenDiff) return;

    document.getElementById('lbTitle').textContent = 'Top 50 · ' + MODE_NAMES[chosenMode];
    document.getElementById('lbSub').textContent = 'Độ khó: ' + DIFF_NAMES[chosenDiff];

    // Hiển thị cache local trước cho mượt, rồi cập nhật từ Supabase
    const localBoard = loadLocalBoard(chosenMode, chosenDiff);
    drawLeaderboardRows(localBoard);

    const remoteBoard = await fetchRemoteBoard(chosenMode, chosenDiff);
    if (remoteBoard) {
        localStorage.setItem(getBoardKey(chosenMode, chosenDiff), JSON.stringify(remoteBoard));
        drawLeaderboardRows(remoteBoard);
    }
}