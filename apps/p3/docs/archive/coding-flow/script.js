(function () {
  var root = document.documentElement;
  function set(s) { if (s) root.setAttribute("data-color-scheme", s); else root.removeAttribute("data-color-scheme"); document.querySelectorAll(".scheme button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.s === (s || ""))); }); }
  set(new URLSearchParams(location.search).get("scheme") || "");
  document.querySelectorAll(".scheme button").forEach(function (b) { b.addEventListener("click", function () { set(b.dataset.s); }); });
})();
