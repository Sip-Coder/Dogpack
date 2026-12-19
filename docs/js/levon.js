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
  var SOUNDS = {
    doorbell: { label: "Doorbell", intensity: 0.72, urgent: false, bands: [0.18, 0.62, 0.44, 0.7], decay: 1600 },
    smoke: { label: "Smoke Alarm", intensity: 0.96, urgent: true, bands: [0.12, 0.28, 0.94, 0.55], decay: 2800 },
    siren: { label: "Emergency Siren", intensity: 0.98, urgent: true, bands: [0.22, 0.5, 0.9, 0.48], decay: 3200 },
    knock: { label: "Knock at Door", intensity: 0.68, urgent: false, bands: [0.34, 0.4, 0.22, 0.92], decay: 1200 },
    bark: { label: "Dog Bark", intensity: 0.8, urgent: false, bands: [0.2, 0.7, 0.48, 0.88], decay: 1400 },
    name: { label: "Name Called", intensity: 0.58, urgent: false, bands: [0.16, 0.86, 0.3, 0.24], decay: 1500 },
    horn: { label: "Car Horn", intensity: 0.9, urgent: true, bands: [0.28, 0.46, 0.72, 0.8], decay: 1800 },
    rain: { label: "Rain & Thunder", intensity: 0.64, urgent: false, bands: [0.82, 0.36, 0.2, 0.4], decay: 2600 }
  };

  var state = {
    mode: "sim",
    dirKey: "N",
    angle: 0,
    intensity: 0,
    label: "Quiet",
    urgent: false,
    bands: [0.08, 0.08, 0.08, 0.08],
    stereo: false,
    omni: true,
    sensitivity: 0.62,
    flash: true,
    eventUntil: 0,
    decay: 1200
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
  var audio = { ctx: null, stream: null, analyser: null, splitter: null, left: null, right: null, raf: 0 };

  function announce(text) {
    if (liveRegion) liveRegion.textContent = text;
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
    var labels = ["Low", "Voice", "Alert", "Transient"];
    var gap = 10;
    var barW = (w - gap * 5) / 4;
    state.bands.forEach(function (value, i) {
      var x = gap + i * (barW + gap);
      var bh = Math.max(6, value * (h - 28));
      ctx.fillStyle = "#2a221c";
      ctx.fillRect(x, 8, barW, h - 28);
      ctx.fillStyle = i === 2 ? "#b85d3b" : "#d4a44c";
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
    state.intensity = sound.intensity;
    state.label = sound.label;
    state.urgent = sound.urgent;
    state.bands = sound.bands.slice();
    state.omni = false;
    state.eventUntil = Date.now() + sound.decay;
    state.decay = sound.decay;
    var now = new Date();
    pushLog({
      label: sound.label,
      direction: dir.key,
      intensity: Math.round(sound.intensity * 100),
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
    state.label = "Quiet";
        state.urgent = false;
        state.bands = [0.08, 0.08, 0.08, 0.08];
        state.eventUntil = 0;
      } else {
        state.intensity = Math.max(0, state.intensity * 0.985);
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

  function classifyBands(freq, sampleRate) {
    var nyquist = sampleRate / 2;
    var bins = freq.length;
    function energy(lo, hi) {
      var start = Math.floor((lo / nyquist) * bins);
      var end = Math.min(bins - 1, Math.ceil((hi / nyquist) * bins));
      var sum = 0;
      var count = 0;
      for (var i = start; i <= end; i++) {
        sum += freq[i];
        count++;
      }
      return count ? sum / count / 255 : 0;
    }
    return [energy(20, 250), energy(250, 2000), energy(2000, 8000), energy(4000, 12000)];
  }

  function rmsFromAnalyser(analyser) {
    var data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    var sum = 0;
    for (var i = 0; i < data.length; i++) {
      var v = (data[i] - 128) / 128;
      sum += v * v;
    }
    return Math.sqrt(sum / data.length);
  }

  function liveLoop() {
    if (!audio.analyser) return;
    var freq = new Uint8Array(audio.analyser.frequencyBinCount);
    audio.analyser.getByteFrequencyData(freq);
    var bands = classifyBands(freq, audio.ctx.sampleRate);
    var level = rmsFromAnalyser(audio.analyser);
    var gated = Math.min(1, Math.max(0, (level - 0.02) * (1.4 + state.sensitivity * 2.2)));
    state.bands = bands;
    state.intensity = gated;
    var peak = bands.indexOf(Math.max.apply(null, bands));
    if (gated < 0.12) state.label = "Quiet";
    else if (peak === 2 && bands[2] > 0.45) {
      state.label = "High alert / alarm";
      state.urgent = true;
    } else if (bands[3] > 0.5 && gated > 0.35) {
      state.label = "Sharp transient";
      state.urgent = false;
    } else if (peak === 1) {
      state.label = "Voice / call";
      state.urgent = false;
    } else {
      state.label = "Low rumble";
      state.urgent = false;
    }

    if (audio.left && audio.right) {
      var l = rmsFromAnalyser(audio.left);
      var r = rmsFromAnalyser(audio.right);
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

  function startMic() {
    var status = document.getElementById("mic-status");
    var fallback = document.getElementById("mic-fallback");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      status.textContent = "This browser cannot open a microphone. Use the simulator instead.";
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false }, video: false })
      .then(function (stream) {
        audio.stream = stream;
        audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
        var source = audio.ctx.createMediaStreamSource(stream);
        audio.analyser = audio.ctx.createAnalyser();
        audio.analyser.fftSize = 2048;
        source.connect(audio.analyser);
        var tracks = stream.getAudioTracks();
        var settings = tracks[0] && tracks[0].getSettings ? tracks[0].getSettings() : {};
        var channels = settings.channelCount || source.channelCount || 1;
        if (channels >= 2) {
          audio.splitter = audio.ctx.createChannelSplitter(2);
          audio.left = audio.ctx.createAnalyser();
          audio.right = audio.ctx.createAnalyser();
          source.connect(audio.splitter);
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
    audio = { ctx: null, stream: null, analyser: null, splitter: null, left: null, right: null, raf: 0 };
    var start = document.getElementById("mic-start");
    var stop = document.getElementById("mic-stop");
    if (start) start.disabled = false;
    if (stop) stop.disabled = true;
    var status = document.getElementById("mic-status");
    if (status && state.mode === "live") status.textContent = "Microphone is off. Simulator mode is ready with zero permissions.";
  }

  document.getElementById("mic-start").addEventListener("click", startMic);
  document.getElementById("mic-stop").addEventListener("click", stopMic);
  document.getElementById("sensitivity").addEventListener("input", function (event) {
    state.sensitivity = Number(event.target.value) / 100;
  });
  document.getElementById("flash-toggle").addEventListener("change", function (event) {
    state.flash = event.target.checked;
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
