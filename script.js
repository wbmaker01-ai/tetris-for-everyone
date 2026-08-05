// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyCdGP1JetLV_KOD_KkAZD22vNNQYw0hX-Y",
    authDomain: "tetris-rank.firebaseapp.com",
    projectId: "tetris-rank",
    storageBucket: "tetris-rank.firebasestorage.app",
    messagingSenderId: "253932718992",
    appId: "1:253932718992:web:ab91d9e7bfcd2b030ec115",
    measurementId: "G-XCX745GPK7",
    databaseURL: "https://tetris-rank-default-rtdb.asia-southeast1.firebasedatabase.app",
};

// Initialize Firebase (Compat)
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

const canvas = document.getElementById('tetris');
const context = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-piece');
const nextContext = nextCanvas.getContext('2d');

context.scale(30, 30);
nextContext.scale(20, 20);

// Game State
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let score = 0;
let level = 1;
let isPaused = true;
let isGameOver = false;

// Combo & Animation State
let comboCount = 0;
let floatingTexts = [];
let clearingFlashes = [];

const colors = [
    null,
    '#FF0D72', // T
    '#0DC2FF', // O
    '#0DFF72', // L
    '#F538FF', // J
    '#FF8E0D', // I
    '#FFE138', // S
    '#3877FF', // Z
];

const arena = createMatrix(12, 20);

const player = {
    pos: { x: 0, y: 0 },
    matrix: null,
    score: 0,
    next: null,
};

function createMatrix(w, h) {
    const matrix = [];
    while (h--) {
        matrix.push(new Array(w).fill(0));
    }
    return matrix;
}

function createPiece(type) {
    if (type === 'I') {
        return [
            [0, 1, 0, 0],
            [0, 1, 0, 0],
            [0, 1, 0, 0],
            [0, 1, 0, 0],
        ];
    } else if (type === 'L') {
        return [
            [0, 2, 0],
            [0, 2, 0],
            [0, 2, 2],
        ];
    } else if (type === 'J') {
        return [
            [0, 3, 0],
            [0, 3, 0],
            [3, 3, 0],
        ];
    } else if (type === 'O') {
        return [
            [4, 4],
            [4, 4],
        ];
    } else if (type === 'Z') {
        return [
            [5, 5, 0],
            [0, 5, 5],
            [0, 0, 0],
        ];
    } else if (type === 'S') {
        return [
            [0, 6, 6],
            [6, 6, 0],
            [0, 0, 0],
        ];
    } else if (type === 'T') {
        return [
            [0, 7, 0],
            [7, 7, 7],
            [0, 0, 0],
        ];
    }
}

function drawMatrix(matrix, offset, ctx = context) {
    matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                ctx.fillStyle = colors[value];
                ctx.fillRect(x + offset.x, y + offset.y, 1, 1);

                // Add a slight bevel effect
                ctx.lineWidth = 0.05;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
                ctx.strokeRect(x + offset.x, y + offset.y, 1, 1);
            }
        });
    });
}

function drawGrid() {
    context.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    context.lineWidth = 0.05;

    // Vertical lines
    for (let x = 1; x < 12; x++) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, 20);
        context.stroke();
    }

    // Horizontal lines
    for (let y = 1; y < 20; y++) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(12, y);
        context.stroke();
    }
}

function drawLineFlashes() {
    const now = Date.now();
    clearingFlashes = clearingFlashes.filter(flash => {
        const elapsed = now - flash.startTime;
        if (elapsed < 200) {
            const alpha = 1 - (elapsed / 200);
            context.fillStyle = `rgba(255, 255, 255, ${alpha * 0.8})`;
            context.fillRect(0, flash.y, 12, 1);
            return true;
        }
        return false;
    });
}

function drawFloatingTexts() {
    const now = Date.now();
    floatingTexts = floatingTexts.filter(item => {
        const elapsed = now - item.startTime;
        if (elapsed < 1200) {
            const progress = elapsed / 1200;
            const alpha = 1 - progress;
            const offsetY = progress * 1.5;

            context.save();
            context.font = 'bold 1.2px "Outfit", sans-serif';
            context.textAlign = 'center';

            // Glow shadow effect
            context.shadowColor = item.color;
            context.shadowBlur = 10;
            context.fillStyle = `rgba(255, 255, 255, ${alpha})`;

            context.fillText(item.text, item.x, item.y - offsetY);
            context.restore();
            return true;
        }
        return false;
    });
}

function draw() {
    // Clear board
    context.fillStyle = '#0f172a';
    context.fillRect(0, 0, canvas.width, canvas.height);

    drawGrid();
    drawMatrix(arena, { x: 0, y: 0 });
    drawMatrix(player.matrix, player.pos);
    drawLineFlashes();
    drawFloatingTexts();
}

