const express = require("express");
const app = express.Router();
require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Initialize Gemini with API key
const genAI = process.env.GEMINI_API_KEY
  ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  : null;
const GEMINI_MODELS = (process.env.GEMINI_MODEL || "gemini-2.0-flash,gemini-2.5-flash")
  .split(",")
  .map((model) => model.trim())
  .filter(Boolean);

// POST route for SEO suggestions
app.post('/seo-suggestions', async (req, res) => {
  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'No content provided.' });
  if (!genAI) {
    return res.status(500).json({ error: "Gemini API key is not configured." });
  }

  try {
    // Prompt for Gemini
    const prompt = `
You are an SEO assistant. Based on the blog content below, generate:
1. A smart, catchy, SEO-optimized title.
2. A list of 5-7 relevant SEO tags.

Content:
${content}

Format:
Title: <title>
Tags: <comma-separated-tags>
    `;

    let output = "";
    let lastError;

    for (const modelName of GEMINI_MODELS) {
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const result = await model.generateContent({
          contents: [{ parts: [{ text: prompt }] }]
        });

        output = result.response.candidates?.[0]?.content?.parts?.[0]?.text || "";
        break;
      } catch (modelError) {
        lastError = modelError;
        console.error(
          `Gemini Error (${modelName}):`,
          modelError.message || modelError
        );
      }
    }

    if (!output && lastError) throw lastError;

    // Parse title and tags from the output
    const titleMatch = output.match(/Title:\s*(.*)/);
    const tagsMatch = output.match(/Tags:\s*(.*)/);

    res.json({
      title: titleMatch ? titleMatch[1].trim() : '',
      tags: tagsMatch ? tagsMatch[1].split(',').map(t => t.trim()) : [],
    });

  } catch (error) {
    const isRejectedKey =
      error.status === 403 || /api key|forbidden|leaked/i.test(error.message || "");
    const isDeniedProject = /project has been denied access/i.test(
      error.message || ""
    );
    const isQuotaError =
      error.status === 429 || /quota|too many requests|rate limit/i.test(error.message || "");

    res.status(isRejectedKey ? 403 : isQuotaError ? 429 : 500).json({
      error: isQuotaError
        ? "Gemini quota is exhausted for this project. Enable billing, wait for quota reset, or use another project/key."
        : isDeniedProject
        ? "Gemini rejected this Google project. Create a key from a different Google AI Studio project or contact Google support."
        : isRejectedKey
        ? "Gemini API key was rejected. Create a new key in Google AI Studio and update backend/.env."
        : "Gemini AI failed.",
    });
  }
});

module.exports = app;
