const statusEl = document.getElementById("status");

function updateUI() {
  chrome.storage.local.get(["logs"], (data) => {
    const logs = data.logs || [
      'Prêt. Ouvre "Mes annonces" et clique sur Lancer.',
    ];
    statusEl.innerHTML = logs
      .slice(-20)
      .map((l) => `<div>> ${l}</div>`)
      .join("");
    statusEl.scrollTop = statusEl.scrollHeight;
  });
}

chrome.storage.onChanged.addListener(() => updateUI());

document.getElementById("btnStartAuto").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab || !tab.url.includes("leboncoin.fr")) {
    alert(
      "Ouvre d’abord la page https://www.leboncoin.fr/compte/part/mes-annonces",
    );
    return;
  }

  const initialState = {
    phase: "EXTRACT_LINKS",
    queue: [],
    links: [],
    currentIndex: 0,
    stepDone: {},
  };

  await chrome.storage.local.set({
    botState: initialState,
    logs: ["Initialisation du robot sur la page active..."],
  });

  // Tente d'envoyer le signal directement au content script déjà présent
  chrome.tabs.sendMessage(tab.id, { action: "START_BOT" }, async (response) => {
    if (chrome.runtime.lastError) {
      // Si l'onglet était ouvert AVANT l'installation de l'extension, on injecte le script manuellement
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });
    }
  });
});

document.getElementById("btnStop").addEventListener("click", async () => {
  await chrome.storage.local.set({
    botState: { phase: "IDLE", queue: [], currentIndex: 0 },
  });
  chrome.storage.local.get(["logs"], (data) => {
    const logs = data.logs || [];
    logs.push("🛑 ARRÊT MANUEL.");
    chrome.storage.local.set({ logs });
  });
});

updateUI();
