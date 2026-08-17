/**
 * Smoke test for dsh-pet-calico's client bundle (no browser needed).
 * Stubs the browser globals, executes the factory, and exercises apply()
 * against a mock cordis ctx — including rendering the PetWidget and
 * PetPanel components to static markup with the real React.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const requireReal = createRequire("/Users/shenanqi/.npm/_npx/1e7f6d9597241db0/");
const React = requireReal("react");
const { createRoot } = requireReal("react-dom/client");
const { flushSync } = requireReal("react-dom");
const { act } = requireReal("react-dom/test-utils");
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

/* ── minimal DOM shim (enough for react-dom/client) ────────────── */
let fakeDocument = null;
function fakeElement(tag, ns) {
	const el = {
		nodeType: 1,
		tagName: (tag || "div").toUpperCase(),
		namespaceURI: ns || null,
		style: {
			setProperty(k, v) {
				this[k] = String(v);
			},
		},
		children: [],
		parentNode: null,
		ownerDocument: fakeDocument,
		dataset: {},
		_text: "",
		_listeners: {},
		attributes: {},
		setAttribute(name, val) { this.attributes[name] = String(val); },
		removeAttribute(name) { delete this.attributes[name]; },
		getAttribute(name) { return this.attributes[name] ?? null; },
		hasAttribute(name) { return name in this.attributes; },
		addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); },
		removeEventListener(type, fn) { this._listeners[type] = (this._listeners[type] || []).filter((f) => f !== fn); },
		dispatchEvent() { return true; },
		appendChild(child) { child.parentNode = this; this.children.push(child); return child; },
		removeChild(child) { this.children = this.children.filter((c) => c !== child); return child; },
		insertBefore(child, ref) { child.parentNode = this; const i = ref ? this.children.indexOf(ref) : -1; if (i < 0) this.children.push(child); else this.children.splice(i, 0, child); return child; },
		contains() { return true; },
		cloneNode() { return fakeElement(tag, ns); },
		focus() {},
		blur() {},
		getBoundingClientRect() { return { left: 700, top: 500, width: 132, height: 150 }; },
		setPointerCapture() {},
		toString() { return `<${tag}>`; },
	};
	Object.defineProperty(el, "textContent", {
		get() { return this._text; },
		set(v) { this._text = String(v); },
	});
	Object.defineProperty(el, "className", {
		get() { return this.attributes.class || ""; },
		set(v) { this.attributes.class = String(v); },
	});
	Object.defineProperty(el, "firstChild", {
		get() { return this.children[0] || null; },
	});
	return el;
}
fakeDocument = {
	head: fakeElement("head"),
	body: fakeElement("body"),
	documentElement: fakeElement("html"),
	createElement: (tag) => fakeElement(tag),
	createElementNS: (ns, tag) => fakeElement(tag, ns),
	createTextNode: (text) => {
		const n = fakeElement("#text");
		n.nodeType = 3;
		n._text = String(text);
		return n;
	},
	querySelector: () => null,
	querySelectorAll: () => [],
	addEventListener: () => {},
	removeEventListener: () => {},
};

/* ── browser stubs ─────────────────────────────────────────────── */
const storage = () => {
	const map = new Map();
	return {
		getItem: (k) => (map.has(k) ? map.get(k) : null),
		setItem: (k, v) => map.set(k, String(v)),
		removeItem: (k) => map.delete(k),
	};
};
let timerSeq = 0;
const timerQ = { timeouts: [], intervals: [] };
globalThis.window = {
	innerWidth: 1440,
	innerHeight: 900,
	localStorage: storage(),
	sessionStorage: storage(),
	setInterval: (fn) => {
		const id = ++timerSeq;
		timerQ.intervals.push({ id, fn, cleared: false });
		return id;
	},
	clearInterval: (id) => {
		for (const t of timerQ.intervals) if (t.id === id) t.cleared = true;
		timerQ.intervals = timerQ.intervals.filter((t) => t.id !== id);
	},
	setTimeout: (fn) => {
		const id = ++timerSeq;
		timerQ.timeouts.push({ id, fn });
		return id;
	},
	clearTimeout: (id) => {
		timerQ.timeouts = timerQ.timeouts.filter((t) => t.id !== id);
	},
	addEventListener: (type, fn) => {
		(globalThis.window.__listeners[type] ||= []).push(fn);
	},
	removeEventListener: (type, fn) => {
		globalThis.window.__listeners[type] = (globalThis.window.__listeners[type] || []).filter((f) => f !== fn);
	},
	requestAnimationFrame: (fn) => fn(),
	cancelAnimationFrame: () => {},
	HTMLElement: function HTMLElement() {},
	HTMLIFrameElement: function HTMLIFrameElement() {},
	getSelection: () => null,
	__listeners: {},
};
globalThis.document = fakeDocument;
globalThis.HTMLElement = function HTMLElement() {};
globalThis.HTMLIFrameElement = function HTMLIFrameElement() {};
globalThis.SVGElement = function SVGElement() {};
globalThis.getSelection = () => ({
	anchorNode: null,
	anchorOffset: 0,
	focusNode: null,
	focusOffset: 0,
	rangeCount: 0,
	removeAllRanges() {},
	addRange() {},
});
fakeDocument.activeElement = null;

