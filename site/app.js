// Replica, version 1.0 : images IA, animation, éditeur multi-clips (texte, musique, transitions, sous-titres automatiques, voix off), interface FR/AR.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const store = {
  get(k, d) { try { const v = localStorage.getItem("replica." + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem("replica." + k, JSON.stringify(v)); } catch { toast("Stockage local indisponible ou plein."); } },
};

const RATIOS = { "9:16": { ar: "9/16", r: 0.5625, px: [720, 1280] }, "16:9": { ar: "16/9", r: 1.7778, px: [1280, 720] }, "1:1": { ar: "1/1", r: 1, px: [720, 720] } }; // px = taille d’export
const DAILY = 5; // images par jour en mode démo
const today = () => new Date().toISOString().slice(0, 10); // jour UTC
const quota = () => { const q = store.get("quota"); return q && q.day === today() ? q : { day: today(), used: 0 }; };
const remaining = () => Math.max(0, DAILY - quota().used);
const fmt = (s) => { const t = Math.round(s); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };

let toastTimer;
function toast(msg) {
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3200);
}
const frameStyle = (ratio) => `--ar:${RATIOS[ratio].ar};--r:${RATIOS[ratio].r}`;
const seg = (attr, opts, cur) => `<div class="seg" role="radiogroup">${opts.map((o) => `<button type="button" role="radio" aria-checked="${o === cur}" data-${attr}="${o}">${o}</button>`).join("")}</div>`;
function bindSeg(attr, cb) {
  $$(`[data-${attr}]`).forEach((b) => (b.onclick = () => {
    $$(`[data-${attr}]`).forEach((x) => x.setAttribute("aria-checked", x === b));
    cb(b.dataset[attr]);
  }));
}

// État partagé entre les écrans (les médias importés restent en mémoire de la page)
const state = { ratio: "9:16", name: "Sans titre", pid: null, clips: [], sel: null, vimg: null, music: null, musicVol: 0.4, voice: null, quality: "720p" };

// Service d'images : Worker Cloudflare (FLUX.1 schnell via Workers AI)
const AI_URL = "https://replica-ai.bnoureddine049.workers.dev";
const STYLE_HINT = { "Photo réaliste": "photorealistic, high detail", "Illustration": "digital illustration", "Cinéma": "cinematic lighting, film still", "Dessin animé": "cartoon style, bold colors" };

// Réduit l'image reçue (JPEG 768 px) pour économiser le stockage local
const shrink = (src, max = 768) => new Promise((ok) => {
  const i = new Image();
  i.onload = () => {
    const s = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement("canvas");
    c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
    c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL("image/jpeg", 0.85));
  };
  i.onerror = () => ok(src); i.src = src;
});

// Qualité d'export : 720p (rapide) ou 1080p (plus net, plus lourd pour le téléphone)
const outSize = () => (state.quality === "1080p" ? { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080] } : { "9:16": [720, 1280], "16:9": [1280, 720], "1:1": [720, 720] })[state.ratio];
const outBitrate = () => (state.quality === "1080p" ? 10e6 : 6e6);
const qualityHTML = () => `<div><span class="lbl">Qualité d’export</span>${seg("q", ["720p", "1080p"], state.quality)}<p class="note" style="margin:6px 0 0">1080p donne une image plus nette, mais un fichier plus lourd et un export plus exigeant : essayez 720p si la vidéo saccade.</p></div>`;

// Flux vidéo du canvas : un cadre est envoyé à chaque dessin (sinon une image fixe donne une vidéo quasi vide)
function canvasFeed(c) {
  const manual = typeof CanvasCaptureMediaStreamTrack !== "undefined" && "requestFrame" in CanvasCaptureMediaStreamTrack.prototype, cs = c.captureStream(manual ? 0 : 30), vt = cs.getVideoTracks()[0];
  return { tracks: cs.getVideoTracks(), push: () => manual && vt.requestFrame() };
}

// Enregistrement vidéo : choix du format et affichage du résultat
const recordMime = () => ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
const resultHTML = ({ url, ext, W, H }) => `<video src="${url}" controls playsinline style="width:100%;border-radius:12px;background:#000"></video>
  <a class="btn primary" style="margin-top:10px" href="${url}" download="replica-${Date.now()}.${ext}">Télécharger (${ext.toUpperCase()}, ${W}×${H})</a>`;

const views = {};

/* ---------- Tableau de bord ---------- */
views.dashboard = {
  html() {
    const ps = store.get("projects", []).slice(0, 3);
    return `<h1>Bonjour</h1>
      <p class="lead">Créez une image, animez-la, puis montez votre vidéo, depuis votre téléphone.</p>
      <div class="card"><strong>${remaining()} image${remaining() > 1 ? "s" : ""} restante${remaining() > 1 ? "s" : ""} aujourd’hui</strong>
        <div class="meter" role="img" aria-label="Quota du jour"><span style="width:${(remaining() / DAILY) * 100}%"></span></div>
        <p class="note">Le quota est remis à zéro chaque jour à 00:00 UTC. Images générées par IA (FLUX.1 schnell).</p></div>
      <h2>Commencer</h2>
      <div class="actions">
        <a class="card" href="#/image"><strong>Générer une image</strong><span class="note">Décrivez-la en une phrase.</span></a>
        <a class="card" href="#/video"><strong>Animer une image</strong><span class="note">Zoom et panoramique, aperçu immédiat.</span></a>
        <a class="card" href="#/editor"><strong>Monter une vidéo</strong><span class="note">Importez vos clips et assemblez-les.</span></a>
      </div>
      <h2>Projets récents</h2>
      ${ps.length ? `<ul class="list">${ps.map((p) => `<li class="card item"><span>${esc(p.name)}<small>${esc(p.ratio)} · ${p.clips} clip${p.clips > 1 ? "s" : ""}</small></span><a class="btn mini" href="#/library">Voir</a></li>`).join("")}</ul>`
        : `<div class="empty">Aucun projet pour l’instant. Ouvrez l’éditeur pour en créer un.</div>`}`;
  },
  bind() {},
};

