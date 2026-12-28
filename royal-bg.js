(function () {
  const canvas = document.getElementById("royal-dust");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let w = 0;
  let h = 0;
  const dust = [];
  const COUNT = 38;

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  }

  function spawn() {
    return {
      x: Math.random() * (w || 360),
      y: Math.random() * (h || 720),
      r: 0.8 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.15 - Math.random() * 0.42,
      a: 0.2 + Math.random() * 0.55,
      gold: Math.random() > 0.22
    };
  }

  resize();
  window.addEventListener("resize", resize);
  for (let i = 0; i < COUNT; i++) dust.push(spawn());

  function tick() {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < dust.length; i++) {
      const p = dust[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -8 || p.x < -8 || p.x > w + 8) {
        dust[i] = spawn();
        dust[i].y = h + 6;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.gold
        ? `rgba(240, 201, 106, ${p.a})`
        : `rgba(139, 92, 246, ${p.a * 0.85})`;
      ctx.fill();
    }
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);

  window.royalToast = function (msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window._rtTimer);
    window._rtTimer = setTimeout(() => el.classList.remove("show"), 2200);
  };

  window.royalTermLog = function (termEl, text, cls = "") {
    if (!termEl) return;
    const oldCur = termEl.querySelector(".cur");
    if (oldCur) oldCur.remove();

    const p = document.createElement("p");
    if (cls) p.className = cls;
    p.textContent = `> ${text}`;
    const cur = document.createElement("span");
    cur.className = "cur";
    p.appendChild(document.createTextNode(" "));
    p.appendChild(cur);
    termEl.appendChild(p);

    while (termEl.children.length > 5) {
      termEl.removeChild(termEl.firstElementChild);
    }
  };
})();
