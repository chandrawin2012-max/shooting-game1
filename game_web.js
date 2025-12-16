// Web version of the 2D Shooting Game
// Converted from Python/Pygame to JavaScript/Canvas

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game state
let gameState = 'menu'; // menu, playing, paused, gameover
let gameLoop;
let lastTime = 0;

// Colors
const BLACK = '#000000';
const WHITE = '#FFFFFF';
const RED = '#FF0000';
const GREEN = '#00FF00';
const BLUE = '#0000FF';
const YELLOW = '#FFFF00';
const ORANGE = '#FFA500';
const PURPLE = '#800080';
const CYAN = '#00FFFF';
const MAGENTA = '#FF00FF';

// Game settings
const FPS = 60;
const PLAYER_SIZE = 30;
const PLAYER_SPEED = 5;
const PLAYER_MAX_HEALTH = 100;
const BULLET_SIZE = 5;
const BULLET_SPEED = 10;
const BULLET_COOLDOWN = 15;
const ENEMY_SIZE = 25;
const ENEMY_SPEED = 2;
const ENEMY_SPAWN_RATE = 60;
const POWERUP_SIZE = 20;
const POWERUP_SPEED = 3;
const POWERUP_SPAWN_RATE = 300;
const POWERUP_DURATION = 600;

// Game objects
let player = {
    x: 400,
    y: 550,
    health: PLAYER_MAX_HEALTH,
    invulnerable: false,
    invulnerabilityTimer: 0,
    shieldActive: false,
    shieldTimer: 0,
    rapidFire: false,
    rapidFireTimer: 0,
    speedBoost: false,
    speedBoostTimer: 0
};

let bullets = [];
let enemies = [];
let powerups = [];
let explosions = [];
let stars = [];
let particles = [];

let keys = {};
let score = 0;
let level = 1;
let bulletCooldown = 0;
let enemySpawnTimer = 0;
let powerupSpawnTimer = 0;
let shakeX = 0;
let shakeY = 0;
let shakeIntensity = 0;
let animationFrame = 0;

// Initialize stars
for (let i = 0; i < 100; i++) {
    stars.push({
        x: Math.random() * 800,
        y: Math.random() * 600,
        speed: 0.5 + Math.random() * 1.5,
        size: Math.random() < 0.5 ? 1 : 2
    });
}

// Keyboard input
document.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'Escape') {
        if (gameState === 'playing') pauseGame();
        else if (gameState === 'paused') startGame();
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// Mouse/touch input for mobile
let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    touchStartX = touch.clientX - rect.left;
    touchStartY = touch.clientY - rect.top;
    
    // Left side = movement, Right side = shoot
    if (touchStartX < 400) {
        keys['TouchMove'] = true;
    } else {
        keys['Space'] = true;
    }
});

canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const touchX = touch.clientX - rect.left;
    const touchY = touch.clientY - rect.top;
    
    const dx = touchX - touchStartX;
    const dy = touchY - touchStartY;
    const threshold = 20;
    
    if (Math.abs(dx) > threshold) {
        keys[dx > 0 ? 'ArrowRight' : 'ArrowLeft'] = true;
        keys[dx > 0 ? 'ArrowLeft' : 'ArrowRight'] = false;
    }
    if (Math.abs(dy) > threshold) {
        keys[dy > 0 ? 'ArrowDown' : 'ArrowUp'] = true;
        keys[dy > 0 ? 'ArrowUp' : 'ArrowDown'] = false;
    }
});

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    keys['TouchMove'] = false;
    keys['Space'] = false;
    keys['ArrowLeft'] = false;
    keys['ArrowRight'] = false;
    keys['ArrowUp'] = false;
    keys['ArrowDown'] = false;
});

// Game functions
function spawnEnemy() {
    const x = Math.random() * (800 - ENEMY_SIZE);
    const rand = Math.random();
    let type = 'normal';
    if (level >= 3 && rand < 0.3) type = 'fast';
    else if (level >= 2 && rand < 0.2) type = 'slow';
    
    enemies.push({
        x: x,
        y: -ENEMY_SIZE,
        type: type,
        oscillation: Math.random() * Math.PI * 2,
        startX: x
    });
}

