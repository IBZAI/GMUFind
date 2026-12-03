# GMUFind
A campus lost &amp; found web application for GMU. CS 321 team project.

## Running locally

1. `npm install`
2. Copy `.env.example` to `.env` and put in the Patriot AI API project key (needed for "Ask AI").
3. `npm start`, then open http://localhost:3000

## AI assistance (Patriot AI)

On Browse Items, the **✨ Ask AI** buttons open a pop-up where students can ask a question.
The question is sent with the data next to the button to `POST /api/ai/ask`, and the server
forwards it to Patriot AI (`patriotAI.js`). The API key stays on the server in `.env`.

| Indicator | Example question | Context sent |
|---|---|---|
| Item card | How do I get this item back? | That item's details |
| Item card | What details should I give to prove this item is mine? | That item's details |
| Search row | I lost a blue water bottle near the library. Which of these items could be mine? | Items currently shown, search text, filters |