function drawNext() {
    nextContext.fillStyle = '#1e293b';
    nextContext.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

    if (player.next) {
        // Center the piece
        const offsetX = (4 - player.next[0].length) / 2;
        const offsetY = (4 - player.next.length) / 2;
        drawMatrix(player.next, { x: offsetX, y: offsetY }, nextContext);
    }
}

function merge(arena, player) {
    player.matrix.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value !== 0) {
                arena[y + player.pos.y][x + player.pos.x] = value;
            }
        });
    });
}

function rotate(matrix, dir) {
    for (let y = 0; y < matrix.length; ++y) {
        for (let x = 0; x < y; ++x) {
            [
                matrix[x][y],
                matrix[y][x],
            ] = [
                    matrix[y][x],
                    matrix[x][y],
                ];
        }
    }

    if (dir > 0) {
        matrix.forEach(row => row.reverse());
    } else {
        matrix.reverse();
    }
}

function playerDrop() {
    player.pos.y++;
    if (collide(arena, player)) {
        player.pos.y--;
        soundManager.playSFX('drop');
        merge(arena, player);
        playerReset();
        arenaSweep();
        updateScore();
    }
    dropCounter = 0;
}

function playerHardDrop() {
    let drops = 0;
    while (!collide(arena, player)) {
        player.pos.y++;
        drops++;
    }
    player.pos.y--;
    soundManager.playSFX('drop');
    merge(arena, player);
    playerReset();
    arenaSweep();
    updateScore();
    dropCounter = 0;
}

function playerMove(offset) {
    player.pos.x += offset;
    if (collide(arena, player)) {
        player.pos.x -= offset;
    } else {
        soundManager.playSFX('move');
    }
}

function playerReset() {
    if (player.next === null) {
        player.next = createPiece(getRandomType());
    }
    player.matrix = player.next;
    player.next = createPiece(getRandomType());
    player.pos.y = 0;
    player.pos.x = (arena[0].length / 2 | 0) -
        (player.matrix[0].length / 2 | 0);

    if (collide(arena, player)) {
        console.log("Game Over Triggered");
        gameOver();
    }

    drawNext();
}

function playerRotate(dir) {
    const pos = player.pos.x;
    let offset = 1;
    rotate(player.matrix, dir);
    while (collide(arena, player)) {
        player.pos.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (offset > player.matrix[0].length) {
            rotate(player.matrix, -dir);
            player.pos.x = pos;
            return;
        }
    }
    soundManager.playSFX('rotate');
}

function collide(arena, player) {
    const m = player.matrix;
    const o = player.pos;
    for (let y = 0; y < m.length; ++y) {
        for (let x = 0; x < m[y].length; ++x) {
            if (m[y][x] !== 0 &&
                (arena[y + o.y] &&
                    arena[y + o.y][x + o.x]) !== 0) {
                return true;
            }
        }
    }
    return false;
}

function addFloatingText(text, color, yPos = 10) {
    floatingTexts.push({
        text: text,
        color: color,
        x: 6,
        y: yPos,
        startTime: Date.now()
    });
}

function arenaSweep() {
    let linesCleared = 0;
    const now = Date.now();

    outer: for (let y = arena.length - 1; y > 0; --y) {
        for (let x = 0; x < arena[y].length; ++x) {
            if (arena[y][x] === 0) {
                continue outer;
            }
        }

        // Add line flash
        clearingFlashes.push({ y: y, startTime: now });

        const row = arena.splice(y, 1)[0].fill(0);
        arena.unshift(row);
        ++y;

        linesCleared++;
    }

    if (linesCleared > 0) {
        comboCount++;
        score += linesCleared * 10 * linesCleared;
        soundManager.playSFX('clear', linesCleared);

        let label = '';
        let color = '#38bdf8';

        if (linesCleared === 1) {
            label = comboCount > 1 ? `COMBO x${comboCount}!` : 'SINGLE!';
            color = '#38bdf8';
        } else if (linesCleared === 2) {
            label = comboCount > 1 ? `DOUBLE! x${comboCount}` : 'DOUBLE!';
            color = '#4ade80';
        } else if (linesCleared === 3) {
            label = comboCount > 1 ? `TRIPLE! x${comboCount}` : 'TRIPLE!';
            color = '#fbbf24';
        } else if (linesCleared === 4) {
            label = comboCount > 1 ? `TETRIS!! x${comboCount}` : 'TETRIS!!';
            color = '#f43f5e';
        }

        addFloatingText(label, color, 8);
    } else {
        comboCount = 0;
    }
}

