import { useState, useEffect, useRef, useCallback } from "react";
import * as THREE from "three";

const LEVELS = [
  { id: 0, name: "RGB",       color: "#ff4466", hex: 0xff4466, px: -3.5, pz:  0.5 },
  { id: 1, name: "FILTER",    color: "#44aaff", hex: 0x44aaff, px: -1.5, pz: -1.5 },
  { id: 2, name: "EDGES",     color: "#ffdd00", hex: 0xffdd00, px:  0.5, pz:  0.5 },
  { id: 3, name: "SEGMENT",   color: "#33ff88", hex: 0x33ff88, px:  2.5, pz: -1.5 },
  { id: 4, name: "CLASSIFY",  color: "#ff8833", hex: 0xff8833, px:  4.5, pz:  0.5 },
];

const MINU_COLORS = [null, "#7755ff", "#eeeeff", "#88ffaa", "#aa66ff"];
const MINU_GRID = [
  [0,0,1,1,1,1,0,0],
  [0,1,2,2,2,2,1,0],
  [0,1,2,3,3,2,1,0],
  [0,1,2,2,2,2,1,0],
  [0,0,1,4,4,1,0,0],
  [0,1,1,4,4,1,1,0],
  [0,1,0,0,0,0,1,0],
  [0,1,0,0,0,0,1,0],
];

