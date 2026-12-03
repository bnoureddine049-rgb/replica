const ALLOWED = ["https://replica-studio.pages.dev"];
const SIZES = { "9:16": [576, 1024], "16:9": [1024, 576], "1:1": [768, 768] };

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (request.method !== "POST") return json({ error: "Utilisez POST." }, 405);
    if (!ALLOWED.includes(origin)) return json({ error: "Origine non autorisée." }, 403);

    let body = {};
    try { body = await request.json(); } catch {}
    let prompt = String(body.prompt || "").trim();
    if (!prompt) return json({ error: "Description vide." }, 400);
    if (prompt.length > 400) return json({ error: "Description trop longue (400 caractères max)." }, 400);

    // Image de référence (personnage) : JPEG en base64, petite
    const ref = typeof body.ref === "string" ? body.ref : "";
    if (ref && (!/^data:image\/jpeg;base64,/.test(ref) || ref.length > 600000)) {
      return json({ error: "Image de référence invalide." }, 400);
    }

    try {
      // Les modèles comprennent mieux l'anglais : on traduit si le texte contient de l'arabe.
      if (/[\u0600-\u06FF]/.test(prompt)) {
        const t = await env.AI.run("@cf/meta/m2m100-1.2b", { text: prompt, source_lang: "arabic", target_lang: "english" });
        if (t && t.translated_text) prompt = t.translated_text;
      }

      let out;
      if (ref) {
        // Avec un personnage : FLUX.2 klein 4B reçoit l'image de référence (multipart)
        const [w, h] = SIZES[body.ratio] || SIZES["1:1"];
        const bytes = Uint8Array.from(atob(ref.split(",")[1]), (c) => c.charCodeAt(0));
        const form = new FormData();
        form.append("prompt", "Image 0 is the character reference: keep the same character (same face, hair, clothes and style). New scene: " + prompt);
        form.append("input_image_0", new Blob([bytes], { type: "image/jpeg" }), "ref.jpg");
        form.append("width", String(w));
        form.append("height", String(h));
        const r = new Response(form);
        out = await env.AI.run("@cf/black-forest-labs/flux-2-klein-4b", {
          multipart: { body: r.body, contentType: r.headers.get("content-type") },
        });
      } else {
        out = await env.AI.run("@cf/black-forest-labs/flux-1-schnell", { prompt, steps: 4 });
      }

      const mime = String(out.image).startsWith("iVBOR") ? "image/png" : "image/jpeg";
      return json({ image: `data:${mime};base64,` + out.image, prompt });
    } catch (e) {
      return json({ error: "Génération impossible pour le moment (quota du jour peut-être épuisé)." }, 503);
    }
  },
};
