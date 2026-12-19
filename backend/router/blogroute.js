// const express = require("express");
// const router = express.Router();
// require("dotenv").config();

// const { GoogleGenerativeAI } = require("@google/generative-ai");

// const genAI = process.env.GEMINI_API_KEY
//   ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
//   : null;
// const GEMINI_MODELS = (process.env.GEMINI_MODEL || "gemini-2.5-flash")
//   .split(",")
//   .map((model) => model.trim())
//   .filter(Boolean);

// router.post("/generate-blog", async (req, res) => {
//   const { topic } = req.body;
//   if (!topic) return res.status(400).json({ error: "Topic is required" });
//   if (!genAI) {
//     return res.status(500).json({ error: "Gemini API key is not configured." });
//   }

//   try {
//     const prompt = `Write a short blog post (150-200 words) on: "${topic}"`;
//     let lastError;

//     for (const modelName of GEMINI_MODELS) {
//       try {
//         const model = genAI.getGenerativeModel({ model: modelName });
//         const result = await model.generateContent({
//           contents: [{ parts: [{ text: prompt }] }],
//         });

//         const blogText =
//           result?.response?.candidates?.[0]?.content?.parts?.[0]?.text || "";

//         return res.json({ blog: blogText, model: modelName });
//       } catch (modelError) {
//         lastError = modelError;
//         console.error(
//           `Gemini Error (${modelName}):`,
//           modelError.message || modelError
//         );
//       }
//     }

//     throw lastError;
//   } catch (error) {
//     const isRejectedKey =
//       error.status === 403 || /api key|forbidden|leaked/i.test(error.message || "");
//     const isDeniedProject = /project has been denied access/i.test(
//       error.message || ""
//     );
//     const isQuotaError =
//       error.status === 429 || /quota|too many requests|rate limit/i.test(error.message || "");

//     res.status(isRejectedKey ? 403 : isQuotaError ? 429 : 500).json({
//       error: isQuotaError
//         ? "Gemini quota is exhausted for this project. Enable billing, wait for quota reset, or use another project/key."
//         : isDeniedProject
//         ? "Gemini rejected this Google project. Create a key from a different Google AI Studio project or contact Google support."
//         : isRejectedKey
//         ? "Gemini API key was rejected. Create a new key in Google AI Studio and update backend/.env."
//         : "Failed to generate blog.",
//     });
//   }
// });

// module.exports = router;
const express = require("express");
const router = express.Router();
require("dotenv").config();

const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
// console.log("GEMINI_API_KEY:", process.env.GEMINI_API_KEY);

router.post("/generate-blog", async (req, res) => {
  const { topic } = req.body;
  if (!topic) return res.status(400).json({ error: "Topic is required" });

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `Write a short blog post (150-200 words) on: "${topic}"`;

    const result = await model.generateContent({
      contents: [{ parts: [{ text: prompt }] }],
    });

    const blogText =
      result?.response?.candidates?.[0]?.content?.parts?.[0]?.text || "";

    res.json({ blog: blogText });
  } catch (error) {
    console.error("Gemini Error:", error);
    
    res.status(500).json({ error: "Failed to generate blog" });
  }
});

module.exports = router;