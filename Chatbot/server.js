import express from "express";
import cors from "cors";
import routes from "./routes.js";

const app = express();

// ✅ ALLOW BROWSER REQUESTS (THIS FIXES IT)
app.use(cors());

// ✅ REQUIRED FOR JSON BODY
app.use(express.json());

app.use("/", routes);

app.listen(3001, () => {
  console.log("🚀 Receipt service running on http://localhost:3000");
});