function spawnPowerup() {
    const x = Math.random() * (800 - POWERUP_SIZE);
    const types = ['shield', 'rapid_fire', 'speed'];
    powerups.push({
        x: x,
        y: -POWERUP_SIZE,
        type: types[Math.floor(Math.random() * types.length)],
        rotation: 0
    });
}

function createExplosion(x, y, size = 'medium') {
    explosions.push({
        x: x,
        y: y,
        frame: 0,
        maxFrames: 15,
        size: size,
        particles: []
    });
    
    const particleCount = size === 'large' ? 20 : 15;
    for (let i = 0; i < particleCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2 + Math.random() * 4;
        explosions[explosions.length - 1].particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            size: 2 + Math.random() * 2,
            lifetime: 10 + Math.random() * 10,
            maxLifetime: 10 + Math.random() * 10,
            color: [YELLOW, ORANGE, RED][Math.floor(Math.random() * 3)]
        });
    }
    shakeIntensity = Math.max(shakeIntensity, size === 'large' ? 8 : 5);
}

function handleCollisions() {
    // Bullet-Enemy
    for (let i = bullets.length - 1; i >= 0; i--) {
        for (let j = enemies.length - 1; j >= 0; j--) {
            if (bullets[i].x < enemies[j].x + ENEMY_SIZE &&
                bullets[i].x + BULLET_SIZE > enemies[j].x &&
                bullets[i].y < enemies[j].y + ENEMY_SIZE &&
                bullets[i].y + BULLET_SIZE > enemies[j].y) {
                const explosionSize = enemies[j].type === 'slow' ? 'large' : 'medium';
                createExplosion(enemies[j].x + ENEMY_SIZE/2, enemies[j].y + ENEMY_SIZE/2, explosionSize);
                const points = enemies[j].type === 'slow' ? 25 : enemies[j].type === 'fast' ? 15 : 10;
                score += points;
                bullets.splice(i, 1);
                enemies.splice(j, 1);
                break;
            }
        }
    }
    
    // Player-Enemy
    for (let i = enemies.length - 1; i >= 0; i--) {
        if (player.x < enemies[i].x + ENEMY_SIZE &&
            player.x + PLAYER_SIZE > enemies[i].x &&
            player.y < enemies[i].y + ENEMY_SIZE &&
            player.y + PLAYER_SIZE > enemies[i].y) {
            if (!player.invulnerable && !player.shieldActive) {
                player.health -= 20;
                player.invulnerable = true;
                player.invulnerabilityTimer = 60;
                shakeIntensity = 12;
                if (player.health <= 0) {
                    gameState = 'gameover';
                    return;
                }
            }
            createExplosion(enemies[i].x + ENEMY_SIZE/2, enemies[i].y + ENEMY_SIZE/2, 'large');
            enemies.splice(i, 1);
        }
    }
    
    // Player-PowerUp
    for (let i = powerups.length - 1; i >= 0; i--) {
        if (player.x < powerups[i].x + POWERUP_SIZE &&
            player.x + PLAYER_SIZE > powerups[i].x &&
            player.y < powerups[i].y + POWERUP_SIZE &&
            player.y + PLAYER_SIZE > powerups[i].y) {
            if (powerups[i].type === 'shield') {
                player.shieldActive = true;
                player.shieldTimer = POWERUP_DURATION;
            } else if (powerups[i].type === 'rapid_fire') {
                player.rapidFire = true;
                player.rapidFireTimer = POWERUP_DURATION;
            } else if (powerups[i].type === 'speed') {
                player.speedBoost = true;
                player.speedBoostTimer = POWERUP_DURATION;
            }
            powerups.splice(i, 1);
        }
    }
}

