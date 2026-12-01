const $ = (id) => document.getElementById(id);
const chatIdKey = "agentos_chat_id";
let chatId = localStorage.getItem(chatIdKey) || crypto.randomUUID();
localStorage.setItem(chatIdKey, chatId);

function showLogin(show) { $("login").classList.toggle("hidden", !show); }
function addMessage(role, text) {
  const node = document.createElement("div");
  node.className = `message ${role}`;
  const label = document.createElement("div");
  label.className = "role";
  label.textContent = role === "user" ? "YOU" : "AGENTOS";
  const body = document.createElement("p");
  body.textContent = text;
  node.append(label, body);
  $("conversation").append(node);
  node.scrollIntoView({ behavior: "smooth", block: "end" });
  return body;
}
async function checkAuth() {
  try {
    const r = await fetch("/api/me");
    if (!r.ok) return showLogin(true);
    const data = await r.json();
    $("model-name").textContent = `Claude · ${data.model}`;
    showLogin(false);
  } catch { showLogin(true); }
}
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-error").textContent = "";
  const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: $("password").value }) });
  const data = await r.json();
  if (!r.ok) { $("login-error").textContent = data.error || "Login gagal"; return; }
  $("password").value = "";
  await checkAuth();
});
$("logout").addEventListener("click", async () => { await fetch("/api/logout", { method: "POST" }); showLogin(true); });
$("new-chat").addEventListener("click", () => {
  chatId = crypto.randomUUID(); localStorage.setItem(chatIdKey, chatId);
  $("conversation").replaceChildren(); $("intro").classList.remove("hidden");
});
document.querySelectorAll(".suggestion").forEach(b => b.addEventListener("click", () => {
  $("message").value = b.dataset.prompt || ""; $("message").focus();
}));
$("message").addEventListener("keydown", e => {
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("composer").requestSubmit(); }
});
$("composer").addEventListener("submit", async (e) => {
  e.preventDefault();
  const message = $("message").value.trim();
  if (!message) return;
  $("message").value = "";
  $("intro").classList.add("hidden");
  addMessage("user", message);
  const output = addMessage("agent", "Thinking and working…");
  $("send").disabled = true;
  try {
    const r = await fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatId, message })
    });
    const data = await r.json();
    if (r.status === 401) { showLogin(true); output.textContent = "Session expired. Please sign in again."; return; }
    if (!r.ok) throw new Error(data.error || "Agent request failed");
    output.textContent = data.answer || "No response";
    if (typeof data.costUsd === "number") {
      const meta = document.createElement("div"); meta.className = "role";
      meta.style.marginTop = "12px";
      meta.textContent = `EST. API COST $${data.costUsd.toFixed(4)} · ${data.turns ?? "?"} TURNS`;
      output.parentElement.append(meta);
    }
  } catch (err) { output.textContent = `Error: ${err.message}`; }
  finally { $("send").disabled = false; $("message").focus(); }
});
checkAuth();
