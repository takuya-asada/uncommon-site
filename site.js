"use strict";

function initMenu() {
  const header = document.querySelector(".site-header");
  const toggle = header.querySelector(".nav-toggle");
  const menu = document.getElementById(toggle.getAttribute("aria-controls"));

  function setOpen(open) {
    toggle.setAttribute("aria-expanded", String(open));
    menu.dataset.open = String(open);
  }

  toggle.addEventListener("click", () => setOpen(menu.dataset.open !== "true"));
  header.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.dataset.open === "true") {
      setOpen(false);
      toggle.focus();
    }
  });
}

function initialMotionPaused() {
  try {
    const stored = window.localStorage.getItem("u-motion");
    if (stored) return stored === "paused";
  } catch {
    // Storage can be unavailable even when media playback is supported.
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    Boolean(navigator.connection?.saveData);
}

function initHero(syncPlayback) {
  const wide = document.querySelector(".hv-wide");
  const tall = document.querySelector(".hv-tall");
  if (!wide || !tall) return;

  const portrait = window.matchMedia("(max-width:760px), (max-width:1100px) and (orientation:portrait)");
  function selectHero() {
    const active = portrait.matches ? tall : wide;
    const inactive = portrait.matches ? wide : tall;
    inactive.pause();
    inactive.preload = "none";
    if (inactive.hasAttribute("src")) {
      inactive.removeAttribute("src");
      inactive.load();
    }
    active.preload = "metadata";
    if (active.getAttribute("src") !== active.dataset.src) {
      active.src = active.dataset.src;
      active.load();
    }
    syncPlayback();
  }
  selectHero();
  portrait.addEventListener("change", selectHero);
}

function initMotion() {
  const videos = document.querySelectorAll("video[data-ambient]");
  if (!videos.length) return;
  const controls = document.querySelectorAll(".u-mbtn");
  const inView = new Set();
  let paused = initialMotionPaused();

  function updateControls() {
    for (const button of controls) {
      button.dataset.state = paused ? "paused" : "playing";
      button.querySelector("span").textContent = paused ? "Play motion" : "Pause motion";
    }
  }

  function syncPlayback() {
    for (const video of videos) {
      const selected = !video.dataset.src || video.hasAttribute("src");
      if (paused || document.hidden || !selected || !inView.has(video)) {
        if (!video.paused) video.pause();
      } else if (video.paused && !(video.dataset.once && video.ended)) {
        video.play()?.catch((error) => {
          if (error.name === "NotAllowedError" && !paused) {
            paused = true;
            updateControls();
            syncPlayback();
          }
        });
      }
    }
  }

  for (const video of videos) {
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    if (paused && video.dataset.still) video.poster = video.dataset.still;
  }
  updateControls();
  initHero(syncPlayback);
  for (const button of controls) {
    button.addEventListener("click", () => {
      paused = !paused;
      try {
        window.localStorage.setItem("u-motion", paused ? "paused" : "playing");
      } catch {
        // The choice still applies to the current page.
      }
      updateControls();
      syncPlayback();
    });
  }
  document.addEventListener("visibilitychange", syncPlayback);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) inView.add(entry.target);
        else inView.delete(entry.target);
      }
      syncPlayback();
    }, { threshold: 0.2 });
    for (const video of videos) observer.observe(video);
  } else {
    for (const video of videos) inView.add(video);
    syncPlayback();
  }
}

// 問い合わせの受け口(Google Apps Script のウェブアプリ)。空のあいだは、メールアプリを開く案内に戻る。
const INQUIRY_URL = "https://script.google.com/macros/s/AKfycbx1OO21uowBHmX106NkTTBxvZcgGTvUgO0mL_u0ayfUDgKQ7oX-wjpyTKqIXSVF_SpV/exec";
const SENT_AT = Date.now();