function update(deltaTime) {
    if (gameState !== 'playing') return;
    
    animationFrame += 0.1;
    
    // Update level
    const newLevel = Math.floor(score / 500) + 1;
    if (newLevel > level) level = newLevel;
    
    // Update player power-ups
    if (player.shieldActive) {
        player.shieldTimer--;
        if (player.shieldTimer <= 0) player.shieldActive = false;
    }
    if (player.rapidFire) {
        player.rapidFireTimer--;
        if (player.rapidFireTimer <= 0) player.rapidFire = false;
    }
    if (player.speedBoost) {
        player.speedBoostTimer--;
        if (player.speedBoostTimer <= 0) player.speedBoost = false;
    }
    if (player.invulnerable) {
        player.invulnerabilityTimer--;
        if (player.invulnerabilityTimer <= 0) player.invulnerable = false;
    }
    
    // Player movement
    const speed = player.speedBoost ? PLAYER_SPEED * 1.5 : PLAYER_SPEED;
    if (keys['ArrowLeft'] || keys['KeyA']) player.x = Math.max(0, player.x - speed);
    if (keys['ArrowRight'] || keys['KeyD']) player.x = Math.min(800 - PLAYER_SIZE, player.x + speed);
    if (keys['ArrowUp'] || keys['KeyW']) player.y = Math.max(0, player.y - speed);
    if (keys['ArrowDown'] || keys['KeyS']) player.y = Math.min(600 - PLAYER_SIZE, player.y + speed);
    
    // Shooting
    if (bulletCooldown > 0) bulletCooldown--;
    if ((keys['Space'] || keys['TouchShoot']) && bulletCooldown === 0) {
        bullets.push({
            x: player.x + PLAYER_SIZE/2 - BULLET_SIZE/2,
            y: player.y
        });
        bulletCooldown = player.rapidFire ? BULLET_COOLDOWN / 3 : BULLET_COOLDOWN;
    }
    
    // Update bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
        bullets[i].y -= BULLET_SPEED;
        if (bullets[i].y < 0) bullets.splice(i, 1);
    }
    
    // Update enemies
    for (let enemy of enemies) {
        const speedMultiplier = enemy.type === 'fast' ? 1.8 : enemy.type === 'slow' ? 0.6 : 1.0;
        enemy.y += ENEMY_SPEED * speedMultiplier;
        enemy.oscillation += 0.05;
        const amplitude = enemy.type === 'fast' ? 40 : 20;
        enemy.x = enemy.startX + Math.sin(enemy.oscillation) * amplitude;
        enemy.x = Math.max(0, Math.min(800 - ENEMY_SIZE, enemy.x));
    }
    enemies = enemies.filter(e => e.y <= 600);
    
    // Update powerups
    for (let powerup of powerups) {
        powerup.y += POWERUP_SPEED;
        powerup.rotation += 2;
    }
    powerups = powerups.filter(p => p.y <= 600);
    
    // Update explosions
    for (let explosion of explosions) {
        explosion.frame++;
        for (let particle of explosion.particles) {
            particle.x += particle.vx;
            particle.y += particle.vy;
            particle.vx *= 0.95;
            particle.vy *= 0.95;
            particle.lifetime--;
        }
    }
    explosions = explosions.filter(e => 
        e.frame < e.maxFrames || e.particles.some(p => p.lifetime > 0)
    );
    
    // Update stars
    for (let star of stars) {
        star.y += star.speed;
        if (star.y > 600) {
            star.y = 0;
            star.x = Math.random() * 800;
        }
    }
    
    // Update shake
    if (shakeIntensity > 0) {
        shakeX = (Math.random() - 0.5) * shakeIntensity * 2;
        shakeY = (Math.random() - 0.5) * shakeIntensity * 2;
        shakeIntensity = Math.max(0, shakeIntensity - 0.5);
    } else {
        shakeX = 0;
        shakeY = 0;
    }
    
    // Spawn enemies
    enemySpawnTimer++;
    const spawnRate = Math.max(30, ENEMY_SPAWN_RATE - (level - 1) * 5);
    if (enemySpawnTimer >= spawnRate) {
        spawnEnemy();
        enemySpawnTimer = 0;
    }
    
    // Spawn powerups
    powerupSpawnTimer++;
    if (powerupSpawnTimer >= POWERUP_SPAWN_RATE) {
        spawnPowerup();
        powerupSpawnTimer = 0;
    }
    
    handleCollisions();
}

