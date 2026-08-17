/**
 * dsh-pet-calico — browser half (client plugin bundle).
 *
 * A cute calico cat (三花猫) desktop pet for the DSH Web surface, registered
 * into the `shell.overlay` seat. Features:
 *   - floating draggable cat with pose/state animations (idle, work, play,
 *     eat, sleep, hungry, sad, happy) driven by stats + agent activity
 *   - stat system (hunger / mood / energy) with time decay, level & XP
 *   - interactions: pet, feed, play, sleep/wake, rename, reset, hide
 *   - speech bubbles with bilingual cute lines
 *   - two registered "calico" themes (暖阳 light / 月夜 dark) switchable
 *     from the pet panel
 *   - a General settings row with the visibility toggle
 *   - localStorage persistence + cross-tab sync
 *
 * Hand-written in the exact built-bundle format the module loader expects:
 * `window.__ModuleLoader__.load({ id, factory })` with an `exports` object
 * carrying `apply` / `inject` (a cordis object plugin).
 */
window.__ModuleLoader__.load({
	id: "dsh-pet-calico",
	factory: (require) => {
		"use strict";
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		const React = require("react");
		const {
			createElement,
			useEffect,
			useRef,
			useState,
			useReducer,
			useSyncExternalStore,
		} = React;

		/* ──────────────────────────────────────────────────────────────
		   styles
		────────────────────────────────────────────────────────────── */
		const CSS = [
			"@keyframes pet-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.02,1.045)}}",
			"@keyframes pet-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}",
			"@keyframes pet-blink{0%,89%,100%{transform:scaleY(1)}92%,96%{transform:scaleY(0.07)}}",
			"@keyframes pet-tail{0%,100%{transform:rotate(0deg)}50%{transform:rotate(16deg)}}",
			"@keyframes pet-float-up{0%{transform:translate(0,0) scale(.6);opacity:0}18%{opacity:1}100%{transform:translate(var(--fx,10px),-52px) scale(1.18);opacity:0}}",
			"@keyframes pet-bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}",
			"@keyframes pet-yarnspin{0%,100%{transform:rotate(-8deg) translateY(0)}50%{transform:rotate(10deg) translateY(-6px)}}",
			"@keyframes pet-sweatpulse{0%,100%{transform:translateY(0);opacity:.9}50%{transform:translateY(4px);opacity:.5}}",
			"@keyframes pet-pop{0%{transform:scale(.88);opacity:0}100%{transform:scale(1);opacity:1}}",
			"@keyframes pet-dot{0%,60%,100%{opacity:.25;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}",
			"@keyframes pet-pawtap{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}",
			"@keyframes pet-shine{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}",

			".pet-root{position:fixed;width:0;height:0;z-index:420;pointer-events:none;font-family:inherit}",
			".pet-root.is-default{right:96px;bottom:112px}",
			".pet-cat-wrap{position:absolute;left:50%;top:50%;width:132px;height:150px;transform:translate(-50%,-58%);pointer-events:auto;cursor:grab;user-select:none;-webkit-user-select:none}",
			".pet-cat-wrap:active{cursor:grabbing}",
			".pet-svg{display:block;width:100%;height:100%;filter:drop-shadow(0 12px 18px rgba(96,62,26,.24));animation:pet-breathe 4.4s ease-in-out infinite}",
			".pet-svg.pose-work{animation-duration:6.5s}",
			".pet-svg.pose-sleep{animation:pet-breathe 7s ease-in-out infinite}",
			".pet-svg.pose-play{animation:pet-bob .55s ease-in-out infinite}",
			".pet-svg.pose-feed{animation:pet-breathe 2.1s ease-in-out infinite}",
			".pet-tail{transform-box:view-box;transform-origin:162px 134px;animation:pet-tail 3.8s ease-in-out infinite}",
			".pet-svg.pose-sleep .pet-tail{animation:none;transform:rotate(56deg)}",
			".pet-svg.pose-play .pet-tail{animation-duration:.85s}",
			".pet-ear{transform-box:view-box;transition:transform .35s}",
			".pet-svg.pose-sad .pet-ear-l{transform:rotate(17deg);transform-origin:64px 34px}",
			".pet-svg.pose-sad .pet-ear-r{transform:rotate(-17deg);transform-origin:156px 34px}",
			".pet-eyes-normal .eye{transform-box:fill-box;transform-origin:50% 50%;animation:pet-blink 5.6s infinite}",
			".pet-svg.pose-work .paw-r{transform-box:fill-box;transform-origin:50% 100%;animation:pet-pawtap 1.7s ease-in-out infinite}",

			/* smooth face-form transitions: eyes and mouth pop in gently when the
			   pose switches instead of snapping (they are conditionally rendered) */
			"@keyframes pet-face{from{transform:scale(.72);opacity:0}to{transform:scale(1);opacity:1}}",
			".pet-eyes-normal,.pet-eyes-happy,.pet-eyes-closed{transform-box:fill-box;transform-origin:50% 50%;animation:pet-face .26s ease-out}",
			".pet-mouth{transform-box:fill-box;transform-origin:50% 50%;animation:pet-face .26s ease-out}",
			/* sit ↔ crawl switch: the svg fades in instead of snapping */
			"@keyframes pet-fade-in{from{opacity:0}to{opacity:1}}",
			".pet-svg{animation:pet-breathe 4.4s ease-in-out infinite,pet-fade-in .3s ease-out}",
			".pet-svg.pose-sleep{animation:pet-breathe 7s ease-in-out infinite,pet-fade-in .3s ease-out}",
			".pet-svg.pose-work{animation:pet-breathe 6.5s ease-in-out infinite,pet-fade-in .3s ease-out}",
			".pet-svg.pose-play{animation:pet-bob .55s ease-in-out infinite,pet-fade-in .3s ease-out}",
			".pet-svg.pose-feed{animation:pet-breathe 2.1s ease-in-out infinite,pet-fade-in .3s ease-out}",
			".pet-crawl-svg{animation:pet-crawl-body .52s ease-in-out infinite,pet-fade-in .3s ease-out}",
			".pet-cat-wrap.is-walking .pet-crawl-svg{animation:pet-crawl-body .52s ease-in-out infinite,pet-fade-in .3s ease-out}",

			/* autonomous movement: walk / hop / groom / stretch + eye tracking */
			"@keyframes pet-walk{0%,100%{transform:translateY(0) rotate(0deg)}25%{transform:translateY(-3px) rotate(4deg)}50%{transform:translateY(0) rotate(0deg)}75%{transform:translateY(-3px) rotate(-4deg)}}",
			"@keyframes pet-hop{0%,100%{transform:translateY(0) scale(1)}32%{transform:translateY(-18px) rotate(-2deg) scale(1)}45%{transform:translateY(-15px) rotate(1deg) scale(1.03,0.97)}62%{transform:translateY(0) scale(0.95,1.06)}}",
			"@keyframes pet-pawstep{from{transform:translate(0,0) rotate(0deg)}to{transform:translate(5px,-8px) rotate(8deg)}}",
			"@keyframes pet-headbob{0%,100%{transform:translateY(0)}50%{transform:translateY(1.8px)}}",
			"@keyframes pet-groom{0%,100%{transform:translate(7px,9px) rotate(9deg)}50%{transform:translate(6px,12px) rotate(11deg)}}",
			/* smooth the 140ms step ticks into continuous motion — no more sliding.
			   .pet-x is the transform point carrying BOTH the bubble and the cat,
			   so they never separate while crawling. */
			".pet-x{position:relative;will-change:transform;transition:transform .14s linear}",
			".pet-hop-wrap{width:100%;height:100%}",
			".pet-hop-wrap.is-hop{animation:pet-hop .62s ease-in-out}",
			".pet-svg-flip{width:100%;height:100%}",
			".pet-svg-flip.facing-left{transform:scaleX(-1)}",
			/* walk: rocking gait around the feet (origin near the paws), head
			   gently bobs with the stride, paws step forward in turn */
			".pet-cat-wrap.is-walking .pet-svg{animation:pet-walk .56s ease-in-out infinite;transform-origin:50% 86%}",
			".pet-cat-wrap.is-walking .pet-head-group{animation:pet-headbob .56s ease-in-out infinite;transform-box:fill-box}",
			".pet-cat-wrap.is-walking .pet-tail{animation-duration:.5s}",
			".pet-cat-wrap.is-walking .paw-l{transform-box:fill-box;transform-origin:50% 100%;animation:pet-pawstep .56s ease-in-out infinite alternate}",
			".pet-cat-wrap.is-walking .paw-r{transform-box:fill-box;transform-origin:50% 100%;animation:pet-pawstep .56s ease-in-out .28s infinite alternate}",

			/* crawl: a side-view cat creeping on all fours — body low, legs
			   alternate in diagonal pairs, tail up and swaying. Same container
			   size as the sitting cat so the pose switch never jumps. */
			".pet-cat-wrap.is-walking .pet-svg-flip{display:flex;align-items:center;justify-content:center;width:100%;height:100%}",
			"@keyframes pet-crawl-body{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}",
			"@keyframes pet-crawl-leg{from{transform:translate(0,0) rotate(0deg)}to{transform:translate(9px,-7px) rotate(7deg)}}",
			"@keyframes pet-crawl-tail{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(9deg)}}",
			"@keyframes pet-crawl-head{0%,100%{transform:translateY(0)}50%{transform:translateY(1.6px)}}",
			".pet-crawl-svg{animation:pet-crawl-body .52s ease-in-out infinite}",
			".pet-cat-wrap.is-walking .pet-crawl-svg{animation:pet-crawl-body .52s ease-in-out infinite}",
			".pet-crawl-svg .pet-crawl-tail{transform-box:view-box;transform-origin:46px 98px;animation:pet-crawl-tail .6s ease-in-out infinite}",
			".pet-crawl-svg .pet-crawl-head{animation:pet-crawl-head .52s ease-in-out infinite;transform-box:fill-box}",
			".pet-crawl-svg .pet-crawl-leg{transform-box:fill-box;transform-origin:50% 100%}",
			".pet-crawl-svg .leg-f1,.pet-crawl-svg .leg-h2{animation:pet-crawl-leg .52s ease-in-out infinite alternate}",
			".pet-crawl-svg .leg-f2,.pet-crawl-svg .leg-h1{animation:pet-crawl-leg .52s ease-in-out .26s infinite alternate}",
			".pet-crawl-eye .pupil{transform-box:fill-box;transform-origin:50% 50%;transform:translateY(var(--eye-dy,0px));transition:transform .14s ease-out}",
			/* groom: head dips to lick a lifted front paw, body leans in */
			".pet-svg.pose-groom .pet-head-group{animation:pet-groom 1.1s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 90%}",
			".pet-svg.pose-groom .pet-body{transform:translateY(3px) scaleX(0.98);transform-box:fill-box;transform-origin:50% 100%;transition:transform .4s ease}",
			".pet-svg.pose-groom .paw-l{transform:translate(5px,-11px) rotate(-12deg);transform-box:fill-box;transform-origin:50% 100%;transition:transform .4s ease}",
			".pet-svg.pose-groom .paw-r{transform:translateY(2px);transform-box:fill-box;transition:transform .4s ease}",
			".pet-svg.pose-groom .pet-tail{animation-duration:.8s}",
			".pet-svg.pose-groom .pet-ear-l{transform:rotate(-9deg);transform-box:view-box;transform-origin:64px 34px}",
			".pet-eyes-normal .pupil{transform-box:fill-box;transform-origin:50% 50%;transform:translate(var(--eye-dx,0px),var(--eye-dy,0px));transition:transform .14s ease-out}",
			".pet-svg.pose-stretch .pet-body{transform:scaleY(1.12) scaleX(0.97);transform-box:fill-box;transform-origin:50% 100%;transition:transform .5s ease}",
			".pet-svg.pose-stretch .pet-head-group{transform:translateY(-4px);transition:transform .5s ease}",
			".pet-svg.pose-stretch .paw{transform:translateY(-4px);transform-box:fill-box;transition:transform .5s ease}",
			".pet-svg.pose-stretch .pet-tail{animation-duration:1.4s}",

			".pet-menu{position:absolute;top:-8px;right:-8px;display:flex;gap:5px;opacity:0;transition:opacity .16s;z-index:5}",
			".pet-cat-wrap:hover .pet-menu{opacity:1}",
			".pet-menu-btn{width:26px;height:26px;border-radius:50%;border:1px solid var(--dsw-alias-border-l2,#E2CC9F);background:var(--dsw-alias-bg-overlay,#FFFBF2);color:var(--dsw-alias-label-primary,#4B3823);font-size:13px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(96,62,26,.2);padding:0}",
			".pet-menu-btn:hover{background:var(--dsw-alias-bg-layer-2,#F0DFC0)}",
			".pet-level{position:absolute;top:0;left:0;font-size:10px;font-weight:700;color:#FFF;background:linear-gradient(135deg,#F5A65B,#E07B2E);padding:2px 9px;border-radius:999px;box-shadow:0 2px 6px rgba(224,123,46,.4);pointer-events:none;z-index:4}",

			".pet-bubble{position:absolute;left:50%;top:-142px;transform:translateX(-50%);background:var(--dsw-alias-bg-overlay,#FFFBF2);border:1px solid var(--dsw-alias-border-l2,#E2CC9F);color:var(--dsw-alias-label-primary,#4B3823);padding:8px 14px;border-radius:16px;font-size:13px;line-height:1.5;max-width:230px;text-align:center;box-shadow:0 8px 22px rgba(96,62,26,.18);white-space:nowrap;animation:pet-pop .22s ease-out;pointer-events:none;z-index:3}",
			".pet-bubble::after{content:'';position:absolute;left:50%;bottom:-7px;margin-left:-7px;width:0;height:0;border-left:8px solid transparent;border-right:8px solid transparent;border-top:8px solid var(--dsw-alias-bg-overlay,#FFFBF2)}",

			".pet-fx{position:absolute;pointer-events:none;z-index:2;line-height:1}",
			".pet-heart{bottom:118px;left:50%;font-size:19px;animation:pet-float-up 1.7s ease-out infinite}",
			".pet-zzz{bottom:130px;right:6px;font-size:21px;animation:pet-float-up 2.6s ease-in-out infinite}",
			".pet-fish{bottom:52px;left:24px;font-size:26px;animation:pet-bounce .5s ease-in-out infinite}",
			".pet-yarn{bottom:2px;right:4px;font-size:25px;animation:pet-yarnspin 1.3s ease-in-out infinite}",
			".pet-sweat{top:36px;right:12px;font-size:16px;animation:pet-sweatpulse 2.4s ease-in-out infinite}",
			".pet-typing{position:absolute;top:-18px;left:50%;transform:translateX(-50%);display:flex;gap:4px;background:var(--dsw-alias-bg-overlay,#FFFBF2);border:1px solid var(--dsw-alias-border-l2,#E2CC9F);border-radius:999px;padding:5px 11px;z-index:3}",
			".pet-typing i{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-brand-primary,#E07B2E);animation:pet-dot 1.2s infinite}",
			".pet-typing i:nth-child(2){animation-delay:.2s}",
			".pet-typing i:nth-child(3){animation-delay:.4s}",

			".pet-mini{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:58px;height:58px;border-radius:50%;background:var(--dsw-alias-bg-overlay,#FFFBF2);border:1px solid var(--dsw-alias-border-l2,#E2CC9F);box-shadow:0 10px 22px rgba(96,62,26,.28);cursor:pointer;display:flex;align-items:center;justify-content:center;overflow:hidden;pointer-events:auto;animation:pet-pop .25s ease-out;transition:transform .15s}",
			".pet-mini:hover{transform:translate(-50%,-50%) scale(1.08)}",
			".pet-mini .pet-svg{width:100%;height:100%;filter:none}",
			"@keyframes pet-pulse{0%,100%{box-shadow:0 6px 16px rgba(96,62,26,.25)}50%{box-shadow:0 8px 22px rgba(224,123,46,.5)}}",
			".pet-ghost{position:absolute;left:0;top:0;transform:translate(-50%,-50%);width:42px;height:42px;border-radius:50%;border:1px solid var(--dsw-alias-border-l2,#E2CC9F);background:var(--dsw-alias-bg-overlay,#FFFBF2);box-shadow:0 6px 16px rgba(96,62,26,.25);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:20px;pointer-events:auto;opacity:.75;transition:opacity .15s,transform .15s;animation:pet-pulse 2.4s ease-in-out infinite}",
			".pet-ghost:hover{opacity:1;transform:translate(-50%,-50%) scale(1.1)}",

			".pet-panel{position:fixed;width:304px;max-height:min(78vh,660px);overflow:auto;background:var(--dsw-alias-bg-overlay,#FFFBF2);border:1px solid var(--dsw-alias-border-l2,#E2CC9F);border-radius:20px;box-shadow:0 20px 56px rgba(96,62,26,.3);padding:16px;z-index:430;animation:pet-pop .22s ease-out;color:var(--dsw-alias-label-primary,#4B3823);font-size:13px;pointer-events:auto}",
			".pet-panel-head{display:flex;align-items:center;gap:10px}",
			".pet-panel-avatar{width:38px;height:38px;border-radius:50%;background:#FBF0DE;border:1px solid var(--dsw-alias-border-l2,#E2CC9F);overflow:hidden;flex:0 0 auto}",
			".pet-panel-avatar .pet-svg{filter:none}",
			".pet-panel-name{flex:1;min-width:0}",
			".pet-panel-name input{width:100%;border:1px solid transparent;background:transparent;font-size:15px;font-weight:700;color:inherit;padding:4px 8px;border-radius:8px;box-sizing:border-box}",
			".pet-panel-name input:hover{border-color:var(--dsw-alias-border-l2,#E2CC9F)}",
			".pet-panel-name input:focus{border-color:var(--dsw-alias-border-l2,#E2CC9F);background:var(--dsw-alias-bg-layer-1,#F7EBD6);outline:none}",
			".pet-panel-lv{font-size:11px;font-weight:700;color:#B4541F;background:#FBE3C8;padding:2px 10px;border-radius:999px;white-space:nowrap}",
			".pet-panel-close{width:28px;height:28px;border-radius:50%;border:1px solid var(--dsw-alias-border-l2,#E2CC9F);background:transparent;cursor:pointer;color:inherit;font-size:13px;line-height:1;display:flex;align-items:center;justify-content:center;padding:0}",
			".pet-panel-close:hover{background:var(--dsw-alias-bg-layer-2,#F0DFC0)}",
			".pet-panel-pose{display:flex;flex-direction:column;align-items:center;padding:6px 0 2px}",
			".pet-panel-pose .pet-svg{width:112px;height:112px}",
			".pet-panel-line{margin-top:4px;font-size:12px;color:var(--dsw-alias-label-secondary,#8A7357);min-height:18px;text-align:center}",
			".pet-panel-section{margin-top:14px}",
			".pet-panel-section-title{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#8A7357);margin-bottom:8px;letter-spacing:.02em}",
			".pet-stat{margin-bottom:8px}",
			".pet-stat-head{display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:4px}",
			".pet-stat-icon{width:18px;text-align:center}",
			".pet-stat-label{flex:1}",
			".pet-stat-val{font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,#8A7357)}",
			".pet-stat-track{height:8px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#F0DFC0);overflow:hidden}",
			".pet-stat-fill{height:100%;border-radius:999px;transition:width .6s ease}",
			".pet-actions{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}",
			".pet-act{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 4px;border-radius:14px;border:1px solid var(--dsw-alias-border-l2,#E2CC9F);background:var(--dsw-alias-bg-layer-1,#F7EBD6);cursor:pointer;color:inherit;font-size:12px;transition:transform .09s,box-shadow .16s;font-family:inherit}",
			".pet-act:hover{transform:translateY(-2px);box-shadow:0 6px 14px rgba(96,62,26,.14)}",
			".pet-act:active{transform:translateY(0) scale(.97)}",
			".pet-act .pet-act-emoji{font-size:20px;line-height:1}",
			".pet-act.is-disabled{opacity:.55;cursor:not-allowed}",
			".pet-theme-chips{display:flex;gap:6px;flex-wrap:wrap}",
			".pet-chip{flex:1;padding:7px 8px;border-radius:12px;border:1px solid var(--dsw-alias-border-l2,#E2CC9F);background:var(--dsw-alias-bg-layer-1,#F7EBD6);color:inherit;cursor:pointer;font-size:12px;display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;font-family:inherit}",
			".pet-chip.is-active{border-color:#E07B2E;background:#FBE3C8;color:#8A4A12;font-weight:600}",
			".pet-opts{display:flex;flex-direction:column;gap:10px}",
			".pet-opt-row{display:flex;align-items:center;justify-content:space-between;gap:8px}",
			".pet-opt-label{font-size:12px}",
			".pet-opt-danger{border:1px solid var(--dsw-alias-border-l2,#E2CC9F);background:transparent;color:var(--dsw-alias-label-secondary,#8A7357);font-size:12px;padding:5px 12px;border-radius:10px;cursor:pointer;font-family:inherit}",
			".pet-opt-danger:hover{color:var(--dsw-alias-state-error-primary,#C6452F);border-color:var(--dsw-alias-state-error-primary,#C6452F)}",
			".pet-panel-hint{margin-top:12px;text-align:center;font-size:11px;color:var(--dsw-alias-label-secondary,#8A7357)}",
			".pet-switch{position:relative;width:38px;height:21px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,#E2CC9F);background:var(--dsw-alias-bg-layer-2,#F0DFC0);cursor:pointer;transition:background .16s,border-color .16s;padding:0;flex:0 0 auto}",
			".pet-switch-knob{position:absolute;top:2px;left:2px;width:15px;height:15px;border-radius:50%;background:#FFF;box-shadow:0 1px 4px rgba(0,0,0,.28);transition:transform .16s}",
			".pet-switch.is-on{background:var(--dsw-alias-brand-primary,#E07B2E);border-color:var(--dsw-alias-brand-primary,#E07B2E)}",
			".pet-switch.is-on .pet-switch-knob{transform:translateX(17px)}",
			".pet-settings-row{display:flex;align-items:center;gap:12px;padding:14px 0}",
			".pet-settings-icon{width:38px;height:38px;border-radius:12px;background:#FBF0DE;display:flex;align-items:center;justify-content:center;font-size:19px;border:1px solid var(--dsw-alias-border-l2,#E2CC9F);flex:0 0 auto}",
			".pet-settings-info{flex:1;min-width:0}",
			".pet-settings-title{font-size:14px;color:var(--dsw-alias-label-primary,#4B3823)}",
			".pet-settings-sub{font-size:12px;color:var(--dsw-alias-label-secondary,#8A7357);margin-top:2px}",
		].join("\n");

		function injectStyles() {
			if (typeof document === "undefined") return;
			const tagId = "dsh-pet-calico/styles";
			if (document.querySelector('style[data-plugin-css="' + tagId + '"]') !== null) return;
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-pet-calico";
			tag.dataset.pluginCss = tagId;
			tag.textContent = CSS;
			document.head.appendChild(tag);
		}
		injectStyles();

		/* ──────────────────────────────────────────────────────────────
		   small utils
		────────────────────────────────────────────────────────────── */
		function clamp(n, a, b) {
			if (a === undefined) a = 0;
			if (b === undefined) b = 100;
			return Math.min(b, Math.max(a, n));
		}
		function pick(arr) {
			return arr[Math.floor(Math.random() * arr.length)];
		}
		function clampNum(v, a, b, fallback) {
			const n = Number(v);
			return Number.isFinite(n) ? clamp(n, a, b) : fallback;
		}

		/* ──────────────────────────────────────────────────────────────
		   speech pools (bilingual; picked by the active locale)
		────────────────────────────────────────────────────────────── */
		const LINES = {
			zh: {
				greet: ["喵～我来啦！", "今天也要一起加油鸭，喵～", "呼啊…睡醒了，喵～"],
				idle: [
					"喵？有什么要我帮忙看的吗？",
					"尾巴摇摇，心情好好喵～",
					"盯着你看…我是不是很可爱？",
					"喵生思考中……",
					"闻到了小鱼干的味道，喵？",
					"呼啊……有点想睡觉了喵……",
					"我的尾巴好像有自己的想法喵～",
					"喵～你今天也要元气满满哦！",
					"让我看看你在忙什么……",
					"给键盘按个爪印，喵！",
				],
				walk: ["一二一，一二一，喵！", "散步真开心喵～", "偷偷去看看那边的风景喵～", "匍匐前进！喵～", "悄悄爬过去……别被发现喵！"],
				theme: ["换上三花色，喵！", "暖洋洋的颜色，好喜欢喵～", "夜色中的我也很酷喵～"],
				pet: ["呼噜呼噜～好舒服喵～", "再摸一下嘛，喵～", "嘿嘿，被摸头啦"],
				feed: ["小鱼干！最喜欢了，喵！", "啊呜啊呜…好吃喵～", "吃饱啦，谢谢铲屎官！"],
				feedFull: ["吃不下了啦，喵～", "肚子圆滚滚的…"],
				play: ["再来一次！再来一次喵！", "接住啦！我超厉害吧，喵～", "好耶，玩耍时间！"],
				playTired: ["没力气了…让我先睡会儿喵…"],
				sleep: ["呼…呼…Zzz", "晚安喵…"],
				wake: ["唔…？喵…该起床啦？", "伸个懒腰…喵～"],
				stretch: ["伸个懒腰…喵～", "呼啊…好舒服，喵～"],
				hop: ["耶！蹦蹦！喵～", "跳高高！喵！"],
				groom: ["理理毛，做一只精致的喵～", "嗯…这边也要舔干净喵～", "舔舔爪子，嘿嘿，喵～"],
				hungry: ["肚子咕咕叫了…喵…", "有点饿了呢，喵…", "小鱼干…在哪里喵…", "要是小鱼干能自己飞过来就好啦喵…"],
				sad: ["喵…好无聊，陪我玩一会儿嘛", "呜呜…没人理我…", "哼，我要去键盘上睡觉，喵！", "无聊到开始追自己的尾巴了……喵"],
				work: ["你在忙呀，我乖乖等你喵～", "认真工作的样子好帅喵～", "喵不打扰你，就看着～"],
				levelup: ["我长大了一点点，喵！Lv.{level} 啦！"],
				reset: ["唔…我变回小奶猫啦，喵？"],
				rename: ["喵！我喜欢这个名字！"],
				hidden: ["要再见到我，去设置里找「三花猫宠物」喵～"],
			},
			en: {
				greet: ["Meow~ I'm here!", "Let's do great things today, meow~", "Yawn… just woke up, meow~"],
				idle: [
					"Meow? Need me to keep an eye on anything?",
					"Tail wagging, feeling great meow~",
					"Staring at you… am I cute?",
					"Pondering the meaning of catness……",
					"Do I smell fish snacks, meow?",
					"Yaaawn… a bit sleepy, meow…",
					"My tail seems to have a mind of its own, meow~",
					"Meow~ stay positive today!",
					"Let me see what you're working on…",
					"Time to pawprint your keyboard, meow!",
				],
				walk: ["Left, right, left, right, meow!", "Strolling is fun, meow~", "Let me peek at the view over there, meow~", "Creeping forward! Meow~", "Sneaking over… don't tell anyone, meow!"],
				theme: ["Calico colors, meow!", "Warm colors, I love them, meow~", "I look cool at night too, meow~"],
				pet: ["Purrr… that feels so good, meow~", "A little more, please, meow~", "Hehe, head pats!"],
				feed: ["Fish snacks! My favorite, meow!", "Nom nom… tasty, meow~", "Full now, thanks hooman!"],
				feedFull: ["I can't eat another bite, meow~", "My tummy is so round…"],
				play: ["Again! Again, meow!", "Caught it! I'm amazing, right, meow~", "Yay, playtime!"],
				playTired: ["No energy… let me nap first, meow…"],
				sleep: ["Purr… purr… Zzz", "Goodnight, meow…"],
				wake: ["Mm…? Meow… time to wake up?", "Big stretch… meow~"],
				stretch: ["Big stretch… meow~", "Yaaawn… that felt good, meow~"],
				hop: ["Yay! Boing! Meow~", "Jumping high! Meow!"],
				groom: ["Grooming time — a refined cat, meow~", "Mm… this side needs licking clean, meow~", "Lick lick paw, hehe, meow~"],
				hungry: ["My tummy is rumbling… meow…", "A little hungry, meow…", "Fish snacks… where are you, meow…", "If only fish snacks could fly over by themselves, meow…"],
				sad: ["Meow… I'm bored, play with me a little", "Whimper… nobody's paying attention to me…", "Hmph, I'm going to nap on your keyboard, meow!", "So bored I'm chasing my own tail… meow"],
				work: ["You're busy — I'll wait quietly, meow~", "You look so cool when you focus, meow~", "I won't interrupt, just watching~"],
				levelup: ["I grew a little, meow! Now Lv.{level}!"],
				reset: ["Huh… I'm a kitten again, meow?"],
				rename: ["Meow! I love this name!"],
				hidden: ["To see me again, find 'Calico Cat Pet' in Settings, meow~"],
			},
		};

		/* ──────────────────────────────────────────────────────────────
		   UI dictionaries (the slot locale namespace; zh + en required)
		────────────────────────────────────────────────────────────── */
		const NS = "pet.calico";
		const DICT_ZH = {
			"panel.open": "打开面板",
			"panel.minimize": "收起小猫",
			"panel.subtitle": "三花猫宠物",
			"panel.stats.hunger": "饱食",
			"panel.stats.mood": "心情",
			"panel.stats.energy": "精力",
			"panel.actions.pet": "抚摸",
			"panel.actions.feed": "喂食",
			"panel.actions.play": "玩耍",
			"panel.actions.sleep": "睡觉",
			"panel.actions.wake": "叫醒",
			"panel.theme.title": "三花主题",
			"panel.theme.calicoLight": "三花·暖阳",
			"panel.theme.calicoDark": "三花·月夜",
			"panel.theme.system": "跟随系统",
			"panel.opts.visible": "显示宠物",
			"panel.opts.reset": "重置宠物",
			"panel.hint": "拖动小猫可以移动位置",
			"panel.nickname.placeholder": "给小猫取个名字…",
			"panel.ghost": "找回小猫",
			"settings.title": "三花猫宠物",
			"settings.subtitle": "桌面小猫咪：状态、互动与三花主题",
		};
		const DICT_EN = {
			"panel.open": "Open panel",
			"panel.minimize": "Minimize",
			"panel.subtitle": "Calico Cat Pet",
			"panel.stats.hunger": "Hunger",
			"panel.stats.mood": "Mood",
			"panel.stats.energy": "Energy",
			"panel.actions.pet": "Pet",
			"panel.actions.feed": "Feed",
			"panel.actions.play": "Play",
			"panel.actions.sleep": "Sleep",
			"panel.actions.wake": "Wake",
			"panel.theme.title": "Calico theme",
			"panel.theme.calicoLight": "Calico Day",
			"panel.theme.calicoDark": "Calico Night",
			"panel.theme.system": "System",
			"panel.opts.visible": "Show pet",
			"panel.opts.reset": "Reset pet",
			"panel.hint": "Drag the cat to move it around",
			"panel.nickname.placeholder": "Name your kitten…",
			"panel.ghost": "Bring the cat back",
			"settings.title": "Calico Cat Pet",
			"settings.subtitle": "A desk cat with stats, playtime and a calico theme",
		};

		/* ──────────────────────────────────────────────────────────────
		   pet state store (localStorage persistence + cross-tab sync)
		────────────────────────────────────────────────────────────── */
		const KEY = "dsh.pet-calico.v1";
		const GREET_KEY = "dsh.pet-calico.greeted.v1";
		let langFn = () => "zh";

		function defaultState() {
			return {
				nickname: "奶糖",
				adoptedAt: Date.now(),
				hunger: 84,
				mood: 90,
				energy: 94,
				xp: 0,
				level: 1,
				visible: true,
				minimized: false,
				pos: null, // {x, y} viewport center of the cat; null = default corner
				lastTick: Date.now(),
				sleeping: false,
				burst: null, // {kind, until}
				bubble: null, // {text, until}
				lastLineAt: 0,
			};
		}

		function loadState() {
			try {
				const raw = window.localStorage.getItem(KEY);
				if (!raw) return defaultState();
				const s = JSON.parse(raw);
				const d = defaultState();
				const out = { ...d };
				if (typeof s.nickname === "string" && s.nickname.trim()) out.nickname = s.nickname.trim().slice(0, 16);
				out.adoptedAt = clampNum(s.adoptedAt, 0, Infinity, d.adoptedAt);
				out.hunger = clampNum(s.hunger, 0, 100, d.hunger);
				out.mood = clampNum(s.mood, 0, 100, d.mood);
				out.energy = clampNum(s.energy, 0, 100, d.energy);
				out.xp = clampNum(s.xp, 0, Infinity, 0);
				out.level = Math.max(1, clampNum(s.level, 1, Infinity, 1) | 0);
				if (typeof s.visible === "boolean") out.visible = s.visible;
				if (typeof s.minimized === "boolean") out.minimized = s.minimized;
				if (s.pos && Number.isFinite(Number(s.pos.x)) && Number.isFinite(Number(s.pos.y))) {
					out.pos = { x: Number(s.pos.x), y: Number(s.pos.y) };
				}
				out.lastTick = clampNum(s.lastTick, 0, Date.now(), Date.now());
				out.sleeping = s.sleeping === true;
				out.lastLineAt = clampNum(s.lastLineAt, 0, Date.now(), 0);
				return out;
			} catch {
				return defaultState();
			}
		}

		let state = loadState();
		const listeners = new Set();

		function getState() {
			return state;
		}
		function subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		}
		function commit(next) {
			state = next;
			try {
				window.localStorage.setItem(KEY, JSON.stringify(state));
			} catch {}
			for (const fn of listeners) fn();
		}
		function reloadFromStorage(raw) {
			try {
				const s = JSON.parse(raw);
				if (s && typeof s === "object") {
					const merged = { ...loadState(), ...s };
					commit(merged);
				}
			} catch {}
		}

		function xpNeeded(level) {
			return 120 + (level - 1) * 80;
		}
		function speakText(key, s) {
			const pool = (LINES[langFn()] || LINES.zh)[key];
			if (!pool) return "";
			return pick(pool).replace("{level}", String(s ? s.level : ""));
		}
		function line(key, s, untilMs) {
			return { text: speakText(key, s), until: Date.now() + (untilMs || 8000) };
		}

		function act(kind) {
			const now = Date.now();
			const s = state;
			const next = { ...s };
			let bubble = null;
			let burst = null;
			let dxp = 0;
			switch (kind) {
				case "pet":
					if (s.sleeping) {
						next.sleeping = false;
						next.mood = clamp(s.mood + 8);
						bubble = line("wake", next);
					} else {
						next.mood = clamp(s.mood + 12);
						dxp = 6;
						bubble = line("pet", next);
						burst = { kind: "pet", until: now + 3600 };
					}
					break;
				case "feed":
					if (s.hunger >= 95) {
						bubble = line("feedFull", next);
					} else {
						next.hunger = clamp(s.hunger + 30);
						next.mood = clamp(s.mood + 5);
						dxp = 8;
						bubble = line("feed", next);
						burst = { kind: "feed", until: now + 3600 };
					}
					break;
				case "play":
					if (s.energy < 10) {
						bubble = line("playTired", next);
					} else {
						next.mood = clamp(s.mood + 18);
						next.energy = clamp(s.energy - 14);
						next.hunger = clamp(s.hunger - 4);
						dxp = 14;
						bubble = line("play", next);
						burst = { kind: "play", until: now + 3600 };
					}
					break;
				case "sleep":
					next.sleeping = true;
					bubble = line("sleep", next);
					break;
				case "wake":
					next.sleeping = false;
					next.mood = clamp(s.mood + 3);
					bubble = line("wake", next);
					break;
				case "rename": {
					next.nickname = String(arguments[1] || "").trim().slice(0, 16) || next.nickname;
					bubble = line("rename", next);
					break;
				}
				case "say": {
					const key = String(arguments[1] || "idle");
					const pool = (LINES[langFn()] || LINES.zh)[key];
					if (pool && pool.length) bubble = line(key, next);
					break;
				}
				case "greet":
					bubble = line("greet", next);
					break;
				case "toggleVisible":
					next.visible = !s.visible;
					if (next.visible) bubble = line("greet", next);
					break;
				case "hide":
					next.visible = false;
					break;
				case "reset": {
					const d = defaultState();
					next.nickname = s.nickname;
					next.hunger = d.hunger;
					next.mood = d.mood;
					next.energy = d.energy;
					next.xp = 0;
					next.level = 1;
					next.sleeping = false;
					next.minimized = false;
					next.pos = null;
					bubble = line("reset", next);
					break;
				}
				case "minimize":
					next.minimized = true;
					break;
				case "restore":
					next.minimized = false;
					bubble = line("greet", next);
					break;
			}
			if (dxp > 0) {
				let { level, xp } = next;
				xp += dxp;
				let leveled = false;
				while (xp >= xpNeeded(level)) {
					xp -= xpNeeded(level);
					level += 1;
					leveled = true;
				}
				next.level = level;
				next.xp = xp;
				if (leveled) {
					bubble = line("levelup", next, 9000);
					burst = { kind: "levelup", until: now + 5200 };
				}
			}
			if (bubble) {
				next.bubble = bubble;
				next.lastLineAt = now;
			}
			if (burst) next.burst = burst;
			commit(next);
		}

		function engineTick() {
			const now = Date.now();
			const s = state;
			if (!s.visible) {
				if (s.lastTick !== now) commit({ ...s, lastTick: now });
				return;
			}
			const dt = clamp((now - s.lastTick) / 60000, 0, 1440);
			let hunger = s.hunger;
			let mood = s.mood;
			let energy = s.energy;
			if (s.sleeping) {
				energy = clamp(energy + 2.4 * dt);
				hunger = clamp(hunger - 0.35 * dt);
				mood = clamp(mood - 0.2 * dt);
			} else {
				hunger = clamp(hunger - 1.15 * dt);
				mood = clamp(mood - 0.5 * dt);
				energy = clamp(energy - 0.45 * dt);
			}
			const next = { ...s, hunger, mood, energy, lastTick: now };
			let bubble = null;
			if (!s.sleeping && energy <= 10) {
				next.sleeping = true;
				bubble = line("sleep", next);
			} else if (hunger < 20 && now - s.lastLineAt > 240000) {
				bubble = line("hungry", next);
			} else if (mood < 20 && now - s.lastLineAt > 240000) {
				bubble = line("sad", next);
			}
			if (bubble) {
				next.bubble = bubble;
				next.lastLineAt = now;
			}
			commit(next);
		}

		function maybeIdleLine() {
			const now = Date.now();
			const s = state;
			if (!s.visible || s.sleeping) return;
			if (s.bubble && now < s.bubble.until) return;
			if (now - s.lastLineAt < 90000) return;
			if (Math.random() > 0.5) return;
			commit({ ...s, bubble: line("idle", s), lastLineAt: now });
		}

		const PET_API = {
			subscribe,
			getState,
			pet: () => act("pet"),
			feed: () => act("feed"),
			play: () => act("play"),
			sleep: () => act("sleep"),
			wake: () => act("wake"),
			rename: (name) => act("rename", name),
			greet: () => act("greet"),
			say: (key) => act("say", key),
			reset: () => act("reset"),
			toggleVisible: () => act("toggleVisible"),
			minimize: () => act("minimize"),
			restore: () => act("restore"),
			moveTo: (x, y) => {
				const vw = window.innerWidth || 800;
				const vh = window.innerHeight || 600;
				commit({ ...state, pos: { x: clamp(x, 70, vw - 70), y: clamp(y, 120, vh - 100) } });
			},
		};

		/* ──────────────────────────────────────────────────────────────
		   the calico cat (SVG)
		────────────────────────────────────────────────────────────── */
		function Eyes({ pose }) {
			const happy = pose === "happy" || pose === "pet" || pose === "feed" || pose === "play" || pose === "levelup" || pose === "stretch" || pose === "groom";
			const closed = pose === "sleep";
			const sad = pose === "sad";
			const big = pose === "hungry";
			const pupils = [
				["eye-l", 87, 79],
				["eye-r", 133, 79],
			];
			if (closed) {
				return createElement(
					"g",
					{ className: "pet-eyes-closed" },
					createElement("path", { d: "M76 82 Q86 90 96 82", fill: "none", stroke: "#3A2E28", strokeWidth: 4, strokeLinecap: "round" }),
					createElement("path", { d: "M124 82 Q134 90 144 82", fill: "none", stroke: "#3A2E28", strokeWidth: 4, strokeLinecap: "round" })
				);
			}
			if (happy) {
				return createElement(
					"g",
					{ className: "pet-eyes-happy" },
					createElement("path", { d: "M76 80 Q87 68 98 80", fill: "none", stroke: "#3A2E28", strokeWidth: 4, strokeLinecap: "round" }),
					createElement("path", { d: "M122 80 Q133 68 144 80", fill: "none", stroke: "#3A2E28", strokeWidth: 4, strokeLinecap: "round" })
				);
			}
			return createElement(
				"g",
				{ className: "pet-eyes-normal" },
				pupils.map(([cls, cx, cy]) =>
					createElement(
						"g",
						{ className: "eye " + cls, key: cls },
						createElement("ellipse", { cx, cy, rx: 10, ry: 12, fill: "#FFFFFF", stroke: "#E3D2BF", strokeWidth: 1.5 }),
						createElement("circle", {
							className: "pupil",
							cx: cx + (big ? 0 : 1),
							cy: cy + (sad ? 3 : 1),
							r: big ? 8 : 5.6,
							fill: "#3A2E28",
						}),
						createElement("circle", { className: "shine", cx: cx + 2.4, cy: cy - (sad ? 2 : 3), r: 1.9, fill: "#FFFFFF" }),
						sad ? createElement("path", { d: `M${cx - 8} ${cy - 12} L${cx + 2} ${cy - 9}`, stroke: "#5A4B42", strokeWidth: 3, strokeLinecap: "round" }) : null
					)
				)
			);
		}

		function Mouth({ pose }) {
			if (pose === "hungry") {
				return createElement("ellipse", { className: "pet-mouth pet-mouth-open", cx: 110, cy: 95, rx: 5, ry: 6, fill: "#7A4A4A" });
			}
			if (pose === "sleep") {
				return createElement("path", { className: "pet-mouth pet-mouth-sleep", d: "M105 93 Q110 96 115 93", fill: "none", stroke: "#8A7260", strokeWidth: 2.5, strokeLinecap: "round" });
			}
			if (pose === "happy" || pose === "pet" || pose === "feed" || pose === "play" || pose === "levelup" || pose === "stretch" || pose === "groom") {
				return createElement(
					"g",
					{ className: "pet-mouth pet-mouth-smile" },
					createElement("path", { d: "M101 90 Q110 103 119 90 Z", fill: "#7A4A4A" }),
					createElement("path", { d: "M105 95 Q110 101 115 95 Z", fill: "#F3A9B8" })
				);
			}
			if (pose === "sad") {
				return createElement("path", { className: "pet-mouth pet-mouth-sad", d: "M103 96 Q110 90 117 96", fill: "none", stroke: "#8A7260", strokeWidth: 2.5, strokeLinecap: "round" });
			}
			return createElement("path", { className: "pet-mouth pet-mouth-w", d: "M103 92 Q110 99 117 92", fill: "none", stroke: "#8A7260", strokeWidth: 2.5, strokeLinecap: "round" });
		}

		function CatSvg({ pose, size, svgRef }) {
			const work = pose === "work";
			return createElement(
				"svg",
				{
					ref: svgRef,
					className: "pet-svg pose-" + (pose || "idle"),
					viewBox: "0 0 220 200",
					width: size || 128,
					height: size || 128,
					"aria-hidden": true,
				},
				/* tail */
				createElement(
					"g",
					{ className: "pet-tail" },
					createElement("path", { d: "M160 134 C 186 136 206 110 196 84", fill: "none", stroke: "#F5A65B", strokeWidth: 13, strokeLinecap: "round" }),
					createElement("circle", { cx: 196, cy: 84, r: 7, fill: "#FFF7EE" })
				),
				/* head assembly (ears + face move together — no more detached ears) */
				createElement(
					"g",
					{ className: "pet-head-group" },
					/* ears */
					createElement(
						"g",
						{ className: "pet-ears" },
						createElement("path", { className: "pet-ear pet-ear-l", d: "M64 46 L34 4 L90 24 Z", fill: "#F5A65B", stroke: "#D98B45", strokeWidth: 3, strokeLinejoin: "round" }),
						createElement("path", { d: "M60 41 L45 14 L76 27 Z", fill: "#F3A9B8" }),
						createElement("path", { className: "pet-ear pet-ear-r", d: "M156 46 L186 4 L130 24 Z", fill: "#5A4B42", stroke: "#46372F", strokeWidth: 3, strokeLinejoin: "round" }),
						createElement("path", { d: "M160 41 L175 14 L144 27 Z", fill: "#F3A9B8" })
					),
					/* head */
					createElement("circle", { className: "pet-head", cx: 110, cy: 72, r: 54, fill: "#FFF7EE", stroke: "#E3D2BF", strokeWidth: 3 }),
					createElement("path", { d: "M58 84 C 56 50 84 28 100 34 C 94 54 90 70 84 82 C 76 92 62 92 58 84 Z", fill: "#F5A65B" }),
					createElement("path", { d: "M156 32 C 162 44 162 58 156 68 C 148 76 142 74 140 64 C 138 50 146 36 156 32 Z", fill: "#5A4B42" }),
					/* eyes */
					createElement(Eyes, { pose }),
					/* nose + mouth + whiskers */
					createElement("path", { d: "M106 84 L114 84 L110 90 Z", fill: "#F3A9B8" }),
					createElement(Mouth, { pose }),
					createElement(
						"g",
						{ stroke: "#D8C4AC", strokeWidth: 2.5, strokeLinecap: "round" },
						createElement("path", { d: "M96 90 L62 86" }),
						createElement("path", { d: "M96 96 L62 96" }),
						createElement("path", { d: "M96 102 L64 106" }),
						createElement("path", { d: "M124 90 L158 86" }),
						createElement("path", { d: "M124 96 L158 96" }),
						createElement("path", { d: "M124 102 L156 106" })
					),
					/* blush */
					createElement("ellipse", { cx: 70, cy: 94, rx: 8, ry: 5, fill: "#F8B4C4", opacity: 0.6 }),
					createElement("ellipse", { cx: 150, cy: 94, rx: 8, ry: 5, fill: "#F8B4C4", opacity: 0.6 }),
					/* focus brows while working */
					work
						? createElement(
								"g",
								{ stroke: "#5A4B42", strokeWidth: 3, strokeLinecap: "round" },
								createElement("path", { d: "M80 58 L94 62" }),
								createElement("path", { d: "M140 58 L126 62" })
							)
						: null
				),
				/* body */
				createElement("ellipse", { className: "pet-body", cx: 110, cy: 146, rx: 60, ry: 44, fill: "#FFF7EE", stroke: "#E3D2BF", strokeWidth: 3 }),
				createElement("path", { d: "M58 128 C 72 110 96 106 104 116 C 96 142 70 154 54 148 C 44 142 50 134 58 128 Z", fill: "#F5A65B" }),
				createElement("path", { d: "M160 110 C 152 98 134 96 126 106 C 134 132 152 142 162 136 C 170 130 166 118 160 110 Z", fill: "#5A4B42" }),
				/* paws */
				createElement(
					"g",
					{ className: "pet-paws" },
					createElement("ellipse", { className: "paw paw-l", cx: 82, cy: 158, rx: 13, ry: 9, fill: "#FFF7EE", stroke: "#E3D2BF", strokeWidth: 3 }),
					createElement("ellipse", { className: "paw paw-r", cx: 138, cy: 158, rx: 13, ry: 9, fill: "#FFF7EE", stroke: "#E3D2BF", strokeWidth: 3 })
				),
				/* collar + bell */
				createElement(
					"g",
					{ className: "pet-collar" },
					createElement("path", { d: "M82 106 Q110 118 138 106 L138 118 Q110 130 82 118 Z", fill: "#E4574F" }),
					createElement("circle", { cx: 110, cy: 126, r: 7, fill: "#F5C542", stroke: "#D9A520", strokeWidth: 2 }),
					createElement("path", { d: "M110 131 L110 135", stroke: "#D9A520", strokeWidth: 2, strokeLinecap: "round" })
				)
			);
		}

		/* ──────────────────────────────────────────────────────────────
		   crawling cat (side view, on all fours) — used for the walk pose
		────────────────────────────────────────────────────────────── */
		function CatCrawlSvg({ size, svgRef }) {
			const leg = (cls, x) =>
				createElement("rect", {
					className: "pet-crawl-leg " + cls,
					x,
					y: 112,
					width: 13,
					height: 26,
					rx: 6.5,
					fill: "#FFF7EE",
					stroke: "#E3D2BF",
					strokeWidth: 3,
				});
			return createElement(
				"svg",
				{
					ref: svgRef,
					className: "pet-svg pet-crawl-svg pose-walk",
					viewBox: "0 0 240 150",
					width: size || 176,
					height: Math.round((size || 176) * (150 / 240)),
					"aria-hidden": true,
				},
				/* tail: raised and swaying */
				createElement(
					"g",
					{ className: "pet-crawl-tail" },
					createElement("path", { d: "M46 98 C 28 96 16 78 24 56", fill: "none", stroke: "#F5A65B", strokeWidth: 13, strokeLinecap: "round" }),
					createElement("circle", { cx: 24, cy: 56, r: 6.5, fill: "#FFF7EE" })
				),
				/* body: fuller low ellipse with calico patches tucked inside */
				createElement("ellipse", { cx: 116, cy: 98, rx: 68, ry: 31, fill: "#FFF7EE", stroke: "#E3D2BF", strokeWidth: 3 }),
				createElement("path", { d: "M 58 72 C 72 68 90 68 98 78 C 102 92 92 112 76 118 C 60 118 54 98 58 72 Z", fill: "#5A4B42" }),
				createElement("path", { d: "M 122 70 C 140 68 158 72 166 82 C 172 96 166 114 152 120 C 134 120 122 108 120 92 Z", fill: "#F5A65B" }),
				/* legs: diagonal pairs (front-1 + hind-2, front-2 + hind-1) */
				leg("leg-f1", 138),
				leg("leg-f2", 156),
				leg("leg-h1", 76),
				leg("leg-h2", 94),
				/* head: bigger and rounder, ears + face one group */
				createElement(
					"g",
					{ className: "pet-crawl-head" },
					createElement("circle", { cx: 194, cy: 72, r: 28, fill: "#FFF7EE", stroke: "#E3D2BF", strokeWidth: 3 }),
					createElement("path", { d: "M174 54 L168 28 L190 40 Z", fill: "#F5A65B", stroke: "#D98B45", strokeWidth: 2.5, strokeLinejoin: "round" }),
					createElement("path", { d: "M174 49 L170 34 L184 42 Z", fill: "#F3A9B8" }),
					createElement("path", { d: "M212 54 L220 30 L198 42 Z", fill: "#5A4B42", stroke: "#46372F", strokeWidth: 2.5, strokeLinejoin: "round" }),
					createElement("path", { d: "M212 49 L217 35 L202 43 Z", fill: "#F3A9B8" }),
					createElement("path", { d: "M170 58 C 168 44 178 34 190 36 C 186 48 184 56 180 62 C 175 66 171 64 170 58 Z", fill: "#F5A65B" }),
					createElement("path", { d: "M212 44 C 218 50 219 60 214 66 C 208 71 202 69 201 60 C 200 50 206 44 212 44 Z", fill: "#5A4B42" }),
					/* eye: pupil follows the cursor vertically (side view) */
					createElement(
						"g",
						{ className: "pet-crawl-eye" },
						createElement("ellipse", { cx: 200, cy: 68, rx: 5.5, ry: 7, fill: "#FFFFFF", stroke: "#E3D2BF", strokeWidth: 1.5 }),
						createElement("circle", { className: "pupil", cx: 201, cy: 69, r: 3, fill: "#3A2E28" }),
						createElement("circle", { cx: 202, cy: 67, r: 1.1, fill: "#FFFFFF" })
					),
					/* nose + whiskers + collar bell */
					createElement("path", { d: "M206 76 L212 73 L209 79 Z", fill: "#F3A9B8" }),
					createElement(
						"g",
						{ stroke: "#D8C4AC", strokeWidth: 2, strokeLinecap: "round" },
						createElement("path", { d: "M212 73 L230 69" }),
						createElement("path", { d: "M212 76 L230 76" }),
						createElement("path", { d: "M212 79 L229 83" })
					),
					createElement("path", { d: "M148 84 Q160 90 172 86", fill: "none", stroke: "#E4574F", strokeWidth: 6, strokeLinecap: "round" }),
					createElement("circle", { cx: 158, cy: 96, r: 5.5, fill: "#F5C542", stroke: "#D9A520", strokeWidth: 2 })
				)
			);
		}

		/* ──────────────────────────────────────────────────────────────
		   transient effects overlay
		────────────────────────────────────────────────────────────── */
		function EffectsOverlay({ pose }) {
			if (pose === "pet") {
				return createElement(
					"div",
					{ className: "pet-fx-set" },
					["❤️", "🧡", "💛"].map((emoji, i) =>
						createElement(
							"span",
							{ key: i, className: "pet-fx pet-heart", style: { "--fx": i * 16 - 16 + "px", animationDelay: i * 0.28 + "s", left: "calc(50% - 8px)" } },
							emoji
						)
					)
				);
			}
			if (pose === "levelup") {
				return createElement(
					"div",
					{ className: "pet-fx-set" },
					createElement("span", { className: "pet-fx", style: { top: -8, left: 4, fontSize: 17, animation: "pet-shine 1.2s ease-in-out infinite" } }, "✨"),
					createElement("span", { className: "pet-fx", style: { top: 0, right: 0, fontSize: 14, animation: "pet-shine 1.4s .2s ease-in-out infinite" } }, "✨"),
					createElement("span", { className: "pet-fx", style: { top: 6, left: 34, fontSize: 15, animation: "pet-shine 1.3s .4s ease-in-out infinite" } }, "🎉")
				);
			}
			if (pose === "sleep") {
				return createElement(
					"div",
					{ className: "pet-fx-set" },
					createElement("span", { key: 0, className: "pet-fx pet-zzz", style: { animationDelay: "0s" } }, "💤"),
					createElement("span", { key: 1, className: "pet-fx pet-zzz", style: { animationDelay: "1.2s", opacity: 0 } }, "💤")
				);
			}
			if (pose === "feed") {
				return createElement("div", { className: "pet-fx-set" }, createElement("span", { className: "pet-fx pet-fish" }, "🐟"));
			}
			if (pose === "play") {
				return createElement("div", { className: "pet-fx-set" }, createElement("span", { className: "pet-fx pet-yarn" }, "🧶"));
			}
			if (pose === "hungry" || pose === "sad" || pose === "sleepy") {
				return createElement("div", { className: "pet-fx-set" }, createElement("span", { className: "pet-fx pet-sweat" }, "💧"));
			}
			if (pose === "work") {
				return createElement(
					"span",
					{ className: "pet-typing" },
					createElement("i"),
					createElement("i"),
					createElement("i")
				);
			}
			return null;
		}

		/* ──────────────────────────────────────────────────────────────
		   shared controls
		────────────────────────────────────────────────────────────── */
		function Switch({ on, onToggle }) {
			return createElement(
				"button",
				{
					className: "pet-switch" + (on ? " is-on" : ""),
					role: "switch",
					"aria-checked": !!on,
					type: "button",
					onClick: (e) => {
						e.stopPropagation();
						onToggle();
					},
				},
				createElement("span", { className: "pet-switch-knob" })
			);
		}

		function StatBar({ t, icon, labelKey, value, tone }) {
			return createElement(
				"div",
				{ className: "pet-stat" },
				createElement(
					"div",
					{ className: "pet-stat-head" },
					createElement("span", { className: "pet-stat-icon" }, icon),
					createElement("span", { className: "pet-stat-label" }, t(labelKey)),
					createElement("span", { className: "pet-stat-val" }, String(Math.round(value)))
				),
				createElement(
					"div",
					{ className: "pet-stat-track" },
					createElement("div", { className: "pet-stat-fill", style: { width: clamp(value, 0, 100) + "%", background: tone } })
				)
			);
		}

		/* ──────────────────────────────────────────────────────────────
		   pet panel
		────────────────────────────────────────────────────────────── */
		function PetPanel({ t, pet, themeFace, localeFace, pose, style, onClose }) {
			const s = useSyncExternalStore(pet.subscribe, pet.getState);
			const themeSnap = useSyncExternalStore(themeFace.subscribe, themeFace.getSnapshot);
			const localeSnap = useSyncExternalStore(localeFace.subscribe, localeFace.getSnapshot);
			const [draft, setDraft] = useState(s.nickname);
			useEffect(() => setDraft(s.nickname), [s.nickname]);

			const lang = localeSnap.active;
			const now = Date.now();
			const lineText = s.bubble && now < s.bubble.until ? s.bubble.text : "";
			const pref = themeSnap.preference;
			const themeSel = pref === "calico-light" ? "calico-light" : pref === "calico-dark" ? "calico-dark" : "system";

			const commitName = () => {
				const v = draft.trim().slice(0, 16);
				if (v && v !== s.nickname) pet.rename(v);
				else setDraft(s.nickname);
			};

			const chip = (id, label, emoji) =>
				createElement(
					"button",
					{
						key: id,
						type: "button",
						className: "pet-chip" + (themeSel === id ? " is-active" : ""),
						onClick: () => {
							themeFace.setTheme(id);
							pet.say("theme");
						},
					},
					createElement("span", null, emoji),
					createElement("span", null, label)
				);

			const actBtn = (id, emoji, label, onClickFn, disabled) =>
				createElement(
					"button",
					{
						key: id,
						type: "button",
						className: "pet-act" + (disabled ? " is-disabled" : ""),
						disabled: !!disabled,
						onClick: onClickFn,
					},
					createElement("span", { className: "pet-act-emoji" }, emoji),
					createElement("span", null, label)
				);

			return createElement(
				"div",
				{
					className: "pet-panel",
					style,
					onPointerDown: (e) => e.stopPropagation(),
					onPointerUp: (e) => e.stopPropagation(),
				},
				/* header */
				createElement(
					"div",
					{ className: "pet-panel-head" },
					createElement("div", { className: "pet-panel-avatar" }, createElement(CatSvg, { pose: "idle", size: 38 })),
					createElement(
						"div",
						{ className: "pet-panel-name" },
						createElement("input", {
							value: draft,
							placeholder: t("panel.nickname.placeholder"),
							maxLength: 16,
							onChange: (e) => setDraft(e.target.value),
							onBlur: commitName,
							onKeyDown: (e) => {
								if (e.key === "Enter") e.currentTarget.blur();
							},
						})
					),
					createElement("span", { className: "pet-panel-lv" }, "Lv." + s.level),
					createElement(
						"button",
						{ type: "button", className: "pet-panel-close", title: "Close", onClick: onClose },
						"✕"
					)
				),
				/* live pose preview + current line */
				createElement(
					"div",
					{ className: "pet-panel-pose" },
					pose === "walk"
						? createElement(CatCrawlSvg, { size: 168 })
						: createElement(CatSvg, { pose: pose || "idle", size: 112 }),
					createElement("div", { className: "pet-panel-line" }, lineText || (lang === "en" ? "Meow~" : "喵～"))
				),
				/* stats */
				createElement(
					"div",
					{ className: "pet-panel-section" },
					createElement(StatBar, { t, icon: "🐟", labelKey: "panel.stats.hunger", value: s.hunger, tone: "linear-gradient(90deg,#F5A65B,#E07B2E)" }),
					createElement(StatBar, { t, icon: "💗", labelKey: "panel.stats.mood", value: s.mood, tone: "linear-gradient(90deg,#F8B4C4,#F06E9C)" }),
					createElement(StatBar, { t, icon: "⚡", labelKey: "panel.stats.energy", value: s.energy, tone: "linear-gradient(90deg,#A9D18E,#6FA65F)" })
				),
				/* actions */
				createElement(
					"div",
					{ className: "pet-panel-section" },
					createElement(
						"div",
						{ className: "pet-actions" },
						actBtn("pet", "❤️", t("panel.actions.pet"), () => pet.pet(), false),
						actBtn("feed", "🐟", t("panel.actions.feed"), () => pet.feed(), false),
						actBtn("play", "🧶", t("panel.actions.play"), () => pet.play(), s.sleeping),
						s.sleeping
							? actBtn("wake", "🔔", t("panel.actions.wake"), () => pet.wake(), false)
							: actBtn("sleep", "😴", t("panel.actions.sleep"), () => pet.sleep(), false)
					)
				),
				/* theme */
				createElement(
					"div",
					{ className: "pet-panel-section" },
					createElement("div", { className: "pet-panel-section-title" }, t("panel.theme.title")),
					createElement(
						"div",
						{ className: "pet-theme-chips" },
						chip("calico-light", t("panel.theme.calicoLight"), "☀️"),
						chip("calico-dark", t("panel.theme.calicoDark"), "🌙"),
						chip("system", t("panel.theme.system"), "🔄")
					)
				),
				/* options */
				createElement(
					"div",
					{ className: "pet-panel-section" },
					createElement(
						"div",
						{ className: "pet-opts" },
						createElement(
							"div",
							{ className: "pet-opt-row" },
							createElement("span", { className: "pet-opt-label" }, t("panel.opts.visible")),
							createElement(Switch, { on: s.visible, onToggle: () => pet.toggleVisible() })
						),
						createElement(
							"div",
							{ className: "pet-opt-row" },
							createElement("span", { className: "pet-opt-label" }, "🐱 " + s.nickname),
							createElement(
								"button",
								{ type: "button", className: "pet-opt-danger", onClick: () => pet.reset() },
								t("panel.opts.reset")
							)
						)
					)
				),
				createElement("div", { className: "pet-panel-hint" }, t("panel.hint"))
			);
		}

		/* ──────────────────────────────────────────────────────────────
		   floating widget (shell.overlay entry)
		────────────────────────────────────────────────────────────── */
		function poseOf(s, working, now) {
			if (s.sleeping) return "sleep";
			if (working) return "work";
			if (s.burst && now < s.burst.until) return s.burst.kind;
			if (s.hunger < 20) return "hungry";
			if (s.mood < 20) return "sad";
			if (s.energy < 20) return "sleepy";
			return "idle";
		}

		function PetWidget(props) {
			const { t, pet, themeFace, localeFace, useSessions } = props;
			const s = useSyncExternalStore(pet.subscribe, pet.getState);
			const working = useSessions((snap) =>
				snap.ids.some((id) => {
					const row = snap.byId[id];
					return !!row && row.running === true;
				})
			);
			const [, force] = useReducer((x) => x + 1, 0);
			const ticking = !!(s.bubble || s.burst);
			useEffect(() => {
				if (!ticking) return;
				const id = window.setInterval(force, 1000);
				return () => window.clearInterval(id);
			}, [ticking]);

			const [panelOpen, setPanelOpen] = useState(false);
			const [motion, setMotion] = useState(null);
			const rootRef = useRef(null);
			const drag = useRef(null);
			const xRef = useRef(null);
			const svgRef = useRef(null);
			const facingRef = useRef(1);
			const motionRef = useRef(null);
			const workingRef = useRef(working);
			const panelOpenRef = useRef(panelOpen);
			const hoveredRef = useRef(false);
			const miniDrag = useRef(null);
			const prevWorkingRef = useRef(working);
			workingRef.current = working;
			panelOpenRef.current = panelOpen;
			const now = Date.now();
			let pose = poseOf(s, working, now);
			if (motion) {
				if (motion.type === "walk") pose = "walk";
				else if (motion.type === "stretch") pose = "stretch";
				else if (motion.type === "groom") pose = "groom";
			}
			/* while the panel is open its own line shows the speech — hide the
			   head bubble so it is not covered or duplicated */
			const bubbleText = !panelOpen && s.bubble && now < s.bubble.until ? s.bubble.text : null;

			/* greet once per browser session */
			useEffect(() => {
				try {
					if (window.sessionStorage.getItem(GREET_KEY)) return;
					window.sessionStorage.setItem(GREET_KEY, "1");
					pet.greet();
				} catch {}
			}, []);

			/* walking is position-driven (moves the root anchor each step), so no
			   transient transform offset is left behind to snap on pose change */

			/* when the agent starts working, the cat occasionally cheers you on */
			useEffect(() => {
				if (working && !prevWorkingRef.current && Math.random() < 0.5) pet.say("work");
				prevWorkingRef.current = working;
			}, [working]);

			/* keep the saved position inside the viewport */
			useEffect(() => {
				const onResize = () => {
					const cur = pet.getState();
					if (cur.pos) {
						const vw = window.innerWidth || 800;
						const vh = window.innerHeight || 600;
						pet.moveTo(clamp(cur.pos.x, 70, vw - 70), clamp(cur.pos.y, 120, vh - 100));
					}
				};
				window.addEventListener("resize", onResize);
				return () => window.removeEventListener("resize", onResize);
			}, []);

			/* eye tracking: pupils follow the cursor (cheap, no re-renders) */
			useEffect(() => {
				let raf = 0;
				const onMove = (e) => {
					if (raf) return;
					raf = window.requestAnimationFrame(() => {
						raf = 0;
						const cur = pet.getState();
						if (!cur.visible || cur.sleeping) return;
						const el = svgRef.current;
						if (!el) return;
						const rect = el.getBoundingClientRect();
						if (!rect || !rect.width) return;
						const cx = rect.left + rect.width / 2;
						const cy = rect.top + rect.height / 2;
						const dx = clamp((e.clientX - cx) / 16, -3.4, 3.4);
						const dy = clamp((e.clientY - cy) / 22, -2.4, 2.4);
						/* facing-left flips the svg via scaleX(-1), which mirrors the
						   horizontal axis — negate dx so the pupils still track the
						   cursor's true screen direction */
						const flip = facingRef.current === -1 ? -1 : 1;
						el.style.setProperty("--eye-dx", (dx * flip).toFixed(1) + "px");
						el.style.setProperty("--eye-dy", dy.toFixed(1) + "px");
					});
				};
				window.addEventListener("mousemove", onMove);
				return () => {
					window.removeEventListener("mousemove", onMove);
					if (raf) window.cancelAnimationFrame(raf);
				};
			}, []);

			/* autonomous movement: decide (walk / hop / groom / stretch / rest) and step */
			useEffect(() => {
				if (!s.visible) return;
				let decideTimer = 0;
				let stepTimer = 0;
				let walkCooldownUntil = 0;
				const stopMotion = (commitX) => {
					const m = motionRef.current;
					if (!m) return;
					motionRef.current = null;
					setMotion(null);
					/* position is already on the anchor (moved step-by-step), so
					   just drop the gliding transition */
					if (rootRef.current) rootRef.current.style.transition = "";
					if (m.type === "walk" && commitX && m.targetX != null) {
						pet.moveTo(m.targetX, m.targetY != null ? m.targetY : (window.innerHeight || 600) - 112);
					}
				};
				/* pick a target ON the screen edges: bottom (split left/right so the
				   cat never rests on the horizontal center) plus the side strips */
				const edgeTarget = (vw, vh) => {
					const roll = Math.random();
					if (roll < 0.5) {
						/* bottom edge, left or right half — never the middle */
						if (Math.random() < 0.5) {
							return {
								x: 88 + Math.random() * Math.max(40, vw * 0.3 - 88),
								y: vh - 170 + Math.random() * 100,
							};
						}
						return {
							x: vw * 0.7 + Math.random() * Math.max(40, vw - vw * 0.7 - 96),
							y: vh - 170 + Math.random() * 100,
						};
					}
					if (roll < 0.75) {
						/* left edge strip */
						return {
							x: 88 + Math.random() * 88,
							y: 140 + Math.random() * (vh - 210),
						};
					}
					/* right edge strip */
					return {
						x: vw - 96 - Math.random() * 88,
						y: 140 + Math.random() * (vh - 210),
					};
				};
				const startWalk = () => {
					const cur = pet.getState();
					const vw = window.innerWidth || 800;
					const vh = window.innerHeight || 600;
					const cx = cur.pos ? cur.pos.x : vw - 96;
					const cy = cur.pos ? cur.pos.y : vh - 112;
					/* walk only along the screen edges (bottom + left/right strips) */
					let target = edgeTarget(vw, vh);
					const dist = Math.hypot(target.x - cx, target.y - cy);
					if (dist < 60) {
						/* too close: pick a different edge */
						target = edgeTarget(vw, vh);
					}
					const fx = target.x - cx;
					const fy = target.y - cy;
					const d2 = Math.hypot(fx, fy);
					if (d2 < 40) return false;
					const ux = fx / d2;
					const uy = fy / d2;
					facingRef.current = ux >= 0 ? 1 : -1;
					motionRef.current = {
						type: "walk",
						remaining: d2,
						curX: cx,
						curY: cy,
						ux,
						uy,
						targetX: target.x,
						targetY: target.y,
					};
					/* let the anchor glide smoothly (root's left/top transition) —
					   the anchor IS the position, and the bubble lives with the cat
					   assembly inside .pet-x, so nothing separates while crawling */
					if (rootRef.current) {
						rootRef.current.style.transition = "left 140ms linear, top 140ms linear";
					}
					setMotion({ type: "walk" });
					if (Math.random() < 0.35) pet.say("walk");
					/* the cat rests a while after each stroll instead of pacing */
					walkCooldownUntil = Date.now() + 9000;
					stepTimer = window.setInterval(() => {
						const m = motionRef.current;
						if (!m || m.type !== "walk") {
							window.clearInterval(stepTimer);
							return;
						}
						const step = 16;
						m.curX += m.ux * step;
						m.curY += m.uy * step;
						m.remaining -= step;
						pet.moveTo(m.curX, m.curY);
						if (m.remaining <= 0) stopMotion(true);
					}, 140);
					return true;
				};
				const startBurst = (type, ms) => {
					motionRef.current = { type, until: Date.now() + ms };
					setMotion({ type });
					/* every action has matching lines; say them most of the time */
					if (Math.random() < 0.75) pet.say(type);
					window.setTimeout(() => stopMotion(false), ms);
				};
				const decide = () => {
					const cur = pet.getState();
					if (!cur.visible || cur.sleeping || cur.minimized || drag.current || hoveredRef.current || motionRef.current || panelOpenRef.current || workingRef.current) return;
					const roll = Math.random();
					if (roll < 0.5) return; /* rest */
					if (roll < 0.62) {
						startBurst("hop", 650);
						return;
					}
					if (roll < 0.74) {
						startBurst("groom", 2200);
						return;
					}
					if (roll < 0.86) {
						startBurst("stretch", 1900);
						return;
					}
					/* walking has a cooldown so the cat rests between strolls
					   instead of pacing back and forth at the walls */
					if (Date.now() < walkCooldownUntil) return;
					startWalk();
				};
				const loop = () => {
					decideTimer = window.setTimeout(() => {
						decide();
						loop();
					}, 2000 + Math.random() * 2600);
				};
				loop();
				return () => {
					window.clearTimeout(decideTimer);
					window.clearInterval(stepTimer);
					if (motionRef.current) {
						motionRef.current = null;
						setMotion(null);
					}
				};
			}, [s.visible]);

			if (!s.visible) {
				/* hidden: leave a tiny paw to bring the cat back (no on-page
				   recovery otherwise — the panel unmounts with the cat) */
				return createElement(
					"div",
					{
						className: "pet-root" + (s.pos ? "" : " is-default") + " pet-hidden",
						style: s.pos ? { left: s.pos.x + "px", top: s.pos.y + "px" } : null,
					},
					createElement(
						"button",
						{
							type: "button",
							className: "pet-ghost",
							title: t("panel.ghost"),
							"aria-label": t("panel.ghost"),
							onClick: (e) => {
								e.stopPropagation();
								pet.toggleVisible();
							},
						},
						"🐾"
					)
				);
			}

			const rootClass = "pet-root" + (s.pos ? "" : " is-default") + (panelOpen ? " is-panel-open" : "");
			const rootStyle = s.pos
				? { left: s.pos.x + "px", top: s.pos.y + "px" }
				: null;

			/* stop an in-flight motion; a walk commits its walked distance first so
			   the cat stays where it is (no teleport back to the start); the walk
			   offset is zeroed by the [motion] effect after React commits the anchor */
			const cancelMotion = () => {
				const m = motionRef.current;
				if (m && m.type === "walk" && m.curX !== undefined && m.curY !== undefined) {
					pet.moveTo(m.curX, m.curY);
				}
				motionRef.current = null;
				setMotion(null);
				if (rootRef.current) rootRef.current.style.transition = "";
			};

			/* drag handling (click on the cat = pet it) */
			const onPointerDown = (e) => {
				if (e.button !== 0) return;
				/* grabbing the cat stops any autonomous walk */
				if (motionRef.current) cancelMotion();
				const rect = rootRef.current.getBoundingClientRect();
				drag.current = {
					sx: e.clientX,
					sy: e.clientY,
					moved: false,
					x0: rect.left + rect.width / 2,
					y0: rect.top + rect.height / 2,
				};
				if (rootRef.current.setPointerCapture) rootRef.current.setPointerCapture(e.pointerId);
			};
			const onPointerMove = (e) => {
				const d = drag.current;
				if (!d) return;
				const dx = e.clientX - d.sx;
				const dy = e.clientY - d.sy;
				if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
				if (d.moved) pet.moveTo(d.x0 + dx, d.y0 + dy);
			};
			const onPointerUp = () => {
				const d = drag.current;
				drag.current = null;
				/* a click ON the cat pets it (panel opens via the ⚙ button);
				   anything else (menu buttons) has its own handler */
				if (d && !d.moved) pet.pet();
				else if (d && d.moved) {
					/* after a drag the cursor may still hover the cat; clear the
					   hover pause so it resumes walking and returns to an edge */
					hoveredRef.current = false;
				}
			};
			/* the cat stops and waits when you hover it (easier to click) */
			const onPointerEnter = () => {
				hoveredRef.current = true;
				if (motionRef.current) cancelMotion();
			};
			const onPointerLeave = () => {
				hoveredRef.current = false;
			};

			/* minimized bubble: drag + click-to-restore handled ON the button.
			   The root must NOT capture the pointer here — capture would
			   retarget pointerup/click to the 0×0 root and the restore
			   handler would never fire (the "click does nothing" bug). */
			const miniPointerDown = (e) => {
				if (e.button !== 0) return;
				const rect = rootRef.current.getBoundingClientRect();
				miniDrag.current = {
					sx: e.clientX,
					sy: e.clientY,
					moved: false,
					x0: rect.left,
					y0: rect.top,
				};
				if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId);
			};
			const miniPointerMove = (e) => {
				const d = miniDrag.current;
				if (!d) return;
				const dx = e.clientX - d.sx;
				const dy = e.clientY - d.sy;
				if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
				if (d.moved) pet.moveTo(d.x0 + dx, d.y0 + dy);
			};
			const miniPointerUp = () => {
				const d = miniDrag.current;
				miniDrag.current = null;
				/* a plain click on the bubble restores the cat */
				if (!d || !d.moved) pet.restore();
			};

			if (s.minimized) {
				return createElement(
					"div",
					{ className: rootClass, style: rootStyle, ref: rootRef },
					createElement(
						"button",
						{
							type: "button",
							className: "pet-mini",
							title: t("panel.open"),
							onPointerDown: miniPointerDown,
							onPointerMove: miniPointerMove,
							onPointerUp: miniPointerUp,
						},
						createElement(CatSvg, { pose: s.sleeping ? "sleep" : "idle", size: 58 })
					)
				);
			}

			/* panel anchoring: beside the cat (left when the cat is on the right
			   half, right otherwise), always fully inside the viewport — clamp
			   with the estimated panel height so the bottom never overflows */
			const PANEL_W = 304;
			const panelStyle = (() => {
				const vw = window.innerWidth || 800;
				const vh = window.innerHeight || 600;
				const catX = s.pos ? s.pos.x : vw - 96;
				const catY = s.pos ? s.pos.y : vh - 112;
				const panelH = Math.min(vh * 0.78, 660);
				const left = catX >= vw / 2 ? catX - PANEL_W - 66 : catX + 66;
				return {
					left: clamp(left, 8, vw - PANEL_W - 8) + "px",
					top: clamp(catY - panelH - 24, 8, Math.max(8, vh - panelH - 8)) + "px",
				};
			})();

			return createElement(
				"div",
				{
					className: rootClass,
					style: rootStyle,
					ref: rootRef,
					onPointerDown: onPointerDown,
					onPointerMove: onPointerMove,
					onPointerUp: onPointerUp,
					onPointerEnter: onPointerEnter,
					onPointerLeave: onPointerLeave,
				},
				/* the whole moving assembly (bubble + cat) shares ONE transform on
				   .pet-x, so the bubble stays glued to the cat while it crawls */
				createElement(
					"div",
					{ className: "pet-x", ref: xRef },
					bubbleText ? createElement("div", { className: "pet-bubble" }, bubbleText) : null,
					createElement(
						"div",
						{ className: "pet-cat-wrap" + (motion && motion.type === "walk" ? " is-walking" : "") },
						createElement(EffectsOverlay, { pose }),
						createElement("span", { className: "pet-level" }, "Lv." + s.level),
						createElement(
							"div",
							{ className: "pet-hop-wrap" + (motion && motion.type === "hop" ? " is-hop" : "") },
							createElement(
								"div",
								{ className: "pet-svg-flip" + (facingRef.current === -1 ? " facing-left" : "") },
								pose === "walk"
									? createElement(CatCrawlSvg, { size: 132, svgRef })
									: createElement(CatSvg, { pose, size: 132, svgRef })
							)
						),
						createElement(
							"div",
							{ className: "pet-menu" },
							createElement(
								"button",
								{
									type: "button",
									className: "pet-menu-btn",
									title: t("panel.open"),
									onPointerDown: (e) => e.stopPropagation(),
									onPointerUp: (e) => e.stopPropagation(),
									onClick: (e) => {
										e.stopPropagation();
										setPanelOpen((v) => !v);
									},
								},
								"⚙"
							),
							createElement(
								"button",
								{
									type: "button",
									className: "pet-menu-btn",
									title: t("panel.minimize"),
									onPointerDown: (e) => e.stopPropagation(),
									onPointerUp: (e) => e.stopPropagation(),
									onClick: (e) => {
										e.stopPropagation();
										pet.minimize();
									},
								},
								"—"
							)
					)
				)
			),
			panelOpen
				? createElement(PetPanel, {
							t,
							pet,
							themeFace,
							localeFace,
							pose,
							style: panelStyle,
							onClose: () => setPanelOpen(false),
						})
					: null
			);
		}

		/* ──────────────────────────────────────────────────────────────
		   General settings row
		────────────────────────────────────────────────────────────── */
		function SettingsRow(props) {
			const { t, pet } = props;
			const s = useSyncExternalStore(pet.subscribe, pet.getState);
			return createElement(
				"div",
				{ className: "pet-settings-row" },
				createElement("span", { className: "pet-settings-icon" }, "🐱"),
				createElement(
					"div",
					{ className: "pet-settings-info" },
					createElement("div", { className: "pet-settings-title" }, t("settings.title")),
					createElement("div", { className: "pet-settings-sub" }, t("settings.subtitle"))
				),
				createElement(Switch, { on: s.visible, onToggle: () => pet.toggleVisible() })
			);
		}

		/* ──────────────────────────────────────────────────────────────
		   calico themes (三花·暖阳 light / 三花·月夜 dark)
		────────────────────────────────────────────────────────────── */
		const THEME_LIGHT = {
			id: "calico-light",
			colorScheme: "light",
			tokens: {
				"--dsw-alias-bg-base": "#FBF3E6",
				"--dsw-alias-bg-layer-1": "#F7EBD6",
				"--dsw-alias-bg-layer-2": "#F0DFC0",
				"--dsw-alias-bg-overlay": "#FFFBF2",
				"--dsw-alias-border-l1": "#EAD9B8",
				"--dsw-alias-border-l2": "#E2CC9F",
				"--dsw-alias-brand-primary": "#E07B2E",
				"--dsw-alias-label-primary": "#4B3823",
				"--dsw-alias-label-secondary": "#8A7357",
				"--dsw-alias-state-error-primary": "#C6452F",
				"--dsw-alias-state-success-primary": "#4E7A3D",
				"--dsw-alias-state-warn-primary": "#C98A1F",
				"--dsw-specific-sidebar-fill": "#F6E9CF",
			},
		};
		const THEME_DARK = {
			id: "calico-dark",
			colorScheme: "dark",
			tokens: {
				"--dsw-alias-bg-base": "#241C16",
				"--dsw-alias-bg-layer-1": "#2D231C",
				"--dsw-alias-bg-layer-2": "#3A2D22",
				"--dsw-alias-bg-overlay": "#2B211A",
				"--dsw-alias-border-l1": "#4A3A2C",
				"--dsw-alias-border-l2": "#5A4632",
				"--dsw-alias-brand-primary": "#F29A4B",
				"--dsw-alias-label-primary": "#F3E7D8",
				"--dsw-alias-label-secondary": "#BCA88E",
				"--dsw-alias-state-error-primary": "#E07B62",
				"--dsw-alias-state-success-primary": "#8FBF7A",
				"--dsw-alias-state-warn-primary": "#E5B354",
				"--dsw-specific-sidebar-fill": "#2A2018",
			},
		};

		/* ──────────────────────────────────────────────────────────────
		   plugin body
		────────────────────────────────────────────────────────────── */
		const inject = ["slots", "theme", "locale"];

		function apply(ctx) {
			/* dictionaries (zh + en — the locale face requires both) */
			ctx.effect(
				() => ctx.locale.register(NS, { zh: DICT_ZH, en: DICT_EN }),
				"dsh-pet-calico: dictionaries"
			);

			/* calico themes */
			ctx.effect(() => ctx.theme.register(THEME_LIGHT), "dsh-pet-calico: theme calico-light");
			ctx.effect(() => ctx.theme.register(THEME_DARK), "dsh-pet-calico: theme calico-dark");

			/* stable faces handed to the UI */
			const themeFace = {
				subscribe: (fn) => ctx.on("theme/change", fn),
				getSnapshot: () => ctx.theme.getTheme(),
				setTheme: (id) => ctx.theme.setTheme(id),
			};
			const localeFace = {
				subscribe: (fn) => ctx.locale.subscribe(fn),
				getSnapshot: () => ctx.locale.getLocale(),
			};
			langFn = () => (localeFace.getSnapshot().active === "en" ? "en" : "zh");

			/* stat decay engine (30s tick + catch-up on load) */
			ctx.effect(() => {
				const id = window.setInterval(engineTick, 30000);
				engineTick();
				return () => window.clearInterval(id);
			}, "dsh-pet-calico: stat decay");

			/* occasional idle lines */
			ctx.effect(() => {
				let id;
				let alive = true;
				const loop = () => {
					if (!alive) return;
					id = window.setTimeout(() => {
						maybeIdleLine();
						loop();
					}, 120000 + Math.random() * 180000);
				};
				loop();
				return () => {
					alive = false;
					window.clearTimeout(id);
				};
			}, "dsh-pet-calico: idle lines");

			/* cross-tab sync */
			ctx.effect(() => {
				const onStorage = (e) => {
					if (e.key === KEY && e.newValue) reloadFromStorage(e.newValue);
				};
				window.addEventListener("storage", onStorage);
				return () => window.removeEventListener("storage", onStorage);
			}, "dsh-pet-calico: cross-tab sync");

			/* floating pet on the frame-wide overlay seat */
			ctx.slots.inject("shell.overlay", () =>
				ctx.slots.register(
					{
						name: "shell.overlay",
						id: "pet-calico",
						order: 0,
						locale: NS,
						inject: () => ({ pet: PET_API, themeFace, localeFace }),
					},
					PetWidget
				)
			);

			/* General settings row (visibility toggle) */
			ctx.slots.inject("settings.general.item", () =>
				ctx.slots.register(
					{
						name: "settings.general.item",
						id: "pet-calico",
						order: 90,
						locale: NS,
						inject: () => ({ pet: PET_API }),
					},
					SettingsRow
				)
			);
		}

		exports.apply = apply;
		exports.inject = inject;
		/* test/dev surface — the kernel only reads apply/inject */
		exports.__internals = {
			PetWidget,
			PetPanel,
			SettingsRow,
			CatSvg,
			CatCrawlSvg,
			PET_API,
			THEME_LIGHT,
			THEME_DARK,
		};
		return module.exports;
	},
});
