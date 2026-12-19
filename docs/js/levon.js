(function () {
  "use strict";

  document.documentElement.classList.add("js");
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  var menuToggle = document.getElementById("menu-toggle");
  var navMobile = document.getElementById("nav-mobile");
  if (menuToggle && navMobile) {
    menuToggle.addEventListener("click", function () {
      var open = navMobile.classList.toggle("is-open");
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    navMobile.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        navMobile.classList.remove("is-open");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Open menu");
      });
    });
  }

  var DIRS = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
  var DIR_NAMES = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  var EQ_STORE = "levon-ai-eq-v1";
  var EQ_BANDS = [
    { freq: 100, type: "lowshelf", q: 0.7, lo: 20, hi: 180 },
    { freq: 300, type: "peaking", q: 1.0, lo: 180, hi: 520 },
    { freq: 1000, type: "peaking", q: 1.0, lo: 520, hi: 1800 },
    { freq: 3500, type: "peaking", q: 1.1, lo: 1800, hi: 5600 },
    { freq: 8000, type: "highshelf", q: 0.7, lo: 5600, hi: 12000 }
  ];
  var PRESETS = {
    speech: {
      label: "Speech Focus",
      gain: 3,
      noiseFloor: 0.09,
      smoothing: 0.55,
      eq: [-4, -1, 3, 4, 1]
    },
    high: {
      label: "High Sensitivity",
      gain: 5.5,
      noiseFloor: 0.06,
      smoothing: 0.45,
      eq: [-2, 1, 4, 5, 2]
    },
    alarms: {
      label: "Alarms & Doorbells",
      gain: 3.5,
      noiseFloor: 0.08,
      smoothing: 0.4,
      eq: [-3, 0, 1, 5, 6]
    },
    flat: {
      label: "Flat",
      gain: 3,
      noiseFloor: 0.09,
      smoothing: 0.55,
      eq: [0, 0, 0, 0, 0]
    }
  };
  var SOUNDS = {
    doorbell: { label: "Doorbell", intensity: 0.72, urgent: false, bands: [0.16, 0.38, 0.62, 0.74, 0.4], decay: 1600 },
    smoke: { label: "Smoke Alarm", intensity: 0.96, urgent: true, bands: [0.1, 0.18, 0.3, 0.94, 0.58], decay: 2800 },
    siren: { label: "Emergency Siren", intensity: 0.98, urgent: true, bands: [0.18, 0.34, 0.52, 0.92, 0.5], decay: 3200 },
    knock: { label: "Knock at Door", intensity: 0.68, urgent: false, bands: [0.42, 0.36, 0.28, 0.22, 0.86], decay: 1200 },
    bark: { label: "Dog Bark", intensity: 0.8, urgent: false, bands: [0.22, 0.48, 0.7, 0.46, 0.82], decay: 1400 },
    name: { label: "Name Called", intensity: 0.58, urgent: false, bands: [0.12, 0.3, 0.88, 0.46, 0.18], decay: 1500 },
    horn: { label: "Car Horn", intensity: 0.9, urgent: true, bands: [0.24, 0.4, 0.5, 0.74, 0.78], decay: 1800 },
    rain: { label: "Rain & Thunder", intensity: 0.64, urgent: false, bands: [0.86, 0.48, 0.28, 0.18, 0.34], decay: 2600 }
  };

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function dbFromGain(gain) {
    return 20 * Math.log10(Math.max(gain, 0.0001));
  }

  function formatDb(db) {
    var rounded = Math.round(db * 10) / 10;
    var text = (Math.round(rounded) === rounded ? String(Math.round(rounded)) : rounded.toFixed(1));
    if (rounded > 0) return "+" + text + " dB";
    return text + " dB";
  }

  function formatBandDb(db) {
    var n = Math.round(db);
    return (n > 0 ? "+" : "") + n + " dB";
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
      if (!raw || typeof raw !== "object") return tune;
      if (typeof raw.gain === "number") tune.gain = clamp(raw.gain, 0.5, 8);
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
    mode: "sim",
    dirKey: "N",
    angle: 0,
    intensity: 0,
    label: "Quiet",
    urgent: false,
    bands: [0.08, 0.08, 0.08, 0.08, 0.08],
    rawBands: [0.08, 0.08, 0.08, 0.08, 0.08],
    rawIntensity: 0,
    stereo: false,
    omni: true,
    flash: true,
    eventUntil: 0,
    decay: 1200,
    peak: 0,
    clip: false,
    gain: tune.gain,
    noiseFloor: tune.noiseFloor,
    smoothing: tune.smoothing,
    eq: tune.eq.slice(),
    preset: tune.preset,
    noiseCleanup: tune.noiseCleanup
  };

  var log = [];
  var mini = document.getElementById("compass-mini");
  var stage = document.getElementById("compass-stage");
  var hudCanvas = document.getElementById("compass-hud-canvas");
  var spectrum = document.getElementById("spectrum-canvas");
  var dock = document.getElementById("compass-dock");
  var hud = document.getElementById("compass-hud");
  var backdrop = document.getElementById("hud-backdrop");
  var liveRegion = document.getElementById("sr-live");
  var lastFocus = null;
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

  function presetLabel() {
    if (state.preset === "custom") return "Custom";
    return (PRESETS[state.preset] && PRESETS[state.preset].label) || "Speech Focus";
  }

  function smoothLabel(value) {
    if (value <= 0.45) return "Snappy";
    if (value >= 0.75) return "Smooth";
    return "Balanced";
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

  function eqLinear(db) {
    return Math.pow(10, db / 20);
  }

  function processSimBands(rawBands, rawIntensity) {
    var bands = rawBands.map(function (value, i) {
      return clamp(value * eqLinear(state.eq[i]) * (state.gain / 3), 0, 1);
    });
    var intensity = clamp(rawIntensity * (state.gain / 3), 0, 1);
    var floor = state.noiseFloor;
    if (intensity <= floor) intensity = 0;
    else intensity = (intensity - floor) / (1 - floor);
    return { bands: bands, intensity: clamp(intensity, 0, 1) };
  }

  function refreshSimFromTune() {
    if (state.mode !== "sim" || !state.eventUntil) {
      if (state.mode === "sim" && !state.eventUntil) {
        state.bands = [0.08, 0.08, 0.08, 0.08, 0.08];
      }
      return;
    }
    var processed = processSimBands(state.rawBands, state.rawIntensity);
    state.bands = processed.bands;
    state.intensity = processed.intensity;
    state.peak = processed.intensity;
    state.clip = processed.intensity >= 0.98;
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
    document.querySelectorAll("[data-eq-cleanup]").forEach(function (input) {
      input.checked = state.noiseCleanup;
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
      node.textContent = state.gain.toFixed(1) + "× · " + formatDb(dbFromGain(state.gain));
    });
    document.querySelectorAll("[data-eq-gate-readout]").forEach(function (node) {
      node.textContent = Math.round(state.noiseFloor * 100) + "%";
    });
    document.querySelectorAll("[data-eq-smooth-readout]").forEach(function (node) {
      node.textContent = state.smoothing.toFixed(2) + " · " + smoothLabel(state.smoothing);
    });
    document.querySelectorAll("[data-eq-preset-label]").forEach(function (node) {
      node.textContent = presetLabel();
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
      node.style.height = Math.round(level * 144) + "px";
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
    refreshSimFromTune();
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

  function setDirection(key) {
    state.dirKey = key;
    document.querySelectorAll(".dir-btn").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.dir === key));
    });
  }

  function resolveDirection() {
    if (state.dirKey === "random") {
      var pick = DIR_NAMES[Math.floor(Math.random() * DIR_NAMES.length)];
      return { key: pick, angle: DIRS[pick] };
    }
    return { key: state.dirKey, angle: DIRS[state.dirKey] || 0 };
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
      empty.textContent = "No sound events yet. Trigger a simulator sound or start the microphone.";
      list.appendChild(empty);
      return;
    }
    log.forEach(function (item) {
      var li = document.createElement("li");
      li.innerHTML =
        "<strong>" +
        item.label +
        "</strong><span class=\"log-meta\">" +
        item.direction +
        " · " +
        item.intensity +
        "% · " +
        item.time +
        "</span>";
      list.appendChild(li);
    });
  }

  function updateReadouts() {
    var pct = Math.round(state.intensity * 100);
    var dir = state.omni && state.mode === "live" ? "Omni" : dirFromAngle(state.angle);
    var dockLabel = document.getElementById("compass-dock-label");
    var dockDir = document.getElementById("compass-dock-dir");
    var dockFill = document.getElementById("compass-dock-fill");
    var stageLabel = document.getElementById("stage-label");
    var stageMeta = document.getElementById("stage-meta");
    var hudLabel = document.getElementById("hud-label");
    var hudMeta = document.getElementById("hud-meta");
    if (dockLabel) dockLabel.textContent = state.label;
    if (dockDir) dockDir.textContent = dir + " · " + pct + "%";
    if (dockFill) dockFill.style.width = pct + "%";
    if (stageLabel) stageLabel.textContent = state.label;
    if (stageMeta) stageMeta.textContent = "Direction " + dir + " · Intensity " + pct + "%";
    if (hudLabel) hudLabel.textContent = state.label;
    if (hudMeta) {
      hudMeta.textContent =
        "Direction " +
        dir +
        " · " +
        Math.round(state.intensity * 90) +
        " dB · " +
        (state.mode === "live" ? "Live mic" : "Simulator");
    }
    if (dock) dock.classList.toggle("is-urgent", Boolean(state.urgent && state.flash));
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
    var radius = Math.min(w, h) * 0.42;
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
    if (state.omni && state.mode === "live") {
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
    var gap = 8;
    var barW = (w - gap * 6) / 5;
    state.bands.forEach(function (value, i) {
      var x = gap + i * (barW + gap);
      var bh = Math.max(6, value * (h - 28));
      ctx.fillStyle = "#2a221c";
      ctx.fillRect(x, 8, barW, h - 28);
      ctx.fillStyle = i === 3 || i === 4 ? "#b85d3b" : "#d4a44c";
      ctx.fillRect(x, h - 20 - bh, barW, bh);
      ctx.fillStyle = "#f3d6a7";
      ctx.font = "10px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText(labels[i], x + barW / 2, h - 6);
    });
  }

  function paint() {
    drawRadar(mini, false);
    drawRadar(stage, true);
    if (hud && !hud.hidden) {
      drawRadar(hudCanvas, true);
      drawSpectrum();
    }
    updateReadouts();
    if (!still) requestAnimationFrame(paint);
  }

  function fireSound(id) {
    var sound = SOUNDS[id];
    if (!sound) return;
    var dir = resolveDirection();
    state.angle = dir.angle;
    state.rawIntensity = sound.intensity;
    state.rawBands = sound.bands.slice();
    var processed = processSimBands(state.rawBands, state.rawIntensity);
    state.intensity = processed.intensity;
    state.bands = processed.bands;
    state.peak = processed.intensity;
    state.clip = processed.intensity >= 0.98;
    state.label = sound.label;
    state.urgent = sound.urgent;
    state.omni = false;
    state.eventUntil = Date.now() + sound.decay;
    state.decay = sound.decay;
    var now = new Date();
    pushLog({
      label: sound.label,
      direction: dir.key,
      intensity: Math.round(state.intensity * 100),
      time: now.toLocaleTimeString()
    });
    announce(sound.label + " from " + dir.key);
    updateReadouts();
    if (still) {
      drawRadar(mini, false);
      drawRadar(stage, true);
      if (hud && !hud.hidden) {
        drawRadar(hudCanvas, true);
        drawSpectrum();
      }
    }
  }

  function decayTick() {
    if (state.mode === "sim" && state.eventUntil) {
      var left = state.eventUntil - Date.now();
      if (left <= 0) {
        state.intensity = 0;
        state.rawIntensity = 0;
        state.peak = 0;
        state.clip = false;
        state.label = "Quiet";
        state.urgent = false;
        state.bands = [0.08, 0.08, 0.08, 0.08, 0.08];
        state.rawBands = [0.08, 0.08, 0.08, 0.08, 0.08];
        state.eventUntil = 0;
      } else {
        state.rawIntensity = Math.max(0, state.rawIntensity * 0.985);
        var processed = processSimBands(state.rawBands, state.rawIntensity);
        state.intensity = processed.intensity;
        state.bands = processed.bands;
        state.peak = processed.intensity;
      }
    }
    if (still) {
      updateReadouts();
      drawRadar(mini, false);
      drawRadar(stage, true);
    }
  }

  function openHud() {
    lastFocus = document.activeElement;
    hud.hidden = false;
    backdrop.hidden = false;
    dock.setAttribute("aria-expanded", "true");
    document.getElementById("hud-close").focus();
    syncEqBoard();
    drawRadar(hudCanvas, true);
    drawSpectrum();
  }

  function closeHud() {
    hud.hidden = true;
    backdrop.hidden = true;
    dock.setAttribute("aria-expanded", "false");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
    else dock.focus();
  }

  dock.addEventListener("click", openHud);
  document.getElementById("hud-close").addEventListener("click", closeHud);
  backdrop.addEventListener("click", closeHud);
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      if (!document.getElementById("visual-alert").hidden) dismissAlert();
      else if (!hud.hidden) closeHud();
    }
  });

  document.querySelectorAll(".sound-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      fireSound(btn.dataset.sound);
    });
  });
  document.querySelectorAll(".dir-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      setDirection(btn.dataset.dir);
    });
  });

  var modeSim = document.getElementById("mode-sim");
  var modeLive = document.getElementById("mode-live");
  var simPanel = document.getElementById("sim-panel");
  var livePanel = document.getElementById("live-panel");

  function setMode(mode) {
    state.mode = mode;
    var live = mode === "live";
    modeSim.setAttribute("aria-selected", String(!live));
    modeLive.setAttribute("aria-selected", String(live));
    simPanel.hidden = live;
    livePanel.hidden = !live;
    if (!live) stopMic();
  }
  modeSim.addEventListener("click", function () {
    setMode("sim");
  });
  modeLive.addEventListener("click", function () {
    setMode("live");
  });

  function configureAnalyser(analyser) {
    analyser.fftSize = 2048;
    analyser.minDecibels = -95;
    analyser.maxDecibels = -20;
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

  function perceptualLevel(rms) {
    var db = 20 * Math.log10(Math.max(rms, 1e-7));
    var minDb = -50;
    var maxDb = -10;
    var norm = clamp((db - minDb) / (maxDb - minDb), 0, 1);
    var floor = state.noiseFloor;
    if (norm <= floor) return 0;
    var gated = (norm - floor) / (1 - floor);
    return clamp(Math.pow(gated, 0.82), 0, 1);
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
    state.peak = clamp(Math.max(measured.peak, gated), 0, 1);
    state.clip = measured.peak >= 0.98;
    var peakBand = bands.indexOf(Math.max.apply(null, bands));
    if (gated < 0.12) {
      state.label = "Quiet";
      state.urgent = false;
    } else if ((peakBand === 3 || peakBand === 4) && (bands[3] > 0.45 || bands[4] > 0.5) && gated > 0.4) {
      state.label = "High alert / alarm";
      state.urgent = true;
    } else if (bands[4] > 0.5 && gated > 0.35) {
      state.label = "Sharp transient";
      state.urgent = false;
    } else if (peakBand === 2 || peakBand === 3 || bands[2] + bands[3] >= bands[0] + bands[1]) {
      state.label = "Voice / call";
      state.urgent = false;
    } else {
      state.label = "Low rumble";
      state.urgent = false;
    }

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

    if (gated > 0.28 && Date.now() - (liveLoop.lastLog || 0) > 1400) {
      liveLoop.lastLog = Date.now();
      pushLog({
        label: state.label,
        direction: state.omni ? "Omni" : dirFromAngle(state.angle),
        intensity: Math.round(gated * 100),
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

    var tracks = stream.getAudioTracks();
    var settings = tracks[0] && tracks[0].getSettings ? tracks[0].getSettings() : {};
    var channels = settings.channelCount || audio.source.channelCount || 1;
    var fallback = document.getElementById("mic-fallback");
    var status = document.getElementById("mic-status");
    if (channels >= 2) {
      audio.splitter = audio.ctx.createChannelSplitter(2);
      audio.left = audio.ctx.createAnalyser();
      audio.right = audio.ctx.createAnalyser();
      configureAnalyser(audio.left);
      configureAnalyser(audio.right);
      audio.source.connect(audio.splitter);
      audio.splitter.connect(audio.left, 0);
      audio.splitter.connect(audio.right, 1);
      fallback.hidden = true;
      status.textContent = "Live stereo listening is on. Direction follows channel balance.";
    } else {
      audio.left = null;
      audio.right = null;
      fallback.hidden = false;
      status.textContent = "Live mono listening is on. Intensity is live; direction is omnidirectional.";
    }
  }

  function startMic() {
    var status = document.getElementById("mic-status");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      status.textContent = "This browser cannot open a microphone. Use the simulator instead.";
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
        document.getElementById("mic-start").disabled = true;
        document.getElementById("mic-stop").disabled = false;
        liveLoop();
      })
      .catch(function () {
        status.textContent = "Microphone permission was declined. Simulator mode still works.";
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
    var start = document.getElementById("mic-start");
    var stop = document.getElementById("mic-stop");
    if (start) start.disabled = false;
    if (stop) stop.disabled = true;
    var status = document.getElementById("mic-status");
    if (status && state.mode === "live") status.textContent = "Microphone is off. Simulator mode is ready with zero permissions.";
  }

  document.getElementById("mic-start").addEventListener("click", startMic);
  document.getElementById("mic-stop").addEventListener("click", stopMic);
  document.getElementById("flash-toggle").addEventListener("change", function (event) {
    state.flash = event.target.checked;
  });

  document.querySelectorAll("[data-eq-gain]").forEach(function (input) {
    input.addEventListener("input", function (event) {
      if (syncingEq) return;
      state.gain = clamp(Number(event.target.value), 0.5, 8);
      markCustom();
      applyLiveGraph();
      refreshSimFromTune();
      saveTune();
      syncEqBoard();
    });
  });
  document.querySelectorAll("[data-eq-gate]").forEach(function (input) {
    input.addEventListener("input", function (event) {
      if (syncingEq) return;
      state.noiseFloor = clamp(Number(event.target.value) / 100, 0, 0.4);
      markCustom();
      refreshSimFromTune();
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
      refreshSimFromTune();
      saveTune();
      syncEqBoard();
    });
  });
  document.querySelectorAll("[data-eq-cleanup]").forEach(function (input) {
    input.addEventListener("change", function (event) {
      if (syncingEq) return;
      state.noiseCleanup = event.target.checked;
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

  /* Alarms, timers, visual alerts */
  var STORE = "levon-ai-alarms-v1";
  var TIMER_STORE = "levon-ai-timers-v1";
  var DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var alertTimer = 0;

  function starterAlarms() {
    return [
      {
        id: "starter-wake",
        label: "Morning light",
        time: "07:00",
        category: "Wake Up",
        days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        style: "gold",
        haptic: true
      },
      {
        id: "starter-meds",
        label: "Evening medication",
        time: "20:30",
        category: "Medication",
        days: DAYS.slice(),
        style: "beacon",
        haptic: true
      },
      {
        id: "starter-walk",
        label: "Pack walk",
        time: "17:30",
        category: "Pack Walk",
        days: DAYS.slice(),
        style: "rain",
        haptic: false
      }
    ];
  }

  function loadAlarms() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) {
        var seeded = starterAlarms();
        localStorage.setItem(STORE, JSON.stringify(seeded));
        return seeded;
      }
      return JSON.parse(raw);
    } catch (err) {
      return starterAlarms();
    }
  }

  function saveAlarms(alarms) {
    localStorage.setItem(STORE, JSON.stringify(alarms));
  }

  function loadTimers() {
    try {
      return JSON.parse(localStorage.getItem(TIMER_STORE) || "[]");
    } catch (err) {
      return [];
    }
  }

  function saveTimers(timers) {
    localStorage.setItem(TIMER_STORE, JSON.stringify(timers));
  }

  var alarms = loadAlarms();
  var timers = loadTimers();
  var fired = {};

  function styleName(style) {
    if (style === "beacon") return "High-Contrast Beacon";
    if (style === "rain") return "Gentle Rain Ripple";
    return "Warm Gold Pulse";
  }

  function renderAlarms() {
    var list = document.getElementById("alarm-list");
    list.replaceChildren();
    alarms.forEach(function (alarm) {
      var card = document.createElement("article");
      card.className = "card alarm-item";
      card.innerHTML =
        "<div><p class=\"eyebrow\">" +
        alarm.category +
        "</p><h3>" +
        alarm.label +
        "</h3><p class=\"note\">" +
        alarm.time +
        " · " +
        alarm.days.join(" ") +
        " · " +
        styleName(alarm.style) +
        (alarm.haptic ? " · Haptic" : "") +
        "</p></div><div class=\"alarm-actions\"><button type=\"button\" class=\"btn btn-solid test-alert\">Test Alert</button><button type=\"button\" class=\"btn delete-alarm\">Delete</button></div>";
      card.querySelector(".test-alert").addEventListener("click", function () {
        fireAlert(alarm, true);
      });
      card.querySelector(".delete-alarm").addEventListener("click", function () {
        alarms = alarms.filter(function (item) {
          return item.id !== alarm.id;
        });
        saveAlarms(alarms);
        renderAlarms();
      });
      list.appendChild(card);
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
        "<span>" +
        timer.label +
        "</span><strong>" +
        String(mins).padStart(2, "0") +
        ":" +
        String(secs).padStart(2, "0") +
        "</strong>";
      box.appendChild(row);
    });
  }

  function haptic(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }

  function fireAlert(alarm, isTest) {
    var overlay = document.getElementById("visual-alert");
    overlay.hidden = false;
    overlay.className = "visual-alert style-" + (alarm.style || "gold");
    document.getElementById("alert-kicker").textContent = isTest ? "Test visual alert" : "Visual alert";
    document.getElementById("alert-title").textContent = alarm.label;
    document.getElementById("alert-copy").textContent =
      (alarm.time || "Timer") + " · " + (alarm.category || "Reminder") + " · " + styleName(alarm.style);
    document.body.classList.remove("alert-edge-pulse", "alert-beacon");
    if (still || alarm.style === "beacon") document.body.classList.add("alert-beacon");
    else document.body.classList.add("alert-edge-pulse");
    if (alarm.haptic) haptic(alarm.style === "beacon" ? [80, 40, 80, 40, 160] : [40, 30, 40]);
    announce((isTest ? "Test alert: " : "Alarm: ") + alarm.label);
    document.getElementById("alert-dismiss").focus();
    clearTimeout(alertTimer);
    alertTimer = setTimeout(dismissAlert, 8000);
  }

  function dismissAlert() {
    var overlay = document.getElementById("visual-alert");
    overlay.hidden = true;
    document.body.classList.remove("alert-edge-pulse", "alert-beacon");
    clearTimeout(alertTimer);
  }

  document.getElementById("alert-dismiss").addEventListener("click", dismissAlert);

  document.getElementById("alarm-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var days = Array.prototype.map
      .call(document.querySelectorAll("#alarm-days input:checked"), function (input) {
        return input.value;
      });
    if (!days.length) days = DAYS.slice();
    var alarm = {
      id: "alarm-" + Date.now(),
      label: document.getElementById("alarm-label").value.trim() || "Alarm",
      time: document.getElementById("alarm-time").value,
      category: document.getElementById("alarm-category").value,
      days: days,
      style: document.getElementById("alarm-style").value,
      haptic: document.getElementById("alarm-haptic").checked
    };
    alarms.push(alarm);
    saveAlarms(alarms);
    renderAlarms();
    event.target.reset();
    document.getElementById("alarm-haptic").checked = true;
  });

  function startTimer(mins, label) {
    timers.push({
      id: "timer-" + Date.now(),
      label: label || mins + " minute reminder",
      endsAt: Date.now() + mins * 60000,
      style: "gold",
      haptic: true,
      category: "Kitchen / Oven"
    });
    saveTimers(timers);
    renderTimers();
  }

  document.querySelectorAll("#timer-quick [data-mins]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      startTimer(Number(btn.dataset.mins), btn.dataset.mins + " minute timer");
    });
  });
  document.getElementById("timer-form").addEventListener("submit", function (event) {
    event.preventDefault();
    startTimer(Number(document.getElementById("timer-mins").value), document.getElementById("timer-label").value.trim());
  });

  function clockTick() {
    var now = new Date();
    var stamp = now.toTimeString().slice(0, 5);
    var day = DAYS[now.getDay()];
    alarms.forEach(function (alarm) {
      var key = alarm.id + "-" + now.toDateString() + "-" + stamp;
      if (alarm.time === stamp && alarm.days.indexOf(day) !== -1 && !fired[key]) {
        fired[key] = true;
        fireAlert(alarm, false);
      }
    });
    var remaining = [];
    timers.forEach(function (timer) {
      if (timer.endsAt <= Date.now()) fireAlert(timer, false);
      else remaining.push(timer);
    });
    if (remaining.length !== timers.length) {
      timers = remaining;
      saveTimers(timers);
    }
    renderTimers();
    decayTick();
  }

  renderAlarms();
  renderTimers();
  renderLog();
  setDirection("N");
  syncEqBoard();
  paint();
  if (still) {
    drawRadar(mini, false);
    drawRadar(stage, true);
  }
  setInterval(clockTick, 250);
  window.addEventListener("resize", function () {
    drawRadar(mini, false);
    drawRadar(stage, true);
    if (!hud.hidden) {
      drawRadar(hudCanvas, true);
      drawSpectrum();
    }
  });
})();
