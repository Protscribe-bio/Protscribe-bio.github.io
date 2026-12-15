/* ProtScribe report — reading progress, section highlighting, citation copy. */
(function () {
  "use strict";

  var progress = document.querySelector("[data-progress]");
  var links = Array.prototype.slice.call(document.querySelectorAll("[data-article-links] a"));
  var sections = links
    .map(function (a) {
      var id = a.getAttribute("href").slice(1);
      var el = document.getElementById(id);
      return el ? { link: a, el: el, id: id } : null;
    })
    .filter(Boolean);

  function onScroll() {
    if (progress) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progress.style.width = (pct * 100).toFixed(2) + "%";
    }

    if (!sections.length) return;
    var probe = window.scrollY + (parseInt(getComputedStyle(document.documentElement).scrollPaddingTop, 10) || 120) + 24;
    var current = sections[0];
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].el.offsetTop <= probe) current = sections[i];
    }
    var scroller = document.querySelector("[data-article-links]");
    sections.forEach(function (s) {
      s.link.classList.toggle("is-active", s === current);
    });
    if (scroller && scroller.parentElement) {
      var host = scroller.parentElement;
      if (host.scrollWidth > host.clientWidth) {
        var lr = current.link.getBoundingClientRect();
        var hr = host.getBoundingClientRect();
        if (lr.left < hr.left + 8) host.scrollLeft -= hr.left + 24 - lr.left;
        else if (lr.right > hr.right - 8) host.scrollLeft += lr.right - hr.right + 24;
      }
    }
  }

  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);

  /* smooth anchor without changing the URL hash history */
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute("href").slice(1);
    var el = document.getElementById(id);
    if (!el) return;
    e.preventDefault();
    var header = document.querySelector(".site-header");
    var nav = document.querySelector(".article-nav");
    var offset = (header ? header.offsetHeight : 76) + (nav ? nav.offsetHeight : 54) + 6;
    var top = el.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: top, behavior: "smooth" });
    history.replaceState(null, "", "#" + id);
  });

  /* copy citation */
  var btn = document.querySelector('[data-copy="bibtex"]');
  var source = document.getElementById("bibtex");

  function flash(text) {
    if (!btn) return;
    var original = btn.textContent;
    btn.textContent = text;
    btn.classList.add("is-done");
    window.setTimeout(function () {
      btn.textContent = original;
      btn.classList.remove("is-done");
    }, 1600);
  }

  if (btn && source) {
    btn.addEventListener("click", function () {
      var text = source.textContent;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () {
            flash("Copied");
          },
          function () {
            fallback(text);
          }
        );
      } else {
        fallback(text);
      }
    });
  }

  function fallback(text) {
    var range = document.createRange();
    range.selectNodeContents(source);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    try {
      document.execCommand("copy");
      flash("Copied");
    } catch (err) {
      flash("Press ⌘C");
    }
    sel.removeAllRanges();
  }
})();
