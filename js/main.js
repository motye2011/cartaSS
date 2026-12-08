/* ==========================================================================
   CARTA PARA SHOPHI
   Entrada cinematográfica, pétalos, escritura progresiva, capítulos y música.
   ========================================================================== */
(() => {
  "use strict";

  const $ = (selector, context = document) => context.querySelector(selector);
  const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const random = (min, max) => min + Math.random() * (max - min);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const body = document.body;
  const main = $("#carta");
  const cover = $("#portada");
  const openButton = $("#open-letter");
  const chapterNav = $("#chapter-nav");
  const soundButton = $("#sound-toggle");
  const soundLabel = $(".sound-toggle__label", soundButton);
  const progressBar = $("#scroll-progress span");
  const heartButton = $("#gold-heart");
  const rereadButton = $("#reread");

  const navItems = $$(".chapter-nav__item");
  const sections = [
    "inicio",
    "capitulo-1",
    "capitulo-2",
    "capitulo-3",
    "capitulo-4",
    "promesa",
    "cierre"
  ].map((id) => document.getElementById(id)).filter(Boolean);

  const MOOD_BY_SECTION = {
    inicio: "intro",
    "capitulo-1": "ch1",
    "capitulo-2": "ch2",
    "capitulo-3": "ch3",
    "capitulo-4": "ch4",
    promesa: "promise",
    cierre: "close"
  };

  let hasEntered = false;
  let isTransitioning = false;
  let activeSection = "inicio";
  let revealObserver = null;
  let typewriterObserver = null;
  let hasStartedPetals = false;
  let coverVisible = true;

  /* ------------------------------------------------------------------------
     Preparación inicial
     ------------------------------------------------------------------------ */
  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }
  window.scrollTo(0, 0);

  main.inert = true;
  main.setAttribute("aria-hidden", "true");
  chapterNav.inert = true;
  chapterNav.setAttribute("aria-hidden", "true");

  buildTypewriters();

  /* ------------------------------------------------------------------------
     Abrir la carta
     ------------------------------------------------------------------------ */
  function openLetter() {
    if (hasEntered || isTransitioning) return;
    hasEntered = true;
    isTransitioning = true;
    openButton.disabled = true;

    cover.classList.add("is-opening");
    cover.classList.remove("is-returning");
    body.classList.add("is-opening");

    if (score.enabled && !score.muted) {
      score.setMood("intro");
    }

    window.setTimeout(() => {
      initReveals();
      initTypewriters();
      initPetals();
      updateScrollUI();
    }, reduceMotion.matches ? 60 : 320);

    window.setTimeout(() => {
      cover.classList.add("is-done");
      cover.inert = true;
      cover.setAttribute("aria-hidden", "true");

      body.classList.remove("is-opening");
      body.classList.add("is-entered");
      body.classList.remove("is-locked");

      main.inert = false;
      main.removeAttribute("aria-hidden");
      main.setAttribute("tabindex", "-1");

      chapterNav.inert = false;
      chapterNav.removeAttribute("aria-hidden");

      updateScrollUI();
      isTransitioning = false;
      coverVisible = false;

      window.setTimeout(() => {
        main.focus({ preventScroll: true });
      }, 80);
    }, reduceMotion.matches ? 950 : 2100);
  }

  openButton.addEventListener("click", openLetter);

  /* ------------------------------------------------------------------------
     Volver a la portada
     ------------------------------------------------------------------------ */
  function returnToCover() {
    if (isTransitioning) return;
    isTransitioning = true;
    rereadButton.disabled = true;
    openButton.disabled = true;
    coverVisible = true;

    if (score.enabled && !score.muted) {
      score.setMood("cover");
    }

    window.scrollTo(0, 0);

    cover.classList.remove("is-done");
    cover.classList.remove("is-opening");
    cover.classList.add("is-returning");    cover.inert = false;
    cover.removeAttribute("aria-hidden");

    body.classList.add("is-returning");
    body.classList.add("is-locked");
    body.classList.remove("is-entered");
    body.classList.remove("is-opening");

    main.inert = true;
    main.setAttribute("aria-hidden", "true");
    chapterNav.inert = true;
    chapterNav.setAttribute("aria-hidden", "true");

    window.setTimeout(() => {
      resetReading();
      body.classList.remove("is-returning");
      openButton.disabled = false;
      rereadButton.disabled = false;
      hasEntered = false;
      isTransitioning = false;
      openButton.focus({ preventScroll: true });
    }, reduceMotion.matches ? 160 : 1250);
  }

  rereadButton.addEventListener("click", returnToCover);

  /* ------------------------------------------------------------------------
     Revelados al hacer scroll
     ------------------------------------------------------------------------ */
  function initReveals() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }

    const items = $$(".reveal");

    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }

    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, {
      threshold: 0.12,
      rootMargin: "0px 0px -7% 0px"
    });

    // Lo que ya está en pantalla se revela bajo la portada, para que la
    // carta aparezca completa en cuanto se abren las dos hojas.
    items.forEach((item) => {
      const rect = item.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        item.classList.add("is-visible", "is-instant");
      } else {
        revealObserver.observe(item);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Escritura progresiva
     ------------------------------------------------------------------------ */
  function buildTypewriters() {
    $$(".typewriter[data-typewriter]").forEach((element) => {
      if (element.dataset.built === "true") return;

      const text = (element.dataset.typewriter || element.textContent || "").trim();
      if (!text) return;

      const accessible = document.createElement("span");
      accessible.className = "sr-only";
      accessible.textContent = text;

      const visual = document.createElement("span");
      visual.className = "tw-visual";
      visual.setAttribute("aria-hidden", "true");

      let index = 0;
      const words = text.split(/\s+/);

      words.forEach((word, wordIndex) => {
        const wordSpan = document.createElement("span");
        wordSpan.className = "tw-word";

        for (const character of word) {
          const charSpan = document.createElement("span");
          charSpan.className = "tw-char";
          charSpan.textContent = character;
          charSpan.style.setProperty("--i", String(index));
          index += 1;
          wordSpan.appendChild(charSpan);
        }

        visual.appendChild(wordSpan);

        if (wordIndex < words.length - 1) {
          visual.appendChild(document.createTextNode(" "));
        }
      });

      element.textContent = "";
      element.appendChild(accessible);
      element.appendChild(visual);
      element.dataset.charCount = String(index);
      element.dataset.built = "true";
    });
  }

  function startTypewriter(element) {
    if (element.classList.contains("is-typing") || element.classList.contains("is-typed")) {
      return;
    }

    element.classList.add("is-typing");

    const charCount = Number(element.dataset.charCount) || 0;
    const total = charCount * 34 + 850;

    window.setTimeout(() => {
      element.classList.remove("is-typing");
      element.classList.add("is-typed");
    }, total);
  }

  function initTypewriters() {
    if (typewriterObserver) {
      typewriterObserver.disconnect();
      typewriterObserver = null;
    }

    const typewriters = $$(".typewriter[data-typewriter]");

    if (reduceMotion.matches || !("IntersectionObserver" in window)) {
      typewriters.forEach((element) => element.classList.add("is-typed"));
      return;
    }

    typewriterObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        startTypewriter(entry.target);
        typewriterObserver.unobserve(entry.target);
      });
    }, {
      threshold: 0.45,
      rootMargin: "0px 0px -8% 0px"
    });

    typewriters.forEach((element) => typewriterObserver.observe(element));
  }

  /* ------------------------------------------------------------------------
     Capítulos y progreso
     ------------------------------------------------------------------------ */
  function setActiveSection(id) {
    navItems.forEach((item) => {
      const isActive = item.dataset.target === id;
      item.classList.toggle("is-active", isActive);
      if (isActive) {
        item.setAttribute("aria-current", "location");
      } else {
        item.removeAttribute("aria-current");
      }
    });
  }

  function updateActiveSection() {
    if (!sections.length) return;

    const marker = window.scrollY + window.innerHeight * 0.4;
    let current = sections[0];

    sections.forEach((section) => {
      if (section.offsetTop <= marker) current = section;
    });

    if (current.id === activeSection) return;

    activeSection = current.id;
    setActiveSection(activeSection);

    if (score.enabled && !score.muted) {
      score.setMood(MOOD_BY_SECTION[activeSection] || "intro");
    }
  }

  function updateProgress() {
    if (!progressBar) return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const progress = scrollable > 0 ? window.scrollY / scrollable : 0;
    progressBar.style.transform = `scaleX(${clamp(progress, 0, 1)})`;
  }

  function updateScrollUI() {
    updateProgress();
    updateActiveSection();
  }

  let scrollTicking = false;

  window.addEventListener("scroll", () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      updateScrollUI();
      scrollTicking = false;
    });
  }, { passive: true });

  window.addEventListener("resize", updateScrollUI, { passive: true });

  function resetReading() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
    if (typewriterObserver) {
      typewriterObserver.disconnect();
      typewriterObserver = null;
    }

    $$(".reveal.is-visible").forEach((element) => element.classList.remove("is-visible", "is-instant"));
    $$(".typewriter").forEach((element) => {
      element.classList.remove("is-typing", "is-typed");
    });

    activeSection = "inicio";
    setActiveSection("inicio");
    updateProgress();
  }

  /* ------------------------------------------------------------------------
     Pétalos y polvo dorado
     ------------------------------------------------------------------------ */
  function initPetals() {
    if (hasStartedPetals) return;
    hasStartedPetals = true;

    const canvas = $("#petal-canvas");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const colors = [
      ["#310d19", "#6b2838"],
      ["#240912", "#521c2a"],
      ["#4a1220", "#7a2233"],
      ["#1d060d", "#451522"],
      ["#5d1c2b", "#8a3042"]
    ];

    let width = 0;
    let height = 0;
    let dpr = 1;
    let petals = [];
    let dust = [];
    let animationFrame = 0;
    let lastTime = performance.now();
    let isRunning = false;

    class Petal {
      constructor(initial = false) {
        this.reset(initial);
      }

      reset(initial = false) {
        const palette = colors[Math.floor(Math.random() * colors.length)];
        this.x = random(-40, width + 40);
        this.y = initial ? random(-height * 0.3, height) : random(-150, -30);
        this.size = random(5, 12) * (width < 640 ? 0.82 : 1);
        this.speed = random(10, 32);
        this.sway = random(6, 26);
        this.phase = random(0, Math.PI * 2);
        this.phaseSpeed = random(0.16, 0.48);
        this.rotation = random(0, Math.PI * 2);
        this.rotationSpeed = random(-0.5, 0.5);
        this.alpha = random(0.16, 0.48);
        this.depth = random(0.7, 1.1);
        this.color = palette[1];
        this.edge = palette[0];
      }

      update(dt, time) {
        this.phase += this.phaseSpeed * dt;
        this.y += this.speed * dt * this.depth;
        this.x += Math.sin(this.phase + time * 0.0002) * this.sway * dt;
        this.rotation += this.rotationSpeed * dt;

        if (this.y > height + 80 || this.x < -120 || this.x > width + 120) {
          this.reset(false);
        }
      }

      draw() {
        const w = this.size * this.depth;
        const h = w * 1.4;

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.globalAlpha = this.alpha;
        ctx.shadowColor = "rgba(0, 0, 0, .45)";
        ctx.shadowBlur = 5 * this.depth;
        ctx.shadowOffsetY = 2;

        ctx.beginPath();
        ctx.moveTo(0, -h * 0.5);
        ctx.bezierCurveTo(w * 0.7, -h * 0.28, w * 0.62, h * 0.3, 0, h * 0.5);
        ctx.bezierCurveTo(-w * 0.62, h * 0.3, -w * 0.7, -h * 0.28, 0, -h * 0.5);
        ctx.closePath();
        ctx.fillStyle = this.color;
        ctx.fill();

        ctx.shadowColor = "transparent";
        ctx.strokeStyle = "rgba(232, 220, 197, .11)";
        ctx.lineWidth = 0.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, -h * 0.33);
        ctx.quadraticCurveTo(-w * 0.1, 0, 0, h * 0.28);
        ctx.strokeStyle = "rgba(232, 220, 197, .13)";
        ctx.lineWidth = 0.5;
        ctx.stroke();

        ctx.restore();
      }
    }

    class Dust {
      constructor(initial = false) {
        this.x = random(0, width);
        this.y = initial ? random(0, height) : height + random(0, 100);
        this.size = random(0.35, 1.2);
        this.speed = random(4, 12);
        this.drift = random(-4, 4);
        this.phase = random(0, Math.PI * 2);
        this.alpha = random(0.08, 0.3);
      }

      update(dt) {
        this.y -= this.speed * dt;
        this.x += this.drift * dt;
        this.phase += dt * 0.7;

        if (this.y < -20) {
          this.x = random(0, width);
          this.y = height + random(0, 100);
          this.alpha = random(0.08, 0.3);
        }
      }

      draw(time) {
        const twinkle = 0.65 + Math.sin(this.phase + time * 0.001) * 0.35;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(224, 200, 150, ${this.alpha * twinkle})`;
        ctx.fill();
      }
    }

    function spawn() {
      const base = width < 600 ? 9 : width < 1100 ? 14 : 20;
      const dustCount = width < 600 ? 10 : 16;
      petals = Array.from({ length: base }, () => new Petal(true));
      dust = Array.from({ length: dustCount }, () => new Dust(true));
    }

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      spawn();
    }

    function draw(time) {
      if (!isRunning) return;
      const dt = Math.min((time - lastTime) / 1000, 0.05);
      lastTime = time;

      ctx.clearRect(0, 0, width, height);

      dust.forEach((particle) => {
        particle.update(dt);
        particle.draw(time);
      });

      petals.forEach((petal) => {
        petal.update(dt, time);
        petal.draw();
      });

      animationFrame = window.requestAnimationFrame(draw);
    }

    function start() {
      if (isRunning || reduceMotion.matches) return;
      isRunning = true;
      lastTime = performance.now();
      animationFrame = window.requestAnimationFrame(draw);
    }

    function stop() {
      isRunning = false;
      window.cancelAnimationFrame(animationFrame);
      ctx.clearRect(0, 0, width, height);
    }

    resize();
    start();

    let resizeTimer = 0;
    window.addEventListener("resize", () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 180);
    }, { passive: true });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    });

    reduceMotion.addEventListener("change", (event) => {
      if (event.matches) stop();
      else start();
    });
  }

  /* ------------------------------------------------------------------------
     Luz que sigue al cursor
     ------------------------------------------------------------------------ */
  function initCursorGlow() {
    if (!finePointer.matches) return;

    const glow = $("#cursor-glow");
    if (!glow) return;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let currentX = targetX;
    let currentY = targetY;
    let visible = false;
    let frame = 0;

    window.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch") return;
      targetX = event.clientX;
      targetY = event.clientY;

      if (!visible) {
        visible = true;
        glow.classList.add("is-visible");
      }
    }, { passive: true });

    document.addEventListener("mouseleave", () => {
      visible = false;
      glow.classList.remove("is-visible");
    });

    function follow() {
      currentX += (targetX - currentX) * 0.1;
      currentY += (targetY - currentY) * 0.1;
      glow.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
      frame = window.requestAnimationFrame(follow);
    }

    follow();
  }

  /* ------------------------------------------------------------------------
     Paralaje muy leve en la portada
     ------------------------------------------------------------------------ */
  function initCoverParallax() {
    if (!finePointer.matches) return;

    const content = $(".cover__content");
    if (!content) return;

    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;

    cover.addEventListener("pointermove", (event) => {
      if (cover.classList.contains("is-done") || cover.classList.contains("is-opening")) return;

      pointerX = (event.clientX / window.innerWidth) - 0.5;
      pointerY = (event.clientY / window.innerHeight) - 0.5;

      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        content.style.transform = `translate3d(${pointerX * 7}px, ${pointerY * 6}px, 0)`;
        frame = 0;
      });
    }, { passive: true });

    cover.addEventListener("pointerleave", () => {
      content.style.transition = "transform 1.2s var(--ease)";
      content.style.transform = "translate3d(0, 0, 0)";
      window.setTimeout(() => {
        content.style.transition = "";
      }, 1250);
    });
  }

  /* ------------------------------------------------------------------------
     Música
     ------------------------------------------------------------------------ */
  const score = new CartaScore();

  function updateSoundButton(isPlaying) {
    soundButton.setAttribute("aria-pressed", String(isPlaying));
    soundButton.setAttribute(
      "aria-label",
      isPlaying ? "Desactivar música ambiental" : "Activar música ambiental"
    );
    if (soundLabel) {
      soundLabel.textContent = isPlaying ? "Silencio" : "Música";
    }
  }

  if (!score.supported) {
    soundButton.disabled = true;
    soundButton.setAttribute("aria-label", "Este navegador no admite música ambiental");
    if (soundLabel) soundLabel.textContent = "Sin audio";
  } else {
    soundButton.addEventListener("click", async () => {
      soundButton.disabled = true;
      try {
        const isPlaying = await score.toggle();
        updateSoundButton(Boolean(isPlaying));
        if (isPlaying) {
          score.setMood(coverVisible ? "cover" : (MOOD_BY_SECTION[activeSection] || "intro"), true);
        }
      } catch (error) {
        updateSoundButton(false);
      } finally {
        soundButton.disabled = false;
      }
    });

    document.addEventListener("visibilitychange", () => {
      score.suspendForVisibility();
    });

    reduceMotion.addEventListener("change", (event) => {
      score.setReduced(event.matches);
    });
  }

  /* ------------------------------------------------------------------------
     Corazón
     ------------------------------------------------------------------------ */
  if (heartButton) {
    heartButton.addEventListener("click", () => {
      heartButton.classList.remove("is-beating");
      void heartButton.offsetWidth;
      heartButton.classList.add("is-beating");

      const sparks = $$(".heart-spark", heartButton);
      sparks.forEach((spark) => spark.remove());

      for (let index = 0; index < 10; index += 1) {
        const spark = document.createElement("span");
        spark.className = "heart-spark";
        spark.style.setProperty("--a", `${index * 36 + random(-10, 10)}deg`);
        spark.style.setProperty("--d", `${random(0, 180)}ms`);
        heartButton.appendChild(spark);
      }

      window.setTimeout(() => {
        heartButton.classList.remove("is-beating");
        $$(".heart-spark", heartButton).forEach((spark) => spark.remove());
      }, 1500);

      if (score.enabled && !score.muted) {
        score.heartbeat();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Inicio
     ------------------------------------------------------------------------ */
  initCursorGlow();
  initCoverParallax();
  setActiveSection("inicio");
  updateProgress();
})();