function initContact() {
  const form = document.querySelector(".contact-form");
  if (!form) return;
  const summary = document.getElementById("contact-summary");
  const thanks = document.getElementById("contact-thanks");
  const button = form.querySelector('[type="submit"]');
  const buttonLabel = button.innerHTML;

  const mailtoFor = (read) => {
    const subject = `お問い合わせ（${read("type")}）`;
    const body = [
      `お名前：${read("name")}`,
      `会社名：${read("company")}`,
      `役職：${read("title")}`,
      `メールアドレス：${read("email")}`,
      `ご相談の種類：${read("type")}`,
      "",
      "ご相談内容：",
      read("message"),
    ].join("\n").replace(/\r\n|\r|\n/g, "\r\n");
    return `mailto:info@uncommon-tokyo.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const showFallback = (read) => {
    summary.textContent = "";
    summary.append("送信できませんでした。お手数ですが、");
    const link = document.createElement("a");
    link.href = mailtoFor(read);
    link.textContent = "こちらからメールで";
    summary.append(link, "お送りください(info@uncommon-tokyo.com)。入力した内容は、メールの本文に入ります。");
    summary.dataset.show = "true";
    summary.focus();
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = new FormData(form);
    const read = (name) => String(values.get(name) ?? "").trim();
    const errors = {};
    if (!read("name")) errors.name = "お名前を入力してください";
    if (!read("company")) errors.company = "会社名を入力してください";
    if (!read("email")) errors.email = "メールアドレスを入力してください";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(read("email"))) {
      errors.email = "メールアドレスの形式をご確認ください";
    }
    if (!read("type")) errors.type = "ご相談の種類を選択してください";

    for (const field of form.querySelectorAll("[aria-invalid]")) {
      const message = errors[field.name] ?? "";
      const error = document.getElementById(field.getAttribute("aria-describedby"));
      field.setAttribute("aria-invalid", String(Boolean(message)));
      error.dataset.show = String(Boolean(message));
      error.textContent = message;
    }
    const count = Object.keys(errors).length;
    summary.dataset.show = String(count > 0);
    summary.textContent = count ? `入力内容をご確認ください(${count}件)` : "";
    if (count) {
      summary.focus();
      return;
    }

    if (!INQUIRY_URL) {                       // 受け口が無いとき(つなぐ前):メールアプリを開く
      window.location.href = mailtoFor(read);
      return;
    }
    button.disabled = true;
    button.textContent = "送信中…";
    const payload = {
      name: read("name"), company: read("company"), title: read("title"), email: read("email"),
      type: read("type"), message: read("message"),
      website: String(values.get("website") ?? ""), t: Date.now() - SENT_AT,
    };
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let ok = false;
    try {
      const response = await fetch(INQUIRY_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const result = await response.json();
      ok = result && result.ok === true;
    } catch (error) {
      ok = false;
    } finally {
      clearTimeout(timer);
    }
    if (ok) {
      form.dataset.show = "false";
      const note = document.getElementById("contact-note");
      if (note) note.dataset.show = "false";
      thanks.dataset.show = "true";
      thanks.focus();
    } else {
      button.disabled = false;
      button.innerHTML = buttonLabel;
      showFallback(read);
    }
  });
  form.noValidate = true;
  button.disabled = false;
}

initMenu();
initContact();
initMotion();

// A loose strand becomes part of the weave as the visitor explores each practice.
function initWeave() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const practices = document.querySelectorAll(".practices details");
  for (const svg of document.querySelectorAll("[data-weave]")) {
    const formed = svg.dataset.weave === "formation";
    const strands = Array.from({ length: 40 }, (_, i) => {
      const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
      line.setAttribute("fill", "none");
      line.setAttribute("stroke", i === 19 ? (formed ? "#e8bf90" : "#9d5924") : "currentColor");
      line.setAttribute("stroke-width", i === 19 ? 1.95 : 0.75);
      line.setAttribute("opacity", i === 19 ? 1 : 0.7);
      svg.appendChild(line);
      return line;
    });
    let state = 0, frame;
    function draw(value) {
      state = value;
      strands.forEach((line, i) => {
        const t = i / 39, y = 27 + 120 * t;
        const d = 90 * Math.sin(3.14 * t), loose = i === 19 ? 76 : 0;
        const a = 100 + value * 42;
        const points = formed
          ? [0,y, 110,y, 128,190-y, 215,160-y, 310,138-y, 326,y, 440,y]
          : [0,100 + 38*t, a,105 + 32*t, a-10, y-d-loose, a+80, y-d*.45-loose*.3, a+170,y+d+loose,375,54+38*t,440,53+38*t];
        const [x0,y0,...curves] = points.map(n=>n.toFixed(1));
        line.setAttribute("d", "M"+x0+" "+y0+" C"+curves.join(" "));
      });
    }
    draw(0);
    if (formed) continue;
    function slide(target) {
      cancelAnimationFrame(frame);
      const start = performance.now(), from = state;
      if (reduce.matches || target === state) return draw(target);
      function tick(now) {
        const progress = Math.max(0, Math.min(1, (now-start)/600));
        draw(from + (target - from)*(1-(1-progress)**3));
        if (progress < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }
    practices.forEach((panel, i) => {
      panel.addEventListener("toggle", () => {
        if (panel.open) slide([-.95, .1, 1][i]);
        else if (![...practices].some(el => el.open)) slide(0);
      });
    });
  }
}
function initLinks() {
  const select = document.querySelector('.contact-form select[name="type"]');
  if (select) select.addEventListener("change", () => {
    if (select.value) {
      select.setAttribute("aria-invalid", "false");
      document.getElementById("error-type").dataset.show = "false";
    }
  });
  if (select) for (const a of document.querySelectorAll("[data-topic]")) {
    a.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      select.value = a.dataset.topic;
      select.dispatchEvent(new Event("change", { bubbles:true }));
    });
  }
  function openAnchor() {
    const section = document.getElementById(location.hash.slice(1));
    const details = section?.matches("details") ? section : section?.querySelector(".policy-text > details");
    if (details) details.open = true;
  }
  addEventListener("hashchange", openAnchor);
  openAnchor();
}
initLinks();
initWeave();

// Direction A: type-only motion. Everything is fully visible without JS or with reduced motion.
function initTypeMotion() {
  const still = initialMotionPaused();
  if (!still) document.documentElement.classList.add("motion-on");

  const clock = document.querySelector("[data-clock]");
  if (clock) {
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hour12: false });
    const tick = () => { clock.textContent = fmt.format(new Date()) + " JST"; };
    tick();
    setInterval(tick, 20000);
  }

  const lenses = document.querySelectorAll("[data-lens]");
  const practices = document.querySelectorAll(".practices details");
  function markLens() {
    let open = 0;
    practices.forEach((d, i) => { if (d.open) open = i + 1; });
    lenses.forEach(l => l.classList.toggle("on", !open || Number(l.dataset.lens) === open));
  }
  practices.forEach(d => d.addEventListener("toggle", markLens));
  markLens();

  const watch = [...document.querySelectorAll(".premises li, .follows-band")];
  const reveal = el => el.classList.add(el.matches("li") ? "struck" : "seen");
  if (still || !("IntersectionObserver" in window)) { watch.forEach(reveal); return; }
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { reveal(e.target); io.unobserve(e.target); }
  }, { threshold: 0.6 });
  watch.forEach(el => io.observe(el));
}
initTypeMotion();
