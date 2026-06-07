# ASCII.ART — Image to ASCII Converter

A high-performance, premium, and fully client-side image-to-ASCII converter built using native web technologies. Upload standard images or stream your webcam live in real time, customize rendering parameters, and export your art in multiple formats.

```
  ___   ___   ___   ___ 
 |   | |   | |   | |   |
 |___| |___| |___| |___|
   |     |     |     |  
   A     S     C     I  
```

---

## 🌟 Key Features

*   📷 **Real-Time Webcam Streaming:** Use your camera to generate a live, interactive ASCII video stream directly in the browser using the browser's `getUserMedia` API.
*   ↔️ **Interactive Split-View Slider:** Drag a side-by-side divider to compare the original source image or active webcam feed with the rendered ASCII output in real time.
*   🎛️ **Granular Image Adjustment:** Finetune the conversion using native sliders for:
    *   **Width (chars):** Output resolution ranging from 40 to 240 characters.
    *   **Contrast:** Dynamic scale adjustment (0.5× to 3.0×).
    *   **Brightness:** Brightness level adjustment (0.5× to 2.0×).
*   🔤 **Diverse Character Sets:** Choose from standard, block elements, minimal patterns, ultra-dense mappings, numeric characters, or Braille symbols.
*   🎨 **Stunning Color Modes:**
    *   **Mono / Classic:** Monochrome terminal-like styling.
    *   **Full Color:** Exact true-color matching (`rgb` span rendering).
    *   **Special Palettes:** Matrix (Green), Amber, Cyan, Pink, and Inverted.
*   💾 **Versatile Export Utilities:**
    *   **Copy Text:** Copies raw ASCII text directly to the clipboard.
    *   **Copy HTML:** Generates an inline-styled, self-contained `<pre>` block snippet.
    *   **Save as `.txt`:** Downloads the raw character file.
    *   **Save as `.png`:** Renders the colorized ASCII art onto a matching virtual canvas and triggers a high-resolution PNG download.
*   🔒 **100% Client-Side & Private:** No servers or external uploads. All canvas computations and pixel extraction happen locally inside your browser.

---

## 🛠️ Technology Stack

*   **HTML5 & Canvas API:** Dynamic image manipulation, pixel data extraction via `getImageData()`, and file drawing.
*   **CSS3 Custom Properties:** Dark-themed UI with glassmorphic accents, CSS grids, responsive flexboxes, scanline overlay, and transitions.
*   **Vanilla JavaScript (ES6+):** Event-driven layout management, pointer and touch event listeners for the split-view drag control, webcam state handling, and rendering pipelines optimized with `requestAnimationFrame`.

---

## 📁 File Structure

```markdown
ASCII_EXE/
├── index.html   # HTML structure, UI layout, sidebar panels, and output containers
├── ascii.css    # Typography, variables, layouts, slider styles, split-view layout, and toast animations
└── ascii.js     # Character mapping lookup tables, color rendering loops, webcam controllers, and export actions
```

---

## ⚙️ How it Works Under the Hood

```mermaid
graph TD
    A[Source Image / Webcam Frame] --> B[HTML Canvas Drawing]
    B --> C[Apply Brightness & Contrast Filters]
    C --> D[Extract Raw Pixel Data via getImageData]
    D --> E[Loop Through Pixels]
    E --> F[Calculate Relative Luminosity]
    F --> G[Map Luminosity to Character Set Index]
    G --> H{Color Mode Check}
    H -- Monochrome / Inverted --> I[Build Plain Text String]
    H -- RGB / Color Preset --> J[Build Styled HTML Span Elements]
    I --> K[Render to DOM & Update Stats]
    J --> K
```

1.  **Pixel to ASCII Mapping:** The application maps image brightness (luminosity) to characters based on relative weight:
    $$\text{Luminosity} = 0.299 \times R + 0.587 \times G + 0.114 \times B$$
2.  **Color Optimization:** True color uses styled CSS properties inline to retain vibrancy, while monochrome handles fast string updates inside a `<pre>` block.
3.  **HTML and Canvas Exports:** The application measures the monospace font character widths dynamically to build a canvas of matching aspect ratio for PNG rendering.

---

> [!NOTE]
> This project is open-source. Created by [instai4](https://github.com/instai4). Check out the [Portfolio website](https://instai4.github.io/PORT-FOLIO/) for more interactive developer tools.