function MinuSprite({ size = 40 }) {
  const cell = Math.floor(size / 8);
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(8, ${cell}px)`, gap: 0 }}>
      {MINU_GRID.flat().map((v, i) => (
        <div key={i} style={{ width: cell, height: cell, background: MINU_COLORS[v] || "transparent" }} />
      ))}
    </div>
  );
}

function GlassesHUD({ done }) {
  return (
    <div style={{ position: "absolute", bottom: 16, left: "50%", transform: "translateX(-50%)", display: "flex", gap: 4, background: "rgba(0,0,0,0.7)", padding: "8px 12px", borderRadius: 8, border: "1px solid #333" }}>
      {LEVELS.map(l => (
        <div key={l.id} style={{ width: 44, height: 20, borderRadius: 4, background: done.has(l.id) ? l.color : "#222", border: `1px solid ${l.color}`, transition: "background 0.4s" }} />
      ))}
    </div>
  );
}

function Intro({ onStart }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 120);
    return () => clearInterval(id);
  }, []);
  const stars = useRef(Array.from({ length: 60 }, () => ({
    x: Math.random() * 100, y: Math.random() * 100, s: Math.random() * 3 + 1
  }))).current;
  return (
    <div style={{ width: "100%", height: "100%", background: "#05050f", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden", fontFamily: "'Press Start 2P', monospace" }}>
      {stars.map((s, i) => (
        <div key={i} style={{ position: "absolute", left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, background: tick % 8 < 4 ? "#fff" : "#aaa", borderRadius: "50%" }} />
      ))}
      <div style={{ marginBottom: 24, animation: "float 2s ease-in-out infinite" }}>
        <MinuSprite size={80} />
      </div>
      <div style={{ color: "#aa66ff", fontSize: 18, marginBottom: 8, letterSpacing: 2 }}>MAGIC GLASSES</div>
      <div style={{ color: "#7755ff", fontSize: 12, marginBottom: 40, letterSpacing: 1 }}>FOR MINU</div>
      <button
        onClick={onStart}
        style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 11, padding: "12px 24px", background: tick % 12 < 6 ? "#7755ff" : "#aa66ff", border: "none", color: "#fff", cursor: "pointer", letterSpacing: 1 }}
      >
        START
      </button>
      <style>{`@keyframes float { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-12px)} }`}</style>
    </div>
  );
}

function World({ done, onSelectLevel }) {
  const mountRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const nodesRef = useRef([]);
  const rafRef = useRef(null);
  const doneRef = useRef(done);
  const labelCanvasRef = useRef(null);
  const hoverRef = useRef(-1);

  useEffect(() => { doneRef.current = done; }, [done]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05050f);
    sceneRef.current = scene;

    const w = el.clientWidth, h = el.clientHeight;
    const camera = new THREE.PerspectiveCamera(55, w / h, 0.1, 100);
    camera.position.set(0.5, 7, 8);
    camera.lookAt(0.5, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setSize(Math.floor(w / 4), Math.floor(h / 4), false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.imageRendering = "pixelated";
    el.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const lc = document.createElement("canvas");
    lc.style.position = "absolute";
    lc.style.top = "0"; lc.style.left = "0";
    lc.style.width = "100%"; lc.style.height = "100%";
    lc.style.pointerEvents = "none";
    el.appendChild(lc);
    labelCanvasRef.current = lc;

    // Grid
    const grid = new THREE.GridHelper(16, 16, 0x222244, 0x111133);
    scene.add(grid);

    // Stars
    const sg = new THREE.BufferGeometry();
    const sp = new Float32Array(280 * 3);
    for (let i = 0; i < 280; i++) {
      sp[i * 3] = (Math.random() - 0.5) * 30;
      sp[i * 3 + 1] = Math.random() * 12 + 2;
      sp[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.12 })));

    // Path
    const pts = LEVELS.map(l => new THREE.Vector3(l.px, 0.05, l.pz));
    pts.push(new THREE.Vector3(6.5, 0.05, 0.5));
    const pathGeo = new THREE.BufferGeometry().setFromPoints(pts);
    scene.add(new THREE.Line(pathGeo, new THREE.LineBasicMaterial({ color: 0x443366 })));

    // Level nodes
    const nodes = [];
    for (const lvl of LEVELS) {
      const geo = new THREE.BoxGeometry(0.7, 0.7, 0.7);
      const mat = new THREE.MeshBasicMaterial({ color: lvl.hex });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(lvl.px, 0.5, lvl.pz);
      mesh.userData = { id: lvl.id };
      scene.add(mesh);
      nodes.push(mesh);
    }
    nodesRef.current = nodes;

    // Spaceship
    const shipGeo = new THREE.CylinderGeometry(0.3, 0.5, 0.8, 6);
    const ship = new THREE.Mesh(shipGeo, new THREE.MeshBasicMaterial({ color: 0x8866ff }));
    ship.position.set(6.5, 0.8, 0.5);
    scene.add(ship);
    const domeGeo = new THREE.SphereGeometry(0.3, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    const dome = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ color: 0xaaffdd, wireframe: true }));
    dome.position.set(6.5, 1.2, 0.5);
    scene.add(dome);

    let t = 0;
    const tmpV = new THREE.Vector3();

    function syncSizes() {
      const nw = el.clientWidth, nh = el.clientHeight;
      if (!nw || !nh) return;
      const rw = Math.floor(nw / 4), rh = Math.floor(nh / 4);
      renderer.setSize(rw, rh, false);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      lc.width = nw; lc.height = nh;
    }

    function drawLabels() {
      const ctx = lc.getContext("2d");
      ctx.clearRect(0, 0, lc.width, lc.height);
      for (const mesh of nodesRef.current) {
        const lvl = LEVELS[mesh.userData.id];
        tmpV.copy(mesh.position);
        tmpV.project(camera);
        const sx = (tmpV.x * 0.5 + 0.5) * lc.width;
        const sy = (-tmpV.y * 0.5 + 0.5) * lc.height;
        const isDone = doneRef.current.has(lvl.id);
        ctx.font = "bold 9px 'Press Start 2P', monospace";
        ctx.fillStyle = isDone ? "#ffffff" : lvl.color;
        ctx.textAlign = "center";
        ctx.fillText(lvl.name, sx, sy - 28);
        if (isDone) {
          ctx.fillStyle = "#33ff88";
          ctx.fillText("✓", sx, sy - 16);
        }
        if (hoverRef.current === lvl.id) {
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.strokeRect(sx - 20, sy - 42, 40, 12);
        }
      }
    }

    function animate() {
      rafRef.current = requestAnimationFrame(animate);
      t += 0.02;
      syncSizes();
      for (const mesh of nodesRef.current) {
        const isDone = doneRef.current.has(mesh.userData.id);
        mesh.rotation.y = t * (hoverRef.current === mesh.userData.id ? 3 : 1);
        mesh.position.y = 0.5 + Math.sin(t + mesh.userData.id) * 0.1;
        mesh.scale.setScalar(isDone ? 1.0 : (hoverRef.current === mesh.userData.id ? 1.15 : 0.9));
      }
      ship.position.y = 0.8 + Math.sin(t * 0.7) * 0.15;
      dome.position.y = ship.position.y + 0.4;
      renderer.render(scene, camera);
      drawLabels();
    }
    animate();

    function getRayHit(e) {
      const rect = el.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const ray = new THREE.Raycaster();
      ray.setFromCamera({ x, y }, camera);
      const hits = ray.intersectObjects(nodesRef.current);
      return hits.length ? hits[0].object.userData.id : -1;
    }

    function onClick(e) {
      const id = getRayHit(e);
      if (id >= 0) onSelectLevel(id);
    }
    function onMove(e) {
      hoverRef.current = getRayHit(e);
      el.style.cursor = hoverRef.current >= 0 ? "pointer" : "default";
    }

    el.addEventListener("click", onClick);
    el.addEventListener("mousemove", onMove);

    return () => {
      cancelAnimationFrame(rafRef.current);
      el.removeEventListener("click", onClick);
      el.removeEventListener("mousemove", onMove);
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
      if (el.contains(lc)) el.removeChild(lc);
    };
  }, []);

  return (
    <div ref={mountRef} style={{ width: "100%", height: "100%", position: "relative", background: "#05050f" }}>
      <div style={{ position: "absolute", top: 12, left: "50%", transform: "translateX(-50%)", fontFamily: "'Press Start 2P', monospace", fontSize: 9, color: "#7755ff", letterSpacing: 1 }}>
        CLICK A NODE TO BEGIN
      </div>
    </div>
  );
}

const LEVEL_TEXTS = [
  ["Minu sees only numbers.", "Help her see COLOUR!", "Pixels are just RGB values.", "Mix red, green and blue."],
  ["Images have noise—extra pixels.", "We can CLEAN them!", "Average nearby pixel values.", "Apply a mean filter."],
  ["Edges show where things end.", "Sharp changes = boundaries!", "Find high value differences.", "Mark the edge cells."],
  ["Different regions, different things.", "Help Minu label them!", "Click a region to select it.", "Assign each region a label."],
  ["Animals or Machines?", "Help Minu sort them!", "Click an item, click its bin.", "Classify all four objects."],
];

function LevelAnim({ id }) {
  const [t, setT] = useState(0);
  useEffect(() => { const i = setInterval(() => setT(x => x + 1), 80); return () => clearInterval(i); }, []);
  if (id === 0) {
    const r = Math.round(128 + 100 * Math.sin(t * 0.07));
    const g = Math.round(128 + 100 * Math.sin(t * 0.05 + 2));
    const b = Math.round(128 + 100 * Math.sin(t * 0.09 + 4));
    return (
      <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center" }}>
        {[["R", r, "#ff2244"], ["G", g, "#22ff66"], ["B", b, "#2244ff"]].map(([l, v, c]) => (
          <div key={l} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
            <div style={{ width: 32, height: `${v * 0.4 + 20}px`, background: c, minHeight: 20 }} />
            <span style={{ color: c, fontSize: 8, fontFamily: "'Press Start 2P', monospace" }}>{l}</span>
          </div>
        ))}
        <div style={{ width: 40, height: 40, background: `rgb(${r},${g},${b})`, border: "2px solid #444" }} />
      </div>
    );
  }
  if (id === 1) {
    const grid = Array.from({ length: 25 }, (_, i) => {
      const base = i === 7 || i === 12 || i === 17 ? 40 : 200;
      return Math.max(0, Math.min(255, base + (t % 4 === 0 ? 0 : Math.round(Math.sin(i + t * 0.3) * 60))));
    });
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 24px)", gap: 2 }}>
        {grid.map((v, i) => <div key={i} style={{ width: 24, height: 24, background: `rgb(${v},${v},${v})`, fontSize: 7, display: "flex", alignItems: "center", justifyContent: "center", color: v > 128 ? "#000" : "#fff", fontFamily: "monospace" }}>{v}</div>)}
      </div>
    );
  }
  if (id === 2) {
    const flash = (t % 20) < 3;
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 22px)", gap: 2 }}>
        {Array.from({ length: 30 }, (_, i) => {
          const col = i % 6;
          const isEdge = col === 2;
          const v = col < 3 ? 200 : 50;
          return <div key={i} style={{ width: 22, height: 22, background: isEdge && flash ? "#ffdd00" : `rgb(${v},${v},${v})` }} />;
        })}
      </div>
    );
  }
  if (id === 3) {
    const REGIONS = [[0,0,0,1,1,1],[0,0,0,1,1,1],[0,0,0,2,2,2],[3,3,3,2,2,2],[3,3,3,2,2,2],[3,3,3,0,0,0]];
    const RCOL = ["#333", "#ff4466", "#44aaff", "#33ff88"];
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 20px)", gap: 1 }}>
        {REGIONS.flat().map((v, i) => <div key={i} style={{ width: 20, height: 20, background: RCOL[v] }} />)}
      </div>
    );
  }
  if (id === 4) {
    const ITEMS = ["🐱","🚗","🐟","🚌"];
    const idx = Math.floor(t / 20) % ITEMS.length;
    return (
      <div style={{ display: "flex", gap: 12, alignItems: "center", justifyContent: "center" }}>
        {ITEMS.map((it, i) => (
          <div key={i} style={{ fontSize: 28, filter: i === idx ? "none" : "grayscale(0.7)", transform: i === idx ? "scale(1.3)" : "scale(1)", transition: "all 0.3s" }}>{it}</div>
        ))}
      </div>
    );
  }
  return null;
}

function Video({ levelId, onPlay }) {
  const [line, setLine] = useState(0);
  const [chars, setChars] = useState(0);
  const texts = LEVEL_TEXTS[levelId];
  const lvl = LEVELS[levelId];
  useEffect(() => { setLine(0); setChars(0); }, [levelId]);
  useEffect(() => {
    if (chars < texts[line].length) {
      const id = setTimeout(() => setChars(c => c + 1), 40);
      return () => clearTimeout(id);
    } else if (line < texts.length - 1) {
      const id = setTimeout(() => { setLine(l => l + 1); setChars(0); }, 600);
      return () => clearTimeout(id);
    }
  }, [chars, line, texts]);

  return (
    <div style={{ width: "100%", height: "100%", background: "#05050f", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "'Press Start 2P', monospace", padding: 20, boxSizing: "border-box" }}>
      <div style={{ fontSize: 12, color: lvl.color, marginBottom: 24, letterSpacing: 2 }}>LEVEL {levelId + 1}: {lvl.name}</div>
      <div style={{ marginBottom: 28 }}><LevelAnim id={levelId} /></div>
      <div style={{ maxWidth: 320, textAlign: "center", minHeight: 80 }}>
        {texts.slice(0, line).map((t, i) => (
          <div key={i} style={{ fontSize: 9, color: "#888", marginBottom: 8 }}>{t}</div>
        ))}
        <div style={{ fontSize: 9, color: "#eee", marginBottom: 8 }}>
          {texts[line].slice(0, chars)}<span style={{ opacity: chars === texts[line].length ? 0 : 1 }}>_</span>
        </div>
      </div>
      {line === texts.length - 1 && chars === texts[line].length && (
        <button onClick={onPlay} style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 10, padding: "12px 20px", background: lvl.color, border: "none", color: "#000", cursor: "pointer", marginTop: 20, letterSpacing: 1 }}>
          HELP MINU! →
        </button>
      )}
    </div>
  );
}

function Game0RGB({ onWin }) {
  const [target] = useState(() => ({ r: 40 + Math.floor(Math.random() * 180), g: 40 + Math.floor(Math.random() * 180), b: 40 + Math.floor(Math.random() * 180) }));
  const [r, setR] = useState(128); const [g, setG] = useState(128); const [b, setB] = useState(128);
  const close = Math.abs(r - target.r) < 28 && Math.abs(g - target.g) < 28 && Math.abs(b - target.b) < 28;
  useEffect(() => { if (close) { const id = setTimeout(onWin, 600); return () => clearTimeout(id); } }, [close]);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, padding: 24, fontFamily: "'Press Start 2P', monospace" }}>
      <div style={{ fontSize: 9, color: "#ff4466", letterSpacing: 1 }}>MATCH MINU'S COLOUR</div>
      <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
        <div>
          <div style={{ fontSize: 7, color: "#888", marginBottom: 8 }}>TARGET</div>
          <div style={{ width: 64, height: 64, background: `rgb(${target.r},${target.g},${target.b})`, border: "2px solid #444" }} />
        </div>
        <div style={{ fontSize: 14, color: close ? "#33ff88" : "#ff4466" }}>{close ? "✓" : "≠"}</div>
        <div>
          <div style={{ fontSize: 7, color: "#888", marginBottom: 8 }}>YOURS</div>
          <div style={{ width: 64, height: 64, background: `rgb(${r},${g},${b})`, border: "2px solid #444" }} />
        </div>
      </div>
      {[["R", r, setR, "#ff2244"], ["G", g, setG, "#22ff66"], ["B", b, setB, "#2244ff"]].map(([l, v, sv, c]) => (
        <div key={l} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", maxWidth: 280 }}>
          <span style={{ color: c, fontSize: 9, width: 12 }}>{l}</span>
          <input type="range" min={0} max={255} value={v} onChange={e => sv(Number(e.target.value))} style={{ flex: 1 }} />
          <span style={{ color: "#888", fontSize: 8, width: 28 }}>{v}</span>
        </div>
      ))}
    </div>
  );
}

function makeNoisyGrid() {
  const base = Array.from({ length: 25 }, (_, i) => {
    const r = Math.floor(i / 5), c = i % 5;
    return (r < 3 && c < 3) ? 200 : 40;
  });
  return base.map(v => Math.max(0, Math.min(255, v + Math.round((Math.random() - 0.5) * 80))));
}

function applyMean(grid) {
  return grid.map((_, i) => {
    const r = Math.floor(i / 5), c = i % 5;
    let sum = 0, cnt = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < 5 && nc >= 0 && nc < 5) { sum += grid[nr * 5 + nc]; cnt++; }
    }
    return Math.round(sum / cnt);
  });
}

function Game1Filter({ onWin }) {
  const [grid, setGrid] = useState(makeNoisyGrid);
  const [apps, setApps] = useState(0);
  function apply() {
    setGrid(g => applyMean(g));
    const next = apps + 1;
    setApps(next);
    if (next >= 2) setTimeout(onWin, 600);
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, padding: 24, fontFamily: "'Press Start 2P', monospace" }}>
      <div style={{ fontSize: 9, color: "#44aaff", letterSpacing: 1 }}>CLEAN THE IMAGE</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 44px)", gap: 2 }}>
        {grid.map((v, i) => (
          <div key={i} style={{ width: 44, height: 44, background: `rgb(${v},${v},${v})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 8, color: v > 128 ? "#000" : "#fff", fontFamily: "monospace" }}>{v}</div>
        ))}
      </div>
      <div style={{ fontSize: 8, color: "#666" }}>FILTER APPLIED: {apps}/2</div>
      {apps < 2 && (
        <button onClick={apply} style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 9, padding: "10px 16px", background: "#44aaff", border: "none", color: "#000", cursor: "pointer" }}>
          APPLY MEAN FILTER
        </button>
      )}
    </div>
  );
}

