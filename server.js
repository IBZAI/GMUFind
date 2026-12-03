const express = require("express");
const path = require("node:path");
const fs = require("node:fs");
const Database = require("better-sqlite3");

// Load Patriot AI settings from .env (git-ignored) if it exists
const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
    process.loadEnvFile(envPath);
}
const PatriotAI = require("./patriotAI");

const app = express();

app.use(express.static(path.join(__dirname, "web")));
app.use(express.json({ limit: "5mb" }));

// Connect to SQLite database
const db = new Database(path.join(__dirname, "items.db"));

// Create items table if it doesn't exist
db.exec(`
    CREATE TABLE IF NOT EXISTS items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        description TEXT NOT NULL,
        date TEXT NOT NULL,
        location TEXT NOT NULL,
        holdingLocation TEXT NOT NULL,
        photo TEXT NOT NULL DEFAULT ''
    )
`);

// GET all items from database
app.get("/api/items", (req, res) => {
    const items = db.prepare(`
        SELECT * FROM items
        ORDER BY id ASC
    `).all();
    res.json(items);
});

// POST a new item into database
app.post("/api/items", (req, res) => {
    const {
        type,
        description,
        date,
        location,
        holdingLocation,
        photo
    } = req.body || {};
    // Validate required fields
    const requiredFields = [
        type,
        description,
        date,
        location,
        holdingLocation
    ];
    for (const field of requiredFields) {
        if (typeof field !== "string" || field.trim() === "") {
            return res.status(400).json({
                error: "Fill in all required fields."
            });
        }
    }
    // Insert item into database
    const insertItem = db.prepare(`
        INSERT INTO items (
            type,
            description,
            date,
            location,
            holdingLocation,
            photo
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `);
    const result = insertItem.run(
        type.trim(),
        description.trim(),
        date.trim(),
        location.trim(),
        holdingLocation.trim(),
        typeof photo === "string" ? photo : ""
    );
    // Retrieve newly saved item
    const savedItem = db.prepare(`
        SELECT * FROM items WHERE id = ?
    `).get(result.lastInsertRowid);
    // Return saved item with generated ID
    res.status(201).json(savedItem);
});

// Keeps only the item fields the AI needs (never the photo, which can be megabytes)
const AI_ITEM_FIELDS = ["type", "description", "date", "location", "holdingLocation"];
const MAX_AI_ITEMS = 50;
const MAX_FIELD_LENGTH = 500;
const MAX_QUESTION_LENGTH = 500;

function cleanText(value) {
    return typeof value === "string" ? value.trim().slice(0, MAX_FIELD_LENGTH) : "";
}

function cleanAiContext(context) {
    const items = Array.isArray(context?.items) ? context.items.slice(0, MAX_AI_ITEMS) : [];
    return {
        page: cleanText(context?.page) || "Browse Items",
        askedAbout: cleanText(context?.askedAbout),
        searchText: cleanText(context?.searchText),
        filters: {
            type: cleanText(context?.filters?.type) || "All Types",
            location: cleanText(context?.filters?.location) || "All Locations"
        },
        items: items.map(function(item) {
            const cleaned = {};
            AI_ITEM_FIELDS.forEach(function(field) {
                cleaned[field] = cleanText(item?.[field]);
            });
            return cleaned;
        })
    };
}

// POST a question plus its UI context to Patriot AI and return the answer
app.post("/api/ai/ask", async (req, res) => {
    const { question, context } = req.body || {};

    if (typeof question !== "string" || question.trim() === "") {
        return res.status(400).json({ error: "Type a question for the AI assistant." });
    }
    if (question.length > MAX_QUESTION_LENGTH) {
        return res.status(400).json({ error: `Keep your question under ${MAX_QUESTION_LENGTH} characters.` });
    }
    if (!PatriotAI.isConfigured()) {
        return res.status(503).json({ error: "AI assistance is not set up on this server (missing .env settings)." });
    }

    try {
        const answer = await PatriotAI.ask(question.trim(), cleanAiContext(context));
        res.json({ question: question.trim(), answer });
    } catch (error) {
        console.error("Patriot AI request failed:", error.message);
        if (error.code === "content_filter") {
            return res.status(400).json({ error: "The AI service could not answer that question. Try rewording it." });
        }
        res.status(502).json({ error: "The AI assistant is unavailable right now. Please try again later." });
    }
});

// Start server
app.listen(3000, () => {
    console.log("GMUFind is running in http://localhost:3000");
});
