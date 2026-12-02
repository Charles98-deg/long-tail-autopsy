// Reads data/board.json (a stored snapshot). Never calls Coingecko. All text goes in via textContent.
(function () {
  "use strict";
  var STALE_MIN = 30;
  var BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  var $ = function (id) { return document.getElementById(id); };
  var board = null;

  function show(id, on) { $(id).hidden = !on; }
  function message(title, body) {
    var m = $("message");
    m.textContent = "";
    var s = document.createElement("strong");
    s.textContent = title;
    m.appendChild(s);
    m.appendChild(document.createTextNode(body));
    show("loading", false); show("rows", false);
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function isStr(v) { return typeof v === "string" && v.length > 0; }
  // Bidi control characters can reverse or disguise a pool name; drop them for display.
  function clean(s) { return s.replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, ""); }

  function validate(b) {
    if (!b || typeof b !== "object" || b.schema !== 1) return "unexpected file format";
    if (!isStr(b.snapshot_utc) || isNaN(Date.parse(b.snapshot_utc))) return "snapshot time missing or unreadable";
    if (!Array.isArray(b.pools)) return "pool list missing";
    for (var i = 0; i < b.pools.length; i++) {
      var p = b.pools[i];
      if (!p || typeof p !== "object" || typeof p.rank !== "number" || !isStr(p.name)) return "pool " + (i + 1) + " is malformed";
      if (p.status !== "Snapshot only" && p.status !== "Not in study") return "pool " + (i + 1) + " has an unknown status";
    }
    return null;
  }

  function figure(label, shown, note) {
    var d = el("div");
    d.appendChild(el("dt", null, label));
    var dd = el("dd", null, isStr(shown) ? shown : "—");
    if (note) dd.appendChild(el("span", "note", note));
    d.appendChild(dd);
    return d;
  }

  function render(b) {
    var ol = $("rows");
    ol.textContent = "";
    b.pools.forEach(function (p) {
      var li = el("li", "row");
      li.appendChild(el("span", "rank", String(p.rank)));
      var main = el("div");
      var shown = clean(p.name);
      var h = el("h2", "name", shown);
      h.setAttribute("title", shown);
      h.setAttribute("dir", "auto");
      main.appendChild(h);
      var meta = el("p", "meta");
      meta.appendChild(el("span", null, isStr(p.dex) ? p.dex : "—"));
      meta.appendChild(el("span", p.status === "Snapshot only" ? "status" : "status status-out", p.status));
      main.appendChild(meta);
      if (p.status !== "Snapshot only" && isStr(p.status_reason)) main.appendChild(el("p", "why", "Reason: " + p.status_reason + "."));
      var dl = el("dl", "figs");
      dl.appendChild(figure("Age at snapshot", p.age_display, p.age_note));
      dl.appendChild(figure("Liquidity", p.liquidity_display, p.liquidity_note));
      dl.appendChild(figure("24h volume", p.volume_h24_display, p.volume_h24_note));
      main.appendChild(dl);
      if (isStr(p.address) && BASE58.test(p.address)) {
        var a = el("a", "solscan", "Solscan");
        a.href = "https://solscan.io/account/" + p.address;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.setAttribute("aria-label", "View " + shown + " pool on Solscan (opens in a new tab)");
        main.appendChild(a);
      } else {
        main.appendChild(el("span", "note", "No Solscan link: pool address missing in the API response"));
      }
      li.appendChild(main);
      ol.appendChild(li);
    });
    show("loading", false); $("message").textContent = ""; show("rows", true);
  }

  function ago(ms) {
    var m = Math.floor(ms / 60000);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    var h = Math.floor(m / 60);
    if (h < 48) return h + " h " + (m % 60) + " min ago";
    return Math.floor(h / 24) + " days ago";
  }
  function stampText(t) {
    var d = new Date(t);
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getUTCDate() + " " + months[d.getUTCMonth()] + " " + d.getUTCFullYear() + " " + pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes()) + " UTC";
  }
  function tick() {
    if (!board) return;
    var age = Date.now() - Date.parse(board.snapshot_utc);
    $("stamp").textContent = "Snapshot " + stampText(board.snapshot_utc) + ", " + ago(age < 0 ? 0 : age);
    var stale = age > STALE_MIN * 60000;
    var s = $("stale");
    // Constant text, set once: a live region whose text changes every minute would be re-announced.
    if (!stale) s.textContent = "";
    else if (!s.textContent) s.textContent = "This snapshot is more than " + STALE_MIN + " minutes old. It may no longer match Coingecko's trending list.";
  }

  function hashes(b) {
    var h = $("hash");
    if (!Array.isArray(b.pages) || !b.pages.length) return;
    var parts = b.pages.filter(function (p) { return p && typeof p.sha256 === "string" && /^[0-9a-f]{64}$/.test(p.sha256); })
      .map(function (p) { return "page " + p.page + " " + p.sha256.slice(0, 12); });
    if (parts.length) h.textContent = "Data hash (SHA-256, first 12): " + parts.join(", ");
  }

  fetch("data/board.json", { cache: "no-store" }).then(function (r) {
    if (r.status === 404) { message("No snapshot yet. ", "The snapshot file is missing, so there is nothing to show."); $("stamp").textContent = "Snapshot: none"; return null; }
    if (!r.ok) { message("Could not load the snapshot. ", "The server answered " + r.status + ". Nothing is shown rather than guessed."); $("stamp").textContent = "Snapshot: not loaded"; return null; }
    return r.text();
  }).then(function (text) {
    if (text === null || text === undefined) return;
    var b;
    try { b = JSON.parse(text); } catch (e) { message("The snapshot file is unreadable. ", "It is not valid JSON. Nothing is shown rather than guessed."); $("stamp").textContent = "Snapshot: unreadable"; return; }
    var bad = validate(b);
    if (bad) { message("The snapshot file is malformed. ", "Problem: " + bad + ". Nothing is shown rather than guessed."); $("stamp").textContent = "Snapshot: unreadable"; return; }
    board = b;
    hashes(b);
    tick();
    setInterval(tick, 30000);
    if (!b.pools.length) { message("The trending list was empty. ", "Coingecko returned no pools at the snapshot time."); return; }
    render(b);
  }).catch(function () {
    message("Could not reach the snapshot. ", "The network request failed. Nothing is shown rather than guessed.");
    $("stamp").textContent = "Snapshot: not loaded";
  });
})();
