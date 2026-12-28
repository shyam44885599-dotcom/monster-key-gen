(function () {
  const canvas = document.getElementById("crimson-embers");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let w = 0;
  let h = 0;
  const sparks = [];
  const COUNT = 42;

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  }

  function spawn() {
    return {
      x: Math.random() * (w || 360),
      y: Math.random() * (h || 720),
      r: 0.9 + Math.random() * 2.1,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -0.35 - Math.random() * 0.75,
      a: 0.25 + Math.random() * 0.6,
      hot: Math.random() > 0.3
    };
  }

  resize();
  window.addEventListener("resize", resize);
  for (let i = 0; i < COUNT; i++) sparks.push(spawn());

  function loop() {
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < sparks.length; i++) {
      const p = sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -10 || p.x < -10 || p.x > w + 10) {
        sparks[i] = spawn();
        sparks[i].y = h + 8;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.hot
        ? `rgba(255, 36, 66, ${p.a})`
        : `rgba(255, 107, 53, ${p.a * 0.85})`;
      ctx.fill();
    }
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);

  window.crimsonToast = function (msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(window._ctTimer);
    window._ctTimer = setTimeout(() => el.classList.remove("show"), 2200);
  };

  window.crimsonLog = function (box, text, cls = "") {
    if (!box) return;
    const oldCur = box.querySelector(".cur");
    if (oldCur) oldCur.remove();

    const p = document.createElement("p");
    if (cls) p.className = cls;
    p.textContent = `> ${text}`;
    const cur = document.createElement("span");
    cur.className = "cur";
    p.appendChild(document.createTextNode(" "));
    p.appendChild(cur);
    box.appendChild(p);

    while (box.children.length > 4) {
      box.removeChild(box.firstElementChild);
    }
  };
})();