function draw() {
    // Clear with shake
    ctx.save();
    ctx.translate(shakeX, shakeY);
    
    // Background
    ctx.fillStyle = BLACK;
    ctx.fillRect(-shakeX, -shakeY, 800, 600);
    
    // Stars
    ctx.fillStyle = WHITE;
    for (let star of stars) {
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Explosions
    for (let explosion of explosions) {
        const frameRatio = explosion.frame / explosion.maxFrames;
        const radius = (explosion.size === 'large' ? 20 : 15) * frameRatio;
        if (radius > 0) {
            ctx.fillStyle = RED;
            ctx.beginPath();
            ctx.arc(explosion.x, explosion.y, radius, 0, Math.PI * 2);
            ctx.fill();
        }
        for (let particle of explosion.particles) {
            if (particle.lifetime > 0) {
                const alpha = particle.lifetime / particle.maxLifetime;
                ctx.fillStyle = particle.color;
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.globalAlpha = 1;
            }
        }
    }
    
    // Bullets
    ctx.fillStyle = YELLOW;
    for (let bullet of bullets) {
        ctx.beginPath();
        ctx.arc(bullet.x + BULLET_SIZE/2, bullet.y + BULLET_SIZE/2, BULLET_SIZE, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Enemies
    for (let enemy of enemies) {
        ctx.fillStyle = enemy.type === 'fast' ? ORANGE : enemy.type === 'slow' ? PURPLE : RED;
        // Diamond shape
        ctx.beginPath();
        ctx.moveTo(enemy.x + ENEMY_SIZE/2, enemy.y);
        ctx.lineTo(enemy.x + ENEMY_SIZE, enemy.y + ENEMY_SIZE/2);
        ctx.lineTo(enemy.x + ENEMY_SIZE/2, enemy.y + ENEMY_SIZE);
        ctx.lineTo(enemy.x, enemy.y + ENEMY_SIZE/2);
        ctx.closePath();
        ctx.fill();
        
        // X mark
        ctx.strokeStyle = BLACK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(enemy.x + 4, enemy.y + 4);
        ctx.lineTo(enemy.x + ENEMY_SIZE - 4, enemy.y + ENEMY_SIZE - 4);
        ctx.moveTo(enemy.x + ENEMY_SIZE - 4, enemy.y + 4);
        ctx.lineTo(enemy.x + 4, enemy.y + ENEMY_SIZE - 4);
        ctx.stroke();
    }
    
    // Powerups
    for (let powerup of powerups) {
        ctx.fillStyle = powerup.type === 'shield' ? CYAN : powerup.type === 'rapid_fire' ? MAGENTA : ORANGE;
        ctx.beginPath();
        ctx.arc(powerup.x + POWERUP_SIZE/2, powerup.y + POWERUP_SIZE/2, POWERUP_SIZE/2, 0, Math.PI * 2);
        ctx.fill();
    }
    
    // Player
    if (!player.invulnerable || Math.floor(player.invulnerabilityTimer / 5) % 2) {
        ctx.fillStyle = BLUE;
        ctx.fillRect(player.x, player.y, PLAYER_SIZE, PLAYER_SIZE);
        
        ctx.fillStyle = GREEN;
        ctx.beginPath();
        ctx.moveTo(player.x + PLAYER_SIZE/2, player.y);
        ctx.lineTo(player.x, player.y + PLAYER_SIZE);
        ctx.lineTo(player.x + PLAYER_SIZE, player.y + PLAYER_SIZE);
        ctx.closePath();
        ctx.fill();
    }
    
    // Shield
    if (player.shieldActive) {
        ctx.strokeStyle = CYAN;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x + PLAYER_SIZE/2, player.y + PLAYER_SIZE/2, PLAYER_SIZE + 10, 0, Math.PI * 2);
        ctx.stroke();
    }
    
    // Health bar
    const barWidth = PLAYER_SIZE;
    const barHeight = 6;
    const healthRatio = player.health / PLAYER_MAX_HEALTH;
    ctx.fillStyle = RED;
    ctx.fillRect(player.x, player.y - 12, barWidth, barHeight);
    ctx.fillStyle = GREEN;
    ctx.fillRect(player.x, player.y - 12, barWidth * healthRatio, barHeight);
    
    ctx.restore();
    
    // UI (not affected by shake)
    ctx.fillStyle = WHITE;
    ctx.font = '24px Arial';
    ctx.fillText(`Score: ${score}`, 10, 30);
    ctx.fillText(`Level: ${level}`, 10, 60);
    ctx.fillText(`Health: ${Math.max(0, Math.floor(player.health))}/${PLAYER_MAX_HEALTH}`, 10, 90);
    
    if (player.shieldActive) {
        ctx.fillStyle = CYAN;
        ctx.fillText(`Shield: ${Math.floor(player.shieldTimer/60)}s`, 10, 120);
    }
    if (player.rapidFire) {
        ctx.fillStyle = MAGENTA;
        ctx.fillText(`Rapid Fire: ${Math.floor(player.rapidFireTimer/60)}s`, 10, 150);
    }
    if (player.speedBoost) {
        ctx.fillStyle = ORANGE;
        ctx.fillText(`Speed: ${Math.floor(player.speedBoostTimer/60)}s`, 10, 180);
    }
    
    // Game over screen
    if (gameState === 'gameover') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(0, 0, 800, 600);
        ctx.fillStyle = WHITE;
        ctx.font = '48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('GAME OVER', 400, 250);
        ctx.font = '24px Arial';
        ctx.fillText(`Final Score: ${score}`, 400, 300);
        ctx.fillText(`Level Reached: ${level}`, 400, 330);
        ctx.fillText('Press R to Restart', 400, 380);
        ctx.textAlign = 'left';
    }
    
    // Menu screen
    if (gameState === 'menu') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.fillRect(0, 0, 800, 600);
        ctx.fillStyle = WHITE;
        ctx.font = '48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('2D SHOOTING GAME', 400, 250);
        ctx.font = '24px Arial';
        ctx.fillText('Press SPACE to Start', 400, 320);
        ctx.fillText('Arrow Keys: Move | Space: Shoot', 400, 360);
        ctx.textAlign = 'left';
    }
}