/* ── module loader stub ────────────────────────────────────────── */
let handoff = null;
globalThis.window.__ModuleLoader__ = { load: (h) => (handoff = h) };

/* ── run the bundle ────────────────────────────────────────────── */
const code = readFileSync("/Users/shenanqi/Desktop/demo2/dsh-pet-calico/lib/client.js", "utf8");
const runnable = code.replace("window.__ModuleLoader__.load", "globalThis.window.__ModuleLoader__.load");
new Function("window", "document", runnable)(globalThis.window, globalThis.document);

if (!handoff) throw new Error("bundle did not register a factory");
if (handoff.id !== "dsh-pet-calico") throw new Error("unexpected bundle id: " + handoff.id);

const exports = {};
const factoryRequire = (spec) => {
	if (spec === "react") return React;
	throw new Error("unexpected require: " + spec);
};
const moduleExports = handoff.factory(factoryRequire);
if (typeof moduleExports.apply !== "function") throw new Error("factory exports missing apply");
if (!Array.isArray(moduleExports.inject)) throw new Error("factory exports missing inject");
console.log("factory OK — inject:", moduleExports.inject.join(", "));

/* ── mock cordis ctx ───────────────────────────────────────────── */
const disposers = [];
const slotsRegistered = [];
const stableThemeSnap = { preference: "system", active: { id: "light", colorScheme: "light", tokens: {} }, themes: [], revision: 1 };
const stableLocaleSnap = { active: "zh", locales: [], revision: 1 };
const mockCtx = {
	effects: 0,
	on(name, fn) {
		return () => {};
	},
	effect(fn, label) {
		this.effects += 1;
		const d = fn();
		if (typeof d === "function") disposers.push(d);
		return () => {};
	},
	locale: {
		register: (ns, dicts) => {
			const keys = Object.keys(dicts.zh);
			if (keys.length !== Object.keys(dicts.en).length) throw new Error("zh/en dict imbalance");
			return () => {};
		},
		subscribe: () => () => {},
		/* stable snapshot reference between changes (uSES-safe, like the real service) */
		getLocale: () => stableLocaleSnap,
	},
	theme: {
		register: (def) => {
			if (!def.id || !def.colorScheme || !def.tokens) throw new Error("bad theme def");
			return () => {};
		},
		/* stable snapshot reference between changes (uSES-safe, like the real service) */
		getTheme: () => stableThemeSnap,
		setTheme: (id) => {},
	},
	slots: {
		inject: (key, cb) => {
			cb(); /* immediate, as the slot already exists at runtime */
			return () => {};
		},
		register: (opts, Component) => {
			slotsRegistered.push({ opts, Component });
			return () => {};
		},
	},
};

moduleExports.apply(mockCtx);
console.log("apply OK — effects:", mockCtx.effects, "registrations:", slotsRegistered.length);
if (slotsRegistered.length !== 2) throw new Error("expected 2 slot registrations");
if (mockCtx.effects < 5) throw new Error("expected >=5 effects");

/* ── render the components with the client renderer ────────────── */
function clientRender(el) {
	const container = fakeDocument.createElement("div");
	const root = createRoot(container);
	flushSync(() => root.render(el));
	const snapshot = { children: [...container.children], text: container._text, container };
	return { snapshot, unmount: () => root.unmount() };
}
/* shim sanity: plain markup should render */
{
	const r1 = clientRender(React.createElement("div", { id: "x" }, "hello"));
	console.log("shim sanity:", r1.snapshot.children.length, r1.snapshot.children[0] && r1.snapshot.children[0].tagName, JSON.stringify(r1.snapshot.children[0] && r1.snapshot.children[0]._text));
	if (r1.snapshot.children.length !== 1 || r1.snapshot.children[0]._text !== "hello") throw new Error("DOM shim is broken");
	r1.unmount();
}
function hasText(node, needle) {
	if (!node) return false;
	if (node._text && node._text.includes(needle)) return true;
	for (const c of node.children || []) if (hasText(c, needle)) return true;
	return false;
}

const overlay = slotsRegistered.find((r) => r.opts.name === "shell.overlay");
const settings = slotsRegistered.find((r) => r.opts.name === "settings.general.item");
const injected = overlay.opts.inject();
const t = (k) => k;
const useSessions = (sel) => sel({ ids: ["s1"], byId: { s1: { running: true } } });

function dump(node, depth) {
	if (!node) return;
	const pad = "  ".repeat(depth);
	const desc = [node.tagName || "#text", node._text || ""].filter(Boolean).join(" ");
	console.log(pad + desc);
	for (const c of node.children || []) dump(c, depth + 1);
}

