// AIService: the single place the UI layer talks to the AI API (server.js -> Patriot AI).
// The UI passes the student's question plus the data shown next to the "Ask AI" button.
const AIService = {
    API_URL: "/api/ai/ask",

    //Sends a question and its context to the server (POST /api/ai/ask) and returns the answer text
    async ask(question, context) {
        const response = await fetch(this.API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ question, context })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.error || "The AI assistant could not answer (HTTP " + response.status + ")");
        }

        return data.answer;
    }
};
