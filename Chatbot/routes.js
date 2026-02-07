// routes.js
import express from "express";
import multer from "multer";
import { extractText } from "./ocr.js";
import { parseReceipt } from "./llm.js";
import { estimateExpiry } from "./expiry.js";
import { db } from "./db.js";
import { askFoodAssistant } from "./chatLLM.js";

const router = express.Router();
const upload = multer({ dest: "uploads/" });

/* =======================
   RECEIPT UPLOAD ROUTE
   ======================= */
router.post("/upload", upload.single("bill"), async (req, res) => {
  console.log("📥 Upload endpoint hit");
  console.log("File received:", req.file);

  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const userId = "demo-user";
    const imagePath = req.file.path;

    // 🔍 OCR
    const ocrText = await extractText(imagePath);
    console.log("🧾 OCR TEXT:\n", ocrText);

    // 🤖 LLM PARSING
    const items = await parseReceipt(ocrText);
    console.log("🤖 Parsed items:", items);

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        error: "No grocery items detected from receipt",
      });
    }

    // 💾 DB INSERT
    for (const item of items) {
      console.log("💾 Saving item:", item);

      db.run(
        `
        INSERT INTO pantry_items
        (user_id, item_name, category, quantity, unit, purchase_date, estimated_expiry)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        `,
        [
          userId,
          item.item,
          item.category || "unknown",
          item.quantity || 1,
          item.unit || "unit",
          new Date().toISOString(),
          estimateExpiry(item.item),
        ]
      );
    }

    res.json({
      success: true,
      savedItems: items.length,
      items,
    });
  } catch (err) {
    console.error("❌ Upload error:", err);
    res.status(500).json({ error: err.message });
  }
});

/* =======================
   FETCH STORED ITEMS
   ======================= */
router.get("/items", (req, res) => {
  db.all(
    `SELECT * FROM pantry_items ORDER BY estimated_expiry ASC`,
    (err, rows) => {
      if (err) {
        console.error("❌ DB error:", err);
        return res.status(500).json({ error: err.message });
      }
      res.json(rows);
    }
  );
});

/* =======================
   CHAT QUERY ROUTE ✅
   ======================= */
router.post("/chat/query", async (req, res) => {
  try {
    console.log("🧠 req.body =", req.body);

    const { question } = req.body;
    const userId = "demo-user";

    if (!question) {
      return res.status(400).json({
        error: "Question missing in request body",
      });
    }

    db.all(
      `
      SELECT item_name, quantity, unit, estimated_expiry
      FROM pantry_items
      WHERE user_id = ?
      ORDER BY estimated_expiry ASC
      `,
      [userId],
      async (err, rows) => {
        if (err) {
          console.error("❌ DB error:", err);
          return res.status(500).json({ error: err.message });
        }

        console.log("📦 Pantry rows:", rows);

        const now = new Date();

const pantryContext =
  rows.length > 0
    ? rows
        .map((i) => {
          const daysLeft = Math.ceil(
            (new Date(i.estimated_expiry) - now) / (1000 * 60 * 60 * 24)
          );

          let spoilagePriority = "Low";

          if (daysLeft <= 2) spoilagePriority = "Very High";
          else if (daysLeft <= 5) spoilagePriority = "High";
          else if (daysLeft <= 10) spoilagePriority = "Medium";

          return `- ${i.item_name}
Quantity: ${i.quantity} ${i.unit}
Expires in: ${daysLeft} days
Spoilage Priority: ${spoilagePriority}`;
        })
        .join("\n\n")
    : "No pantry items available.";


        const reply = await askFoodAssistant(pantryContext, question);

        res.json({ reply });
      }
    );
  } catch (err) {
    console.error("❌ Chat error:", err);
    res.status(500).json({ error: err.message });
  }
});
// 🔥 TEMP: Clear all pantry data
router.get("/clear", (req, res) => 
 {
  db.run("DELETE FROM pantry_items", (err) => {
    if (err) {
      console.error("❌ DB clear error:", err);
      return res.status(500).json({ error: err.message });
    }

    console.log("🧹 Pantry DB cleared");
    res.json({ success: true, message: "Pantry database cleared" });
  });
});

export default router;
