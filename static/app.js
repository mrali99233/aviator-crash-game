// Aviator Pro Engine Client - 60FPS Canvas & WebSocket Controller

let ws = null;
let soundEnabled = true;
let audioCtx = null;

let balance = 1000.00;
let currentBet = 0;
let hasPlacedBet = false;
let hasCashedOut = false;

const canvas = document.getElementById('aviator-canvas');
const ctx = canvas.getContext('2d');

const walletBalanceEl = document.getElementById('wallet-balance');
const historyBar = document.getElementById('history-bar');
const multiplierOverlay = document.getElementById('multiplier-overlay');
const statusLabel = document.getElementById('status-label');
const multiplierVal = document.getElementById('multiplier-val');
const subLabel = document.getElementById('sub-label');

const betAmountInput = document.getElementById('bet-amount-input');
const btnMinus = document.getElementById('btn-minus');
const btnPlus = document.getElementById('btn-plus');
const btnBet = document.getElementById('btn-bet');
const btnCashout = document.getElementById('btn-cashout');
const betSubText = document.getElementById('bet-sub-text');
const cashoutVal = document.getElementById('cashout-val');
const btnSound = document.getElementById('btn-sound');

// Animation State
let planeX = 0;
let planeY = 0;
let flightProgress = 0; // 0 to 1
let particles = [];
let animFrameId = null;
let gameState = 'waiting';
let currentMult = 1.00;

function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Web Audio FX Synthesizer
function playWinSound() {
    if (!soundEnabled) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.1);
        osc.frequency.setValueAtTime(783.99, now + 0.2);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.4);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + 0.4);
    } catch (e) {}
}

function playCrashSound() {
    if (!soundEnabled) return;
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.3);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.35);

        osc.connect(gain);
        gain.connect(audioCtx.destination);

        osc.start(now);
        osc.stop(now + 0.35);
    } catch (e) {}
}

btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    btnSound.textContent = `🔊 SOUND ${soundEnabled ? 'ON' : 'OFF'}`;
});

// Stepper & Chip Handlers
btnMinus.addEventListener('click', () => {
    let val = Math.max(1, parseFloat(betAmountInput.value) - 5);
    betAmountInput.value = val.toFixed(2);
    updateBetButtonText();
});

btnPlus.addEventListener('click', () => {
    let val = parseFloat(betAmountInput.value) + 5;
    betAmountInput.value = val.toFixed(2);
    updateBetButtonText();
});

betAmountInput.addEventListener('input', () => {
    updateBetButtonText();
});

document.querySelectorAll('.quick-chip').forEach(chip => {
    chip.addEventListener('click', () => {
        let add = chip.getAttribute('data-add');
        let set = chip.getAttribute('data-set');
        if (add) {
            let val = parseFloat(betAmountInput.value) + parseFloat(add);
            betAmountInput.value = val.toFixed(2);
        } else if (set) {
            betAmountInput.value = parseFloat(set).toFixed(2);
        }
        updateBetButtonText();
    });
});

function updateBetButtonText() {
    let val = parseFloat(betAmountInput.value) || 10;
    betSubText.textContent = `${val.toFixed(2)} USD`;
}

// WebSocket Setup
function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${protocol}//${window.location.host}/ws/game`);

    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleServerMessage(data);
    };

    ws.onclose = () => {
        setTimeout(connectWebSocket, 2000);
    };
}

