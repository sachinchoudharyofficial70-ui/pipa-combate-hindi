// Hindi Dialogue & Sound Effects Engine for पतंग कॉम्बैट (Pipa Combate Hindi)

class HindiAudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.voiceEnabled = true;
    this.lastSpokenAt = 0;
    this.hindiVoice = null;
    this.lastReelTick = 0;
    this.lastSparkTick = 0;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.loadVoices();
      window.speechSynthesis.onvoiceschanged = () => this.loadVoices();
    }
  }

  loadVoices() {
    const voices = window.speechSynthesis.getVoices();
    this.hindiVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('hi')) ||
      voices.find((v) => v.name && v.name.toLowerCase().includes('hindi')) ||
      null;
  }

  initContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  setVoiceEnabled(enabled) {
    this.voiceEnabled = enabled;
    if (!enabled && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  speak(text, priority = false) {
    if (this.muted || !this.voiceEnabled) return;
    if (!('speechSynthesis' in window)) return;

    const now = performance.now();
    if (!priority && now - this.lastSpokenAt < 2600) return;

    try {
      if (priority) {
        window.speechSynthesis.cancel();
      } else if (window.speechSynthesis.speaking) {
        return;
      }

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'hi-IN';
      if (this.hindiVoice) utter.voice = this.hindiVoice;
      utter.rate = 1.08;
      utter.pitch = 1.05;
      utter.volume = 0.9;
      this.lastSpokenAt = now;
      window.speechSynthesis.speak(utter);
    } catch (_) {
      // Ignore speech synthesis errors on restricted environments
    }
  }

  playReelTick(isPulling) {
    if (this.muted) return;
    const now = performance.now();
    const interval = isPulling ? 75 : 125;
    if (now - this.lastReelTick < interval) return;
    this.lastReelTick = now;

    this.initContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isPulling ? 520 : 320, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, this.ctx.currentTime + 0.03);

    gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.035);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.04);
  }

  playFrictionSpark() {
    if (this.muted) return;
    const now = performance.now();
    if (now - this.lastSparkTick < 90) return;
    this.lastSparkTick = now;

    this.initContext();
    if (!this.ctx) return;

    const bufferSize = this.ctx.sampleRate * 0.05;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();
  }

  playCutSnap(playerWon) {
    if (this.muted) return;
    this.initContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    // Sharp snap
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(playerWon ? 680 : 280, t);
    osc.frequency.exponentialRampToValueAtTime(playerWon ? 1120 : 90, t + 0.22);

    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.25);

    // Victory chime if player cut opponent
    if (playerWon) {
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const cOsc = this.ctx.createOscillator();
        const cGain = this.ctx.createGain();
        cOsc.type = 'sine';
        cOsc.frequency.setValueAtTime(freq, t + 0.08 + idx * 0.07);
        cGain.gain.setValueAtTime(0.11, t + 0.08 + idx * 0.07);
        cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35 + idx * 0.07);
        cOsc.connect(cGain);
        cGain.connect(this.ctx.destination);
        cOsc.start(t + 0.08 + idx * 0.07);
        cOsc.stop(t + 0.36 + idx * 0.07);
      });
    }
  }

  playLootChime() {
    if (this.muted) return;
    this.initContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.08);
      gain.gain.setValueAtTime(0.13, t + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.23);
    });
  }
}

const HINDI_DIALOGUES = {
  start: [
    { speaker: 'उस्ताद', text: 'तैयार हो जाओ! आज आसमान में पेंच लड़ाने का दिन है!' },
    { speaker: 'मोहल्ला', text: 'छत पर चलो भाई, मकर संक्रांति का मेला जम गया है!' },
    { speaker: 'कमेंटेटर', text: 'चरखी संभाल लो, अब शुरू होगी असली पतंगबाज़ी!' }
  ],
  pechStart: [
    { speaker: 'उस्ताद', text: 'पेंच फंस गया है! अब खींच के ले!' },
    { speaker: 'दोस्त', text: 'अरे ध्यान से! डोर में पेंच लग गया, सही वक़्त पर खींच!' },
    { speaker: 'भीड़', text: 'लग गया पेंच! देखते हैं किसका मांझा तगड़ा है!' }
  ],
  playerCut: [
    { speaker: 'मोहल्ला', text: 'वो काटा!! क्या ज़बरदस्त पेंच मारा है भाई!' },
    { speaker: 'उस्ताद', text: 'वो काटा! बरेली के मांझे का कमाल देख लिया सबने!' },
    { speaker: 'दोस्त', text: 'बल्ले बल्ले! उड़ा दी उसकी पतंग, अब लपक ले!' },
    { speaker: 'भीड़', text: 'बो काटा!! चरखी घुमा और लूट ले कटी पतंग!' },
    { speaker: 'कमेंटेटर', text: 'शानदार खींच! दुश्मन की डोर मक्खन की तरह कट गई!' }
  ],
  playerLoot: [
    { speaker: 'दोस्त', text: 'लपक ली भाई! कटी पतंग अपनी छत पर आ गई!' },
    { speaker: 'मोहल्ला', text: 'वाह उस्ताद! माल अंदर, पचास अंक पक्के!' },
    { speaker: 'बच्चे', text: 'ये रही पतंग! लूट ली, लूट ली!' }
  ],
  playerCutLost: [
    { speaker: 'उस्ताद', text: 'अरे यार! ढील देनी थी, ज़्यादा खींचने में कट गई!' },
    { speaker: 'दोस्त', text: 'ओह तेरी! डोर कट गई, जल्दी दूसरी पतंग उड़ा!' },
    { speaker: 'दुश्मन', text: 'हाहा! बच के रहना, मेरा मांझा बहुत तेज़ है!' }
  ],
  highTension: [
    { speaker: 'उस्ताद', text: 'डोर टूटने वाली है! थोड़ा ढील दे भाई!' },
    { speaker: 'चेतावनी', text: 'तनाव बहुत ज़्यादा है! ढील दो वरना पतंग कट जाएगी!' }
  ],
  aiTaunts: [
    'आजा पेंच लड़ा ले!',
    'आज तेरी पतंग नहीं बचेगी!',
    'मेरे मांझे से बच के!',
    'खींच के दिखा उस्ताद!',
    'ऊपर आ जा, देखते हैं!',
    'ये छत मेरी है भाई!'
  ],
  gameOver: [
    'सारी पतंगें कट गईं! कोई बात नहीं, कल फिर पेंच लड़ाएंगे!',
    'खेल खत्म! आज मोहल्ले में अच्छा मुकाबला हुआ!',
    'चरखी खाली हो गई भाई, नई पतंगें लेकर फिर आओ!'
  ]
};

window.HindiAudio = new HindiAudioEngine();
window.HINDI_DIALOGUES = HINDI_DIALOGUES;
