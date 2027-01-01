/* ==========================================================================
   787 MFD Overhaul — landing page interactions
   ========================================================================== */
(() => {
  "use strict";

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /* ------------------------------------------------------------------------
     Reveal on scroll
     ------------------------------------------------------------------------ */
  const revealTargets = $$(".reveal, [data-reveal]");
  if ("IntersectionObserver" in window && revealTargets.length) {
    const revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -36px 0px" }
    );
    revealTargets.forEach((t) => revealObserver.observe(t));
  } else {
    revealTargets.forEach((t) => t.classList.add("in"));
  }

  /* ------------------------------------------------------------------------
     Stat count-up
     ------------------------------------------------------------------------ */
  const statNums = $$(".stat-num[data-count]");
  const fmtNum = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

  const animateCount = (el) => {
    const target = Number(el.dataset.count || 0);
    if (!isFinite(target)) return;
    if (reduceMotion) {
      el.textContent = fmtNum(target);
      return;
    }
    const duration = 1300;
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = fmtNum(target * eased);
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = fmtNum(target);
    };
    requestAnimationFrame(tick);
  };

  if (statNums.length) {
    if (!reduceMotion) statNums.forEach((el) => (el.textContent = "0"));
    const statsEl = $(".stats");
    if (statsEl && "IntersectionObserver" in window) {
      let done = false;
      const obs = new IntersectionObserver(
        (entries, o) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && !done) {
              done = true;
              statNums.forEach(animateCount);
              o.disconnect();
            }
          });
        },
        { threshold: 0.35 }
      );
      obs.observe(statsEl);
    } else {
      statNums.forEach(animateCount);
    }
  }

  /* ------------------------------------------------------------------------
     Navigation: scrolled state, mobile menu, scrollspy
     ------------------------------------------------------------------------ */
  const nav = $("#nav");
  const navLinks = $("#navLinks");
  const navToggle = $("#navToggle");
  const sectionIds = ["features", "demos", "architecture", "install"];
  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
  const navAnchors = $$('a[href^="#"]', navLinks);

  const setMenu = (open) => {
    if (!navLinks || !navToggle) return;
    navLinks.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", String(open));
  };

  if (navToggle && navLinks) {
    navToggle.addEventListener("click", () => {
      setMenu(!navLinks.classList.contains("open"));
    });
    navLinks.addEventListener("click", (e) => {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setMenu(false);
    });
    document.addEventListener("click", (e) => {
      if (!navLinks.classList.contains("open")) return;
      if (nav.contains(e.target)) return;
      setMenu(false);
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 920) setMenu(false);
    });
  }

  let scrollRaf = 0;
  const updateOnScroll = () => {
    const y = window.scrollY || window.pageYOffset || 0;
    if (nav) nav.classList.toggle("scrolled", y > 12);

    const probe = y + 150;
    let activeId = "";
    sections.forEach((sec) => {
      if (sec.offsetTop <= probe) activeId = sec.id;
    });
    navAnchors.forEach((a) => {
      a.classList.toggle("active", a.getAttribute("href") === "#" + activeId);
    });
  };
  const onScroll = () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      updateOnScroll();
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  updateOnScroll();

  /* ------------------------------------------------------------------------
     Hero canvas: drifting particles + links
     ------------------------------------------------------------------------ */
  (() => {
    const canvas = $("#heroCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let stars = [];
    let raf = 0;

    const buildStars = () => {
      const count = Math.max(36, Math.min(90, Math.round((w * h) / 26000)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        r: Math.random() * 1.5 + 0.4,
        a: Math.random() * 0.4 + 0.15,
        tint: Math.random() > 0.7 ? "255,63,208" : "75,232,255",
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(150, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStars();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);

      // faint link network
      const limit = Math.min(stars.length, 70);
      for (let i = 0; i < limit; i++) {
        for (let j = i + 1; j < limit; j++) {
          const a = stars[i];
          const b = stars[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 120) {
            const alpha = (1 - dist / 120) * 0.07;
            ctx.strokeStyle = `rgba(140,190,255,${alpha.toFixed(3)})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      // particles
      stars.forEach((s) => {
        if (!reduceMotion) {
          s.x += s.vx;
          s.y += s.vy;
          if (s.x < -10) s.x = w + 10;
          if (s.x > w + 10) s.x = -10;
          if (s.y < -10) s.y = h + 10;
          if (s.y > h + 10) s.y = -10;
        }
        ctx.fillStyle = `rgba(${s.tint},${s.a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const loop = () => {
      draw();
      raf = requestAnimationFrame(loop);
    };

    resize();
    if (reduceMotion) {
      draw();
    } else {
      raf = requestAnimationFrame(loop);
    }

    window.addEventListener("resize", () => {
      resize();
      if (reduceMotion) draw();
    });

    document.addEventListener("visibilitychange", () => {
      if (reduceMotion) return;
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        raf = requestAnimationFrame(loop);
      }
    });
  })();

  /* ------------------------------------------------------------------------
     Airport map demo: pan / zoom / layer toggles
     ------------------------------------------------------------------------ */
  (() => {
    const svg = $("#amapSvg");
    if (!svg) return;

    const SVG_NS = "http://www.w3.org/2000/svg";
    const W = 640;
    const H = 440;
    const MIN_K = 1;
    const MAX_K = 3;
    const readout = $("#mapReadout");

    // Wrap all drawable content in a viewport group so we can transform it.
    let viewport = svg.querySelector("#amapViewport");
    if (!viewport) {
      viewport = document.createElementNS(SVG_NS, "g");
      viewport.setAttribute("id", "amapViewport");
      const defs = svg.querySelector("defs");
      Array.from(svg.children).forEach((child) => {
        if (child === defs) return;
        viewport.appendChild(child);
      });
      svg.insertBefore(viewport, svg.firstChild);
      if (defs) svg.insertBefore(defs, viewport);
    }

    let k = 1;
    let tx = 0;
    let ty = 0;

    const clampPan = () => {
      tx = clamp(tx, W - W * k, 0);
      ty = clamp(ty, H - H * k, 0);
    };

    const apply = () => {
      clampPan();
      viewport.setAttribute("transform", `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k.toFixed(3)})`);
      if (readout) readout.textContent = `RJAA · 缩放 ${Math.round(k * 100)}%`;
    };

    const zoomAt = (cx, cy, nextK) => {
      const nk = clamp(nextK, MIN_K, MAX_K);
      if (Math.abs(nk - k) < 0.0001) return;
      tx = cx - (cx - tx) * (nk / k);
      ty = cy - (cy - ty) * (nk / k);
      k = nk;
      apply();
    };

    const toSvgPoint = (clientX, clientY) => {
      const rect = svg.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * W,
        y: ((clientY - rect.top) / rect.height) * H,
        rect,
      };
    };

    // Pan
    let dragging = false;
    let dragId = null;
    let startX = 0;
    let startY = 0;
    let startTx = 0;
    let startTy = 0;

    svg.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      dragging = true;
      dragId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      startTx = tx;
      startTy = ty;
      svg.classList.add("dragging");
      try {
        svg.setPointerCapture(e.pointerId);
      } catch (_) {}
    });

    svg.addEventListener("pointermove", (e) => {
      if (!dragging || e.pointerId !== dragId) return;
      const rect = svg.getBoundingClientRect();
      const scaleX = W / rect.width;
      const scaleY = H / rect.height;
      tx = startTx + (e.clientX - startX) * scaleX;
      ty = startTy + (e.clientY - startY) * scaleY;
      apply();
    });

    const endDrag = (e) => {
      if (!dragging) return;
      if (e && dragId !== null && e.pointerId !== dragId) return;
      dragging = false;
      dragId = null;
      svg.classList.remove("dragging");
    };
    svg.addEventListener("pointerup", endDrag);
    svg.addEventListener("pointercancel", endDrag);
    svg.addEventListener("lostpointercapture", endDrag);

    // Zoom buttons
    $$("[data-zoom]", svg.closest("#demo-map") || document).forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.zoom;
        if (mode === "in") zoomAt(W / 2, H / 2, k * 1.25);
        else if (mode === "out") zoomAt(W / 2, H / 2, k / 1.25);
        else {
          k = 1;
          tx = 0;
          ty = 0;
          apply();
        }
      });
    });

    // Wheel zoom on the map
    svg.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const p = toSvgPoint(e.clientX, e.clientY);
        const factor = Math.exp(-e.deltaY * 0.0015);
        zoomAt(p.x, p.y, k * factor);
      },
      { passive: false }
    );

    // Layer toggles
    $$('input[data-layer]').forEach((input) => {
      input.addEventListener("change", () => {
        const layer = input.dataset.layer;
        if (!layer) return;
        svg.classList.toggle("hide-" + layer, !input.checked);
      });
    });

    apply();
  })();

  /* ------------------------------------------------------------------------
     VSD demo
     ------------------------------------------------------------------------ */
  (() => {
    const svg = $("#vsdSvg");
    if (!svg) return;

    const SVG_NS = "http://www.w3.org/2000/svg";
    const el = (tag, attrs = {}, parent = svg) => {
      const node = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach((key) => node.setAttribute(key, attrs[key]));
      parent.appendChild(node);
      return node;
    };

    const VBW = 640;
    const VBH = 420;
    const DMAX = 160;
    const BASELINE = 340;
    const PLOT_TOP = 70;
    const AXIS_LEFT = 64;
    const X0 = 88;
    const X1 = 622;
    const ALT_MAX = 48000;

    const xOf = (d) => X0 + (d / DMAX) * (X1 - X0);
    const yOf = (alt) => BASELINE - (alt / ALT_MAX) * (BASELINE - PLOT_TOP);

    // Waypoints shown in the demo (same sequence as the reference screenshot).
    const WPS = [
      { d: 6, name: "DE18L", alt: null, label: null },
      { d: 22, name: "AA231", alt: 4930, label: "4930A" },
      { d: 34, name: "AA232", alt: 8860, label: "8860A" },
      { d: 44, name: "AA236", alt: null, label: null, stagger: true },
      { d: 58, name: "AA275", alt: 15700, label: "15700A" },
      { d: 70, name: "AA276", alt: 18700, label: "FL187A" },
      { d: 84, name: "AA277", alt: null, label: null },
      { d: 98, name: "ELKUR", alt: 18700, label: "FL187A" },
    ];

    // Profile anchors: current altitude / runway + published constraints.
    // Non-constrained waypoints are linearly interpolated between anchors.
    const ANCHORS = [
      { d: 0, alt: 0 },
      { d: 6, alt: 0 },
      { d: 22, alt: 4930 },
      { d: 34, alt: 8860 },
      { d: 58, alt: 15700 },
      { d: 70, alt: 18700 },
      { d: 98, alt: 18700 },
    ];

    const altAt = (d) => {
      if (d <= ANCHORS[0].d) return ANCHORS[0].alt;
      const last = ANCHORS[ANCHORS.length - 1];
      if (d >= last.d) return last.alt;
      for (let i = 0; i < ANCHORS.length - 1; i++) {
        const a = ANCHORS[i];
        const b = ANCHORS[i + 1];
        if (d >= a.d && d <= b.d) {
          const f = (d - a.d) / (b.d - a.d || 1);
          return a.alt + (b.alt - a.alt) * f;
        }
      }
      return last.alt;
    };

    // ---------- build static SVG ----------
    svg.setAttribute("viewBox", `0 0 ${VBW} ${VBH}`);
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

    el("rect", { x: 0, y: 0, width: VBW, height: VBH, fill: "#050911" });

    // selected altitude label (top-left)
    el("text", { x: 10, y: 30, class: "vsd-sel-label" }, svg).textContent = "10,000";

    // left altitude panel
    el("rect", { x: 4, y: 44, width: 56, height: 300, fill: "#868c94", opacity: "0.92" });
    [48000, 32000, 16000].forEach((alt) => {
      const y = yOf(alt);
      el("line", {
        x1: 52, y1: y, x2: 62, y2: y,
        stroke: "rgba(255,255,255,0.65)", "stroke-width": 1,
      });
      const t = el("text", {
        x: 48, y: y + 4, class: "vsd-axis-num", "text-anchor": "end",
      });
      t.textContent = alt.toLocaleString("en-US");
    });
    // minor ticks
    for (let alt = 8000; alt < ALT_MAX; alt += 8000) {
      if (alt % 16000 === 0) continue;
      const y = yOf(alt);
      el("line", {
        x1: 56, y1: y, x2: 62, y2: y,
        stroke: "rgba(255,255,255,0.35)", "stroke-width": 1,
      });
    }

    // horizontal grid
    [16000, 32000, 48000].forEach((alt) => {
      el("line", {
        x1: AXIS_LEFT, y1: yOf(alt), x2: 636, y2: yOf(alt),
        stroke: "rgba(232,238,252,0.07)", "stroke-width": 1,
      });
    });

    // selected altitude line (10,000 ft)
    el("line", {
      x1: AXIS_LEFT, y1: yOf(10000), x2: 636, y2: yOf(10000),
      stroke: "#ff3fd0", "stroke-width": 1.6, "stroke-dasharray": "9 6", opacity: "0.55",
    });

    // baseline
    el("line", {
      x1: AXIS_LEFT, y1: BASELINE, x2: 636, y2: BASELINE,
      stroke: "#e6eefc", "stroke-width": 1.4,
    });

    // distance axis
    [0, 40, 80, 120, 160].forEach((d) => {
      const x = xOf(d);
      el("line", {
        x1: x, y1: BASELINE, x2: x, y2: BASELINE + 10,
        stroke: "rgba(232,238,252,0.55)", "stroke-width": 1,
      });
      const t = el("text", {
        x, y: BASELINE + 28, "text-anchor": "middle",
        fill: "#cfdaef", "font-size": "12", "font-family": "monospace",
      });
      t.textContent = String(d);
    });

    // profile + aircraft markers are created before waypoint groups so they sit
    // behind the labels/symbols.
    const profile = el("polyline", { id: "vsdProfile" });

    // runway / ground symbol
    el("path", {
      d: `M${xOf(0) + 4} ${BASELINE} L${xOf(0) + 4} ${BASELINE - 34} L${xOf(0) + 34} ${BASELINE} Z`,
      fill: "none", stroke: "#e6eefc", "stroke-width": 1.4, opacity: "0.8",
    });

    // waypoint groups
    WPS.forEach((wp, i) => {
      const x = xOf(wp.d);
      const g = el("g", { class: "vsd-wp" });
      g.dataset.index = String(i);

      const labelY = wp.stagger ? 44 : 16;
      const constraintY = wp.stagger ? 58 : 30;
      const lineY1 = wp.stagger ? 66 : 40;

      el("line", {
        class: "wp-line", x1: x, y1: lineY1, x2: x, y2: BASELINE,
      }, g);

      const name = el("text", {
        class: "wp-id", x, y: labelY, "text-anchor": "middle",
      }, g);
      name.textContent = wp.name;

      if (wp.label) {
        const c = el("text", {
          class: "wp-constraint", x, y: constraintY, "text-anchor": "middle",
        }, g);
        c.textContent = wp.label;
      }

      if (wp.alt != null) {
        const y = yOf(wp.alt);
        el("polygon", {
          class: "wp-tri",
          points: `${x},${y - 9} ${x - 6},${y + 4} ${x + 6},${y + 4}`,
        }, g);
      }
      wp._group = g;
    });

    const cursor = el("line", {
      id: "vsdCursor", x1: X0, y1: PLOT_TOP - 6, x2: X0, y2: BASELINE,
    });
    const aircraft = el("g", { id: "vsdAircraft" });
    el("path", {
      d: "M0 -5.2 A5.2 5.2 0 1 1 0 5.2 A5.2 5.2 0 1 1 0 -5.2 Z",
    }, aircraft);

    // ---------- runtime state ----------
    const slider = $("#vsdSlider");
    const output = $("#vsdOutput");
    const alts = $("#vsdAlt");
    const nextEl = $("#vsdNext");
    const distEl = $("#vsdDist");
    const modeEl = $("#vsdMode");
    const chip = $("#vsdChip");
    const playBtn = $("#vsdPlay");
    const lnavBtn = $("#vsdLnav");

    let lnav = false;
    let currentD = 0;
    let raf = 0;
    let lastTs = 0;

    const fmtAlt = (alt) => Math.round(alt).toLocaleString("en-US") + " ft";

    const setProfile = () => {
      profile.setAttribute(
        "points",
        ANCHORS.map((a) => `${xOf(a.d).toFixed(1)},${yOf(a.alt).toFixed(1)}`).join(" ")
      );
    };

    const update = () => {
      currentD = clamp(Number(slider ? slider.value : 0) / 1000, 0, 1) * DMAX;
      const alt = altAt(currentD);
      const x = xOf(currentD);
      const y = yOf(alt);

      aircraft.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      cursor.setAttribute("x1", x.toFixed(1));
      cursor.setAttribute("x2", x.toFixed(1));

      let nextIndex = -1;
      for (let i = 0; i < WPS.length; i++) {
        if (WPS[i].d > currentD + 0.05) {
          nextIndex = i;
          break;
        }
      }

      WPS.forEach((wp, i) => {
        const g = wp._group;
        g.classList.toggle("passed", nextIndex === -1 ? true : i < nextIndex);
        g.classList.toggle("active", i === nextIndex);
      });

      if (output) output.textContent = Math.round(currentD) + " NM";
      if (alts) alts.textContent = fmtAlt(alt);

      const nextWp = nextIndex >= 0 ? WPS[nextIndex] : null;
      if (nextEl) nextEl.textContent = nextWp ? nextWp.name : "—";
      if (distEl) distEl.textContent = nextWp ? Math.max(0, nextWp.d - currentD).toFixed(1) + " NM" : "—";

      if (modeEl) {
        const ground = currentD < 1;
        if (lnav) modeEl.textContent = ground ? "地面 · LNAV 已预位" : "航路 · LNAV 已预位";
        else modeEl.textContent = ground ? "地面 · LNAV 未预位" : "回退 · LNAV 未预位";
      }

      if (chip) {
        chip.classList.toggle("route", lnav);
        chip.textContent = lnav
          ? "routeMode = true · 预测剖面"
          : "routeMode = false · 回退剖面";
      }
    };

    setProfile();

    if (slider) slider.addEventListener("input", () => {
      stopPlay();
      update();
    });

    if (lnavBtn) {
      lnavBtn.addEventListener("click", () => {
        lnav = !lnav;
        lnavBtn.setAttribute("aria-pressed", String(lnav));
        lnavBtn.textContent = "LNAV 预位：" + (lnav ? "开" : "关");
        update();
      });
    }

    const stopPlay = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastTs = 0;
      if (playBtn) playBtn.textContent = "▶ 播放爬升";
    };

    const startPlay = () => {
      if (!slider) return;
      if (currentD >= DMAX - 0.2) {
        slider.value = "0";
        currentD = 0;
        update();
      }
      lastTs = 0;
      const speed = 10; // NM per second
      const step = (ts) => {
        if (!lastTs) lastTs = ts;
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        currentD = Math.min(DMAX, currentD + dt * speed);
        slider.value = String(Math.round((currentD / DMAX) * 1000));
        update();
        if (currentD < DMAX) {
          raf = requestAnimationFrame(step);
        } else {
          raf = 0;
          if (playBtn) playBtn.textContent = "▶ 播放爬升";
        }
      };
      if (playBtn) playBtn.textContent = "⏸ 暂停";
      raf = requestAnimationFrame(step);
    };

    if (playBtn) {
      playBtn.addEventListener("click", () => {
        if (raf) stopPlay();
        else startPlay();
      });
    }

    update();
  })();
})();
