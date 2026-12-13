/* そうたろうの九九クエスト - 応援バンド（Web Audio APIで生成するオリジナル曲）
   正解するほど楽器が増える: メロディ→ベース→手拍子→ブラス→シンバル */
(function (global) {
  "use strict";

  /* 場面ごとの曲。chords: 1小節ごとのコード（root=ベース音MIDI, tones=構成音）
     melody: [ステップ(16分音符,0-15), MIDI, 長さステップ] の配列を4小節分 */
  var SCENES = {
    home: { bpm: 105, wave: "triangle",
      chords: [[48,[60,64,67]],[45,[57,60,64]],[41,[57,60,65]],[43,[59,62,67]]],
      melody: [
        [[0,72,2],[2,76,2],[4,79,2],[6,76,2],[8,81,2],[10,79,2],[12,76,4]],
        [[0,76,2],[2,81,2],[4,84,2],[6,81,2],[8,79,2],[10,76,2],[12,72,4]],
        [[0,77,2],[2,81,2],[4,84,2],[6,81,2],[8,77,2],[10,74,2],[12,77,4]],
        [[0,79,2],[2,74,2],[4,79,2],[6,83,2],[8,79,2],[10,74,2],[12,71,4]] ] },
    shokyu: { bpm: 115, wave: "square",
      chords: [[48,[60,64,67]],[43,[59,62,67]],[45,[57,60,64]],[41,[57,60,65]]],
      melody: [
        [[0,72,1],[2,76,1],[4,79,1],[6,76,1],[8,72,1],[10,76,1],[12,79,3]],
        [[0,74,1],[2,79,1],[4,83,1],[6,79,1],[8,74,1],[10,79,1],[12,74,3]],
        [[0,76,1],[2,81,1],[4,76,1],[6,72,1],[8,69,1],[10,72,1],[12,76,3]],
        [[0,77,1],[2,81,1],[4,77,1],[6,72,1],[8,77,1],[10,81,1],[12,84,3]] ] },
    chukyu: { bpm: 132, wave: "square",
      chords: [[45,[57,60,64]],[41,[57,60,65]],[48,[60,64,67]],[43,[59,62,67]]],
      melody: [
        [[0,69,1],[2,72,1],[4,76,1],[6,72,1],[8,81,1],[10,76,1],[12,72,3]],
        [[0,77,1],[2,76,1],[4,74,1],[6,72,1],[8,74,1],[10,77,1],[12,81,3]],
        [[0,79,1],[2,76,1],[4,72,1],[6,76,1],[8,79,1],[10,84,1],[12,79,3]],
        [[0,83,1],[2,79,1],[4,74,1],[6,79,1],[8,83,1],[10,86,1],[12,83,3]] ] },
    jokyu: { bpm: 150, wave: "sawtooth",
      chords: [[48,[60,64,67]],[46,[58,62,65]],[44,[56,60,63]],[43,[59,62,67]]],
      melody: [
        [[0,72,1],[2,79,1],[4,76,1],[6,79,1],[8,84,1],[10,79,1],[12,76,3]],
        [[0,74,1],[2,77,1],[4,82,1],[6,77,1],[8,74,1],[10,77,1],[12,82,3]],
        [[0,75,1],[2,79,1],[4,84,1],[6,79,1],[8,75,1],[10,72,1],[12,75,3]],
        [[0,83,1],[2,79,1],[4,74,1],[6,79,1],[8,86,1],[10,83,1],[12,79,3]] ] },
    shinkyu: { bpm: 168, wave: "sawtooth",
      chords: [[45,[57,60,64]],[44,[56,59,63]],[41,[53,57,60]],[40,[52,56,59]]],
      melody: [
        [[0,81,1],[2,76,1],[4,72,1],[6,76,1],[8,81,1],[10,84,1],[12,81,3]],
        [[0,80,1],[2,75,1],[4,71,1],[6,75,1],[8,80,1],[10,83,1],[12,80,3]],
        [[0,77,1],[2,72,1],[4,69,1],[6,72,1],[8,77,1],[10,81,1],[12,77,3]],
        [[0,76,1],[2,71,1],[4,68,1],[6,71,1],[8,76,1],[10,80,1],[12,84,3]] ] },
    review: { bpm: 90, wave: "triangle",
      chords: [[41,[57,60,65]],[48,[60,64,67]],[45,[57,60,64]],[43,[59,62,67]]],
      melody: [
        [[0,77,3],[4,76,3],[8,72,3],[12,74,3]],
        [[0,76,3],[4,79,3],[8,76,3],[12,72,3]],
        [[0,76,3],[4,81,3],[8,76,3],[12,72,3]],
        [[0,74,3],[4,79,3],[8,74,3],[12,71,3]] ] },
    encourage: { bpm: 100, wave: "triangle",
      chords: [[48,[60,64,67]],[41,[57,60,65]],[45,[57,60,64]],[43,[59,62,67]]],
      melody: [
        [[0,72,2],[4,76,2],[8,79,2],[12,76,3]],
        [[0,77,2],[4,81,2],[8,77,2],[12,74,3]],
        [[0,76,2],[4,81,2],[8,84,2],[12,81,3]],
        [[0,79,2],[4,74,2],[8,79,2],[12,76,3]] ] }
  };

  function Band() {
    this.ctx = null;
    this.bgmOn = true;
    this.sfxOn = true;
    this.scene = null;
    this.timer = null;
    this.step = 0;          // 通算ステップ
    this.nextTime = 0;
    this.layers = { bass: false, clap: false, brass: false, cymbal: false };
    this.pendingLayers = null;
    this.strongDrums = false;
    this.sources = [];
    this.ducked = false;
  }

  Band.prototype.ensure = function () {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume().catch(function(){}); return true; }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.bgmGain = this.ctx.createGain(); this.bgmGain.gain.value = 0.5;
      this.sfxGain = this.ctx.createGain(); this.sfxGain.gain.value = 0.9;
      this.bgmGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      // ノイズバッファ（ドラム・手拍子用）
      var len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      var d = this.noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  };

  Band.prototype.setEnabled = function (bgmOn, sfxOn) {
    this.bgmOn = bgmOn; this.sfxOn = sfxOn;
    if (!bgmOn) this.stopLoop();
  };

  Band.prototype.duck = function (on) {
    this.ducked = on;
    if (this.ctx && this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(on ? 0.12 : 0.5, this.ctx.currentTime, 0.1);
    }
  };

  function freq(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  Band.prototype.tone = function (time, midi, dur, vol, wave, dest) {
    if (!this.ctx) return;
    var o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = wave; o.frequency.value = freq(midi);
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    o.connect(g); g.connect(dest || this.bgmGain);
    o.start(time); o.stop(time + dur + 0.05);
    this.sources.push(o);
  };

  Band.prototype.noise = function (time, dur, vol, filterFreq, type, dest) {
    if (!this.ctx) return;
    var src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    src.loop = true;
    var f = this.ctx.createBiquadFilter(); f.type = type || "highpass";
    f.frequency.value = filterFreq;
    var g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(f); f.connect(g); g.connect(dest || this.bgmGain);
    src.start(time); src.stop(time + dur + 0.05);
    this.sources.push(src);
  };

  Band.prototype.kick = function (time, vol) {
    if (!this.ctx) return;
    var o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(150, time);
    o.frequency.exponentialRampToValueAtTime(45, time + 0.12);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    o.connect(g); g.connect(this.bgmGain);
    o.start(time); o.stop(time + 0.2);
    this.sources.push(o);
  };

  /* 場面の曲を開始（同じ場面なら継続）。layersReset=trueで楽器をリセット */
  Band.prototype.playScene = function (sceneName, layersReset) {
    if (!this.ensure()) return;
    if (layersReset) {
      this.layers = { bass: false, clap: false, brass: false, cymbal: false };
      this.pendingLayers = null;
      this.strongDrums = false;
    }
    if (!this.bgmOn) { this.scene = sceneName; return; }
    if (this.scene === sceneName && this.timer) return;
    this.stopLoop();
    this.scene = sceneName;
    this.step = 0;
    this.fillIn = true;
    this.nextTime = this.ctx.currentTime + 0.06;
    var self = this;
    this.timer = setInterval(function () { self.schedule(); }, 25);
    this.schedule();
  };

  Band.prototype.stopLoop = function () {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    this.sources.forEach(function (s) { try { s.stop(); } catch (e) {} });
    this.sources = [];
  };

  Band.prototype.stopAll = function () {
    this.stopLoop();
    this.scene = null;
  };

  /* コンボに応じて楽器を追加（次の小節頭から） */
  Band.prototype.setCombo = function (combo) {
    var next = {
      bass: this.layers.bass || combo >= 1,
      clap: this.layers.clap || combo >= 3,
      brass: this.layers.brass || combo >= 5,
      cymbal: this.layers.cymbal || combo >= 8
    };
    this.pendingLayers = next;
  };

  Band.prototype.schedule = function () {
    if (!this.ctx || !this.scene) return;
    var scene = SCENES[this.scene];
    if (!scene) return;
    var stepDur = 60 / scene.bpm / 4; // 16分音符
    while (this.nextTime < this.ctx.currentTime + 0.14) {
      this.playStep(scene, this.step, this.nextTime, stepDur);
      this.nextTime += stepDur;
      this.step++;
    }
    if (this.sources.length > 400) this.sources.splice(0, 200);
  };

  Band.prototype.playStep = function (scene, step, time, stepDur) {
    var bar = Math.floor(step / 16) % 4;
    var s = step % 16;
    var chord = scene.chords[bar];
    var root = chord[0], tones = chord[1];

    if (s === 0 && this.pendingLayers) {
      this.layers = this.pendingLayers;
      this.pendingLayers = null;
    }

    if (this.fillIn && step < 16) {
      // ドラムフィルイン: だんだん速いタム
      if (s % 2 === 0 || s >= 12) {
        this.tone(time, 55 - Math.floor(s / 4) * 3, 0.14, 0.22, "sine");
      }
      if (s === 14 || s === 15) this.noise(time, 0.08, 0.10, 1800);
      return;
    }
    this.fillIn = false;

    // ドラム（基本）
    if (s === 0 || s === 8) this.kick(time, this.strongDrums ? 0.5 : 0.34);
    if (this.strongDrums && (s === 4 || s === 12)) this.kick(time, 0.3);
    if (s === 4 || s === 12) this.noise(time, 0.09, 0.13, 1600);           // スネア
    if (s % 2 === 0) this.noise(time, 0.03, 0.045, 7000);                  // ハイハット
    if (this.layers.cymbal && s === 0) this.noise(time, 0.5, 0.10, 6000);  // シンバル
    if (this.layers.cymbal && s % 4 === 2) this.noise(time, 0.05, 0.08, 3000); // 応援リズム
    if (this.layers.clap && (s === 4 || s === 12)) {
      this.noise(time, 0.07, 0.16, 1200, "bandpass");
      this.noise(time + 0.03, 0.07, 0.12, 1200, "bandpass");
    }

    // ベース
    if (this.layers.bass) {
      if (s === 0) this.tone(time, root, stepDur * 3.5, 0.30, "triangle");
      if (s === 8) this.tone(time, root + 7, stepDur * 3.5, 0.24, "triangle");
      if (s === 4 || s === 12) this.tone(time, root + 12, stepDur * 1.8, 0.15, "triangle");
    }

    // ブラス（コードのスタブ）
    if (this.layers.brass && (s === 0 || s === 6 || s === 8)) {
      var self = this;
      tones.forEach(function (t) {
        self.tone(time, t, stepDur * (s === 6 ? 1.6 : 2.6), 0.055, "sawtooth");
      });
    }

    // メロディ
    var notes = scene.melody[bar];
    for (var i = 0; i < notes.length; i++) {
      if (notes[i][0] === s) {
        this.tone(time, notes[i][1], stepDur * notes[i][2] * 0.95, 0.16, scene.wave);
        this.tone(time, notes[i][1] - 12, stepDur * notes[i][2] * 0.95, 0.05, "triangle");
      }
    }
  };

  /* ---------- 効果音 ---------- */
  Band.prototype.sfxCoin = function () {
    if (!this.sfxOn || !this.ensure()) return;
    var t = this.ctx.currentTime;
    this.tone(t, 88, 0.09, 0.14, "square", this.sfxGain);
    this.tone(t + 0.08, 93, 0.22, 0.14, "square", this.sfxGain);
  };
  Band.prototype.sfxWrong = function () {
    if (!this.sfxOn || !this.ensure()) return;
    var t = this.ctx.currentTime;
    this.tone(t, 57, 0.18, 0.10, "triangle", this.sfxGain);
    this.tone(t + 0.14, 53, 0.26, 0.10, "triangle", this.sfxGain);
  };
  Band.prototype.sfxDiamond = function () {
    if (!this.sfxOn || !this.ensure()) return;
    var t = this.ctx.currentTime, self = this;
    [84, 88, 91, 96].forEach(function (m, i) {
      self.tone(t + i * 0.07, m, 0.18, 0.11, "sine", self.sfxGain);
    });
  };
  Band.prototype.sfxChest = function () {
    if (!this.sfxOn || !this.ensure()) return;
    var t = this.ctx.currentTime;
    this.noise(t, 0.25, 0.10, 500, "lowpass", this.sfxGain);
    this.tone(t + 0.18, 72, 0.3, 0.12, "triangle", this.sfxGain);
    this.tone(t + 0.30, 76, 0.3, 0.12, "triangle", this.sfxGain);
    this.tone(t + 0.42, 79, 0.45, 0.12, "triangle", this.sfxGain);
  };
  Band.prototype.countdownTick = function (last) {
    if (!this.sfxOn || !this.ensure()) return;
    var t = this.ctx.currentTime;
    this.tone(t, last ? 93 : 81, last ? 0.3 : 0.09, 0.10, "square", this.sfxGain);
  };

  /* ドラムロール→ファンファーレ（合格時） */
  Band.prototype.fanfare = function (grand) {
    this.stopLoop();
    if (!this.ensure()) return;
    var t = this.ctx.currentTime + 0.05, self = this;
    if (this.sfxOn || this.bgmOn) {
      for (var i = 0; i < 22; i++) {
        this.noise(t + i * i * 0.0016, 0.05, 0.05 + i * 0.004, 1800);
      }
    }
    var start = t + 0.85;
    var chords = [[72,76,79],[72,76,79],[74,77,81],[76,79,84]];
    chords.forEach(function (ch, ci) {
      var ct = start + ci * 0.34;
      ch.forEach(function (m) { self.tone(ct, m, ci === 3 ? 1.1 : 0.32, 0.10, "sawtooth"); });
      self.kick(ct, 0.4);
      self.noise(ct, 0.3, 0.08, 6000);
    });
    if (grand) {
      [84, 88, 91, 96].forEach(function (m, i) {
        self.tone(start + 1.4 + i * 0.12, m, 0.5, 0.10, "square");
      });
    }
  };

  /* 花火（神級） */
  Band.prototype.firework = function () {
    if (!this.sfxOn || !this.ensure()) return;
    var t = this.ctx.currentTime;
    this.noise(t, 0.5, 0.16, 300, "lowpass", this.sfxGain);
    this.noise(t + 0.05, 0.7, 0.07, 5000, "highpass", this.sfxGain);
  };

  global.KukuBand = Band;
})(typeof window !== "undefined" ? window : globalThis);
