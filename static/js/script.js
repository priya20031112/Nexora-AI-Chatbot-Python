
// ==================================
// NEXORA AI - JAVASCRIPT
// ==================================


// 1. GET HTML ELEMENTS

const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const messages = document.getElementById("messages");
const welcome = document.getElementById("welcome");

const sendBtn = document.getElementById("send-btn");
const stopBtn = document.getElementById("stop-btn");

const newChatBtn = document.getElementById("new-chat");
const historyList = document.getElementById("history-list");

const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");
const themeLabel = document.getElementById("theme-label");

const sidebar = document.getElementById("sidebar");
const menuBtn = document.getElementById("menu-btn");
const closeSidebar = document.getElementById("close-sidebar");
const overlay = document.getElementById("overlay");

const toast = document.getElementById("toast");


// 2. APPLICATION DATA

const STORAGE_KEY = "nexora_conversations";

let conversations = loadConversations();
let activeChatId = null;
let controller = null;
let isLoading = false;


// 3. LOAD AND SAVE HISTORY

function loadConversations() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function saveConversations() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(conversations)
        );
    } catch (error) {
        console.error("Storage error:", error);
        showToast("Unable to save more chat history.");
    }
}

function getActiveChat() {
    return conversations.find(chat => chat.id === activeChatId);
}


// 4. NOTIFICATION

let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2000);
}


// 5. SAFE TEXT FORMATTING

function escapeHTML(text) {
    return String(text).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function formatMessage(text) {

    const lines = escapeHTML(text).split("\n");

    let html = "";
    let inCode = false;
    let codeLines = [];
    let listType = null;

    function inline(text) {
        return text
            .replace(/`([^`]+)`/g, "<code>$1</code>")
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*(.*?)\*/g, "<em>$1</em>");
    }

    function closeList() {
        if (listType) {
            html += listType === "ul" ? "</ul>" : "</ol>";
            listType = null;
        }
    }

    for (const line of lines) {

        if (line.trim().startsWith("```")) {

            closeList();

            if (!inCode) {
                inCode = true;
                codeLines = [];
            } else {
                html += `<pre><code>${codeLines.join("\n")}</code></pre>`;
                inCode = false;
            }

            continue;
        }

        if (inCode) {
            codeLines.push(line);
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.+)/);

        if (heading) {
            closeList();
            const level = heading[1].length;
            html += `<h${level}>${inline(heading[2])}</h${level}>`;
            continue;
        }

        const bullet = line.match(/^\s*[-*]\s+(.+)/);
        const number = line.match(/^\s*\d+[.)]\s+(.+)/);

        if (bullet || number) {

            const type = bullet ? "ul" : "ol";

            if (listType !== type) {
                closeList();
                listType = type;
                html += `<${type}>`;
            }

            html += `<li>${inline(bullet ? bullet[1] : number[1])}</li>`;
            continue;
        }

        closeList();

        if (line.trim()) {
            html += `<p>${inline(line)}</p>`;
        }
    }

    closeList();

    if (inCode) {
        html += `<pre><code>${codeLines.join("\n")}</code></pre>`;
    }

    return html;
}


// 6. CREATE MESSAGE

function createMessage(message, index) {

    const wrapper = document.createElement("div");
    wrapper.className = `message ${message.role}`;

    const content = document.createElement("div");
    content.className = "message-content";

    const text = document.createElement("div");
    text.className = "message-text";

    if (message.role === "user") {

        text.textContent = message.content;
        content.appendChild(text);

    } else {

        const avatar = document.createElement("div");
        avatar.className = "message-avatar";
        avatar.textContent = "N";

        const name = document.createElement("div");
        name.className = "message-name";
        name.textContent = "Nexora AI";

        text.innerHTML = formatMessage(message.content);

        const actions = document.createElement("div");
        actions.className = "message-actions";

        const copy = document.createElement("button");
        copy.className = "action-btn";
        copy.textContent = "Copy";

        copy.addEventListener("click", async () => {
            try {
                await navigator.clipboard.writeText(message.content);
                showToast("Response copied!");
            } catch {
                showToast("Copy is not available in this browser.");
            }
        });

        actions.appendChild(copy);

        const chat = getActiveChat();

        if (
            chat &&
            index === chat.messages.length - 1 &&
            chat.messages.length >= 2
        ) {
            const regenerate = document.createElement("button");
            regenerate.className = "action-btn";
            regenerate.textContent = "Regenerate";

            regenerate.addEventListener("click", regenerateAnswer);

            actions.appendChild(regenerate);
        }

        content.append(name, text, actions);
        wrapper.appendChild(avatar);
    }

    wrapper.appendChild(content);

    return wrapper;
}


// 7. DISPLAY CHAT

function renderMessages() {

    messages.innerHTML = "";

    const chat = getActiveChat();

    if (!chat || chat.messages.length === 0) {
        welcome.hidden = false;
        return;
    }

    welcome.hidden = true;

    chat.messages.forEach((message, index) => {
        messages.appendChild(createMessage(message, index));
    });

    scrollBottom();
}

function scrollBottom() {
    const area = document.getElementById("chat-area");
    area.scrollTop = area.scrollHeight;
}


// 8. DISPLAY CHAT HISTORY

