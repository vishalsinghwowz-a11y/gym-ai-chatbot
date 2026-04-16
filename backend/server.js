require("dotenv").config();

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 5000;
const LEADS_FILE_PATH = path.join(__dirname, "leads.json");

const sessions = new Map();

app.use(cors());
app.use(express.json());

function ensureLeadsFile() {
  if (!fs.existsSync(LEADS_FILE_PATH)) {
    fs.writeFileSync(LEADS_FILE_PATH, "[]", "utf8");
  }
}

function saveLead(lead) {
  ensureLeadsFile();
  const existingLeads = JSON.parse(fs.readFileSync(LEADS_FILE_PATH, "utf8"));
  existingLeads.push(lead);
  fs.writeFileSync(LEADS_FILE_PATH, JSON.stringify(existingLeads, null, 2), "utf8");
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasPhrase(text, phrase) {
  const regex = new RegExp(`\\b${escapeRegex(phrase)}\\b`, "i");
  return regex.test(text);
}

function containsAny(text, phrases) {
  return phrases.some((phrase) => hasPhrase(text, phrase));
}

function normalizeInput(text) {
  return text.trim().toLowerCase();
}

function isGreeting(text) {
  return containsAny(text, ["hi", "hello", "hey", "yo", "good morning", "good afternoon"]);
}

function isHowAreYou(text) {
  return containsAny(text, ["how are you", "how r you", "how are u", "how's it going", "how is it going"]);
}

function isIntentMessage(text) {
  return containsAny(text, [
    "i want to join gym",
    "i need fitness help",
    "i want to lose weight",
    "join gym",
    "fitness help",
    "lose weight",
    "need fitness help",
    "join the gym",
    "start gym",
    "join fitness"
  ]);
}

function isGoalAnswer(text) {
  return containsAny(text, [
    "weight loss",
    "lose weight",
    "muscle gain",
    "build muscle",
    "general fitness",
    "fitness",
    "healthy",
    "toning",
    "strength"
  ]);
}

function isPositiveReply(text) {
  return containsAny(text, [
    "yes",
    "yeah",
    "yep",
    "sure",
    "of course",
    "please",
    "definitely",
    "ok",
    "okay",
    "sounds good",
    "absolutely"
  ]);
}

function isNegativeReply(text) {
  return containsAny(text, [
    "no",
    "nah",
    "nope",
    "not now",
    "maybe later",
    "don't",
    "do not",
    "not really",
    "that's all",
    "thats all",
    "nothing else",
    "no thanks",
    "no thank you"
  ]);
}

function maybeExtractPhone(text) {
  const digits = text.replace(/\D/g, "");
  if (digits.length >= 10 && digits.length <= 13) return digits;
  return "";
}

function maybeExtractName(text) {
  const cleaned = text.trim();
  if (cleaned.length < 2 || cleaned.length > 40) return "";
  if (/\d/.test(cleaned)) return "";
  if (cleaned.split(" ").length > 3) return "";
  const low = cleaned.toLowerCase();
  if (isGreeting(low) || isHowAreYou(low) || isPositiveReply(low) || isNegativeReply(low)) return "";
  return cleaned;
}

function getOrCreateSession(clientId) {
  if (!sessions.has(clientId)) {
    sessions.set(clientId, {
      name: "",
      phone: "",
      goal: "",
      leadSaved: false,
      awaitingTrainerConsent: false,
      awaitingName: false,
      awaitingPhone: false,
      askedTrainerOffer: false,
      askedAnythingElse: false,
      history: []
    });
  }
  return sessions.get(clientId);
}

function buildReply(session, text) {
  session.history.push({ role: "assistant", content: text });
  if (session.history.length > 20) {
    session.history = session.history.slice(-20);
  }
  return text;
}

app.get("/", (req, res) => {
  res.json({ message: "Backend is running." });
});

app.post("/api/chat", (req, res) => {
  try {
    const { message, clientId } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Please provide a valid message." });
    }
    if (!clientId || typeof clientId !== "string") {
      return res.status(400).json({ error: "Missing clientId from frontend." });
    }

    const session = getOrCreateSession(clientId);
    const userMessage = message.trim();
    const normalized = normalizeInput(userMessage);

    if (!session.phone) {
      const phone = maybeExtractPhone(userMessage);
      if (phone) session.phone = phone;
    }
    if (!session.name) {
      const name = maybeExtractName(userMessage);
      if (name) session.name = name;
    }
    if (!session.goal && isGoalAnswer(normalized)) {
      session.goal = userMessage;
    }

    session.history.push({ role: "user", content: userMessage });

    if (session.awaitingPhone && session.phone) {
      if (!session.leadSaved && session.name && session.phone && session.goal) {
        saveLead({
          name: session.name,
          phone: session.phone,
          goal: session.goal,
          timestamp: new Date().toISOString()
        });
        session.leadSaved = true;
      }
      session.awaitingPhone = false;
      session.askedAnythingElse = true;
      return res.json({ reply: buildReply(session, "Thanks, I’ll pass this to a trainer. Is there anything else you'd like to know? 😊") });
    }

    if (session.awaitingName && session.name) {
      session.awaitingName = false;
      session.awaitingPhone = true;
      return res.json({ reply: buildReply(session, `Nice to meet you, ${session.name}. And a good phone number to reach you?`) });
    }

    if (session.awaitingTrainerConsent) {
      if (isPositiveReply(normalized)) {
        session.awaitingTrainerConsent = false;
        session.awaitingName = true;
        return res.json({ reply: buildReply(session, "Great! Can I get your name?") });
      }
      if (isNegativeReply(normalized)) {
        session.awaitingTrainerConsent = false;
        session.askedAnythingElse = true;
        return res.json({ reply: buildReply(session, "No worries. I’m here if you want trainer help later. Is there anything else you'd like to know? 😊") });
      }
      return res.json({ reply: buildReply(session, "No rush — just say yes if you'd like a trainer to guide you personally.") });
    }

    if (isGreeting(normalized)) {
      return res.json({ reply: buildReply(session, "Hey! 😊 How can I help you today?") });
    }

    if (isHowAreYou(normalized)) {
      return res.json({ reply: buildReply(session, "Doing great 💪 How about you?") });
    }

    if (session.askedAnythingElse && isNegativeReply(normalized)) {
      return res.json({ reply: buildReply(session, "Awesome, it was great chatting with you! 💪 Have a great day!") });
    }

    if (isIntentMessage(normalized)) {
      session.goal = session.goal || userMessage;
      return res.json({ reply: buildReply(session, "Nice! That’s a great goal 💪 Are you aiming for weight loss, muscle gain, or general fitness?") });
    }

    if (isGoalAnswer(normalized)) {
      session.goal = session.goal || userMessage;
      if (!session.askedTrainerOffer) {
        session.askedTrainerOffer = true;
        session.awaitingTrainerConsent = true;
        return res.json({ reply: buildReply(session, "That makes sense. If you'd like, I can have a trainer guide you personally 😊") });
      }
      session.askedAnythingElse = true;
      return res.json({ reply: buildReply(session, "Got it 👍 Is there anything else you'd like to know? 😊") });
    }

    if (!session.goal) {
      return res.json({ reply: buildReply(session, "What fitness goal are you working toward?") });
    }

    if (isPositiveReply(normalized)) {
      return res.json({ reply: buildReply(session, "Nice goal! What else can I help with?") });
    }

    if (isNegativeReply(normalized)) {
      return res.json({ reply: buildReply(session, "Alright, I’m here if you want to ask anything else.") });
    }

    return res.json({ reply: buildReply(session, "That makes sense. How can I help with your fitness goal?") });
  } catch (error) {
    console.error("Chat error:", error?.message || error);
    res.status(500).json({ error: "Chat service unavailable. Please try again." });
  }
});

app.listen(PORT, () => {
  ensureLeadsFile();
  console.log(`Server is running at http://localhost:${PORT}`);
});
