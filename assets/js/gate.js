/* Simple passcode gate. Loaded in <head> on every page.
   NOTE: this is a client-side "keep it casual" lock, not real security —
   anyone who views the page source or opens a file URL directly can bypass it. */
(function () {
  var KEY = "rw_unlocked";
  var SALT = "rw-portfolio-2026";
  var HASH = "88f5ca438914656726cba326242172a585eec979c91a6ae5bc911bb2fe530a17";

  try {
    if (sessionStorage.getItem(KEY) === "1") return;
  } catch (e) {}

  document.documentElement.classList.add("gated");
  // Don't let the browser restore an old scroll position behind the gate.
  try { history.scrollRestoration = "manual"; } catch (e) {}

  // After unlocking, make sure we land at the top of the page (or at the
  // #section the link pointed to) no matter what focus / scroll anchoring /
  // an embedded PDF viewer tries to do. Stops resetting once the visitor scrolls.
  var userScrolled = false;
  ["wheel", "touchmove", "keydown", "mousedown"].forEach(function (evt) {
    window.addEventListener(evt, function () { userScrolled = true; }, { passive: true });
  });

  function resetScroll() {
    if (userScrolled) return;
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    var target = null;
    if (location.hash.length > 1) {
      try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {}
    }
    if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
    root.style.scrollBehavior = prev;
  }

  function resetScrollSoon() {
    userScrolled = false;
    resetScroll();
    requestAnimationFrame(resetScroll);
    setTimeout(resetScroll, 150);
    setTimeout(resetScroll, 600);
    window.addEventListener("load", resetScroll, { once: true });
    Array.prototype.forEach.call(document.querySelectorAll("iframe"), function (f) {
      f.addEventListener("load", resetScroll, { once: true });
    });
  }

  function sha256Hex(text) {
    var data = new TextEncoder().encode(text);
    return crypto.subtle.digest("SHA-256", data).then(function (buf) {
      return Array.prototype.map
        .call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); })
        .join("");
    });
  }

  function build() {
    var gate = document.createElement("div");
    gate.id = "gate";
    gate.innerHTML =
      '<form class="gate-card" autocomplete="off">' +
      '<p class="gate-hello">Hi there 👋</p>' +
      "<h1>Enter the code to view this portfolio</h1>" +
      '<p class="gate-sub">If you were given a 4-digit code, enter it below.</p>' +
      '<input class="gate-input" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" aria-label="4-digit code">' +
      '<p class="gate-error" role="alert" aria-live="polite"></p>' +
      '<button class="btn btn-primary" type="submit">Unlock</button>' +
      "</form>";
    document.body.appendChild(gate);

    var form = gate.querySelector("form");
    var input = gate.querySelector(".gate-input");
    var error = gate.querySelector(".gate-error");
    input.focus({ preventScroll: true });

    function unlock() {
      try { sessionStorage.setItem(KEY, "1"); } catch (e) {}
      input.blur();
      document.documentElement.classList.remove("gated");
      gate.remove();
      try { history.scrollRestoration = "auto"; } catch (e) {}
      resetScrollSoon();
    }

    function check() {
      var code = input.value;
      if (code.length !== 4) return;
      if (!window.crypto || !crypto.subtle) {
        error.textContent = "This page needs a secure (https) connection to check the code.";
        return;
      }
      sha256Hex(SALT + ":" + code).then(function (h) {
        if (h === HASH) {
          unlock();
        } else {
          error.textContent = "That code isn't right — try again.";
          form.classList.remove("shake");
          void form.offsetWidth;
          form.classList.add("shake");
          input.value = "";
          input.focus();
        }
      });
    }

    input.addEventListener("input", function () {
      input.value = input.value.replace(/\D/g, "");
      error.textContent = "";
      if (input.value.length === 4) check();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      check();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
