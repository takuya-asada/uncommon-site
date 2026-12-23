"use strict";
// 控えめな動き（2026-12-24）。見た目は motion.css にあり、ここでは <html> に .lively を付けて始める。
// 動きを減らす設定のときは付けない。その場合も、このファイルが読めない場合も、これまでの表示のまま。
(() => {
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (!("IntersectionObserver" in window)) return;

  /* 本文が、読む順に静かに現れる。最初の画面に見えている物は隠さない。 */
  const READING = [
    "#services h2", "#services .remit span", ".strand-field", ".practices details",
    ".work-head > *", ".cases article", ".cases + .line",
    "#founder > img", "#founder .identity", ".founder-quote", ".history h3", ".history p", ".history .line",
    "#approach h2", "#approach .note", "#approach .line", ".steps li",
    "#philosophy .pair > div > *",
    "#engage-h", ".engagement table",
    ".final-word p + p", ".final-word .line",
    "#ct-h", "#ct-h + p", "#ct-h ~ ul > li",
    "#name-h .ph", "[aria-labelledby=mvv-h] .jp-head", "[aria-labelledby=mvv-h] li", ".vision-textile",
    "#profile .site-heading", "#profile ol > li", ".atlas article", "#company dl > div",
  ].join(",");
  let waiting = [];
  const settle = (el) => {
    el.classList.remove("rise", "in");
    el.style.removeProperty("--wait");
  };
  const reading = new IntersectionObserver((entries) => {
    const seen = new Set(entries.filter((e) => e.isIntersecting).map((e) => e.target));
    if (!seen.size) return;
    const last = waiting.reduce((n, el, i) => (seen.has(el) ? i : n), -1);
    const arrived = waiting.slice(0, last + 1);
    waiting = waiting.slice(last + 1);
    let order = 0;
    for (const el of arrived) {
      reading.unobserve(el);
      // ページ内リンクで通り過ぎた所は、待たせずに出しておく
      if (!seen.has(el)) { settle(el); continue; }
      const wait = Math.min(order++, 6) * 90;
      el.style.setProperty("--wait", `${wait}ms`);
      el.classList.add("in");
      setTimeout(settle, wait + 1100, el);
    }
  }, { rootMargin: "0px 0px -9% 0px" });
  function prepare(scope = document, fold = innerHeight) {
    const fresh = [...scope.querySelectorAll(READING)].filter((el) =>
      !waiting.includes(el) && el.getBoundingClientRect().top > fold);
    for (const el of fresh) { settle(el); el.classList.add("rise"); reading.observe(el); }
    waiting = waiting.concat(fresh).sort((a, b) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  }

  /* Nothing Is Given. を、左から書くように見せる。文字は分けず、読み上げにも影響しない。 */
  const title = document.getElementById("phil-h");
  let pen = null;
  const writing = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    writing.disconnect();
    pen.classList.add("on");
    setTimeout(() => pen.classList.add("done"), 2100);
  }, { rootMargin: "0px 0px -16% 0px", threshold: 1 });
  function write() {
    if (!title) return;
    if (!pen) {
      pen = document.createElement("span");
      pen.append(...title.childNodes);
      title.append(pen);
    }
    pen.className = "write";
    writing.observe(title);
  }

  /* ボタンがカーソルに少し寄る。マウスのある環境だけ。 */
  const mouse = matchMedia("(hover: hover) and (pointer: fine)");
  const buttons = [...document.querySelectorAll(".action, .nav-cta, #contact .u-btn, [aria-labelledby=cta-h] .u-btn")];
  const REACH = 26;
  let point = null;
  function pull() {
    const { x, y } = point;
    point = null;
    for (const el of buttons) {
      const box = el.getBoundingClientRect();
      const held = el.classList.contains("pulled");
      const px = held ? parseFloat(el.style.getPropertyValue("--px")) || 0 : 0;
      const py = held ? parseFloat(el.style.getPropertyValue("--py")) || 0 : 0;
      const dx = x - (box.left - px + box.width / 2), dy = y - (box.top - py + box.height / 2);
      const near = box.width && !el.disabled &&
        Math.abs(dx) < box.width / 2 + REACH && Math.abs(dy) < box.height / 2 + REACH;
      el.classList.toggle("pulled", Boolean(near));
      if (!near) { el.style.removeProperty("--px"); el.style.removeProperty("--py"); continue; }
      el.style.setProperty("--px", `${(8 * dx / (box.width / 2 + REACH)).toFixed(1)}px`);
      el.style.setProperty("--py", `${(7 * dy / (box.height / 2 + REACH)).toFixed(1)}px`);
    }
  }
  function release() {
    for (const el of buttons) {
      el.classList.remove("pulled");
      el.style.removeProperty("--px");
      el.style.removeProperty("--py");
    }
  }
  addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !mouse.matches || !root.classList.contains("lively")) return;
    if (!point) requestAnimationFrame(pull);
    point = { x: event.clientX, y: event.clientY };
  }, { passive: true });
  root.addEventListener("pointerleave", release);
  // iPhone で「押している間」の見た目を効かせる
  document.addEventListener("touchstart", () => {}, { passive: true });

  /* 狭い画面のメニュー。開け閉めは site.js のまま、後ろの本文の扱いだけを足す。 */
  const header = document.querySelector(".site-header");
  const toggle = header.querySelector(".nav-toggle");
  const panel = document.getElementById("site-menu");
  const behind = document.querySelectorAll("main, footer");
  const narrow = matchMedia("(max-width: 1000px)");
  [...panel.children].forEach((link, i) => link.style.setProperty("--n", i));
  const measure = () => root.style.setProperty("--bar", `${header.offsetHeight}px`);
  function drawer() {
    const open = panel.dataset.open === "true" && narrow.matches && root.classList.contains("lively");
    if (open) measure();
    header.dataset.drawer = open ? "open" : "closed";
    for (const part of behind) part.inert = open;
  }
  new MutationObserver(drawer).observe(panel, { attributes: true, attributeFilter: ["data-open"] });
  narrow.addEventListener("change", drawer);
  addEventListener("resize", measure);
  // 暗くした面は header の飾りなので、そこを触ると header 自身が受け取る
  header.addEventListener("click", (event) => {
    if (event.target === header && header.dataset.drawer === "open") toggle.click();
  });
  const hold = (event) => {
    if (header.dataset.drawer !== "open") return;
    const inPanel = panel.contains(event.target);
    if (!inPanel || panel.scrollHeight <= panel.clientHeight) event.preventDefault();
  };
  header.addEventListener("touchmove", hold, { passive: false });
  header.addEventListener("wheel", hold, { passive: false });

  function apply(on) {
    root.classList.toggle("lively", on);
    measure();
    drawer();
    if (on) { prepare(); write(); return; }
    reading.disconnect();
    writing.disconnect();
    waiting.forEach(settle);
    waiting = [];
    release();
  }
  reduced.addEventListener("change", () => apply(!reduced.matches));
  apply(!reduced.matches);
})();
