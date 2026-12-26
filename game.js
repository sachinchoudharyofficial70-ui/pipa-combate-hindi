// पतंग कॉम्बैट (Pipa Combate Hindi) — Main Game Engine

(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI Elements
  const hud = document.getElementById('hud');
  const tensionPanel = document.getElementById('tension-panel');
  const linePanel = document.getElementById('line-panel');
  const controlsOverlay = document.getElementById('controls-overlay');
  const startScreen = document.getElementById('start-screen');
  const gameoverScreen = document.getElementById('gameover-screen');

  const scoreVal = document.getElementById('scoreVal');
  const cutsVal = document.getElementById('cutsVal');
  const lootVal = document.getElementById('lootVal');
  const livesVal = document.getElementById('livesVal');
  const windArrow = document.getElementById('windArrow');
  const windSpeedEl = document.getElementById('windSpeed');
  const tensionFill = document.getElementById('tensionFill');
  const tensionStatus = document.getElementById('tensionStatus');
  const lineFill = document.getElementById('lineFill');
  const lineStatus = document.getElementById('lineStatus');

  const dialogueBanner = document.getElementById('dialogue-banner');
  const dialogueSpeaker = document.getElementById('dialogue-speaker');
  const dialogueText = document.getElementById('dialogue-text');

  // Game Config Data
  const KITES = [
    { id: 'tiranga', name: 'तिरंगा पन्ना', desc: 'संतुलित गति और कंट्रोल', colors: ['#ff9933', '#ffffff', '#138808'], speed: 1.0, turn: 1.0, pull: 1.0 },
    { id: 'cheel', name: 'चील अद्धा', desc: 'तेज़ मोड़ और फुर्तीली', colors: ['#e63946', '#1d3557', '#f1faee'], speed: 1.15, turn: 1.25, pull: 0.95 },
    { id: 'rocket', name: 'रॉकेट दुपन्नी', desc: 'ज़ोरदार खींच और पेंच पावर', colors: ['#ffb703', '#fb8500', '#023047'], speed: 1.05, turn: 0.92, pull: 1.22 },
    { id: 'lucky', name: 'लकी स्टार', desc: 'हवा में स्थिर व लंबी डोर', colors: ['#8338ec', '#ff006e', '#ffbe0b'], speed: 0.98, turn: 1.08, pull: 1.08 }
  ];

  const MANJHAS = [
    { id: 'soot', name: 'सादा सूत', desc: 'हल्की डोर (1.0x धार)', color: '#f8fafc', cutPower: 1.0 },
    { id: 'bareilly', name: 'बरेली मांझा', desc: 'असली धार (1.25x)', color: '#ff4d6d', cutPower: 1.25 },
    { id: 'jaipuri', name: 'जयपुरी कांच', desc: 'तेज़ कटाव (1.45x)', color: '#38bdf8', cutPower: 1.45 },
    { id: 'ustad', name: 'उस्ताद स्पेशल', desc: 'चैंपियन मांझा (1.65x)', color: '#ffd166', cutPower: 1.65 }
  ];

  const MODES = [
    { id: 'mohalla', name: 'मोहल्ला छत', desc: '3 प्रतिद्वंद्वी • आसान हवा', aiCount: 3, windBase: 0.55, aiSkill: 0.85 },
    { id: 'mela', name: 'संक्रांति मेला', desc: '4 प्रतिद्वंद्वी • बदलती हवा', aiCount: 4, windBase: 0.85, aiSkill: 1.05 },
    { id: 'ustad', name: 'उस्ताद मोड', desc: '5 तेज़ प्रतिद्वंद्वी • तगड़े पेंच', aiCount: 5, windBase: 1.15, aiSkill: 1.28 }
  ];

  const AI_NAMES = [
    'राजू उस्ताद', 'बंटी भाई', 'छोटू पेंचबाज़', 'सोनू दिल्लीवाला',
    'गुड्डू जयपुरिया', 'विक्की काइट', 'अमित मस्त', 'पप्पू पतंग'
  ];

  const AI_COLORS = [
    ['#ef476f', '#ffd166', '#073b4c'],
    ['#06d6a0', '#118ab2', '#ffffff'],
    ['#9b5de5', '#f15bb5', '#fee440'],
    ['#f77f00', '#fcbf49', '#003049'],
    ['#4cc9f0', '#4361ee', '#f72585']
  ];

  let selectedKite = KITES[0];
  let selectedManjha = MANJHAS[1];
  let selectedMode = MODES[0];

  // State
  let W = window.innerWidth;
  let H = window.innerHeight;
  let running = false;
  let paused = false;
  let animId = null;
  let lastTime = 0;

  let score = 0;
  let cuts = 0;
  let loot = 0;
  let lives = 3;
  let combo = 0;

  let windAngle = -0.35; // radians
  let windStrength = 0.7;
  let windTargetAngle = -0.35;
  let windTargetStrength = 0.7;
  let windTimer = 0;

  let player = null;
  let aiKites = [];
  let driftingKites = [];
  let sparks = [];
  let floatingTexts = [];
  let clouds = [];
  let bgKites = [];

  let activePechMap = new Map(); // ai.id -> pechMeter (-100..100)
  let dialogueTimeout = null;
  let lastHighTensionAlert = 0;

  // Input State
  const keys = {
    left: false,
    right: false,
    up: false,
    down: false,
    pull: false,
    release: false
  };

  // --- Helpers ---
  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  // Segment-segment intersection
  function segmentIntersection(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 1e-6) return null;
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
    if (t >= 0.05 && t <= 0.98 && u >= 0.05 && u <= 0.98) {
      return {
        x: x1 + t * (x2 - x1),
        y: y1 + t * (y2 - y1)
      };
    }
    return null;
  }

  function showDialogue(category, customText = null, speakPriority = false) {
    let speaker = 'उस्ताद';
    let text = customText;
    if (!text) {
      const item = pick(window.HINDI_DIALOGUES[category]);
      speaker = item.speaker;
      text = item.text;
    }
    dialogueSpeaker.textContent = speaker + ':';
    dialogueText.textContent = text;
    dialogueBanner.classList.remove('hidden');

    // Re-trigger animation
    dialogueBanner.style.animation = 'none';
    dialogueBanner.offsetHeight;
    dialogueBanner.style.animation = '';

    clearTimeout(dialogueTimeout);
    dialogueTimeout = setTimeout(() => {
      dialogueBanner.classList.add('hidden');
    }, 3400);

    window.HindiAudio.speak(text, speakPriority);
  }

  function addFloatingText(x, y, text, color = '#ffd166') {
    floatingTexts.push({ x, y, text, color, life: 1.4, vy: -38 });
  }

  function spawnSparks(x, y, count = 8, color = '#ffb703') {
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(40, 170);
      sparks.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: rand(0.25, 0.55),
        maxLife: 0.55,
        color
      });
    }
  }

  // --- Lobby Setup ---
  function initLobby() {
    const kiteSel = document.getElementById('kiteSelector');
    const manjhaSel = document.getElementById('manjhaSelector');
    const modeSel = document.getElementById('modeSelector');

    kiteSel.innerHTML = '';
    KITES.forEach((k) => {
      const div = document.createElement('div');
      div.className = 'choice-card' + (k.id === selectedKite.id ? ' selected' : '');
      div.innerHTML = `
        <div class="choice-title">
          <span class="swatch" style="background:${k.colors[0]}"></span>
          ${k.name}
        </div>
        <div class="choice-desc">${k.desc}</div>
      `;
      div.onclick = () => {
        selectedKite = k;
        initLobby();
      };
      kiteSel.appendChild(div);
    });

    manjhaSel.innerHTML = '';
    MANJHAS.forEach((m) => {
      const div = document.createElement('div');
      div.className = 'choice-card' + (m.id === selectedManjha.id ? ' selected' : '');
      div.innerHTML = `
        <div class="choice-title">
          <span class="swatch" style="background:${m.color}"></span>
          ${m.name}
        </div>
        <div class="choice-desc">${m.desc}</div>
      `;
      div.onclick = () => {
        selectedManjha = m;
        initLobby();
      };
      manjhaSel.appendChild(div);
    });

    modeSel.innerHTML = '';
    MODES.forEach((mode) => {
      const div = document.createElement('div');
      div.className = 'choice-card' + (mode.id === selectedMode.id ? ' selected' : '');
      div.innerHTML = `
        <div class="choice-title">${mode.name}</div>
        <div class="choice-desc">${mode.desc}</div>
      `;
      div.onclick = () => {
        selectedMode = mode;
        initLobby();
      };
      modeSel.appendChild(div);
    });
  }

  // --- Kite Factory ---
  function createTail(x, y, count = 8) {
    const pts = [];
    for (let i = 0; i < count; i++) {
      pts.push({ x, y: y + i * 7 });
    }
    return pts;
  }

  function createPlayerKite() {
    const anchorX = W * 0.5;
    const anchorY = H - 36;
    const startX = W * 0.5;
    const startY = H * 0.42;
    return {
      isPlayer: true,
      name: 'आप (Player)',
      anchorX,
      anchorY,
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      angle: 0,
      lineLength: dist(anchorX, anchorY, startX, startY),
      maxLineLength: Math.min(H * 0.85, 620),
      minLineLength: 110,
      tension: 25,
      colors: selectedKite.colors,
      lineColor: selectedManjha.color,
      cutPower: selectedManjha.cutPower,
      speedStat: selectedKite.speed,
      turnStat: selectedKite.turn,
      pullStat: selectedKite.pull,
      isPulling: false,
      isReleasing: false,
      tail: createTail(startX, startY, 9),
      invulnTimer: 1.5,
      bubble: null,
      bubbleTimer: 0
    };
  }

  function spawnAIKite(id) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const anchorX = side < 0 ? rand(W * 0.08, W * 0.34) : rand(W * 0.66, W * 0.92);
    const anchorY = H - 36;
    const startX = clamp(anchorX + rand(-120, 120), 80, W - 80);
    const startY = rand(H * 0.16, H * 0.5);
    const colors = pick(AI_COLORS);
    return {
      id,
      isPlayer: false,
      name: pick(AI_NAMES),
      anchorX,
      anchorY,
      x: startX,
      y: startY,
      vx: rand(-30, 30),
      vy: rand(-20, 20),
      angle: 0,
      lineLength: dist(anchorX, anchorY, startX, startY),
      maxLineLength: Math.min(H * 0.82, 580),
      minLineLength: 120,
      tension: 30,
      colors,
      lineColor: '#e2e8f0',
      cutPower: 0.95 * selectedMode.aiSkill,
      isPulling: false,
      isReleasing: false,
      aiState: 'patrol', // patrol | hunt | evade
      aiTimer: rand(1.0, 3.0),
      targetX: rand(W * 0.2, W * 0.8),
      targetY: rand(H * 0.15, H * 0.55),
      tail: createTail(startX, startY, 8),
      bubble: null,
      bubbleTimer: 0
    };
  }

  // --- Environment Setup ---
  function initEnvironment() {
    clouds = [];
    for (let i = 0; i < 7; i++) {
      clouds.push({
        x: rand(0, W),
        y: rand(35, H * 0.45),
        scale: rand(0.6, 1.4),
        speed: rand(8, 22)
      });
    }
    bgKites = [];
    for (let i = 0; i < 8; i++) {
      bgKites.push({
        x: rand(0, W),
        y: rand(60, H * 0.6),
        phase: rand(0, Math.PI * 2),
        color: pick(['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93']),
        size: rand(5, 9)
      });
    }
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W;
    canvas.height = H;
    if (player) {
      player.anchorX = W * 0.5;
      player.anchorY = H - 36;
    }
  }
  window.addEventListener('resize', resize);

  // --- Start / Reset Game ---
  function startGame() {
    window.HindiAudio.initContext();
    window.HindiAudio.setVoiceEnabled(document.getElementById('voiceEnabled').checked);

    score = 0;
    cuts = 0;
    loot = 0;
    lives = 3;
    combo = 0;
    driftingKites = [];
    sparks = [];
    floatingTexts = [];
    activePechMap.clear();

    windAngle = rand(-0.6, 0.6);
    windStrength = selectedMode.windBase;
    windTargetAngle = windAngle;
    windTargetStrength = windStrength;

    player = createPlayerKite();
    aiKites = [];
    for (let i = 0; i < selectedMode.aiCount; i++) {
      aiKites.push(spawnAIKite(i + 1));
    }

    initEnvironment();
    updateHUD();

    startScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    tensionPanel.classList.remove('hidden');
    linePanel.classList.remove('hidden');
    controlsOverlay.classList.remove('hidden');

    running = true;
    paused = false;
    lastTime = performance.now();

    showDialogue('start', null, true);
    if (animId) cancelAnimationFrame(animId);
    animId = requestAnimationFrame(loop);
  }

  function endGame() {
    running = false;
    hud.classList.add('hidden');
    tensionPanel.classList.add('hidden');
    linePanel.classList.add('hidden');
    controlsOverlay.classList.add('hidden');

    document.getElementById('finalScore').textContent = score;
    document.getElementById('finalCuts').textContent = cuts;
    document.getElementById('finalLoot').textContent = loot;

    const quote = pick(window.HINDI_DIALOGUES.gameOver);
    document.getElementById('resultDialogue').textContent = `"${quote}"`;
    window.HindiAudio.speak(quote, true);

    gameoverScreen.classList.remove('hidden');
  }

  function updateHUD() {
    scoreVal.textContent = score;
    cutsVal.textContent = cuts;
    lootVal.textContent = loot;
    livesVal.textContent = '🪁'.repeat(Math.max(0, lives)) || '—';

    const deg = Math.round((windAngle * 180) / Math.PI);
    windArrow.style.transform = `rotate(${deg}deg)`;
    windSpeedEl.textContent = Math.round(windStrength * 18) + ' km/h';

    if (player) {
      const tPct = clamp(player.tension, 0, 100);
      tensionFill.style.height = tPct + '%';
      if (tPct > 82) {
        tensionStatus.textContent = 'खतरा!';
        tensionStatus.style.color = '#ff6b6b';
      } else if (tPct > 55) {
        tensionStatus.textContent = 'तगड़ा';
        tensionStatus.style.color = '#ffd166';
      } else {
        tensionStatus.textContent = 'सामान्य';
        tensionStatus.style.color = '#4ecdc4';
      }

      const lPct = clamp(
        ((player.lineLength - player.minLineLength) / (player.maxLineLength - player.minLineLength)) * 100,
        0, 100
      );
      lineFill.style.height = lPct + '%';
      lineStatus.textContent = Math.round(player.lineLength * 0.25) + 'm';
    }
  }

  // --- Physics & AI Update ---
  function updateTail(kite) {
    const tail = kite.tail;
    tail[0].x = kite.x - Math.sin(kite.angle) * 18;
    tail[0].y = kite.y + Math.cos(kite.angle) * 18;
    for (let i = 1; i < tail.length; i++) {
      const prev = tail[i - 1];
      const curr = tail[i];
      curr.x += Math.cos(windAngle) * windStrength * 1.4;
      curr.y += 0.9;
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const d = Math.hypot(dx, dy) || 1;
      const segLen = 7;
      curr.x = prev.x + (dx / d) * segLen;
      curr.y = prev.y + (dy / d) * segLen;
    }
  }

  function updateKitePhysics(kite, dt, steerX, steerY, isPulling, isReleasing) {
    kite.isPulling = isPulling;
    kite.isReleasing = isReleasing;

    // Wind drift
    const wx = Math.cos(windAngle) * windStrength * 95;
    const wy = Math.sin(windAngle) * windStrength * 45 - 22; // natural lift

    const steerForce = (kite.isPlayer ? 360 * kite.speedStat : 280);
    kite.vx += (steerX * steerForce + wx * 0.45) * dt;
    kite.vy += (steerY * steerForce + wy * 0.45) * dt;

    // Reeling in / out
    if (isPulling && !isReleasing) {
      const pullRate = (kite.isPlayer ? 145 * kite.pullStat : 125);
      kite.lineLength = Math.max(kite.minLineLength, kite.lineLength - pullRate * dt);
      kite.tension = clamp(kite.tension + 48 * dt, 0, 100);
      // Pulling gives sharp forward/upward snap toward anchor-perpendicular
      const dx = kite.anchorX - kite.x;
      const dy = kite.anchorY - kite.y;
      const d = Math.hypot(dx, dy) || 1;
      kite.vx += (dx / d) * 140 * dt;
      kite.vy += (dy / d) * 90 * dt;
      if (kite.isPlayer) window.HindiAudio.playReelTick(true);
    } else if (isReleasing && !isPulling) {
      kite.lineLength = Math.min(kite.maxLineLength, kite.lineLength + 150 * dt);
      kite.tension = clamp(kite.tension - 52 * dt, 10, 100);
      // Releasing lets kite rise slightly with wind
      kite.vy -= 55 * dt;
      if (kite.isPlayer) window.HindiAudio.playReelTick(false);
    } else {
      kite.tension = clamp(kite.tension + (32 - kite.tension) * 1.4 * dt, 10, 100);
    }

    // Damping
    kite.vx *= Math.pow(0.22, dt);
    kite.vy *= Math.pow(0.22, dt);

    kite.x += kite.vx * dt;
    kite.y += kite.vy * dt;

    // Constrain to sky bounds
    kite.x = clamp(kite.x, 36, W - 36);
    kite.y = clamp(kite.y, 44, H - 115);

    // Tether constraint to anchor
    const dx = kite.x - kite.anchorX;
    const dy = kite.y - kite.anchorY;
    const currentDist = Math.hypot(dx, dy) || 1;
    if (currentDist > kite.lineLength) {
      const ratio = kite.lineLength / currentDist;
      kite.x = kite.anchorX + dx * ratio;
      kite.y = kite.anchorY + dy * ratio;
      kite.tension = clamp(kite.tension + 18 * dt, 0, 100);
    }

    // Kite tilt angle based on velocity & direction
    const targetAngle = clamp(kite.vx * 0.0035, -0.85, 0.85);
    kite.angle += (targetAngle - kite.angle) * Math.min(1, 10 * dt);

    updateTail(kite);

    if (kite.bubbleTimer > 0) {
      kite.bubbleTimer -= dt;
      if (kite.bubbleTimer <= 0) kite.bubble = null;
    }
  }

  function updateAI(ai, dt) {
    ai.aiTimer -= dt;
    if (ai.aiTimer <= 0) {
      ai.aiTimer = rand(1.1, 2.6);
      const r = Math.random();
      if (r < 0.55 && player && player.invulnTimer <= 0) {
        ai.aiState = 'hunt';
        // Aim near player's line midpoint to initiate pech
        ai.targetX = (player.x + player.anchorX) * 0.5 + rand(-70, 70);
        ai.targetY = clamp(player.y + rand(-60, 40), 70, H - 160);
        if (Math.random() < 0.22) {
          ai.bubble = pick(window.HINDI_DIALOGUES.aiTaunts);
          ai.bubbleTimer = 2.5;
        }
      } else {
        ai.aiState = 'patrol';
        ai.targetX = clamp(ai.anchorX + rand(-220, 220), 60, W - 60);
        ai.targetY = rand(70, H * 0.55);
      }
    }

    const dx = ai.targetX - ai.x;
    const dy = ai.targetY - ai.y;
    const d = Math.hypot(dx, dy) || 1;
    const steerX = clamp(dx / d, -1, 1);
    const steerY = clamp(dy / d, -1, 1);

    const inPech = activePechMap.has(ai.id);
    const pull = inPech ? Math.random() < 0.65 * selectedMode.aiSkill : ai.lineLength > 260 && Math.random() < 0.25;
    const release = !pull && ai.tension > 78;

    updateKitePhysics(ai, dt, steerX, steerY, pull, release);
  }

  function handlePlayerCut(ai) {
    cuts += 1;
    combo += 1;
    const pts = 100 + (combo - 1) * 25;
    score += pts;

    window.HindiAudio.playCutSnap(true);
    addFloatingText(ai.x, ai.y - 20, `वो काटा!! +${pts}`, '#ffd166');
    spawnSparks(ai.x, ai.y, 18, '#ffd166');
    showDialogue('playerCut', null, true);

    // Turn AI kite into drifting cut kite
    driftingKites.push({
      x: ai.x,
      y: ai.y,
      vx: Math.cos(windAngle) * 55 + rand(-20, 20),
      vy: 35,
      angle: ai.angle,
      rotSpeed: rand(-2.5, 2.5),
      colors: ai.colors,
      tail: ai.tail.map((p) => ({ ...p }))
    });

    activePechMap.delete(ai.id);
    const idx = aiKites.indexOf(ai);
    if (idx !== -1) {
      aiKites[idx] = spawnAIKite(ai.id);
    }
  }

  function handlePlayerLost() {
    lives -= 1;
    combo = 0;
    window.HindiAudio.playCutSnap(false);
    addFloatingText(player.x, player.y - 20, 'कट गई! 😢', '#ff6b6b');
    spawnSparks(player.x, player.y, 16, '#ff6b6b');

    driftingKites.push({
      x: player.x,
      y: player.y,
      vx: Math.cos(windAngle) * 60,
      vy: 45,
      angle: player.angle,
      rotSpeed: 2.2,
      colors: player.colors,
      tail: player.tail.map((p) => ({ ...p }))
    });

    activePechMap.clear();
    if (lives <= 0) {
      endGame();
      return;
    }

    showDialogue('playerCutLost', null, true);
    player = createPlayerKite();
  }

  function updateCombat(dt) {
    if (!player || player.invulnTimer > 0) return;

    for (const ai of [...aiKites]) {
      const hit = segmentIntersection(
        player.anchorX, player.anchorY, player.x, player.y,
        ai.anchorX, ai.anchorY, ai.x, ai.y
      );

      if (hit) {
        const wasNew = !activePechMap.has(ai.id);
        let meter = activePechMap.get(ai.id) || 0;

        if (wasNew) {
          showDialogue('pechStart');
        }

        // Sparks & friction audio at crossing point
        if (Math.random() < 0.65) {
          spawnSparks(hit.x, hit.y, 2, '#ffbe0b');
        }
        window.HindiAudio.playFrictionSpark();

        // Calculate cutting advantage
        const playerActive = player.isPulling ? 1.85 : (player.isReleasing ? 0.55 : 0.9);
        const playerHeightBonus = player.y < ai.y ? 1.18 : 0.95;
        const playerPower = playerActive * player.cutPower * (0.65 + player.tension / 110) * playerHeightBonus;

        const aiActive = ai.isPulling ? 1.5 : 0.8;
        const aiHeightBonus = ai.y < player.y ? 1.15 : 0.95;
        const aiPower = aiActive * ai.cutPower * (0.6 + ai.tension / 120) * aiHeightBonus;

        const diff = (playerPower - aiPower) * 145 * dt;
        meter += diff;
        activePechMap.set(ai.id, meter);

        if (meter >= 100) {
          handlePlayerCut(ai);
          return;
        } else if (meter <= -100) {
          handlePlayerLost();
          return;
        }
      } else if (activePechMap.has(ai.id)) {
        // Decay pech meter when lines separate
        let meter = activePechMap.get(ai.id) * 0.94;
        if (Math.abs(meter) < 3) {
          activePechMap.delete(ai.id);
        } else {
          activePechMap.set(ai.id, meter);
        }
      }
    }

    // Over-tension warning
    if (player.tension > 92 && performance.now() - lastHighTensionAlert > 5500) {
      lastHighTensionAlert = performance.now();
      showDialogue('highTension');
    }
  }

  function updateDriftingKites(dt) {
    for (let i = driftingKites.length - 1; i >= 0; i--) {
      const dk = driftingKites[i];
      dk.x += (dk.vx + Math.cos(windAngle) * 35) * dt;
      dk.y += (dk.vy + Math.sin(performance.now() * 0.004 + i) * 15) * dt;
      dk.angle += dk.rotSpeed * dt;

      // Tail follow
      dk.tail[0].x = dk.x;
      dk.tail[0].y = dk.y;
      for (let t = 1; t < dk.tail.length; t++) {
        const p = dk.tail[t - 1];
        const c = dk.tail[t];
        const dx = c.x - p.x;
        const dy = c.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        c.x = p.x + (dx / d) * 6;
        c.y = p.y + (dy / d) * 6;
      }

      // Check if player catches (loots) the drifting kite
      if (player && dist(player.x, player.y, dk.x, dk.y) < 42) {
        loot += 1;
        score += 50;
        window.HindiAudio.playLootChime();
        addFloatingText(dk.x, dk.y - 15, 'लपक ली! +50', '#4ecdc4');
        spawnSparks(dk.x, dk.y, 12, '#4ecdc4');
        showDialogue('playerLoot');
        driftingKites.splice(i, 1);
        continue;
      }

      if (dk.y > H - 30 || dk.x < -60 || dk.x > W + 60) {
        driftingKites.splice(i, 1);
      }
    }
  }

  function update(dt) {
    if (paused) return;

    // Wind shift
    windTimer -= dt;
    if (windTimer <= 0) {
      windTimer = rand(4, 9);
      windTargetAngle = rand(-0.75, 0.75);
      windTargetStrength = selectedMode.windBase * rand(0.75, 1.35);
    }
    windAngle += (windTargetAngle - windAngle) * 0.4 * dt;
    windStrength += (windTargetStrength - windStrength) * 0.4 * dt;

    // Clouds & background kites
    clouds.forEach((c) => {
      c.x += c.speed * dt;
      if (c.x > W + 140) c.x = -140;
    });

    // Player update
    if (player) {
      if (player.invulnTimer > 0) player.invulnTimer -= dt;
      const sx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const sy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      updateKitePhysics(player, dt, sx, sy, keys.pull, keys.release);
    }

    // AI update
    aiKites.forEach((ai) => updateAI(ai, dt));

    // Combat & drifting kites
    updateCombat(dt);
    updateDriftingKites(dt);

    // Sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    // Floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    updateHUD();
  }

  // --- Rendering ---
  function drawSkyAndRooftops() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0f4c81');
    grad.addColorStop(0.55, '#4895ef');
    grad.addColorStop(1, '#ade8f4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Sun
    const sunX = W * 0.82;
    const sunY = H * 0.16;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 110);
    sunGlow.addColorStop(0, 'rgba(255, 243, 176, 0.95)');
    sunGlow.addColorStop(0.35, 'rgba(255, 183, 3, 0.35)');
    sunGlow.addColorStop(1, 'rgba(255, 183, 3, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 110, 0, Math.PI * 2);
    ctx.fill();

    // Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    clouds.forEach((c) => {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(24, -6, 30, 0, Math.PI * 2);
      ctx.arc(52, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Distant tiny background kites
    const t = performance.now() * 0.002;
    bgKites.forEach((bk) => {
      const bx = bk.x + Math.sin(t + bk.phase) * 8;
      const by = bk.y + Math.cos(t * 1.2 + bk.phase) * 5;
      ctx.fillStyle = bk.color;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(bx, by - bk.size);
      ctx.lineTo(bx + bk.size, by);
      ctx.lineTo(bx, by + bk.size);
      ctx.lineTo(bx - bk.size, by);
      ctx.closePath();
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Indian Rooftop Skyline at bottom
    const baseY = H - 56;
    const buildings = [
      { x: 0, w: W * 0.16, h: 68, col: '#2b2d42' },
      { x: W * 0.15, w: W * 0.18, h: 52, col: '#3d405b' },
      { x: W * 0.32, w: W * 0.36, h: 62, col: '#1d3557' }, // Player rooftop
      { x: W * 0.67, w: W * 0.18, h: 50, col: '#4a4e69' },
      { x: W * 0.84, w: W * 0.17, h: 72, col: '#22223b' }
    ];
    buildings.forEach((b) => {
      ctx.fillStyle = b.col;
      ctx.fillRect(b.x, H - b.h, b.w, b.h);
      // Terrace parapet
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(b.x, H - b.h, b.w, 6);
    });

    // Player Charkhi / Flyer Silhouette
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(W * 0.5, baseY + 12, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(W * 0.5 - 8, baseY + 20, 16, 20);
  }

  function drawLine(kite) {
    const midX = (kite.anchorX + kite.x) * 0.5 + (kite.isPulling ? 0 : Math.cos(windAngle) * 18);
    const midY = (kite.anchorY + kite.y) * 0.5 + (kite.isPulling ? 0 : 22);

    ctx.save();
    ctx.strokeStyle = kite.lineColor;
    ctx.lineWidth = kite.isPlayer ? 2.2 : 1.5;
    if (kite.isPlayer && kite.tension > 80) {
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 2.6;
    }
    ctx.beginPath();
    ctx.moveTo(kite.anchorX, kite.anchorY);
    ctx.quadraticCurveTo(midX, midY, kite.x, kite.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawKiteShape(x, y, angle, colors, tail, isPlayer = false, invuln = false) {
    // Draw flowing tail
    if (tail && tail.length > 1) {
      ctx.save();
      ctx.strokeStyle = colors[1] || '#fff';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tail[0].x, tail[0].y);
      for (let i = 1; i < tail.length; i++) {
        ctx.lineTo(tail[i].x, tail[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (invuln && Math.floor(performance.now() / 120) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    const size = isPlayer ? 24 : 21;

    // Top-left & Top-right halves (Indian Patang diamond)
    ctx.fillStyle = colors[0];
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.85, -size * 0.1);
    ctx.lineTo(0, size * 0.95);
    ctx.lineTo(-size * 0.85, -size * 0.1);
    ctx.closePath();
    ctx.fill();

    // Inner accent stripe
    ctx.fillStyle = colors[1] || '#fff';
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.55);
    ctx.lineTo(size * 0.52, -size * 0.1);
    ctx.lineTo(0, size * 0.55);
    ctx.lineTo(-size * 0.52, -size * 0.1);
    ctx.closePath();
    ctx.fill();

    // Bottom triangle accent
    ctx.fillStyle = colors[2] || colors[0];
    ctx.beginPath();
    ctx.moveTo(0, size * 0.2);
    ctx.lineTo(size * 0.35, size * 0.55);
    ctx.lineTo(0, size * 0.95);
    ctx.lineTo(-size * 0.35, size * 0.55);
    ctx.closePath();
    ctx.fill();

    // Bamboo spine (kamaan & thadda)
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(0, size * 0.95);
    ctx.moveTo(-size * 0.85, -size * 0.1);
    ctx.quadraticCurveTo(0, -size * 0.35, size * 0.85, -size * 0.1);
    ctx.stroke();

    // Outline
    ctx.strokeStyle = isPlayer ? '#ffd166' : 'rgba(255,255,255,0.65)';
    ctx.lineWidth = isPlayer ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.85, -size * 0.1);
    ctx.lineTo(0, size * 0.95);
    ctx.lineTo(-size * 0.85, -size * 0.1);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }

  function drawSpeechBubble(x, y, text) {
    ctx.save();
    ctx.font = '700 12px "Noto Sans Devanagari", sans-serif';
    const padX = 10;
    const w = ctx.measureText(text).width + padX * 2;
    const h = 26;
    const bx = clamp(x - w / 2, 10, W - w - 10);
    const by = Math.max(58, y - 52);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = '#fb8500';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, bx + w / 2, by + h / 2 + 1);
    ctx.restore();
  }

  function render() {
    drawSkyAndRooftops();

    // Lines
    aiKites.forEach((ai) => drawLine(ai));
    if (player) drawLine(player);

    // Drifting cut kites
    driftingKites.forEach((dk) => {
      drawKiteShape(dk.x, dk.y, dk.angle, dk.colors, dk.tail, false, false);
    });

    // AI Kites & Names
    aiKites.forEach((ai) => {
      drawKiteShape(ai.x, ai.y, ai.angle, ai.colors, ai.tail, false, false);
      ctx.font = '600 11px "Noto Sans Devanagari", sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.textAlign = 'center';
      ctx.fillText(ai.name, ai.x, ai.y - 28);
      if (ai.bubble) drawSpeechBubble(ai.x, ai.y, ai.bubble);
    });

    // Player Kite
    if (player) {
      drawKiteShape(player.x, player.y, player.angle, player.colors, player.tail, true, player.invulnTimer > 0);
      ctx.font = '800 12px "Noto Sans Devanagari", sans-serif';
      ctx.fillStyle = '#ffd166';
      ctx.textAlign = 'center';
      ctx.fillText('आप', player.x, player.y - 30);
    }

    // Sparks
    sparks.forEach((s) => {
      ctx.save();
      ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Floating Texts
    floatingTexts.forEach((ft) => {
      ctx.save();
      ctx.globalAlpha = clamp(ft.life / 1.4, 0, 1);
      ctx.font = '900 20px "Noto Sans Devanagari", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    });
  }

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    render();
    animId = requestAnimationFrame(loop);
  }

  // --- Input Bindings ---
  function handleKey(e, isDown) {
    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        keys.left = isDown;
        break;
      case 'ArrowRight':
      case 'KeyD':
        keys.right = isDown;
        break;
      case 'ArrowUp':
      case 'KeyW':
        keys.up = isDown;
        break;
      case 'ArrowDown':
      case 'KeyS':
        keys.down = isDown;
        break;
      case 'Space':
        if (running) e.preventDefault();
        keys.pull = isDown;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.release = isDown;
        break;
      case 'Escape':
        if (isDown && running) togglePause();
        break;
    }
  }

  window.addEventListener('keydown', (e) => handleKey(e, true));
  window.addEventListener('keyup', (e) => handleKey(e, false));

  function bindHoldButton(id, keyName) {
    const el = document.getElementById(id);
    if (!el) return;
    const down = (e) => { e.preventDefault(); keys[keyName] = true; el.classList.add('active'); };
    const up = (e) => { e.preventDefault(); keys[keyName] = false; el.classList.remove('active'); };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
    el.addEventListener('pointercancel', up);
  }

  bindHoldButton('btnLeft', 'left');
  bindHoldButton('btnRight', 'right');
  bindHoldButton('btnUp', 'up');
  bindHoldButton('btnDown', 'down');
  bindHoldButton('btnKhich', 'pull');
  bindHoldButton('btnDheel', 'release');

  function togglePause() {
    paused = !paused;
    document.getElementById('pauseBtn').textContent = paused ? '▶️' : '⏸️';
    if (paused) {
      showDialogue('start', 'खेल रुका हुआ है — तैयार होकर फिर से शुरू करें!');
    }
  }

  document.getElementById('startBtn').addEventListener('click', startGame);
  document.getElementById('restartBtn').addEventListener('click', startGame);
  document.getElementById('menuBtn').addEventListener('click', () => {
    gameoverScreen.classList.add('hidden');
    startScreen.classList.remove('hidden');
  });
  document.getElementById('pauseBtn').addEventListener('click', togglePause);

  const muteBtn = document.getElementById('muteBtn');
  muteBtn.addEventListener('click', () => {
    const nextMuted = !window.HindiAudio.muted;
    window.HindiAudio.setMuted(nextMuted);
    muteBtn.textContent = nextMuted ? '🔇' : '🔊';
  });

  // Init
  resize();
  initLobby();
  initEnvironment();
  drawSkyAndRooftops();
})();
