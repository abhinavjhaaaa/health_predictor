import { analyzeHealth } from "../services/aiService.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  try {
    const data = req.body;

    const result = await analyzeHealth(data);

    return res.status(200).json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error("API Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
}