
(() => {
  const $ = id => document.getElementById(id);

  const stage = $("stage");
  const refImg = $("referenceLayer");
  const coinImg = $("coinLayer");

  const config = window.HARTILL_CONFIG || { references: [] };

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

    dragging: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0
  };

  // --------------------------------------------------
  // REMPLISSAGE DU CATALOGUE
  // --------------------------------------------------

  const select = $("referenceSelect");

  config.references.forEach(item => {
    const option = document.createElement("option");

    option.value = item.image;
    option.textContent = item.label;

    select.appendChild(option);
  });

  // --------------------------------------------------
  // CHARGEMENT DES IMAGES
  // --------------------------------------------------

  function showImage(img, url, nameEl, name) {
    img.onload = () => {
      nameEl.textContent = name;

      calculateBases();
      render();
    };

    img.onerror = () => {
      nameEl.textContent = name + " — image introuvable";
      img.style.display = "none";
    };

    img.src = url;
    img.style.display = "block";

    $("emptyMessage").style.display = "none";
  }

  function loadLocal(input, img, nameEl, kind) {
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];

      if (!file) return;

      const url = URL.createObjectURL(file);

      if (kind === "coin") {
        state.coin.x = 0;
        state.coin.y = 0;
      }

      showImage(img, url, nameEl, file.name);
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
  // SÉLECTION D'UNE RÉFÉRENCE DU CATALOGUE
  // --------------------------------------------------

  select.addEventListener("change", () => {
    const item = config.references.find(
      x => x.image === select.value
    );

    if (!item) return;

    state.ref.zoom = 1;

    $("referenceZoom").value = 100;
    $("referenceZoomValue").textContent = "100 %";

    showImage(
      refImg,
      item.image,
      $("referenceName"),
      item.label
    );
  });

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
      transform(
        coinImg,
        state.coin.base,
        state.coin.zoom,
        state.coin.x,
        state.coin.y,
        state.coin.rotation
      );

      coinImg.style.opacity = state.coin.opacity;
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
    value => state.ref.zoom = value / 100
  );

  bindRange(
    "coinZoom",
    "coinZoomValue",
    value => value + " %",
    value => state.coin.zoom = value / 100
  );

  bindRange(
    "coinOpacity",
    "coinOpacityValue",
    value => value + " %",
    value => state.coin.opacity = value / 100
  );

  bindRange(
    "coinRotation",
    "coinRotationValue",
    value => value + "°",
    value => state.coin.rotation = value
  );

  // --------------------------------------------------
  // DÉPLACEMENT DE TA MONNAIE
  // --------------------------------------------------

  // Empêche le navigateur de déplacer l'image lui-même.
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

    state.originX = state.coin.x;
    state.originY = state.coin.y;

    coinImg.setPointerCapture(event.pointerId);
  });

  coinImg.addEventListener("pointermove", event => {
    if (!state.dragging) return;

    if (event.pointerId !== state.pointerId) return;

    state.coin.x =
      state.originX + event.clientX - state.startX;

    state.coin.y =
      state.originY + event.clientY - state.startY;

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
    state.coin.x = 0;
    state.coin.y = 0;

    render();
  });

  $("resetAll").addEventListener("click", () => {
    state.coin.zoom = 1;
    state.coin.x = 0;
    state.coin.y = 0;
    state.coin.rotation = 0;
    state.coin.opacity = 0.5;

    state.ref.zoom = 1;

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

})();