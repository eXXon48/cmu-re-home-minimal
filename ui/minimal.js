/* Home layout "Minimal": a large clock with the date, one now-playing line, and the five main-menu
 * entries as a row of round glyph buttons.
 * ES5 for the Opera 12 (Presto) HMI browser. No animation: a knob step restyles two buttons.
 */
(function () {
  var KEY = "cmu-re-home-minimal/minimal";
  var CLOCK_MS = 10000, OPEN_MS = 250;
  // the demo's 680 px screen scaled to 800, in the 800 x 452 layout root (screen y 32)
  var ICON = 66, STEP = 99, ICON_TOP = 342;
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // Tabler Icons (MIT), outline paths
  var ICONS = {
    navigation: '<path d="M12 18.5l-3 -1.5l-6 3v-13l6 -3l6 3l6 -3v7.5"/><path d="M9 4v13"/><path d="M15 7v5.5"/>' +
      '<path d="M21.121 20.121a3 3 0 1 0 -4.242 0c.418 .419 1.125 1.045 2.121 1.879c1.051 -.89 1.759 -1.516 2.121 -1.879z"/><path d="M19 18v.01"/>',
    entertainment: '<path d="M3 17a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/><path d="M13 17a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>' +
      '<path d="M9 17v-13h10v13"/><path d="M9 8h10"/>',
    communication: '<path d="M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"/>',
    applications: '<path d="M4 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/>' +
      '<path d="M4 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/>' +
      '<path d="M14 15a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v4a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1z"/><path d="M14 7l6 0"/><path d="M17 4l0 6"/>',
    settings: '<path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37' +
      'a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37' +
      'a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37' +
      'a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37' +
      'c1 .608 2.296 .07 2.572 -1.065z"/><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>'
  };
  // the stroke colour goes into the SVG: Presto does not repaint currentColor when the parent's colour changes
  function svg(id, size, color) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="' + (color || "currentColor") + '" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' + ICONS[id] + "</svg>";
  }
  function el(parent, css) {
    var e = document.createElement("div");
    e.style.cssText = css;
    parent.appendChild(e);
    return e;
  }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  var CENTRED = "position:absolute; left:0px; width:800px; text-align:center; white-space:nowrap; ";

  var focus = 2;   // Communication, the centre; kept across mounts
  var view = null;

  function paint(v) {
    for (var i = 0; i < v.icons.length; i++) {
      var s = v.icons[i].style, on = i === focus, c = on ? "#FFFFFF" : "#777777";
      if (v.inks[i] !== c) { v.inks[i] = c; v.glyphs[i].innerHTML = svg(v.ctx.coins[i].id, 31, c); }
      s.borderColor = on ? v.pal.focus : "transparent";
      s.boxShadow = on ? "0 0 12px 1px " + v.pal.glow : "none";
    }
    v.name.textContent = v.ctx.coins[focus].label;
  }
  function move(step) { focus = (focus + step + 5) % 5; paint(view); }

  function tick(v) {
    var d = new Date();
    v.clock.textContent = pad(d.getHours()) + ":" + pad(d.getMinutes());
    v.date.textContent = DAYS[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()];
    v.clockT = setTimeout(function () { tick(v); }, CLOCK_MS);
  }

  // the now-playing line: the first entertainment widget with the line shape, while available
  function sync(v) {
    var list = v.ctx.widgets("line"), w = null, i;
    for (i = 0; i < list.length && !w; i++) if (list[i].coin === "entertainment") w = list[i];
    if (v.widget && (!w || w.key !== v.widget.key)) drop(v);
    if (w && !v.widget) bind(v, w);
    v.np.style.display = v.widget && v.widget.avail ? "block" : "none";
  }
  function bind(v, w) {
    var e = document.createElement("span");
    e.style.display = "inline-block";   // the widget's line sits next to the glyph, not under it
    var handle = v.ctx.mountWidget(w.key, e, "line");
    if (!handle) return;
    v.np.appendChild(e);
    var b = v.widget = { key: w.key, handle: handle, el: e, avail: handle.available() };
    handle.onAvailable(function (on) { b.avail = on; if (view === v) v.np.style.display = on ? "block" : "none"; });
    handle.show();
  }
  function drop(v) {
    if (!v.widget) return;
    v.widget.handle.hide();
    v.widget.handle.unmount();
    if (v.widget.el.parentNode) v.widget.el.parentNode.removeChild(v.widget.el);
    v.widget = null;
  }

  // a tap on another entry focuses it first, so the highlight shows, then opens it
  function later(v, fn) {
    clearTimeout(v.openT);
    v.openT = setTimeout(function () { if (view === v) fn(); }, OPEN_MS);
  }

  function iconAt(v, e) {
    for (var n = e; n && n !== v.root; n = n.parentNode) if (n.mnIcon !== undefined) return n.mnIcon;
    return -1;
  }

  RevisedHMI.layout(KEY, {
    mount: function (ctx) {
      var v = { ctx: ctx, pal: ctx.palette || { focus: "#FFFFFF", glow: "#808080" }, icons: [], glyphs: [], inks: [], widget: null, down: -1 };
      v.root = el(ctx.root, "position:absolute; left:0px; top:0px; width:800px; height:452px; overflow:hidden; font-family:sans-serif");
      v.clock = el(v.root, CENTRED + "top:50px; color:#FFFFFF; font-size:141px; font-weight:400; line-height:160px; letter-spacing:2px");
      v.date = el(v.root, CENTRED + "top:220px; color:#888888; font-size:21px; line-height:26px");
      v.np = el(v.root, CENTRED + "top:257px; color:#666666; font-size:16px; line-height:20px; display:none");
      v.np.innerHTML = '<span style="position:relative; top:2px">' + svg("entertainment", 16) + "</span> ";
      for (var i = 0; i < 5; i++) {
        var ic = el(v.root, "position:absolute; left:" + (400 - ICON / 2 + (i - 2) * STEP) + "px; top:" + ICON_TOP + "px; width:" +
          (ICON - 2) + "px; height:" + (ICON - 2) + "px; border:1px solid transparent; border-radius:" + ICON / 2 + "px; line-height:0px");
        ic.mnIcon = i;
        v.glyphs.push(el(ic, "position:absolute; left:16px; top:16px"));
        v.icons.push(ic);
      }
      v.name = el(v.root, CENTRED + "top:417px; color:#888888; font-size:14px");
      // the big clock replaces the status-bar one; opacity, not visibility, so the clock still takes
      // the taps of the stock clock-then-Home sequence
      v.bar = document.querySelector(".StatusBarCtrlClock");
      if (v.bar) { v.barOpacity = v.bar.style.opacity; v.bar.style.opacity = "0"; }
      view = v;
      tick(v);
      sync(v);
      paint(v);
      v.onDown = function (e) { v.down = iconAt(v, e.target); };
      v.onUp = function (e) {
        var i = iconAt(v, e.target);
        if (i < 0 || i !== v.down) return;
        v.down = -1;
        if (i === focus) ctx.coins[i].open();
        else { focus = i; paint(v); later(v, function () { ctx.coins[i].open(); }); }
      };
      v.root.addEventListener("mousedown", v.onDown, false);
      v.root.addEventListener("mouseup", v.onUp, false);
    },
    key: function (ev) {
      if (!view) return false;
      switch (ev) {
        case "cw": case "rightStart": move(1); return true;
        case "ccw": case "leftStart": move(-1); return true;
        case "select": view.ctx.coins[focus].open(); return true;
        case "selectStart": case "left": case "right": case "downStart": case "down": return true;
        default: return false;
      }
    },
    unmount: function () {
      var v = view;
      view = null;
      if (!v) return;
      clearTimeout(v.clockT);
      clearTimeout(v.openT);
      if (v.bar) v.bar.style.opacity = v.barOpacity;
      drop(v);
      v.root.removeEventListener("mousedown", v.onDown, false);
      v.root.removeEventListener("mouseup", v.onUp, false);
      if (v.root.parentNode) v.root.parentNode.removeChild(v.root);
    }
  });

  RevisedHMI.on("home", function () { if (view) sync(view); });
})();
