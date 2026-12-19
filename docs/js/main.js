(function () {
  "use strict";

  document.documentElement.classList.add("js");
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

  /* Silent rain-ripple canvas: visual only */
  var rain = document.getElementById("rain-canvas");
  if (rain && rain.getContext) {
    var ctx = rain.getContext("2d");
    var ripples = [];
    var rainW = 0;
    var rainH = 0;

    function sizeRain() {
      var rect = rain.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      rainW = Math.max(1, Math.round(rect.width));
      rainH = Math.max(1, Math.round(rect.height));
      rain.width = Math.round(rainW * dpr);
      rain.height = Math.round(rainH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function paintResting() {
      var cx = rainW * 0.5;
      var cy = rainH * 0.52;
      [18, 36, 58, 84].forEach(function (r, i) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = i % 2 ? "rgba(142, 184, 201, 0.35)" : "rgba(212, 164, 76, 0.42)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });
    }

    function paintStatic() {
      sizeRain();
      ctx.clearRect(0, 0, rainW, rainH);
      paintResting();
    }

    function addRipple(x, y) {
      ripples.push({ x: x, y: y, r: 4, a: 0.55 });
      if (ripples.length > 18) ripples.shift();
    }

    function tickRain() {
      ctx.clearRect(0, 0, rainW, rainH);
      paintResting();
      ripples = ripples.filter(function (rp) {
        rp.r += 1.15;
        rp.a -= 0.012;
        if (rp.a <= 0) return false;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(212, 164, 76," + rp.a + ")";
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r * 0.62, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(142, 184, 201," + rp.a * 0.7 + ")";
        ctx.lineWidth = 1;
        ctx.stroke();
        return true;
      });
      requestAnimationFrame(tickRain);
    }

    sizeRain();
    window.addEventListener("resize", sizeRain);

    if (still) {
      paintStatic();
    } else {
      rain.addEventListener("pointermove", function (event) {
        var rect = rain.getBoundingClientRect();
        addRipple(event.clientX - rect.left, event.clientY - rect.top);
      });
      rain.addEventListener("pointerdown", function (event) {
        var rect = rain.getBoundingClientRect();
        addRipple(event.clientX - rect.left, event.clientY - rect.top);
      });
      tickRain();
    }
  }

  /* Scroll reveal */
  var revealEls = document.querySelectorAll(".reveal");
  function showReveal(el) {
    el.classList.add("is-visible");
  }
  if (!still && "IntersectionObserver" in window) {
    var revealer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            showReveal(entry.target);
            revealer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: "0px 0px -4% 0px" }
    );
    revealEls.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) showReveal(el);
      else revealer.observe(el);
    });
    setTimeout(function () {
      revealEls.forEach(showReveal);
    }, 1200);
  } else {
    revealEls.forEach(showReveal);
  }

  /* Size guide dialog */
  var sizeOpen = document.getElementById("size-guide-open");
  var sizeDialog = document.getElementById("size-guide-dialog");
  var sizeClose = document.getElementById("size-guide-close");
  if (sizeOpen && sizeDialog) {
    sizeOpen.addEventListener("click", function () {
      if (typeof sizeDialog.showModal === "function") sizeDialog.showModal();
      else sizeDialog.setAttribute("open", "");
    });
  }
  if (sizeClose && sizeDialog) {
    sizeClose.addEventListener("click", function () {
      if (typeof sizeDialog.close === "function") sizeDialog.close();
      else sizeDialog.removeAttribute("open");
    });
  }

  /* 3 Dogs 1 Pack sample shop */
  var products = [
    { id: 1, name: "Everyday nylon collar", price: 18, sizes: ["XS", "S", "M", "L", "XL"], cat: "collars", lane: "walk", desc: "Soft webbing, quick-release buckle, D-ring for tags.", slug: "everyday-nylon-collar", alt: "Warm gold nylon dog collar with a black quick-release buckle and brass D-ring, coiled on a dark studio surface" },
    { id: 2, name: "Reflective collar", price: 22, sizes: ["S", "M", "L", "XL"], cat: "collars", lane: "walk", desc: "Reflective thread for early and late walks.", slug: "reflective-collar", alt: "Deep forest green dog collar with silver reflective stripes and brass buckle and D-ring on a dark studio surface" },
    { id: 3, name: "Pack walk leash, 6 ft", price: 26, sizes: ["One size"], cat: "leashes", lane: "walk", desc: "Padded handle and sturdy swivel clip.", slug: "pack-walk-leash-6ft", alt: "Sunset rust nylon dog leash with a padded handle and brass swivel clip on a dark studio surface" },
    { id: 4, name: "Hands-free leash", price: 34, sizes: ["One size"], cat: "leashes", lane: "walk", spec: "Hands-free waist-belt walk system", desc: "Wear it around your waist for runs.", slug: "hands-free-leash", dogSlug: "hands-free-leash-dog", alt: "Hands-free dog leash with a matte charcoal-black padded waist belt, dark charcoal bungee section, saddle-tan nylon strap and brushed brass buckle and swivel clip, on a dark studio surface", dogAlt: "Sable-and-white Rough Collie walking at heel beside a handler in dark charcoal trousers on a Las Vegas desert-dusk path, connected hands-free from a matte charcoal-black padded waist belt with brass buckle through a charcoal bungee and saddle-tan strap with brass swivel clip to the dog's collar" },
    { id: 5, name: "No-pull harness", price: 42, sizes: ["XS", "S", "M", "L", "XL"], cat: "harnesses", lane: "walk", spec: "No-pull brass-hardware harness", desc: "Front and back clips, four adjustment points.", slug: "no-pull-harness", dogSlug: "no-pull-harness-dog", alt: "Matte black and deep forest green padded no-pull dog harness with warm gold reflective piping and brushed brass D-rings, laid flat on a dark studio surface", dogAlt: "Black-and-tan German Shepherd standing alert on a sunlit Red Rock desert trail with Joshua trees, wearing a matte black and deep forest green padded no-pull harness with warm gold piping, black buckles and brushed brass D-rings" },
    { id: 6, name: "Pack bandana", price: 14, sizes: ["S", "M", "L"], cat: "bandanas", lane: "apparel", desc: "Cotton, slides over the collar.", slug: "pack-bandana", dogSlug: "pack-bandana-dog", alt: "Soft warm terracotta cotton dog bandana with cream and gold paisley border, gently draped with an over-collar channel, on a dark studio surface", dogAlt: "Golden retriever with gentle eyes sitting on warm sandstone at golden hour, wearing a soft terracotta cotton bandana with a cream and gold paisley border, red desert rocks behind" },
    { id: 7, name: "Night sky bandana", price: 14, sizes: ["S", "M", "L"], cat: "bandanas", lane: "apparel", desc: "Matches the Dog Pack Tees night print.", slug: "night-sky-bandana", dogSlug: "night-sky-bandana-dog", alt: "Soft midnight charcoal-navy cotton dog bandana with warm gold stars and constellations, gently draped with an over-collar channel, on a dark studio surface", dogAlt: "Black Labrador sitting on a wooden porch at dusk, wearing a midnight charcoal-navy cotton bandana printed with warm gold stars and constellations, string lights glowing behind" },
    { id: 8, name: "Rainy day coat", price: 48, sizes: ["XS", "S", "M", "L", "XL"], cat: "apparel", lane: "apparel", spec: "Weatherproof sherpa rain coat", desc: "Waterproof shell with fleece lining.", slug: "rainy-day-coat", dogSlug: "rainy-day-coat-dog", alt: "Charcoal-black and deep forest green waterproof dog raincoat with warm gold trim and cream sherpa fleece lining, laid open on a dark studio surface", dogAlt: "Golden retriever walking on a wet stone patio in light drizzle, wearing a charcoal-black and deep forest green waterproof raincoat with gold trim and a cream sherpa collar" },
    { id: 9, name: "Pack hoodie for dogs", price: 36, sizes: ["XS", "S", "M", "L"], cat: "apparel", lane: "apparel", spec: "Sleeveless dog hoodie", desc: "Soft fleece, easy to pull on.", slug: "pack-hoodie-for-dogs", dogSlug: "pack-hoodie-for-dogs-dog", alt: "Deep forest green heavy fleece dog hoodie with a warm cream-lined hood and gold drawstrings, sleeveless with short open dog leg holes and a scooped belly hem, laid flat on a dark espresso studio surface", dogAlt: "Apricot Standard Poodle in a natural sporting clip sitting on a warm rug in a sunlit modern living room, wearing a sleeveless deep forest green fleece dog hoodie with a cream-lined hood and gold drawstrings, curly front legs bare" },
    { id: 10, name: "Engraved ID tag", price: 16, sizes: ["One size"], cat: "accessories", lane: "essentials", desc: "Name and phone engraved on the back (\"PACK\").", slug: "engraved-id-tag", alt: "Round brushed brass dog ID tag on a brass split ring on a dark studio surface" },
    { id: 11, name: "Travel bowl", price: 20, sizes: ["One size"], cat: "accessories", lane: "essentials", desc: "Collapsible silicone, clips to a bag.", slug: "travel-bowl", alt: "Collapsible terracotta silicone travel dog bowl with a brass carabiner clip on a dark studio surface" }
  ];

  var currentFilter = "all";
  var globalView = "dog";
  var cardViews = {};

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function pictureMarkup(slug, alt, extraClass) {
    var base = "assets/products/" + slug;
    var bust = "?v=breeds2";
    return (
      '<picture class="' +
      extraClass +
      '">' +
      '<source srcset="' +
      base +
      ".webp" +
      bust +
      '" type="image/webp">' +
      '<img src="' +
      base +
      ".jpg" +
      bust +
      '" alt="' +
      escapeHtml(alt) +
      '" width="720" height="480" loading="lazy" decoding="async">' +
      "</picture>"
    );
  }

  function productPicture(product, view) {
    if (!product.dogSlug) {
      return pictureMarkup(product.slug, product.alt, "shot shot-studio");
    }
    return (
      '<div class="shot shot-studio">' +
      pictureMarkup(product.slug, product.alt, "") +
      "</div>" +
      '<div class="shot shot-dog">' +
      pictureMarkup(product.dogSlug, product.dogAlt, "") +
      "</div>"
    );
  }

  function matchesFilter(product, filter) {
    if (filter === "all") return true;
    if (filter === "on-dog") return Boolean(product.dogSlug);
    if (filter === "walk") return product.lane === "walk";
    if (filter === "apparel") return product.lane === "apparel";
    if (filter === "essentials") return product.lane === "essentials";
    return product.cat === filter;
  }

  function viewFor(product) {
    if (!product.dogSlug) return "studio";
    return cardViews[product.id] || globalView;
  }

  function setCardView(cardEl, product, view) {
    var art = cardEl.querySelector(".product-art");
    if (!art || !product.dogSlug) return;
    cardViews[product.id] = view;
    art.setAttribute("data-view", view);
    cardEl.querySelectorAll(".seg-btn").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.view === view));
    });
  }

  function syncGlobalButtons() {
    document.querySelectorAll("[data-global-view]").forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.globalView === globalView));
    });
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
    currentFilter = filter;
    grid.replaceChildren();
    products
      .filter(function (p) {
        return matchesFilter(p, filter);
      })
      .forEach(function (p) {
        var cardEl = document.createElement("article");
        cardEl.className = "card product";
        cardEl.dataset.category = p.cat;
        cardEl.dataset.productId = String(p.id);
        var sizeId = "size-" + p.id;
        var view = viewFor(p);
        var toggle = "";
        if (p.dogSlug) {
          toggle =
            '<div class="seg-toggle" role="group" aria-label="Preview ' +
            escapeHtml(p.name) +
            '">' +
            '<button type="button" class="seg-btn" data-view="studio" aria-pressed="' +
            String(view === "studio") +
            '">Studio</button>' +
            '<button type="button" class="seg-btn" data-view="dog" aria-pressed="' +
            String(view === "dog") +
            '">On a Dog</button>' +
            "</div>";
        }
        cardEl.innerHTML =
          '<div class="product-art"' +
          (p.dogSlug ? ' data-view="' + view + '"' : "") +
          ">" +
          productPicture(p, view) +
          "</div>" +
          toggle +
          (p.spec ? '<p class="product-spec">' + escapeHtml(p.spec) + "</p>" : "") +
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
        cardEl.querySelectorAll(".seg-btn").forEach(function (btn) {
          btn.addEventListener("click", function () {
            setCardView(cardEl, p, btn.dataset.view);
          });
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
      if (btn.dataset.filter === "on-dog") {
        globalView = "dog";
        products.forEach(function (p) {
          if (p.dogSlug) cardViews[p.id] = "dog";
        });
        syncGlobalButtons();
      }
      renderProducts(btn.dataset.filter);
    });
  });

  document.querySelectorAll("[data-global-view]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      globalView = btn.dataset.globalView;
      products.forEach(function (p) {
        if (p.dogSlug) cardViews[p.id] = globalView;
      });
      syncGlobalButtons();
      renderProducts(currentFilter);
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
