/* Ghaith chat widget: real AI through /api/ghaith (Gemini), honest fallback to the verified knowledge base. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const lang = () => (window.MIRQAB && window.MIRQAB.lang) || "ar";
  const T = () => window.I18N[lang()];
  const API = "api/ghaith";
  let history = [];          // {role:'user'|'bot', text}
  let aiOnline = null;       // null = unknown
  let busy = false;

  // --- tiny safe markdown: **bold**, lists, line breaks, links
  function md(text) {
    const esc = String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
      .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
    const out = []; let list = null;
    esc.split(/\n/).forEach((line) => {
      const m = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
      if (m) { if (!list) { list = []; } list.push(`<li>${inline(m[1])}</li>`); return; }
      if (list) { out.push(`<ul>${list.join("")}</ul>`); list = null; }
      if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    });
    if (list) out.push(`<ul>${list.join("")}</ul>`);
    return out.join("");
  }

  function scroll() { const b = $("#gBody"); b.scrollTop = b.scrollHeight; }
  function bubble(role, text, extra) {
    const d = document.createElement("div");
    d.className = "msg " + (role === "user" ? "user" : "bot") + (extra && extra.err ? " err" : "");
    d.innerHTML = md(text) + (extra && extra.kb ? `<span class="kb"><i data-lucide="book-open"></i>${T().g_kb_tag}</span>` : "");
    $("#gBody").appendChild(d);
    if (window.lucide) window.lucide.createIcons();
    scroll();
    return d;
  }
  function typing(on) {
    let el = $("#gTyping");
    if (on && !el) {
      el = document.createElement("div"); el.id = "gTyping"; el.className = "msg bot typing";
      el.innerHTML = `<i></i><i></i><i></i><span>${T().g_typing}</span>`;
      $("#gBody").appendChild(el); scroll();
    } else if (!on && el) el.remove();
  }
  function setStatus() {
    const s = $("#gStatus");
    s.textContent = aiOnline ? T().g_online : T().g_offline;
    s.classList.toggle("on", !!aiOnline);
  }
  function renderSuggest() {
    $("#gSuggest").innerHTML = "";
    T().g_suggest.forEach((q) => {
      const b = document.createElement("button"); b.type = "button"; b.textContent = q;
      b.addEventListener("click", () => send(q));
      $("#gSuggest").appendChild(b);
    });
  }
  function greet() {
    $("#gBody").innerHTML = ""; history = [];
    bubble("bot", T().g_hello);
  }

  // --- offline answer from the verified knowledge base
  function kbAnswer(q) {
    const ql = q.toLowerCase();
    const words = new Set(ql.replace(/[?؟,،.!]/g, " ").split(/\s+/));
    let best = null, score = 0;
    (window.GHAITH_KB || []).forEach((item) => {
      const s = item.k.reduce((n, k) => n + ((/\s/.test(k) || /[^\x00-\x7F]/.test(k)) ? (ql.includes(k) ? 1 : 0) : (words.has(k) ? 1 : 0)), 0);
      if (s > score) { best = item; score = s; }
    });
    if (best) return best[lang()];
    return lang() === "ar"
      ? "ما عندي هالمعلومة في المِرقاب لسه. جرّب تسألني عن الأودية، أو درجات الثقة، أو الخريطة، أو البيانات."
      : "I don't have this information in Al Mirqab yet. Try asking about wadis, confidence scores, the map or the data.";
  }
  function contextAnswer(ctx) {
    const ar = lang() === "ar";
    if (ctx.confidence != null) {
      const c = ctx.confidence, lvl = c >= 0.6 ? (ar ? "عالية" : "high") : c >= 0.4 ? (ar ? "متوسطة" : "medium") : (ar ? "منخفضة، يحتاج تحقق" : "low, needs checking");
      return ar ? `هذا وادي لقاه **الذكاء الاصطناعي (RF-DETR v1)**. درجة الثقة **${c.toFixed(2)}**، يعني ثقة **${lvl}**. مساحته تقريباً **${ctx.area_ha} هكتار**. الثقة رقم النموذج نفسه، مب دقة مقاسة.`
                : `This wadi was found by the **AI (RF-DETR v1)**. Confidence **${c.toFixed(2)}** = **${lvl}**. Area about **${ctx.area_ha} ha**. Confidence is the model's own certainty, not measured accuracy.`;
    }
    return ar ? `هذا مقطع وادي من **تحليل التضاريس**. رتبته **${ctx.strahler_order}** (كل ما زاد الرقم، كان الوادي أكبر ويجمع ماي أكثر)، وطوله تقريباً **${ctx.segment_km} كم**.`
              : `This is a wadi segment from **terrain analysis**. Strahler order **${ctx.strahler_order}** (higher = bigger wadi collecting more water), about **${ctx.segment_km} km** long.`;
  }

  async function send(text, context) {
    text = (text || "").trim();
    if (!text || busy) return;
    busy = true; $(".g-send").disabled = true;
    bubble("user", text);
    history.push({ role: "user", text });
    typing(true);
    let answer = null, fromKb = false, err = false;
    if (aiOnline !== false) {
      try {
        const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lang: lang(), messages: history.slice(-10), context: context || null }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.answer) { answer = j.answer; aiOnline = true; }
        else { err = aiOnline === true; if (r.status === 503 || r.status === 404) aiOnline = false; }
      } catch (e) { err = aiOnline === true; }
    }
    if (!answer) { answer = context ? contextAnswer(context) : kbAnswer(text); fromKb = true; }
    typing(false);
    if (err) bubble("bot", T().g_error, { err: true });
    bubble("bot", answer, { kb: fromKb });
    history.push({ role: "bot", text: answer });
    setStatus();
    busy = false; $(".g-send").disabled = false;
  }

  function open() { $("#gPanel").hidden = false; $("#gFab").style.display = "none"; setTimeout(() => $("#gText").focus(), 50); }
  function minimize() { $("#gPanel").hidden = true; $("#gFab").style.display = ""; }
  function close() { minimize(); greet(); }

  async function checkAI() {
    try { const r = await fetch(API, { method: "GET" }); const j = await r.json(); aiOnline = !!j.ai; }
    catch (e) { aiOnline = false; }
    setStatus();
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-open-ghaith]").forEach((b) => b.addEventListener("click", open));
    $("#gMin").addEventListener("click", minimize);
    $("#gClose").addEventListener("click", close);
    $("#gForm").addEventListener("submit", (e) => { e.preventDefault(); const t = $("#gText"); send(t.value); t.value = ""; t.style.height = ""; });
    $("#gText").addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#gForm").requestSubmit(); } });
    $("#gText").addEventListener("input", (e) => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px"; });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#gPanel").hidden) minimize(); });
    $("#gText").placeholder = T().g_placeholder;
    renderSuggest(); greet(); setStatus(); checkAI();
  });
  document.addEventListener("mirqab:lang", () => {
    if (!$("#gText")) return;
    $("#gText").placeholder = T().g_placeholder;
    renderSuggest(); setStatus();
    if (history.length === 0) greet();
  });

  window.Ghaith = {
    open,
    explain(ctx) { open(); send(T().g_explain_prefix + "\n" + Object.entries(ctx).map(([k, v]) => `- ${k}: ${v}`).join("\n"), ctx); },
  };
})();
