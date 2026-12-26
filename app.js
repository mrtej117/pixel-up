/**
 * Pixel Up! — Pure HTML5, CSS3 & Vanilla JavaScript Pipeline
 * Zero external dependencies. Works via file://, VS Code Live Preview, or local server.
 *
 * Architecture:
 *  1. State & DOM references
 *  2. Step 1: Image Ingestion (File Upload / Drag-Drop / URL / Clipboard Paste) + Live Draw Canvas
 *  3. Step 2: Resizing Engine (Aspect Lock, Width/Height, % Scale, Presets, Contain/Cover/Stretch)
 *  4. Step 3: Nearest-Neighbor Pixelation Engine (Offscreen Grid -> Sharp Upscale, Color Modes, Grid Overlay)
 *  5. Interactive Hover/Tap Pixel Inspector
 *  6. Export Engine (PNG/JPEG/WebP Download & Copy, JSON Matrix, CSV Matrix, Preview Box & Modal)
 */

(() => {
  "use strict";

  /* ========================================================================
     1. STATE & DOM REFERENCES
     ======================================================================== */

  const MAX_CANVAS_DIM = 4096;

  const state = {
    // Step 1
    inputMode: "upload", // "upload" | "draw"
    uploadedImg: null,
    uploadedWidth: 0,
    uploadedHeight: 0,
    uploadedName: "",

    // Live Drawing
    drawColor: "#000000",
    isEraser: false,
    brushSize: 14,
    isDrawingStroke: false,
    lastDrawPos: null,
    drawSyncTimer: null,
    drawRafPending: false,

    // Step 2
    origW: 0,
    origH: 0,
    targetW: 320,
    targetH: 320,
    aspectLocked: true,
    scalePercent: 100,
    fitMode: "contain", // "contain" | "cover" | "stretch"
    preset: "custom",

    // Step 3
    blockSize: 12,
    userAdjustedBlockSize: false,
    exactGrid: false,
    colorMode: "rgb", // "rgb" | "grayscale" | "bw"
    gridOverlay: false,

    // Offscreen Buffers & Output Pixel Data
    resizedCanvas: document.createElement("canvas"),
    gridCanvas: document.createElement("canvas"),
    gridW: 0,
    gridH: 0,
    gridPixels: null, // Uint8ClampedArray (gridW * gridH * 4)

    // Inspector & Preview UI
    hoveredCell: null, // { x, y } | null
    previewFormat: "json",
    modalFormat: "json",
    isPreviewOpen: false,
  };

  const dom = {
    // Cards for tactile feedback
    step1Card: document.getElementById("step1Card"),
    step2Card: document.getElementById("step2Card"),
    step3Card: document.getElementById("step3Card"),

    // Step 1
    sourceStatusBadge: document.getElementById("sourceStatusBadge"),
    modeUploadBtn: document.getElementById("modeUploadBtn"),
    modeDrawBtn: document.getElementById("modeDrawBtn"),
    uploadPanel: document.getElementById("uploadPanel"),
    drawPanel: document.getElementById("drawPanel"),
    fileInput: document.getElementById("fileInput"),
    dropzone: document.getElementById("dropzone"),
    dropzoneEmpty: document.getElementById("dropzoneEmpty"),
    dropzoneLoaded: document.getElementById("dropzoneLoaded"),
    sourcePreviewImg: document.getElementById("sourcePreviewImg"),
    sourceMetaChip: document.getElementById("sourceMetaChip"),
    clearSourceBtn: document.getElementById("clearSourceBtn"),
    loadSampleBtn: document.getElementById("loadSampleBtn"),
    urlForm: document.getElementById("urlForm"),
    urlInput: document.getElementById("urlInput"),
    pasteBtn: document.getElementById("pasteBtn"),
    inputErrorBanner: document.getElementById("inputErrorBanner"),
    step1CtaBtn: document.getElementById("step1CtaBtn"),

    // Live Draw
    drawCanvas: document.getElementById("drawCanvas"),
    swatchButtons: Array.from(document.querySelectorAll(".color-swatch")),
    eraserToggleBtn: document.getElementById("eraserToggleBtn"),
    brushPreviewDot: document.getElementById("brushPreviewDot"),
    brushSizeSlider: document.getElementById("brushSizeSlider"),
    brushSizeValue: document.getElementById("brushSizeValue"),
    clearDrawBtn: document.getElementById("clearDrawBtn"),

    // Step 2
    dimensionsReadout: document.getElementById("dimensionsReadout"),
    resizePreviewStage: document.getElementById("resizePreviewStage"),
    resizePlaceholder: document.getElementById("resizePlaceholder"),
    resizePreviewCanvas: document.getElementById("resizePreviewCanvas"),
    resizeOverlayBar: document.getElementById("resizeOverlayBar"),
    resizeFitChip: document.getElementById("resizeFitChip"),
    aspectLockToggle: document.getElementById("aspectLockToggle"),
    presetSelect: document.getElementById("presetSelect"),
    widthInput: document.getElementById("widthInput"),
    heightInput: document.getElementById("heightInput"),
    fitButtons: Array.from(document.querySelectorAll("[data-fit]")),
    scaleSlider: document.getElementById("scaleSlider"),
    scalePercentValue: document.getElementById("scalePercentValue"),
    scaleChips: Array.from(document.querySelectorAll("[data-scale]")),
    step2CtaBtn: document.getElementById("step2CtaBtn"),

    // Step 3
    gridBadge: document.getElementById("gridBadge"),
    pixelStage: document.getElementById("pixelStage"),
    pixelPlaceholder: document.getElementById("pixelPlaceholder"),
    pixelCanvasWrap: document.getElementById("pixelCanvasWrap"),
    pixelDisplayCanvas: document.getElementById("pixelDisplayCanvas"),
    pixelOverlayCanvas: document.getElementById("pixelOverlayCanvas"),
    inspectorTooltip: document.getElementById("inspectorTooltip"),
    tooltipSwatch: document.getElementById("tooltipSwatch"),
    tooltipCoords: document.getElementById("tooltipCoords"),
    tooltipRgb: document.getElementById("tooltipRgb"),
    tooltipHex: document.getElementById("tooltipHex"),
    barSwatch: document.getElementById("barSwatch"),
    barReadout: document.getElementById("barReadout"),
    blockSizeSlider: document.getElementById("blockSizeSlider"),
    blockSizeValue: document.getElementById("blockSizeValue"),
    exactGridToggle: document.getElementById("exactGridToggle"),
    blockLockNote: document.getElementById("blockLockNote"),
    gridOverlayToggle: document.getElementById("gridOverlayToggle"),
    colorModeButtons: Array.from(document.querySelectorAll("[data-colormode]")),
    step3CtaBtn: document.getElementById("step3CtaBtn"),

    // Export & Preview
    exportImgDims: document.getElementById("exportImgDims"),
    imageFormatSelect: document.getElementById("imageFormatSelect"),
    exportScaleSelect: document.getElementById("exportScaleSelect"),
    downloadImageBtn: document.getElementById("downloadImageBtn"),
    copyImageBtn: document.getElementById("copyImageBtn"),
    csvFormatHint: document.getElementById("csvFormatHint"),
    downloadJsonBtn: document.getElementById("downloadJsonBtn"),
    downloadCsvBtn: document.getElementById("downloadCsvBtn"),
    copyJsonBtn: document.getElementById("copyJsonBtn"),
    copyCsvBtn: document.getElementById("copyCsvBtn"),
    toggleDataPreviewBtn: document.getElementById("toggleDataPreviewBtn"),
    dataPreviewBox: document.getElementById("dataPreviewBox"),
    dataPreviewCode: document.getElementById("dataPreviewCode"),
    previewTabButtons: Array.from(document.querySelectorAll("[data-preview-fmt]")),
    openModalPreviewBtn: document.getElementById("openModalPreviewBtn"),

    // Modal & Toasts
    dataModalBackdrop: document.getElementById("dataModalBackdrop"),
    dataModalSubtitle: document.getElementById("dataModalSubtitle"),
    closeDataModalBtn: document.getElementById("closeDataModalBtn"),
    modalTabButtons: Array.from(document.querySelectorAll("[data-modal-fmt]")),
    modalCodeView: document.getElementById("modalCodeView"),
    modalCopyBtn: document.getElementById("modalCopyBtn"),
    toastContainer: document.getElementById("toastContainer"),
  };

  /* ========================================================================
     2. BUILT-IN SAMPLE ARTWORK GENERATOR (ZERO EXTERNAL ASSETS)
     ======================================================================== */

  function loadSampleArtwork() {
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 480;
    sampleCanvas.height = 360;
    const ctx = sampleCanvas.getContext("2d");

    // Vibrant sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 260);
    sky.addColorStop(0, "#156082");
    sky.addColorStop(1, "#59b5db");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 480, 360);

    // Warm sun
    ctx.fillStyle = "#FFD500";
    ctx.beginPath();
    ctx.arc(370, 92, 46, 0, Math.PI * 2);
    ctx.fill();

    // Distant purple mountain (nod to Pixel Up! palette)
    ctx.fillStyle = "#9B279B";
    ctx.beginPath();
    ctx.moveTo(0, 265);
    ctx.lineTo(135, 115);
    ctx.lineTo(275, 265);
    ctx.closePath();
    ctx.fill();

    // Foreground orange mountain
    ctx.fillStyle = "#E97132";
    ctx.beginPath();
    ctx.moveTo(155, 275);
    ctx.lineTo(315, 130);
    ctx.lineTo(480, 275);
    ctx.closePath();
    ctx.fill();

    // Crisp green rolling meadow
    ctx.fillStyle = "#4EA72E";
    ctx.fillRect(0, 255, 480, 105);

    // Geometric pixel accent blocks
    const blocks = [
      { x: 46, y: 46, c: "#FFFFFF" },
      { x: 74, y: 46, c: "#FFD500" },
      { x: 46, y: 74, c: "#FF5A36" },
    ];
    blocks.forEach((b) => {
      ctx.fillStyle = b.c;
      ctx.fillRect(b.x, b.y, 22, 22);
    });

    const dataUrl = sampleCanvas.toDataURL("image/png");
    loadImageFromSrc(dataUrl, "pixel-up-sample.png", false);
  }

  /* ========================================================================
     3. STEP 1: IMAGE INGESTION & LIVE DRAWING CANVAS
     ======================================================================== */

  function clearInputError() {
    dom.inputErrorBanner.textContent = "";
    dom.inputErrorBanner.classList.add("hidden");
  }

  function showInputError(message) {
    dom.inputErrorBanner.textContent = message;
    dom.inputErrorBanner.classList.remove("hidden");
  }

  /**
   * Loads an image source (data URL or remote URL) safely onto an Image object.
   * When useCors is true, crossOrigin="anonymous" prevents silent canvas tainting.
   */
  function loadImageFromSrc(src, label, useCors) {
    clearInputError();
    const img = new Image();
    if (useCors) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      // Defensive sizing for SVGs lacking explicit width/height attributes
      const w = img.naturalWidth || img.width || 512;
      const h = img.naturalHeight || img.height || 512;

      // Verify pixel readability in case a local/remote source tainted the buffer
      try {
        const probe = document.createElement("canvas");
        probe.width = 1;
        probe.height = 1;
        const pCtx = probe.getContext("2d");
        pCtx.drawImage(img, 0, 0, 1, 1);
        pCtx.getImageData(0, 0, 1, 1);
      } catch (_secErr) {
        showInputError(
          "This image source blocks pixel reading (CORS restriction). Please download/copy the image and press Ctrl+V or upload the file instead."
        );
        return;
      }

      state.uploadedImg = img;
      state.uploadedWidth = w;
      state.uploadedHeight = h;
      state.uploadedName = label || "uploaded-image";

      dom.sourcePreviewImg.src = src;
      dom.dropzoneEmpty.classList.add("hidden");
      dom.dropzoneLoaded.classList.remove("hidden");
      dom.dropzone.classList.add("has-image");
      dom.sourceMetaChip.textContent = `${w} × ${h}`;

      if (state.inputMode !== "upload") {
        setInputMode("upload");
      } else {
        onSourceChanged(true);
      }
      showToast(`Loaded ${state.uploadedName} (${w}×${h})`);
    };

    img.onerror = () => {
      if (useCors) {
        showInputError(
          "Could not load image from URL — the server likely restricts cross-origin access (CORS) or the URL isn't a direct image. Try copying the image and pressing Ctrl+V, or upload the file."
        );
      } else {
        showInputError("Could not decode that image file. Please try PNG, JPEG, WebP, GIF, or SVG.");
      }
    };

    img.src = src;
  }

  function handleFileObject(file) {
    if (!file) return;
    const validTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/gif",
      "image/svg+xml",
    ];
    if (file.type && !validTypes.includes(file.type) && !file.type.startsWith("image/")) {
      showInputError("Unsupported file type. Please choose a PNG, JPEG, WebP, GIF, or SVG image.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      loadImageFromSrc(ev.target.result, file.name || "image", false);
    };
    reader.onerror = () => {
      showInputError("Failed to read the selected file.");
    };
    reader.readAsDataURL(file);
  }

  function clearUploadedImage() {
    state.uploadedImg = null;
    state.uploadedWidth = 0;
    state.uploadedHeight = 0;
    state.uploadedName = "";
    dom.sourcePreviewImg.removeAttribute("src");
    dom.dropzoneLoaded.classList.add("hidden");
    dom.dropzoneEmpty.classList.remove("hidden");
    dom.dropzone.classList.remove("has-image");
    dom.fileInput.value = "";
    clearInputError();
    onSourceChanged(true);
  }

  function handleUrlSubmit(e) {
    e.preventDefault();
    const raw = dom.urlInput.value.trim();
    if (!raw) {
      showInputError("Enter an image URL first (e.g., https://example.com/photo.png).");
      return;
    }
    const isDataUrl = raw.startsWith("data:image/");
    if (!isDataUrl && !/^https?:\/\//i.test(raw)) {
      showInputError("Please enter a valid http://, https://, or data:image/ URL.");
      return;
    }
    loadImageFromSrc(raw, "web-image", !isDataUrl);
  }

  async function handleClipboardButtonClick() {
    clearInputError();
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      showInputError(
        "Direct clipboard button access isn't supported in this browser context. Press Ctrl+V (or Cmd+V) anywhere on the page to paste your image!"
      );
      showToast("Press Ctrl+V / Cmd+V to paste image", true);
      return;
    }

    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith("image/"));
        if (imgType) {
          const blob = await item.getType(imgType);
          handleFileObject(new File([blob], "pasted-image.png", { type: imgType }));
          return;
        }
      }
      // If clipboard only had text, check if it looks like an image URL
      for (const item of items) {
        if (item.types.includes("text/plain")) {
          const textBlob = await item.getType("text/plain");
          const txt = (await textBlob.text()).trim();
          if (/^https?:\/\/\S+/i.test(txt)) {
            dom.urlInput.value = txt;
            loadImageFromSrc(txt, "pasted-url-image", true);
            return;
          }
        }
      }
      showInputError("No image found on clipboard. Copy an image first, then paste.");
    } catch (_err) {
      showInputError(
        "Clipboard read permission was declined or blocked on file://. Press Ctrl+V (or Cmd+V) anywhere to paste instead!"
      );
    }
  }

  function handleGlobalPaste(e) {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;

    // Prioritize image payloads anywhere on the page
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type && item.type.startsWith("image/")) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          handleFileObject(file);
        }
        return;
      }
    }

    // If user isn't typing inside URL input and pasted an http(s) URL string
    const activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag !== "INPUT" && activeTag !== "TEXTAREA") {
      const text = e.clipboardData.getData("text/plain").trim();
      if (/^https?:\/\/\S+/i.test(text)) {
        e.preventDefault();
        if (state.inputMode !== "upload") setInputMode("upload");
        dom.urlInput.value = text;
        loadImageFromSrc(text, "pasted-url-image", true);
      }
    }
  }

  /* --- Live Freehand Drawing Canvas --- */

  function initDrawCanvas() {
    const ctx = dom.drawCanvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, dom.drawCanvas.width, dom.drawCanvas.height);
  }

  function getDrawPoint(e) {
    const rect = dom.drawCanvas.getBoundingClientRect();
    const scaleX = dom.drawCanvas.width / rect.width;
    const scaleY = dom.drawCanvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function drawStrokeSegment(fromPt, toPt) {
    const ctx = dom.drawCanvas.getContext("2d");
    const color = state.isEraser ? "#FFFFFF" : state.drawColor;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = state.brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    ctx.beginPath();
    ctx.moveTo(fromPt.x, fromPt.y);
    ctx.lineTo(toPt.x, toPt.y);
    ctx.stroke();

    // Ensure single-click dots appear crisply
    if (fromPt.x === toPt.x && fromPt.y === toPt.y) {
      ctx.beginPath();
      ctx.arc(toPt.x, toPt.y, state.brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function scheduleLiveDrawSync() {
    if (state.drawRafPending) return;
    state.drawRafPending = true;
    clearTimeout(state.drawSyncTimer);
    state.drawSyncTimer = setTimeout(() => {
      requestAnimationFrame(() => {
        state.drawRafPending = false;
        if (state.inputMode === "draw") {
          runPipeline();
        }
      });
    }, 65);
  }

  function updateBrushPreviewDot() {
    if (!dom.brushPreviewDot) return;
    const visualSize = Math.max(4, Math.min(26, Math.round(state.brushSize * 0.65)));
    dom.brushPreviewDot.style.width = `${visualSize}px`;
    dom.brushPreviewDot.style.height = `${visualSize}px`;
    dom.brushPreviewDot.style.backgroundColor = state.isEraser ? "#FFFFFF" : state.drawColor;
  }

  function clearDrawCanvas() {
    initDrawCanvas();
    if (state.inputMode === "draw") {
      runPipeline();
    }
    showToast("Canvas cleared");
  }

  function setInputMode(mode) {
    state.inputMode = mode;
    const isDraw = mode === "draw";

    dom.modeUploadBtn.classList.toggle("is-active", !isDraw);
    dom.modeUploadBtn.setAttribute("aria-selected", String(!isDraw));
    dom.modeDrawBtn.classList.toggle("is-active", isDraw);
    dom.modeDrawBtn.setAttribute("aria-selected", String(isDraw));

    dom.uploadPanel.classList.toggle("is-active", !isDraw);
    dom.drawPanel.classList.toggle("is-active", isDraw);

    onSourceChanged(false);
  }

  function getActiveSource() {
    if (state.inputMode === "draw") {
      return {
        element: dom.drawCanvas,
        width: dom.drawCanvas.width,
        height: dom.drawCanvas.height,
        isDrawing: true,
        name: "drawing",
      };
    }
    if (state.uploadedImg) {
      return {
        element: state.uploadedImg,
        width: state.uploadedWidth,
        height: state.uploadedHeight,
        isDrawing: false,
        name: state.uploadedName || "image",
      };
    }
    return null;
  }

  function onSourceChanged(isNewUpload) {
    const src = getActiveSource();
    if (!src) {
      state.origW = 0;
      state.origH = 0;
      dom.sourceStatusBadge.textContent = "Ready";
      dom.dimensionsReadout.textContent = "— → —";
      renderEmptyOutputs();
      return;
    }

    state.origW = src.width;
    state.origH = src.height;
    dom.sourceStatusBadge.textContent = src.isDrawing
      ? `Draw (${src.width}×${src.height})`
      : `${src.width}×${src.height}`;

    // If custom mode, sync target dimensions to source * scalePercent
    if (state.preset === "custom") {
      state.targetW = clampDim(Math.round((src.width * state.scalePercent) / 100));
      state.targetH = clampDim(Math.round((src.height * state.scalePercent) / 100));
      syncDimensionInputs();
    }

    // Choose a visually clear default block size on fresh input if user hasn't picked one
    if (isNewUpload && !state.userAdjustedBlockSize && !state.exactGrid) {
      const smartBlock = Math.max(4, Math.min(32, Math.round(Math.max(state.targetW, state.targetH) / 36)));
      state.blockSize = smartBlock;
      dom.blockSizeSlider.value = String(smartBlock);
      dom.blockSizeValue.textContent = `${smartBlock}px`;
    }

    runPipeline();
  }

  /* ========================================================================
     4. STEP 2: RESIZING MATH, PRESETS & FIT MODES
     ======================================================================== */

  function clampDim(val) {
    if (!Number.isFinite(val) || val < 1) return 1;
    return Math.min(MAX_CANVAS_DIM, Math.round(val));
  }

  function syncDimensionInputs() {
    dom.widthInput.value = String(state.targetW);
    dom.heightInput.value = String(state.targetH);
    dom.scaleSlider.value = String(Math.min(200, Math.max(5, state.scalePercent)));
    dom.scalePercentValue.textContent = `${state.scalePercent}%`;

    dom.scaleChips.forEach((chip) => {
      const pct = Number(chip.dataset.scale);
      chip.classList.toggle("is-active", pct === state.scalePercent);
    });
  }

  function updateDimensionsReadout() {
    if (!state.origW || !state.origH) {
      dom.dimensionsReadout.textContent = "— → —";
      return;
    }
    const gridW = state.gridW || state.targetW;
    const gridH = state.gridH || state.targetH;
    // Show Original -> Target (and if pixel grid differs due to blockSize, clarify in Step 3 badge)
    dom.dimensionsReadout.textContent = `${state.origW}×${state.origH} → ${state.targetW}×${state.targetH}`;
    dom.dimensionsReadout.title = `Original: ${state.origW}×${state.origH} | Resized Target: ${state.targetW}×${state.targetH} | Pixel Grid: ${gridW}×${gridH}`;
  }

  function applyPreset(presetValue) {
    state.preset = presetValue;
    if (presetValue === "custom") {
      setExactGridLock(false, false);
      runPipeline();
      return;
    }

    const [dimsPart, category] = presetValue.split(":");
    const [wStr, hStr] = dimsPart.split("x");
    const w = clampDim(Number(wStr));
    const h = clampDim(Number(hStr));

    state.targetW = w;
    state.targetH = h;
    if (state.origW > 0) {
      state.scalePercent = Math.round((w / state.origW) * 100);
    }

    // Lock 1:1 grid for tiny ML & Sprite presets so exported matrix matches exact preset WxH
    if (category === "grid" || category === "sprite") {
      setExactGridLock(true, true);
    } else {
      setExactGridLock(false, false);
      if (!state.userAdjustedBlockSize || state.blockSize === 1) {
        const autoBlock = Math.max(8, Math.min(40, Math.round(Math.max(w, h) / 40)));
        state.blockSize = autoBlock;
        dom.blockSizeSlider.value = String(autoBlock);
        dom.blockSizeValue.textContent = `${autoBlock}px`;
      }
    }

    syncDimensionInputs();
    runPipeline();
  }

  function setExactGridLock(locked, isFromPreset) {
    state.exactGrid = locked;
    dom.exactGridToggle.checked = locked;
    dom.blockSizeSlider.disabled = locked;
    dom.blockLockNote.classList.toggle("hidden", !locked || !isFromPreset);

    if (locked) {
      dom.blockSizeValue.textContent = "1px (1:1)";
    } else {
      dom.blockSizeValue.textContent = `${state.blockSize}px`;
    }
  }

  function handleWidthInputChange() {
    const raw = Number(dom.widthInput.value);
    if (!Number.isFinite(raw) || raw < 1) return;
    const newW = clampDim(raw);
    state.targetW = newW;
    state.preset = "custom";
    dom.presetSelect.value = "custom";

    if (state.aspectLocked && state.origW > 0 && state.origH > 0) {
      state.targetH = clampDim(Math.round(newW * (state.origH / state.origW)));
      dom.heightInput.value = String(state.targetH);
    }
    if (state.origW > 0) {
      state.scalePercent = Math.round((newW / state.origW) * 100);
      syncScaleDisplaysOnly();
    }
    runPipeline();
  }

  function handleHeightInputChange() {
    const raw = Number(dom.heightInput.value);
    if (!Number.isFinite(raw) || raw < 1) return;
    const newH = clampDim(raw);
    state.targetH = newH;
    state.preset = "custom";
    dom.presetSelect.value = "custom";

    if (state.aspectLocked && state.origW > 0 && state.origH > 0) {
      state.targetW = clampDim(Math.round(newH * (state.origW / state.origH)));
      dom.widthInput.value = String(state.targetW);
    }
    if (state.origH > 0) {
      state.scalePercent = Math.round((newH / state.origH) * 100);
      syncScaleDisplaysOnly();
    }
    runPipeline();
  }

  function syncScaleDisplaysOnly() {
    dom.scaleSlider.value = String(Math.min(200, Math.max(5, state.scalePercent)));
    dom.scalePercentValue.textContent = `${state.scalePercent}%`;
    dom.scaleChips.forEach((chip) => {
      chip.classList.toggle("is-active", Number(chip.dataset.scale) === state.scalePercent);
    });
  }

  function applyPercentageScale(pct) {
    state.scalePercent = Math.max(1, Math.min(400, Math.round(pct)));
    state.preset = "custom";
    dom.presetSelect.value = "custom";

    if (state.origW > 0 && state.origH > 0) {
      state.targetW = clampDim(Math.round((state.origW * state.scalePercent) / 100));
      state.targetH = clampDim(Math.round((state.origH * state.scalePercent) / 100));
    }
    syncDimensionInputs();
    runPipeline();
  }

  function renderResizedStage(src) {
    const dstW = clampDim(state.targetW);
    const dstH = clampDim(state.targetH);
    const srcW = src.width;
    const srcH = src.height;

    const rCanvas = state.resizedCanvas;
    rCanvas.width = dstW;
    rCanvas.height = dstH;
    const rCtx = rCanvas.getContext("2d");

    rCtx.clearRect(0, 0, dstW, dstH);
    // Keep white background on live drawings when letterboxing with Contain
    if (src.isDrawing && state.fitMode === "contain") {
      rCtx.fillStyle = "#FFFFFF";
      rCtx.fillRect(0, 0, dstW, dstH);
    }

    rCtx.imageSmoothingEnabled = dstW < srcW || dstH < srcH;
    rCtx.imageSmoothingQuality = "high";

    if (state.fitMode === "stretch") {
      rCtx.drawImage(src.element, 0, 0, dstW, dstH);
    } else if (state.fitMode === "cover") {
      const scale = Math.max(dstW / srcW, dstH / srcH);
      const dw = srcW * scale;
      const dh = srcH * scale;
      rCtx.drawImage(src.element, (dstW - dw) / 2, (dstH - dh) / 2, dw, dh);
    } else {
      // "contain"
      const scale = Math.min(dstW / srcW, dstH / srcH);
      const dw = srcW * scale;
      const dh = srcH * scale;
      rCtx.drawImage(src.element, (dstW - dw) / 2, (dstH - dh) / 2, dw, dh);
    }

    // Draw comfortable visual preview in Step 2 stage
    const maxPrev = 240;
    const ratio = Math.min(maxPrev / dstW, maxPrev / dstH);
    const prevW = Math.max(1, Math.round(dstW * ratio));
    const prevH = Math.max(1, Math.round(dstH * ratio));

    dom.resizePreviewCanvas.width = prevW;
    dom.resizePreviewCanvas.height = prevH;
    const pCtx = dom.resizePreviewCanvas.getContext("2d");
    pCtx.clearRect(0, 0, prevW, prevH);
    pCtx.imageSmoothingEnabled = dstW > 64 && dstH > 64;
    pCtx.drawImage(rCanvas, 0, 0, prevW, prevH);

    dom.resizePreviewStage.classList.add("has-preview");
    dom.resizePlaceholder.classList.add("hidden");
    dom.resizePreviewCanvas.classList.remove("hidden");
    dom.resizeOverlayBar.classList.remove("hidden");
    const fitLabel = state.fitMode.charAt(0).toUpperCase() + state.fitMode.slice(1);
    dom.resizeFitChip.textContent = `${dstW}×${dstH} • ${fitLabel}`;
  }

  /* ========================================================================
     5. STEP 3: TRUE NEAREST-NEIGHBOR PIXELATION ENGINE
     ======================================================================== */

  function renderEmptyOutputs() {
    state.gridW = 0;
    state.gridH = 0;
    state.gridPixels = null;
    state.hoveredCell = null;

    dom.resizePreviewStage.classList.remove("has-preview");
    dom.resizePlaceholder.classList.remove("hidden");
    dom.resizePreviewCanvas.classList.add("hidden");
    dom.resizeOverlayBar.classList.add("hidden");

    dom.pixelStage.classList.remove("has-preview");
    dom.pixelPlaceholder.classList.remove("hidden");
    dom.pixelCanvasWrap.classList.add("hidden");
    dom.gridBadge.textContent = "Grid: —";
    dom.exportImgDims.textContent = "No image";
    hideInspectorTooltip();
    dom.barSwatch.style.backgroundColor = "transparent";
    dom.barReadout.textContent = "Hover or tap any pixel to inspect (x, y), RGB & Hex";

    setExportButtonsEnabled(false);
    if (state.isPreviewOpen) {
      dom.dataPreviewCode.textContent = "Load or draw an image to inspect pixel matrix rows.";
    }
  }

  function runPipeline() {
    const src = getActiveSource();
    if (!src) {
      renderEmptyOutputs();
      return;
    }

    // Step 2: Produce resized/fitted target canvas
    renderResizedStage(src);

    // Step 3: Draw onto low-res offscreen grid (gridW x gridH)
    const effectiveBlock = state.exactGrid ? 1 : Math.max(1, state.blockSize);
    const gridW = Math.max(1, Math.round(state.targetW / effectiveBlock));
    const gridH = Math.max(1, Math.round(state.targetH / effectiveBlock));

    const gCanvas = state.gridCanvas;
    gCanvas.width = gridW;
    gCanvas.height = gridH;
    const gCtx = gCanvas.getContext("2d", { willReadFrequently: true });
    gCtx.clearRect(0, 0, gridW, gridH);

    // Keep strict nearest-neighbor for 1:1 / upscaling; allow area sampling when downscaling thin strokes
    gCtx.imageSmoothingEnabled = gridW < state.targetW || gridH < state.targetH;
    gCtx.imageSmoothingQuality = "medium";
    gCtx.drawImage(state.resizedCanvas, 0, 0, gridW, gridH);

    const imgData = gCtx.getImageData(0, 0, gridW, gridH);
    const data = imgData.data;

    // Apply selected Color Mode quantization directly to the offscreen pixel grid
    if (state.colorMode === "grayscale") {
      for (let i = 0; i < data.length; i += 4) {
        const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        data[i] = lum;
        data[i + 1] = lum;
        data[i + 2] = lum;
      }
      gCtx.putImageData(imgData, 0, 0);
    } else if (state.colorMode === "bw") {
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        const bit = lum >= 128 ? 255 : 0;
        data[i] = bit;
        data[i + 1] = bit;
        data[i + 2] = bit;
      }
      gCtx.putImageData(imgData, 0, 0);
    }

    state.gridW = gridW;
    state.gridH = gridH;
    state.gridPixels = data;

    // Scale up onto Step 3 Display Canvas with imageSmoothingEnabled = false
    const maxAxis = Math.max(gridW, gridH);
    let dispW;
    let dispH;
    if (maxAxis <= 108) {
      // Exact integer CSS-pixel block sizing inside the 218px preview box
      const intScale = Math.max(1, Math.floor(216 / maxAxis));
      dispW = gridW * intScale;
      dispH = gridH * intScale;
    } else if (maxAxis <= 220) {
      const intScale = Math.max(1, Math.floor(320 / maxAxis));
      dispW = gridW * intScale;
      dispH = gridH * intScale;
    } else {
      const scale = 420 / maxAxis;
      dispW = Math.max(1, Math.round(gridW * scale));
      dispH = Math.max(1, Math.round(gridH * scale));
    }

    dom.pixelDisplayCanvas.width = dispW;
    dom.pixelDisplayCanvas.height = dispH;
    const dCtx = dom.pixelDisplayCanvas.getContext("2d");
    dCtx.imageSmoothingEnabled = false;
    dCtx.clearRect(0, 0, dispW, dispH);
    dCtx.drawImage(gCanvas, 0, 0, dispW, dispH);

    dom.pixelStage.classList.add("has-preview");
    dom.pixelPlaceholder.classList.add("hidden");
    dom.pixelCanvasWrap.classList.remove("hidden");

    // Update badges & metadata
    updateDimensionsReadout();
    dom.gridBadge.textContent = `Grid: ${gridW}×${gridH}`;
    updateExportMeta();
    setExportButtonsEnabled(true);

    // Render grid overlay + hover highlight on next frame after layout settles
    requestAnimationFrame(drawPixelOverlay);

    if (state.isPreviewOpen) {
      refreshPreviewBox();
    }
  }

  function drawPixelOverlay() {
    if (!state.gridW || !state.gridH) return;
    const rect = dom.pixelDisplayCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));

    const oCanvas = dom.pixelOverlayCanvas;
    if (oCanvas.width !== w || oCanvas.height !== h) {
      oCanvas.width = w;
      oCanvas.height = h;
    }
    const oCtx = oCanvas.getContext("2d");
    oCtx.clearRect(0, 0, w, h);

    const cellW = w / state.gridW;
    const cellH = h / state.gridH;

    // Optional 1px Grid Overlay (skip when cells < 3px so high-res grids don't turn solid gray)
    if (state.gridOverlay && cellW >= 3 && cellH >= 3) {
      oCtx.strokeStyle = "rgba(15, 23, 42, 0.24)";
      oCtx.lineWidth = 1;
      oCtx.beginPath();
      for (let x = 1; x < state.gridW; x++) {
        const px = Math.round(x * cellW) + 0.5;
        oCtx.moveTo(px, 0);
        oCtx.lineTo(px, h);
      }
      for (let y = 1; y < state.gridH; y++) {
        const py = Math.round(y * cellH) + 0.5;
        oCtx.moveTo(0, py);
        oCtx.lineTo(w, py);
      }
      oCtx.stroke();
    }

    // Highlight currently hovered / tapped pixel block
    if (state.hoveredCell) {
      const { x, y } = state.hoveredCell;
      if (x >= 0 && x < state.gridW && y >= 0 && y < state.gridH) {
        const rx = Math.round(x * cellW);
        const ry = Math.round(y * cellH);
        const rw = Math.max(2, Math.round((x + 1) * cellW) - rx);
        const rh = Math.max(2, Math.round((y + 1) * cellH) - ry);

        oCtx.strokeStyle = "#FFFFFF";
        oCtx.lineWidth = 2;
        oCtx.strokeRect(rx + 1, ry + 1, Math.max(1, rw - 2), Math.max(1, rh - 2));

        oCtx.strokeStyle = "#0F172A";
        oCtx.lineWidth = 1;
        oCtx.strokeRect(rx + 0.5, ry + 0.5, Math.max(1, rw - 1), Math.max(1, rh - 1));
      }
    }
  }

  /* ========================================================================
     6. INTERACTIVE HOVER / TAP PIXEL INSPECTOR
     ======================================================================== */

  function rgbToHex(r, g, b) {
    const toHex = (n) => n.toString(16).toUpperCase().padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function getPixelAt(gx, gy) {
    if (!state.gridPixels || gx < 0 || gy < 0 || gx >= state.gridW || gy >= state.gridH) {
      return null;
    }
    const idx = (gy * state.gridW + gx) * 4;
    const r = state.gridPixels[idx];
    const g = state.gridPixels[idx + 1];
    const b = state.gridPixels[idx + 2];
    const a = state.gridPixels[idx + 3];
    const hex = rgbToHex(r, g, b);
    return { x: gx, y: gy, r, g, b, a, hex };
  }

  function hideInspectorTooltip() {
    dom.inspectorTooltip.classList.add("hidden");
  }

  function handlePixelInspect(e) {
    if (!state.gridPixels || !state.gridW || !state.gridH) return;
    const rect = dom.pixelDisplayCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const gx = Math.min(
      state.gridW - 1,
      Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * state.gridW))
    );
    const gy = Math.min(
      state.gridH - 1,
      Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * state.gridH))
    );

    const px = getPixelAt(gx, gy);
    if (!px) return;

    state.hoveredCell = { x: gx, y: gy };
    drawPixelOverlay();

    const rgbaStr =
      px.a < 255
        ? `RGBA(${px.r}, ${px.g}, ${px.b}, ${(px.a / 255).toFixed(2)})`
        : `RGB(${px.r}, ${px.g}, ${px.b})`;
    const swatchCss = px.a < 255 ? `rgba(${px.r}, ${px.g}, ${px.b}, ${px.a / 255})` : px.hex;

    // Update persistent bar below canvas
    dom.barSwatch.style.backgroundColor = swatchCss;
    dom.barReadout.textContent = `(${px.x}, ${px.y})  •  ${rgbaStr}  •  ${px.hex}`;

    // Update & smart-position floating tooltip inside Step 3 stage
    dom.tooltipSwatch.style.backgroundColor = swatchCss;
    dom.tooltipCoords.textContent = `(${px.x}, ${px.y})`;
    dom.tooltipRgb.textContent = rgbaStr;
    dom.tooltipHex.textContent = px.hex;
    dom.inspectorTooltip.classList.remove("hidden");

    const stageRect = dom.pixelStage.getBoundingClientRect();
    const tipWidth = dom.inspectorTooltip.offsetWidth || 150;
    const tipHeight = dom.inspectorTooltip.offsetHeight || 54;

    let left = e.clientX - stageRect.left + 14;
    let top = e.clientY - stageRect.top + 14;

    if (left + tipWidth > stageRect.width - 6) {
      left = e.clientX - stageRect.left - tipWidth - 14;
    }
    if (top + tipHeight > stageRect.height - 6) {
      top = e.clientY - stageRect.top - tipHeight - 14;
    }

    dom.inspectorTooltip.style.left = `${Math.max(6, left)}px`;
    dom.inspectorTooltip.style.top = `${Math.max(6, top)}px`;
  }

  /* ========================================================================
     7. EXPORT ENGINE (PNG / JPEG / WEBP + JSON + CSV + CLIPBOARD + PREVIEW)
     ======================================================================== */

  function setExportButtonsEnabled(enabled) {
    dom.downloadImageBtn.disabled = !enabled;
    dom.copyImageBtn.disabled = !enabled;
    dom.downloadJsonBtn.disabled = !enabled;
    dom.downloadCsvBtn.disabled = !enabled;
    dom.copyJsonBtn.disabled = !enabled;
    dom.copyCsvBtn.disabled = !enabled;
  }

  function getExportImageDimensions() {
    if (!state.gridW || !state.gridH) return { width: 0, height: 0 };
    const mode = dom.exportScaleSelect.value;
    if (mode === "target") {
      return { width: state.targetW, height: state.targetH };
    }
    const mult = parseInt(mode, 10) || 1;
    let w = state.gridW * mult;
    let h = state.gridH * mult;
    if (w > MAX_CANVAS_DIM || h > MAX_CANVAS_DIM) {
      const cap = MAX_CANVAS_DIM / Math.max(w, h);
      w = Math.max(1, Math.floor(w * cap));
      h = Math.max(1, Math.floor(h * cap));
    }
    return { width: w, height: h };
  }

  function updateExportMeta() {
    if (!state.gridW) {
      dom.exportImgDims.textContent = "No image";
      return;
    }
    const dims = getExportImageDimensions();
    dom.exportImgDims.textContent = `${dims.width}×${dims.height}px`;
    dom.csvFormatHint.textContent =
      state.colorMode === "rgb" ? "CSV: x,y,r,g,b,hex" : "CSV: 2D 0–255 matrix";
  }

  function buildExportCanvas(format) {
    const { width, height } = getExportImageDimensions();
    const outCanvas = document.createElement("canvas");
    outCanvas.width = width;
    outCanvas.height = height;
    const ctx = outCanvas.getContext("2d");

    if (format === "jpeg") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(state.gridCanvas, 0, 0, width, height);
    return outCanvas;
  }

  function triggerDownloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function exportImageFile() {
    if (!state.gridW) return;
    const fmt = dom.imageFormatSelect.value; // "png" | "jpeg" | "webp"
    const mimeMap = {
      png: "image/png",
      jpeg: "image/jpeg",
      webp: "image/webp",
    };
    const mime = mimeMap[fmt] || "image/png";
    const ext = fmt === "jpeg" ? "jpg" : fmt;
    const outCanvas = buildExportCanvas(fmt);

    outCanvas.toBlob(
      (blob) => {
        if (!blob) {
          showToast(`Format ${fmt.toUpperCase()} not supported in this browser; try PNG.`, true);
          return;
        }
        const filename = `pixel-up-${state.gridW}x${state.gridH}.${ext}`;
        triggerDownloadBlob(blob, filename);
        showToast(`Downloaded ${filename}`);
      },
      mime,
      fmt === "png" ? undefined : 0.94
    );
  }

  function copyImageToClipboard() {
    if (!state.gridW) return;
    if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
      showToast("Clipboard image copy requires HTTPS or localhost; use Download instead.", true);
      return;
    }

    const outCanvas = buildExportCanvas("png");
    outCanvas.toBlob(async (blob) => {
      if (!blob) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        showToast("Copied pixelated PNG image!");
      } catch (_err) {
        showToast("Browser blocked clipboard image write (try localhost or Download).", true);
      }
    }, "image/png");
  }

  /**
   * Builds the full JSON pixel matrix:
   * { width, height, colorMode, pixels: [ [ { r, g, b, a, hex } ... ] ] }
   */
  function buildJsonMatrixString(maxRows, maxCols) {
    const w = state.gridW;
    const h = state.gridH;
    const data = state.gridPixels;
    const modeLabel =
      state.colorMode === "bw"
        ? "1-bit"
        : state.colorMode === "grayscale"
        ? "grayscale"
        : "rgb";

    const rowLimit = typeof maxRows === "number" ? Math.min(h, maxRows) : h;
    const colLimit = typeof maxCols === "number" ? Math.min(w, maxCols) : w;

    const pixels = [];
    for (let y = 0; y < rowLimit; y++) {
      const row = [];
      for (let x = 0; x < colLimit; x++) {
        const idx = (y * w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        row.push({ r, g, b, a, hex: rgbToHex(r, g, b) });
      }
      pixels.push(row);
    }

    const payload = {
      width: w,
      height: h,
      colorMode: modeLabel,
      pixels,
    };

    const json = JSON.stringify(payload, null, 2);
    if (rowLimit < h || colLimit < w) {
      return `${json}\n// Preview truncated: showing ${rowLimit}×${colLimit} of ${w}×${h} grid`;
    }
    return json;
  }

  /**
   * Builds the CSV pixel data:
   *  - Grayscale / 1-Bit: clean 2D matrix of 0-255 values (ready for np.loadtxt)
   *  - Full Color (RGB): x,y,r,g,b,hex rows (ready for Pandas read_csv)
   */
  function buildCsvMatrixString(maxRows, maxCols) {
    const w = state.gridW;
    const h = state.gridH;
    const data = state.gridPixels;
    const lines = [];

    if (state.colorMode === "grayscale" || state.colorMode === "bw") {
      const rowLimit = typeof maxRows === "number" ? Math.min(h, maxRows) : h;
      const colLimit = typeof maxCols === "number" ? Math.min(w, maxCols) : w;

      for (let y = 0; y < rowLimit; y++) {
        const rowVals = [];
        for (let x = 0; x < colLimit; x++) {
          const idx = (y * w + x) * 4;
          rowVals.push(data[idx]); // r === g === b in grayscale & 1-bit modes
        }
        lines.push(rowVals.join(",") + (colLimit < w ? ",..." : ""));
      }
      if (rowLimit < h) {
        lines.push(`# Preview truncated: showing ${rowLimit} of ${h} rows (${w} columns total)`);
      }
      return lines.join("\n");
    }

    // Full Color RGB CSV
    lines.push("x,y,r,g,b,hex");
    const totalPixels = w * h;
    const limit = typeof maxRows === "number" ? Math.min(totalPixels, maxRows) : totalPixels;

    let count = 0;
    for (let y = 0; y < h && count < limit; y++) {
      for (let x = 0; x < w && count < limit; x++) {
        const idx = (y * w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        lines.push(`${x},${y},${r},${g},${b},${rgbToHex(r, g, b)}`);
        count++;
      }
    }
    if (limit < totalPixels) {
      lines.push(`# Preview truncated: showing first ${limit} of ${totalPixels} pixels`);
    }
    return lines.join("\n");
  }

  function downloadPixelData(fmt) {
    if (!state.gridPixels) return;
    if (fmt === "json") {
      const content = buildJsonMatrixString();
      const blob = new Blob([content], { type: "application/json;charset=utf-8" });
      const filename = `pixel-up-${state.gridW}x${state.gridH}.json`;
      triggerDownloadBlob(blob, filename);
      showToast(`Downloaded ${filename}`);
    } else {
      const content = buildCsvMatrixString();
      const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
      const filename = `pixel-up-${state.gridW}x${state.gridH}.csv`;
      triggerDownloadBlob(blob, filename);
      showToast(`Downloaded ${filename}`);
    }
  }

  async function copyTextToClipboard(text, label) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(text);
        showToast(`Copied! (${label})`);
        return;
      }
    } catch (_err) {
      // Fall through to execCommand fallback
    }

    // Fallback for restricted file:// environments
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      const ok = document.execCommand("copy");
      showToast(ok ? `Copied! (${label})` : "Could not copy to clipboard", !ok);
    } catch (_e) {
      showToast("Could not copy to clipboard", true);
    }
    ta.remove();
  }

  function copyPixelData(fmt) {
    if (!state.gridPixels) return;
    if (fmt === "json") {
      copyTextToClipboard(buildJsonMatrixString(), "JSON");
    } else {
      copyTextToClipboard(buildCsvMatrixString(), "CSV");
    }
  }

  function refreshPreviewBox() {
    if (!state.gridPixels) {
      dom.dataPreviewCode.textContent = "Load or draw an image to inspect pixel matrix rows.";
      return;
    }
    if (state.previewFormat === "json") {
      dom.dataPreviewCode.textContent = buildJsonMatrixString(4, 6);
    } else {
      dom.dataPreviewCode.textContent =
        state.colorMode === "rgb"
          ? buildCsvMatrixString(16)
          : buildCsvMatrixString(12, 24);
    }
  }

  function refreshModalPreview() {
    if (!state.gridPixels) {
      dom.modalCodeView.textContent = "No pixel data available yet.";
      return;
    }
    dom.dataModalSubtitle.textContent = `Grid: ${state.gridW} × ${state.gridH} • Color Mode: ${state.colorMode.toUpperCase()}`;
    if (state.modalFormat === "json") {
      dom.modalCodeView.textContent = buildJsonMatrixString(16, 16);
    } else {
      dom.modalCodeView.textContent =
        state.colorMode === "rgb"
          ? buildCsvMatrixString(80)
          : buildCsvMatrixString(48, 48);
    }
  }

  /* ========================================================================
     8. UI HELPERS, TOASTS & EVENT BINDINGS
     ======================================================================== */

  function pulseCard(cardEl) {
    cardEl.classList.remove("is-pulsing");
    void cardEl.offsetWidth;
    cardEl.classList.add("is-pulsing");
  }

  function showToast(message, isWarn = false) {
    const el = document.createElement("div");
    el.className = `toast${isWarn ? " toast--warn" : ""}`;
    el.textContent = message;
    dom.toastContainer.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 2600);
  }

  function bindEvents() {
    // Mode toggle (Upload/Link/Paste <-> Live Draw)
    dom.modeUploadBtn.addEventListener("click", () => setInputMode("upload"));
    dom.modeDrawBtn.addEventListener("click", () => setInputMode("draw"));

    // File upload & Dropzone
    dom.dropzone.addEventListener("click", (e) => {
      if (e.target.closest("#clearSourceBtn") || e.target.closest("#loadSampleBtn")) return;
      if (!dom.dropzone.classList.contains("has-image")) {
        dom.fileInput.click();
      }
    });
    dom.dropzone.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && !dom.dropzone.classList.contains("has-image")) {
        e.preventDefault();
        dom.fileInput.click();
      }
    });
    dom.fileInput.addEventListener("change", (e) => {
      if (e.target.files && e.target.files[0]) {
        handleFileObject(e.target.files[0]);
      }
    });

    // Drag and Drop
    ["dragenter", "dragover"].forEach((evt) => {
      dom.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dom.dropzone.classList.add("is-dragover");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      dom.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dom.dropzone.classList.remove("is-dragover");
      });
    });
    dom.dropzone.addEventListener("drop", (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleFileObject(file);
    });

    dom.clearSourceBtn.addEventListener("click", clearUploadedImage);
    dom.loadSampleBtn.addEventListener("click", loadSampleArtwork);
    dom.urlForm.addEventListener("submit", handleUrlSubmit);
    dom.pasteBtn.addEventListener("click", handleClipboardButtonClick);
    document.addEventListener("paste", handleGlobalPaste);

    // Step 1 bottom CTA
    dom.step1CtaBtn.addEventListener("click", () => {
      if (state.inputMode !== "upload") {
        setInputMode("upload");
      }
      dom.fileInput.click();
    });

    // Live Draw Canvas Pointer Events
    dom.drawCanvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      dom.drawCanvas.setPointerCapture(e.pointerId);
      state.isDrawingStroke = true;
      const pt = getDrawPoint(e);
      state.lastDrawPos = pt;
      drawStrokeSegment(pt, pt);
      scheduleLiveDrawSync();
    });
    dom.drawCanvas.addEventListener("pointermove", (e) => {
      if (!state.isDrawingStroke) return;
      const pt = getDrawPoint(e);
      drawStrokeSegment(state.lastDrawPos || pt, pt);
      state.lastDrawPos = pt;
      scheduleLiveDrawSync();
    });
    const endStroke = () => {
      if (!state.isDrawingStroke) return;
      state.isDrawingStroke = false;
      state.lastDrawPos = null;
      scheduleLiveDrawSync();
    };
    dom.drawCanvas.addEventListener("pointerup", endStroke);
    dom.drawCanvas.addEventListener("pointercancel", endStroke);

    // Swatches, Eraser, Brush Size, Clear Canvas
    dom.swatchButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.drawColor = btn.dataset.color;
        state.isEraser = false;
        dom.eraserToggleBtn.classList.remove("is-active");
        dom.eraserToggleBtn.setAttribute("aria-pressed", "false");
        dom.swatchButtons.forEach((b) => b.classList.toggle("is-selected", b === btn));
        updateBrushPreviewDot();
      });
    });

    dom.eraserToggleBtn.addEventListener("click", () => {
      state.isEraser = !state.isEraser;
      dom.eraserToggleBtn.classList.toggle("is-active", state.isEraser);
      dom.eraserToggleBtn.setAttribute("aria-pressed", String(state.isEraser));
      if (state.isEraser) {
        dom.swatchButtons.forEach((b) => b.classList.remove("is-selected"));
      } else {
        const match = dom.swatchButtons.find((b) => b.dataset.color === state.drawColor);
        if (match) match.classList.add("is-selected");
      }
      updateBrushPreviewDot();
    });

    dom.brushSizeSlider.addEventListener("input", (e) => {
      state.brushSize = Number(e.target.value);
      dom.brushSizeValue.textContent = `${state.brushSize}px`;
      updateBrushPreviewDot();
    });
    dom.clearDrawBtn.addEventListener("click", clearDrawCanvas);

    // Step 2 Controls
    dom.aspectLockToggle.addEventListener("change", (e) => {
      state.aspectLocked = e.target.checked;
      if (state.aspectLocked && state.origW > 0 && state.origH > 0) {
        state.targetH = clampDim(Math.round(state.targetW * (state.origH / state.origW)));
        dom.heightInput.value = String(state.targetH);
        runPipeline();
      }
    });

    dom.presetSelect.addEventListener("change", (e) => applyPreset(e.target.value));
    dom.widthInput.addEventListener("input", handleWidthInputChange);
    dom.heightInput.addEventListener("input", handleHeightInputChange);
    dom.widthInput.addEventListener("blur", syncDimensionInputs);
    dom.heightInput.addEventListener("blur", syncDimensionInputs);

    dom.fitButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.fitMode = btn.dataset.fit;
        dom.fitButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
        runPipeline();
      });
    });

    dom.scaleSlider.addEventListener("input", (e) => {
      applyPercentageScale(Number(e.target.value));
    });
    dom.scaleChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        applyPercentageScale(Number(chip.dataset.scale));
      });
    });

    dom.step2CtaBtn.addEventListener("click", () => {
      if (!getActiveSource()) {
        showToast("Load an image or draw in Step 1 first!", true);
        return;
      }
      state.targetW = clampDim(Number(dom.widthInput.value) || state.targetW);
      state.targetH = clampDim(Number(dom.heightInput.value) || state.targetH);
      syncDimensionInputs();
      runPipeline();
      pulseCard(dom.step2Card);
      showToast(`Resized to ${state.targetW}×${state.targetH}`);
    });

    // Step 3 Controls
    dom.blockSizeSlider.addEventListener("input", (e) => {
      state.blockSize = Math.max(1, Number(e.target.value));
      state.userAdjustedBlockSize = true;
      dom.blockSizeValue.textContent = `${state.blockSize}px`;
      runPipeline();
    });

    dom.exactGridToggle.addEventListener("change", (e) => {
      setExactGridLock(e.target.checked, false);
      runPipeline();
    });

    dom.gridOverlayToggle.addEventListener("change", (e) => {
      state.gridOverlay = e.target.checked;
      drawPixelOverlay();
    });

    dom.colorModeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.colorMode = btn.dataset.colormode;
        dom.colorModeButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
        runPipeline();
      });
    });

    dom.step3CtaBtn.addEventListener("click", () => {
      if (!getActiveSource()) {
        showToast("Load an image or draw in Step 1 first!", true);
        return;
      }
      runPipeline();
      pulseCard(dom.step3Card);
      showToast(`Generated ${state.gridW}×${state.gridH} pixel grid!`);
    });

    // Pixel Inspector Hover + Tap
    dom.pixelCanvasWrap.addEventListener("pointermove", handlePixelInspect);
    dom.pixelCanvasWrap.addEventListener("pointerdown", handlePixelInspect);
    dom.pixelCanvasWrap.addEventListener("pointerleave", () => {
      hideInspectorTooltip();
      state.hoveredCell = null;
      drawPixelOverlay();
    });

    // Export Controls
    dom.exportScaleSelect.addEventListener("change", updateExportMeta);
    dom.downloadImageBtn.addEventListener("click", exportImageFile);
    dom.copyImageBtn.addEventListener("click", copyImageToClipboard);
    dom.downloadJsonBtn.addEventListener("click", () => downloadPixelData("json"));
    dom.downloadCsvBtn.addEventListener("click", () => downloadPixelData("csv"));
    dom.copyJsonBtn.addEventListener("click", () => copyPixelData("json"));
    dom.copyCsvBtn.addEventListener("click", () => copyPixelData("csv"));

    // Preview Box Accordion & Tabs
    dom.toggleDataPreviewBtn.addEventListener("click", () => {
      state.isPreviewOpen = !state.isPreviewOpen;
      dom.toggleDataPreviewBtn.setAttribute("aria-expanded", String(state.isPreviewOpen));
      dom.dataPreviewBox.classList.toggle("hidden", !state.isPreviewOpen);
      if (state.isPreviewOpen) refreshPreviewBox();
    });

    dom.previewTabButtons.forEach((tab) => {
      tab.addEventListener("click", () => {
        state.previewFormat = tab.dataset.previewFmt;
        dom.previewTabButtons.forEach((t) => t.classList.toggle("is-active", t === tab));
        refreshPreviewBox();
      });
    });

    // Modal Preview
    dom.openModalPreviewBtn.addEventListener("click", () => {
      dom.dataModalBackdrop.classList.remove("hidden");
      refreshModalPreview();
    });
    dom.closeDataModalBtn.addEventListener("click", () => {
      dom.dataModalBackdrop.classList.add("hidden");
    });
    dom.dataModalBackdrop.addEventListener("click", (e) => {
      if (e.target === dom.dataModalBackdrop) {
        dom.dataModalBackdrop.classList.add("hidden");
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !dom.dataModalBackdrop.classList.contains("hidden")) {
        dom.dataModalBackdrop.classList.add("hidden");
      }
    });
    dom.modalTabButtons.forEach((tab) => {
      tab.addEventListener("click", () => {
        state.modalFormat = tab.dataset.modalFmt;
        dom.modalTabButtons.forEach((t) => t.classList.toggle("is-active", t === tab));
        refreshModalPreview();
      });
    });
    dom.modalCopyBtn.addEventListener("click", () => {
      copyPixelData(state.modalFormat);
    });

    // Re-align overlay grid lines cleanly on viewport resize
    window.addEventListener("resize", () => {
      if (state.gridW && state.gridH) {
        drawPixelOverlay();
      }
    });
  }

  function init() {
    initDrawCanvas();
    updateBrushPreviewDot();
    bindEvents();
    renderEmptyOutputs();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