/* ---------- Génération d'images ---------- */
views.image = {
  html() {
    return `<h1>Générer une image</h1>
      <p class="lead">Décrivez ce que vous voulez voir.</p>
      <label for="prompt">Description</label>
      <textarea id="prompt" rows="3" maxlength="300" placeholder="Un phare sur une falaise au lever du soleil"></textarea>
      <div class="row">
        <div><span class="lbl">Format</span>${seg("ratio", Object.keys(RATIOS), state.ratio)}</div>
        <div style="flex:1;min-width:180px"><label for="style">Style</label>
          <select id="style"><option value="Photo réaliste">Photo réaliste</option><option value="Illustration">Illustration</option><option value="Cinéma">Cinéma</option><option value="Dessin animé">Dessin animé</option></select></div>
      </div>
      <div style="margin:12px 0"><label for="char">Personnage</label><select id="char"></select>
        <p class="note" style="margin:6px 0 0">Choisissez un personnage pour garder le même visage et les mêmes vêtements dans une nouvelle scène. Le résultat reste approximatif, et une image avec personnage consomme environ deux fois plus du quota gratuit.</p></div>
      <button id="gen" class="btn primary" type="button"></button>
      <p class="note" style="margin-top:10px">Images générées par IA. Le service est gratuit et limité : le quota du jour est partagé. Format carré, recadré selon le format choisi.</p>
      <div id="gal" class="gallery"></div>
      <div id="clist"></div>`;
  },
  bind() {
    const refresh = () => {
      $("#gen").textContent = `Générer (${remaining()} restante${remaining() > 1 ? "s" : ""})`;
      const imgs = store.get("images", []);
      $("#gal").innerHTML = imgs.length ? imgs.map((i) => `<figure><img src="${i.src}" alt="${esc(i.prompt)}"><figcaption>${esc(i.prompt)}</figcaption>
        <button class="btn mini" data-anim="${i.id}" type="button">Animer</button> <button class="btn mini" data-char="${i.id}" type="button">Personnage +</button> <button class="btn mini danger" data-del="${i.id}" type="button">Retirer</button></figure>`).join("")
        : `<div class="empty" style="grid-column:1/-1">Aucune image pour l’instant. Écrivez une description, puis touchez Générer.</div>`;
      $$("[data-anim]").forEach((b) => (b.onclick = () => { state.vimg = imgs.find((i) => i.id === b.dataset.anim).src; location.hash = "#/video"; }));
      $$("[data-del]").forEach((b) => (b.onclick = () => { store.set("images", imgs.filter((i) => i.id !== b.dataset.del)); refresh(); }));
      $$("[data-char]").forEach((b) => (b.onclick = async () => {
        const name = (prompt("Nom du personnage / اسم الشخصية") || "").trim().slice(0, 30); if (!name) return;
        const cs = store.get("characters", []); cs.unshift({ id: uid(), name, ref: await shrink(imgs.find((i) => i.id === b.dataset.char).src, 480) });
        store.set("characters", cs.slice(0, 6)); chars(); toast("Personnage enregistré.");
      }));
    };
    const chars = () => {
      const cs = store.get("characters", []), cur = $("#char").value;
      $("#char").innerHTML = `<option value="">Aucun personnage</option>` + cs.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join(""); $("#char").value = cs.some((c) => c.id === cur) ? cur : "";
      $("#clist").innerHTML = cs.length ? `<h2>Mes personnages</h2><div class="gallery">${cs.map((c) => `<figure><img src="${c.ref}" alt="${esc(c.name)}"><figcaption>${esc(c.name)}</figcaption><button class="btn mini danger" data-cd="${c.id}" type="button">Supprimer</button></figure>`).join("")}</div>` : "";
      $$("[data-cd]").forEach((b) => (b.onclick = () => { store.set("characters", store.get("characters", []).filter((c) => c.id !== b.dataset.cd)); chars(); }));
    };
    chars();
    bindSeg("ratio", (v) => (state.ratio = v));
    $("#gen").onclick = async () => {
      const prompt = $("#prompt").value.trim();
      if (!prompt) return toast("Écrivez une description d’abord.");
      if (!remaining()) return toast("Quota du jour épuisé. Il repart à 00:00 UTC.");
      const btn = $("#gen"); btn.disabled = true; btn.textContent = "Génération en cours…";
      try {
        const r = await fetch(AI_URL, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: `${prompt}, ${STYLE_HINT[$("#style").value]}`, ratio: state.ratio, ref: store.get("characters", []).find((c) => c.id === $("#char").value)?.ref }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.image) throw new Error(d.error || "Erreur du service d’images.");
        const imgs = store.get("images", []);
        imgs.unshift({ id: uid(), prompt, src: await shrink(d.image) });
        store.set("images", imgs.slice(0, 8));
        store.set("quota", { day: today(), used: quota().used + 1 }); // débité après succès
      } catch (e) {
        toast(e instanceof TypeError ? "Connexion impossible. Vérifiez Internet." : e.message);
      }
      btn.disabled = false; refresh();
    };
    refresh();
  },
};