const widgetRender = clientRender(
	React.createElement(overlay.Component, {
		t,
		useSessions,
		useWorkspaces: () => null,
		...injected,
	})
);
const widgetDom = widgetRender.snapshot;
if (!hasText(widgetDom, "Lv.")) throw new Error("widget did not render the cat (level badge missing)");
/* movement structure: .pet-x / .pet-svg-flip / .pet-hop-wrap wrappers */
{
	const classes = [];
	(function walk(node) {
		if (!node || !node.children) return;
		for (const c of node.children) {
			const cls = (c.attributes && c.attributes.class) || "";
			if (cls.includes("pet-x") || cls.includes("pet-svg-flip") || cls.includes("pet-hop-wrap")) classes.push(cls);
			walk(c);
		}
	})(widgetDom);
	if (!classes.some((c) => c.includes("pet-x"))) throw new Error("missing .pet-x wrapper");
	if (!classes.some((c) => c.includes("pet-svg-flip"))) throw new Error("missing .pet-svg-flip wrapper");
	if (!classes.some((c) => c.includes("pet-hop-wrap"))) throw new Error("missing .pet-hop-wrap wrapper");
	console.log("movement wrappers render OK");
}
widgetRender.unmount();
console.log("PetWidget render OK (work pose while a session runs)");

const rowRender = clientRender(
	React.createElement(settings.Component, {
		t,
		...settings.opts.inject(),
	})
);
const rowDom = rowRender.snapshot;
if (!hasText(rowDom, "settings.title")) throw new Error("settings row did not render");
rowRender.unmount();
console.log("SettingsRow render OK");

/* ── hidden pet → paw ghost → click restores ───────────────────── */
{
	const r = clientRender(
		React.createElement(overlay.Component, {
			t,
			useSessions,
			useWorkspaces: () => null,
			...injected,
		})
	);
	const container = r.snapshot.container;
	const findButtonWithText = (needle) => {
		let found = null;
		(function walk(node) {
			if (!node || !node.children || found) return;
			for (const c of node.children) {
				if (c._text && String(c._text).includes(needle)) {
					let b = c;
					while (b && b.tagName !== "BUTTON") b = b.parentNode;
					if (b) found = b;
				}
				walk(c);
			}
		})(container);
		return found;
	};
	if (hasText(container, "🐾")) throw new Error("ghost paw should NOT show while the cat is visible");
	injected.pet.toggleVisible(); /* hide */
	flushSync(() => {});
	if (!injected.pet.getState().visible) {
		const ghost = findButtonWithText("🐾");
		if (!ghost) throw new Error("ghost paw not shown when the cat is hidden");
		const listeners = (container._listeners.click || []).slice();
		if (!listeners.length) throw new Error("no delegated click listeners for ghost");
		for (const fn of listeners) fn({ target: ghost, currentTarget: container, stopPropagation() {}, preventDefault() {} });
		flushSync(() => {});
		if (injected.pet.getState().visible !== true) throw new Error("ghost click did not restore the cat");
		if (hasText(container, "Lv.") !== true) throw new Error("cat did not come back after restore");
		console.log("hidden→paw ghost→restore OK");
	}
	r.unmount();
}

/* ── autonomous walk: decide → step → commit ───────────────────── */
{
	const realRandom = Math.random;
	Math.random = () => 0.92; /* rest<0.5 → hop<0.68 → stretch<0.84 → walk */
	injected.pet.moveTo(700, 500); /* mid-screen so the walk has room */
	const r = clientRender(
		React.createElement(overlay.Component, {
			t,
			useSessions: () => false, /* not working → the cat may wander */
			useWorkspaces: () => null,
			...injected,
		})
	);
	const container = r.snapshot.container;
	flushSync(() => {});
	const hasClass = (needle) => {
		let found = false;
		(function walk(node) {
			if (!node || !node.children || found) return;
			for (const c of node.children) {
				const cls = (c.attributes && c.attributes.class) || "";
				if (cls.includes(needle)) found = true;
				walk(c);
			}
		})(container);
		return found;
	};
	/* baseline AFTER mount (mount may arm a bubble tick) */
	const before = timerQ.intervals.length;
	/* drain decide timeouts (wrapped in act so React commits normal-priority
	   state updates from the timer callbacks) until the walk interval appears */
	let guard = 0;
	while (timerQ.intervals.length <= before && guard++ < 60) {
		const t = timerQ.timeouts.shift();
		if (!t) break;
		act(() => t.fn());
	}
	if (timerQ.intervals.length <= before) throw new Error("walk decision never started");
	if (!hasClass("pet-cat-wrap") || !hasClass("is-walking")) throw new Error("walk class not applied while stepping");
	/* discard pre-existing intervals (engine tick / bubble tick), then drive the walk steps */
	timerQ.intervals.splice(0, before);
	guard = 0;
	/* movement is incremental (16px per step via moveTo); step until the cat both
	   reaches a screen edge AND the walk complete (interval self-clears) */
	const reachedEdge = (p) => p.x <= 200 || p.x >= 1240 || p.y >= 670 || p.y <= 220;
	let didReach = false;
	while (timerQ.intervals.length && guard++ < 200) {
		const t = timerQ.intervals.shift();
		if (!t) break;
		act(() => t.fn());
		if (!t.cleared) timerQ.intervals.push(t); /* repeating interval */
		const p = injected.pet.getState().pos;
		if (p && reachedEdge(p)) didReach = true;
	}
	const pos = injected.pet.getState().pos;
	if (!pos || (pos.x === 700 && pos.y === 500)) throw new Error("walk never moved: " + JSON.stringify(pos));
	/* the cat must have reached a screen edge (walked out of the center) */
	if (!didReach) throw new Error("walk did not reach a screen edge: " + JSON.stringify(pos));
	if (hasClass("is-walking")) throw new Error("walk class left on after arriving");
	r.unmount();
	Math.random = realRandom;
	console.log("edge crawl OK (x=" + pos.x + ", y=" + pos.y + " on screen edge)");
}

