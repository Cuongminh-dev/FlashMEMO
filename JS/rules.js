function rndInt(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }
function rndPick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function rndPickN(arr, k) {
    const pool = [...arr], out = [];
    while (out.length < k && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
}
const RULE_DEFS = {
    // ----- LUẬT XANH -----
    onlyEven: {
        color: 'green', make: () => ({
            text: 'Chỉ bấm số chẵn', allow: (n) => n % 2 === 0
        })
    },
    onlyOdd: {
        color: 'green', make: () => ({
            text: 'Chỉ bấm số lẻ', allow: (n) => n % 2 === 1
        })
    },
    evenThenOdd: {
        color: 'green', make: () => ({
            text: 'Bấm các số chẵn trước, rồi mới bấm các số lẻ',
            compare: (a, b) => (a.n % 2) - (b.n % 2) || a.n - b.n
        })
    },
    oddThenEven: {
        color: 'green', make: () => ({
            text: 'Bấm các số lẻ trước, rồi mới bấm các số chẵn',
            compare: (a, b) => (b.n % 2) - (a.n % 2) || a.n - b.n
        })
    },
    noCorners: {
        color: 'green', make: () => ({
            text: 'Không bấm các ô ở 4 góc',
            allowPos: (pos, size) => ![0, size - 1, size * (size - 1), size * size - 1].includes(pos)
        })
    },
    noEdge: {
        color: 'green', make: (ctx) => {
            const side = ctx.side || rndPick(['top', 'bottom', 'left', 'right']);
            const name = { top: 'trên', bottom: 'dưới', left: 'trái', right: 'phải' }[side];
            return {
                text: 'Không bấm các ô ở cạnh ' + name,
                allowPos: (pos, size) => {
                    const row = Math.floor(pos / size), col = pos % size;
                    if (side === 'top') return row !== 0;
                    if (side === 'bottom') return row !== size - 1;
                    if (side === 'left') return col !== 0;
                    return col !== size - 1;
                },
            };
        }
    },
    descending: {
        color: 'green', make: () => ({
            text: 'Bấm theo thứ tự từ lớn đến bé', compare: (a, b) => b.n - a.n
        })
    },

    // ----- LUẬT ĐỎ -----
    noNumber: {
        color: 'red', make: (ctx) => {
            const x = ctx.x || rndInt(1, ctx.cellCount);
            return { text: 'Không bấm số ' + x, allow: (n) => n !== x };
        }
    },
    noOddBelow: {
        color: 'red', make: (ctx) => {
            const t = ctx.t || rndPick([5, 7, 9].filter(v => v <= 2 * ctx.size - 1));
            return { text: 'Không bấm số lẻ nhỏ hơn ' + t, allow: (n) => !(n % 2 === 1 && n < t) };
        }
    },
    noEvenBelow: {
        color: 'red', make: (ctx) => {
            const t = ctx.t || rndPick([6, 8, 10].filter(v => v <= 2 * ctx.size));
            return { text: 'Không bấm số chẵn nhỏ hơn ' + t, allow: (n) => !(n % 2 === 0 && n < t) };
        }
    },
    firstNumbers: {
        color: 'red', make: (ctx) => {
            const count = ctx.size >= 4 ? rndInt(1, 2) : 1;
            const pool = Array.from({ length: ctx.cellCount - 1 }, (_, i) => i + 2);
            const nums = ctx.nums || rndPickN(pool, count);
            const text = nums.length === 1
                ? 'Bấm số ' + nums[0] + ' trước'
                : 'Bấm số ' + nums[0] + ' rồi số ' + nums[1] + ' trước';
            return { text, first: nums };
        }
    },
};

// ===== Tính đáp án hợp lệ =====
function computeNumberAnswer(layout, size, rules) {
    const all = layout.map((pos, i) => ({ pos, n: i + 1 }));

    const firstNums = rules.flatMap(r => r.first || []);
    const head = firstNums.map(n => all.find(it => it.n === n)).filter(Boolean);

    let rest = all.filter(it => !firstNums.includes(it.n));
    for (const r of rules) {
        if (r.allow) rest = rest.filter(it => r.allow(it.n));
        if (r.allowPos) rest = rest.filter(it => r.allowPos(it.pos, size));
    }

    const orderRule = rules.find(r => r.compare);
    rest.sort(orderRule ? orderRule.compare : (a, b) => a.n - b.n);

    return [...head, ...rest].map(it => it.pos);
}

let redRules = [];
let greenRule = null;
let nextRuleNo = 1;

function resetRules() { redRules = []; greenRule = null; nextRuleNo = 1; }
function getActiveRules() { return greenRule ? [...redRules, greenRule] : [...redRules]; }

const RULE_SETTINGS = {
    maxRed: 2,
    minValid: 2,
    firstRedStage: 3,
    weights: { none: 20, green: 40, red: 30, remove: 10 },
};

function buildRule(key, ctx) {
    return { key, color: RULE_DEFS[key].color, ...RULE_DEFS[key].make(ctx) };
}

function randomLayout(count, size) {
    return rndPickN(Array.from({ length: size * size }, (_, i) => i), count);
}

function findLayout(reds, green, count, size) {
    const rules = green ? [...reds, green] : reds;
    for (let i = 0; i < 60; i++) {
        const layout = randomLayout(count, size);
        const answer = computeNumberAnswer(layout, size, rules);
        if (answer.length < RULE_SETTINGS.minValid) continue;
        if (green && answer.join() === computeNumberAnswer(layout, size, reds).join()) continue;
        return layout;
    }
    return null;
}

function redConflict(rules) {
    const firstNums = rules.flatMap(r => r.first || []);
    return rules.some(r => r.allow && !firstNums.every(n => r.allow(n)));
}

function drawGreenRule(count, size) {
    const keys = Object.keys(RULE_DEFS).filter(k => RULE_DEFS[k].color === 'green');
    for (let i = 0; i < 10; i++) {
        const rule = buildRule(rndPick(keys), { cellCount: count, size });
        const layout = findLayout(redRules, rule, count, size);
        if (layout) return { rule, layout };
    }
    return null;
}

function drawRedRule(count, size) {
    const keys = Object.keys(RULE_DEFS)
        .filter(k => RULE_DEFS[k].color === 'red' && !redRules.some(r => r.key === k));
    for (let i = 0; i < 10 && keys.length; i++) {
        const rule = buildRule(rndPick(keys), { cellCount: count, size });
        const all = [...redRules, rule];
        if (redConflict(all)) continue;
        if (!findLayout(all, null, count, size)) continue;
        return rule;
    }
    return null;
}

// Bốc loại thẻ: 'none' | 'green' | 'red' | 'remove'
function pickCardType(stageNo, playableOnly) {
    const w = { ...RULE_SETTINGS.weights };
    if (playableOnly || stageNo < RULE_SETTINGS.firstRedStage || redRules.length >= RULE_SETTINGS.maxRed) w.red = 0;
    if (playableOnly || redRules.length === 0) w.remove = 0;
    let roll = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const [type, weight] of Object.entries(w)) {
        roll -= weight;
        if (roll < 0) return type;
    }
    return 'none';
}