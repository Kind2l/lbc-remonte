(function () {
  if (window.lbcBotLoaded) {
    if (window.runLbcBot) window.runLbcBot();
    return;
  }
  window.lbcBotLoaded = true;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function setStepUI(step, detail = "", mode = "running") {
    await chrome.storage.local.set({
      uiStatus: { step, detail, mode },
    });
  }

  async function addLog(msg) {
    const data = await chrome.storage.local.get(["logs"]);
    const logs = data.logs || [];
    logs.push(msg);
    await chrome.storage.local.set({ logs });
  }

  function setReactValue(element, value) {
    if (!element || value === undefined || value === null) return false;
    const prototype = Object.getPrototypeOf(element);
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (setter) {
      setter.call(element, value);
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
      element.dispatchEvent(new Event("blur", { bubbles: true }));
      return true;
    }
    return false;
  }

  function clickButtonByText(texts) {
    const buttons = Array.from(
      document.querySelectorAll('button, a[role="button"]'),
    );
    for (const txt of texts) {
      const target = buttons.find(
        (b) =>
          b.innerText &&
          b.innerText.toLowerCase().includes(txt.toLowerCase()) &&
          !b.disabled,
      );
      if (target) {
        target.click();
        return true;
      }
    }
    return false;
  }

  async function urlToBase64(url) {
    const res = await fetch(url);
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  }

  function showPageBanner(message, isWarning = false) {
    let banner = document.getElementById("lbc-bot-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "lbc-bot-banner";
      banner.style.cssText = `
        position: fixed; bottom: 20px; right: 20px; z-index: 999999;
        padding: 14px 18px; border-radius: 10px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px; font-weight: 600; box-shadow: 0 6px 20px rgba(0,0,0,0.18);
        transition: all 0.25s ease; max-width: 340px; line-height: 1.4;
      `;
      document.body.appendChild(banner);
    }
    banner.style.background = isWarning ? "#ec5a13" : "#1a202c";
    banner.style.color = "#ffffff";
    banner.style.border = isWarning ? "2px solid #ffffff" : "1px solid #2d3748";
    banner.innerText = message;
  }

  window.runLbcBot = async function () {
    const storage = await chrome.storage.local.get(["botState"]);
    const state = storage.botState;
    if (!state || state.phase === "IDLE") return;

    // =========================================================================
    // PHASE 1 : RECHERCHE DES ANNONCES
    // =========================================================================
    if (state.phase === "EXTRACT_LINKS") {
      if (!window.location.href.includes("/mes-annonces")) {
        window.location.href =
          "https://www.leboncoin.fr/compte/part/mes-annonces";
        return;
      }

      await setStepUI(
        "Recherche des annonces",
        "Lecture de la liste en cours",
        "running",
      );
      showPageBanner("LBC Remonte : Recherche de vos annonces...");

      let links = [];
      for (let attempt = 0; attempt < 10; attempt++) {
        const allAnchors = Array.from(document.querySelectorAll("a[href]"));
        links = allAnchors
          .map((a) => a.href)
          .filter((href) => /\/(ad|vi)\/[a-z0-9_-]*\/?\d+/i.test(href))
          .map((href) => href.split("?")[0])
          .filter((v, i, a) => a.indexOf(v) === i);

        if (links.length > 0) break;
        await sleep(1000);
      }

      if (links.length === 0) {
        await setStepUI(
          "Aucune annonce détectée",
          "Vérifiez que vous avez des annonces actives",
          "",
        );
        await addLog("Aucune annonce trouvée sur cette page.");
        await chrome.storage.local.set({ botState: { phase: "IDLE" } });
        return;
      }

      await addLog(`${links.length} annonce(s) trouvée(s).`);
      state.links = links;
      state.currentIndex = 0;
      state.queue = [];
      state.phase = "EXTRACT_DATA";
      await chrome.storage.local.set({ botState: state });

      await sleep(1000);
      window.location.href = links[0];
      return;
    }

    // =========================================================================
    // PHASE 2 : SAUVEGARDE DES INFORMATIONS ET DES PHOTOS
    // =========================================================================
    if (state.phase === "EXTRACT_DATA") {
      await sleep(2000);
      const idx = state.currentIndex;
      const progress = `Annonce ${idx + 1} sur ${state.links.length}`;

      await setStepUI("Sauvegarde des informations", progress, "running");
      showPageBanner(
        `Sauvegarde des informations (${idx + 1}/${state.links.length})...`,
      );

      try {
        const nextScript = document.getElementById("__NEXT_DATA__");
        if (!nextScript) throw new Error("Données de page introuvables");

        const json = JSON.parse(nextScript.textContent);
        const ad = json.props?.pageProps?.ad;
        if (!ad) throw new Error("Contenu de l’annonce vide");

        const imageUrls = ad.images?.urls_large || ad.images?.urls || [];
        await setStepUI(
          "Copie des photos",
          `${ad.subject} (${imageUrls.length} photo(s))`,
          "running",
        );
        showPageBanner(`Copie de ${imageUrls.length} photo(s) : ${ad.subject}`);

        const imagesBase64 = [];
        for (const u of imageUrls) {
          try {
            imagesBase64.push(await urlToBase64(u));
          } catch (e) {}
        }

        state.queue.push({
          id: ad.list_id,
          url: window.location.href,
          subject: ad.subject,
          body: ad.body,
          price: ad.price ? ad.price[0] : 0,
          category_name: ad.category_name || "",
          imagesBase64,
        });

        await addLog(
          `Annonce sauvegardée : "${ad.subject}" (${imagesBase64.length} photo(s)).`,
        );
      } catch (e) {
        await addLog(`Erreur lors de l’extraction (${e.message}).`);
      }

      if (idx + 1 < state.links.length) {
        state.currentIndex = idx + 1;
        await chrome.storage.local.set({ botState: state });
        window.location.href = state.links[idx + 1];
      } else {
        state.phase = "DELETE_ADS";
        state.currentIndex = 0;
        await chrome.storage.local.set({ botState: state });
        await addLog("Sauvegarde terminée. Passage à la suppression.");
        window.location.href =
          "https://www.leboncoin.fr/compte/part/mes-annonces";
      }
      return;
    }

    // =========================================================================
    // PHASE 3 : SUPPRESSION DES ANCIENNES ANNONCES
    // =========================================================================
    if (
      state.phase === "DELETE_ADS" &&
      window.location.href.includes("/mes-annonces")
    ) {
      await sleep(2500);

      if (state.currentIndex >= state.queue.length) {
        state.phase = "REPUBLISH";
        state.currentIndex = 0;
        state.stepDone = {};
        await chrome.storage.local.set({ botState: state });
        await addLog("Suppression terminée. Début de la republication.");
        window.location.href = "https://www.leboncoin.fr/deposer-une-annonce";
        return;
      }

      const targetAd = state.queue[state.currentIndex];
      const progress = `Annonce ${state.currentIndex + 1}/${state.queue.length} : ${targetAd.subject}`;
      await setStepUI("Suppression de l’annonce", progress, "running");
      showPageBanner(`Suppression : ${targetAd.subject}`);
      await addLog(`Suppression : ${targetAd.subject}`);

      const adLink = Array.from(document.querySelectorAll("a[href]")).find(
        (a) =>
          a.href.includes(targetAd.id) ||
          (a.innerText && a.innerText.includes(targetAd.subject)),
      );

      let card = adLink
        ? adLink.closest("article, li, [data-qa-id]") ||
          adLink.parentElement?.parentElement
        : null;

      if (card) {
        const delBtn = Array.from(card.querySelectorAll("button, a")).find(
          (b) => b.innerText && b.innerText.toLowerCase().includes("supprimer"),
        );
        if (delBtn) {
          delBtn.click();
          await sleep(1500);
          clickButtonByText([
            "autre raison",
            "je ne souhaite plus",
            "supprimer l'annonce",
            "confirmer",
            "supprimer",
          ]);
          await sleep(1500);
          clickButtonByText(["supprimer", "valider", "confirmer"]);
          await sleep(2500);
        } else {
          await addLog("Bouton Supprimer introuvable pour cette annonce.");
        }
      }

      state.currentIndex += 1;
      await chrome.storage.local.set({ botState: state });
      window.location.reload();
      return;
    }

    // =========================================================================
    // PHASE 4 : REPUBLICATION UNE À UNE
    // =========================================================================
    if (state.phase === "REPUBLISH") {
      await sleep(2000);
      const ad = state.queue[state.currentIndex];
      if (!ad) {
        await setStepUI(
          "Cycle terminé",
          "Toutes les annonces ont été republiées",
          "done",
        );
        await addLog("Toutes les annonces ont été republiées.");
        await chrome.storage.local.set({ botState: { phase: "IDLE" } });
        return;
      }

      const adLabel = `Annonce ${state.currentIndex + 1}/${state.queue.length} : ${ad.subject}`;

      if (
        document.body.innerText.includes(
          "Votre annonce est en cours de vérification",
        ) ||
        document.body.innerText.includes("Votre annonce est en ligne") ||
        window.location.href.includes("confirmation")
      ) {
        await setStepUI("Annonce publiée", adLabel, "done");
        await addLog(`Publiée : "${ad.subject}"`);
        state.currentIndex += 1;
        state.stepDone = {};
        await chrome.storage.local.set({ botState: state });
        await sleep(3000);
        if (state.currentIndex < state.queue.length) {
          window.location.href = "https://www.leboncoin.fr/deposer-une-annonce";
        } else {
          await setStepUI(
            "Cycle complet terminé",
            `${state.queue.length} annonce(s) remontée(s)`,
            "done",
          );
          await addLog("Remontée terminée avec succès.");
          await chrome.storage.local.set({ botState: { phase: "IDLE" } });
          window.location.href =
            "https://www.leboncoin.fr/compte/part/mes-annonces";
        }
        return;
      }

      const formInterval = setInterval(async () => {
        // 1. Saisie du Titre
        const titleInput = document.querySelector(
          'input[name="subject"], input[id*="subject"]',
        );
        if (titleInput && !titleInput.value) {
          await setStepUI("Ajout du titre", adLabel, "running");
          showPageBanner(`Ajout du titre : ${ad.subject}`);
          setReactValue(titleInput, ad.subject);
          await sleep(800);
          clickButtonByText(["continuer", "suivant"]);
          return;
        }

        // 2. Sélection de la Catégorie
        const pageText = document.body.innerText;
        const isCategoryScreen =
          pageText.includes("Choisissez une catégorie") ||
          pageText.includes("Catégorie") ||
          document.querySelector('[data-qa-id*="category"]');

        if (isCategoryScreen && !state.stepDone.cat) {
          const suggestions = Array.from(
            document.querySelectorAll(
              '[data-qa-id*="category-suggestion"] button, input[type="radio"][name*="category"]',
            ),
          );

          if (suggestions.length > 0) {
            const exactMatch = suggestions.find((el) =>
              el.innerText
                ?.toLowerCase()
                .includes(ad.category_name.toLowerCase()),
            );
            const chosen = exactMatch || suggestions[0];
            chosen.click();
            state.stepDone.cat = true;
            await setStepUI("Catégorie sélectionnée", adLabel, "running");
            await sleep(800);
            clickButtonByText(["continuer", "suivant"]);
            return;
          } else {
            const hint = ad.category_name
              ? ` (Ancienne : ${ad.category_name})`
              : "";
            await setStepUI(
              "Action requise : Choisir la catégorie",
              `Sélectionnez manuellement la catégorie${hint}`,
              "action-required",
            );
            showPageBanner(
              `Action manuelle requise : sélectionnez la catégorie${hint}. L'extension reprendra automatiquement ensuite.`,
              true,
            );
            return;
          }
        }

        // 3. Ajout de la description
        const bodyInput = document.querySelector(
          'textarea[name="body"], textarea[id*="body"]',
        );
        if (bodyInput && !bodyInput.value) {
          state.stepDone.cat = true;
          await setStepUI("Ajout des informations", adLabel, "running");
          showPageBanner("Ajout de la description...");
          setReactValue(bodyInput, ad.body);
          await sleep(800);
          clickButtonByText(["continuer", "suivant"]);
          return;
        }

        // 4. Ajout du prix
        const priceInput = document.querySelector(
          'input[name="price"], input[id*="price"]',
        );
        if (priceInput && !priceInput.value) {
          await setStepUI(
            "Ajout du prix",
            `${adLabel} (${ad.price} €)`,
            "running",
          );
          showPageBanner(`Saisie du prix : ${ad.price} €`);
          setReactValue(priceInput, ad.price);
          await sleep(800);
          clickButtonByText(["continuer", "suivant"]);
          return;
        }

        // 5. Envoi des photos
        const fileInput = document.querySelector('input[type="file"]');
        if (fileInput && !state.stepDone.photos && ad.imagesBase64.length > 0) {
          state.stepDone.photos = true;
          await setStepUI(
            "Envoi des photos",
            `${ad.imagesBase64.length} photo(s) pour ${ad.subject}`,
            "running",
          );
          showPageBanner(
            `Envoi de ${ad.imagesBase64.length} photo(s) en cours...`,
          );

          const dt = new DataTransfer();
          for (let i = 0; i < ad.imagesBase64.length; i++) {
            const res = await fetch(ad.imagesBase64[i]);
            const blob = await res.blob();
            dt.items.add(
              new File([blob], `photo_${i + 1}.jpg`, { type: "image/jpeg" }),
            );
          }
          fileInput.files = dt.files;
          fileInput.dispatchEvent(new Event("change", { bubbles: true }));
          await addLog(`${ad.imagesBase64.length} photo(s) ajoutée(s).`);
          await sleep(3000);
          clickButtonByText(["continuer", "suivant"]);
          return;
        }

        // 6. Étapes intermédiaires
        if (
          pageText.includes("Votre adresse") ||
          pageText.includes("Remise en main propre")
        ) {
          await setStepUI(
            "Validation adresse et livraison",
            adLabel,
            "running",
          );
          clickButtonByText(["continuer", "suivant"]);
          return;
        }

        // 7. Validation finale
        if (
          pageText.includes("Déposer sans booster") ||
          pageText.includes("Publier l'annonce")
        ) {
          clearInterval(formInterval);
          await setStepUI("Publication finale", adLabel, "running");
          showPageBanner("Publication de l’annonce en cours...");
          clickButtonByText([
            "déposer sans booster",
            "publier l'annonce",
            "valider",
          ]);
        }
      }, 2000);
    }
  };

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === "START_BOT") {
      window.runLbcBot();
    }
  });

  window.runLbcBot();
})();