/* ---------- Image vers vidéo (aperçu local) ---------- */
views.video = {
  html() {
    const imgs = store.get("images", []).slice(0, 4);
    return `<h1>Animer une image</h1>
      <p class="lead">Ajoutez un mouvement de caméra à une image fixe.</p>
      <div class="studio">
        <div class="stick"><div class="frame" id="vframe" style="${frameStyle(state.ratio)}"><img id="vimg" alt="Image à animer" hidden><p id="vempty">Choisissez une image pour commencer.</p></div></div>
        <div class="panel">
          <div><label class="btn" for="vfile">Choisir une image</label><input id="vfile" type="file" accept="image/*" hidden></div>
          ${imgs.length ? `<div class="row" style="margin:0">${imgs.map((i) => `<button type="button" class="btn mini" data-pick="${i.id}">${esc(i.prompt.slice(0, 14))}</button>`).join("")}</div>` : ""}
          <div><span class="lbl">Format</span>${seg("ratio", Object.keys(RATIOS), state.ratio)}</div>
          <div><label for="motion">Mouvement</label><select id="motion"><option value="zin">Zoom avant</option><option value="zout">Zoom arrière</option><option value="pl">Panoramique vers la droite</option><option value="pr">Panoramique vers la gauche</option></select></div>
          <div><label for="dur">Durée : <span id="durv">4</span> s</label><input id="dur" type="range" min="2" max="10" value="4"></div>
          <div><label for="amt">Intensité : <span id="amtv">30</span> %</label><input id="amt" type="range" min="10" max="40" value="30"></div>
          ${qualityHTML()}
          <button id="play" class="btn primary" type="button">Lire l’aperçu</button>
          <button id="exp" class="btn" type="button">Exporter la vidéo</button>
          <div id="result"></div>
          <p class="note">Le mouvement est calculé sur votre téléphone, sans IA. L’export crée un fichier vidéo (sans son) enregistré en temps réel : gardez l’écran allumé pendant l’export.</p>
        </div>
      </div>`;
  },
  bind() {
    const img = $("#vimg"), setImg = (src) => { state.vimg = src; img.src = src; img.hidden = false; $("#vempty").hidden = true; };
    if (state.vimg) setImg(state.vimg);
    $("#vfile").onchange = (e) => { const f = e.target.files[0]; if (f) setImg(URL.createObjectURL(f)); };
    $$("[data-pick]").forEach((b) => (b.onclick = () => setImg(store.get("images", []).find((i) => i.id === b.dataset.pick).src)));
    bindSeg("ratio", (v) => { state.ratio = v; $("#vframe").style.cssText = frameStyle(v); });
    bindSeg("q", (v) => (state.quality = v));
    $("#dur").oninput = (e) => ($("#durv").textContent = e.target.value);
    $("#amt").oninput = (e) => ($("#amtv").textContent = e.target.value);
    $("#play").onclick = () => {
      if (img.hidden) return toast("Choisissez d’abord une image.");
      const k = $("#amt").value / 100, p = k * 45, s = 1 + k;
      const m = { zin: ["scale(1)", `scale(${s})`], zout: [`scale(${s})`, "scale(1)"],
        pl: [`translateX(${-p}%) scale(${s})`, `translateX(${p}%) scale(${s})`], pr: [`translateX(${p}%) scale(${s})`, `translateX(${-p}%) scale(${s})`] }[$("#motion").value];
      img.getAnimations().forEach((a) => a.cancel());
      img.animate([{ transform: m[0] }, { transform: m[1] }], { duration: $("#dur").value * 1000, easing: "ease-in-out", fill: "forwards" });
    };
    $("#exp").onclick = async () => {
      if (img.hidden) return toast("Choisissez d’abord une image.");
      if (!window.MediaRecorder) return toast("Export non pris en charge par ce navigateur.");
      const btn = $("#exp"), dur = +$("#dur").value, k = $("#amt").value / 100, s = 1 + k, p = k * 0.45;
      const [W, H] = outSize(), c = document.createElement("canvas"); c.width = W; c.height = H;
      const feed = canvasFeed(c), ctx = c.getContext("2d"), base = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const dw = img.naturalWidth * base, dh = img.naturalHeight * base;
      const [[s0, x0], [s1, x1]] = { zin: [[1, 0], [s, 0]], zout: [[s, 0], [1, 0]], pl: [[s, -p], [s, p]], pr: [[s, p], [s, -p]] }[$("#motion").value];
      const draw = (q) => {
        const e = q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) ** 2; // départ et arrivée en douceur
        ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); ctx.save();
        ctx.translate(W / 2 + (x0 + (x1 - x0) * e) * W, H / 2); const z = s0 + (s1 - s0) * e; ctx.scale(z, z);
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh); ctx.restore(); feed.push();
      };
      const mime = recordMime();
      btn.disabled = true; $("#result").innerHTML = "";
      try {
        draw(0);
        const rec = new MediaRecorder(new MediaStream(feed.tracks), mime ? { mimeType: mime, videoBitsPerSecond: outBitrate() } : {}), chunks = [];
        rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
        const stopped = new Promise((ok) => (rec.onstop = ok));
        rec.start(); const t0 = performance.now();
        await new Promise((ok) => {
          const tick = (now) => {
            const q = Math.min(1, (now - t0) / (dur * 1000)); draw(q);
            btn.textContent = `Export… ${Math.round(q * 100)} %`;
            q < 1 ? requestAnimationFrame(tick) : ok();
          };
          requestAnimationFrame(tick);
        });
        await new Promise((ok) => setTimeout(ok, 150)); rec.stop(); await stopped;
        const type = rec.mimeType || mime || "video/webm", ext = type.includes("mp4") ? "mp4" : "webm";
        if (!chunks.length) throw new Error("Aucune image enregistrée.");
        if (state.lastUrl) URL.revokeObjectURL(state.lastUrl);
        const url = (state.lastUrl = URL.createObjectURL(new Blob(chunks, { type })));
        $("#result").innerHTML = resultHTML({ url, ext, W, H }) + `<button id="toed" class="btn" style="margin-top:10px" type="button">Ajouter à l’éditeur</button>`;
        $("#toed").onclick = () => { // le clip passe à l'éditeur (qui garde alors le fichier)
          state.clips.push(newClip("Animation " + (state.clips.length + 1), "video", url, dur)); state.sel = state.clips.at(-1).id;
          state.lastUrl = null; location.hash = "#/editor";
        };
      } catch (e) { toast("Export impossible : " + e.message); }
      btn.disabled = false; btn.textContent = "Exporter la vidéo";
    };
  },
};

/* ---------- Éditeur ---------- */
const POS = { Haut: "top", Centre: "center", Bas: "bottom" };
const clipLen = (c) => (c.type === "video" ? c.out - c.in : c.dur);
const totalLen = () => state.clips.reduce((n, c) => n + clipLen(c), 0);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const loadVideo = (url) => new Promise((ok, no) => { const v = document.createElement("video"); v.preload = "auto"; v.playsInline = true; v.onloadeddata = () => ok(v); v.onerror = () => no(new Error("Vidéo illisible.")); v.src = url; });
const loadImage = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Image illisible.")); i.src = url; });
const seek = (m, t) => new Promise((ok) => { if (Math.abs(m.currentTime - t) < 0.05) return ok(); m.onseeked = ok; m.currentTime = t; setTimeout(ok, 1500); });
const newClip = (name, type, url, dur) => ({ id: uid(), name, type, url, dur, in: 0, out: dur, text: "", pos: "bottom", trans: "none" });

