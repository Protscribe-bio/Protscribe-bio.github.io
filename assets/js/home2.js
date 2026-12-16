/* Gen-2 home orchestrator: stage progress, act reveals, scene hand-off. */
(function () {
  "use strict";

  var stage = document.getElementById("stage");
  var canvas = document.getElementById("gl");
  if (!stage || !canvas) return;

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var isMobile = window.matchMedia("(max-width: 820px)").matches;

  var acts = Array.prototype.slice.call(document.querySelectorAll(".act"));
  var actInner = acts.map(function (a) {
    return Array.prototype.slice.call(a.querySelectorAll(".act-inner > *"));
  });

  var scene = null;
  var progress = 0;
  var targetProgress = 0;
  var visible = true;
  var pointer = { x: 0, y: 0 };
  var pointerTarget = { x: 0, y: 0 };

  /* ------------------------------------------------------------ scene boot */

  function boot() {
    if (reduce || !supportsWebGL()) {
      document.body.classList.add("no-gl");
      return;
    }
    import("./protein-scene.js")
      .then(function (mod) {
        return mod.createProteinScene(canvas);
      })
      .then(function (instance) {
        scene = instance;
        window.__scene = instance;
        scene.setProgress(progress);
        if (isMobile) {
          document.body.classList.add("is-mobile-scene");
        }
      })
      .catch(function (err) {
        console.warn("[stage] falling back:", err);
        document.body.classList.add("no-gl");
      });
  }

  function supportsWebGL() {
    try {
      var c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
    } catch (e) {
      return false;
    }
  }

  /* -------------------------------------------------------------- progress */

  function readScroll() {
    var rect = stage.getBoundingClientRect();
    var total = stage.offsetHeight - window.innerHeight;
    if (total <= 0) return 0;
    return Math.max(0, Math.min(1, -rect.top / total));
  }

  function paint() {
    // smooth the value so scroll steps never look like jumps
    progress += (targetProgress - progress) * 0.12;
    if (Math.abs(targetProgress - progress) < 0.0005) progress = targetProgress;

    pointer.x += (pointerTarget.x - pointer.x) * 0.08;
    pointer.y += (pointerTarget.y - pointer.y) * 0.08;

    var marks = actMarks();
    var locked = typeof window.__lockProgress === "number" ? window.__lockProgress : null;
    if (locked !== null) progress = locked;

    acts.forEach(function (act, i) {
      var local = (progress - marks[i]) * 3 + 0.5; // 0..1 centred on the act
      var visibleSpan = 0.62;
      var a = clamp01((local - 0.5) * 2 / visibleSpan + 0.5);
      var out = clamp01(1 - Math.abs(local - 0.5) * 2 / visibleSpan);
      var yo = (0.5 - local) * 26;

      actInner[i].forEach(function (el, k) {
        var d = Math.max(0, Math.min(1, out * 1.25 - k * 0.06));
        el.style.opacity = d.toFixed(3);
        el.style.transform = "translate3d(0," + (yo * (0.6 + k * 0.12)).toFixed(2) + "px,0)";
      });
      act.style.pointerEvents = out > 0.6 ? "auto" : "none";
    });

    if (scene) {
      scene.setProgress(progress);
      scene.setPointer(pointer.x, pointer.y);
    }
  }

  function loop() {
    paint();
    requestAnimationFrame(loop);
  }

  function onScroll() {
    targetProgress = readScroll();
  }

  function onPointer(e) {
    var w = window.innerWidth;
    var h = window.innerHeight;
    pointerTarget.x = (e.clientX / w - 0.5) * 1.6;
    pointerTarget.y = (e.clientY / h - 0.5) * 1.2;
  }

  function actMarks() {
    var total = Math.max(1, stage.offsetHeight - window.innerHeight);
    return acts.map(function (a) {
      return Math.max(0, Math.min(1, a.offsetTop / total));
    });
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  /* --------------------------------------------------------------- wiring */

  targetProgress = readScroll();
  progress = targetProgress;
  onScroll();
  paint();
  requestAnimationFrame(loop);

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", function () {
    targetProgress = readScroll();
    if (scene) scene.resize();
  });
  if (!isMobile) window.addEventListener("pointermove", onPointer, { passive: true });

  // pause the render loop when the stage is off screen
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      function (entries) {
        visible = entries[0].isIntersecting;
        canvas.style.animationPlayState = visible ? "running" : "paused";
      },
      { threshold: 0 }
    ).observe(stage);
  }

  // deep links (#works, #film) should not fight the sticky stage
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href").slice(1);
    var el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", "#" + id);
  });

  boot();
})();
