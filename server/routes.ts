import { Express } from "express";
import { db } from "./db.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { GoogleGenAI } from "@google/genai";

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key-for-dev";

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export function setupRoutes(app: Express) {
  // --- Auth Routes ---
  app.post("/api/auth/register", async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password || password.length < 8) {
      return res.status(400).json({ error: "Invalid email or password (min 8 chars)" });
    }
    
    try {
      const hash = await bcrypt.hash(password, 10);
      const stmt = db.prepare("INSERT INTO users (email, pw_hash) VALUES (?, ?)");
      const info = stmt.run(email, hash);
      
      const token = jwt.sign({ id: info.lastInsertRowid, email }, JWT_SECRET, { expiresIn: "24h" });
      res.json({ token, user: { id: info.lastInsertRowid, email } });
    } catch (err: any) {
      if (err.message.includes("UNIQUE constraint failed")) {
        return res.status(409).json({ error: "Email already exists" });
      }
      res.status(500).json({ error: "Server error" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    try {
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as any;
      if (!user) return res.status(401).json({ error: "Invalid credentials" });
      
      const valid = await bcrypt.compare(password, user.pw_hash);
      if (!valid) return res.status(401).json({ error: "Invalid credentials" });
      
      const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: "24h" });
      res.json({ token, user: { id: user.id, email: user.email } });
    } catch (err) {
      res.status(500).json({ error: "Server error" });
    }
  });

  // Middleware to verify JWT
  const authenticate = (req: any, res: any, next: any) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: "Unauthorized" });
    
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
      next();
    } catch (err) {
      res.status(401).json({ error: "Unauthorized" });
    }
  };

  // --- Crypto Routes ---
  app.get("/api/crypto/prices", async (req, res) => {
    const symbols = (req.query.symbols as string)?.split(",") || ["BTC", "ETH"];
    try {
      // Fetch from Binance API for real-time data
      const prices = await Promise.all(symbols.map(async (symbol) => {
        try {
          const response = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}USDT`);
          if (!response.ok) throw new Error("Failed to fetch");
          const data = await response.json();
          return {
            symbol,
            price: parseFloat(data.lastPrice),
            change24h: parseFloat(data.priceChangePercent)
          };
        } catch (e) {
          // Fallback mock data if API fails
          return {
            symbol,
            price: symbol === 'BTC' ? 65000 : symbol === 'ETH' ? 3500 : 100,
            change24h: Math.random() * 10 - 5
          };
        }
      }));
      res.json({ prices });
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch prices" });
    }
  });

  // --- Portfolio Routes ---
  app.get("/api/portfolio", authenticate, (req: any, res) => {
    const portfolio = db.prepare("SELECT * FROM portfolio WHERE user_id = ?").all(req.user.id);
    res.json({ portfolio });
  });

  app.post("/api/portfolio", authenticate, (req: any, res) => {
    const { symbol, qty, avg_buy } = req.body;
    if (!symbol || qty <= 0 || avg_buy <= 0) return res.status(400).json({ error: "Invalid input" });
    
    try {
      const stmt = db.prepare(`
        INSERT INTO portfolio (user_id, symbol, qty, avg_buy) 
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, symbol) DO UPDATE SET 
        qty = qty + excluded.qty,
        avg_buy = ((portfolio.qty * portfolio.avg_buy) + (excluded.qty * excluded.avg_buy)) / (portfolio.qty + excluded.qty)
      `);
      stmt.run(req.user.id, symbol, qty, avg_buy);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to update portfolio" });
    }
  });

  app.delete("/api/portfolio/:symbol", authenticate, (req: any, res) => {
    try {
      db.prepare("DELETE FROM portfolio WHERE user_id = ? AND symbol = ?").run(req.user.id, req.params.symbol);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to delete asset" });
    }
  });

  // --- AI Predictions ---
  app.post("/api/ai/predict", authenticate, async (req: any, res) => {
    const { symbol, horizon } = req.body;
    if (!symbol || !horizon) return res.status(400).json({ error: "Missing parameters" });

    try {
      // Fetch current price
      let currentPrice = 65000;
      try {
        const response = await fetch(`https://api.binance.com/api/v3/ticker/price?symbol=${symbol}USDT`);
        const data = await response.json();
        currentPrice = parseFloat(data.price);
      } catch (e) {
        console.error("Failed to fetch price for prediction", e);
      }

      const prompt = `As an AI Crypto Analyst, predict the price of ${symbol} in the next ${horizon}.
      The current price is $${currentPrice}.
      Analyze current market sentiment, technical indicators (like RSI, MACD generally known), and recent news.
      Provide a JSON response with exactly this format:
      {
        "predicted": <number>,
        "confidence": <number between 0 and 1>,
        "reasoning": "<short explanation>"
      }`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      const result = JSON.parse(response.text || "{}");
      res.json(result);
    } catch (err) {
      console.error("AI Prediction error:", err);
      res.status(500).json({ error: "Failed to generate prediction" });
    }
  });

  // --- Sentiment Analysis ---
  app.get("/api/sentiment/:symbol", authenticate, async (req: any, res) => {
    const { symbol } = req.params;
    try {
      const prompt = `Analyze the current market sentiment for ${symbol} crypto.
      Provide a JSON response with exactly this format:
      {
        "bullish": <number between 0 and 1>,
        "summary": "<short summary of sentiment>"
      }`;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });

      const result = JSON.parse(response.text || "{}");
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: "Failed to analyze sentiment" });
    }
  });
}