function drawText(ctx, W, H, k) {
  if (!k.text) return;
  let fs = Math.round(W / 12); ctx.font = `700 ${fs}px sans-serif`;
  while (ctx.measureText(k.text).width > W * 0.9 && fs > 18) { fs -= 2; ctx.font = `700 ${fs}px sans-serif`; }
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = fs / 6; ctx.strokeStyle = "#000"; ctx.fillStyle = "#fff";
  const y = { top: H * 0.12, center: H / 2, bottom: k.subs?.length ? H * 0.72 : H * 0.88 }[k.pos || "bottom"];
  ctx.strokeText(k.text, W / 2, y); ctx.fillText(k.text, W / 2, y);
}

/* Sous-titres automatiques : Whisper (Transformers.js) tourne dans le navigateur ; le modèle (~80 Mo) est téléchargé une fois puis gardé */
const ASR_LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.6.1/dist/transformers.min.js";
const ASR_MODEL = "onnx-community/whisper-base";
const LANGS = { Arabe: "arabic", "Langue française": "french", Anglais: "english", "Détection auto": null };
let asr = null, asrProgress = () => {};
function loadAsr() {
  asr ||= import(ASR_LIB).then(({ pipeline, env }) => { env.allowLocalModels = false; return pipeline("automatic-speech-recognition", ASR_MODEL, { device: "wasm", progress_callback: (p) => asrProgress(p) }); });
  asr.catch(() => (asr = null)); return asr;
}
async function clipAudio16k(c) { // son du clip (entre Début et Fin), mono 16 kHz
  try {
    const a = await new OfflineAudioContext(1, 16000, 16000).decodeAudioData(await (await fetch(c.url)).arrayBuffer()), ch = a.getChannelData(0);
    return ch.slice(Math.floor(c.in * 16000), Math.min(ch.length, Math.ceil(c.out * 16000)));
  } catch { throw new Error("Impossible de lire le son de ce clip."); }
}
function drawSub(ctx, W, H, k, t) {
  const s = k.subs?.find((x) => t >= x.s && t < x.e); if (!s) return;
  const fs = Math.round(W / 17), lh = fs * 1.25, lines = []; let cur = "";
  ctx.font = `700 ${fs}px sans-serif`;
  for (const w of s.text.split(/\s+/)) { const n = cur ? cur + " " + w : w; if (cur && ctx.measureText(n).width > W * 0.88) { lines.push(cur); cur = w; } else cur = n; }
  lines.push(cur);
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = fs / 5; ctx.strokeStyle = "#000"; ctx.fillStyle = "#fff";
  lines.slice(-3).forEach((l, i, a) => { const y = H * 0.93 - (a.length - 1 - i) * lh; ctx.strokeText(l, W / 2, y); ctx.fillText(l, W / 2, y); });
}
const subsHTML = (c) => c.type !== "video" ? "" : `<div class="card panel"><strong>Sous-titres automatiques</strong>
  <div><label for="slang">Langue parlée</label><select id="slang">${Object.keys(LANGS).map((l) => `<option value="${l}">${l}</option>`).join("")}</select></div>
  <button id="stt" class="btn mini" type="button">Générer les sous-titres</button><div class="note" id="sprog"></div>
  <div id="slist" class="panel">${(c.subs || []).map((x, i) => `<div class="srow"><small>${fmt(Math.max(0, x.s - c.in))}</small><input type="text" data-si="${i}" value="${esc(x.text)}"><button class="btn mini danger" data-sd="${i}" type="button">✕</button></div>`).join("")}</div>
  <p class="note">Le modèle de reconnaissance (environ 80 Mo) se télécharge une seule fois, puis reste sur votre téléphone. Réglez d’abord Début et Fin. L’arabe standard est bien reconnu, les dialectes beaucoup moins : corrigez le texte si besoin.</p></div>`;

const MUS = { Aucune: null, Calme: "calm", Dynamique: "beat", Mystère: "mystery" };
const TRANS_KEY = { Aucune: "none", Fondu: "fade", Glissement: "slide", Zoom: "zoom" };
const TRANS = 0.5; // durée d'une transition, en secondes
const musLabel = () => (!state.music ? "Aucune" : state.music.kind === "gen" ? Object.keys(MUS).find((k) => MUS[k] === state.music.id) : "");

// Musiques créées par le téléphone (donc libres de droits) : accords La mineur, Fa, Do, Sol sur 16 secondes, répétées en boucle
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
function tone(o, t, d, f, type, v, a = 0.05, r = 0.3) {
  const osc = o.createOscillator(), g = o.createGain(); osc.type = type; osc.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, d - r)); g.gain.linearRampToValueAtTime(0, t + d);
  osc.connect(g).connect(o.destination); osc.start(t); osc.stop(t + d + 0.05);
}
function hat(o, t) {
  const b = o.createBuffer(1, 2205, 44100), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
  const s = o.createBufferSource(), g = o.createGain(), f = o.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 6000; g.gain.value = 0.05;
  s.buffer = b; s.connect(f).connect(g).connect(o.destination); s.start(t);
}
function kick(o, t) {
  const osc = o.createOscillator(), g = o.createGain(); osc.frequency.setValueAtTime(140, t); osc.frequency.exponentialRampToValueAtTime(45, t + 0.15);
  g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); osc.connect(g).connect(o.destination); osc.start(t); osc.stop(t + 0.3);
}
function genTrack(id) {
  const o = new OfflineAudioContext(1, 44100 * 16, 44100);
  CHORDS.forEach((ch, i) => {
    const t = i * 4;
    if (id === "calm") { ch.forEach((n) => tone(o, t, 4.2, midi(n), "triangle", 0.07, 1.2, 1.2)); tone(o, t, 4.2, midi(ch[0] - 12), "sine", 0.1, 0.5, 1); }
    if (id === "mystery") {
      ch.forEach((n, j) => tone(o, t, 4.2, midi(n - 12) * (1 + j * 0.003), "sawtooth", 0.025, 1.5, 1.5));
      tone(o, t + 1 + i * 0.5, 1.6, midi(ch[2] + 24), "sine", 0.06, 0.02, 1.4); tone(o, t + 2.6, 1.4, midi(ch[1] + 31), "sine", 0.04, 0.02, 1.2);
    }
    if (id === "beat") for (let b = 0; b < 8; b++) {
      const bt = t + b * 0.5; if (b % 2 === 0) kick(o, bt); hat(o, bt + 0.25);
      tone(o, bt, 0.4, midi(ch[b % 3] + 12), "triangle", 0.06, 0.01, 0.2); if (b % 4 === 0) tone(o, bt, 1.9, midi(ch[0] - 12), "sine", 0.18, 0.01, 0.3);
    }
  });
  return o.startRendering();
}
const musicCache = new Map();
async function musicBuffer(ac) {
  const m = state.music; if (!m) return null; const key = m.kind === "gen" ? m.id : m.url;
  if (!musicCache.has(key)) musicCache.set(key, m.kind === "gen" ? await genTrack(m.id) : await ac.decodeAudioData(await (await fetch(m.url)).arrayBuffer()));
  return musicCache.get(key);
}