function renderHistory() {

    historyList.innerHTML = "";

    if (conversations.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-history";
        empty.textContent = "Your conversations will appear here.";
        historyList.appendChild(empty);
        return;
    }

    conversations.forEach(chat => {

        const button = document.createElement("button");
        button.className = "history-item";

        if (chat.id === activeChatId) {
            button.classList.add("active");
        }

        const icon = document.createElement("span");
        icon.textContent = "◷";

        const title = document.createElement("span");
        title.textContent = chat.title;

        button.append(icon, title);

        button.addEventListener("click", () => {

            if (isLoading) {
                showToast("Wait until the current response finishes.");
                return;
            }

            activeChatId = chat.id;

            renderMessages();
            renderHistory();
            closeMobileSidebar();
        });

        historyList.appendChild(button);
    });
}


// 9. CREATE NEW CHAT

function newChat() {

    if (isLoading) {
        stopResponse();
    }

    activeChatId = null;

    messages.innerHTML = "";
    welcome.hidden = false;

    userInput.value = "";
    userInput.style.height = "auto";

    renderHistory();
    closeMobileSidebar();

    userInput.focus();
}

newChatBtn.addEventListener("click", newChat);


// 10. ADD USER MESSAGE

function addUserMessage(message) {

    let chat = getActiveChat();

    if (!chat) {

        chat = {
            id: Date.now().toString(),
            title: message.slice(0, 35),
            messages: []
        };

        conversations.unshift(chat);
        activeChatId = chat.id;
    }

    chat.messages.push({
        role: "user",
        content: message
    });

    saveConversations();

    renderMessages();
    renderHistory();
}


// 11. TYPING ANIMATION

function showTyping() {

    removeTyping();

    const typing = document.createElement("div");
    typing.id = "typing";
    typing.className = "message assistant";

    typing.innerHTML = `
        <div class="message-avatar">N</div>
        <div class="message-content">
            <div class="message-name">Nexora AI</div>
            <div class="typing">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;

    messages.appendChild(typing);
    scrollBottom();
}

function removeTyping() {
    document.getElementById("typing")?.remove();
}


// 12. SEND REQUEST TO GEMINI

async function getAIResponse() {

    const chat = getActiveChat();

    if (!chat) return;

    isLoading = true;
    controller = new AbortController();

    sendBtn.disabled = true;
    stopBtn.hidden = false;

    showTyping();

    try {

        const lastMessage = chat.messages[chat.messages.length - 1];

        const response = await fetch("/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message: lastMessage.content
            }),

            signal: controller.signal

        });

        if (!response.ok) {
            throw new Error(`Server error: ${response.status}`);
        }

        const data = await response.json();

        if (!data.response) {
            throw new Error("Empty AI response");
        }

        chat.messages.push({
            role: "assistant",
            content: data.response
        });

        saveConversations();

        removeTyping();
        renderMessages();
        renderHistory();

    } catch (error) {

        removeTyping();

        if (error.name === "AbortError") {
            showToast("Response stopped.");
        } else {

            console.error("Nexora AI:", error);

            chat.messages.push({
                role: "assistant",
                content: "Sorry! Something went wrong. Please try again."
            });

            saveConversations();
            renderMessages();
        }

    } finally {

        isLoading = false;
        controller = null;

        sendBtn.disabled = false;
        stopBtn.hidden = true;

        userInput.focus();
    }
}


// 13. SEND MESSAGE

async function sendMessage(message) {

    if (!message.trim() || isLoading) return;

    addUserMessage(message.trim());

    userInput.value = "";
    userInput.style.height = "auto";

    await getAIResponse();
}

chatForm.addEventListener("submit", event => {

    event.preventDefault();

    sendMessage(userInput.value);

});


// 14. REGENERATE RESPONSE

async function regenerateAnswer() {

    if (isLoading) return;

    const chat = getActiveChat();

    if (!chat || chat.messages.length < 2) return;

    if (chat.messages[chat.messages.length - 1].role === "assistant") {
        chat.messages.pop();
    }

    saveConversations();
    renderMessages();

    await getAIResponse();
}


// 15. STOP RESPONSE

function stopResponse() {
    controller?.abort();
}

stopBtn.addEventListener("click", stopResponse);


// 16. KEYBOARD SHORTCUTS

userInput.addEventListener("keydown", event => {

    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        chatForm.requestSubmit();
    }

});

userInput.addEventListener("input", () => {

    userInput.style.height = "auto";

    userInput.style.height =
        Math.min(userInput.scrollHeight, 140) + "px";

});


// 17. QUICK PROMPTS

document.querySelectorAll(".suggestion").forEach(button => {

    button.addEventListener("click", () => {

        if (isLoading) return;

        userInput.value = button.dataset.prompt;
        chatForm.requestSubmit();

    });

});


// 18. DARK AND LIGHT MODE

function applyTheme(theme) {

    document.body.classList.toggle("dark", theme === "dark");

    themeIcon.textContent = theme === "dark" ? "☀" : "☾";

    themeLabel.textContent =
        theme === "dark" ? "Light appearance" : "Dark appearance";

    localStorage.setItem("nexora_theme", theme);
}

applyTheme(localStorage.getItem("nexora_theme") || "light");

themeToggle.addEventListener("click", () => {

    const dark = document.body.classList.contains("dark");

    applyTheme(dark ? "light" : "dark");

});


// 19. MOBILE SIDEBAR

function closeMobileSidebar() {
    sidebar.classList.remove("open");
    overlay.classList.remove("active");
}

menuBtn.addEventListener("click", () => {
    sidebar.classList.add("open");
    overlay.classList.add("active");
});

closeSidebar.addEventListener("click", closeMobileSidebar);
overlay.addEventListener("click", closeMobileSidebar);


// 20. START APPLICATION

function initialize() {

    if (conversations.length > 0) {

        activeChatId = conversations[0].id;
        renderMessages();

    } else {

        welcome.hidden = false;

    }

    renderHistory();
}

initialize();
