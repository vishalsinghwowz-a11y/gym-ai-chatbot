const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const chatMessages = document.getElementById("chat-messages");

// Backend URL (update if your backend runs on a different host/port)
const API_URL = "http://localhost:5000/api/chat";
const CLIENT_ID_KEY = "gym_chat_client_id";

function getClientId() {
  let clientId = localStorage.getItem(CLIENT_ID_KEY);

  if (!clientId) {
    // Simple unique id per browser for backend in-memory session tracking
    clientId = `client_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(CLIENT_ID_KEY, clientId);
  }

  return clientId;
}

function addMessage(text, sender) {
  const messageDiv = document.createElement("div");
  messageDiv.classList.add("message", sender);
  messageDiv.textContent = text;
  chatMessages.appendChild(messageDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sendMessageToBackend(message) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      clientId: getClientId()
    })
  });
  const data = await response.json();

  if (!response.ok) {
    // Show backend's real error message if available
    throw new Error(data.error || "Failed to get response from server.");
  }

  return data.reply;
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const userMessage = chatInput.value.trim();
  if (!userMessage) return;

  addMessage(userMessage, "user");
  chatInput.value = "";

  // Show a temporary loading message while waiting for AI response
  addMessage("Thinking...", "bot");

  try {
    const botReply = await sendMessageToBackend(userMessage);

    // Replace "Thinking..." with the real bot response
    const loadingMessage = chatMessages.lastElementChild;
    loadingMessage.textContent = botReply;
  } catch (error) {
    const loadingMessage = chatMessages.lastElementChild;
    loadingMessage.textContent = `Error: ${error.message}`;
    console.error(error);
  }
});

// Initial welcome message
addMessage(
  "Hey! 😊 I'm your gym assistant. What can I help you with today?",
  "bot"
);