function updateScore() {
    document.getElementById('score').innerText = score;

    // Simple level up logic
    const newLevel = Math.floor(score / 100) + 1;
    if (newLevel > level) {
        level = newLevel;
        dropInterval = Math.max(100, 1000 - (level - 1) * 100);
        document.getElementById('level').innerText = level;
    }
}

function getRandomType() {
    const pieces = 'ILJOTSZ';
    return pieces[pieces.length * Math.random() | 0];
}

function update(time = 0) {
    if (isPaused) return;

    const deltaTime = time - lastTime;
    lastTime = time;

    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
        playerDrop();
    }

    draw();
    requestAnimationFrame(update);
}

function gameOver() {
    isGameOver = true;
    isPaused = true;

    soundManager.stopTheme();
    soundManager.playSFX('gameover');

    document.getElementById('game-overlay').classList.remove('hidden');
    document.getElementById('start-screen').classList.add('hidden');
    document.getElementById('game-over-screen').classList.remove('hidden');
    document.getElementById('final-score-value').innerText = score;

    fetchLeaderboard();
}

function resetGame() {
    arena.forEach(row => row.fill(0));
    score = 0;
    level = 1;
    comboCount = 0;
    floatingTexts = [];
    clearingFlashes = [];
    dropInterval = 1000;
    updateScore();
    isGameOver = false;
    playerReset();

    document.getElementById('game-overlay').classList.add('hidden');
    document.getElementById('start-screen').classList.remove('hidden');
    document.getElementById('game-over-screen').classList.add('hidden');

    isPaused = false;
    soundManager.playTheme();
    update();
}

// Firebase Logic (Compat) - Secured against XSS
function saveScore() {
    const nameInput = document.getElementById('player-name');
    const name = nameInput.value.trim();

    if (!name) {
        alert('이름을 입력해주세요!');
        return;
    }

    const scoresRef = db.ref('scores');
    scoresRef.push({
        name: name,
        score: score,
        timestamp: firebase.database.ServerValue.TIMESTAMP
    }).then(() => {
        alert('점수가 저장되었습니다!');
        nameInput.value = '';
        fetchLeaderboard();
    }).catch((error) => {
        console.error("Error saving score: ", error);
        alert('점수 저장에 실패했습니다.');
    });
}

function fetchLeaderboard() {
    const scoresRef = db.ref('scores');
    scoresRef.orderByChild('score').limitToLast(200).once('value', (snapshot) => {
        const leaderboardList = document.getElementById('leaderboard-list');
        leaderboardList.innerHTML = '';

        const scores = [];
        snapshot.forEach((childSnapshot) => {
            scores.push(childSnapshot.val());
        });

        // Firebase returns ascending order, so reverse it to get highest first
        scores.reverse();

        const uniqueScores = [];
        const seenNames = new Set();

        for (const entry of scores) {
            if (!seenNames.has(entry.name)) {
                seenNames.add(entry.name);
                uniqueScores.push(entry);
                if (uniqueScores.length >= 50) break;
            }
        }

        // XSS Safe DOM Construction
        uniqueScores.forEach((entry, index) => {
            const li = document.createElement('li');

            const nameSpan = document.createElement('span');
            nameSpan.textContent = `${index + 1}. ${entry.name}`;

            const scoreSpan = document.createElement('span');
            scoreSpan.textContent = entry.score;

            li.appendChild(nameSpan);
            li.appendChild(scoreSpan);
            leaderboardList.appendChild(li);
        });
    });
}

// Key Controls
document.addEventListener('keydown', event => {
    if (isPaused) return;

    if (event.keyCode === 37) {
        playerMove(-1);
    } else if (event.keyCode === 39) {
        playerMove(1);
    } else if (event.keyCode === 40) {
        playerDrop();
    } else if (event.keyCode === 38) {
        playerRotate(1);
    } else if (event.keyCode === 32) {
        playerHardDrop();
    }
});

// Mobile / Touch Button Controls
function bindTouchButton(id, action) {
    const btn = document.getElementById(id);
    if (!btn) return;

    const handleAction = (e) => {
        if (e) e.preventDefault();
        if (isPaused) return;
        action();
    };

    btn.addEventListener('touchstart', handleAction, { passive: false });
    btn.addEventListener('click', (e) => {
        // Prevent duplicate trigger if touchstart already handled it
        if (e.detail === 0) return; // Triggered programmatically or via touch
        handleAction(e);
    });
}

bindTouchButton('btn-left', () => playerMove(-1));
bindTouchButton('btn-right', () => playerMove(1));
bindTouchButton('btn-rotate', () => playerRotate(1));
bindTouchButton('btn-down', () => playerDrop());
bindTouchButton('btn-drop', () => playerHardDrop());

document.getElementById('start-btn').addEventListener('click', () => {
    resetGame();
});

