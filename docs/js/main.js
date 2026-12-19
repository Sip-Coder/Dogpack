(function () {
  "use strict";

  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* Mobile menu */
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

  /* Flipping business card */
  var card = document.getElementById("card");
  var hint = document.getElementById("hint");
  var busy = false;

  function swapCard() {
    var flipped = card.classList.toggle("flipped");
    card.setAttribute("aria-pressed", String(flipped));
    if (hint) hint.textContent = flipped ? "Tap the card to flip back" : "Tap the card to flip";
    card.classList.remove("walking");
    if (flipped) {
      void card.offsetWidth;
      card.classList.add("walking");
    }
  }

  function flipCard() {
    if (!card || busy) return;
    if (still) {
      swapCard();
      return;
    }
    busy = true;
    card.classList.remove("opening");
    card.classList.add("turning");
    setTimeout(function () {
      swapCard();
      card.classList.add("opening");
      card.classList.remove("turning");
      setTimeout(function () {
        busy = false;
      }, 340);
    }, 320);
  }

  if (card) {
    card.addEventListener("click", flipCard);
    if (hint) hint.addEventListener("click", flipCard);
    if (still) {
      card.querySelectorAll(".paw").forEach(function (paw) {
        paw.style.opacity = paw.style.getPropertyValue("--o") || "0.2";
      });
    }
  }

  /* YouTube: poster facade until the visitor asks to play */
  var videoPlay = document.getElementById("video-play");
  var videoFrame = document.getElementById("video-frame");

  function mountVideo() {
    if (!videoFrame || videoFrame.querySelector("iframe")) return;
    var iframe = document.createElement("iframe");
    iframe.src = "https://www.youtube-nocookie.com/embed/BEP5ZYDe-u4?autoplay=1&rel=0";
    iframe.title = "Six Airbags Took My Hearing. Then Came Levon.";
    iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    iframe.setAttribute("allowfullscreen", "");
    videoFrame.replaceChildren(iframe);
    iframe.focus();
  }

  if (videoPlay && videoFrame) {
    videoPlay.addEventListener("click", mountVideo);
    videoPlay.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        mountVideo();
      }
    });
  }

  /* Apple Music: load only when asked, so the first paint stays light */
  var loadMusic = document.getElementById("load-music");
  var musicBox = document.getElementById("music-box");
  if (loadMusic && musicBox) {
    loadMusic.addEventListener("click", function () {
      var iframe = document.createElement("iframe");
      iframe.className = "music-player";
      iframe.title = "Apple Music player: Waiting for My Real Life to Begin (Album Version) by Colin Hay";
      iframe.loading = "lazy";
      iframe.allow = "autoplay *; encrypted-media *; fullscreen *; clipboard-write";
      iframe.src = "https://embed.music.apple.com/us/song/65116322";
      musicBox.replaceChildren(iframe);
    });
  }

  /* Pack walks: three dogs, then the GSJ signature */
  var walk = document.getElementById("pack-walk");
  if (walk) {
    var dogs = [
      { id: "levon", cls: "levon-paw", size: 19 },
      { id: "sadie", cls: "sadie-paw", size: 21 },
      { id: "jake", cls: "jake-paw", size: 23 }
    ];

    function placePaw(dog, x, y, rot, delay, mark) {
      var img = document.createElement("img");
      img.src = "assets/paw-print.svg";
      img.alt = "";
      img.className = dog.cls + (mark ? " mark" : "");
      img.style.width = dog.size + "px";
      img.style.height = dog.size + 4 + "px";
      img.style.left = x + "px";
      img.style.top = y + "px";
      img.style.transform = "rotate(" + rot + "deg)";
      walk.appendChild(img);
      if (still) {
        img.classList.add("on");
        return;
      }
      setTimeout(function () {
        img.classList.add("on");
      }, delay);
    }

    function pathPoints(kind, w, h) {
      var pts = [];
      var i;
      if (kind === "levon") {
        for (i = 0; i <= 10; i++) {
          var t = i / 10;
          pts.push([w * (0.08 + t * 0.7), h * (0.78 - t * 0.28) + Math.sin(t * Math.PI * 2) * 28]);
        }
      } else if (kind === "sadie") {
        for (i = 0; i <= 16; i++) {
          var a = Math.PI + (i / 16) * Math.PI * 2;
          pts.push([
            w * 0.5 + Math.pow(Math.sin(a), 3) * w * 0.22,
            h * 0.48 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * h * 0.018
          ]);
        }
      } else {
        for (i = 0; i <= 12; i++) {
          var f = i / 12;
          pts.push([w * 0.5 + Math.sin(f * Math.PI * 2.4) * w * 0.28, h * 0.88 - f * h * 0.7]);
        }
      }
      return pts;
    }

    function gsjPoints(w, h) {
      var g = [];
      var s = [];
      var j = [];
      var i;
      for (i = 0; i <= 10; i++) {
        var t = i / 10;
        g.push([w * (0.42 - Math.sin(t * Math.PI) * 0.16), h * (0.22 + t * 0.28)]);
      }
      for (i = 0; i <= 8; i++) {
        var u = i / 8;
        s.push([w * (0.5 + Math.sin(u * Math.PI * 2) * 0.08), h * (0.42 + u * 0.16)]);
      }
      for (i = 0; i <= 8; i++) {
        var v = i / 8;
        j.push([w * 0.62, h * (0.28 + v * 0.34)]);
      }
      j.push([w * 0.56, h * 0.66], [w * 0.5, h * 0.62]);
      return { g: g, s: s, j: j };
    }

    function playWalk() {
      walk.replaceChildren();
      var w = walk.clientWidth;
      var h = walk.clientHeight;
      var delay = 0;
      dogs.forEach(function (dog, di) {
        pathPoints(dog.id, w, h).forEach(function (pt, i) {
          placePaw(dog, pt[0], pt[1], (i % 2 ? 18 : -12) + di * 6, delay, false);
          delay += still ? 0 : 90;
        });
        delay += still ? 0 : 280;
      });
      var mark = gsjPoints(w, h);
      mark.g.forEach(function (pt, i) {
        placePaw(dogs[0], pt[0], pt[1], -20, delay + i * (still ? 0 : 70), true);
      });
      mark.s.forEach(function (pt, i) {
        placePaw(dogs[1], pt[0], pt[1], 10, delay + 400 + i * (still ? 0 : 70), true);
      });
      mark.j.forEach(function (pt, i) {
        placePaw(dogs[2], pt[0], pt[1], 80, delay + 800 + i * (still ? 0 : 70), true);
      });
    }

    if (still) {
      playWalk();
    } else if ("IntersectionObserver" in window) {
      var started = false;
      new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting && !started) {
          started = true;
          setTimeout(playWalk, 600);
        }
      }).observe(walk);
    } else {
      playWalk();
    }
  }

  /* 3 Dogs 1 Pack sample shop */
  var products = [
    { id: 1, name: "Everyday nylon collar", price: 18, sizes: ["XS", "S", "M", "L", "XL"], cat: "collars", desc: "Soft webbing, quick-release buckle, D-ring for tags.", art: "collar" },
    { id: 2, name: "Reflective collar", price: 22, sizes: ["S", "M", "L", "XL"], cat: "collars", desc: "Reflective thread for early and late walks.", art: "collar" },
    { id: 3, name: "Pack walk leash, 6 ft", price: 26, sizes: ["One size"], cat: "leashes", desc: "Padded handle and sturdy swivel clip.", art: "leash" },
    { id: 4, name: "Hands-free leash", price: 34, sizes: ["One size"], cat: "leashes", desc: "Wear it around your waist for runs.", art: "leash" },
    { id: 5, name: "No-pull harness", price: 42, sizes: ["XS", "S", "M", "L", "XL"], cat: "harnesses", desc: "Front and back clips, four adjustment points.", art: "harness" },
    { id: 6, name: "Pack bandana", price: 14, sizes: ["S", "M", "L"], cat: "bandanas", desc: "Cotton, slides over the collar.", art: "bandana" },
    { id: 7, name: "Night sky bandana", price: 14, sizes: ["S", "M", "L"], cat: "bandanas", desc: "Matches the Dog Pack Tees night print.", art: "bandana" },
    { id: 8, name: "Rainy day coat", price: 48, sizes: ["XS", "S", "M", "L", "XL"], cat: "apparel", desc: "Waterproof shell with fleece lining.", art: "coat" },
    { id: 9, name: "Pack hoodie for dogs", price: 36, sizes: ["XS", "S", "M", "L"], cat: "apparel", desc: "Soft fleece, easy to pull on.", art: "hoodie" },
    { id: 10, name: "Engraved ID tag", price: 16, sizes: ["One size"], cat: "accessories", desc: "Name and phone engraved on the back (\"PACK\").", art: "tag" },
    { id: 11, name: "Travel bowl", price: 20, sizes: ["One size"], cat: "accessories", desc: "Collapsible silicone, clips to a bag.", art: "bowl" }
  ];

  function artSvg(kind) {
    var common = 'viewBox="0 0 120 120" aria-hidden="true"';
    if (kind === "collar") {
      return '<svg ' + common + '><ellipse cx="60" cy="62" rx="38" ry="22" fill="none" stroke="#eab96a" stroke-width="10"/><rect x="52" y="78" width="16" height="18" rx="3" fill="#c9a764"/></svg>';
    }
    if (kind === "leash") {
      return '<svg ' + common + '><path d="M28 88c18-40 46-52 64-28" fill="none" stroke="#e07a4a" stroke-width="8" stroke-linecap="round"/><circle cx="28" cy="90" r="10" fill="#f3d6a7"/><rect x="84" y="52" width="14" height="10" rx="2" fill="#c9a764"/></svg>';
    }
    if (kind === "harness") {
      return '<svg ' + common + '><path d="M30 40h60v18H30z" fill="#c43d7a"/><path d="M38 58v28h16V58zm28 0v28h16V58z" fill="#e07a4a"/><circle cx="60" cy="48" r="6" fill="#f3d6a7"/></svg>';
    }
    if (kind === "bandana") {
      return '<svg ' + common + '><path d="M20 38h80L60 96z" fill="#5b2d8a"/><circle cx="60" cy="52" r="6" fill="#eab96a"/></svg>';
    }
    if (kind === "coat") {
      return '<svg ' + common + '><path d="M34 34h52l10 18v40H24V52z" fill="#3d6d8a"/><rect x="52" y="34" width="16" height="58" fill="#eab96a"/></svg>';
    }
    if (kind === "hoodie") {
      return '<svg ' + common + '><path d="M40 30c0-10 40-10 40 0v10H40z" fill="#c9a764"/><path d="M28 44h64v46H28z" fill="#a94e35"/><rect x="52" y="58" width="16" height="20" rx="4" fill="#f1e6d9"/></svg>';
    }
    if (kind === "tag") {
      return '<svg ' + common + '><circle cx="60" cy="64" r="28" fill="#c9a764"/><circle cx="60" cy="40" r="6" fill="none" stroke="#f3d6a7" stroke-width="4"/><text x="60" y="70" text-anchor="middle" font-size="12" fill="#1a1210" font-family="sans-serif">PACK</text></svg>';
    }
    return '<svg ' + common + '><ellipse cx="60" cy="70" rx="34" ry="16" fill="#e07a4a"/><ellipse cx="60" cy="62" rx="28" ry="12" fill="#f3d6a7"/><rect x="86" y="48" width="10" height="18" rx="3" fill="#c9a764"/></svg>';
  }

  var grid = document.getElementById("product-grid");
  var bag = [];
  var bagCount = document.getElementById("bag-count");
  var bagPanel = document.getElementById("bag-panel");
  var bagList = document.getElementById("bag-list");
  var bagToggle = document.getElementById("bag-toggle");
  var bagClose = document.getElementById("bag-close");

  function renderProducts(filter) {
    if (!grid) return;
    grid.replaceChildren();
    products
      .filter(function (p) {
        return filter === "all" || p.cat === filter;
      })
      .forEach(function (p) {
        var cardEl = document.createElement("article");
        cardEl.className = "card product";
        cardEl.dataset.category = p.cat;
        var sizeId = "size-" + p.id;
        cardEl.innerHTML =
          '<div class="product-art">' +
          artSvg(p.art) +
          "</div>" +
          '<p class="sample-tag">Sample preview</p>' +
          "<h3>" +
          p.name +
          "</h3>" +
          "<p>" +
          p.desc +
          "</p>" +
          "<p><strong>$" +
          p.price +
          "</strong> · sample price</p>" +
          '<label for="' +
          sizeId +
          '">Size</label>' +
          '<select id="' +
          sizeId +
          '">' +
          p.sizes
            .map(function (s) {
              return "<option>" + s + "</option>";
            })
            .join("") +
          "</select>" +
          '<button type="button" class="btn btn-solid add-bag">Add to bag</button>';
        cardEl.querySelector(".add-bag").addEventListener("click", function () {
          var size = cardEl.querySelector("select").value;
          bag.push({ name: p.name, size: size, price: p.price });
          updateBag();
        });
        grid.appendChild(cardEl);
      });
  }

  function updateBag() {
    if (bagCount) bagCount.textContent = String(bag.length);
    if (!bagList) return;
    bagList.replaceChildren();
    bag.forEach(function (item, index) {
      var li = document.createElement("li");
      li.innerHTML =
        "<span>" +
        item.name +
        " · " +
        item.size +
        " · $" +
        item.price +
        '</span><button type="button" class="remove" aria-label="Remove ' +
        item.name +
        ' from bag">Remove</button>';
      li.querySelector(".remove").addEventListener("click", function () {
        bag.splice(index, 1);
        updateBag();
      });
      bagList.appendChild(li);
    });
  }

  document.querySelectorAll(".filter-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".filter-btn").forEach(function (other) {
        other.setAttribute("aria-pressed", "false");
      });
      btn.setAttribute("aria-pressed", "true");
      renderProducts(btn.dataset.filter);
    });
  });

  if (bagToggle && bagPanel) {
    bagToggle.addEventListener("click", function () {
      var open = bagPanel.hasAttribute("hidden");
      if (open) bagPanel.removeAttribute("hidden");
      else bagPanel.setAttribute("hidden", "");
      bagToggle.setAttribute("aria-expanded", String(open));
    });
  }
  if (bagClose && bagPanel) {
    bagClose.addEventListener("click", function () {
      bagPanel.setAttribute("hidden", "");
      if (bagToggle) bagToggle.setAttribute("aria-expanded", "false");
    });
  }

  renderProducts("all");
  updateBag();
})();
