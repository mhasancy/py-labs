// Shared behaviour for the R1 mockups. Plain script, no dependencies, no network.
// Production would use Motion and GSAP; this only shows the feel of each effect.
(function () {
  var root = document.documentElement;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || new URLSearchParams(location.search).has("reduce");
  root.classList.toggle("reduce-motion", reduced);
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  // Theme: dark by default (same as the app), remembered for the mockups only.
  var saved = null;
  try { saved = localStorage.getItem("pylabs-mock-theme"); } catch (e) {}
  root.classList.toggle("dark", saved ? saved === "dark" : root.getAttribute("data-default-theme") !== "light");
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-theme-toggle]");
    if (!t) return;
    var dark = root.classList.toggle("dark");
    try { localStorage.setItem("pylabs-mock-theme", dark ? "dark" : "light"); } catch (err) {}
    t.setAttribute("aria-pressed", String(dark));
  });

  function ready(fn) { if (document.readyState !== "loading") fn(); else document.addEventListener("DOMContentLoaded", fn); }

  ready(function () {
    document.querySelectorAll("[data-theme-toggle]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(root.classList.contains("dark")));
    });
    document.querySelectorAll("[data-motion-toggle]").forEach(function (button) {
      button.setAttribute("aria-pressed", String(reduced));
      button.addEventListener("click", function () {
        var url = new URL(location.href);
        if (url.searchParams.has("reduce")) url.searchParams.delete("reduce");
        else url.searchParams.set("reduce", "1");
        location.href = url.href;
      });
    });
    document.querySelectorAll('a[href="#"]').forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        toast("Design preview: " + link.textContent.trim().replace(/\s+/g, " ").slice(0, 60) + ". This destination is outside the Home/Lab mockup.");
      });
    });

    // Pointer spotlight, tilt and magnet: fine pointers only.
    if (fine && !reduced) {
      document.querySelectorAll(".fx-spotlight, .fx-tilt").forEach(function (el) {
        el.addEventListener("pointermove", function (e) {
          var r = el.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          el.style.setProperty("--mx", x * 100 + "%");
          el.style.setProperty("--my", y * 100 + "%");
          if (!reduced && el.classList.contains("fx-tilt")) {
            el.style.setProperty("--ry", ((x - 0.5) * 8).toFixed(2) + "deg");
            el.style.setProperty("--rx", ((0.5 - y) * 8).toFixed(2) + "deg");
          }
        });
        el.addEventListener("pointerleave", function () { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); });
      });
      if (!reduced) {
        document.querySelectorAll(".fx-magnet").forEach(function (el) {
          el.addEventListener("pointermove", function (e) {
            var r = el.getBoundingClientRect();
            el.style.setProperty("--tx", ((e.clientX - r.left - r.width / 2) / r.width * 12).toFixed(1) + "px");
            el.style.setProperty("--ty", ((e.clientY - r.top - r.height / 2) / r.height * 12).toFixed(1) + "px");
          });
          el.addEventListener("pointerleave", function () { el.style.setProperty("--tx", "0px"); el.style.setProperty("--ty", "0px"); });
        });
      }
    }

    // Ripple from the click point (keyboard clicks ripple from the centre).
    document.addEventListener("pointerdown", function (e) {
      var el = e.target.closest(".fx-ripple");
      if (!el || reduced) return;
      var r = el.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2;
      var s = document.createElement("span");
      s.className = "ripple";
      s.style.width = s.style.height = size + "px";
      s.style.left = e.clientX - r.left - size / 2 + "px";
      s.style.top = e.clientY - r.top - size / 2 + "px";
      el.appendChild(s);
      setTimeout(function () { s.remove(); }, 600);
    });

    // Reveal on enter.
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        if (en.target.hasAttribute("data-count")) count(en.target);
        io.unobserve(en.target);
      });
    }, { threshold: 0.2 });
    document.querySelectorAll(".reveal, [data-count]").forEach(function (el) { io.observe(el); });

    // Split headline into words; the parent keeps the full text for screen readers.
    document.querySelectorAll("[data-split]").forEach(function (el) {
      var text = el.textContent.trim();
      el.textContent = "";
      var sr = document.createElement("span");
      sr.className = "sr-only";
      sr.textContent = text;
      el.appendChild(sr);
      text.split(/\s+/).forEach(function (w, i) {
        var s = document.createElement("span");
        s.setAttribute("aria-hidden", "true");
        s.textContent = w + " ";
        s.style.display = "inline-block";
        s.style.whiteSpace = "pre";
        if (!reduced) {
          s.style.opacity = "0";
          s.style.transform = "translateY(0.4em)";
          s.style.transition = "opacity 500ms var(--ease-out), transform 500ms var(--ease-out)";
          s.style.transitionDelay = i * 60 + "ms";
          requestAnimationFrame(function () { requestAnimationFrame(function () { s.style.opacity = "1"; s.style.transform = "none"; }); });
        }
        el.appendChild(s);
      });
    });

    // Typing terminal: each child [data-line] types in order.
    document.querySelectorAll("[data-type]").forEach(function (box) {
      var lines = [].slice.call(box.querySelectorAll("[data-line]"));
      if (reduced) return;
      var full = lines.map(function (l) { return l.innerHTML; });
      lines.forEach(function (l) { l.innerHTML = ""; l.style.visibility = "hidden"; });
      var i = 0;
      function next() {
        if (i >= lines.length) return;
        var l = lines[i], html = full[i], isOut = l.hasAttribute("data-out");
        l.style.visibility = "visible";
        if (isOut) { l.innerHTML = html; i++; setTimeout(next, 180); return; }
        var tmp = document.createElement("div"); tmp.innerHTML = html;
        var plain = tmp.textContent, n = 0;
        var t = setInterval(function () {
          n++;
          l.textContent = plain.slice(0, n);
          if (n >= plain.length) { clearInterval(t); l.innerHTML = html; i++; setTimeout(next, 220); }
        }, 28);
      }
      setTimeout(next, 500);
    });

    // Scroll progress: sets --p (0..1) on [data-scroll-progress] (page) and [data-scroll-draw] (element in view).
    var bars = document.querySelectorAll("[data-scroll-progress]"), draws = document.querySelectorAll("[data-scroll-draw]");
    function onScroll() {
      var h = document.documentElement.scrollHeight - innerHeight;
      bars.forEach(function (b) { b.style.setProperty("--p", reduced ? 1 : h > 0 ? (scrollY / h).toFixed(3) : 0); });
      draws.forEach(function (d) {
        var r = d.getBoundingClientRect();
        var p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.3)));
        d.style.setProperty("--p", reduced ? 1 : p.toFixed(3));
      });
    }
    addEventListener("scroll", onScroll, { passive: true }); onScroll();

    // Mobile menu.
    document.querySelectorAll("[data-menu-toggle]").forEach(function (b) {
      var menu = document.getElementById(b.getAttribute("aria-controls"));
      b.addEventListener("click", function () {
        var open = b.getAttribute("aria-expanded") !== "true";
        b.setAttribute("aria-expanded", String(open));
        menu.hidden = !open;
      });
    });

    document.querySelectorAll("[data-lab]").forEach(lab);
  });

  function count(el) {
    var to = Number(el.getAttribute("data-count")), from = Number(el.getAttribute("data-from") || 0);
    if (reduced) { el.textContent = to.toLocaleString(); return; }
    var t0 = performance.now(), d = 900;
    (function step(t) {
      var p = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * e).toLocaleString();
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  window.mockCount = count;

  function toast(msg) {
    var stack = document.querySelector(".toast-stack");
    if (!stack) { stack = document.createElement("div"); stack.className = "toast-stack"; stack.setAttribute("role", "status"); document.body.appendChild(stack); }
    var t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    stack.replaceChildren(t); setTimeout(function () { t.remove(); }, 2500);
  }
  window.mockToast = toast;

  // Lab simulation: Run button, terminal output, checks and result card. Editor and terminal never resize.
  function lab(box) {
    var run = box.querySelector("[data-run]"), term = box.querySelector("[data-term]");
    var result = box.querySelector("[data-result]"), fail = box.querySelector("[data-fail]");
    var checks = [].slice.call(box.querySelectorAll("[data-check]")), label = run.querySelector("[data-run-label]");
    var busy = false;
    var reset = box.querySelector("[data-reset]");
    var initialOutput = term.innerHTML;
    reset.addEventListener("click", function () {
      if (busy) return;
      fail.checked = false;
      term.innerHTML = initialOutput;
      result.hidden = true;
      checks.forEach(function (check) { check.setAttribute("data-state", "idle"); });
    });
    run.addEventListener("click", function () {
      if (busy) return;
      busy = true;
      reset.disabled = true;
      run.disabled = true;
      var failing = fail && fail.checked;
      run.setAttribute("aria-busy", "true");
      label.textContent = "Running";
      checks.forEach(function (c) { c.setAttribute("data-state", "idle"); });
      result.hidden = true; result.classList.remove("fx-shake", "fx-pulse");
      term.innerHTML = '<div class="muted-line">$ python main.py</div>';
      var out = failing ? ["Ada", "Traceback (most recent call last):", '  File "main.py", line 3, in &lt;module&gt;', "TypeError: can only concatenate str (not \"int\") to str"]
                        : ["Hello, Ada", "Hello, Grace", "Hello, Linus"];
      var i = 0;
      (function line() {
        if (i < out.length) {
          var d = document.createElement("div");
          d.innerHTML = out[i];
          d.className = failing && i > 0 ? "err-line" : "out-line";
          term.appendChild(d); i++;
          setTimeout(line, reduced ? 0 : 160);
          return;
        }
        label.textContent = "Run";
        run.removeAttribute("aria-busy");
        var j = 0;
        (function tick() {
          if (j < checks.length) {
            checks[j].setAttribute("data-state", failing && j > 0 ? "fail" : "pass");
            j++; setTimeout(tick, reduced ? 0 : 140); return;
          }
          result.hidden = false;
          result.setAttribute("data-state", failing ? "fail" : "pass");
          result.querySelector("[data-result-title]").textContent = failing ? "Not yet: 1 of 3 checks passed" : "Passed: 3 of 3 checks";
          result.querySelector("[data-result-body]").textContent = failing
            ? "Line 3 adds a number to text. Turn the number into text with str() first."
            : "Nice. Your loop greets every name in the list.";
          result.querySelector("[data-result-icon]").innerHTML = failing
            ? '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>'
            : '<svg class="check-draw" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          void result.offsetWidth;
          result.classList.add(failing ? "fx-shake" : "fx-pulse");
          if (!failing && box.hasAttribute("data-toast")) toast(box.getAttribute("data-toast"));
          busy = false;
          reset.disabled = false;
          run.disabled = false;
        })();
      })();
    });
  }
})();
