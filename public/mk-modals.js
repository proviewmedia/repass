// Opens the product tiles on the home page as modals. Each tile has a button
// with data-modal="<slug>", and the page holds a <dialog id="mk-modal-<slug>">
// for it (components/marketing/features.tsx). Plain JavaScript with no
// imports, so the same file also runs in the static preview.
//
// Closes with the X, Escape, a tap outside the sheet, the browser's back
// button (a history entry is added on open), or a swipe down on phones.
(function () {
  if (window.__mkModals) return;
  window.__mkModals = true;

  var current = null;
  var opener = null;
  var pushed = false; // did opening add a history entry that closing should undo?

  function lockScroll(on) {
    document.documentElement.classList.toggle("mk-modal-open", on);
  }

  function open(slug, push) {
    var d = document.getElementById("mk-modal-" + slug);
    if (!d || typeof d.showModal !== "function") return false;
    if (current && current !== d) current.close();
    if (!d.open) d.showModal();
    current = d;
    lockScroll(true);
    var sheet = d.querySelector(".mk-modal-sheet");
    if (sheet) {
      sheet.scrollTop = 0;
      sheet.style.transform = "";
    }
    if (push) {
      try {
        history.pushState({ mkModal: slug }, "", "#" + slug);
        pushed = true;
      } catch (e) {}
    }
    return true;
  }

  // fromHistory: the back button already moved history, so don't move it again.
  function close(fromHistory) {
    if (!current) return;
    var d = current;
    current = null;
    if (d.open) d.close();
    lockScroll(false);
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    opener = null;
    try {
      if (fromHistory) pushed = false;
      else if (pushed) {
        pushed = false;
        history.back();
      } else if (location.hash) {
        history.replaceState(null, "", location.pathname + location.search);
      }
    } catch (e) {}
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var trigger = t.closest("[data-modal]");
    if (trigger) {
      opener = trigger;
      if (open(trigger.getAttribute("data-modal"), true)) e.preventDefault();
      return;
    }
    if (t.closest("[data-modal-close]")) {
      e.preventDefault();
      close(false);
      return;
    }
    // A tap on the dim backdrop lands on the dialog itself, outside the sheet.
    if (current && t === current) close(false);
  });

  // Escape fires "cancel" on the dialog. It doesn't bubble, so listen on capture.
  document.addEventListener(
    "cancel",
    function (e) {
      if (current && e.target === current) {
        e.preventDefault();
        close(false);
      }
    },
    true
  );

  window.addEventListener("popstate", function (e) {
    var slug = e.state && e.state.mkModal;
    if (slug) open(slug, false);
    else close(true);
  });

  // Swipe the sheet down to close it, on phones, when it is scrolled to the top.
  var startY = null;
  var dy = 0;
  document.addEventListener(
    "touchstart",
    function (e) {
      if (!current) return;
      var sheet = e.target.closest && e.target.closest(".mk-modal-sheet");
      if (!sheet || sheet.scrollTop > 0) return;
      startY = e.touches[0].clientY;
      dy = 0;
    },
    { passive: true }
  );
  document.addEventListener(
    "touchmove",
    function (e) {
      if (startY === null || !current) return;
      dy = e.touches[0].clientY - startY;
      var sheet = current.querySelector(".mk-modal-sheet");
      if (dy > 0 && sheet && sheet.scrollTop <= 0) {
        sheet.style.transition = "none";
        sheet.style.transform = "translateY(" + dy + "px)";
      }
    },
    { passive: true }
  );
  document.addEventListener("touchend", function () {
    if (startY === null || !current) {
      startY = null;
      return;
    }
    var sheet = current.querySelector(".mk-modal-sheet");
    if (sheet) {
      sheet.style.transition = "";
      sheet.style.transform = "";
    }
    if (dy > 110) close(false);
    startY = null;
    dy = 0;
  });

  // Opened with a #slug already in the address (a reload, say): show that one.
  var h = location.hash.slice(1);
  if (h && document.getElementById("mk-modal-" + h)) {
    try {
      history.replaceState({ mkModal: h }, "", "#" + h);
    } catch (e) {}
    open(h, false);
  }
})();