/* ── bottom-edge walk never stops on the horizontal center ─────── */
{
	const realRandom = Math.random;
	/* fresh queues so the fixed random sequence feeds only this widget's decide */
	timerQ.timeouts = [];
	timerQ.intervals = [];
	const r = clientRender(
		React.createElement(overlay.Component, {
			t,
			useSessions: () => false,
			useWorkspaces: () => null,
			...injected,
		})
	);
	const container = r.snapshot.container;
	/* keep ALL rolls in the bottom-left lane: decide=0.9 (walk, roll<0.86 would
	   not walk but 0.9 > 0.86 so it's the walk branch), then edge<0.5 (bottom),
	   then half-roll<0.5 (left), repeated low rolls for x/y */
	const seq = [0.9, 0.2, 0.3, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2];
	Math.random = () => (seq.length ? seq.shift() : 0.3);
	injected.pet.moveTo(700, 500);
	flushSync(() => {});
	const before = timerQ.intervals.length;
	let guard = 0;
	while (timerQ.intervals.length <= before && guard++ < 60) {
		const t = timerQ.timeouts.shift();
		if (t) act(() => t.fn());
	}
	if (timerQ.intervals.length <= before) throw new Error("bottom walk never started");
	timerQ.intervals.splice(0, before);
	guard = 0;
	/* walk from (700,500) down toward the bottom-left edge; step until y reaches it */
	while (timerQ.intervals.length && guard++ < 120) {
		const t = timerQ.intervals.shift();
		if (!t) break;
		act(() => t.fn());
		if (!t.cleared) timerQ.intervals.push(t);
		const p = injected.pet.getState().pos;
		if (p && p.y >= 900 - 230) break;
	}
	const pos = injected.pet.getState().pos;
	if (!pos) throw new Error("bottom walk produced no position");
	/* must land in the bottom-left half: x within the left 30%, y near the bottom */
	if (!(pos.x >= 88 && pos.x <= 1440 * 0.3 + 40)) throw new Error("bottom walk not on the left half: " + JSON.stringify(pos));
	if (!(pos.y >= 900 - 230 && pos.y <= 900 - 60)) throw new Error("bottom walk not on the bottom edge: " + JSON.stringify(pos));
	r.unmount();
	Math.random = realRandom;
	console.log("bottom-edge walk avoids the center OK (x=" + pos.x + ", y=" + pos.y + ")");
}

/* ── say() speech + stretch pose render ────────────────────────── */
{
	injected.pet.say("stretch");
	const st = injected.pet.getState();
	if (!st.bubble || !st.bubble.text) throw new Error("say() did not produce a bubble");
	/* new pools: walk / theme / hop / groom lines must resolve too */
	for (const key of ["walk", "theme", "hop", "groom"]) {
		injected.pet.say(key);
		if (!injected.pet.getState().bubble || !injected.pet.getState().bubble.text) throw new Error("say(" + key + ") produced no bubble");
	}
	console.log("say() speech (stretch/walk/theme/hop/groom) OK");
	const { CatSvg } = moduleExports.__internals;
	const poseChecks = ["stretch", "groom"];
	for (const poseName of poseChecks) {
		const svgDom = clientRender(React.createElement(CatSvg, { pose: poseName, size: 132 })).snapshot;
		let found = false;
		(function walk(node) {
			if (!node || !node.children || found) return;
			for (const c of node.children) {
				if (((c.attributes && c.attributes.class) || "").includes("pose-" + poseName)) found = true;
				walk(c);
			}
		})(svgDom);
		if (!found) throw new Error(poseName + " pose class missing on CatSvg");
	}
	console.log("stretch + groom poses render OK");
}

