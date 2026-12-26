#Pixel Up!

In a 28×28 grid, every pixel carries weight. Explore the raw math behind Image Classification & Computer Vision in this 100% browser-based lab—built with plain HTML5, CSS3, and Vanilla JavaScript (zero frameworks, zero backend, zero npm).
Upload, paste, link, or draw an image, resize it to standard machine-learning grid dimensions, inspect individual pixel values in real time, and export both the pixelated image and its raw numeric pixel matrix.
Try the Live link Here : https://mrtej117.github.io/pixel-up/
---

## Why Pixels Matter in Computer Vision & Image Classification

Computers do not "see" shapes or objects the way humans do—to a neural network or CNN, an image is simply a **2D or 3D numeric matrix** of pixel intensities (`0–255`):

- **Grayscale / 1-Channel (`H × W`)**: Each pixel `(x, y)` holds a single luminance value from `0` (black) to `255` (white)—used in classic benchmarks like **MNIST (`28 × 28`)**.
- **Color / RGB (`H × W × 3`)**: Each pixel stores three channel values `(R, G, B)`—used in datasets like **CIFAR-10/100 (`32 × 32`)**, **Tiny ImageNet (`64 × 64`)**, and CNN pipelines (`128 × 128`).
- **1-Bit Thresholding (`0` / `255`)**: Simplifies images into binary foreground/background masks for edge detection, OCR preprocessing, and contour analysis.

**Pixel Up!** bridges visual intuition and raw tensor data:

1. **Draw Digits or Upload Photos (Step 1)**: Sketch handwritten digits directly on the Live Draw Canvas or drop/paste any image.
2. **Resize to ML Input Grids (Step 2)**: Snap cleanly to `28×28 (MNIST)`, `32×32 (CIFAR)`, `64×64`, `128×128`, or custom dimensions with `Contain`, `Cover`, or `Stretch` fit modes.
3. **Inspect & Export Raw Matrices (Step 3)**:
   - Hover any pixel block to inspect its exact `(x, y)` index, `RGB(r, g, b)` intensity, and `#HEX` value.
   - Switch between **Full Color (RGB)**, **Grayscale**, and **B&W (1-Bit)** to see how channel reduction affects visual features.
   - Export ready-to-use **CSV** or **JSON** pixel matrices for Python experiments.

---

## Quick Start (Terminal)

```powershell
cd c:\Users\mrtej\Desktop\pixel
python -m http.server 8000 --bind 127.0.0.1
```

Open **http://127.0.0.1:8000** in your browser (or open `index.html` directly).

---

## Loading Exported Matrices in Python

**Grayscale / 1-Bit CSV (`2D 0–255 matrix` → NumPy):**

```python
import numpy as np

matrix = np.loadtxt("pixel-up-28x28.csv", delimiter=",")
normalized = matrix / 255.0  # Ready for model input (shape: 28, 28)
```

**Full Color RGB CSV (`x,y,r,g,b,hex` → Pandas):**

```python
import pandas as pd

df = pd.read_csv("pixel-up-32x32.csv")
print(df.head())
```

**JSON Pixel Matrix:**

```json
{
  "width": 28,
  "height": 28,
  "colorMode": "grayscale",
  "pixels": [[{ "r": 255, "g": 255, "b": 255, "a": 255, "hex": "#FFFFFF" }]]
}
```

---

## Project Files

- `index.html` — 3-step pipeline layout & matrix export dock
- `styles.css` — Responsive EdTech styling & custom controls
- `app.js` — Image ingestion, live draw pad, resizing, nearest-neighbor pixelation, hover inspector, and PNG/JPEG/WebP/JSON/CSV export