function handleServerMessage(data) {
    if (data.type === 'init') {
        renderHistory(data.history);
    } else if (data.type === 'waiting') {
        gameState = 'waiting';
        hasPlacedBet = false;
        hasCashedOut = false;
        btnBet.style.display = 'flex';
        btnCashout.style.display = 'none';
        btnBet.disabled = false;

        multiplierOverlay.className = 'multiplier-overlay';
        statusLabel.textContent = 'NEXT ROUND IN';
        multiplierVal.textContent = `${data.countdown.toFixed(1)}s`;
        subLabel.textContent = 'PLACE YOUR BETS';
        renderHistory(data.history);

    } else if (data.type === 'flying') {
        gameState = 'flying';
        currentMult = data.multiplier;

        multiplierOverlay.className = 'multiplier-overlay flying';
        statusLabel.textContent = 'MULTIPLIER';
        multiplierVal.textContent = `${currentMult.toFixed(2)}x`;
        subLabel.textContent = '';

        if (hasPlacedBet && !hasCashedOut) {
            btnBet.style.display = 'none';
            btnCashout.style.display = 'flex';
            let winPotential = currentBet * currentMult;
            cashoutVal.textContent = `${winPotential.toFixed(2)} USD`;
        }

    } else if (data.type === 'crashed') {
        gameState = 'crashed';
        playCrashSound();

        multiplierOverlay.className = 'multiplier-overlay crashed';
        statusLabel.textContent = 'FLEW AWAY!';
        multiplierVal.textContent = `@${data.crash_point.toFixed(2)}x`;
        subLabel.textContent = '';

        btnBet.style.display = 'flex';
        btnCashout.style.display = 'none';
        btnBet.disabled = false;
        renderHistory(data.history);

    } else if (data.type === 'cash_out_success') {
        hasCashedOut = True;
        playWinSound();
        balance += data.win_amount;
        walletBalanceEl.textContent = `$${balance.toFixed(2)}`;

        btnBet.style.display = 'flex';
        btnCashout.style.display = 'none';
        btnBet.disabled = true;
    }
}

function renderHistory(history) {
    if (!history) return;
    historyBar.innerHTML = '';
    history.forEach(m => {
        const pill = document.createElement('div');
        let colorClass = 'blue';
        if (m >= 2.0 && m < 10.0) colorClass = 'purple';
        if (m >= 10.0) colorClass = 'gold';
        pill.className = `hist-pill ${colorClass}`;
        pill.textContent = `${m.toFixed(2)}x`;
        historyBar.appendChild(pill);
    });
}

btnBet.addEventListener('click', () => {
    let amt = parseFloat(betAmountInput.value) || 10;
    if (balance >= amt && !hasPlacedBet) {
        balance -= amt;
        currentBet = amt;
        hasPlacedBet = true;
        walletBalanceEl.textContent = `$${balance.toFixed(2)}`;
        btnBet.disabled = true;

        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ action: 'place_bet', amount: amt, user: 'Trader' }));
        }
    }
});

btnCashout.addEventListener('click', () => {
    if (ws && ws.readyState === WebSocket.OPEN && gameState === 'flying') {
        ws.send(JSON.stringify({ action: 'cash_out' }));
    }
});

// Canvas 60FPS Flight Animation Loop
function drawScene() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const margin = 40;
    const startX = margin;
    const startY = canvas.height - margin;

    // Draw Grid Lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;

    for (let x = margin; x < canvas.width; x += 60) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }

    for (let y = margin; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    if (gameState === 'flying') {
        // Calculate curve position based on multiplier
        let t = Math.min(1.0, (currentMult - 1.0) / 10.0);
        let targetX = startX + t * (canvas.width - margin * 2);
        let targetY = startY - (t ** 0.8) * (canvas.height - margin * 2);

        planeX += (targetX - planeX) * 0.1;
        planeY += (targetY - planeY) * 0.1;

        // Draw Flight Curve
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.quadraticCurveTo(startX + (planeX - startX) * 0.5, startY, planeX, planeY);
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 15;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Fill curve glow area
        ctx.lineTo(planeX, startY);
        ctx.lineTo(startX, startY);
        const grad = ctx.createLinearGradient(0, startY, 0, planeY);
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.2)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0.0)');
        ctx.fillStyle = grad;
        ctx.fill();

        // Draw Jet Icon
        ctx.save();
        ctx.translate(planeX, planeY);
        ctx.rotate(-0.3);
        ctx.font = '28px sans-serif';
        ctx.fillText('✈️', -14, 10);
        ctx.restore();

        // Particle trail
        if (Math.random() < 0.6) {
            particles.push({
                x: planeX - 10,
                y: planeY + 5,
                vx: -Math.random() * 3 - 1,
                vy: Math.random() * 2 - 1,
                alpha: 1.0,
                size: Math.random() * 4 + 2
            });
        }
    } else {
        planeX = startX;
        planeY = startY;
    }

    // Render & update particles
    particles.forEach((p, idx) => {
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.03;
        if (p.alpha <= 0) {
            particles.splice(idx, 1);
        } else {
            ctx.fillStyle = `rgba(239, 68, 68, ${p.alpha})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    requestAnimationFrame(drawScene);
}

window.addEventListener('DOMContentLoaded', () => {
    connectWebSocket();
    drawScene();
});
