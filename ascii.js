const CHARSETS = {
    standard: '@#S%?*+;:,. '.split(''),
    blocks: '█▓▒░ '.split(''),
    minimal: '@o.-  '.split(''),
    dense: '$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,"^`\'. '.split(''),
    numbers: '8690435217. '.split(''),
    braille: '⣿⣷⣯⣟⡿⢿⣻⣽⣾⣴⣤⣀⠶⠦⠤⠀'.split('')
};

const COLOR_PRESETS = {
    green: [0, 255, 80],
    amber: [255, 176, 0],
    cyan: [0, 220, 255],
    pink: [255, 80, 200]
};

let currentImage = null;
let currentCharset = 'standard';
let currentColor = 'mono';
let currentFontSize = 5.5;
let lastText = '';

let webcamStream = null;
let isWebcamActive = false;
let isSplitActive = false;
let isDraggingSplit = false;
let splitPercent = 50;

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const webcamVideo = document.getElementById('webcam-video');

let renderScheduled = false;

function scheduleRender() {
    if (isWebcamActive) return; // Webcam runs on its own animation loop
    if (!renderScheduled) {
        renderScheduled = true;
        requestAnimationFrame(() => {
            renderASCII();
            renderScheduled = false;
        });
    }
}

/* — File input — */
document.getElementById('file-input').addEventListener('change', e => {
    const f = e.target.files[0];
    if (f) loadFile(f);
});

const dz = document.getElementById('drop-zone');
dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('drag-over'); });
dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
dz.addEventListener('drop', e => {
    e.preventDefault();
    dz.classList.remove('drag-over');
    const f = e.dataTransfer.files[0];
    if (f) loadFile(f);
});

function loadFile(file) {
    if (isWebcamActive) {
        toggleWebcam(); // Shut off active webcam stream
    }
    if (!file.type.startsWith('image/')) {
        showToast('Please upload a valid image file!');
        return;
    }
    const reader = new FileReader();
    reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
            currentImage = img;
            document.getElementById('thumb-img').src = ev.target.result;
            document.getElementById('thumb-preview').style.display = 'block';
            document.getElementById('render-btn').disabled = false;
            document.getElementById('split-btn').disabled = false;

            document.getElementById('empty-state').style.display = 'none';
            document.getElementById('ascii-output').style.display = 'block';

            if (isSplitActive) {
                // Update split image source
                document.getElementById('split-img').src = ev.target.result;
            }

            scheduleRender();
        };
        img.onerror = () => {
            showToast('Error loading image. The file might be corrupted.');
        };
        img.src = ev.target.result;
    };
    reader.onerror = () => {
        showToast('Error reading file.');
    };
    reader.readAsDataURL(file);
}

/* — Webcam Controller — */
function toggleWebcam() {
    const btn = document.getElementById('webcam-btn');

    if (isWebcamActive) {
        isWebcamActive = false;
        if (webcamStream) {
            webcamStream.getTracks().forEach(track => track.stop());
        }
        webcamStream = null;
        webcamVideo.srcObject = null;
        btn.textContent = '📷 Start Webcam';
        btn.classList.remove('btn-accent2');
        btn.classList.add('btn-ghost');

        currentImage = null;
        document.getElementById('render-btn').disabled = true;
        document.getElementById('split-btn').disabled = true;

        document.getElementById('thumb-preview').style.display = 'none';
        document.getElementById('empty-state').style.display = 'flex';
        document.getElementById('ascii-output').style.display = 'none';

        if (isSplitActive) {
            toggleSplitView();
        }
    } else {
        navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } })
            .then(stream => {
                webcamStream = stream;
                webcamVideo.srcObject = stream;
                webcamVideo.play();

                isWebcamActive = true;
                currentImage = webcamVideo;
                btn.textContent = '⏹ Stop Webcam';
                btn.classList.remove('btn-ghost');
                btn.classList.add('btn-accent2');

                document.getElementById('render-btn').disabled = false;
                document.getElementById('split-btn').disabled = false;

                document.getElementById('empty-state').style.display = 'none';
                document.getElementById('ascii-output').style.display = 'block';
                document.getElementById('thumb-preview').style.display = 'none';

                // Start the high speed webcam render animation loop
                webcamLoop();
            })
            .catch(err => {
                console.error(err);
                showToast('Webcam access denied or unavailable.');
            });
    }
}

