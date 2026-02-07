require("dotenv").config();

const express = require("express");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const sharp = require("sharp");
const axios = require("axios");
const { GoogleAuth } = require("google-auth-library");
const { Storage } = require("@google-cloud/storage");

const app = express();
app.use(cors());

const upload = multer({ dest: "uploads/" });

/* =======================
   CONFIG
======================= */
const PROJECT_ID = "qwiklabs-gcp-00-efa64a34adfa";
const LOCATION = "us-central1";
const ENDPOINT_ID = "446171922946850816";
const bucketName = "testingimg";

/* =======================
   CLOUD STORAGE
======================= */
const storage = new Storage();

async function uploadToGCS(localFilePath, destinationPath) {
  await storage.bucket(bucketName).upload(localFilePath, {
    destination: destinationPath,
    metadata: { cacheControl: "no-cache" },
  });
}

/* =======================
   HEALTH CHECK
======================= */
app.get("/", (req, res) => {
  res.send("Food Donation Decision API running ✅");
});

/* =======================
   FOOD SAFETY RULE ENGINE
======================= */
function foodSafetyDecision({ hoursPassed, foodType, storageTemp }) {
  if (hoursPassed > 12) {
    return { accept: false, reason: "Food is too old" };
  }

  if (foodType === "easy_expire" && hoursPassed > 6) {
    return { accept: false, reason: "Easy-to-expire food exceeded safe time" };
  }

  if (storageTemp === "room" && hoursPassed > 4) {
    return { accept: false, reason: "Stored too long at room temperature" };
  }

  return { accept: true, reason: "Food safety conditions satisfied" };
}

/* =======================
   PREDICT ENDPOINT
======================= */
app.post("/predict", upload.single("image"), async (req, res) => {
  try {
    /* 1️⃣ Validation */
    if (!req.file) {
      return res.status(400).json({
        decision: "REJECTED",
        reason: "No food image provided",
      });
    }

    const hoursPassed = Number(req.body.hoursPassed);
    const foodType = req.body.foodType;
    const storageTemp = req.body.storageTemp;

    /* 2️⃣ Convert image → JPEG → Base64 */
    const jpegBuffer = await sharp(req.file.path)
      .jpeg({ quality: 90 })
      .toBuffer();

    const base64Image = jpegBuffer.toString("base64");

    /* 3️⃣ Vertex AI Auth */
    const auth = new GoogleAuth({
      scopes: ["https://www.googleapis.com/auth/cloud-platform"],
    });

    const authClient = await auth.getClient();
    const accessToken = await authClient.getAccessToken();

    /* 4️⃣ Vertex AI Prediction */
    const url =
      `https://${LOCATION}-aiplatform.googleapis.com/v1/` +
      `projects/${PROJECT_ID}/locations/${LOCATION}/endpoints/${ENDPOINT_ID}:predict`;

    const response = await axios.post(
      url,
      { instances: [{ content: base64Image }] },
      {
        headers: {
          Authorization: `Bearer ${accessToken.token}`,
          "Content-Type": "application/json",
        },
      }
    );

    /* 5️⃣ Extract highest confidence */
    const prediction = response.data.predictions[0];
    const labels = prediction.displayNames;
    const scores = prediction.confidences;

    let maxIndex = 0;
    for (let i = 1; i < scores.length; i++) {
      if (scores[i] > scores[maxIndex]) maxIndex = i;
    }

    const imageRisk = labels[maxIndex].toUpperCase();
    const imageConfidence = scores[maxIndex];

    /* 6️⃣ Food safety rules */
    const safety = foodSafetyDecision({
      hoursPassed,
      foodType,
      storageTemp,
    });

    /* 7️⃣ FINAL DECISION */
    let decision;
    let reason;

    if (imageRisk === "HIGH" && imageConfidence > 0.8) {
      decision = "REJECTED";
      reason = "High spoilage risk detected from image";
    } else if (!safety.accept) {
      decision = "REJECTED";
      reason = safety.reason;
    } else {
      decision = "ACCEPTED";
      reason = "Food passed image and safety checks";
    }

    /* 8️⃣ SAVE IMAGE LOCALLY (same logic as your working code) */
    const convertedPath = `uploads/converted_${Date.now()}.jpg`;
    await sharp(req.file.path)
      .jpeg({ quality: 90 })
      .toFile(convertedPath);

    /* 9️⃣ UPLOAD TO CLOUD STORAGE */
    const folder = decision === "ACCEPTED" ? "accepted" : "rejected";
    const gcsPath = `${folder}/${Date.now()}_${req.file.originalname}.jpg`;
    
    
    await uploadToGCS(convertedPath, gcsPath);
    const imageUrl = `gs://$testingimg/${gcsPath}`;

    /* 🔟 CLEANUP */
    fs.unlinkSync(req.file.path);
    fs.unlinkSync(convertedPath);

    /* 🔚 FINAL RESPONSE (only what you want) */
    res.json({
      decision,
      reason,
      imageUrl
    });

  } catch (err) {
    console.error(err.response?.data || err.message);
    res.status(500).json({
      decision: "REJECTED",
      reason: "Internal server error during evaluation",
    });
  }
});

/* =======================
   START SERVER
======================= */
const PORT = process.env.PORT || 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});

