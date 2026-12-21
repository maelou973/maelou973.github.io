
(() => {
  const $ = id => document.getElementById(id);

  const stage = $("stage");
  const refImg = $("referenceLayer");
  const coinImg = $("coinLayer");

  const bookSelect = $("bookSelect");
  const referenceSelect = $("referenceSelect");
  const addButton = $("addReference");
  const comparisonList = $("comparisonList");

  // --------------------------------------------------
  // ÉTAT DU COMPARATEUR
  // --------------------------------------------------

  const state = {
    ref: {
      base: 1,
      zoom: 1
    },

    coin: {
      base: 1,
      zoom: 1,
      x: 0,
      y: 0,
      rotation: 0,
      opacity: 0.5
    },

    books: [],
    currentBook: null,
    currentReferences: [],
    selectedReferences: [],
    activeReference: null,

    dragging: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0
  };

  // Réglages initiaux attribués à chaque référence.
  function createSettings() {
    return {
      refZoom: 1,
      coin: {
        zoom: 1,
        x: 0,
        y: 0,
        rotation: 0,
        opacity: 0.5
      }
    };
  }

  // Récupère les réglages de la référence actuellement active.
  function currentCoinSettings() {
    const item = state.selectedReferences.find(
      reference => reference.key === state.activeReference
    );

    return item ? item.settings.coin : state.coin;
  }
  // --------------------------------------------------
  // CHARGEMENT DE LA BIBLIOTHÈQUE
  // --------------------------------------------------

  async function loadLibrary() {
    try {
      const response = await fetch("donnees/index.json");

      if (!response.ok) {
        throw new Error("Impossible de trouver donnees/index.json");
      }

      const data = await response.json();

      state.books = data.books || [];

      bookSelect.innerHTML =
        '<option value="">Choisir un livre…</option>';

      state.books.forEach(book => {
        const option = document.createElement("option");

        option.value = book.id;
        option.textContent = book.name;

        bookSelect.appendChild(option);
      });

      $("libraryStatus").textContent =
        state.books.length + " livre(s) disponible(s).";

      if (state.books.length === 0) {
        $("libraryStatus").textContent =
          "Aucun livre dans la bibliothèque.";
      }

    } catch (error) {
      console.error(error);

      $("libraryStatus").textContent =
        "Erreur lors du chargement de la bibliothèque.";

      bookSelect.innerHTML =
        '<option value="">Bibliothèque inaccessible</option>';
    }
  }

  // --------------------------------------------------
  // CHARGEMENT DES RÉFÉRENCES D'UN LIVRE
  // --------------------------------------------------

  async function loadBook(bookId) {
    const book = state.books.find(item => item.id === bookId);

    state.currentBook = book || null;
    state.currentReferences = [];

    referenceSelect.innerHTML =
      '<option value="">Chargement des références…</option>';

    referenceSelect.disabled = true;
    addButton.disabled = true;

    if (!book) {
      referenceSelect.innerHTML =
        '<option value="">Choisir un livre d’abord…</option>';
      return;
    }

    try {
      const url =
        "donnees/" +
        encodeURIComponent(book.folder) +
        "/index.json";

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error("Impossible de trouver l'index du livre.");
      }

      const data = await response.json();

      state.currentReferences = data.references || [];

      referenceSelect.innerHTML =
        '<option value="">Choisir une référence…</option>';

      state.currentReferences.forEach(reference => {
        // Accepte un identifiant simple ou un objet.
        const item = typeof reference === "string"
          ? { id: reference, label: reference }
          : reference;

        const option = document.createElement("option");

        option.value = item.id;
        option.textContent = item.label || item.id;

        referenceSelect.appendChild(option);
      });

      referenceSelect.disabled =
        state.currentReferences.length === 0;

      $("libraryStatus").textContent =
        book.name + " : " +
        state.currentReferences.length +
        " référence(s) disponible(s).";

    } catch (error) {
      console.error(error);

      referenceSelect.innerHTML =
        '<option value="">Erreur de chargement</option>';

      $("libraryStatus").textContent =
        "Impossible de charger les références de " + book.name + ".";
    }
  }

  bookSelect.addEventListener("change", () => {
    loadBook(bookSelect.value);
  });

  referenceSelect.addEventListener("change", () => {
    addButton.disabled = !referenceSelect.value;
  });

  // --------------------------------------------------
  // AJOUT D'UNE RÉFÉRENCE À LA SÉLECTION
  // --------------------------------------------------

  addButton.addEventListener("click", () => {
    const book = state.currentBook;
    const id = referenceSelect.value;

    if (!book || !id) return;

    const rawReference = state.currentReferences.find(reference =>
      (typeof reference === "string" ? reference : reference.id) === id
    );

    if (!rawReference) return;

    const reference = typeof rawReference === "string"
      ? { id: rawReference, label: rawReference }
      : rawReference;

    // Chaque référence possède une identité unique,
    // même si deux livres utilisent le même identifiant.
    const key = book.id + ":" + reference.id;

    const alreadyAdded = state.selectedReferences.some(
      item => item.key === key
    );

    if (alreadyAdded) {
      activateReference(key);
      return;
    }

    const image = reference.image ||
      "donnees/" +
      encodeURIComponent(book.folder) +
      "/" +
      encodeURIComponent(reference.id) +
      ".jpg";

    const item = {
      key,
      bookId: book.id,
      bookName: book.name,
      id: reference.id,
      label: reference.label || reference.id,
      image,
      settings: createSettings(),
      local: false
    };

    state.selectedReferences.push(item);

    renderComparisonList();
    activateReference(key);
  });

  // --------------------------------------------------
  // AFFICHAGE DE LA LISTE DE COMPARAISON
  // --------------------------------------------------

  function renderComparisonList() {
    comparisonList.innerHTML = "";

    $("selectionCount").textContent =
      state.selectedReferences.length +
      (state.selectedReferences.length > 1
        ? " références"
        : " référence");

    if (state.selectedReferences.length === 0) {
      comparisonList.innerHTML =
        '<p class="selection-empty">' +
        "Aucune référence ajoutée pour le moment." +
        "</p>";
      return;
    }

    state.selectedReferences.forEach(item => {
      const row = document.createElement("div");

      row.className = "comparison-item";

      if (item.key === state.activeReference) {
        row.classList.add("active");
      }

      const selectButton = document.createElement("button");

      selectButton.type = "button";
      selectButton.className = "comparison-item-select";

      const title = document.createElement("strong");
      title.textContent = item.label;

      const book = document.createElement("span");
      book.textContent = item.bookName;

      selectButton.append(title, book);

      selectButton.addEventListener("click", () => {
        activateReference(item.key);
      });

      const removeButton = document.createElement("button");

      removeButton.type = "button";
      removeButton.className = "remove-reference";
      removeButton.textContent = "×";
      removeButton.title = "Retirer cette référence";
      removeButton.setAttribute(
        "aria-label",
        "Retirer " + item.label
      );

      removeButton.addEventListener("click", () => {
        removeReference(item.key);
      });

      row.append(selectButton, removeButton);
      comparisonList.appendChild(row);
    });
  }

  // --------------------------------------------------
  // CHANGEMENT DE RÉFÉRENCE ACTIVE
  // --------------------------------------------------

  function activateReference(key) {
    const item = state.selectedReferences.find(
      reference => reference.key === key
    );

    if (!item) return;

    state.activeReference = key;

    // Restauration des réglages de cette référence.
    state.ref.zoom = item.settings.refZoom;

    $("referenceZoom").value = state.ref.zoom * 100;
    $("referenceZoomValue").textContent =
      Math.round(state.ref.zoom * 100) + " %";

    const coin = item.settings.coin;

    $("coinZoom").value = coin.zoom * 100;
    $("coinZoomValue").textContent =
      Math.round(coin.zoom * 100) + " %";

    $("coinOpacity").value = coin.opacity * 100;
    $("coinOpacityValue").textContent =
      Math.round(coin.opacity * 100) + " %";

    $("coinRotation").value = coin.rotation;
    $("coinRotationValue").textContent =
      coin.rotation + "°";

    showImage(
      refImg,
      item.image,
      $("referenceName"),
      item.bookName + " — " + item.label
    );

    renderComparisonList();
  }

  // --------------------------------------------------
  // SUPPRESSION D'UNE RÉFÉRENCE
  // --------------------------------------------------

  function removeReference(key) {
    const index = state.selectedReferences.findIndex(
      item => item.key === key
    );

    if (index === -1) return;

    const wasActive = state.activeReference === key;

    const removedItem = state.selectedReferences[index];

    if (removedItem.local) {
      URL.revokeObjectURL(removedItem.image);
    }

    state.selectedReferences.splice(index, 1);
        
    if (
      state.selectedReferences[index] &&
      state.selectedReferences[index].local
    ) {
      URL.revokeObjectURL(
        state.selectedReferences[index].image
      );
    }

    if (wasActive) {
      state.activeReference = null;

      if (state.selectedReferences.length > 0) {
        const nextIndex = Math.min(
          index,
          state.selectedReferences.length - 1
        );

        activateReference(
          state.selectedReferences[nextIndex].key
        );
      } else {
        refImg.removeAttribute("src");
        refImg.style.display = "none";

        $("referenceName").textContent =
          "Aucune image sélectionnée";

        $("referenceZoom").value = 100;
        $("referenceZoomValue").textContent = "100 %";

        state.ref.zoom = 1;
        updateEmptyMessage();
      }
    }

    renderComparisonList();
  }

  // --------------------------------------------------
  // CHARGEMENT DES IMAGES
  // --------------------------------------------------

  function updateEmptyMessage() {
    const hasImage =
      Boolean(refImg.getAttribute("src")) ||
      Boolean(coinImg.getAttribute("src"));

    $("emptyMessage").style.display =
      hasImage ? "none" : "flex";
  }

  function showImage(img, url, nameEl, name) {
    // Réinitialise les anciens gestionnaires pour éviter
    // qu'une ancienne image ne modifie le nom affiché.
    img.onload = null;
    img.onerror = null;

    img.onload = () => {
      nameEl.textContent = name;

      calculateBases();
      render();
      updateEmptyMessage();
    };

    img.onerror = () => {
      nameEl.textContent = name + " — image introuvable";
      img.style.display = "none";
      updateEmptyMessage();
    };

    img.style.display = "block";
    img.src = url;

    updateEmptyMessage();
  }

  function loadLocal(input, img, nameEl, kind) {
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];

      if (!file) return;

      const url = URL.createObjectURL(file);

      if (kind === "coin") {
        state.coin.x = 0;
        state.coin.y = 0;

        showImage(img, url, nameEl, file.name);
      }

      if (kind === "ref") {
        const key = "local:" + Date.now();

        const item = {
          key,
          bookId: "local",
          bookName: "Image importée",
          id: key,
          label: file.name,
          image: url,
          settings: createSettings(),
          local: true
        };

        state.selectedReferences.push(item);

        renderComparisonList();
        activateReference(key);
      }
    });
  }

  loadLocal(
    $("coinInput"),
    coinImg,
    $("coinName"),
    "coin"
  );

  loadLocal(
    $("referenceInput"),
    refImg,
    $("referenceName"),
    "ref"
  );

  // --------------------------------------------------
  // DIMENSIONS AUTOMATIQUES
  // --------------------------------------------------

  function calculateBases() {
    const rect = stage.getBoundingClientRect();

    const maxW = rect.width * 0.88;
    const maxH = rect.height * 0.88;

    [refImg, coinImg].forEach((img, index) => {
      if (!img.naturalWidth || !img.naturalHeight) return;

      const fit = Math.min(
        maxW / img.naturalWidth,
        maxH / img.naturalHeight
      );

      if (index === 0) {
        state.ref.base = fit;
      } else {
        state.coin.base = fit;
      }
    });
  }

  // --------------------------------------------------
  // AFFICHAGE ET TRANSFORMATIONS
  // --------------------------------------------------

  function transform(img, base, zoom, x, y, rotation) {
    const width = img.naturalWidth * base * zoom;
    const height = img.naturalHeight * base * zoom;

    img.style.width = width + "px";
    img.style.height = height + "px";

    img.style.transform =
      `translate(-50%, -50%)
       translate(${x}px, ${y}px)
       rotate(${rotation}deg)`;
  }

  function render() {
    if (refImg.naturalWidth) {
      transform(
        refImg,
        state.ref.base,
        state.ref.zoom,
        0,
        0,
        0
      );
    }

    if (coinImg.naturalWidth) {
      const coin = currentCoinSettings();

      transform(
        coinImg,
        state.coin.base,
        coin.zoom,
        coin.x,
        coin.y,
        coin.rotation
      );

      coinImg.style.opacity = coin.opacity;
    }
  }

  // --------------------------------------------------
  // RÉGLAGES
  // --------------------------------------------------

  function bindRange(id, output, formatter, callback) {
    $(id).addEventListener("input", event => {
      const value = Number(event.target.value);

      $(output).textContent = formatter(value);

      callback(value);

      render();
    });
  }

  bindRange(
    "referenceZoom",
    "referenceZoomValue",
    value => value + " %",
    value => {
      state.ref.zoom = value / 100;

      const item = state.selectedReferences.find(
        reference => reference.key === state.activeReference
      );

      if (item) item.settings.refZoom = state.ref.zoom;
    }
  );

  bindRange(
    "coinZoom",
    "coinZoomValue",
    value => value + " %",
    value => currentCoinSettings().zoom = value / 100
  );

  bindRange(
    "coinOpacity",
    "coinOpacityValue",
    value => value + " %",
    value => currentCoinSettings().opacity = value / 100
  );

  bindRange(
    "coinRotation",
    "coinRotationValue",
    value => value + "°",
    value => currentCoinSettings().rotation = value
  );

  // --------------------------------------------------
  // DÉPLACEMENT DE TA MONNAIE
  // --------------------------------------------------

  coinImg.addEventListener("dragstart", event => {
    event.preventDefault();
  });

  coinImg.addEventListener("pointerdown", event => {
    if (!coinImg.naturalWidth) return;

    event.preventDefault();

    state.dragging = true;
    state.pointerId = event.pointerId;

    state.startX = event.clientX;
    state.startY = event.clientY;

    const coin = currentCoinSettings();

    state.originX = coin.x;
    state.originY = coin.y;

    coinImg.setPointerCapture(event.pointerId);
  });

  coinImg.addEventListener("pointermove", event => {
    if (!state.dragging) return;

    if (event.pointerId !== state.pointerId) return;

    const coin = currentCoinSettings();

    coin.x = state.originX + event.clientX - state.startX;
    coin.y = state.originY + event.clientY - state.startY;

    render();
  });

  function stopDrag(event) {
    if (
      state.pointerId !== null &&
      event.pointerId !== state.pointerId
    ) {
      return;
    }

    state.dragging = false;
    state.pointerId = null;
  }

  coinImg.addEventListener("pointerup", stopDrag);
  coinImg.addEventListener("pointercancel", stopDrag);

  coinImg.addEventListener("lostpointercapture", () => {
    state.dragging = false;
    state.pointerId = null;
  });

  // --------------------------------------------------
  // RÉINITIALISATION
  // --------------------------------------------------

  $("resetCoin").addEventListener("click", () => {
    const coin = currentCoinSettings();

    coin.x = 0;
    coin.y = 0;

    render();
  });

  $("resetAll").addEventListener("click", () => {
    const coin = currentCoinSettings();

    coin.zoom = 1;
    coin.x = 0;
    coin.y = 0;
    coin.rotation = 0;
    coin.opacity = 0.5;

    state.ref.zoom = 1;

    const item = state.selectedReferences.find(
      reference => reference.key === state.activeReference
    );

    if (item) item.settings.refZoom = 1;

    $("coinZoom").value = 100;
    $("coinZoomValue").textContent = "100 %";

    $("coinOpacity").value = 50;
    $("coinOpacityValue").textContent = "50 %";

    $("coinRotation").value = 0;
    $("coinRotationValue").textContent = "0°";

    $("referenceZoom").value = 100;
    $("referenceZoomValue").textContent = "100 %";

    render();
  });

  // --------------------------------------------------
  // ADAPTATION À LA TAILLE DE LA FENÊTRE
  // --------------------------------------------------

  window.addEventListener("resize", () => {
    calculateBases();
    render();
  });

  // --------------------------------------------------
  // DÉMARRAGE
  // --------------------------------------------------

  loadLibrary();

})();
