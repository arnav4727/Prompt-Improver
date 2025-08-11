import express from "express";
import fetch from "node-fetch";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Simple health check
app.get("/health", (_, res) => res.json({ ok: true }));

app.post("/api/improve", async (req, res) => {
  try {
    const { prompt } = req.body || {};
    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ error: "Missing 'prompt' (string)" });
    }

    // System instruction that turns the model into a prompt engineer
    const system = `
You are a world-class prompt engineer. Rewrite the user's prompt to be:
- Clear, concise, and unambiguous
- Professionally worded (neutral tone)
- Actionable with inputs/constraints, desired outputs, and evaluation criteria
- Tool-agnostic unless the user requests specific tools
Return **ONLY** valid JSON with this schema:
{
  "improved_prompt": "string",
  "why_it_works": ["short bullet 1","short bullet 2","short bullet 3"],
  "suggested_followups": ["Q1","Q2"]
}`;

    const body = {
      model: "tngtech/deepseek-r1t2-chimera:free",
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt }
      ],
      // Non-stream for simplicity; flip to true if you want SSE
      stream: false,
      temperature: 0.3,
    };

    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": "https://your-domain.example", // optional but recommended by OpenRouter
        "X-Title": "Prompt Improver (R1T2 Chimera)",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const text = await resp.text();
      return res.status(resp.status).json({ error: text || "Upstream error" });
    }

    const data = await resp.json();
    const content = data?.choices?.[0]?.message?.content?.trim();
    // Try to parse the JSON the system prompt asked for
    let parsed;
    try { parsed = JSON.parse(content); }
    catch { parsed = { improved_prompt: content }; }

    res.json(parsed);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

app.listen(process.env.PORT || 8787, () => {
  console.log(`API running on http://localhost:${process.env.PORT || 8787}`);
});