/* ── crawling cat: side-view svg used for the walk pose ────────── */
{
	const { CatCrawlSvg } = moduleExports.__internals;
	const svgDom = clientRender(React.createElement(CatCrawlSvg, { size: 176 })).snapshot;
	let crawl = false;
	let legs = 0;
	let tail = false;
	(function walk(n) {
		if (!n || !n.children) return;
		for (const c of n.children) {
			const cls = (c.attributes && c.attributes.class) || "";
			if (cls.includes("pet-crawl-svg")) crawl = true;
			if (cls.includes("pet-crawl-leg")) legs += 1;
			if (cls.includes("pet-crawl-tail")) tail = true;
			walk(c);
		}
	})(svgDom);
	if (!crawl) throw new Error("crawl svg did not render");
	if (legs < 4) throw new Error("crawl cat should have 4 legs, got " + legs);
	if (!tail) throw new Error("crawl cat tail missing");
	console.log("crawl cat svg OK (" + legs + " legs, tail, side view)");
}

/* ── head group: ears travel with the head (no detached ears) ──── */
{
	const { CatSvg } = moduleExports.__internals;
	const svgDom = clientRender(React.createElement(CatSvg, { pose: "idle", size: 132 })).snapshot;
	let headGroup = null;
	let earsInside = false;
	let mouth = false;
	let eyes = false;
	(function walk(n, insideGroup) {
		if (!n || !n.children) return;
		for (const c of n.children) {
			const cls = (c.attributes && c.attributes.class) || "";
			const inG = insideGroup || cls.includes("pet-head-group");
			if (cls.includes("pet-head-group")) headGroup = c;
			if (inG && cls.includes("pet-ears")) earsInside = true;
			if (cls.includes("pet-mouth")) mouth = true;
			if (cls.includes("pet-eyes-")) eyes = true;
			walk(c, inG);
		}
	})(svgDom, false);
	if (!headGroup) throw new Error("pet-head-group missing on CatSvg");
	if (!earsInside) throw new Error("ears are NOT inside the head group");
	if (!mouth) throw new Error("pet-mouth class missing (face transition target)");
	if (!eyes) throw new Error("pet-eyes-* class missing (face transition target)");
	console.log("head group + face transition classes OK");
}

/* ── eye tracking direction: facing-left inverts the horizontal axis ── */
{
	const dispatchWindow = (type, props) => {
		const listeners = (globalThis.window.__listeners[type] || []).slice();
		for (const fn of listeners) fn({ type, target: globalThis.window, preventDefault() {}, ...props });
	};
	const findSvg = (container) => {
		let found = null;
		(function walk(n) {
			if (!n || !n.children || found) return;
			for (const c of n.children) {
				if (((c.attributes && c.attributes.class) || "").includes("pose-")) found = c;
				walk(c);
			}
		})(container);
		return found;
	};
	const drainUntilWalk = () => {
		const ivBefore = timerQ.intervals.length;
		let guard = 0;
		while (timerQ.intervals.length <= ivBefore && guard++ < 60) {
			const t = timerQ.timeouts.shift();
			if (t) act(() => t.fn());
		}
		return timerQ.intervals.length > ivBefore;
	};

	/* control: facing right (no walk) — mouse right of the cat → positive --eye-dx */
	{
		injected.pet.moveTo(500, 600);
		const r = clientRender(
			React.createElement(overlay.Component, {
				t,
				useSessions: () => false,
				useWorkspaces: () => null,
				...injected,
			})
		);
		const svgEl = findSvg(r.snapshot.container);
		if (!svgEl) throw new Error("control: svg not found");
		dispatchWindow("mousemove", { clientX: 800, clientY: 500 }); /* right of cat (cx=700 in shim) */
		const dx = svgEl.style["--eye-dx"];
		const dxNum = parseFloat(dx || "");
		if (!Number.isFinite(dxNum) || dxNum <= 0) throw new Error("control: expected positive --eye-dx, got " + dx);
		r.unmount();
		console.log("eye tracking direction OK (facing right → positive)");
	}

	/* flipped: force a leftward walk (facing-left) — mouse right → NEGATIVE --eye-dx */
	{
		const realRandom = Math.random;
		Math.random = () => 0.9; /* walk branch; cat on the right strip → edge target is to its left */
		injected.pet.moveTo(1300, 600);
		const r = clientRender(
			React.createElement(overlay.Component, {
				t,
				useSessions: () => false,
				useWorkspaces: () => null,
				...injected,
			})
		);
		if (!drainUntilWalk()) throw new Error("flip test: walk never started");
		flushSync(() => {});
		const flipEl = findSvg(r.snapshot.container);
		if (!flipEl) throw new Error("flip test: svg not found");
		const flipWrap = flipEl.parentNode;
		if (!((flipWrap.attributes.class || "") + " " + (flipEl.parentNode.parentNode.attributes.class || "")).includes("facing-left"))
			throw new Error("flip test: cat did not face left during leftward walk");
		dispatchWindow("mousemove", { clientX: 800, clientY: 500 }); /* still right of cat */
		const dx = flipEl.style["--eye-dx"];
		const dxNum = parseFloat(dx || "");
		if (!Number.isFinite(dxNum) || dxNum >= 0) throw new Error("flip test: expected negative --eye-dx while facing left, got " + dx);
		r.unmount();
		Math.random = realRandom;
		console.log("eye tracking direction OK (facing left → inverted)");
	}
}

