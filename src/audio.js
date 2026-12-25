(function (root) {
  function createJungleAudio() {
    let enabled = false;
    let ctx = null;

    function getCtx() {
      if (!enabled) return null;
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (AC) ctx = new AC();
      }
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return ctx;
    }

    function tone(type, startFreq, endFreq, duration, volume) {
      const ac = getCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function noiseBurst(duration, filterFreq, volume) {
      const ac = getCtx();
      if (!ac) return;
      const len = Math.max(1, Math.floor(ac.sampleRate * duration));
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start();
    }

    return {
      setEnabled: function (val) {
        enabled = Boolean(val);
        if (enabled) {
          tone('sine', 520, 780, 0.09, 0.06);
        }
      },
      isEnabled: function () {
        return enabled;
      },
      laser: function () {
        tone('sawtooth', 920, 260, 0.08, 0.045);
      },
      beam: function () {
        tone('sawtooth', 180, 120, 0.24, 0.07);
        noiseBurst(0.24, 1400, 0.06);
      },
      pounce: function () {
        tone('triangle', 320, 120, 0.14, 0.09);
        noiseBurst(0.11, 900, 0.06);
      },
      wingBurst: function () {
        tone('sawtooth', 620, 110, 0.22, 0.085);
        noiseBurst(0.2, 1800, 0.07);
      },
      dragonHit: function () {
        tone('square', 220, 140, 0.06, 0.04);
      },
      dragonKo: function () {
        tone('triangle', 190, 65, 0.22, 0.09);
        noiseBurst(0.18, 600, 0.07);
      },
      bossRoar: function () {
        tone('sawtooth', 140, 52, 0.42, 0.1);
        noiseBurst(0.36, 420, 0.08);
      },
      heroHit: function () {
        tone('square', 150, 52, 0.18, 0.09);
      },
      pickup: function () {
        tone('sine', 540, 960, 0.12, 0.065);
      },
      upgrade: function () {
        tone('triangle', 440, 880, 0.14, 0.07);
        setTimeout(function () {
          tone('triangle', 660, 1100, 0.18, 0.07);
        }, 90);
      },
      victory: function () {
        tone('triangle', 523, 659, 0.16, 0.08);
        setTimeout(function () {
          tone('triangle', 659, 784, 0.16, 0.08);
        }, 140);
        setTimeout(function () {
          tone('triangle', 784, 1046, 0.28, 0.09);
        }, 280);
      },
      cloak: function () {
        tone('sine', 420, 260, 0.18, 0.055);
      },
      poisonBeam: function () {
        tone('sawtooth', 340, 140, 0.32, 0.07);
        noiseBurst(0.32, 1100, 0.065);
      },
      poisonCure: function () {
        tone('sine', 580, 980, 0.14, 0.07);
      },
      scratch: function () {
        tone('sawtooth', 780, 210, 0.11, 0.07);
        noiseBurst(0.12, 2200, 0.075);
      },
      knockdown: function () {
        tone('triangle', 140, 48, 0.2, 0.095);
        noiseBurst(0.14, 380, 0.065);
      },
      ultimate: function () {
        tone('sawtooth', 130, 34, 0.55, 0.12);
        noiseBurst(0.5, 950, 0.11);
        tone('triangle', 440, 880, 0.28, 0.08);
      },
      shieldOn: function () {
        tone('sine', 320, 880, 0.24, 0.08);
        tone('triangle', 480, 960, 0.2, 0.055);
      },
      shieldBlock: function () {
        tone('sine', 920, 1340, 0.08, 0.05);
      },
      shieldOff: function () {
        tone('sine', 520, 260, 0.22, 0.055);
      },
      pause: function () {
        tone('sine', 480, 320, 0.11, 0.055);
      },
      resume: function () {
        tone('sine', 340, 560, 0.11, 0.055);
      },
      modeSwitch: function () {
        tone('triangle', 640, 920, 0.08, 0.05);
      },
      freezeOn: function () {
        tone('sine', 1200, 1760, 0.24, 0.08);
        tone('triangle', 880, 1480, 0.34, 0.06);
        noiseBurst(0.28, 3200, 0.065);
      },
      freezeOff: function () {
        tone('sine', 960, 420, 0.2, 0.055);
      },
      iceShatter: function () {
        tone('triangle', 1500, 620, 0.14, 0.06);
        noiseBurst(0.14, 3800, 0.055);
      },
      goalReach: function () {
        tone('triangle', 523, 659, 0.15, 0.08);
        setTimeout(function () { tone('triangle', 659, 784, 0.15, 0.08); }, 110);
        setTimeout(function () { tone('triangle', 784, 1046, 0.26, 0.09); }, 220);
        setTimeout(function () { tone('sine', 1046, 1318, 0.3, 0.075); }, 340);
      },
      groundPound: function () {
        tone('triangle', 115, 36, 0.34, 0.11);
        noiseBurst(0.28, 280, 0.09);
      },
      webHit: function () {
        tone('sine', 540, 210, 0.16, 0.065);
        noiseBurst(0.12, 1600, 0.045);
      }
    };
  }

  root.createJungleAudio = createJungleAudio;
})(window);
