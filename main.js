/*
  Лёгкая, компактная игра "Лови шарики"
  Взятие тапа удаляет шарик, начисляет очки.
  Простая система сложностей, жизни, результат и перезапуск.
*/

const cfgs = {
  easy:   {spawnRate: 900, lifeTime: 2200, size: 84, maxOnScreen: 3, badRatio:0},
  medium: {spawnRate: 650, lifeTime: 1700, size: 64, maxOnScreen: 5, badRatio:0.05},
  hard:   {spawnRate: 450, lifeTime: 1200, size: 48, maxOnScreen: 8, badRatio:0.18}
};

const el = id => document.getElementById(id);
const screenSelect = el('screen-select');
const screenGame = el('screen-game');
const playarea = el('playarea');
const scoreEl = el('score');
const livesEl = el('lives');
const overlay = el('overlay');
const finalScore = el('final-score');
const bestDisplay = el('best-display');
const sndPop = el('snd-pop');
const sndErr = el('snd-err');
const sndWin = el('snd-win');

let best = Number(localStorage.getItem('catch.best') || 0);
bestDisplay.textContent = best;

let state = {
    running: false,
    score: 0,
    lives: 3,
    cfg: cfgs.easy,
    timer: null,
    items: new Map(),
    spawnTicker: null,
    endTimeout: null,
    remainingTime: 60,
    safePeriod: true   // ← ВОТ СЮДА
};
function randomColor() {
    const hue = Math.floor(Math.random() * 360);
    return `hsl(${hue}, 85%, 60%)`;
}

function showSelect(){ screenSelect.classList.remove('hidden'); screenGame.classList.add('hidden'); overlay.classList.add('hidden'); }
function showGame(){ screenSelect.classList.add('hidden'); screenGame.classList.remove('hidden'); playarea.focus(); }

document.querySelectorAll('.btn[data-diff]').forEach(b=>{
  b.addEventListener('click', ()=>{
    const diff = b.dataset.diff;
    startGame(cfgs[diff]);
  });
});

el('restart').addEventListener('click', ()=> restartGame());
el('try-again').addEventListener('click', ()=> restartGame());
el('to-menu').addEventListener('click', ()=> {
  stopGame();
  showSelect();
});

function startGame(cfg) {
    overlay.style.display = 'none';
    stopGame();

    state.cfg = cfg;
    state.score = 0;
    state.lives = 3;
    state.items.clear();

    scoreEl.textContent = 0;
    livesEl.textContent = '❤'.repeat(state.lives);

    playarea.innerHTML = '';
    overlay.classList.add('hidden');

    showGame();

    setTimeout(() => {
        state.running = true;
        startSpawning();
    }, 200);

    state.safePeriod = true;
    setTimeout(() => {
        state.safePeriod = false;
    }, 2000);
}
function stopGame() {
    state.running = false;

    clearInterval(state.spawnTicker);
    state.spawnTicker = null;

    state.items.forEach(item => {
        clearTimeout(item.despawn);
    });

    state.items.clear();
    playarea.innerHTML = '';
}

function restartGame() {
    stopGame();
    startGame(state.cfg);
}
function startSpawning(){
  const cfg = state.cfg;
  state.spawnTicker = setInterval(() => spawnTick(cfg), cfg.spawnRate);
}

function spawnTick(cfg){
  if(!state.running) return;

  const curr = state.items.size;
  if(curr >= cfg.maxOnScreen) return;

  const isBad = Math.random() < cfg.badRatio;
  spawnBall(cfg, isBad);
}

let idSeq = 1;

function spawnBall(cfg, isBad = false) {
    const box = playarea.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;

    const size = cfg.size;
    if (box.width < size || box.height < size) return;

    const x = 6 + Math.random() * (box.width - size - 12);
    const y = 6 + Math.random() * (box.height - size - 12);

    const ball = document.createElement('div');
    const id = 'b' + (idSeq++);

    ball.className = 'ball ' + (isBad ? 'bad' : 'good');

    if (isBad) {
        ball.style.background = "linear-gradient(180deg,#ff4d6d,#c9184a)";
    } else {
        const c1 = randomColor();
        const c2 = randomColor();
        ball.style.background = `linear-gradient(180deg, ${c1}, ${c2})`;
    }

    ball.style.width = size + 'px';
    ball.style.height = size + 'px';
    ball.style.left = x + 'px';
    ball.style.top = y + 'px';

    playarea.appendChild(ball);

    const despawn = setTimeout(() => {
        if (!state.running) return;
        if (!state.items.has(id)) return;

        ball.remove();
        state.items.delete(id);

        if (!isBad && !state.safePeriod) {
            loseLife();
        }
    }, cfg.lifeTime);

    state.items.set(id, {
        element: ball,
        despawn: despawn,
        isBad: isBad
    });

    ball.addEventListener('pointerdown', (ev) => {
        ev.preventDefault();
        if (!state.running) return;
        if (!state.items.has(id)) return;
        hitBall(id);
    }, { passive: false });
}

function hitBall(id) {
    const data = state.items.get(id);
    if (!data) return;

    const ballEl = data.element;
    const isBad = data.isBad;

    ballEl.style.transition = 'transform 160ms ease, opacity 220ms ease';
    ballEl.style.transform = 'scale(0.2)';
    ballEl.style.opacity = '0';

    if (isBad) {
        state.score = Math.max(0, state.score - 5);
        sndErr.currentTime = 0;
        sndErr.play().catch(() => { });
        loseLife();
    } else {
        state.score += 10;
        sndPop.currentTime = 0;
        sndPop.play().catch(() => { });
    }

    updateScore();

    clearTimeout(data.despawn);
    state.items.delete(id);

    setTimeout(() => {
        if (ballEl.parentNode) ballEl.remove();
    }, 200);
}

function loseLife() {
    state.lives -= 1;
    livesEl.textContent = '❤'.repeat(Math.max(0, state.lives));

    if (state.lives <= 0) {
        gameOver();
    }
}

function updateScore() {
    scoreEl.textContent = state.score;
}

function gameOver() {
    stopGame();

    finalScore.textContent = state.score;
    overlay.style.display = 'flex';
    overlay.classList.remove('hidden');

    sndWin.currentTime = 0;
    sndWin.play().catch(() => { });

    if (state.score > best) {
        best = state.score;
        localStorage.setItem('catch.best', String(best));
        bestDisplay.textContent = best;
    }
}

// предотвращение задержек
['pointerdown', 'touchstart'].forEach(ev => {
    playarea.addEventListener(ev, e => e.preventDefault(), { passive: false });
});

let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { }, 150);
});

showSelect();