function webcamLoop() {
    if (!isWebcamActive) return;
    renderASCII();
    if (isSplitActive) {
        syncSplitDimensions();
    }
    requestAnimationFrame(webcamLoop);
}

/* — Tag switching — */
document.getElementById('charset-tags').addEventListener('click', e => {
    if (!e.target.dataset.set) return;
    document.querySelectorAll('#charset-tags .tag').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    currentCharset = e.target.dataset.set;
    if (currentImage) scheduleRender();
});

document.getElementById('color-tags').addEventListener('click', e => {
    if (!e.target.dataset.color) return;
    document.querySelectorAll('#color-tags .tag').forEach(t => t.classList.remove('active'));
    e.target.classList.add('active');
    currentColor = e.target.dataset.color;
    if (currentImage) scheduleRender();
});

/* — Sliders — */
document.getElementById('width-slider').addEventListener('input', function () {
    document.getElementById('width-val').textContent = this.value;
    if (currentImage) scheduleRender();
});
document.getElementById('contrast-slider').addEventListener('input', function () {
    document.getElementById('contrast-val').textContent = parseFloat(this.value).toFixed(1) + '×';
    if (currentImage) scheduleRender();
});
document.getElementById('bright-slider').addEventListener('input', function () {
    document.getElementById('bright-val').textContent = parseFloat(this.value).toFixed(1) + '×';
    if (currentImage) scheduleRender();
});

/* — MAIN RENDER — */
function renderASCII() {
    if (!currentImage) return;
    const chars = CHARSETS[currentCharset];
    const width = parseInt(document.getElementById('width-slider').value);
    const contrast = parseFloat(document.getElementById('contrast-slider').value);
    const brightness = parseFloat(document.getElementById('bright-slider').value);
    const aspect = 0.48;

    const imgW = currentImage.videoWidth || currentImage.width;
    const imgH = currentImage.videoHeight || currentImage.height;
    if (!imgW || !imgH) return; // Prevent divisions by zero before stream metadata loads

    const height = Math.round((imgH / imgW) * width * aspect);

    canvas.width = width;
    canvas.height = height;
    ctx.filter = `contrast(${contrast}) brightness(${brightness})`;
    ctx.drawImage(currentImage, 0, 0, width, height);
    ctx.filter = 'none';

    const data = ctx.getImageData(0, 0, width, height).data;
    const output = document.getElementById('ascii-output');

    document.getElementById('empty-state').style.display = 'none';
    output.style.display = 'block';

    if (currentColor === 'mono' || currentColor === 'invert') {
        let text = '';
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = (y * width + x) * 4;
                let lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
                if (currentColor === 'invert') lum = 255 - lum;
                const idx = Math.floor((lum / 255) * (chars.length - 1));
                text += chars[idx];
            }
            text += '\n';
        }
        output.style.color = '#f0f0f0';
        output.innerHTML = '';
        output.textContent = text;
        lastText = text;
    } else {
        let html = '';
        let plainText = '';
        const preset = COLOR_PRESETS[currentColor];

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const i = (y * width + x) * 4;
                const r = data[i], g = data[i + 1], b = data[i + 2];
                const lum = 0.299 * r + 0.587 * g + 0.114 * b;
                const idx = Math.floor((lum / 255) * (chars.length - 1));
                const ch = chars[idx];
                plainText += ch;
                const safe = ch === '<' ? '&lt;' : ch === '&' ? '&amp;' : ch === ' ' ? '&nbsp;' : ch;
                let color;
                if (currentColor === 'color') {
                    color = `rgb(${r},${g},${b})`;
                } else {
                    const f = lum / 255;
                    color = `rgb(${Math.round(preset[0] * f)},${Math.round(preset[1] * f)},${Math.round(preset[2] * f)})`;
                }
                html += `<span style="color:${color}">${safe}</span>`;
            }
            html += '\n';
            plainText += '\n';
        }
        output.innerHTML = html;
        lastText = plainText;
    }

    const totalChars = width * height;
    const lines = height;
    const kb = Math.round(lastText.length / 1024 * 10) / 10;

    document.getElementById('output-info').innerHTML =
        `Output: <span>${width}×${height}</span> chars`;
    document.getElementById('stat-chars').textContent = totalChars.toLocaleString();
    document.getElementById('stat-lines').textContent = lines;
    document.getElementById('stat-size').textContent = kb + ' KB';
    document.getElementById('stat-mode').textContent = currentColor;
    document.getElementById('stat-set').textContent = currentCharset;

    if (isSplitActive) {
        syncSplitDimensions();
    }
}