/* ── click interactions: cat toggles panel once; ⚙ toggles once ── */
{
	const fire = (container, type, target, coords) => {
		const listeners = (container._listeners[type] || []).slice();
		if (!listeners.length) throw new Error("no delegated listener for " + type);
		for (const fn of listeners) {
			fn({
				type,
				target,
				currentTarget: container,
				clientX: coords ? coords.x : 700,
				clientY: coords ? coords.y : 500,
				button: 0,
				pointerId: 1,
				stopPropagation() {},
				preventDefault() {},
			});
		}
	};
	const findByClass = (node, needle) => {
		let found = null;
		(function walk(n) {
			if (!n || !n.children || found) return;
			for (const c of n.children) {
				if (((c.attributes && c.attributes.class) || "").includes(needle)) found = c;
				walk(c);
			}
		})(node);
		return found;
	};
	const findButtonWithText = (node, needle) => {
		let found = null;
		(function walk(n) {
			if (!n || !n.children || found) return;
			for (const c of n.children) {
				if (c._text && String(c._text).includes(needle)) {
					let b = c;
					while (b && b.tagName !== "BUTTON") b = b.parentNode;
					if (b) found = b;
				}
				walk(c);
			}
		})(node);
		return found;
	};

	injected.pet.moveTo(700, 500);
	const r = clientRender(
		React.createElement(overlay.Component, {
			t,
			useSessions: () => false,
			useWorkspaces: () => null,
			...injected,
		})
	);
	const container = r.snapshot.container;
	const catWrap = findByClass(container, "pet-cat-wrap");
	if (!catWrap) throw new Error("cat-wrap not found for click test");

	/* click the cat → it gets petted (mood up, hearts bubble, panel stays closed) */
	const moodBefore = injected.pet.getState().mood;
	fire(container, "pointerdown", catWrap);
	fire(container, "pointerup", catWrap);
	flushSync(() => {});
	const moodAfter = injected.pet.getState().mood;
	if (moodAfter <= moodBefore) throw new Error("clicking the cat did not pet it (mood " + moodBefore + " → " + moodAfter + ")");
	if (findByClass(container, "pet-panel")) throw new Error("cat click should not open the panel");
	const bubble = findByClass(container, "pet-bubble");
	if (!bubble) throw new Error("petting should show a speech bubble");
	/* the bubble must live inside .pet-x so it travels with the cat (not detached) */
	let inX = false;
	let bn = bubble;
	while (bn) {
		if (((bn.attributes && bn.attributes.class) || "").includes("pet-x")) inX = true;
		bn = bn.parentNode;
	}
	if (!inX) throw new Error("bubble is NOT inside .pet-x — it would detach while crawling");
	console.log("cat click pets OK (bubble glued to .pet-x)");

	/* click the ⚙ menu button → panel toggles EXACTLY once (no double-toggle) */
	const gearBtn = findButtonWithText(container, "⚙");
	if (!gearBtn) throw new Error("gear button not found");
	fire(container, "pointerdown", gearBtn);
	fire(container, "pointerup", gearBtn);
	fire(container, "click", gearBtn);
	flushSync(() => {});
	if (!findByClass(container, "pet-panel")) throw new Error("gear button double-toggle: panel did not open");
	console.log("gear button toggles once OK");

	/* panel button still works: feed via the panel */
	const feedBtn = findButtonWithText(container, "panel.actions.feed");
	if (!feedBtn) throw new Error("feed button not found in panel");
	const hungerBefore = injected.pet.getState().hunger;
	fire(container, "pointerdown", feedBtn);
	fire(container, "pointerup", feedBtn);
	fire(container, "click", feedBtn);
	flushSync(() => {});
	const hungerAfter = injected.pet.getState().hunger;
	if (hungerAfter === hungerBefore) throw new Error("panel feed button did not act");
	console.log("panel feed button works OK");

	/* hovering the cat stops an in-flight walk */
	{
		/* close the panel first via the ⚙ toggle (walks pause while it is open) */
		const gear = findButtonWithText(container, "⚙");
		if (!gear) throw new Error("gear not found for hover test");
		fire(container, "pointerdown", gear);
		fire(container, "pointerup", gear);
		fire(container, "click", gear);
		flushSync(() => {});
		if (findByClass(container, "pet-panel")) throw new Error("panel did not close for hover test");
		const realRandom = Math.random;
		Math.random = () => 0.92;
		const ivBefore = timerQ.intervals.length;
		let guard = 0;
		while (timerQ.intervals.length <= ivBefore && guard++ < 60) {
			const t = timerQ.timeouts.shift();
			if (t) act(() => t.fn());
		}
		if (timerQ.intervals.length <= ivBefore) throw new Error("hover test: walk never started");
		/* run a few steps so the cat has actually moved, then hover it —
		   the walked distance must be committed (no teleport back) */
		timerQ.intervals.splice(0, ivBefore);
		guard = 0;
		while (guard++ < 5 && timerQ.intervals.length) {
			const t = timerQ.intervals.shift();
			if (!t) break;
			act(() => t.fn());
			if (!t.cleared) timerQ.intervals.push(t);
		}
		const posBeforeHover = injected.pet.getState().pos;
		/* hover the cat → motion cancelled, walk class removed
		   (act: pointerover is a continuous-priority event, flushSync cannot force it) */
		act(() => fire(container, "pointerover", catWrap));
		if ((catWrap.attributes.class || "").includes("is-walking")) throw new Error("hover did not stop the walk");
		const posAfterHover = injected.pet.getState().pos;
		/* position-driven walk leaves pos at the walked point; hovering must NOT
		   snap the cat back to the origin (the old transform-teleport) */
		if (posAfterHover && posAfterHover.x === 700 && posAfterHover.y === 500)
			throw new Error("hover-cancel teleported the cat back to origin: " + JSON.stringify(posAfterHover));
		Math.random = realRandom;
		console.log("hover stops the walk OK (kept x=" + posAfterHover.x + ")");
	}

	r.unmount();
}

