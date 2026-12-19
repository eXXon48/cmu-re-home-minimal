// Checks for ui/minimal.js against a tiny DOM stub with fake timers. Run: node test/minimal.js
"use strict";
var assert = require("assert");
var fs = require("fs");
var path = require("path");
var vm = require("vm");

function el(tag) {
  return { tagName: tag, style: {}, textContent: "", innerHTML: "", children: [], on: {},
    appendChild: function (c) { this.children.push(c); c.parentNode = this; return c; },
    removeChild: function (c) { this.children.splice(this.children.indexOf(c), 1); c.parentNode = null; },
    addEventListener: function (t, fn) { this.on[t] = fn; },
    removeEventListener: function (t) { delete this.on[t]; } };
}

var PAL = { focus: "#00AA00", glow: "#005500" };
var IDS = ["applications", "entertainment", "communication", "navigation", "settings"];

function load() {
  var reg = {}, homeFns = [], timers = {}, seq = 0, bar = el("div");
  var ctx = {
    document: { createElement: el, querySelector: function (q) { return q === ".StatusBarCtrlClock" ? bar : null; } },
    RevisedHMI: { layout: function (k, impl) { reg[k] = impl; }, on: function (n, fn) { if (n === "home") homeFns.push(fn); } },
    setTimeout: function (fn, ms) { timers[++seq] = { fn: fn, ms: ms }; return seq; },
    clearTimeout: function (id) { delete timers[id]; },
    Date: Date
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "ui", "minimal.js"), "utf8"), ctx);
  var impl = reg["cmu-re-home-minimal/minimal"];
  assert.ok(impl, "layout registered under its key");
  return {
    impl: impl, timers: timers, bar: bar,
    home: function () { homeFns.forEach(function (f) { f({}); }); },
    fire: function () { Object.keys(timers).forEach(function (id) { var t = timers[id]; delete timers[id]; t.fn(); }); }
  };
}

function host(widgets) {
  var h = { opened: [], mounted: {}, root: el("div"), widgets: widgets || [] };
  h.ctx = {
    root: h.root, palette: PAL, assets: "",
    coins: IDS.map(function (id) { return { id: id, label: id.toUpperCase(), icon: "", open: function () { h.opened.push(id); } }; }),
    widgets: function (shape) { return h.widgets.filter(function (w) { return w.sizes.indexOf(shape) >= 0; }); },
    mountWidget: function (key, e, shape) {
      var m = { key: key, el: e, shape: shape, shown: 0, hidden: 0, dead: false, avail: true, fns: [] };
      h.mounted[key] = m;
      return { available: function () { return m.avail; }, onAvailable: function (fn) { m.fns.push(fn); },
        show: function () { m.shown++; }, hide: function () { m.hidden++; }, unmount: function () { m.dead = true; },
        title: function () { return key; }, press: function () {} };
    },
    focusUp: function () {}
  };
  return h;
}
// root children: date, now playing, five icons, name (no clock: the status bar keeps its own)
function part(h, i) { return h.root.children[0].children[i]; }
function icons(h) { return h.root.children[0].children.slice(2, 7); }
function focused(h) {
  var f = icons(h).filter(function (t) { return t.style.borderColor === PAL.focus; });
  return f.length === 1 ? icons(h).indexOf(f[0]) : -1;
}

var tests = [];
function test(n, fn) { tests.push([n, fn]); }

test("mount: date, a row of five round icons, Communication focused, no clock", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  assert.strictEqual(h.root.children[0].children.length, 8);
  assert.ok(/^(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day, \d{1,2} [A-Z][a-z]+$/.test(part(h, 0).textContent), part(h, 0).textContent);
  var left = icons(h).map(function (t) { return +t.style.cssText.match(/left:(\d+)px/)[1]; });
  assert.deepStrictEqual(left, [169, 268, 367, 466, 565]);
  assert.strictEqual(focused(h), 2);
  assert.ok(icons(h)[2].style.boxShadow.indexOf("#005500") >= 0);
  assert.ok(icons(h)[2].children[0].innerHTML.indexOf('stroke="#FFFFFF"') >= 0);
  assert.ok(icons(h)[0].children[0].innerHTML.indexOf('stroke="#777777"') >= 0);
  assert.strictEqual(part(h, 7).textContent, "COMMUNICATION");
  assert.strictEqual(part(h, 1).style.display, "none", "no now-playing widget: no line");
});

