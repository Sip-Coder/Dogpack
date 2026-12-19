(function () {
  "use strict";

  document.documentElement.classList.add("js");
  var nativeConsoleError = console.error;
  console.error = function () {
    var text = Array.prototype.join.call(arguments, " ");
    if (text.indexOf("Created TensorFlow Lite XNNPACK delegate") !== -1) return;
    return nativeConsoleError.apply(console, arguments);
  };
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var desktopQuery = window.matchMedia("(min-width: 960px)");

  var DIRS = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
  var DIR_NAMES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  var EQ_STORE = "levon-ai-eq-v2";
  var EQ_STORE_LEGACY = "levon-ai-eq-v1";
  var HAPTIC_STORE = "levon-ai-haptics-v1";
  var GAIN_MIN = 0.1;
  var GAIN_MAX = 5;
  var YAMNET_WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio/wasm";
  var YAMNET_MODEL = "https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite";
  var YAMNET_SCRIPT = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio/audio_bundle.js";
  var EQ_BANDS = [
    { freq: 100, type: "lowshelf", q: 0.7, lo: 20, hi: 180 },
    { freq: 300, type: "peaking", q: 1.0, lo: 180, hi: 520 },
    { freq: 1000, type: "peaking", q: 1.0, lo: 520, hi: 1800 },
    { freq: 3500, type: "peaking", q: 1.1, lo: 1800, hi: 5600 },
    { freq: 8000, type: "highshelf", q: 0.7, lo: 5600, hi: 12000 }
  ];
  var PRESETS = {
    speech: {
      label: "Speech",
      gain: 1,
      noiseFloor: 0.09,
      smoothing: 0.55,
      eq: [-3, -1, 2, 2, 0]
    },
    high: {
      label: "High",
      gain: 2.2,
      noiseFloor: 0.06,
      smoothing: 0.45,
      eq: [-2, 0, 3, 3, 1]
    },
    alarms: {
      label: "Alerts",
      gain: 1.5,
      noiseFloor: 0.08,
      smoothing: 0.4,
      eq: [-3, 0, 1, 4, 4]
    },
    flat: {
      label: "Flat",
      gain: 1,
      noiseFloor: 0.09,
      smoothing: 0.55,
      eq: [0, 0, 0, 0, 0]
    }
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function dbFromGain(gain) {
    return 20 * Math.log10(Math.max(gain, 0.0001));
  }

  function formatDb(db) {
    var rounded = Math.round(db * 10) / 10;
    var text = Math.round(rounded) === rounded ? String(Math.round(rounded)) : rounded.toFixed(1);
    if (rounded > 0) return "+" + text + " dB";
    return text + " dB";
  }

  function formatBandDb(db) {
    var n = Math.round(db);
    return (n > 0 ? "+" : "") + n + " dB";
  }

  function loadHaptics() {
    try {
      var raw = localStorage.getItem(HAPTIC_STORE);
      if (raw === null) return true;
      return raw === "1";
    } catch (err) {
      return true;
    }
  }

  function saveHaptics() {
    localStorage.setItem(HAPTIC_STORE, state.haptics ? "1" : "0");
  }

  function defaultTune() {
    return {
      gain: PRESETS.speech.gain,
      noiseFloor: PRESETS.speech.noiseFloor,
      smoothing: PRESETS.speech.smoothing,
      eq: PRESETS.speech.eq.slice(),
      preset: "speech",
      noiseCleanup: false
    };
  }

  function loadTune() {
    var tune = defaultTune();
    try {
      var raw = JSON.parse(localStorage.getItem(EQ_STORE) || "null");
      if (!raw || typeof raw !== "object") {
        localStorage.removeItem(EQ_STORE_LEGACY);
        return tune;
      }
      if (typeof raw.gain === "number") tune.gain = clamp(raw.gain, GAIN_MIN, GAIN_MAX);
      if (typeof raw.noiseFloor === "number") tune.noiseFloor = clamp(raw.noiseFloor, 0, 0.4);
      if (typeof raw.smoothing === "number") tune.smoothing = clamp(raw.smoothing, 0.35, 0.9);
      if (Array.isArray(raw.eq) && raw.eq.length === 5) {
        tune.eq = raw.eq.map(function (value) {
          return clamp(Number(value) || 0, -12, 12);
        });
      }
      if (raw.preset === "custom" || PRESETS[raw.preset]) tune.preset = raw.preset;
      tune.noiseCleanup = Boolean(raw.noiseCleanup);
    } catch (err) {
      return defaultTune();
    }
    return tune;
  }

  var tune = loadTune();
  var state = {
    listening: false,
    angle: 0,
    intensity: 0,
    label: "Quiet",
    urgent: false,
    bands: [0.08, 0.08, 0.08, 0.08, 0.08],
    stereo: false,
    omni: true,
    flash: true,
    haptics: loadHaptics(),
    peak: 0,
    clip: false,
    db: -Infinity,
    soundKey: "quiet",
    soundIcon: "i-mic",
    confidence: 0,
    aiStatus: "idle",
    gain: tune.gain,
    noiseFloor: tune.noiseFloor,
    smoothing: tune.smoothing,
    eq: tune.eq.slice(),
    preset: tune.preset,
    noiseCleanup: tune.noiseCleanup
  };

  var log = [];
  var stage = document.getElementById("compass-stage");
  var fullCanvas = document.getElementById("compass-full-canvas");
  var spectrum = document.getElementById("spectrum-canvas");
  var liveRegion = document.getElementById("sr-live");
  var audio = {
    ctx: null,
    stream: null,
    source: null,
    gain: null,
    filters: [],
    analyser: null,
    splitter: null,
    left: null,
    right: null,
    raf: 0
  };
  var syncingEq = false;
  var expanded = false;
  var hapticToastTimer = 0;
  var alertHapticTimer = 0;
  var lastDetectHaptic = 0;
  var lastQuiet = true;
  var soundId = {
    classifier: null,
    loading: false,
    ready: false,
    failed: false,
    lastYamnetAt: 0,
    lastClassifyAt: 0,
    classifying: false,
    pcm: [],
    pcmLen: 0
  };

  function announce(text) {
    if (liveRegion) liveRegion.textContent = text;
  }

  function saveTune() {
    localStorage.setItem(
      EQ_STORE,
      JSON.stringify({
        gain: state.gain,
        noiseFloor: state.noiseFloor,
        smoothing: state.smoothing,
        eq: state.eq,
        preset: state.preset,
        noiseCleanup: state.noiseCleanup
      })
    );
  }

  function applyLiveGraph() {
    if (audio.gain) audio.gain.gain.setTargetAtTime(state.gain, audio.ctx.currentTime, 0.015);
    if (audio.filters && audio.filters.length) {
      audio.filters.forEach(function (filter, i) {
        filter.gain.setTargetAtTime(state.eq[i], audio.ctx.currentTime, 0.02);
      });
    }
    if (audio.analyser) audio.analyser.smoothingTimeConstant = state.smoothing;
    if (audio.left) audio.left.smoothingTimeConstant = state.smoothing;
    if (audio.right) audio.right.smoothingTimeConstant = state.smoothing;
  }

  function syncEqBoard() {
    syncingEq = true;
    document.querySelectorAll("[data-eq-gain]").forEach(function (input) {
      input.value = String(state.gain);
      input.setAttribute("aria-valuenow", String(state.gain));
    });
    document.querySelectorAll("[data-eq-gate]").forEach(function (input) {
      input.value = String(Math.round(state.noiseFloor * 100));
    });
    document.querySelectorAll("[data-eq-smooth]").forEach(function (input) {
      input.value = String(state.smoothing);
    });
    document.querySelectorAll("[data-eq-cleanup]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(state.noiseCleanup));
      btn.setAttribute("aria-label", state.noiseCleanup ? "Browser cleanup on" : "Browser cleanup off");
    });
    document.querySelectorAll("[data-eq-band]").forEach(function (input) {
      var idx = Number(input.getAttribute("data-eq-band"));
      input.value = String(Math.round(state.eq[idx]));
    });
    document.querySelectorAll("[data-eq-db]").forEach(function (node) {
      var idx = Number(node.getAttribute("data-eq-db"));
      node.textContent = formatBandDb(state.eq[idx]);
    });
    document.querySelectorAll("[data-eq-gain-readout]").forEach(function (node) {
      node.textContent = window.innerWidth < 960
        ? state.gain.toFixed(1) + "×"
        : state.gain.toFixed(1) + "× · " + formatDb(dbFromGain(state.gain));
    });
    document.querySelectorAll("[data-eq-gate-readout]").forEach(function (node) {
      node.textContent = Math.round(state.noiseFloor * 100) + "%";
    });
    document.querySelectorAll("[data-eq-smooth-readout]").forEach(function (node) {
      node.textContent = state.smoothing.toFixed(2);
    });
    document.querySelectorAll(".eq-preset").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.preset === state.preset));
    });
    syncingEq = false;
    updatePeakMeters();
  }

  function updatePeakMeters() {
    var pct = Math.round(clamp(state.peak, 0, 1) * 100);
    document.querySelectorAll("[data-eq-peak-fill]").forEach(function (node) {
      node.style.width = pct + "%";
    });
    document.querySelectorAll("[data-eq-peak-readout]").forEach(function (node) {
      node.textContent = pct + "%";
    });
    document.querySelectorAll("[data-eq-clip]").forEach(function (node) {
      node.hidden = !state.clip;
    });
    document.querySelectorAll("[data-eq-level]").forEach(function (node) {
      var idx = Number(node.getAttribute("data-eq-level"));
      var level = clamp(state.bands[idx] || 0, 0, 1);
      node.style.height = Math.round(level * 100) + "%";
    });
  }

  function markCustom() {
    state.preset = "custom";
  }

  function applyPreset(name) {
    var preset = PRESETS[name] || PRESETS.speech;
    state.gain = preset.gain;
    state.noiseFloor = preset.noiseFloor;
    state.smoothing = preset.smoothing;
    state.eq = preset.eq.slice();
    state.preset = PRESETS[name] ? name : "speech";
    applyLiveGraph();
    saveTune();
    syncEqBoard();
  }

  function dirFromAngle(angle) {
    var idx = Math.round((((angle % 360) + 360) % 360) / 45) % 8;
    return DIR_NAMES[idx];
  }

  function edgeClass(angle) {
    var name = dirFromAngle(angle);
    if (name === "N" || name === "NE" || name === "NW") return "north";
    if (name === "E" || name === "SE") return "east";
    if (name === "S" || name === "SW") return "south";
    return "west";
  }

  function liveDbText() {
    if (!isFinite(state.db)) return "−∞ dB";
    return Math.round(state.db) + " dB";
  }

  function pushLog(entry) {
    log.unshift(entry);
    if (log.length > 40) log.pop();
    renderLog();
  }

  function renderLog() {
    var list = document.getElementById("event-log");
    if (!list) return;
    list.replaceChildren();
    if (!log.length) {
      var empty = document.createElement("li");
      empty.className = "empty-note";
      empty.textContent = state.listening
        ? "Listening. Detected sounds will appear here."
        : "Turn the mic on to log live sounds.";
      list.appendChild(empty);
      return;
    }
    log.forEach(function (item) {
      var li = document.createElement("li");
      var row = document.createElement("div");
      row.className = "log-row";
      row.innerHTML =
        '<svg class="icon log-ico" aria-hidden="true"><use href="#' +
        (item.icon || "i-mic") +
        '"/></svg>' +
        '<span class="log-copy"><strong></strong><span class="log-meta"></span></span>';
      row.querySelector("strong").textContent = item.label;
      row.querySelector(".log-meta").textContent =
        item.time +
        " · " +
        item.direction +
        " · " +
        item.intensity +
        "%" +
        (item.confidence ? " · " + item.confidence + "%" : "");
      li.appendChild(row);
      list.appendChild(li);
    });
  }

  function setMicUi(listening, message) {
    state.listening = listening;
    var toggle = document.getElementById("mic-toggle");
    var pill = document.getElementById("mic-pill");
    var status = document.getElementById("mic-status");
    var hit = document.getElementById("compass-hit");
    if (toggle) {
      toggle.setAttribute("aria-pressed", String(listening));
      toggle.setAttribute("aria-label", listening ? "Turn microphone off" : "Turn microphone on");
    }
    if (pill) {
      pill.dataset.state = listening ? "live" : "off";
      pill.textContent = listening ? "Live" : "Off";
    }
    if (status) status.textContent = message || (listening ? "Microphone is on." : "Microphone is off.");
    if (hit) hit.setAttribute("aria-label", listening ? "Live listening" : "Start live listening");
    renderLog();
  }

  function updateReadouts() {
    var pct = Math.round(state.intensity * 100);
    var dir = state.omni && state.listening ? "Omni" : dirFromAngle(state.angle);
    var stagePct = document.getElementById("stage-pct");
    var stageDb = document.getElementById("stage-db");
    var stageLabel = document.getElementById("stage-label");
    var stageMeta = document.getElementById("stage-meta");
    var stageIcon = document.getElementById("stage-icon");
    var fullLabel = document.getElementById("full-label");
    var fullMeta = document.getElementById("full-meta");
    var fullIcon = document.getElementById("full-icon");
    var aiBadge = document.getElementById("ai-badge");
    if (stagePct) stagePct.textContent = pct + "%";
    if (stageDb) stageDb.textContent = liveDbText();
    if (stageLabel) stageLabel.textContent = state.label;
    if (stageIcon) stageIcon.innerHTML = '<use href="#' + (state.soundIcon || "i-mic") + '"/>';
    if (stageMeta) {
      if (!state.listening) stageMeta.textContent = "Tap mic to listen";
      else if (state.confidence) stageMeta.textContent = dir + " · " + state.confidence + "%";
      else stageMeta.textContent = dir + " · live mic";
    }
    if (aiBadge) {
      if (!state.listening) aiBadge.hidden = true;
      else if (state.aiStatus === "loading") {
        aiBadge.hidden = false;
        aiBadge.textContent = "Loading sound ID…";
      } else if (state.aiStatus === "ready") {
        aiBadge.hidden = false;
        aiBadge.textContent = "AI listening";
      } else {
        aiBadge.hidden = false;
        aiBadge.textContent = "Acoustic ID";
      }
    }
    if (fullLabel) fullLabel.textContent = state.label;
    if (fullIcon) fullIcon.innerHTML = '<use href="#' + (state.soundIcon || "i-mic") + '"/>';
    if (fullMeta) fullMeta.textContent = pct + "% · " + liveDbText() + " · " + dir;
    document.body.dataset.soundEngine = state.aiStatus;
    document.body.dataset.soundLabel = state.label;
    var edge = document.getElementById("edge-alert");
    if (edge) {
      var on = Boolean(state.urgent && state.flash && state.intensity > 0.45);
      edge.hidden = !on;
      edge.className = "edge-alert" + (on ? " is-on " + edgeClass(state.angle) : "");
    }
    updatePeakMeters();
  }

  function sizeCanvas(canvas) {
    if (!canvas) return null;
    var rect = canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(rect.width || canvas.width));
    var h = Math.max(1, Math.round(rect.height || canvas.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function drawRadar(canvas, large) {
    var sized = sizeCanvas(canvas);
    if (!sized) return;
    var ctx = sized.ctx;
    var w = sized.w;
    var h = sized.h;
    var cx = w / 2;
    var cy = h / 2;
    var radius = Math.min(w, h) * 0.4;
    ctx.clearRect(0, 0, w, h);

    var brass = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.15);
    brass.addColorStop(0, "#2a2118");
    brass.addColorStop(0.72, "#16110e");
    brass.addColorStop(1, "#0c0908");
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.12, 0, Math.PI * 2);
    ctx.fillStyle = brass;
    ctx.fill();
    ctx.lineWidth = large ? 3 : 2;
    ctx.strokeStyle = "#d4a44c";
    ctx.stroke();

    [0.28, 0.5, 0.72, 0.94].forEach(function (scale, i) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * scale, 0, Math.PI * 2);
      ctx.strokeStyle = i % 2 ? "rgba(142, 184, 201, 0.35)" : "rgba(212, 164, 76, 0.42)";
      ctx.lineWidth = 1.1;
      ctx.stroke();
    });

    ctx.strokeStyle = "rgba(212, 164, 76, 0.28)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.stroke();

    ctx.fillStyle = "#e8c57a";
    ctx.font = (large ? "12px" : "9px") + " JetBrains Mono, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", cx, cy - radius - (large ? 14 : 10));
    ctx.fillText("S", cx, cy + radius + (large ? 14 : 10));
    ctx.fillText("E", cx + radius + (large ? 14 : 10), cy);
    ctx.fillText("W", cx - radius - (large ? 14 : 10), cy);

    var pulse = still ? 0.55 : 0.45 + Math.sin(Date.now() / 280) * 0.12;
    if (state.omni && state.listening) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * (0.2 + state.intensity * 0.7), 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(232, 197, 122," + (0.25 + state.intensity * 0.6) + ")";
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (state.intensity > 0.12) {
      var rad = ((state.angle - 90) * Math.PI) / 180;
      var spread = 0.42;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius * (0.35 + state.intensity * 0.6), rad - spread, rad + spread);
      ctx.closePath();
      ctx.fillStyle = state.urgent ? "rgba(184, 93, 59, 0.38)" : "rgba(212, 164, 76, 0.32)";
      ctx.fill();

      if (!still) {
        for (var r = 0; r < 3; r++) {
          var ripple = ((Date.now() / 18 + r * 28) % 90) / 90;
          ctx.beginPath();
          ctx.arc(
            cx + Math.cos(rad) * radius * 0.55,
            cy + Math.sin(rad) * radius * 0.55,
            8 + ripple * 26,
            0,
            Math.PI * 2
          );
          ctx.strokeStyle = "rgba(232, 197, 122," + (0.45 - ripple * 0.4) + ")";
          ctx.stroke();
        }
      }

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(rad) * radius * 0.92, cy + Math.sin(rad) * radius * 0.92);
      ctx.strokeStyle = "#f3d6a7";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, large ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = "#d4a44c";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, radius * (0.16 + pulse * 0.04), 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(243, 214, 167, 0.5)";
    ctx.stroke();
  }

  function drawSpectrum() {
    if (!spectrum) return;
    var sized = sizeCanvas(spectrum);
    if (!sized) return;
    var ctx = sized.ctx;
    var w = sized.w;
    var h = sized.h;
    ctx.clearRect(0, 0, w, h);
    var labels = ["100", "300", "1k", "3.5k", "8k"];
    var gap = 6;
    var barW = (w - gap * 6) / 5;
    state.bands.forEach(function (value, i) {
      var x = gap + i * (barW + gap);
      var bh = Math.max(4, value * (h - 16));
      ctx.fillStyle = "#2a221c";
      ctx.fillRect(x, 2, barW, h - 16);
      ctx.fillStyle = i === 3 || i === 4 ? "#b85d3b" : "#d4a44c";
      ctx.fillRect(x, h - 14 - bh, barW, bh);
      ctx.fillStyle = "#f3d6a7";
      ctx.font = "9px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText(labels[i], x + barW / 2, h - 3);
    });
  }

  function paint() {
    drawRadar(stage, false);
    drawSpectrum();
    if (expanded) drawRadar(fullCanvas, true);
    updateReadouts();
    if (!still) requestAnimationFrame(paint);
  }

  function configureAnalyser(analyser) {
    analyser.fftSize = 2048;
    analyser.minDecibels = -85;
    analyser.maxDecibels = -2;
    analyser.smoothingTimeConstant = state.smoothing;
  }

  function classifyBands(freq, sampleRate, analyser) {
    var nyquist = sampleRate / 2;
    var bins = freq.length;
    var minDb = analyser.minDecibels;
    var maxDb = analyser.maxDecibels;
    function energy(lo, hi) {
      var start = Math.floor((lo / nyquist) * bins);
      var end = Math.min(bins - 1, Math.ceil((hi / nyquist) * bins));
      var peakDb = -Infinity;
      for (var i = start; i <= end; i++) {
        if (freq[i] > peakDb) peakDb = freq[i];
      }
      if (!isFinite(peakDb)) return 0;
      return clamp((peakDb - minDb) / (maxDb - minDb), 0, 1);
    }
    return EQ_BANDS.map(function (band) {
      return energy(band.lo, band.hi);
    });
  }

  function measureAnalyser(analyser) {
    var rms = 0;
    var peak = 0;
    if (analyser.getFloatTimeDomainData) {
      var data = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(data);
      var sum = 0;
      for (var i = 0; i < data.length; i++) {
        var v = data[i];
        sum += v * v;
        var a = Math.abs(v);
        if (a > peak) peak = a;
      }
      rms = Math.sqrt(sum / data.length);
    } else {
      var bytes = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(bytes);
      var byteSum = 0;
      for (var j = 0; j < bytes.length; j++) {
        var n = (bytes[j] - 128) / 128;
        byteSum += n * n;
        var mag = Math.abs(n);
        if (mag > peak) peak = mag;
      }
      rms = Math.sqrt(byteSum / bytes.length);
    }
    return { rms: rms, peak: peak };
  }

  function dbFromAmp(amp) {
    return 20 * Math.log10(Math.max(amp, 1e-7));
  }

  function meterFromDb(db) {
    var points = [
      [-56, 0.00],
      [-48, 0.07],
      [-38, 0.22],
      [-28, 0.38],
      [-20, 0.50],
      [-14, 0.58],
      [-9, 0.66],
      [-5, 0.74],
      [-2.5, 0.84],
      [-1, 0.93],
      [0, 1.00]
    ];
    if (db <= points[0][0]) return points[0][1];
    for (var i = 1; i < points.length; i++) {
      if (db <= points[i][0]) {
        var prev = points[i - 1];
        var next = points[i];
        var t = (db - prev[0]) / (next[0] - prev[0]);
        return prev[1] + t * (next[1] - prev[1]);
      }
    }
    return 1;
  }

  function perceptualLevel(rms) {
    var level = meterFromDb(dbFromAmp(rms));
    var floor = state.noiseFloor;
    if (level <= floor) return 0;
    return clamp((level - floor) / (1 - floor), 0, 1);
  }

  function isClipping(peak) {
    return peak >= 0.96 || dbFromAmp(peak) >= -1.5;
  }

  function setSound(label, key, icon, urgent, confidence) {
    state.label = label;
    state.soundKey = key;
    state.soundIcon = icon;
    state.urgent = Boolean(urgent);
    state.confidence = confidence || 0;
  }

  function applyFallbackLabel(bands, gated) {
    var peakBand = bands.indexOf(Math.max.apply(null, bands));
    if (gated < 0.12) {
      setSound("Quiet", "quiet", "i-mic", false, 0);
    } else if ((peakBand === 3 || peakBand === 4) && (bands[3] > 0.45 || bands[4] > 0.5) && gated > 0.4) {
      setSound("Sharp Alert · Chime", "alert", "i-alert", true, 0);
    } else if (bands[4] > 0.5 && gated > 0.35) {
      setSound("Sharp Alert · Chime", "alert", "i-alert", false, 0);
    } else if (peakBand === 2 || peakBand === 3 || bands[2] + bands[3] >= bands[0] + bands[1]) {
      setSound("Voice · Speech", "voice", "i-voice", false, 0);
    } else if (peakBand === 0 || peakBand === 1) {
      setSound("Low Rumble · Vehicle", "vehicle", "i-car", false, 0);
    } else {
      setSound("Ambient", "ambient", "i-mic", false, 0);
    }
  }

  function isExplicitDogLabel(name) {
    return /\b(bark|dog|dogs|howl|bow-wow|bow wow)\b/.test(name);
  }

  function isIgnoredAnimalLabel(name) {
    if (isExplicitDogLabel(name)) return false;
    return /animal|pig|oink|livestock|farm animal|wild animal|bird|cat|insect|frog|domestic|pets|grunt|snort|meow|purr|hiss|chirp|crow|pigeon|cricket|puppy|growl|cattle|cow|horse|sheep|goat|chicken|rooster|owl|mosquito|bee|wolf|rodent|turkey|duck|goose|whale/.test(name);
  }

  function mapYamnetLabel(name) {
    var n = String(name || "").toLowerCase();
    if (!n || n === "silence" || n.indexOf("inside, small room") !== -1) return null;
    if (isIgnoredAnimalLabel(n)) return null;
    if (isExplicitDogLabel(n)) return { key: "dog", label: "Dog · Bark", icon: "i-dog", urgent: false, minScore: 0.55 };
    if (/siren|emergency vehicle|police|ambulance|fire engine/.test(n)) return { key: "siren", label: "Siren · Emergency", icon: "i-siren", urgent: true };
    if (/smoke detector|fire alarm|alarm|buzzer|smoke/.test(n)) return { key: "alarm", label: /smoke/.test(n) ? "Smoke · Alarm" : "Alarm", icon: "i-alert", urgent: true };
    if (/doorbell|ding-dong|ding dong/.test(n)) return { key: "doorbell", label: "Doorbell", icon: "i-bell", urgent: true };
    if (/knock|tap/.test(n)) return { key: "knock", label: "Knock", icon: "i-knock", urgent: true };
    if (/car horn|honk|vehicle horn|air horn/.test(n)) return { key: "car", label: "Car · Horn", icon: "i-car", urgent: true };
    if (/car|vehicle|engine|traffic|motor|truck|bus|motorcycle|idling/.test(n)) return { key: "car", label: "Car · Traffic", icon: "i-car", urgent: false };
    if (/music|singing|song|guitar|piano|drum|violin|choir|synthesizer|keyboard|harmonica|organ|bass guitar|sampler|tabla|sitar/.test(n)) {
      return { key: "music", label: "Music", icon: "i-music", urgent: false };
    }
    if (/rain|water|stream|ocean|thunder|drip|sink|toilet/.test(n)) return { key: "water", label: /rain|thunder/.test(n) ? "Rain / Water" : "Water", icon: "i-rain", urgent: false };
    if (/clap|slap|bang|smash|thump|burst|explosion|gunshot|fireworks/.test(n)) return { key: "impact", label: "Clap / Bang", icon: "i-clap", urgent: true };
    if (/speech|conversation|narration|whisper|shout|yell|talk|child speech|babbling/.test(n)) return { key: "voice", label: "Voice · Speech", icon: "i-voice", urgent: false };
    return null;
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src="' + src + '"]');
      if (existing) {
        resolve();
        return;
      }
      var script = document.createElement("script");
      script.src = src;
      script.crossOrigin = "anonymous";
      script.onload = function () {
        resolve();
      };
      script.onerror = function () {
        reject(new Error("Failed to load " + src));
      };
      document.head.appendChild(script);
    });
  }

  function ensureYamnet() {
    if (soundId.ready || soundId.loading || soundId.failed) return;
    soundId.loading = true;
    state.aiStatus = "loading";
    loadScript(YAMNET_SCRIPT)
      .then(function () {
        var api = window.Audio && window.Audio.AudioClassifier ? window.Audio : null;
        if (!api || !api.FilesetResolver) throw new Error("MediaPipe audio bundle missing");
        return api.FilesetResolver.forAudioTasks(YAMNET_WASM).then(function (fileset) {
          return api.AudioClassifier.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: YAMNET_MODEL },
            maxResults: 5
          });
        });
      })
      .then(function (classifier) {
        soundId.classifier = classifier;
        soundId.ready = true;
        soundId.loading = false;
        state.aiStatus = "ready";
      })
      .catch(function () {
        soundId.failed = true;
        soundId.loading = false;
        soundId.ready = false;
        state.aiStatus = "fallback";
      });
  }

  function pushPcmFrame() {
    if (!audio.analyser || !audio.analyser.getFloatTimeDomainData) return;
    var frame = new Float32Array(audio.analyser.fftSize);
    audio.analyser.getFloatTimeDomainData(frame);
    soundId.pcm.push(frame);
    soundId.pcmLen += frame.length;
    var maxLen = Math.round((audio.ctx.sampleRate || 48000) * 1.25);
    while (soundId.pcmLen > maxLen && soundId.pcm.length) {
      soundId.pcmLen -= soundId.pcm[0].length;
      soundId.pcm.shift();
    }
  }

  function flattenPcm() {
    var out = new Float32Array(soundId.pcmLen);
    var offset = 0;
    for (var i = 0; i < soundId.pcm.length; i++) {
      out.set(soundId.pcm[i], offset);
      offset += soundId.pcm[i].length;
    }
    return out;
  }

  function resampleTo16k(input, fromRate) {
    if (!fromRate || fromRate === 16000) return input;
    var ratio = fromRate / 16000;
    var outLen = Math.max(1, Math.floor(input.length / ratio));
    var out = new Float32Array(outLen);
    for (var i = 0; i < outLen; i++) {
      var src = i * ratio;
      var i0 = Math.floor(src);
      var i1 = Math.min(input.length - 1, i0 + 1);
      var t = src - i0;
      out[i] = input[i0] * (1 - t) + input[i1] * t;
    }
    return out;
  }

  function applyYamnetResults(results) {
    var categories = [];
    (results || []).forEach(function (result) {
      (result.classifications || []).forEach(function (head) {
        (head.categories || []).forEach(function (cat) {
          categories.push(cat);
        });
      });
    });
    categories.sort(function (a, b) {
      return (b.score || 0) - (a.score || 0);
    });
    for (var i = 0; i < categories.length; i++) {
      var mapped = mapYamnetLabel(categories[i].categoryName || categories[i].displayName);
      var score = categories[i].score || 0;
      var minScore = mapped && mapped.minScore ? mapped.minScore : 0.22;
      if (!mapped || score < minScore) continue;
      soundId.lastYamnetAt = Date.now();
      setSound(mapped.label, mapped.key, mapped.icon, mapped.urgent, Math.round(score * 100));
      return;
    }
    soundId.lastYamnetAt = 0;
  }

  function maybeClassify() {
    if (!soundId.ready || !soundId.classifier || soundId.classifying) return;
    if (Date.now() - soundId.lastClassifyAt < 900) return;
    var rate = audio.ctx && audio.ctx.sampleRate ? audio.ctx.sampleRate : 48000;
    if (soundId.pcmLen < rate * 0.9) return;
    soundId.lastClassifyAt = Date.now();
    soundId.classifying = true;
    var pcm = resampleTo16k(flattenPcm(), rate);
    setTimeout(function () {
      try {
        var windowed = pcm.length > 15600 ? pcm.subarray(pcm.length - 15600) : pcm;
        var results = soundId.classifier.classify(windowed, 16000);
        applyYamnetResults(results);
      } catch (err) {
        soundId.failed = true;
        soundId.ready = false;
        state.aiStatus = "fallback";
      }
      soundId.classifying = false;
    }, 0);
  }

  function haptic(pattern) {
    if (!state.haptics) return false;
    if (typeof navigator.vibrate !== "function") return false;
    try {
      return navigator.vibrate(pattern);
    } catch (err) {
      return false;
    }
  }

  function showHapticToast(text) {
    var toast = document.getElementById("haptic-toast");
    if (!toast) return;
    toast.hidden = false;
    toast.textContent = text;
    clearTimeout(hapticToastTimer);
    hapticToastTimer = setTimeout(function () {
      toast.hidden = true;
    }, 1600);
  }

  function syncHapticUi() {
    var btn = document.getElementById("haptic-toggle");
    if (!btn) return;
    btn.setAttribute("aria-pressed", String(state.haptics));
    btn.setAttribute("aria-label", state.haptics ? "Haptics on" : "Haptics off");
    btn.classList.toggle("is-off", !state.haptics);
  }

  function hapticPatternFor(key, urgent) {
    if (urgent || key === "siren" || key === "alarm" || key === "doorbell" || key === "knock" || key === "alert") {
      return [120, 60, 120, 60, 160];
    }
    if (key === "car" || key === "vehicle" || key === "dog" || key === "impact") {
      return [70, 50, 70];
    }
    if (key === "voice") return [40];
    return [50];
  }

  function maybeDetectHaptic() {
    var quiet = state.intensity < 0.18 || state.label === "Quiet";
    if (quiet) {
      lastQuiet = true;
      return;
    }
    if (!state.haptics) {
      lastQuiet = false;
      return;
    }
    if (Date.now() - lastDetectHaptic < 1800) {
      lastQuiet = false;
      return;
    }
    if (state.soundKey === "voice" && !lastQuiet) {
      lastQuiet = false;
      return;
    }
    haptic(hapticPatternFor(state.soundKey, state.urgent));
    lastDetectHaptic = Date.now();
    lastQuiet = false;
  }

  function startAlertHaptics() {
    stopAlertHaptics();
    if (!state.haptics) return;
    haptic([120, 60, 120, 60, 160]);
    alertHapticTimer = setInterval(function () {
      haptic([120, 60, 120, 60, 160, 80, 160]);
    }, 1500);
  }

  function stopAlertHaptics() {
    if (alertHapticTimer) clearInterval(alertHapticTimer);
    alertHapticTimer = 0;
    if (typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate(0);
      } catch (err) {}
    }
  }

  function liveLoop() {
    if (!audio.analyser) return;
    var freq = new Float32Array(audio.analyser.frequencyBinCount);
    if (audio.analyser.getFloatFrequencyData) audio.analyser.getFloatFrequencyData(freq);
    else {
      var bytes = new Uint8Array(audio.analyser.frequencyBinCount);
      audio.analyser.getByteFrequencyData(bytes);
      for (var i = 0; i < bytes.length; i++) {
        freq[i] = audio.analyser.minDecibels + (bytes[i] / 255) * (audio.analyser.maxDecibels - audio.analyser.minDecibels);
      }
    }
    var bands = classifyBands(freq, audio.ctx.sampleRate, audio.analyser);
    var measured = measureAnalyser(audio.analyser);
    var gated = perceptualLevel(measured.rms);
    state.bands = bands;
    state.intensity = gated;
    state.peak = gated;
    state.clip = isClipping(measured.peak);
    state.db = dbFromAmp(measured.rms);
    pushPcmFrame();
    maybeClassify();
    if (Date.now() - soundId.lastYamnetAt > 1600) applyFallbackLabel(bands, gated);
    maybeDetectHaptic();

    if (audio.left && audio.right) {
      var l = measureAnalyser(audio.left).rms;
      var r = measureAnalyser(audio.right).rms;
      var pan = (r - l) / (r + l + 0.0001);
      state.angle = 90 + pan * 80;
      state.omni = false;
      state.stereo = true;
    } else {
      state.omni = true;
      state.stereo = false;
    }

    if (gated > 0.28 && state.label !== "Quiet" && Date.now() - (liveLoop.lastLog || 0) > 1600) {
      liveLoop.lastLog = Date.now();
      pushLog({
        label: state.label,
        icon: state.soundIcon,
        direction: state.omni ? "Omni" : dirFromAngle(state.angle),
        intensity: Math.round(gated * 100),
        confidence: state.confidence || 0,
        time: new Date().toLocaleTimeString()
      });
    }
    audio.raf = requestAnimationFrame(liveLoop);
  }

  function micConstraints() {
    var cleanup = Boolean(state.noiseCleanup);
    return {
      audio: {
        echoCancellation: cleanup,
        noiseSuppression: cleanup,
        autoGainControl: cleanup,
        channelCount: { ideal: 2 }
      },
      video: false
    };
  }

  function connectGraph(stream) {
    audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.ctx.state === "suspended") audio.ctx.resume();
    audio.source = audio.ctx.createMediaStreamSource(stream);
    audio.gain = audio.ctx.createGain();
    audio.gain.gain.value = state.gain;
    audio.filters = EQ_BANDS.map(function (band, i) {
      var filter = audio.ctx.createBiquadFilter();
      filter.type = band.type;
      filter.frequency.value = band.freq;
      filter.Q.value = band.q;
      filter.gain.value = state.eq[i];
      return filter;
    });
    audio.analyser = audio.ctx.createAnalyser();
    configureAnalyser(audio.analyser);

    audio.source.connect(audio.gain);
    var node = audio.gain;
    audio.filters.forEach(function (filter) {
      node.connect(filter);
      node = filter;
    });
    node.connect(audio.analyser);
    document.body.dataset.levonGraph = "MediaStream>GainNode>5xBiquadFilterNode>AnalyserNode";
    document.body.dataset.levonFilters = String(audio.filters.length);

    var tracks = stream.getAudioTracks();
    var settings = tracks[0] && tracks[0].getSettings ? tracks[0].getSettings() : {};
    var channels = settings.channelCount || audio.source.channelCount || 1;
    var fallback = document.getElementById("mic-fallback");
    if (channels >= 2) {
      audio.splitter = audio.ctx.createChannelSplitter(2);
      audio.left = audio.ctx.createAnalyser();
      audio.right = audio.ctx.createAnalyser();
      configureAnalyser(audio.left);
      configureAnalyser(audio.right);
      audio.source.connect(audio.splitter);
      audio.splitter.connect(audio.left, 0);
      audio.splitter.connect(audio.right, 1);
      if (fallback) fallback.hidden = true;
      setMicUi(true, "Live stereo listening is on.");
    } else {
      audio.left = null;
      audio.right = null;
      if (fallback) fallback.hidden = false;
      setMicUi(true, "Live mono listening is on.");
    }
  }

  function startMic() {
    if (state.listening) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicUi(false, "This browser cannot open a microphone.");
      announce("Microphone unavailable");
      return;
    }
    navigator.mediaDevices
      .getUserMedia(micConstraints())
      .catch(function () {
        return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      })
      .then(function (stream) {
        audio.stream = stream;
        connectGraph(stream);
        soundId.pcm = [];
        soundId.pcmLen = 0;
        ensureYamnet();
        liveLoop();
        announce("Microphone on");
      })
      .catch(function () {
        setMicUi(false, "Microphone permission was declined.");
        announce("Microphone permission declined");
      });
  }

  function stopMic() {
    if (audio.raf) cancelAnimationFrame(audio.raf);
    audio.raf = 0;
    if (audio.stream) {
      audio.stream.getTracks().forEach(function (track) {
        track.stop();
      });
    }
    if (audio.ctx) audio.ctx.close();
    audio = {
      ctx: null,
      stream: null,
      source: null,
      gain: null,
      filters: [],
      analyser: null,
      splitter: null,
      left: null,
      right: null,
      raf: 0
    };
    state.peak = 0;
    state.clip = false;
    state.intensity = 0;
    state.db = -Infinity;
    state.label = "Quiet";
    state.urgent = false;
    state.soundKey = "quiet";
    state.soundIcon = "i-mic";
    state.confidence = 0;
    state.aiStatus = soundId.ready ? "ready" : soundId.failed ? "fallback" : "idle";
    state.bands = [0.08, 0.08, 0.08, 0.08, 0.08];
    soundId.pcm = [];
    soundId.pcmLen = 0;
    lastQuiet = true;
    setMicUi(false, "Microphone is off.");
    delete document.body.dataset.levonGraph;
    delete document.body.dataset.levonFilters;
    announce("Microphone off");
  }

  function toggleMic() {
    if (state.listening) stopMic();
    else startMic();
  }

  document.getElementById("mic-toggle").addEventListener("click", toggleMic);
  document.getElementById("compass-hit").addEventListener("click", function () {
    if (!state.listening) startMic();
  });

  document.getElementById("flash-toggle").addEventListener("click", function () {
    state.flash = !state.flash;
    this.setAttribute("aria-pressed", String(state.flash));
    this.setAttribute("aria-label", state.flash ? "Visual alerts on" : "Visual alerts off");
  });

  var infoToggle = document.getElementById("info-toggle");
  var appInfo = document.getElementById("app-info");
  infoToggle.addEventListener("click", function () {
    var open = appInfo.hidden;
    appInfo.hidden = !open;
    infoToggle.setAttribute("aria-expanded", String(open));
  });

  function setExpanded(on) {
    expanded = on;
    var overlay = document.getElementById("compass-full");
    overlay.hidden = !on;
    if (on) {
      drawRadar(fullCanvas, true);
      document.getElementById("expand-close").focus();
    }
  }

  document.getElementById("expand-btn").addEventListener("click", function () {
    setExpanded(true);
  });
  document.getElementById("expand-close").addEventListener("click", function () {
    setExpanded(false);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      if (!document.getElementById("visual-alert").hidden) dismissAlert();
      else if (expanded) setExpanded(false);
      else if (!appInfo.hidden) {
        appInfo.hidden = true;
        infoToggle.setAttribute("aria-expanded", "false");
      }
    }
  });

  document.querySelectorAll("[data-eq-gain]").forEach(function (input) {
    input.addEventListener("input", function (event) {
      if (syncingEq) return;
      state.gain = clamp(Number(event.target.value), GAIN_MIN, GAIN_MAX);
      markCustom();
      applyLiveGraph();
      saveTune();
      syncEqBoard();
    });
  });
  document.querySelectorAll("[data-eq-gate]").forEach(function (input) {
    input.addEventListener("input", function (event) {
      if (syncingEq) return;
      state.noiseFloor = clamp(Number(event.target.value) / 100, 0, 0.4);
      markCustom();
      saveTune();
      syncEqBoard();
    });
  });
  document.querySelectorAll("[data-eq-smooth]").forEach(function (input) {
    input.addEventListener("input", function (event) {
      if (syncingEq) return;
      state.smoothing = clamp(Number(event.target.value), 0.35, 0.9);
      markCustom();
      applyLiveGraph();
      saveTune();
      syncEqBoard();
    });
  });
  document.querySelectorAll("[data-eq-band]").forEach(function (input) {
    input.addEventListener("input", function (event) {
      if (syncingEq) return;
      var idx = Number(event.target.getAttribute("data-eq-band"));
      state.eq[idx] = clamp(Number(event.target.value), -12, 12);
      markCustom();
      applyLiveGraph();
      saveTune();
      syncEqBoard();
    });
  });
  document.querySelectorAll("[data-eq-cleanup]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (syncingEq) return;
      state.noiseCleanup = !state.noiseCleanup;
      saveTune();
      syncEqBoard();
      if (audio.stream) {
        stopMic();
        startMic();
      }
    });
  });
  document.querySelectorAll(".eq-preset").forEach(function (btn) {
    btn.addEventListener("click", function () {
      applyPreset(btn.dataset.preset);
    });
  });
  document.querySelectorAll("[data-eq-reset]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.noiseCleanup = false;
      applyPreset("speech");
    });
  });

  function showTab(name) {
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      var on = btn.dataset.tab === name;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    document.querySelectorAll(".panel").forEach(function (panel) {
      var on = panel.dataset.panel === name;
      panel.classList.toggle("is-active", on);
      panel.hidden = !on && !desktopQuery.matches;
    });
  }

  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      showTab(btn.dataset.tab);
    });
  });

  desktopQuery.addEventListener("change", function () {
    if (desktopQuery.matches) {
      document.querySelectorAll(".panel").forEach(function (panel) {
        panel.hidden = false;
        panel.classList.add("is-active");
      });
    } else {
      var active = document.querySelector(".tab-btn.is-active");
      showTab(active ? active.dataset.tab : "eq");
    }
  });

  document.getElementById("log-clear").addEventListener("click", function () {
    log = [];
    renderLog();
  });

  var STORE = "levon-ai-alarms-v1";
  var TIMER_STORE = "levon-ai-timers-v1";
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var alertTimer = 0;

  function loadAlarms() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw
        .filter(function (alarm) {
          return alarm && alarm.id && String(alarm.id).indexOf("starter-") !== 0;
        })
        .map(function (alarm) {
          if (typeof alarm.enabled !== "boolean") alarm.enabled = true;
          if (!alarm.days) alarm.days = DAYS.slice();
          if (!alarm.style) alarm.style = "gold";
          if (typeof alarm.haptic !== "boolean") alarm.haptic = true;
          return alarm;
        });
    } catch (err) {
      return [];
    }
  }

  function saveAlarms(alarms) {
    localStorage.setItem(STORE, JSON.stringify(alarms));
  }

  function loadTimers() {
    try {
      var raw = JSON.parse(localStorage.getItem(TIMER_STORE) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (err) {
      return [];
    }
  }

  function saveTimers(timers) {
    localStorage.setItem(TIMER_STORE, JSON.stringify(timers));
  }

  var alarms = loadAlarms();
  saveAlarms(alarms);
  var timers = loadTimers();
  var fired = {};

  function renderAlarms() {
    var list = document.getElementById("alarm-list");
    list.replaceChildren();
    if (!alarms.length && !timers.length) {
      var empty = document.createElement("p");
      empty.className = "empty-note";
      empty.textContent = "No alarms or timers yet.";
      list.appendChild(empty);
      return;
    }
    alarms.forEach(function (alarm) {
      var row = document.createElement("article");
      row.className = "alarm-row" + (alarm.enabled ? "" : " is-off");
      row.innerHTML =
        "<div><strong></strong><div class=\"log-meta\"></div></div>" +
        "<div class=\"row-actions\">" +
        "<button type=\"button\" class=\"icon-btn toggle-alarm\" aria-label=\"Toggle alarm\"></button>" +
        "<button type=\"button\" class=\"icon-btn delete-alarm\" aria-label=\"Delete alarm\"><svg class=\"icon\" aria-hidden=\"true\"><use href=\"#i-trash\"/></svg></button>" +
        "</div>";
      row.querySelector("strong").textContent = alarm.time;
      row.querySelector(".log-meta").textContent = alarm.label || "Alarm";
      var toggle = row.querySelector(".toggle-alarm");
      toggle.setAttribute("aria-pressed", String(alarm.enabled));
      toggle.innerHTML = alarm.enabled
        ? '<svg class="icon" aria-hidden="true"><use href="#i-alarm"/></svg>'
        : '<svg class="icon" aria-hidden="true"><use href="#i-close"/></svg>';
      toggle.addEventListener("click", function () {
        alarm.enabled = !alarm.enabled;
        saveAlarms(alarms);
        renderAlarms();
      });
      row.querySelector(".delete-alarm").addEventListener("click", function () {
        alarms = alarms.filter(function (item) {
          return item.id !== alarm.id;
        });
        saveAlarms(alarms);
        renderAlarms();
      });
      list.appendChild(row);
    });
  }

  function renderTimers() {
    var box = document.getElementById("live-timers");
    box.replaceChildren();
    timers.forEach(function (timer) {
      var left = Math.max(0, timer.endsAt - Date.now());
      var mins = Math.floor(left / 60000);
      var secs = Math.floor((left % 60000) / 1000);
      var row = document.createElement("div");
      row.className = "timer-live";
      row.innerHTML =
        "<span></span><div class=\"row-actions\"><strong></strong>" +
        "<button type=\"button\" class=\"icon-btn delete-timer\" aria-label=\"Cancel timer\"><svg class=\"icon\" aria-hidden=\"true\"><use href=\"#i-trash\"/></svg></button></div>";
      row.querySelector("span").textContent = timer.label;
      row.querySelector("strong").textContent =
        String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
      row.querySelector(".delete-timer").addEventListener("click", function () {
        timers = timers.filter(function (item) {
          return item.id !== timer.id;
        });
        saveTimers(timers);
        renderTimers();
        renderAlarms();
      });
      box.appendChild(row);
    });
  }

  function fireAlert(alarm) {
    var overlay = document.getElementById("visual-alert");
    overlay.hidden = false;
    overlay.className = "visual-alert style-" + (alarm.style || "gold");
    document.getElementById("alert-kicker").textContent = "Visual alert";
    document.getElementById("alert-title").textContent = alarm.label || "Alarm";
    document.getElementById("alert-copy").textContent = (alarm.time || "Timer") + " · silent visual alarm";
    document.body.classList.remove("alert-edge-pulse", "alert-beacon");
    if (state.flash) {
      if (still || alarm.style === "beacon") document.body.classList.add("alert-beacon");
      else document.body.classList.add("alert-edge-pulse");
    }
    if (alarm.haptic !== false) startAlertHaptics();
    announce("Alarm: " + (alarm.label || "Alarm"));
    document.getElementById("alert-dismiss").focus();
    clearTimeout(alertTimer);
    alertTimer = setTimeout(dismissAlert, 12000);
  }

  function dismissAlert() {
    var overlay = document.getElementById("visual-alert");
    overlay.hidden = true;
    document.body.classList.remove("alert-edge-pulse", "alert-beacon");
    clearTimeout(alertTimer);
    stopAlertHaptics();
  }

  document.getElementById("alert-dismiss").addEventListener("click", dismissAlert);

  document.getElementById("alarm-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var time = document.getElementById("alarm-time").value;
    if (!time) return;
    var alarm = {
      id: "alarm-" + Date.now(),
      label: document.getElementById("alarm-label").value.trim() || "Alarm",
      time: time,
      category: "Alarm",
      days: DAYS.slice(),
      style: "beacon",
      haptic: true,
      enabled: true
    };
    alarms.push(alarm);
    saveAlarms(alarms);
    renderAlarms();
    event.target.reset();
  });

  function startTimer(mins, label) {
    timers.push({
      id: "timer-" + Date.now(),
      label: label || mins + "m timer",
      endsAt: Date.now() + mins * 60000,
      style: "beacon",
      haptic: true,
      category: "Timer"
    });
    saveTimers(timers);
    renderTimers();
    renderAlarms();
  }

  document.querySelectorAll("#timer-quick [data-mins]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      startTimer(Number(btn.dataset.mins), btn.dataset.mins + "m timer");
    });
  });

  function clockTick() {
    var now = new Date();
    var stamp = now.toTimeString().slice(0, 5);
    var day = DAYS[now.getDay()];
    alarms.forEach(function (alarm) {
      if (!alarm.enabled) return;
      var key = alarm.id + "-" + now.toDateString() + "-" + stamp;
      if (alarm.time === stamp && alarm.days.indexOf(day) !== -1 && !fired[key]) {
        fired[key] = true;
        fireAlert(alarm);
      }
    });
    var remaining = [];
    timers.forEach(function (timer) {
      if (timer.endsAt <= Date.now()) fireAlert(timer);
      else remaining.push(timer);
    });
    if (remaining.length !== timers.length) {
      timers = remaining;
      saveTimers(timers);
      renderAlarms();
    }
    renderTimers();
  }

  syncHapticUi();
  document.getElementById("haptic-toggle").addEventListener("click", function () {
    state.haptics = !state.haptics;
    saveHaptics();
    syncHapticUi();
    if (state.haptics) {
      if (typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate([45, 35, 65]);
        } catch (err) {}
        showHapticToast("Haptics on");
      } else {
        showHapticToast("Visual pulse only on this browser");
      }
    } else {
      if (typeof navigator.vibrate === "function") {
        try {
          navigator.vibrate(0);
        } catch (err) {}
      }
      stopAlertHaptics();
      showHapticToast(typeof navigator.vibrate === "function" ? "Haptics off" : "Visual pulse only on this browser");
    }
  });

  if (desktopQuery.matches) {
    document.querySelectorAll(".panel").forEach(function (panel) {
      panel.hidden = false;
      panel.classList.add("is-active");
    });
  }

  renderAlarms();
  renderTimers();
  renderLog();
  syncEqBoard();
  setMicUi(false);
  paint();
  if (still) {
    drawRadar(stage, false);
    drawSpectrum();
  }
  setInterval(clockTick, 250);
  window.addEventListener("resize", function () {
    syncEqBoard();
    drawRadar(stage, false);
    drawSpectrum();
    if (expanded) drawRadar(fullCanvas, true);
  });
})();
