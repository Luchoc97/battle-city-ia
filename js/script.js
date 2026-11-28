/**
 * BATTLE CITY - NES EDITION (Gráficos Mejorados, Power-Ups y Reinicio de Base)
 */

const TILE_SIZE = 32;

const TILE_EMPTY = 0;
const TILE_BRICK = 1;
const TILE_STEEL = 2;
const TILE_WATER = 3;
const TILE_FOREST = 4;
const TILE_ICE = 5;

// Plantilla de mapa original 13x13 (Copia limpia para reinicios)
const INITIAL_MAP_DATA = [
    [0,0,0,0,1,1,0,1,1,0,0,0,0],
    [0,1,1,0,1,1,0,1,1,0,1,1,0],
    [0,1,1,0,2,2,0,2,2,0,1,1,0],
    [0,1,1,0,4,4,0,4,4,0,1,1,0],
    [5,5,0,0,1,1,3,1,1,0,0,5,5],
    [1,1,0,1,1,1,0,1,1,1,0,1,1],
    [2,0,0,2,2,0,0,0,2,2,0,0,2],
    [1,1,0,1,1,0,5,0,1,1,0,1,1],
    [0,0,0,0,4,4,4,4,4,0,0,0,0],
    [1,1,0,2,2,0,0,0,2,2,0,1,1],
    [1,1,0,1,1,1,1,1,1,1,0,1,1],
    [0,0,0,0,0,1,1,1,0,0,0,0,0],
    [0,0,0,0,0,1,0,1,0,0,0,0,0]
];

class AudioManager {
    constructor() {
        this.ctx = null;
    }
    init() {
        if (!this.ctx) {
            window.AudioContext = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContext();
        }
    }
    playTone(freq, type, duration, vol = 0.1) {
        if (!this.ctx) return;
        try {
            let osc = this.ctx.createOscillator();
            let gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(vol, this.ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start();
            osc.stop(this.ctx.currentTime + duration);
        } catch (e) {}
    }
    shoot() { this.playTone(520, 'square', 0.08, 0.08); }
    hit() { this.playTone(140, 'sawtooth', 0.1, 0.12); }
    explosion() { this.playTone(80, 'sawtooth', 0.25, 0.2); }
    powerup() { this.playTone(700, 'triangle', 0.2, 0.15); }
}

class InputManager {
    constructor() {
        this.keys = {};
        window.addEventListener('keydown', e => {
            this.keys[e.code] = true;
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
                e.preventDefault();
            }
        });
        window.addEventListener('keyup', e => {
            this.keys[e.code] = false;
        });
    }
    isDown(code) {
        return !!this.keys[code];
    }
}

class CollisionManager {
    static checkRect(r1, r2) {
        return r1.x < r2.x + r2.width &&
               r1.x + r1.width > r2.x &&
               r1.y < r2.y + r2.height &&
               r1.y + r1.height > r2.y;
    }
}

class PowerUp {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.width = 28;
        this.height = 28;
        this.type = type; // star, helmet, bomb, shovel, clock
        this.timer = 12; // Desaparece en 12s si no se recoge
    }
    update(dt) {
        this.timer -= dt;
    }
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x + 14, this.y + 14);
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(-14, -14, 28, 28);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(-14, -14, 28, 28);

        ctx.fillStyle = '#000';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        let icon = '★';
        if (this.type === 'helmet') icon = '🛡️';
        if (this.type === 'bomb') icon = '💣';
        if (this.type === 'shovel') icon = '⛏️';
        if (this.type === 'clock') icon = '⏱️';
        
        ctx.fillText(icon, 0, 0);
        ctx.restore();
    }
}

class Tank {
    constructor(x, y, speed) {
        this.x = x;
        this.y = y;
        this.width = 28;
        this.height = 28;
        this.speed = speed;
        this.dir = 'UP';
        this.isMoving = false;
        this.animFrame = 0;
    }
    getBounds() {
        return { x: this.x, y: this.y, width: this.width, height: this.height };
    }
}

