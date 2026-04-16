# Full-Stack AI Chatbot (Beginner Friendly)

This project is a simple full-stack chatbot app:

- `frontend/` has a modern floating chat widget built with HTML, CSS, and JavaScript.
- `backend/` has a Node.js + Express API that sends messages to GroqCloud and returns AI responses.

## Project Structure

```text
Gym Fitness AI Chatbot/
  frontend/
    index.html
    styles.css
    script.js
  backend/
    server.js
    leads.json
    package.json
    .env.example
```

## 1) Backend Setup

1. Open a terminal in the `backend` folder.
2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file in `backend/` and copy this:

```env
GROQ_API_KEY=your_groq_api_key_here
GROQ_MODEL=llama-3.1-8b-instant
PORT=5000
```

4. Start backend server:

```bash
npm run dev
```

Server runs at `http://localhost:5000`.

## 2) Frontend Setup

You can run the frontend in two easy ways:

### Option A (quick): Open file directly

Open `frontend/index.html` in your browser.

### Option B (recommended): Use Live Server

Use VS Code/Cursor Live Server extension and run `frontend/index.html`.

## 3) How It Works

1. User types a message in the chat widget.
2. Frontend sends `POST /api/chat` request to backend.
3. Backend stores user session in memory using `clientId`.
4. Backend sends recent conversation history to the AI model.
5. AI gives context-aware sales replies and remembers name/goal.
6. When goal + name + phone are available, backend saves lead to `backend/leads.json`.
7. Backend returns AI text reply.
8. Frontend displays the reply in the chat window.

## Notes

- Keep your `GROQ_API_KEY` private.
- Do not commit `.env` to version control.
- If backend port changes, update `API_URL` in `frontend/script.js`.