document.getElementById('restart-btn').addEventListener('click', () => {
    resetGame();
});

document.getElementById('save-score-btn').addEventListener('click', () => {
    saveScore();
});

// Sound Control
const muteBtn = document.getElementById('mute-btn');
muteBtn.addEventListener('click', () => {
    const isMuted = soundManager.toggleMute(!isPaused && !isGameOver);
    muteBtn.innerText = isMuted ? '🔇 OFF' : '🔊 ON';
    muteBtn.blur();
});

// Handle visibility change to pause music when tab is hidden
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        soundManager.stopTheme();
    } else if (!isPaused && !isGameOver) {
        soundManager.playTheme();
    }
});

// --- Admin Mode & Password Hashing ---
const ADMIN_PASSWORD_HASH = '6e22bd4867cc0da43411dc1e912861738fdab4427a5efbc1e0b0a5e7d07f024f'; // SHA-256 for '8582'

async function hashPassword(plainText) {
    const encoder = new TextEncoder();
    const data = encoder.encode(plainText);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

const adminTrigger = document.getElementById('admin-trigger');
const adminAuthModal = document.getElementById('admin-auth-modal');
const adminPasswordInput = document.getElementById('admin-password-input');
const adminLoginBtn = document.getElementById('admin-login-btn');
const adminCancelBtn = document.getElementById('admin-cancel-btn');

const adminPanelModal = document.getElementById('admin-panel-modal');
const adminCloseBtn = document.getElementById('admin-close-btn');

if (adminTrigger) {
    adminTrigger.addEventListener('click', () => {
        adminPasswordInput.value = '';
        adminAuthModal.classList.remove('hidden');
        adminPasswordInput.focus();
    });
}

adminCancelBtn.addEventListener('click', () => {
    adminAuthModal.classList.add('hidden');
});

adminCloseBtn.addEventListener('click', () => {
    adminPanelModal.classList.add('hidden');
    fetchLeaderboard();
});

async function verifyAdminPassword() {
    const inputVal = adminPasswordInput.value.trim();
    if (!inputVal) {
        alert('비밀번호를 입력해주세요.');
        return;
    }

    const hashedInput = await hashPassword(inputVal);
    if (hashedInput === ADMIN_PASSWORD_HASH) {
        adminAuthModal.classList.add('hidden');
        adminPanelModal.classList.remove('hidden');
        fetchAdminLeaderboard();
    } else {
        alert('비밀번호가 올바르지 않습니다.');
        adminPasswordInput.value = '';
        adminPasswordInput.focus();
    }
}

adminLoginBtn.addEventListener('click', verifyAdminPassword);
adminPasswordInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        verifyAdminPassword();
    }
});

function fetchAdminLeaderboard() {
    const scoresRef = db.ref('scores');
    scoresRef.orderByChild('score').limitToLast(200).once('value', (snapshot) => {
        const adminList = document.getElementById('admin-leaderboard-list');
        adminList.innerHTML = '';

        const scores = [];
        snapshot.forEach((childSnapshot) => {
            scores.push({
                key: childSnapshot.key,
                ...childSnapshot.val()
            });
        });

        scores.reverse();

        if (scores.length === 0) {
            const li = document.createElement('li');
            li.textContent = '등록된 점수 기록이 없습니다.';
            li.style.color = '#94a3b8';
            li.style.justifyContent = 'center';
            adminList.appendChild(li);
            return;
        }

        scores.forEach((entry, index) => {
            const li = document.createElement('li');

            const infoDiv = document.createElement('div');
            infoDiv.className = 'admin-info';

            const nameSpan = document.createElement('span');
            nameSpan.textContent = `${index + 1}. ${entry.name}`;

            const scoreSpan = document.createElement('span');
            scoreSpan.className = 'admin-score';
            scoreSpan.textContent = `${entry.score}점`;

            infoDiv.appendChild(nameSpan);
            infoDiv.appendChild(scoreSpan);

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'btn-delete';
            deleteBtn.textContent = '삭제';
            deleteBtn.addEventListener('click', () => {
                if (confirm(`'${entry.name}' (${entry.score}점) 기록을 삭제하시겠습니까?`)) {
                    deleteLeaderboardItem(entry.key);
                }
            });

            li.appendChild(infoDiv);
            li.appendChild(deleteBtn);
            adminList.appendChild(li);
        });
    });
}

function deleteLeaderboardItem(key) {
    db.ref('scores/' + key).remove()
        .then(() => {
            alert('기록이 삭제되었습니다.');
            fetchAdminLeaderboard();
            fetchLeaderboard();
        })
        .catch((error) => {
            console.error("Error deleting record: ", error);
            alert('기록 삭제 실패: ' + error.message);
        });
}