/* — Zoom — */
function zoomIn() {
    currentFontSize = Math.min(currentFontSize + 1, 14);
    document.getElementById('ascii-output').style.fontSize = currentFontSize + 'px';
    if (isSplitActive) syncSplitDimensions();
}
function zoomOut() {
    currentFontSize = Math.max(currentFontSize - 0.5, 3);
    document.getElementById('ascii-output').style.fontSize = currentFontSize + 'px';
    if (isSplitActive) syncSplitDimensions();
}
function resetZoom() {
    currentFontSize = 5.5;
    document.getElementById('ascii-output').style.fontSize = currentFontSize + 'px';
    if (isSplitActive) syncSplitDimensions();
}

/* — Theme Toggle — */
function toggleTheme() {
    const wrap = document.getElementById('output-wrap');
    const btn = document.getElementById('theme-btn');
    const isLight = wrap.classList.toggle('light-preview');
    btn.textContent = isLight ? '☾ Dark Preview' : '☼ Light Preview';
    showToast(`Switched to ${isLight ? 'light' : 'dark'} preview!`);
}

/* — Split View Controller — */
function toggleSplitView() {
    if (!currentImage) return;
    const overlay = document.getElementById('split-overlay');
    const btn = document.getElementById('split-btn');
    isSplitActive = !isSplitActive;

    if (isSplitActive) {
        overlay.style.display = 'block';
        btn.style.borderColor = 'var(--accent)';
        btn.style.color = '#fff';
        btn.style.backgroundColor = 'rgba(200, 245, 53, 0.1)';

        const splitImg = document.getElementById('split-img');
        const splitVid = document.getElementById('split-video');

        if (isWebcamActive) {
            splitVid.style.display = 'block';
            splitImg.style.display = 'none';
            splitVid.srcObject = webcamStream;
        } else {
            splitImg.style.display = 'block';
            splitVid.style.display = 'none';
            splitImg.src = currentImage.src;
        }
        syncSplitDimensions();
    } else {
        overlay.style.display = 'none';
        btn.style.borderColor = '';
        btn.style.color = '';
        btn.style.backgroundColor = '';
        document.getElementById('split-video').srcObject = null;
    }
}

function syncSplitDimensions() {
    const ascii = document.getElementById('ascii-output');
    const splitImg = document.getElementById('split-img');
    const splitVid = document.getElementById('split-video');
    const rect = ascii.getBoundingClientRect();

    if (splitImg) {
        splitImg.style.width = `${rect.width}px`;
        splitImg.style.height = `${rect.height}px`;
    }
    if (splitVid) {
        splitVid.style.width = `${rect.width}px`;
        splitVid.style.height = `${rect.height}px`;
    }
}

// Initialize drag events for split handler
function initSplitDrag() {
    const handle = document.getElementById('split-handle');
    const container = document.getElementById('viewer-container');
    const imgContainer = document.getElementById('split-image-container');

    if (!handle) return;

    handle.addEventListener('mousedown', e => {
        isDraggingSplit = true;
        e.preventDefault();
    });

    handle.addEventListener('touchstart', e => {
        isDraggingSplit = true;
    });

    window.addEventListener('mousemove', e => {
        if (!isDraggingSplit) return;
        updateSplit(e.clientX);
    });

    window.addEventListener('touchmove', e => {
        if (!isDraggingSplit) return;
        if (e.touches.length > 0) {
            updateSplit(e.touches[0].clientX);
        }
    });

    window.addEventListener('mouseup', () => { isDraggingSplit = false; });
    window.addEventListener('touchend', () => { isDraggingSplit = false; });

    function updateSplit(clientX) {
        const rect = container.getBoundingClientRect();
        let x = clientX - rect.left;
        if (x < 0) x = 0;
        if (x > rect.width) x = rect.width;
        splitPercent = (x / rect.width) * 100;

        handle.style.left = `${splitPercent}%`;
        imgContainer.style.width = `${splitPercent}%`;
    }
}