class Player extends Tank {
    constructor(x, y) {
        super(x, y, 120);
        this.lives = 3;
        this.level = 1;
        this.invulnerableTimer = 2.0;
        this.helmetTimer = 0;
        this.cooldown = 0;
    }
    update(dt, input, map) {
        if (this.invulnerableTimer > 0) this.invulnerableTimer -= dt;
        if (this.helmetTimer > 0) this.helmetTimer -= dt;
        if (this.cooldown > 0) this.cooldown -= dt;

        this.isMoving = false;
        let nx = this.x;
        let ny = this.y;
        let nextDir = this.dir;

        if (input.isDown('ArrowUp') || input.isDown('KeyW')) {
            nextDir = 'UP';
            ny -= this.speed * dt;
            this.isMoving = true;
        } else if (input.isDown('ArrowDown') || input.isDown('KeyS')) {
            nextDir = 'DOWN';
            ny += this.speed * dt;
            this.isMoving = true;
        } else if (input.isDown('ArrowLeft') || input.isDown('KeyA')) {
            nextDir = 'LEFT';
            nx -= this.speed * dt;
            this.isMoving = true;
        } else if (input.isDown('ArrowRight') || input.isDown('KeyD')) {
            nextDir = 'RIGHT';
            nx += this.speed * dt;
            this.isMoving = true;
        }

        this.dir = nextDir;
        if (this.isMoving) this.animFrame += dt * 10;

        if (!map.checkCollision({ x: nx, y: ny, width: this.width, height: this.height })) {
            this.x = nx;
            this.y = ny;
        }
    }
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        
        let rot = 0;
        if (this.dir === 'DOWN') rot = Math.PI;
        if (this.dir === 'LEFT') rot = -Math.PI / 2;
        if (this.dir === 'RIGHT') rot = Math.PI / 2;
        ctx.rotate(rot);

        // Tanque Detallado Retro (Estilo NES)
        // Orugas animadas laterales
        ctx.fillStyle = '#7f8c8d';
        let trackOffset = Math.floor(this.animFrame) % 2 === 0 ? 0 : 2;
        ctx.fillRect(-16, -14, 5, 28);
        ctx.fillRect(11, -14, 5, 28);
        ctx.fillStyle = '#95a5a6';
        ctx.fillRect(-15, -12 + trackOffset, 3, 4);
        ctx.fillRect(-15, -4 + trackOffset, 3, 4);
        ctx.fillRect(-15, 4 + trackOffset, 3, 4);
        ctx.fillRect(12, -12 + trackOffset, 3, 4);
        ctx.fillRect(12, -4 + trackOffset, 3, 4);
        ctx.fillRect(12, 4 + trackOffset, 3, 4);

        // Chasis principal amarillo
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(-11, -12, 22, 24);
        ctx.fillStyle = '#d35400';
        ctx.fillRect(-9, -8, 18, 16);

        // Torreta y Cañón central
        ctx.fillStyle = '#f39c12';
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(-2, -18, 4, 12);

        ctx.restore();

