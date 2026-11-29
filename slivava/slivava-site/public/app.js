const countEl = document.getElementById("count");
const button = document.getElementById("join");
const statusEl = document.getElementById("status");

async function refreshCount() {
  try {
    const response = await fetch("/api/count");
    const data = await response.json();
    countEl.textContent = Number(data.count).toLocaleString("ru-RU");
  } catch {
    countEl.textContent = "—";
    statusEl.textContent = "не удалось загрузить счетчик";
  }
}

button.addEventListener("click", async () => {
  button.disabled = true;
  statusEl.textContent = "записываем тебя в сливы…";
  try {
    const response = await fetch("/api/join", { method: "POST" });
    const data = await response.json();
    countEl.textContent = Number(data.count).toLocaleString("ru-RU");
    statusEl.textContent = data.alreadyJoined
      ? "с этого IP уже вступали. слива уже учтена"
      : "официально: ты слива 🍇";
  } catch {
    statusEl.textContent = "ошибка соединения, попробуй еще раз";
  } finally {
    button.disabled = false;
  }
});

refreshCount();