/* ── minimized bubble: click restores, drag moves ───────────────── */
{
	const findMini = (container) => {
		let found = null;
		(function walk(n) {
			if (!n || !n.children || found) return;
			for (const c of n.children) {
				if (((c.attributes && c.attributes.class) || "").includes("pet-mini")) found = c;
				walk(c);
			}
		})(container);
		return found;
	};
	const fire = (container, type, target, coords) => {
		const listeners = (container._listeners[type] || []).slice();
		for (const fn of listeners) {
			fn({
				type,
				target,
				currentTarget: container,
				clientX: coords ? coords.x : 700,
				clientY: coords ? coords.y : 500,
				button: 0,
				pointerId: 1,
				stopPropagation() {},
				preventDefault() {},
			});
		}
	};

	injected.pet.moveTo(700, 500);
	injected.pet.minimize();
	const r = clientRender(
		React.createElement(overlay.Component, {
			t,
			useSessions: () => false,
			useWorkspaces: () => null,
			...injected,
		})
	);
	const container = r.snapshot.container;
	const mini = findMini(container);
	if (!mini) throw new Error("mini bubble did not render");
	if (injected.pet.getState().minimized !== true) throw new Error("minimized flag not set");

	/* click (pointerdown + pointerup without movement) → restores */
	fire(container, "pointerdown", mini, { x: 700, y: 500 });
	fire(container, "pointerup", mini, { x: 700, y: 500 });
	flushSync(() => {});
	if (injected.pet.getState().minimized !== false) throw new Error("clicking the mini bubble did not restore");
	if (findMini(container)) throw new Error("mini bubble still present after restore");
	console.log("mini bubble click restores OK");
	r.unmount();

	/* drag the mini → position moves, stays minimized */
	injected.pet.minimize();
	const r2 = clientRender(
		React.createElement(overlay.Component, {
			t,
			useSessions: () => false,
			useWorkspaces: () => null,
			...injected,
		})
	);
	const container2 = r2.snapshot.container;
	const mini2 = findMini(container2);
	const fire2 = (type, coords) => fire(container2, type, mini2, coords);
	fire2("pointerdown", { x: 700, y: 500 });
	fire2("pointermove", { x: 760, y: 530 });
	fire2("pointerup", { x: 760, y: 530 });
	flushSync(() => {});
	const pos = injected.pet.getState().pos;
	if (!pos || pos.x === 700) throw new Error("mini drag did not move the bubble: " + JSON.stringify(pos));
	if (injected.pet.getState().minimized !== true) throw new Error("mini drag should stay minimized");
	r2.unmount();
	console.log("mini bubble drag moves OK (x=" + pos.x + ")");
}