        // Escudo de Invulnerabilidad (Casco) o Parpadeo
        if (this.helmetTimer > 0 || (this.invulnerableTimer > 0 && Math.floor(Date.now() / 100) % 2 === 0)) {
            ctx.strokeStyle = '#3498db';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(this.x + 14, this.y + 14, 20, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
}

class EnemyTank extends Tank {
    constructor(x, y, type = 'basic', isPowerUpCarrier = false) {
        super(x, y, type === 'fast' ? 140 : 85);
        this.type = type; // basic, fast, armor, powerup
        this.isPowerUpCarrier = isPowerUpCarrier;
        this.hp = type === 'armor' ? 3 : 1;
        if (isPowerUpCarrier) this.hp = 1; // Destructible pero especial
        this.dirChangeTimer = 0;
        this.shootTimer = 0;
        this.changeDirection();
    }
    changeDirection() {
        const dirs = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
        this.dir = dirs[Math.floor(Math.random() * dirs.length)];
        this.dirChangeTimer = Math.random() * 2 + 1.5;
    }
    update(dt, map, bullets) {
        this.dirChangeTimer -= dt;
        if (this.dirChangeTimer <= 0) {
            this.changeDirection();
        }

        let nx = this.x;
        let ny = this.y;

        if (this.dir === 'UP') ny -= this.speed * dt;
        if (this.dir === 'DOWN') ny += this.speed * dt;
        if (this.dir === 'LEFT') nx -= this.speed * dt;
        if (this.dir === 'RIGHT') nx += this.speed * dt;

        this.isMoving = true;
        this.animFrame += dt * 10;

        if (map.checkCollision({ x: nx, y: ny, width: this.width, height: this.height })) {
            this.changeDirection();
        } else {
            this.x = nx;
            this.y = ny;
        }

        this.shootTimer -= dt;
        if (this.shootTimer <= 0) {
            this.shootTimer = Math.random() * 2 + 1;
            let bx = this.x + this.width / 2 - 3;
            let by = this.y + this.height / 2 - 3;
            bullets.push(new Bullet(bx, by, this.dir, false));
        }
    }
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        
        let rot = 0;
        if (this.dir === 'DOWN') rot = Math.PI;
        if (this.dir === 'LEFT') rot = -Math.PI / 2;
        if (this.dir === 'RIGHT') rot = Math.PI / 2;
        ctx.rotate(rot);

        // Color y parpadeo si es el tanque con power-up
        let baseColor = '#ecf0f1';
        if (this.type === 'fast') baseColor = '#2ecc71';
        if (this.type === 'armor') baseColor = '#3498db';
        if (this.isPowerUpCarrier && Math.floor(Date.now() / 150) % 2 === 0) {
            baseColor = '#e74c3c'; // Rojo parpadeante brillante
        }

        ctx.fillStyle = '#555';
        ctx.fillRect(-16, -14, 5, 28);
        ctx.fillRect(11, -14, 5, 28);

        ctx.fillStyle = baseColor;
        ctx.fillRect(-11, -12, 22, 24);
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(-9, -8, 18, 16);

        ctx.fillStyle = baseColor;
        ctx.fillRect(-2, -18, 4, 12);

        ctx.restore();
    }
}

class Bullet {
    constructor(x, y, dir, isPlayer) {
        this.x = x;
        this.y = y;
        this.width = 6;
        this.height = 6;
        this.dir = dir;
        this.speed = 320;
        this.isPlayer = isPlayer;
        this.active = true;
    }
    update(dt) {
        if (this.dir === 'UP') this.y -= this.speed * dt;
        if (this.dir === 'DOWN') this.y += this.speed * dt;
        if (this.dir === 'LEFT') this.x -= this.speed * dt;
        if (this.dir === 'RIGHT') this.x += this.speed * dt;

        if (this.x < 0 || this.x > 416 || this.y < 0 || this.y > 416) {
            this.active = false;
        }
    }
    draw(ctx) {
        ctx.fillStyle = this.isPlayer ? '#f1c40f' : '#fff';
        ctx.fillRect(this.x, this.y, this.width, this.height);
    }
}

class Map {
    constructor(data) {
        this.reset(data);
    }
    reset(data) {
        // Clonar profundamente la matriz para evitar modificaciones permanentes al reiniciar
        this.grid = data.map(row => [...row]);
    }
    checkCollision(rect) {
        if (rect.x < 0 || rect.y < 0 || rect.x + rect.width > 416 || rect.y + rect.height > 416) {
            return true;
        }
        let startCol = Math.floor(rect.x / TILE_SIZE);
        let endCol = Math.floor((rect.x + rect.width - 1) / TILE_SIZE);
        let startRow = Math.floor(rect.y / TILE_SIZE);
        let endRow = Math.floor((rect.y + rect.height - 1) / TILE_SIZE);

        for (let r = startRow; r <= endRow; r++) {
            for (let c = startCol; c <= endCol; c++) {
                if (r >= 0 && r < 13 && c >= 0 && c < 13) {
                    let tile = this.grid[r][c];
                    if (tile === TILE_BRICK || tile === TILE_STEEL || tile === TILE_WATER) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    damageTileAt(x, y) {
        let c = Math.floor(x / TILE_SIZE);
        let r = Math.floor(y / TILE_SIZE);
        if (r >= 0 && r < 13 && c >= 0 && c < 13) {
            if (this.grid[r][c] === TILE_BRICK) {
                this.grid[r][c] = TILE_EMPTY;
                return true;
            }
        }
        return false;
    }
    draw(ctx) {
        for (let r = 0; r < 13; r++) {
            for (let c = 0; c < 13; c++) {
                let tile = this.grid[r][c];
                let x = c * TILE_SIZE;
                let y = r * TILE_SIZE;

                if (tile === TILE_BRICK) {
                    ctx.fillStyle = '#d35400';
                    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = '#7e5109';
                    ctx.lineWidth = 1;
                    ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
                    // Detalle ladrillo pixel art
                    ctx.fillStyle = '#e67e22';
                    ctx.fillRect(x + 2, y + 2, 12, 12);
                    ctx.fillRect(x + 16, y + 16, 12, 12);
                } else if (tile === TILE_STEEL) {
                    ctx.fillStyle = '#95a5a6';
                    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                    ctx.strokeStyle = '#34495e';
                    ctx.strokeRect(x, y, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = '#bdc3c7';
                    ctx.fillRect(x + 6, y + 6, 20, 20);
                } else if (tile === TILE_WATER) {
                    ctx.fillStyle = '#2980b9';
                    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                    if (Math.floor(Date.now() / 400) % 2 === 0) {
                        ctx.fillStyle = '#3498db';
                        ctx.fillRect(x + 4, y + 4, 24, 24);
                    }
                } else if (tile === TILE_ICE) {
                    ctx.fillStyle = '#d6eaf8';
                    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                }
            }
        }
    }
    drawForest(ctx) {
        for (let r = 0; r < 13; r++) {
            for (let c = 0; c < 13; c++) {
                if (this.grid[r][c] === TILE_FOREST) {
                    let x = c * TILE_SIZE;
                    let y = r * TILE_SIZE;
                    ctx.fillStyle = 'rgba(39, 174, 96, 0.85)';
                    ctx.fillRect(x, y, TILE_SIZE, TILE_SIZE);
                    ctx.fillStyle = 'rgba(46, 204, 113, 0.5)';
                    ctx.fillRect(x + 4, y + 4, 24, 24);
                }
            }
        }
    }
}

class Base {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = TILE_SIZE;
        this.height = TILE_SIZE;
        this.alive = true;
    }
    draw(ctx) {
        ctx.fillStyle = this.alive ? '#c0392b' : '#333';
        ctx.fillRect(this.x, this.y, this.width, this.height);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x, this.y, this.width, this.height);

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.alive ? '🦅' : '💥', this.x + 16, this.y + 16);
    }
}

class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.audio = new AudioManager();
        this.input = new InputManager();

        this.state = 'START';
        this.score = 0;
        this.stage = 1;
        this.enemiesRemaining = 12;

        this.map = new Map(INITIAL_MAP_DATA);
        this.player = new Player(4 * TILE_SIZE, 12 * TILE_SIZE);
        this.base = new Base(6 * TILE_SIZE, 12 * TILE_SIZE);
        this.enemies = [];
        this.bullets = [];
        this.powerUps = [];

        this.initEvents();
        this.spawnEnemies();
    }