document.addEventListener('DOMContentLoaded', initSplitDrag);
window.addEventListener('resize', () => {
    if (isSplitActive) syncSplitDimensions();
});

/* — Copy — */
function copyText() {
    if (!lastText) { showToast('Nothing to copy yet!'); return; }
    navigator.clipboard.writeText(lastText)
        .then(() => showToast('Copied text to clipboard!'))
        .catch(() => showToast('Failed to copy. Try manual copy.'));
}

function copyHtml() {
    const output = document.getElementById('ascii-output');
    if (!output.innerHTML) { showToast('Nothing to copy yet!'); return; }

    const isLight = document.getElementById('output-wrap').classList.contains('light-preview');
    const bg = isLight ? '#f7f7f7' : '#080808';
    const color = isLight ? '#111' : '#f0f0f0';

    const htmlContent = `<pre style="font-family: 'Space Mono', monospace; font-size: 6px; line-height: 1.15; letter-spacing: 0.5px; background: ${bg}; color: ${color}; padding: 20px; overflow: auto; margin: 0;">${output.innerHTML}</pre>`;

    navigator.clipboard.writeText(htmlContent)
        .then(() => showToast('Copied HTML snippet to clipboard!'))
        .catch(() => showToast('Failed to copy HTML.'));
}

/* — Download .txt — */
function downloadTxt() {
    if (!lastText) { showToast('Generate ASCII first!'); return; }
    const blob = new Blob([lastText], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ascii-art.txt';
    a.click();
    showToast('Saved as .txt!');
}

/* — Download .png — */
function downloadPng() {
    if (!lastText) { showToast('Generate ASCII first!'); return; }
    const lines = lastText.split('\n');
    const charH = 10;
    const padding = 20;
    const pngCanvas = document.getElementById('png-canvas');
    const pc = pngCanvas.getContext('2d');

    // Measure character width dynamically on context with current font
    pc.font = `${charH - 1}px 'Space Mono', monospace`;
    const charW = pc.measureText(' ').width;

    const maxLen = Math.max(...lines.map(l => l.length));
    pngCanvas.width = maxLen * charW + padding * 2;
    pngCanvas.height = lines.length * charH + padding * 2;

    // Context settings are reset when canvas is resized
    const isLight = document.getElementById('output-wrap').classList.contains('light-preview');
    pc.fillStyle = isLight ? '#f7f7f7' : '#080808';
    pc.fillRect(0, 0, pngCanvas.width, pngCanvas.height);
    pc.font = `${charH - 1}px 'Space Mono', monospace`;

    const output = document.getElementById('ascii-output');
    const spans = output.querySelectorAll('span');

    if (spans.length > 0) {
        let si = 0;
        for (let y = 0; y < lines.length; y++) {
            for (let x = 0; x < lines[y].length; x++) {
                const sp = spans[si++];
                if (sp) {
                    pc.fillStyle = sp.style.color || (isLight ? '#111' : '#f0f0f0');
                    pc.fillText(lines[y][x], padding + x * charW, padding + y * charH + charH - 2);
                }
            }
        }
    } else {
        pc.fillStyle = isLight ? '#111' : '#f0f0f0';
        lines.forEach((line, y) => {
            pc.fillText(line, padding, padding + y * charH + charH - 2);
        });
    }

    const a = document.createElement('a');
    a.href = pngCanvas.toDataURL('image/png');
    a.download = 'ascii-art.png';
    a.click();
    showToast('Saved as .png!');
}

/* — Toast — */
function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2200);
}
