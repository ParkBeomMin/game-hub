/* Game Hub — reads games.json, draws a small code-made preview for each game. */
(() => {
  const LANG_KEY = "gamehub.lang.v1";
  const T = {
    ko: { newest: "방금 나온 신작", play: "바로 시작", noSign: "가입 · 설치 없음", all: "전체", recent: "최근 7일", newStamp: "NEW", soon: "출시 예정",
      empty: "최근 7일 안에 나온 게임이 없어요.", released: (d) => `${d} 공개`, dockK: "NEW · 방금 나온 게임", dockGo: "한 판 하기",
      date: (d) => `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")}`, longDate: (d) => `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, title: "게임 허브 — 한판공방의 무료 브라우저 게임", desc: "한판공방에서 직접 만든 무료 브라우저 게임. 설치도 가입도 없이 휴대폰이나 PC에서 바로 한 판." },
    en: { newest: "Just released", play: "Play now", noSign: "No sign-up · no install", all: "All", recent: "Last 7 days", newStamp: "NEW", soon: "Coming soon",
      empty: "Nothing released in the last 7 days.", released: (d) => `Released ${d}`, dockK: "NEW · just released", dockGo: "Play",
      date: (d) => `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")}`, longDate: (d) => d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }), title: "Game Hub — free browser games from Hanpan Gongbang", desc: "Free browser games, all made in-house at Hanpan Gongbang. No install, no sign-up. Phone or PC." },
  };
  const TONES = { trayora: "#dcd3ff", swingloom: "#cfe6ff", rattlecart: "#ffe0c7", quiltrun: "#d3f0dc", cuehop: "#ffd8e3", threadrow: "#f1e4c8", handhoard: "#c6ebe6", pegpatch: "#e6f0b8", mochleap: "#fbe3d3", plopkeel: "#d3f1f7", triorim: "#fbe0d2", solpip: "#dff0e6", dabfolio: "#ffefc7" };
  const DOTS = { trayora: "#4aa3e0", swingloom: "#ffd84d", rattlecart: "#f2b630", quiltrun: "#4d7cf0", cuehop: "#e8483a", threadrow: "#d4481a", handhoard: "#1f8f86", pegpatch: "#e07a2a", mochleap: "#e8749a", plopkeel: "#2aa9c4", triorim: "#e8897a", solpip: "#4d8b74", dabfolio: "#c98568" };
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const S = { lang: readLang(), games: [], filter: "all", ready: false };

  function readLang() {
    let s = null; try { s = localStorage.getItem(LANG_KEY); } catch (e) {}
    const m = /[?&]lang=(ko|en)\b/.exec(location.search); if (m) s = m[1];
    if (s === "ko" || s === "en") return s;
    return (navigator.language || "").toLowerCase().indexOf("ko") === 0 ? "ko" : "en";
  }
  const loc = (v) => (!v ? "" : typeof v === "string" ? v : v[S.lang] || v.en || v.ko || "");
  const tagsOf = (g) => (!g.tags ? [] : Array.isArray(g.tags) ? g.tags : g.tags[S.lang] || g.tags.en || g.tags.ko || []);
  const playable = (g) => g.status === "live" && Boolean(g.url);
  const dateOf = (g) => { const d = g.released ? new Date(g.released + "T00:00:00") : null; return d && !isNaN(d) ? d : null; };
  function hashHue(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; }
  const tone = (g) => TONES[g.id] || `hsl(${hashHue(g.id)} 75% 88%)`;
  const dot = (g) => DOTS[g.id] || `hsl(${hashHue(g.id)} 70% 55%)`;
  // games.json order = release order (the routine appends). `released` dates win if present.
  function chronological() {
    const list = S.games.map((g, i) => ({ g, i, t: dateOf(g) ? dateOf(g).getTime() : NaN }));
    list.sort((a, b) => (Number.isFinite(a.t) && Number.isFinite(b.t) && a.t !== b.t ? a.t - b.t : a.i - b.i));
    return list.map((x, n) => Object.assign({}, x.g, { _no: n + 1 }));
  }
  function newest() {
    const live = chronological().filter(playable);
    return live.find((g) => g.featured === true) || live[live.length - 1] || null;
  }
  const no = (g) => "No." + String(g._no).padStart(2, "0");

  function el(tag, attrs, kids) {
    const svg = /^(svg|path)$/.test(tag);
    const n = svg ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === "text") n.textContent = v;
      else if (k === "style" && typeof v === "object") Object.entries(v).forEach(([sk, sv]) => n.style.setProperty(sk, sv));
      else n.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach((c) => c != null && c !== false && n.append(c));
    return n;
  }
  const arrow = () => el("svg", { viewBox: "0 0 16 16", width: 14, height: 14, "aria-hidden": "true" }, [el("path", { d: "M5 3l5 5-5 5", fill: "none", stroke: "currentColor", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round" })]);
  const playIcon = () => el("svg", { viewBox: "0 0 16 16", width: 12, height: 12, "aria-hidden": "true" }, [el("path", { d: "M4 2.5l9 5.5-9 5.5z", fill: "currentColor" })]);

  /* ---------- mini previews (all drawn in code, 240x180 logical px) ---------- */
  const W = 240, H = 180;
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };
  const DRAW = {
    trayora(c, t) {
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1a1540"); sky.addColorStop(1, "#2a2460");
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      c.fillStyle = "#1c3a78"; rr(c, 46, 8, 148, 148, 10);
      const s = 17, ox = 52, oy = 14, P = ["#e23b3b", "#f0c31a", "#4db84a", "#3db4f0", "#7a4ae0", "#e046c0", "#2ad4d8"];
      const board = ["........", "....3...", "1...33..", "11..23.4", "112.22.4", "0124.244", "01240444", "000..000"];
      const cyc = t % 4, clear = cyc > 2.0 && cyc < 2.9;
      for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) {
        let ch = board[r][q];
        if (r === 7 && cyc > 1.7 && ch === ".") ch = "1";
        const x = ox + q * s, y = oy + r * s;
        c.fillStyle = "#c5cedd"; rr(c, x, y, s - 2, s - 2, 4);
        c.fillStyle = "#9aa6bb"; rr(c, x + 2, y + 2, s - 6, s - 6, 3);
        if (ch === ".") continue;
        if (r === 7 && clear) { c.fillStyle = Math.floor(t * 10) % 2 ? "#ffffff" : "#ffe680"; rr(c, x, y, s - 2, s - 2, 4); continue; }
        if (r === 7 && cyc >= 2.9) continue;
        c.fillStyle = P[+ch % 7]; rr(c, x, y, s - 2, s - 2, 4);
        c.fillStyle = "rgba(255,255,255,.45)"; rr(c, x + 2, y + 2, s - 8, 4, 2);
      }
      if (cyc <= 1.7) { // a two-block piece travels from the tray into the gap
        const k = Math.min(1, cyc / 1.4), e = 1 - Math.pow(1 - k, 3);
        const tx = ox + 3 * s, ty = oy + 7 * s, sx = 196, sy = 150;
        const x = sx + (tx - sx) * e, y = sy + (ty - sy) * e;
        c.fillStyle = P[1]; rr(c, x, y, s - 2, s - 2, 4); rr(c, x + s, y, s - 2, s - 2, 4);
        c.fillStyle = "rgba(255,255,255,.45)"; rr(c, x + 2, y + 2, s - 8, 4, 2); rr(c, x + s + 2, y + 2, s - 8, 4, 2);
      }
    },
    swingloom(c, t) {
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1a3a5c"); sky.addColorStop(0.55, "#1b3d62"); sky.addColorStop(1, "#0e2340");
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      c.fillStyle = "rgba(255,210,120,.55)";
      for (let i = 0; i < 10; i++) { const x = 18 + (i * 23) % 210, y = 28 + (i * 13) % 36; c.beginPath(); c.arc(x, y, 1.2 + (i % 3) * 0.3, 0, 7); c.fill(); }
      c.fillStyle = "rgba(80,160,200,.12)"; c.fillRect(0, 90, W, 90);
      c.fillStyle = "#8a5a32"; c.fillRect(0, 142, 70, 38); c.fillRect(170, 146, 70, 34);
      c.fillStyle = "#c48a4a"; c.fillRect(0, 142, 70, 4); c.fillRect(170, 146, 70, 4);
      c.fillStyle = "#6a4224"; c.fillRect(12, 118, 5, 28); c.fillRect(200, 122, 5, 28);
      const lamp = (x, y) => { const g = c.createRadialGradient(x, y, 1, x, y, 16); g.addColorStop(0, "rgba(255,200,80,.55)"); g.addColorStop(1, "rgba(255,200,80,0)"); c.fillStyle = g; c.beginPath(); c.arc(x, y, 16, 0, 7); c.fill(); c.fillStyle = "#ffd36a"; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); };
      lamp(22, 112); lamp(208, 116);
      c.strokeStyle = "#5ec3c0"; c.lineWidth = 5; c.beginPath(); c.arc(222, 40, 16, Math.PI, 0); c.stroke();
      c.fillStyle = "#4aa8a8"; rr(c, 205, 38, 8, 22, 3); rr(c, 231, 38, 8, 22, 3);
      const pins = [[70, 40], [150, 30], [188, 52]];
      pins.forEach(([x, y]) => { c.strokeStyle = "#7ed0ea"; c.lineWidth = 2.4; c.beginPath(); c.arc(x, y, 7, 0, 7); c.stroke(); c.strokeStyle = "#d8f4ff"; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.stroke(); });
      const a = Math.sin(t * 2.1) * 0.95, L = 72, px = pins[0][0] + Math.sin(a) * L, py = pins[0][1] + Math.cos(a) * L;
      c.setLineDash([3, 4]); c.strokeStyle = "rgba(180,160,255,.35)"; c.beginPath(); c.arc(pins[0][0], pins[0][1], L, 0.2, Math.PI - 0.2); c.stroke(); c.setLineDash([]);
      c.strokeStyle = "#e9e3ff"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(pins[0][0], pins[0][1]); c.lineTo(px, py); c.stroke();
      const g = c.createRadialGradient(px, py, 2, px, py, 22); g.addColorStop(0, "rgba(255,190,70,.6)"); g.addColorStop(1, "rgba(255,190,70,0)");
      c.fillStyle = g; c.beginPath(); c.arc(px, py, 22, 0, 7); c.fill();
      c.fillStyle = "#f5c14a"; c.beginPath(); c.arc(px, py + 1, 8, 0, 7); c.fill();
      c.fillStyle = "#ffe9a0"; c.beginPath(); c.arc(px - 1, py - 1, 5, 0, 7); c.fill();
      c.fillStyle = "#3a2a14"; c.beginPath(); c.arc(px - 2.6, py, 1.1, 0, 7); c.fill(); c.beginPath(); c.arc(px + 2.2, py, 1.1, 0, 7); c.fill();
      c.strokeStyle = "#7ed0ea"; c.lineWidth = 1.6; c.beginPath(); c.arc(px, py - 9, 3.2, 0, 7); c.stroke();
    },
    rattlecart(c, t) {
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#0c1640"); sky.addColorStop(0.7, "#1a2d66"); sky.addColorStop(1, "#24366a");
      c.fillStyle = sky; c.fillRect(0, 0, W, H);
      c.fillStyle = "rgba(255,255,255,.75)";
      for (let i = 0; i < 22; i++) { const x = (i * 53) % W, y = (i * 29) % 100; c.beginPath(); c.arc(x, y, i % 5 === 0 ? 1.3 : 0.7, 0, 7); c.fill(); }
      const sc = t * 46;
      c.fillStyle = "#2a4a38";
      for (let i = 0; i < 6; i++) { const x = ((i * 53 - sc * 0.3) % 300 + 300) % 300 - 20; c.beginPath(); c.ellipse(x, 118, 16 + (i % 3) * 4, 12, 0, 0, 7); c.fill(); }
      const gy = (x) => 128 + Math.sin((x + sc) / 34) * 16 + Math.sin((x + sc) / 13) * 4;
      c.fillStyle = "#6a7084"; c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 4) c.lineTo(x, gy(x));
      c.lineTo(W, H); c.fill();
      c.strokeStyle = "#8b93ad"; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= W; x += 4) c.lineTo(x, gy(x)); c.stroke();
      const cx = 96, y1 = gy(cx - 14), y2 = gy(cx + 14), ang = Math.atan2(y2 - y1, 28), cy = (y1 + y2) / 2 - 12;
      c.save(); c.translate(cx, cy + Math.sin(t * 18) * 0.8); c.rotate(ang);
      c.fillStyle = "#f2c44a"; rr(c, -22, -13, 42, 16, 6);
      c.fillStyle = "#3a3530"; rr(c, 2, -20, 14, 12, 3);
      c.fillStyle = "#7ec8e8"; rr(c, 5, -17, 8, 6, 2);
      c.fillStyle = "#d4a030"; c.beginPath(); c.arc(-8, -16, 3, 0, 7); c.fill();
      [[-12, 5], [12, 5]].forEach(([wx, wy]) => { c.fillStyle = "#e8e0d4"; c.beginPath(); c.arc(wx, wy, 6.5, 0, 7); c.fill(); c.strokeStyle = "#8a8070"; c.lineWidth = 1.4; c.beginPath(); c.arc(wx, wy, 6.5, 0, 7); c.stroke(); c.fillStyle = "#bbb"; c.beginPath(); c.arc(wx, wy, 2, 0, 7); c.fill(); });
      c.restore();
      const tx = 196, ty = gy(196) - 30 + Math.sin(t * 3) * 3;
      c.fillStyle = "#ff5b8a"; c.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(tx + Math.cos(a) * 7, ty + Math.sin(a) * 7); }
      c.fill();
    },
    quiltrun(c, t) {
      const s = 10; c.fillStyle = "#1b2740"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#8a5a32"; c.fillRect(W - 16, 0, 16, H);
      c.fillStyle = "#c48a4a"; c.fillRect(W - 16, 0, 3, H);
      c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = 1;
      for (let x = 0; x < W; x += s) { c.beginPath(); c.moveTo(x + .5, 0); c.lineTo(x + .5, H); c.stroke(); }
      for (let y = 0; y < H; y += s) { c.beginPath(); c.moveTo(0, y + .5); c.lineTo(W, y + .5); c.stroke(); }
      const zone = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x * s, y * s, w * s, h * s);
        c.strokeStyle = "rgba(255,255,255,.45)"; c.setLineDash([2, 2]); c.lineWidth = 1; c.strokeRect(x * s + 2.5, y * s + 2.5, w * s - 5, h * s - 5); c.setLineDash([]); };
      zone(0, 0, 6, 7, "#b9b24a"); zone(17, 0, 7, 5, "#f08fb0"); zone(18, 11, 6, 7, "#e7ef4a"); zone(0, 12, 5, 6, "#5fc6e0");
      const base = [6, 5, 7, 6]; zone(base[0], base[1], base[2], base[3], "#b6e04a");
      const cyc = t % 5, loop = [[13, 6], [17, 6], [17, 10], [13, 10]];
      if (cyc > 4) { zone(13, 6, 4, 4, "#b6e04a"); }
      const path = [[13, 6]].concat(loop.slice(1), [[13, 10]]);
      const len = 12, k = Math.min(cyc / 3.6, 1) * len;
      let pos = [13, 6], drawn = [[13 * s + 5, 6 * s + 5]], acc = 0;
      for (let i = 1; i < path.length; i++) {
        const [ax, ay] = path[i - 1], [bx, by] = path[i], seg = Math.abs(bx - ax) + Math.abs(by - ay);
        if (acc + seg >= k) { const f = (k - acc) / seg; pos = [ax + (bx - ax) * f, ay + (by - ay) * f]; drawn.push([pos[0] * s + 5, pos[1] * s + 5]); break; }
        acc += seg; pos = [bx, by]; drawn.push([bx * s + 5, by * s + 5]);
      }
      if (cyc <= 4) { c.strokeStyle = "rgba(182,224,74,.75)"; c.lineWidth = 8; c.lineJoin = "round"; c.beginPath(); drawn.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }
      const px = pos[0] * s + 5, py = pos[1] * s + 5;
      c.fillStyle = "#b6e04a"; c.beginPath(); c.arc(px, py, 7, 0, 7); c.fill();
      c.fillStyle = "#3a2a14"; c.beginPath(); c.arc(px - 2.2, py - 1, 1.2, 0, 7); c.fill(); c.beginPath(); c.arc(px + 2.2, py - 1, 1.2, 0, 7); c.fill();
      c.strokeStyle = "#d0d6de"; c.lineWidth = 2; c.lineCap = "round"; c.beginPath(); c.moveTo(px + 6, py); c.lineTo(px + 13, py); c.stroke();
      const bx = 20 * s - Math.abs(((t * 18) % 60) - 30), by = 7 * s;
      c.fillStyle = "#f08fb0"; c.beginPath(); c.arc(bx + 5, by + 5, 6, 0, 7); c.fill();
    },
    cuehop(c, t) {
      c.fillStyle = "#1c1418"; c.fillRect(0, 0, W, H);
      const bg = c.createRadialGradient(W / 2, 90, 10, W / 2, 110, 130);
      bg.addColorStop(0, "#4a3428"); bg.addColorStop(1, "#1c1418");
      c.fillStyle = bg; c.fillRect(20, 16, W - 40, 130);
      c.fillStyle = "#7a2030";
      c.beginPath(); c.moveTo(0, 0); c.lineTo(48, 0); c.quadraticCurveTo(36, 80, 44, H); c.lineTo(0, H); c.fill();
      c.beginPath(); c.moveTo(W, 0); c.lineTo(W - 48, 0); c.quadraticCurveTo(W - 36, 80, W - 44, H); c.lineTo(W, H); c.fill();
      c.fillStyle = "#5a1824";
      c.beginPath(); c.moveTo(0, 0); c.lineTo(28, 0); c.quadraticCurveTo(22, 70, 26, H); c.lineTo(0, H); c.fill();
      c.beginPath(); c.moveTo(W, 0); c.lineTo(W - 28, 0); c.quadraticCurveTo(W - 22, 70, W - 26, H); c.lineTo(W, H); c.fill();
      c.fillStyle = "#6a1c28"; c.fillRect(0, 0, W, 14);
      const plats = [[18, 130, 46], [96, 112, 40], [168, 96, 56]];
      plats.forEach(([x, y, w]) => { c.fillStyle = "#c48a4a"; c.fillRect(x, y, w, 10); c.fillStyle = "#d4a060"; c.fillRect(x, y, w, 3); });
      c.fillStyle = "#c48a4a"; c.fillRect(14, 150, W - 28, 14);
      c.fillStyle = "#d4a060"; c.fillRect(14, 150, W - 28, 3);
      const cyc = (t % 3.2) / 3.2;
      for (let i = 0; i < 6; i++) { const x = 66 + i * 5; c.fillStyle = "#e8483a"; c.beginPath(); c.moveTo(x, 150); c.lineTo(x + 2.5, 143); c.lineTo(x + 5, 150); c.fill(); }
      const pop = cyc > 0.6 ? Math.min(1, (cyc - 0.6) * 8) : 0;
      if (pop) { c.fillStyle = "#e8483a"; for (let i = 0; i < 4; i++) { const x = 100 + i * 8; c.beginPath(); c.moveTo(x, 112); c.lineTo(x + 4, 112 - 8 * pop); c.lineTo(x + 8, 112); c.fill(); } }
      let x, y;
      if (cyc < 0.35) { const k = cyc / 0.35; x = 36 + (110 - 36) * k; y = 122 - Math.sin(k * Math.PI) * 38 + (112 - 130) * k; }
      else if (cyc < 0.45) { x = 110; y = 104; }
      else if (cyc < 0.8) { const k = (cyc - 0.45) / 0.35; x = 110 + (190 - 110) * k; y = 104 - Math.sin(k * Math.PI) * 34 + (96 - 112) * k; }
      else { x = 190; y = 88; }
      c.fillStyle = "#efe6d4"; rr(c, x - 6, y - 12, 12, 14, 3);
      c.fillStyle = "#6a5340"; rr(c, x - 6, y - 16, 12, 5, 2);
      c.fillStyle = "#2a241c"; c.fillRect(x - 2.5, y - 8, 1.6, 1.6); c.fillRect(x + 1, y - 8, 1.6, 1.6);
      c.fillStyle = "#f4b6c9"; c.beginPath(); c.arc(122, 100, 3, 0, 7); c.fill();
      c.fillStyle = "#f7efe0"; c.beginPath(); c.arc(128, 98, 2.5, 0, 7); c.fill();
      c.fillStyle = "#7aaf5a"; c.fillRect(124, 102, 2, 8);
      c.fillStyle = "#8a5a3a"; rr(c, 214, 70, 12, 26, 2);
    },
    threadrow(c, t) {
      c.fillStyle = "#f3ebdd"; c.fillRect(0, 0, W, H);
      const fx = 34, fy = 22, fw = 172, fh = 140, u = 22, x0 = fx + 9, yb = fy + fh - 14;
      c.fillStyle = "#8b5a36"; rr(c, fx - 6, fy - 6, fw + 12, fh + 12, 14); c.fillStyle = "#f4ead8"; rr(c, fx, fy, fw, fh, 8);
      c.strokeStyle = "#b07a4a"; c.lineWidth = 3.2; c.lineCap = "round";
      for (let i = 0; i < 7; i++) { const x = x0 + (i + 0.5) * u; c.beginPath(); c.moveTo(x, fy + 16); c.lineTo(x, yb); c.stroke(); }
      c.fillStyle = "#8b5a36"; c.fillRect(fx, yb, fw, 8);
      const seq = [1, 2, 2, 3, 4, 3, 3, 4, 6, 4, 4]; // persimmon wins on the rising diagonal
      const cyc = t % 8, n = Math.min(seq.length, Math.floor(cyc / 0.5)), k = (cyc / 0.5) % 1, hgt = [0, 0, 0, 0, 0, 0, 0];
      const bead = (col, row, y, a) => { const x = x0 + (col + 0.5) * u, yy = y === undefined ? yb - 9 - row * 17 : y;
        if (a) { const g = c.createRadialGradient(x - 2, yy - 2, 1, x, yy, 8); g.addColorStop(0, "#f08a5a"); g.addColorStop(0.55, "#e15a32"); g.addColorStop(1, "#b83c1c"); c.fillStyle = g; c.beginPath(); c.arc(x, yy, 8, 0, 7); c.fill(); c.fillStyle = "#7a2a14"; c.beginPath(); c.arc(x, yy, 2.2, 0, 7); c.fill(); }
        else { const g = c.createRadialGradient(x - 2, yy - 2, 1, x, yy, 9); g.addColorStop(0, "#4d6fd0"); g.addColorStop(0.55, "#2a4cb3"); g.addColorStop(1, "#1a2f7a"); c.fillStyle = g; c.beginPath(); for (let j = 0; j < 6; j++) { const an = j * Math.PI / 3; c.lineTo(x + Math.cos(an) * 9, yy + Math.sin(an) * 7.5); } c.fill(); }
        c.fillStyle = "rgba(255,255,255,.4)"; c.beginPath(); c.arc(x - 2.5, yy - 3, 2.2, 0, 7); c.fill(); };
      for (let i = 0; i < n; i++) { bead(seq[i], hgt[seq[i]], undefined, i % 2 === 0); hgt[seq[i]]++; }
      if (n < seq.length) { const col = seq[n], ty = yb - 9 - hgt[col] * 17; bead(col, 0, fy + 12 + (ty - fy - 12) * Math.min(1, k * k * 1.6), n % 2 === 0); }
      else { const p = Math.min(1, (cyc - seq.length * 0.5) / 0.6), a = [x0 + 1.5 * u - 8, yb - 9 + 8], z = [x0 + 4.5 * u + 8, yb - 9 - 3 * 17 - 8];
        c.lineCap = "round"; c.strokeStyle = "#f7f0e0"; c.lineWidth = 5; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[0] + (z[0] - a[0]) * p, a[1] + (z[1] - a[1]) * p); c.stroke();
        c.strokeStyle = "#1a1714"; c.lineWidth = 2.2; c.stroke(); }
    },
    handhoard(c, t) {
      c.fillStyle = "#aadada"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#9fd3cc"; rr(c, 10, 28, 220, 124, 18); c.fillStyle = "#e7ad74"; rr(c, 13, 31, 214, 118, 16);
      const cx = (i) => 48 + i * 29, yt = 74, yb = 108, pr = 12.5, PEB = ["#f4b6c9", "#8ed8cf", "#f5de8a", "#c3a9ee", "#f7b497"];
      c.fillStyle = "#cf8550"; rr(c, 20, 40, 18, 100, 9); rr(c, 202, 40, 18, 100, 9);
      for (let i = 0; i < 6; i++) { c.fillStyle = "#cf8550"; c.beginPath(); c.arc(cx(i), yt, pr, 0, 7); c.fill(); c.beginPath(); c.arc(cx(i), yb, pr, 0, 7); c.fill(); }
      const seed = (x, y, k) => { c.fillStyle = PEB[Math.abs(Math.round(x * 7 + y * 3 + k)) % 5]; c.beginPath(); c.ellipse(x, y, 4.4, 3.3, k, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.arc(x - 1.3, y - 1.1, 1.2, 0, 7); c.fill(); };
      const heap = (x, y, n) => { for (let k = 0; k < n; k++) { const a = k * 2.4, r = k ? 6.2 : 0; seed(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, k); } };
      const cyc = t % 6, step = 0.45, go = cyc >= 1.2, sown = go ? Math.min(4, Math.floor((cyc - 1.2) / step)) : 0, k = Math.min(1, ((cyc - 1.2) / step) % 1);
      const tx = [cx(3), cx(4), cx(5), 211], ty = [yb, yb, yb, 100];
      for (let i = 0; i < 6; i++) { heap(cx(i), yt, 4); if (!(i === 2 && go)) heap(cx(i), yb, i === 3 || i === 4 || i === 5 ? 4 + (sown > i - 3 ? 1 : 0) : 4); }
      heap(29, 90, 0); heap(211, 90, 0); for (let j = 0; j < Math.max(0, sown - 3); j++) seed(211 + (j % 2) * 2 - 1, 92 + j * 0, j);
      if (go && sown < 4) { const x = cx(2) + (tx[sown] - cx(2)) * k, y = yb + (ty[sown] - yb) * k - Math.sin(k * Math.PI) * 16; seed(x, y, k * 3); }
      if (cyc > 3.1 && cyc < 5) { c.strokeStyle = "rgba(255,248,220," + (0.9 - (cyc - 3.1) * 0.45) + ")"; c.lineWidth = 3; c.beginPath(); c.arc(211, 90, 8 + (cyc - 3.1) * 7, 0, 7); c.stroke(); }
    },
    pegpatch(c, t) {
      c.fillStyle = "#e6f0b8"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#cf8550"; rr(c, 24, 8, 192, 164, 16); c.fillStyle = "#fbf1da"; rr(c, 29, 13, 182, 154, 12);
      const N = 4, S = 36, X0 = 48, Y0 = 32, px = (i) => X0 + i * S, py = (j) => Y0 + j * S;
      const seq = [[0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0], [2, 1, 1], [1, 1, 1], [3, 2, 0], [1, 2, 1]];
      const cyc = t % 6, n = Math.min(seq.length, Math.floor(cyc / 0.55)), claim = cyc > 2.4 && cyc < 4.4 ? (cyc - 2.4) / 2 : -1;
      c.fillStyle = "#dcc9a0"; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) rr(c, px(i) + 5, py(j) + 5, S - 10, S - 10, 6);
      if (claim >= 0) { c.fillStyle = "#8fd3ee"; rr(c, px(0) + 3, py(0) + 3, S - 6, S - 6, 6); c.fillStyle = "#1c5b78"; c.beginPath(); c.arc(px(0) + S / 2, py(0) + S / 2, 5 + claim * 3, 0, 7); c.fill(); }
      c.strokeStyle = "#a8643a"; c.lineWidth = 5; c.lineCap = "round";
      const fixed = [[0, 0, 0], [0, 0, 1], [0, 1, 0], [1, 0, 1]];
      for (const [i, j, v] of fixed.concat(seq.slice(0, n).map(([i, j, v]) => [i + 1, j + 1, v]).filter(([i, j]) => i < N && j < N))) { c.beginPath(); c.moveTo(px(i), py(j)); c.lineTo(v ? px(i) : px(i + 1), v ? py(j + 1) : py(j)); c.stroke(); }
      c.fillStyle = "#cf8550"; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { c.beginPath(); c.arc(px(i), py(j), 4.2, 0, 7); c.fill(); }
      c.fillStyle = "#e07a2a"; c.beginPath(); c.arc(px(1) + S / 2, py(2) + S / 2, 0.01 + (cyc > 4.5 ? 6 : 0), 0, 7); c.fill();
    },
    dabfolio(c, t) { // code-drawn teaser: pastel stamps reveal a heart in a sunlit cream sketchbook beside a baby hedgehog (no art yet)
      c.save();
      const bg = c.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#fff8e6"); bg.addColorStop(1, "#fdebc4");
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.fillStyle = "rgba(255,255,255,.4)";
      c.beginPath(); c.moveTo(150, 0); c.lineTo(190, 0); c.lineTo(92, H); c.lineTo(48, H); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(207, 0); c.lineTo(227, 0); c.lineTo(132, H); c.lineTo(110, H); c.closePath(); c.fill();
      const circle = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
      const oval = (x, y, rx, ry, color, rot = 0) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
      // morning sun
      c.strokeStyle = "#efc66f"; c.lineWidth = 2; c.lineCap = "round";
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + t * 0.08;
        c.beginPath(); c.moveTo(211 + Math.cos(a) * 17, 30 + Math.sin(a) * 17); c.lineTo(211 + Math.cos(a) * 22, 30 + Math.sin(a) * 22); c.stroke();
      }
      circle(211, 30, 13, "#f6d37f");
      // cream spiral sketchbook
      c.fillStyle = "#f3a99b"; rr(c, 137, 7, 13, 14, 3);
      c.fillStyle = "#a8d5bf"; rr(c, 153, 7, 13, 14, 3);
      c.fillStyle = "rgba(120,85,40,.14)"; rr(c, 13, 15, 161, 158, 12);
      c.fillStyle = "#e8c89f"; rr(c, 11, 11, 161, 158, 12);
      c.fillStyle = "#fff9f0"; rr(c, 20, 15, 148, 149, 8);
      for (let y = 27; y <= 153; y += 21) {
        circle(23, y, 2.5, "#d8c3a5");
        c.strokeStyle = "#a98b70"; c.lineWidth = 3;
        c.beginPath(); c.moveTo(9, y); c.lineTo(23, y); c.stroke();
      }
      const pic = ["01010", "11111", "11111", "01110", "00100"];
      const clues = (a) => {
        const out = []; let n = 0;
        for (const v of a) { if (v === "1") n++; else if (n) { out.push(n); n = 0; } }
        if (n) out.push(n);
        return out.length ? out.join(" ") : "0";
      };
      const N = 5, S = 22, X0 = 52, Y0 = 43;
      const all = [];
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (pic[j][i] === "1") all.push([i, j]);
      const initial = 5, step = 0.3, start = 0.6;
      const cyc = t % 7;
      const doneAt = start + (all.length - initial) * step;
      const timeOf = (i, j) => {
        const k = all.findIndex((q) => q[0] === i && q[1] === j);
        return k < 0 ? Infinity : k < initial ? -1 : start + (k - initial) * step;
      };
      const filled = (i, j) => cyc >= timeOf(i, j);
      c.save();
      c.globalAlpha = cyc < 6.55 ? 1 : Math.max(0, (7 - cyc) / 0.45);
      c.textAlign = "center"; c.textBaseline = "middle"; c.font = "bold 10px sans-serif";
      for (let j = 0; j < N; j++) {
        const done = pic[j].split("").every((v, i) => v !== "1" || filled(i, j));
        c.fillStyle = done ? "#6c7285" : "#242b42";
        c.fillText(clues(pic[j].split("")).replaceAll(" ", "  "), X0 - 13, Y0 + j * S + S / 2 + 0.5);
      }
      for (let i = 0; i < N; i++) {
        const col = pic.map((row) => row[i]);
        const done = col.every((v, j) => v !== "1" || filled(i, j));
        c.fillStyle = done ? "#6c7285" : "#242b42";
        const list = clues(col).split(" ");
        list.forEach((v, k) => c.fillText(v, X0 + i * S + S / 2, Y0 - 7 - (list.length - 1 - k) * 10));
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = X0 + i * S, y = Y0 + j * S;
        c.fillStyle = (i + j) % 2 ? "#f4ebdc" : "#f8f0e3"; c.fillRect(x, y, S - 1, S - 1);
        if (filled(i, j)) {
          const age = cyc - timeOf(i, j), q = Math.min(1, age / 0.2);
          const size = (S - 3) * (1.25 - 0.25 * q);
          c.fillStyle = "#6a5c9e";
          rr(c, x + (S - 1 - size) / 2, y + (S - 1 - size) / 2 + 1, size, size, 4);
          c.fillStyle = j < 2 ? "#e98f91" : j < 3 ? "#e7a078" : "#7b6dad";
          rr(c, x + (S - 1 - size) / 2, y + (S - 1 - size) / 2 - 1, size, size - 1, 4);
          c.fillStyle = "rgba(255,255,255,.32)"; rr(c, x + 4, y + 3, S - 11, 2.5, 1);
        } else if (pic[j][i] === "0") {
          c.strokeStyle = "#a39a8c"; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(x + 8, y + 8); c.lineTo(x + 13, y + 13); c.moveTo(x + 13, y + 8); c.lineTo(x + 8, y + 13); c.stroke();
        }
      }
      // wooden rubber stamp moves between cells
      if (cyc >= start - 0.35 && cyc < doneAt) {
        const k = Math.max(0, Math.min(all.length - initial - 1, Math.floor((cyc - start) / step) + 1));
        const cell = all[initial + k];
        const next = start + k * step;
        const dist = Math.min(1, Math.max(0, (next - cyc) / step));
        const sx = X0 + cell[0] * S + S / 2;
        const sy = Y0 + cell[1] * S + S / 2 + 7 - Math.sin(dist * Math.PI) * 14 - 3;
        c.fillStyle = "#d9ad7b"; rr(c, sx - 3.5, sy - 23, 7, 17, 3);
        circle(sx, sy - 23, 6.5, "#e8c49a");
        c.fillStyle = "#c99c6a"; rr(c, sx - 10, sy - 10, 20, 6, 2);
        c.fillStyle = "#6a5c9e"; rr(c, sx - 9, sy - 5, 18, 5, 1.5);
      }
      c.restore();
      // baby hedgehog with a mint beret
      const happy = cyc >= doneAt && cyc < 6.55;
      const hop = happy ? Math.abs(Math.sin((cyc - doneAt) * 5)) * 6 : 0;
      oval(205, 163, 24, 4, "rgba(120,85,40,.14)");
      c.save(); c.translate(205, 132 - hop);
      c.fillStyle = "#b9845d"; c.beginPath();
      for (let k = 0; k <= 24; k++) {
        const a = -Math.PI + k * Math.PI / 12;
        const r = k % 2 ? 23 : 28;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.96);
      }
      c.closePath(); c.fill();
      oval(-12, 26, 8, 4.5, "#946448"); oval(12, 26, 8, 4.5, "#946448");
      oval(0, 7, 20, 21, "#fff0d4");
      circle(-15, -10, 5, "#ffe3bc"); circle(15, -10, 5, "#ffe3bc");
      oval(-1, -22, 16, 6.5, "#a3d3ba", -0.12);
      circle(-1, -29, 2, "#8cc3aa");
      const blink = !happy && (t % 3.7) < 0.13;
      for (const x of [-7, 7]) {
        if (happy || blink) {
          c.strokeStyle = "#4d382c"; c.lineWidth = 1.7; c.beginPath();
          if (happy) c.arc(x, 1, 2.8, Math.PI, 0); else { c.moveTo(x - 2.5, 0); c.lineTo(x + 2.5, 0); }
          c.stroke();
        } else {
          circle(x, 0, 2.5, "#443025"); circle(x - 0.7, -0.8, 0.8, "#ffffff");
        }
      }
      oval(-12, 7, 4, 2.5, "#f3b5a7"); oval(12, 7, 4, 2.5, "#f3b5a7");
      oval(0, 5, 3, 2.2, "#5b4032");
      c.strokeStyle = "#6b4b38"; c.lineWidth = 1.2; c.beginPath(); c.arc(0, 7, 3.2, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
      // little stamp held by the hedgehog
      c.save(); c.translate(happy ? 19 : 0, happy ? -5 : 23); c.rotate(happy ? 0.25 : 0);
      c.fillStyle = "#d6aa79"; rr(c, -2, -7, 4, 8, 2);
      circle(0, -7, 3.5, "#dfb88c");
      c.fillStyle = "#b48d65"; rr(c, -6, 0, 12, 3, 1);
      c.fillStyle = "#7b6dad"; rr(c, -6, 3, 12, 2.5, 1);
      c.restore();
      oval(happy ? -22 : -8, happy ? -3 : 23, 4.5, 3.8, "#ffe3bc");
      oval(happy ? 23 : 8, happy ? 3 : 23, 4.5, 3.8, "#ffe3bc");
      c.restore();
      // tiny stars
      for (const [x, y, r] of [[185, 72, 4], [229, 82, 5], [184, 158, 3]]) {
        const z = r * (happy ? 1.1 : 0.75) * (0.9 + 0.1 * Math.sin(t * 3 + x));
        c.fillStyle = happy ? "#e9b84f" : "#efcf8d";
        c.beginPath(); c.moveTo(x, y - z); c.quadraticCurveTo(x, y, x + z, y); c.quadraticCurveTo(x, y, x, y + z);
        c.quadraticCurveTo(x, y, x - z, y); c.quadraticCurveTo(x, y, x, y - z); c.fill();
      }
      c.restore();
    },
  };
  const live = new Set();
  function cartridge(g) {
    const draw = DRAW[g.id];
    let screen;
    if (draw) {
      screen = el("canvas", { width: W * 2, height: H * 2, role: "img", "aria-label": loc(g.name) });
      const c = screen.getContext("2d"); c.scale(2, 2);
      const item = { c, draw, seen: false }; screen._item = item;
      draw(c, 1.3);
      if (!reduce && "IntersectionObserver" in window) io.observe(screen);
    } else if (g.thumbnail) {
      screen = el("img", { src: g.thumbnail, alt: loc(g.name), loading: "lazy" });
    } else { // no art yet and no code drawing: plain tinted screen, never a broken image
      screen = el("div", { class: "cart-ph", role: "img", "aria-label": loc(g.name), style: { background: tone(g) } });
    }
    return el("div", { class: "cart", style: { "--dot": dot(g) } }, [screen, el("div", { class: "cart-lbl" }, [el("span", { text: no(g) }), el("i")])]);
  }
  const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? live.add(e.target._item) : live.delete(e.target._item))), { rootMargin: "40px" }) : null;
  let last = 0;
  function tick(now) {
    if (now - last > 33) { last = now; const t = now / 1000; live.forEach((it) => it.draw(it.c, t)); }
    requestAnimationFrame(tick);
  }
  if (!reduce) requestAnimationFrame(tick);

  /* ---------- render ---------- */
  function hero(g) {
    const box = document.getElementById("hero");
    box.replaceChildren(); if (!g) return;
    box.style.setProperty("--tone", tone(g));
    const d = dateOf(g);
    box.append(
      el("span", { class: "hero-big", "aria-hidden": "true", text: String(g._no).padStart(2, "0") }),
      el("div", { class: "hero-txt" }, [
        el("span", { class: "hero-flag" }, [el("i", { text: T[S.lang].newStamp }), T[S.lang].newest]),
        el("span", { class: "hero-no", text: `${no(g)}${d ? " · " + T[S.lang].released(T[S.lang].longDate(d)) : ""}` }),
        el("h2", { text: loc(g.name) }),
        el("p", { text: loc(g.shortDescription) }),
        el("div", { class: "hero-tags" }, tagsOf(g).map((x) => el("span", { class: "tag", text: x }))),
        el("div", { class: "hero-cta" }, [el("a", { class: "btn-ink", href: g.url }, [playIcon(), T[S.lang].play]), el("small", { text: T[S.lang].noSign })]),
      ]),
      el("a", { class: "hero-art", href: g.url, "aria-label": loc(g.name) }, [cartridge(g)])
    );
  }
  function card(g, isNew) {
    const d = dateOf(g), ok = playable(g);
    const body = [
      !ok ? el("span", { class: "stamp stamp-soon", text: T[S.lang].soon }) : isNew ? el("span", { class: "stamp", text: T[S.lang].newStamp }) : null,
      el("div", { class: "card-tile" }, [cartridge(g)]),
      el("div", { class: "card-body" }, [
        el("div", { class: "card-title" }, [el("h3", { text: loc(g.name) }), el("span", { text: d ? T[S.lang].date(d) : "" })]),
        el("p", { class: "card-desc", text: loc(g.shortDescription) }),
        el("div", { class: "card-foot" }, [el("div", { class: "tags" }, tagsOf(g).map((x) => el("span", { class: "tag", text: x }))), ok ? el("span", { class: "go", "aria-hidden": "true" }, [arrow()]) : el("span", { class: "soon-pill", text: T[S.lang].soon })]),
      ]),
    ];
    // coming-soon games are a plain, non-clickable card (no link)
    return ok ? el("a", { class: "card", href: g.url, style: { "--tone": tone(g) } }, body)
      : el("div", { class: "card is-soon", "aria-disabled": "true", style: { "--tone": tone(g) } }, body);
  }
  function isRecent(g) { const d = dateOf(g); return d && Date.now() - d.getTime() < 7 * 864e5; }
  function grid() {
    const chrono = chronological(), top = newest();
    const liveAll = chrono.filter(playable).reverse();
    const soonAll = chrono.filter((g) => !playable(g)).reverse(); // coming-soon cards lead the "all" list
    const all = soonAll.concat(liveAll);
    const recent = liveAll.filter(isRecent);
    const chips = document.getElementById("chips");
    chips.replaceChildren(...[["all", T[S.lang].all, all.length], ["recent", T[S.lang].recent, recent.length]].map(([k, label, n]) =>
      el("button", { class: "chip", type: "button", role: "tab", "aria-selected": String(S.filter === k), "data-filter": k }, [label, el("span", { text: String(n) })])));
    const list = S.filter === "recent" ? recent : all;
    const box = document.getElementById("grid");
    live.clear();
    box.replaceChildren(...(list.length ? list.map((g) => card(g, top && g.id === top.id)) : [el("p", { class: "empty", text: T[S.lang].empty })]));
  }
  function releaseLog() {
    const all = chronological().filter(playable).reverse(), top = newest();
    document.getElementById("release-log").replaceChildren(...all.map((g) => {
      const d = dateOf(g);
      return el("li", {}, [el("a", { href: g.url }, [
        el("span", { class: "log-date", text: d ? T[S.lang].date(d) : "—" }),
        el("span", { class: "log-name" }, [loc(g.name), top && g.id === top.id ? el("i", { class: "log-new", text: "NEW" }) : null, el("small", { text: tagsOf(g).join(" · ") })]),
        el("span", { class: "log-sw", style: { "--tone": tone(g) }, text: String(g._no).padStart(2, "0") }),
      ])]);
    }));
  }
  function dock(g) {
    const d = document.getElementById("dock"), q = document.getElementById("quick-play");
    if (!g) return;
    q.href = g.url;
    d.href = g.url; d.hidden = false; d.style.setProperty("--tone", tone(g));
    d.replaceChildren(el("span", { class: "dock-sw", text: String(g._no).padStart(2, "0") }), el("span", { class: "dock-t" }, [el("small", { text: T[S.lang].dockK }), el("b", { text: loc(g.name) })]), el("span", { class: "dock-go", text: T[S.lang].dockGo }));
  }
  function render() {
    const html = document.documentElement; html.lang = S.lang; html.setAttribute("data-lang", S.lang);
    document.title = T[S.lang].title;
    const setMeta = (sel, v) => { const n = document.querySelector(sel); if (n) n.setAttribute("content", v); };
    setMeta('meta[name="description"]', T[S.lang].desc); setMeta('meta[property="og:title"]', T[S.lang].title); setMeta('meta[property="og:description"]', T[S.lang].desc);
    setMeta('meta[name="twitter:title"]', T[S.lang].title); setMeta('meta[name="twitter:description"]', T[S.lang].desc); setMeta('meta[property="og:locale"]', S.lang === "ko" ? "ko_KR" : "en_US");
    document.querySelectorAll("[data-set-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setLang === S.lang)));
    live.clear();
    const g = newest(), lv = chronological().filter(playable);
    hero(g); grid(); releaseLog(); dock(g);
    if (S.ready) {
      document.querySelectorAll("[data-count]").forEach((n) => (n.textContent = String(lv.length)));
      document.querySelectorAll("[data-names]").forEach((n) => (n.textContent = lv.map((x) => loc(x.name)).join(", ")));
      html.setAttribute("data-games-ready", "");
    }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-set-lang]");
    if (b) { S.lang = b.dataset.setLang; try { localStorage.setItem(LANG_KEY, S.lang); } catch (x) {} render(); }
    const f = e.target.closest && e.target.closest("[data-filter]");
    if (f) { S.filter = f.dataset.filter; grid(); }
  });
  // mobile dock appears once the hero has scrolled away
  window.addEventListener("scroll", () => { const d = document.getElementById("dock"), h = document.getElementById("hero"); if (d && h) d.classList.toggle("on", h.getBoundingClientRect().bottom < 0); }, { passive: true });
  async function init() {
    render();
    try {
      const r = await fetch("games.json", { cache: "no-cache" });
      if (!r.ok) throw new Error("games.json " + r.status);
      const d = await r.json();
      S.games = (Array.isArray(d) ? d : d.games || []).filter((g) => g && g.id);
      S.ready = true;
      render();
    } catch (err) { console.error(err); document.getElementById("games-error").hidden = false; }
  }
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", init) : init();
})();