/* ── panel stays inside the viewport even at the screen bottom; head bubble hidden while open ── */
{
	const fire = (container, type, target) => {
		const listeners = (container._listeners[type] || []).slice();
		for (const fn of listeners) fn({ type, target, currentTarget: container, clientX: 200, clientY: 500, button: 0, pointerId: 1, stopPropagation() {}, preventDefault() {} });
	};
	const findByClass = (node, needle) => {
		let found = null;
		(function walk(n) {
			if (!n || !n.children || found) return;
			for (const c of n.children) {
				if (((c.attributes && c.attributes.class) || "").includes(needle)) found = c;
				walk(c);
			}
		})(node);
		return found;
	};

	injected.pet.restore(); /* the mini-drag test left it minimized */
	injected.pet.moveTo(200, 800); /* bottom-left, near vh=900 */
	const r = clientRender(
		React.createElement(overlay.Component, {
			t,
			useSessions: () => false,
			useWorkspaces: () => null,
			...injected,
		})
	);
	const container = r.snapshot.container;
	/* open the panel via the ⚙ button (cat click now pets instead) */
	const gear = (() => {
		let found = null;
		(function walk(n) {
			if (!n || !n.children || found) return;
			for (const c of n.children) {
				if (c._text && String(c._text).includes("⚙")) {
					let b = c;
					while (b && b.tagName !== "BUTTON") b = b.parentNode;
					if (b) found = b;
				}
				walk(c);
			}
		})(container);
		return found;
	})();
	if (!gear) throw new Error("panel viewport test: gear button not found");
	fire(container, "pointerdown", gear);
	fire(container, "pointerup", gear);
	fire(container, "click", gear);
	flushSync(() => {});
	const panel = findByClass(container, "pet-panel");
	if (!panel) throw new Error("panel did not open");
	const top = parseFloat(panel.style.top || "");
	const left = parseFloat(panel.style.left || "");
	if (!Number.isFinite(top) || top < 8) throw new Error("panel top out of viewport: " + top);
	if (!Number.isFinite(left) || left < 8 || left + 304 > 1440) throw new Error("panel left out of viewport: " + left);
	if (top + 660 > 900) throw new Error("panel bottom overflows viewport: top " + top);
	/* head bubble must be hidden while the panel is open */
	if (findByClass(container, "pet-bubble")) throw new Error("head bubble still shown while panel open");
	console.log("panel fits viewport at bottom (top=" + top + ", left=" + left + "), head bubble hidden OK");
	r.unmount();
}

/* ── panel render + theme chips ────────────────────────────────── */
{
	const { PetPanel, THEME_LIGHT, THEME_DARK } = moduleExports.__internals;
	let themeSet = null;
	const stableThemeSnap = { preference: "system", active: { id: "light", colorScheme: "light", tokens: {} }, themes: [], revision: 1 };
	const panelThemeFace = {
		subscribe: () => () => {},
		getSnapshot: () => stableThemeSnap,
		setTheme: (id) => (themeSet = id),
	};
	const stableLocaleSnap = { active: "zh", locales: [], revision: 1 };
	const panelLocaleFace = { subscribe: () => () => {}, getSnapshot: () => stableLocaleSnap };
	const panelDom = clientRender(
		React.createElement(PetPanel, {
			t,
			pet: injected.pet,
			themeFace: panelThemeFace,
			localeFace: panelLocaleFace,
			pose: "idle",
			style: {},
			onClose: () => {},
		})
	);
	if (!hasText(panelDom.snapshot, "panel.stats.hunger")) throw new Error("panel missing hunger stat");
	if (!hasText(panelDom.snapshot, "panel.actions.feed")) throw new Error("panel missing feed action");
	if (!hasText(panelDom.snapshot, "panel.theme.calicoLight")) throw new Error("panel missing theme chip");
	if (THEME_LIGHT.id !== "calico-light" || THEME_DARK.colorScheme !== "dark") throw new Error("bad theme definitions");
	/* clicking the light chip sets the theme through the face */
	const chips = [];
	(function walk(node) {
		if (!node || !node.children) return;
		for (const c of node.children) {
			if (c._text && String(c._text).includes("panel.theme.calicoLight")) {
				let btn = c;
				while (btn && btn.tagName !== "BUTTON") btn = btn.parentNode;
				if (btn) chips.push(btn);
			}
			walk(c);
		}
	})(panelDom.snapshot);
	if (!chips.length) throw new Error("theme chip button not found in tree");
	const container = panelDom.snapshot.container;
	const clickListeners = (container._listeners.click || []).slice();
	if (!clickListeners.length) throw new Error("no delegated click listeners on container");
	for (const fn of clickListeners) fn({ target: chips[0], currentTarget: container, stopPropagation() {}, preventDefault() {} });
	panelDom.unmount();
	if (themeSet !== "calico-light") throw new Error("theme chip did not set theme: " + themeSet);
	console.log("PetPanel render OK (stats, actions, theme chips functional)");
}

/* ── exercise the engine through the injected API ──────────────── */
const { pet } = injected;
const before = pet.getState();
pet.feed();
const afterFeed = pet.getState();
if (afterFeed.hunger !== Math.min(100, before.hunger + 30)) throw new Error("feed did not apply");
pet.play();
pet.sleep();
if (!pet.getState().sleeping) throw new Error("sleep did not apply");
pet.wake();
pet.pet();
pet.rename(" 小橘灯 ");
if (pet.getState().nickname !== "小橘灯") throw new Error("rename did not apply");
pet.minimize();
if (!pet.getState().minimized) throw new Error("minimize did not apply");
pet.restore();
pet.moveTo(100000, 50);
const pos = pet.getState().pos;
if (pos.x !== 1440 - 70 || pos.y !== 120) throw new Error("moveTo clamp failed: " + JSON.stringify(pos));
pet.reset();
if (pet.getState().level !== 1 || pet.getState().xp !== 0) throw new Error("reset did not apply");
console.log("engine actions OK — level:", pet.getState().level, "nickname:", pet.getState().nickname);

for (const d of disposers) d();
console.log("ALL SMOKE TESTS PASSED ✓");