test("knob and tilt move with wrap, press opens, up is not consumed", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  L.impl.key("cw"); L.impl.key("rightStart"); L.impl.key("cw");
  assert.strictEqual(focused(h), 0);
  assert.strictEqual(part(h, 7).textContent, "APPLICATIONS");
  // Presto does not repaint currentColor in inline SVG: the stroke colour is written into the glyph
  var glyph = function (i) { return icons(h)[i].children[0].innerHTML; };
  assert.ok(glyph(0).indexOf('stroke="#FFFFFF"') >= 0, "focused glyph is white");
  assert.ok(glyph(2).indexOf('stroke="#777777"') >= 0, "the old focus turns grey");
  L.impl.key("ccw"); L.impl.key("leftStart");
  assert.strictEqual(focused(h), 3);
  assert.strictEqual(L.impl.key("selectStart"), true);
  L.impl.key("select");
  assert.deepStrictEqual(h.opened, ["navigation"]);
  assert.strictEqual(L.impl.key("upStart"), false);
  assert.strictEqual(L.impl.key("goBack"), false);
});

test("tap: another icon focuses, then opens; the focused icon opens at once", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  var r = h.root.children[0], ic = icons(h);
  r.on.mousedown({ target: ic[4].children[0] }); r.on.mouseup({ target: ic[4] });
  assert.strictEqual(focused(h), 4);
  assert.deepStrictEqual(h.opened, [], "highlight first");
  L.fire();
  assert.deepStrictEqual(h.opened, ["settings"]);
  r.on.mousedown({ target: ic[4] }); r.on.mouseup({ target: ic[4] });
  assert.deepStrictEqual(h.opened, ["settings", "settings"]);
  r.on.mousedown({ target: ic[0] }); r.on.mouseup({ target: ic[1] });
  assert.strictEqual(focused(h), 4);
});

test("a knob turn or a new touch before the delayed open cancels it", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  var r = h.root.children[0], ic = icons(h);
  r.on.mousedown({ target: ic[4] }); r.on.mouseup({ target: ic[4] });
  L.impl.key("cw");
  L.fire();
  assert.deepStrictEqual(h.opened, [], "the focus moved on: nothing opens");
  r.on.mousedown({ target: ic[2] }); r.on.mouseup({ target: ic[2] });
  r.on.mousedown({ target: ic[0] });
  L.fire();
  assert.deepStrictEqual(h.opened, []);
});

test("now-playing line from the entertainment line widget, follows availability", function () {
  var L = load(), h = host([
    { key: "p/phone", coin: "communication", sizes: ["line"] },
    { key: "p/music", coin: "entertainment", sizes: ["line", "wide"] }
  ]);
  L.impl.mount(h.ctx);
  assert.deepStrictEqual(Object.keys(h.mounted), ["p/music"]);
  var m = h.mounted["p/music"];
  assert.strictEqual(m.shape, "line");
  assert.strictEqual(m.el.parentNode, part(h, 1));
  assert.strictEqual(part(h, 1).style.display, "block");
  m.fns.forEach(function (f) { f(false); });
  assert.strictEqual(part(h, 1).style.display, "none");
  m.fns.forEach(function (f) { f(true); });
  assert.strictEqual(part(h, 1).style.display, "block");
});

test("date refresh, home re-sync, unmount cleanup", function () {
  var L = load(), h = host([]);
  L.impl.mount(h.ctx);
  part(h, 0).textContent = "";
  L.fire();
  assert.ok(/day, /.test(part(h, 0).textContent));
  h.widgets.push({ key: "p/music", coin: "entertainment", sizes: ["line"] });
  L.home();
  assert.ok(h.mounted["p/music"]);
  assert.strictEqual(part(h, 1).style.display, "block");
  h.widgets.length = 0;
  L.home();
  assert.strictEqual(h.mounted["p/music"].dead, true);
  assert.strictEqual(part(h, 1).style.display, "none");
  h.widgets.push({ key: "p/music", coin: "entertainment", sizes: ["line"] });
  L.home();
  L.impl.unmount();
  assert.strictEqual(h.mounted["p/music"].hidden, 1);
  assert.strictEqual(h.root.children.length, 0);
  assert.strictEqual(Object.keys(L.timers).length, 0);
  L.home();
});

test("focus kept across mounts; no palette is a neutral frame", function () {
  var L = load(), h = host();
  L.impl.mount(h.ctx);
  L.impl.key("ccw");
  L.impl.unmount();
  var h2 = host();
  h2.ctx.palette = null;
  L.impl.mount(h2.ctx);
  assert.strictEqual(icons(h2)[1].style.borderColor, "#FFFFFF");
});

test("the status bar is left alone", function () {
  var L = load(), h = host();
  L.bar.style.opacity = "";
  L.impl.mount(h.ctx);
  assert.strictEqual(L.bar.style.opacity, "");
  assert.strictEqual(L.bar.style.visibility || "", "");
  L.impl.unmount();
  assert.strictEqual(L.bar.style.opacity, "");
});

var failed = 0;
tests.forEach(function (t) {
  try { t[1](); console.log("ok   " + t[0]); }
  catch (e) { failed++; console.log("FAIL " + t[0] + "\n     " + (e && e.message)); }
});
if (failed) { console.log(failed + " failed"); process.exit(1); }
console.log(tests.length + " passed");
