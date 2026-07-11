/**
 * identify-place.js
 *
 * Uses Google's Gemini API (vision-capable model) to look at an image
 * and output ONLY the name of the place shown in it.
 *
 * Setup:
 *   npm install @google/generative-ai
 *   export GEMINI_API_KEY="your-api-key-here"
 *
 * Usage:
 *   node identify-place.js ./photo.jpg
 */

const fs = require("fs");
const path = require("path");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
    console.error("Error: Set GEMINI_API_KEY environment variable first.");
    process.exit(1);
}

const imagePath = process.argv[2];
if (!imagePath) {
    console.error("Usage: node identify-place.js <path-to-image>");
    process.exit(1);
}

// Map common extensions to MIME types Gemini accepts
function getMimeType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const map = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
        ".heic": "image/heic",
        ".heif": "image/heif",
    };
    return map[ext] || "image/jpeg";
}

function fileToGenerativePart(filePath) {
    return {
        inlineData: {
            data: fs.readFileSync(filePath).toString("base64"),
            mimeType: getMimeType(filePath),
        },
    };
}

async function identifyPlace() {
    const genAI = new GoogleGenerativeAI(API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

    const imagePart = fileToGenerativePart(imagePath);

    // Strict prompt: force the model to return ONLY the place name, nothing else.
    const prompt =
        "Identify the specific place, landmark, or location shown in this image. " +
        "Respond with ONLY the name of the place — no descriptions, no sentences, " +
        "no punctuation, no extra words. If you cannot identify it confidently, " +
        "respond with exactly: Unknown";

    const result = await model.generateContent([prompt, imagePart]);
    const text = result.response.text().trim();

    console.log(text);
}

identifyPlace().catch((err) => {
    console.error("Error identifying place:", err.message || err);
    process.exit(1);
});