const voiceCache = new Map();
async function voiceBuffer(ac) {
  const v = state.voice; if (!v) return null;
  if (!voiceCache.has(v.url)) voiceCache.set(v.url, await ac.decodeAudioData(await (await fetch(v.url)).arrayBuffer()));
  return voiceCache.get(v.url);
}

// Assemble tous les clips dans l'ordre, avec leur son, la musique et les transitions, et enregistre le résultat
async function renderMontage(onProgress) {
  const [W, H] = outSize(), c = document.createElement("canvas"), prev = document.createElement("canvas");
  c.width = prev.width = W; c.height = prev.height = H;
  const feed = canvasFeed(c), ctx = c.getContext("2d"), pctx = prev.getContext("2d"), total = totalLen(), ac = new (window.AudioContext || window.webkitAudioContext)(), dest = ac.createMediaStreamDestination();
  await ac.resume(); const media = new Map();
  { const o = ac.createOscillator(), g = ac.createGain(); g.gain.value = 0; o.connect(g).connect(dest); o.start(); } // piste silencieuse : garde l'horloge du fichier même sans aucun son
  for (const k of state.clips) {
    const m = k.type === "video" ? await loadVideo(k.url) : await loadImage(k.url);
    if (k.type === "video") ac.createMediaElementSource(m).connect(dest);
    media.set(k.id, m);
  }
  const music = await musicBuffer(ac), voice = state.voice ? await voiceBuffer(ac) : null; pctx.fillStyle = "#000"; pctx.fillRect(0, 0, W, H);
  const draw = (k, m, el) => {
    const tp = k.trans !== "none" && el < TRANS ? (el / TRANS) ** 2 * (3 - 2 * (el / TRANS)) : 1;
    const w0 = k.type === "video" ? m.videoWidth : m.naturalWidth, h0 = k.type === "video" ? m.videoHeight : m.naturalHeight, s = Math.max(W / w0, H / h0);
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
    if (tp < 1 && k.trans === "slide") ctx.drawImage(prev, 0, 0);
    ctx.save();
    if (tp < 1 && k.trans === "slide") ctx.translate((1 - tp) * W, 0);
    if (tp < 1 && k.trans === "zoom") { const z = 1.3 - 0.3 * tp; ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); }
    if (tp < 1 && (k.trans === "fade" || k.trans === "zoom")) ctx.globalAlpha = tp;
    ctx.drawImage(m, (W - w0 * s) / 2, (H - h0 * s) / 2, w0 * s, h0 * s); drawText(ctx, W, H, k); drawSub(ctx, W, H, k, k.type === "video" ? m.currentTime : 0); ctx.restore(); feed.push();
  };
  const mime = recordMime(), stream = new MediaStream([...feed.tracks, ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: outBitrate() } : {}), chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise((ok) => (rec.onstop = ok));
  draw(state.clips[0], media.get(state.clips[0].id), 0); rec.start(); let done = 0;
  const vs = state.voice?.start ?? 0, ve = voice ? vs + voice.duration : 0;
  if (music) { // la musique tourne en boucle, baisse quand la voix parle, puis s'éteint sur la dernière seconde et demie
    const g = ac.createGain(), src = ac.createBufferSource(), t0 = ac.currentTime, v = state.musicVol, lvl = (t) => (voice && t >= vs && t < ve ? v * 0.35 : v);
    src.buffer = music; src.loop = true; src.connect(g).connect(dest);
    g.gain.setValueAtTime(v, t0);
    if (voice) { g.gain.setValueAtTime(v, t0 + Math.max(0, vs - 0.25)); g.gain.linearRampToValueAtTime(v * 0.35, t0 + vs); g.gain.setValueAtTime(v * 0.35, t0 + ve); g.gain.linearRampToValueAtTime(v, t0 + ve + 0.3); }
    const f = Math.max(0, total - 1.5); g.gain.setValueAtTime(lvl(f), t0 + f); g.gain.linearRampToValueAtTime(0, t0 + total);
    src.start(); src.stop(t0 + total + 0.3);
  }
  if (voice) { // la voix off, à l'instant choisi
    const g = ac.createGain(), src = ac.createBufferSource(), t0 = ac.currentTime; g.gain.value = state.voice.vol;
    src.buffer = voice; src.connect(g).connect(dest); src.start(t0 + vs);
  }
  for (const k of state.clips) {
    const m = media.get(k.id), len = clipLen(k);
    if (k.type === "video") { await seek(m, k.in); await m.play(); }
    const t0 = performance.now();
    await new Promise((ok) => {
      const tick = (now) => {
        const el = (now - t0) / 1000, end = k.type === "video" ? m.currentTime >= k.out || el > len + 1 : el >= len;
        draw(k, m, el); onProgress(Math.min(1, (done + Math.min(el, len)) / total));
        end ? ok() : requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    if (k.type === "video") m.pause();
    pctx.drawImage(c, 0, 0); done += len;
  }
  await wait(150); rec.stop(); await stopped; ac.close();
  const type = rec.mimeType || mime || "video/webm";
  if (!chunks.length) throw new Error("Aucune image enregistrée.");
  if (state.lastUrl) URL.revokeObjectURL(state.lastUrl);
  return { url: (state.lastUrl = URL.createObjectURL(new Blob(chunks, { type }))), ext: type.includes("mp4") ? "mp4" : "webm", W, H };
}

views.editor = {
  html() {
    return `<h1>Éditeur</h1>
      <p class="lead">Importez vos clips, réglez-les, puis exportez le montage.</p>
      <div class="studio">
        <div class="stick"><div class="frame" id="eframe" style="${frameStyle(state.ratio)}"></div></div>
        <div class="panel">
          <div><label for="pname">Nom du projet</label><input id="pname" type="text" maxlength="60" value="${esc(state.name)}"></div>
          <div><span class="lbl">Format</span>${seg("ratio", Object.keys(RATIOS), state.ratio)}</div>
          <div><label class="btn" for="efile">Importer des clips</label><input id="efile" type="file" accept="video/*,image/*" multiple hidden></div>
          <div id="cpanel"></div>
          <div class="card panel"><strong>Voix off</strong>
            <div class="row" style="margin:0"><button id="vrec" class="btn mini" type="button">● Enregistrer</button><button id="vplay" class="btn mini" type="button">Écouter</button><button id="vdel" class="btn mini danger" type="button">Supprimer</button></div>
            <div class="note" id="vinfo"></div>
            <div><label>Début de la voix : <span id="vsv">${(state.voice?.start ?? 0).toFixed(1)}</span> s</label><input id="vst" type="range" min="0" max="120" step="0.5" value="${state.voice?.start ?? 0}"></div>
            <div><label>Volume de la voix : <span id="vvv">${Math.round((state.voice?.vol ?? 1) * 100)}</span> %</label><input id="vvol" type="range" min="0" max="150" value="${Math.round((state.voice?.vol ?? 1) * 100)}"></div>
            <p class="note">La voix off est ajoutée à l’export, à l’instant choisi. La musique baisse toute seule quand vous parlez. Un nouvel enregistrement remplace le précédent.</p></div>
          <div class="card panel"><strong>Musique</strong>${seg("mus", Object.keys(MUS), musLabel())}
            <div><label class="btn mini" for="mfile">Importer ma musique</label><input id="mfile" type="file" accept="audio/*" hidden> <span class="note" id="mname">${state.music?.kind === "file" ? esc(state.music.name) : ""}</span></div>
            <div><label>Volume : <span id="mvv">${Math.round(state.musicVol * 100)}</span> %</label><input id="mvol" type="range" min="0" max="100" value="${Math.round(state.musicVol * 100)}"></div>
            <button id="mplay" class="btn mini" type="button">Écouter</button>
            <p class="note">Les musiques proposées sont créées par votre téléphone (libres de droits). Pour vos propres fichiers, vérifiez que vous avez le droit de les utiliser. La musique se mélange au son des vidéos et s’éteint doucement à la fin.</p></div>
          ${qualityHTML()}
          <button id="eexp" class="btn primary" type="button">Exporter le montage</button>
          <div id="eresult"></div>
          <button id="esave" class="btn" type="button">Enregistrer dans la bibliothèque</button>
          <p class="note">L’export est enregistré en temps réel (le son des vidéos est conservé) : gardez l’écran allumé. Les médias restent dans la page ouverte : réimportez-les après fermeture.</p>
        </div>
      </div>
      <div class="timeline"><h2>Piste vidéo <span class="note" id="etotal"></span></h2><div class="track" id="track"></div></div>`;
  },
  bind() {
    const sel = () => state.clips.find((x) => x.id === state.sel);
    const setOv = (c) => { $("#eframe .ov")?.remove(); if (c?.text) $("#eframe").insertAdjacentHTML("beforeend", `<div class="ov ${c.pos}">${esc(c.text)}</div>`); };
    const bindCap = (c) => {
      $("#eframe .cap")?.remove(); const v = $("#eframe video");
      if (v && c?.subs?.length) v.ontimeupdate = () => { const s = c.subs.find((x) => v.currentTime >= x.s && v.currentTime < x.e); $("#eframe .cap")?.remove(); if (s) $("#eframe").insertAdjacentHTML("beforeend", `<div class="cap">${esc(s.text)}</div>`); };
    };
    const preview = () => {
      const c = sel();
      $("#eframe").innerHTML = !c ? `<p>Importez un clip pour voir l’aperçu.</p>` : c.type === "video" ? `<video src="${c.url}#t=${c.in},${c.out}" controls playsinline></video>` : `<img src="${c.url}" alt="${esc(c.name)}">`;
      setOv(c); bindCap(c);
    };
    const timeline = () => {
      $("#etotal").textContent = state.clips.length ? `· ${fmt(totalLen())}` : "";
      $("#track").innerHTML = state.clips.length ? state.clips.map((c) => `<button type="button" class="clip ${c.type === "video" ? "v" : "i"}" style="--d:${clipLen(c)}" data-c="${c.id}" aria-pressed="${c.id === state.sel}">${esc(c.text || c.name)}</button>`).join("")
        : `<span class="note" style="padding:8px">Aucun clip. Touchez Importer des clips.</span>`;
      $$("[data-c]").forEach((b) => (b.onclick = () => { state.sel = b.dataset.c; timeline(); panel(); preview(); }));
    };
    const panel = () => {
      const c = sel(), p = $("#cpanel"); if (!c) { p.innerHTML = ""; return; }
      const trim = c.type === "video"
        ? `<div><label>Début : <span id="vin">${c.in.toFixed(1)}</span> s</label><input id="rin" type="range" min="0" max="${c.dur}" step="0.1" value="${c.in}"></div>
           <div><label>Fin : <span id="vout">${c.out.toFixed(1)}</span> s</label><input id="rout" type="range" min="0" max="${c.dur}" step="0.1" value="${c.out}"></div>`
        : `<div><label>Durée : <span id="vdur">${c.dur}</span> s</label><input id="rdur" type="range" min="1" max="10" step="0.5" value="${c.dur}"></div>`;
      p.innerHTML = `<div class="card panel"><strong>${esc(c.name)}</strong>${trim}
        <div><label for="ctext">Texte sur le clip</label><input id="ctext" type="text" maxlength="80" value="${esc(c.text)}"></div>
        <div><span class="lbl">Position du texte</span>${seg("pos", Object.keys(POS), Object.keys(POS).find((k) => POS[k] === c.pos))}</div>
        <div><span class="lbl">Transition d’entrée</span>${seg("tr", Object.keys(TRANS_KEY), Object.keys(TRANS_KEY).find((k) => TRANS_KEY[k] === (c.trans || "none")))}
          <p class="note" style="margin:6px 0 0">Les transitions apparaissent dans la vidéo exportée, pas dans l’aperçu.</p></div>
        <div class="row" style="margin:0"><button id="cl" class="btn mini" type="button">◀ Reculer</button><button id="cr" class="btn mini" type="button">Avancer ▶</button><button id="cdel" class="btn mini danger" type="button">Supprimer</button></div></div>`;
      p.insertAdjacentHTML("beforeend", subsHTML(c));
      const upd = () => { $(`[data-c="${c.id}"]`)?.style.setProperty("--d", clipLen(c)); $("#etotal").textContent = `· ${fmt(totalLen())}`; };
      if (c.type === "video") {
        $("#rin").oninput = (e) => { c.in = Math.min(+e.target.value, c.out - 0.2); $("#vin").textContent = c.in.toFixed(1); upd(); };
        $("#rout").oninput = (e) => { c.out = Math.max(+e.target.value, c.in + 0.2); $("#vout").textContent = c.out.toFixed(1); upd(); };
        $("#rin").onchange = $("#rout").onchange = () => { panel(); preview(); };
      } else { $("#rdur").oninput = (e) => { c.dur = +e.target.value; c.out = c.dur; $("#vdur").textContent = c.dur; upd(); }; }
      $("#ctext").oninput = (e) => { c.text = e.target.value; setOv(c); $(`[data-c="${c.id}"]`).textContent = c.text || c.name; };
      bindSeg("pos", (v) => { c.pos = POS[v]; setOv(c); });
      bindSeg("tr", (v) => { c.trans = TRANS_KEY[v]; });
      if (c.type === "video") {
        $$("[data-si]").forEach((i) => (i.oninput = (e) => (c.subs[+i.dataset.si].text = e.target.value)));
        $$("[data-sd]").forEach((b) => (b.onclick = () => { c.subs.splice(+b.dataset.sd, 1); panel(); bindCap(c); }));
        $("#stt").onclick = async () => {
          const btn = $("#stt"), prog = $("#sprog"), lang = LANGS[$("#slang").value]; btn.disabled = true;
          asrProgress = (e) => { if (e.status === "progress" && e.total) prog.textContent = `Téléchargement du modèle… ${Math.round(e.progress)} %`; else if (e.status === "ready") prog.textContent = "Modèle prêt."; };
          try {
            prog.textContent = "Préparation de l’audio…"; const audio = await clipAudio16k(c);
            prog.textContent = "Chargement du modèle…"; const model = await loadAsr();
            prog.textContent = "Transcription en cours… (peut prendre une minute)";
            const out = await model(audio, { return_timestamps: true, chunk_length_s: 30, stride_length_s: 5, ...(lang ? { language: lang, task: "transcribe" } : {}) });
            c.subs = (out.chunks || []).map((x) => ({ s: c.in + x.timestamp[0], e: c.in + (x.timestamp[1] ?? c.out - c.in), text: x.text.trim() })).filter((x) => x.text);
            if (!c.subs.length) throw new Error("Aucune parole détectée.");
            panel(); bindCap(c); toast("Sous-titres prêts. Vérifiez-les avant l’export.");
          } catch (err) { prog.textContent = ""; toast("Sous-titres impossibles : " + err.message); }
          btn.disabled = false;
        };
      }
      const move = (d) => { const i = state.clips.indexOf(c), j = i + d; if (j < 0 || j >= state.clips.length) return; [state.clips[i], state.clips[j]] = [state.clips[j], state.clips[i]]; timeline(); };
      $("#cl").onclick = () => move(-1); $("#cr").onclick = () => move(1);
      $("#cdel").onclick = () => { URL.revokeObjectURL(c.url); state.clips = state.clips.filter((x) => x !== c); state.sel = state.clips.at(-1)?.id ?? null; timeline(); panel(); preview(); };
    };
    bindSeg("q", (v) => (state.quality = v));
    $("#pname").oninput = (e) => (state.name = e.target.value);
    bindSeg("ratio", (v) => { state.ratio = v; $("#eframe").style.cssText = frameStyle(v); });
    $("#efile").onchange = async (e) => {
      for (const f of e.target.files) {
        const url = URL.createObjectURL(f);
        try {
          if (f.type.startsWith("video")) { const v = await loadVideo(url); state.clips.push(newClip(f.name, "video", url, Number.isFinite(v.duration) ? v.duration : 5)); }
          else state.clips.push(newClip(f.name, "image", url, 3));
          state.sel = state.clips.at(-1).id;
        } catch (err) { toast(`${f.name} : ${err.message}`); }
      }
      e.target.value = ""; timeline(); panel(); preview();
    };
    let mr = null, rtimer = null, va = null;
    const vinfo = () => { $("#vinfo").textContent = state.voice ? `Voix enregistrée · ${fmt(state.voice.dur)}` : "Aucun enregistrement."; };
    const stopVa = () => { if (va) { va.pause(); va = null; $("#vplay").textContent = "Écouter"; } };
    addEventListener("hashchange", () => { if (mr) mr.stop(); stopVa(); }, { once: true });
    $("#vrec").onclick = async () => {
      if (mr) return mr.stop(); stopVa();
      let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast("Micro refusé ou indisponible."); }
      const chunks = [], t0 = performance.now(); mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.onstop = () => {
        clearInterval(rtimer); stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" }), old = state.voice; mr = null;
        if (old) URL.revokeObjectURL(old.url);
        state.voice = { url: URL.createObjectURL(blob), dur: (performance.now() - t0) / 1000, start: old?.start ?? 0, vol: old?.vol ?? 1 };
        $("#vrec").textContent = "● Enregistrer"; vinfo();
      };
      mr.start(); $("#vrec").textContent = "■ Arrêter";
      rtimer = setInterval(() => { const s = (performance.now() - t0) / 1000; $("#vinfo").textContent = `Enregistrement… ${fmt(s)}`; if (s > 300) mr.stop(); }, 250);
    };
    $("#vplay").onclick = () => {
      if (va) return stopVa(); if (!state.voice) return toast("Enregistrez d’abord votre voix.");
      va = new Audio(state.voice.url); va.volume = Math.min(1, state.voice.vol); va.onended = stopVa; va.play(); $("#vplay").textContent = "Arrêter";
    };
    $("#vdel").onclick = () => { if (state.voice) URL.revokeObjectURL(state.voice.url); stopVa(); state.voice = null; vinfo(); };
    $("#vst").oninput = (e) => { $("#vsv").textContent = (+e.target.value).toFixed(1); if (state.voice) state.voice.start = +e.target.value; };
    $("#vvol").oninput = (e) => { $("#vvv").textContent = e.target.value; if (state.voice) state.voice.vol = e.target.value / 100; };
    vinfo();
    let pv = null; // écoute de la musique choisie
    const stopPv = () => { if (pv) { pv.src.stop(); pv.ac.close(); pv = null; $("#mplay").textContent = "Écouter"; } };
    addEventListener("hashchange", stopPv, { once: true });
    bindSeg("mus", (v) => { stopPv(); state.music = MUS[v] ? { kind: "gen", id: MUS[v] } : null; $("#mname").textContent = ""; });
    $("#mfile").onchange = (e) => {
      const f = e.target.files[0]; if (!f) return; stopPv();
      state.music = { kind: "file", name: f.name, url: URL.createObjectURL(f) }; $("#mname").textContent = f.name;
      $$("[data-mus]").forEach((x) => x.setAttribute("aria-checked", "false")); e.target.value = "";
    };
    $("#mvol").oninput = (e) => { state.musicVol = e.target.value / 100; $("#mvv").textContent = e.target.value; if (pv) pv.g.gain.value = state.musicVol; };
    $("#mplay").onclick = async () => {
      if (pv) return stopPv(); if (!state.music) return toast("Choisissez d’abord une musique.");
      const ac = new (window.AudioContext || window.webkitAudioContext)(); await ac.resume();
      try {
        const g = ac.createGain(), src = ac.createBufferSource(); g.gain.value = state.musicVol; src.buffer = await musicBuffer(ac); src.loop = true;
        src.connect(g).connect(ac.destination); src.start(); pv = { ac, src, g }; $("#mplay").textContent = "Arrêter";
      } catch { ac.close(); toast("Musique illisible."); }
    };
    $("#eexp").onclick = async () => {
      if (!state.clips.length) return toast("Importez d’abord un clip.");
      if (!window.MediaRecorder) return toast("Export non pris en charge par ce navigateur.");
      const btn = $("#eexp"); btn.disabled = true; $("#eresult").innerHTML = "";
      try { $("#eresult").innerHTML = resultHTML(await renderMontage((q) => (btn.textContent = `Export… ${Math.round(q * 100)} %`))); }
      catch (err) { toast("Export impossible : " + err.message); }
      btn.disabled = false; btn.textContent = "Exporter le montage";
    };
    $("#esave").onclick = () => {
      const ps = store.get("projects", []); state.pid ||= uid();
      const p = { id: state.pid, name: state.name.trim() || "Sans titre", ratio: state.ratio, clips: state.clips.length, at: Date.now() };
      store.set("projects", [p, ...ps.filter((x) => x.id !== p.id)]); toast("Projet enregistré.");
    };
    timeline(); panel(); preview();
  },
};

/* ---------- Bibliothèque ---------- */
views.library = {
  html() {
    return `<h1>Projets</h1>
      <p class="lead">Retrouvez vos projets enregistrés.</p>
      <div class="row"><div style="flex:1;min-width:200px"><label for="newname">Nouveau projet</label><input id="newname" type="text" maxlength="60" placeholder="Ma première vidéo"></div>
        <button id="newbtn" class="btn primary" type="button">Créer</button></div>
      <ul class="list" id="plist"></ul>`;
  },
  bind() {
    const draw = () => {
      const ps = store.get("projects", []);
      $("#plist").innerHTML = ps.length ? ps.map((p) => `<li class="card item"><span>${esc(p.name)}<small>${esc(p.ratio)} · ${p.clips} clip${p.clips > 1 ? "s" : ""} · ${new Date(p.at).toLocaleDateString("fr-FR")}</small></span>
        <span><button class="btn mini" data-open="${p.id}" type="button">Ouvrir</button> <button class="btn mini danger" data-rm="${p.id}" type="button">Supprimer</button></span></li>`).join("")
        : `<li class="empty">Aucun projet. Donnez un nom ci-dessus, puis touchez Créer.</li>`;
      $$("[data-open]").forEach((b) => (b.onclick = () => {
        const p = ps.find((x) => x.id === b.dataset.open); Object.assign(state, { pid: p.id, name: p.name, ratio: p.ratio, clips: [], sel: null });
        toast("Projet ouvert. Réimportez vos médias."); location.hash = "#/editor";
      }));
      $$("[data-rm]").forEach((b) => (b.onclick = () => { store.set("projects", ps.filter((x) => x.id !== b.dataset.rm)); draw(); }));
    };
    $("#newbtn").onclick = () => {
      const name = $("#newname").value.trim(); if (!name) return toast("Donnez un nom au projet.");
      store.set("projects", [{ id: uid(), name, ratio: "9:16", clips: 0, at: Date.now() }, ...store.get("projects", [])]); draw();
    };
    draw();
  },
};

/* ---------- Navigation ---------- */
const NAV = [["dashboard", "Accueil", '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'],
  ["image", "Images", '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m4 18 5-5 4 4 3-3 4 4"/>'],
  ["video", "Animer", '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>'],
  ["editor", "Éditeur", '<path d="M3 7h10M3 12h18M3 17h7M15 17h6"/>'],
  ["library", "Projets", '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>']];
$("#nav").innerHTML = NAV.map(([id, label, path]) => `<a href="#/${id}" data-v="${id}"><svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg><span>${label}</span></a>`).join("");

function route() {
  const id = location.hash.slice(2), name = views[id] ? id : "dashboard";
  $("#view").innerHTML = views[name].html(); views[name].bind();
  $$("#nav a").forEach((a) => a.setAttribute("aria-current", a.dataset.v === name ? "page" : "false"));
  document.title = `${NAV.find((n) => n[0] === name)[1]} · Replica`; scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
