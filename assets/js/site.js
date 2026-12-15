/* ProtScribe — shared site behaviour: header state, nav, reveals, work filters. */
(function () {
  "use strict";

  var header = document.querySelector("[data-header]");
  var nav = document.getElementById("site-nav");
  var toggle = document.querySelector("[data-nav-toggle]");

  /* sticky header hairline */
  function onScroll() {
    if (!header) return;
    header.classList.toggle("is-stuck", window.scrollY > 8);
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* mobile nav */
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  /* scroll reveals */
  var reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduce || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) {
      el.classList.add("is-in");
    });
  } else {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    reveals.forEach(function (el, i) {
      el.style.transitionDelay = Math.min(i * 55, 330) + "ms";
      io.observe(el);
    });
  }

  /* ------------------------------------------------------------ work filters */

  var grid = document.getElementById("work-grid");
  if (!grid) return;

  var cards = Array.prototype.slice.call(grid.querySelectorAll(".work-card"));
  var yearButtons = Array.prototype.slice.call(document.querySelectorAll("[data-filter-year]"));
  var catButtons = Array.prototype.slice.call(document.querySelectorAll("[data-filter-category]"));
  var clear = document.querySelector("[data-filter-clear]");
  var status = document.querySelector("[data-filter-status]");

  function pressed(buttons) {
    return buttons.filter(function (b) {
      return b.getAttribute("aria-pressed") === "true";
    });
  }

  function apply() {
    var years = pressed(yearButtons).map(function (b) {
      return b.getAttribute("data-filter-year");
    });
    var cats = pressed(catButtons).map(function (b) {
      return b.getAttribute("data-filter-category");
    });

    var shown = 0;
    cards.forEach(function (card) {
      var okYear = years.length === 0 || years.indexOf(card.getAttribute("data-year")) !== -1;
      var okCat = cats.length === 0 || cats.indexOf(card.getAttribute("data-category")) !== -1;
      var visible = okYear && okCat;
      card.classList.toggle("is-hidden", !visible);
      if (visible) shown += 1;
    });

    var active = years.length + cats.length > 0;
    if (clear) clear.disabled = !active;
    if (status) {
      status.textContent = active
        ? shown + (shown === 1 ? " work matches" : " works match")
        : "";
    }
  }

  function bind(buttons, attr) {
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var on = btn.getAttribute("aria-pressed") === "true";
        btn.setAttribute("aria-pressed", String(!on));
        apply();
      });
    });
  }

  bind(yearButtons, "data-filter-year");
  bind(catButtons, "data-filter-category");

  if (clear) {
    clear.addEventListener("click", function () {
      yearButtons.concat(catButtons).forEach(function (b) {
        b.setAttribute("aria-pressed", "false");
      });
      apply();
    });
  }

  apply();
})();