    initEvents() {
        document.getElementById('start-btn').addEventListener('click', () => this.start());
        document.getElementById('pause-btn').addEventListener('click', () => this.pause());
        document.getElementById('resume-btn').addEventListener('click', () => this.resume());
        document.getElementById('restart-btn').addEventListener('click', () => this.restart());
        document.getElementById('next-level-btn').addEventListener('click', () => this.nextLevel());
    }

    start() {
        this.audio.init();
        this.changeScreen('game-screen');
        this.state = 'PLAYING';
        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.loop(t));
    }

    pause() {
        if (this.state === 'PLAYING') {
            this.state = 'PAUSED';
            this.changeScreen('pause-screen');
        }
    }

    resume() {
        if (this.state === 'PAUSED') {
            this.state = 'PLAYING';
            this.changeScreen('game-screen');
            this.lastTime = performance.now();
            requestAnimationFrame((t) => this.loop(t));
        }
    }

    restart() {
        this.score = 0;
        this.stage = 1;
        this.enemiesRemaining = 12;
        this.map.reset(INITIAL_MAP_DATA); // Restaura los ladrillos de la base y el mapa por completo
        this.player = new Player(4 * TILE_SIZE, 12 * TILE_SIZE);
        this.base = new Base(6 * TILE_SIZE, 12 * TILE_SIZE);
        this.base.alive = true;
        this.enemies = [];
        this.bullets = [];
        this.powerUps = [];
        this.spawnEnemies();
        this.start();
    }

    nextLevel() {
        this.stage++;
        this.enemiesRemaining = 12;
        this.map.reset(INITIAL_MAP_DATA);
        this.player.x = 4 * TILE_SIZE;
        this.player.y = 12 * TILE_SIZE;
        this.base.alive = true;
        this.enemies = [];
        this.bullets = [];
        this.powerUps = [];
        this.spawnEnemies();
        this.start();
    }

    spawnEnemies() {
        if (this.enemies.length < 4 && this.enemiesRemaining > 0) {
            let types = ['basic', 'fast', 'armor'];
            let t = types[Math.floor(Math.random() * types.length)];
            
            // 25% de probabilidad de que sea un tanque que deje Power-Up al morir
            let isCarrier = Math.random() < 0.25;
            
            let spawnX = Math.random() > 0.5 ? 0 : 384;
            this.enemies.push(new EnemyTank(spawnX, 0, t, isCarrier));
            this.enemiesRemaining--;
        }
    }

    changeScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
    }

    loop(timestamp) {
        if (this.state !== 'PLAYING') return;

        let dt = (timestamp - this.lastTime) / 1000;
        if (dt > 0.1) dt = 0.1;
        this.lastTime = timestamp;

        this.update(dt);
        this.draw();

        requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        if (this.input.isDown('Space') && this.player.cooldown <= 0) {
            let bx = this.player.x + this.player.width / 2 - 3;
            let by = this.player.y + this.player.height / 2 - 3;
            this.bullets.push(new Bullet(bx, by, this.player.dir, true));
            this.player.cooldown = 0.35;
            this.audio.shoot();
        }

        this.player.update(dt, this.input, this.map);

        if (Math.random() < 0.025) this.spawnEnemies();
        this.enemies.forEach(e => e.update(dt, this.map, this.bullets));
        this.powerUps.forEach(p => p.update(dt));
        this.powerUps = this.powerUps.filter(p => p.timer > 0);

        // Recoger Power-Ups
        for (let i = this.powerUps.length - 1; i >= 0; i--) {
            let p = this.powerUps[i];
            if (CollisionManager.checkRect(this.player, p)) {
                this.audio.powerup();
                if (p.type === 'helmet') {
                    this.player.helmetTimer = 10.0;
                } else if (p.type === 'bomb') {
                    this.score += this.enemies.length * 200;
                    this.enemies = []; // Destruye todos los tanques visibles
                } else if (p.type === 'star') {
                    this.score += 500;
                    this.player.lives++;
                } else {
                    this.score += 300;
                }
                this.powerUps.splice(i, 1);
            }
        }

        this.bullets.forEach(b => b.update(dt));

        for (let b of this.bullets) {
            if (!b.active) continue;

            let hitX = b.x + b.width / 2;
            let hitY = b.y + b.height / 2;
            if (this.map.damageTileAt(hitX, hitY)) {
                b.active = false;
                this.audio.hit();
                continue;
            }

            if (CollisionManager.checkRect(b, this.base)) {
                this.base.alive = false;
                b.active = false;
                this.audio.explosion();
                this.state = 'GAMEOVER';
                this.changeScreen('gameover-screen');
                return;
            }

            if (b.isPlayer) {
                for (let e of this.enemies) {
                    if (CollisionManager.checkRect(b, e)) {
                        b.active = false;
                        e.hp--;
                        this.audio.explosion();
                        if (e.hp <= 0) {
                            // Si era tanque portador, genera power-up aleatorio
                            if (e.isPowerUpCarrier) {
                                let pTypes = ['helmet', 'bomb', 'star', 'clock'];
                                let pt = pTypes[Math.floor(Math.random() * pTypes.length)];
                                this.powerUps.push(new PowerUp(e.x, e.y, pt));
                            }
                            this.enemies = this.enemies.filter(item => item !== e);
                            this.score += 200;
                        }
                        break;
                    }
                }
            } else {
                if (CollisionManager.checkRect(b, this.player) && this.player.invulnerableTimer <= 0 && this.player.helmetTimer <= 0) {
                    b.active = false;
                    this.player.lives--;
                    this.audio.explosion();
                    if (this.player.lives <= 0) {
                        this.state = 'GAMEOVER';
                        this.changeScreen('gameover-screen');
                        return;
                    } else {
                        this.player.x = 4 * TILE_SIZE;
                        this.player.y = 12 * TILE_SIZE;
                        this.player.invulnerableTimer = 3.0;
                    }
                }
            }
        }

        this.bullets = this.bullets.filter(b => b.active);

        if (this.enemiesRemaining === 0 && this.enemies.length === 0) {
            this.state = 'WIN';
            document.getElementById('level-score-summary').innerText = `Puntuación total: ${this.score}`;
            this.changeScreen('win-screen');
        }

        document.getElementById('score').innerText = String(this.score).padStart(5, '0');
        document.getElementById('stage').innerText = this.stage;
        document.getElementById('lives-container').innerText = '❤️ '.repeat(Math.max(0, this.player.lives));
        document.getElementById('enemies-remaining').innerText = this.enemiesRemaining + this.enemies.length;
    }

    draw() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this.map.draw(this.ctx);
        this.base.draw(this.ctx);
        this.player.draw(this.ctx);
        this.enemies.forEach(e => e.draw(this.ctx));
        this.powerUps.forEach(p => p.draw(this.ctx));
        this.bullets.forEach(b => b.draw(this.ctx));
        this.map.drawForest(this.ctx);
    }
}

window.addEventListener('load', () => {
    window.game = new Game();
});