const EDGE_CELLS = new Set([2, 8, 14, 20, 26]);
function Game2Edges({ onWin }) {
  const [marked, setMarked] = useState(new Set());
  const [wrong, setWrong] = useState(new Set());
  function toggle(i) {
    if (EDGE_CELLS.has(i)) {
      const next = new Set(marked); next.add(i);
      setMarked(next);
      if (next.size === EDGE_CELLS.size) setTimeout(onWin, 600);
    } else {
      const w = new Set(wrong); w.add(i);
      setWrong(w);
      setTimeout(() => setWrong(ww => { const n = new Set(ww); n.delete(i); return n; }), 500);
    }
  }
  const GRID_W = 6;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, padding: 24, fontFamily: "'Press Start 2P', monospace" }}>
      <div style={{ fontSize: 9, color: "#ffdd00", letterSpacing: 1 }}>FIND THE EDGES — CLICK THEM</div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${GRID_W}, 40px)`, gap: 2 }}>
        {Array.from({ length: 30 }, (_, i) => {
          const col = i % GRID_W;
          const v = col < 3 ? 200 : 50;
          const isMarked = marked.has(i);
          const isWrong = wrong.has(i);
          return (
            <div key={i} onClick={() => !isMarked && toggle(i)}
              style={{ width: 40, height: 40, background: isMarked ? "#ffdd00" : isWrong ? "#ff2244" : `rgb(${v},${v},${v})`, cursor: isMarked ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: "#333", transition: "background 0.2s" }}>
              {isMarked ? "✓" : ""}
            </div>
          );
        })}
      </div>
      <div style={{ fontSize: 8, color: "#666" }}>EDGES FOUND: {marked.size}/5</div>
    </div>
  );
}

const SEG_REGIONS = [
  [1,1,1,2,2,2],[1,1,1,2,2,2],[1,1,1,2,2,2],
  [3,3,3,3,3,3],[3,3,3,3,3,3],[3,3,3,3,3,3],
];
const SEG_COLORS = { 0: "transparent", 1: "#ff4466", 2: "#44aaff", 3: "#33ff88" };

function Game3Segment({ onWin }) {
  const [selected, setSelected] = useState(null);
  const [labels, setLabels] = useState({});
  function selectRegion(rid) { setSelected(rid); }
  function assignLabel(l) {
    if (!selected) return;
    const next = { ...labels, [selected]: l };
    setLabels(next);
    setSelected(null);
    const vals = Object.values(next);
    if (Object.keys(next).length === 3 && new Set(vals).size === 3) setTimeout(onWin, 600);
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: 24, fontFamily: "'Press Start 2P', monospace" }}>
      <div style={{ fontSize: 9, color: "#33ff88", letterSpacing: 1 }}>LABEL EACH REGION</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 36px)", gap: 2 }}>
        {SEG_REGIONS.flat().map((rid, i) => (
          <div key={i} onClick={() => selectRegion(rid)}
            style={{ width: 36, height: 36, background: SEG_COLORS[rid], border: selected === rid ? "2px solid #fff" : "1px solid #222", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, color: "#000", fontWeight: "bold" }}>
            {labels[rid] || ""}
          </div>
        ))}
      </div>
      {selected && (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ fontSize: 8, color: "#888" }}>LABEL AS:</span>
          {[1, 2, 3].map(n => (
            <button key={n} onClick={() => assignLabel(n)}
              style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 10, width: 32, height: 32, background: "#222", border: `2px solid ${Object.values(SEG_COLORS)[n]}`, color: "#fff", cursor: "pointer" }}>
              {n}
            </button>
          ))}
        </div>
      )}
      <div style={{ fontSize: 8, color: "#666" }}>CLICK A REGION, THEN ASSIGN A NUMBER</div>
    </div>
  );
}

const CLASSIFY_ITEMS = [
  { id: 0, icon: "🐱", label: "CAT",  bin: "animal" },
  { id: 1, icon: "🚗", label: "CAR",  bin: "machine" },
  { id: 2, icon: "🐟", label: "FISH", bin: "animal" },
  { id: 3, icon: "🚌", label: "BUS",  bin: "machine" },
];

function Game4Classify({ onWin }) {
  const [picked, setPicked] = useState(null);
  const [done, setDone] = useState(new Set());
  const [flash, setFlash] = useState(null);
  function pickItem(id) { if (!done.has(id)) setPicked(id); }
  function dropBin(bin) {
    if (picked === null) return;
    const item = CLASSIFY_ITEMS[picked];
    if (item.bin === bin) {
      const next = new Set(done); next.add(picked);
      setDone(next); setPicked(null);
      if (next.size === 4) setTimeout(onWin, 600);
    } else {
      setFlash(picked); setPicked(null);
      setTimeout(() => setFlash(null), 500);
    }
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20, padding: 24, fontFamily: "'Press Start 2P', monospace" }}>
      <div style={{ fontSize: 9, color: "#ff8833", letterSpacing: 1 }}>SORT INTO BINS</div>
      <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
        {CLASSIFY_ITEMS.map(item => (
          <div key={item.id} onClick={() => pickItem(item.id)}
            style={{ width: 64, height: 64, background: done.has(item.id) ? "#111" : flash === item.id ? "#ff2244" : picked === item.id ? "#ff8833" : "#222", border: `2px solid ${picked === item.id ? "#ff8833" : "#444"}`, cursor: done.has(item.id) ? "default" : "pointer", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderRadius: 8, opacity: done.has(item.id) ? 0.3 : 1, fontSize: 26 }}>
            {item.icon}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 16 }}>
        {["animal", "machine"].map(bin => (
          <div key={bin} onClick={() => dropBin(bin)}
            style={{ width: 110, height: 56, background: "#111", border: `2px solid ${picked !== null ? "#aaa" : "#333"}`, cursor: picked !== null ? "pointer" : "default", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 8 }}>
            <span style={{ fontSize: 8, color: picked !== null ? "#eee" : "#555", letterSpacing: 1 }}>{bin.toUpperCase()}</span>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 8, color: "#666" }}>{picked !== null ? "CLICK A BIN TO DROP" : "CLICK AN ITEM TO PICK UP"}</div>
    </div>
  );
}

function GameView({ levelId, onWin }) {
  const lvl = LEVELS[levelId];
  const games = [Game0RGB, Game1Filter, Game2Edges, Game3Segment, Game4Classify];
  const G = games[levelId];
  return (
    <div style={{ width: "100%", height: "100%", background: "#05050f", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", overflowY: "auto" }}>
      <div style={{ maxWidth: 420, width: "100%", background: "#0a0a1a", border: `1px solid ${lvl.color}`, borderRadius: 12, padding: 8 }}>
        <G onWin={onWin} />
      </div>
    </div>
  );
}

function Ending({ done }) {
  const [t, setT] = useState(0);
  useEffect(() => { const id = setInterval(() => setT(x => x + 1), 100); return () => clearInterval(id); }, []);
  return (
    <div style={{ width: "100%", height: "100%", background: "#05050f", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "'Press Start 2P', monospace" }}>
      <div style={{ transform: `rotate(${Math.sin(t * 0.1) * 5}deg)`, marginBottom: 24 }}>
        <MinuSprite size={80} />
      </div>
      <div style={{ color: "#aa66ff", fontSize: 13, marginBottom: 8, letterSpacing: 2 }}>GLASSES COMPLETE!</div>
      <div style={{ color: "#7755ff", fontSize: 9, marginBottom: 28 }}>MINU CAN SEE!</div>
      <div style={{ display: "flex", gap: 6, marginBottom: 32 }}>
        {LEVELS.map(l => (
          <div key={l.id} style={{ width: 52, height: 24, background: l.color, borderRadius: 4 }} />
        ))}
      </div>
      <div style={{ fontSize: 8, color: "#555" }}>THANKS FOR TEACHING MINU!</div>
    </div>
  );
}

export default function App() {
  const [phase, setPhase] = useState("intro"); // intro | world | video | game | end
  const [level, setLevel] = useState(0);
  const [done, setDone] = useState(new Set());

  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap";
    document.head.appendChild(link);
    return () => { if (document.head.contains(link)) document.head.removeChild(link); };
  }, []);

  function selectLevel(id) {
    setLevel(id);
    setPhase("video");
  }

  function startGame() { setPhase("game"); }

  function winLevel() {
    const next = new Set(done);
    next.add(level);
    setDone(next);
    if (next.size >= LEVELS.length) {
      setPhase("end");
    } else {
      setPhase("world");
    }
  }

  const containerStyle = {
    width: "100%",
    height: 520,
    position: "relative",
    background: "#05050f",
    overflow: "hidden",
    borderRadius: 12,
    border: "1px solid #221133",
  };

  return (
    <div style={containerStyle}>
      {phase === "intro" && <Intro onStart={() => setPhase("world")} />}
      {phase === "world" && (
        <>
          <World done={done} onSelectLevel={selectLevel} />
          <GlassesHUD done={done} />
        </>
      )}
      {phase === "video" && (
        <>
          <Video levelId={level} onPlay={startGame} />
          <GlassesHUD done={done} />
        </>
      )}
      {phase === "game" && (
        <>
          <GameView levelId={level} onWin={winLevel} />
          <GlassesHUD done={done} />
          <button
            onClick={() => setPhase("world")}
            style={{ position: "absolute", top: 10, left: 10, fontFamily: "'Press Start 2P', monospace", fontSize: 8, padding: "6px 10px", background: "transparent", border: "1px solid #444", color: "#666", cursor: "pointer" }}>
            ← MAP
          </button>
        </>
      )}
      {phase === "end" && <Ending done={done} />}
    </div>
  );
}
