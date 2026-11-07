  // Page demos: XP gain with level ring, and leaderboard rows moving (FLIP).
  (function () {
    var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("reduce-motion");
    var ring = document.getElementById("ring"), xp = document.getElementById("xp");
    document.getElementById("gain").addEventListener("click", function () {
      var from = Number(xp.textContent.replace(/\D/g, "")) || 1240;
      xp.setAttribute("data-from", from); xp.setAttribute("data-count", from + 30);
      window.mockCount(xp);
      var lvl = Math.min(1, (parseFloat(getComputedStyle(ring).getPropertyValue("--lvl")) || 0.62) + 0.19);
      ring.style.setProperty("--lvl", lvl);
      window.mockToast("+30 XP, quiz passed");
    });
    var list = document.getElementById("lb");
    document.getElementById("climb").addEventListener("click", function () {
      var rows = [].slice.call(list.children), me = list.querySelector(".me");
      var first = rows.map(function (r) { return r.getBoundingClientRect().top; });
      var idx = rows.indexOf(me);
      if (idx === 0) { list.appendChild(me); } else { list.insertBefore(me, rows[idx - 1]); }
      [].slice.call(list.children).forEach(function (r, i) { r.querySelector(".rank").textContent = i + 1; });
      if (reduced) return;
      rows.forEach(function (r, i) {
        var dy = first[i] - r.getBoundingClientRect().top;
        if (!dy) return;
        r.animate([{ transform: "translateY(" + dy + "px)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" });
      });
      if (list.firstElementChild !== me || idx !== 0) window.mockToast("Season rank: #" + ([].indexOf.call(list.children, me) + 1));
    });
  })();