function gameLoop(currentTime) {
    const deltaTime = (currentTime - lastTime) / 1000;
    lastTime = currentTime;
    
    update(deltaTime);
    draw();
    
    requestAnimationFrame(gameLoop);
}

function startGame() {
    if (gameState === 'menu' || gameState === 'gameover') {
        resetGame();
    }
    gameState = 'playing';
}

function pauseGame() {
    if (gameState === 'playing') {
        gameState = 'paused';
    } else if (gameState === 'paused') {
        gameState = 'playing';
    }
}

function resetGame() {
    player = {
        x: 400,
        y: 550,
        health: PLAYER_MAX_HEALTH,
        invulnerable: false,
        invulnerabilityTimer: 0,
        shieldActive: false,
        shieldTimer: 0,
        rapidFire: false,
        rapidFireTimer: 0,
        speedBoost: false,
        speedBoostTimer: 0
    };
    bullets = [];
    enemies = [];
    powerups = [];
    explosions = [];
    score = 0;
    level = 1;
    bulletCooldown = 0;
    enemySpawnTimer = 0;
    powerupSpawnTimer = 0;
    shakeX = 0;
    shakeY = 0;
    shakeIntensity = 0;
}

// Handle restart
document.addEventListener('keydown', (e) => {
    if ((e.code === 'KeyR' || e.code === 'Space') && gameState === 'gameover') {
        resetGame();
        gameState = 'playing';
    }
    if (e.code === 'Space' && gameState === 'menu') {
        startGame();
    }
});

// Start game loop
lastTime = performance.now();
gameLoop(lastTime);

