// ============================================
// TILESET HANDLING
// ============================================

function setupTilesetDropzone() {
    const dropzone = document.getElementById('tileset-dropzone');
    const input = document.getElementById('tileset-input');

    dropzone.addEventListener('click', () => input.click());

    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            loadTilesetFile(file);
        }
    });

    input.addEventListener('change', (e) => {
        if (e.target.files[0]) {
            loadTilesetFile(e.target.files[0]);
        }
    });
}

function loadTilesetFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            // A tileset from a file is art that was made somewhere else. The
            // app only says so; whoever hosts it decides what to do with that.
            try {
                document.dispatchEvent(new CustomEvent('gamemaker:image-imported'));
            } catch (err) { /* never block a load */ }
            tilesetImage = img;
            tilesetDataURLCache = e.target.result; // Store data URL for export
            tilesetSourceURL = ''; // Clear URL source since this is a file upload

            // Keep existing tile size if set, otherwise auto-detect
            if (tileSize && tileSize >= 4 && tileSize <= 128) {
                // Just update the info display
                const w = img.width;
                const h = img.height;
                const tilesX = Math.floor(w / tileSize);
                const tilesY = Math.floor(h / tileSize);
                const totalTiles = tilesX * tilesY;
                const infoEl = document.getElementById('tileset-info');
                if (infoEl) {
                    infoEl.innerHTML = `${w}×${h}px → <strong>${tilesX}×${tilesY}</strong> tiles (${totalTiles} total)`;
                }
            } else {
                autoDetectTileSize();
            }

            renderTilesetPreview();
            document.getElementById('tileset-preview').classList.add('visible');
            document.getElementById('tileset-dropzone').style.display = 'none';
            document.getElementById('tileset-url-section').style.display = 'none';
            showToast('Tileset loaded! Click tiles to add them.');
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function loadTilesetFromURL(url, customTileSize) {
    showToast('Loading tileset...', 'info');

    const img = new Image();
    img.crossOrigin = 'anonymous'; // Enable CORS for cross-origin images

    img.onload = () => {
        tilesetImage = img;
        tilesetSourceURL = url; // Store URL for refresh functionality

        // Try to convert to data URL for export (may fail due to CORS)
        try {
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = img.width;
            tempCanvas.height = img.height;
            const tempCtx = tempCanvas.getContext('2d');
            tempCtx.drawImage(img, 0, 0);
            tilesetDataURLCache = tempCanvas.toDataURL('image/png');
        } catch (e) {
            console.warn('Could not convert tileset to data URL (CORS). Game preview may not show tiles correctly.');
            tilesetDataURLCache = url; // Fallback to URL (may not work in sandboxed iframe)
        }

        // Use custom tile size if provided, keep existing tile size if set, otherwise auto-detect
        if (customTileSize && customTileSize >= 4 && customTileSize <= 128) {
            tileSize = customTileSize;
            document.getElementById('tile-size-select').value =
                [8, 16, 32, 64].includes(tileSize) ? tileSize : 'custom';
            if (![8, 16, 32, 64].includes(tileSize)) {
                document.getElementById('tile-size-custom').value = tileSize;
                document.getElementById('tile-size-custom').style.display = 'inline-block';
            }
        } else if (tileSize && tileSize >= 4 && tileSize <= 128) {
            // Keep existing tile size - just update the info display
            const w = img.width;
            const h = img.height;
            const tilesX = Math.floor(w / tileSize);
            const tilesY = Math.floor(h / tileSize);
            const totalTiles = tilesX * tilesY;
            const infoEl = document.getElementById('tileset-info');
            if (infoEl) {
                infoEl.innerHTML = `${w}×${h}px → <strong>${tilesX}×${tilesY}</strong> tiles (${totalTiles} total)`;
            }
        } else {
            autoDetectTileSize();
        }

        renderTilesetPreview();
        document.getElementById('tileset-preview').classList.add('visible');
        document.getElementById('tileset-dropzone').style.display = 'none';
        document.getElementById('tileset-url-section').style.display = 'none';
        showToast('Tileset loaded from URL! Click tiles to add them.');
    };

    img.onerror = () => {
        console.error('Failed to load tileset from URL:', url);
        showToast('Failed to load tileset. Check the URL or try uploading directly.', 'error');
    };

    img.src = url;
}

// Load tileset from the URL input field
function loadTilesetFromURLInput() {
    const urlInput = document.getElementById('tileset-url-input');
    const url = urlInput.value.trim();

    if (!url) {
        showToast('Please enter a tileset URL', 'error');
        return;
    }

    // Basic URL validation
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        showToast('Please enter a valid URL (http:// or https://)', 'error');
        return;
    }

    loadTilesetFromURL(url);
    urlInput.value = ''; // Clear input after loading
}

function autoDetectTileSize() {
    if (!tilesetImage) return;

    const w = tilesetImage.width;
    const h = tilesetImage.height;

    // Calculate GCD to find the most likely tile size
    function gcd(a, b) {
        return b === 0 ? a : gcd(b, a % b);
    }

    const commonDivisor = gcd(w, h);

    // Common tile sizes (preferred)
    const commonSizes = [8, 16, 32, 64];

    // First, check if GCD is a common tile size
    if (commonSizes.includes(commonDivisor)) {
        tileSize = commonDivisor;
    }
    // Check if GCD is divisible by common sizes (e.g., GCD=48 -> use 16)
    else {
        let bestSize = 16; // default
        for (const size of commonSizes) {
            if (commonDivisor % size === 0 && w % size === 0 && h % size === 0) {
                bestSize = size;
            }
        }
        tileSize = bestSize;
    }

    // Update the UI
    if (commonSizes.includes(tileSize)) {
        document.getElementById('tile-size-select').value = tileSize;
        document.getElementById('tile-size-custom').style.display = 'none';
    } else {
        document.getElementById('tile-size-select').value = 'custom';
        document.getElementById('tile-size-custom').value = tileSize;
        document.getElementById('tile-size-custom').style.display = 'inline-block';
    }

    // Calculate and display tileset info
    const tilesX = Math.floor(w / tileSize);
    const tilesY = Math.floor(h / tileSize);
    const totalTiles = tilesX * tilesY;

    // Update info display
    const infoEl = document.getElementById('tileset-info');
    if (infoEl) {
        infoEl.innerHTML = `${w}×${h}px → <strong>${tilesX}×${tilesY}</strong> tiles (${totalTiles} total)`;
    }

    console.log(`Tileset: ${w}x${h}px, detected ${tileSize}x${tileSize} tiles (${tilesX}x${tilesY} = ${totalTiles} tiles)`);
}

function updateTileSize() {
    const select = document.getElementById('tile-size-select');
    const customInput = document.getElementById('tile-size-custom');

    if (select.value === 'custom') {
        customInput.style.display = 'inline-block';
        tileSize = parseInt(customInput.value) || 16;
    } else {
        customInput.style.display = 'none';
        tileSize = parseInt(select.value);
    }

    // Update tileset info display
    if (tilesetImage) {
        const w = tilesetImage.width;
        const h = tilesetImage.height;
        const tilesX = Math.floor(w / tileSize);
        const tilesY = Math.floor(h / tileSize);
        const totalTiles = tilesX * tilesY;

        const infoEl = document.getElementById('tileset-info');
        if (infoEl) {
            infoEl.innerHTML = `${w}×${h}px → <strong>${tilesX}×${tilesY}</strong> tiles (${totalTiles} total)`;
        }
    }

    renderTilesetPreview();
}

function renderTilesetPreview() {
    if (!tilesetImage) return;

    const tilesetCanvas = document.getElementById('tileset-canvas');
    const tctx = tilesetCanvas.getContext('2d');

    // Scale for display
    const scale = 2;
    tilesetCanvas.width = tilesetImage.width * scale;
    tilesetCanvas.height = tilesetImage.height * scale;

    tctx.imageSmoothingEnabled = false;
    tctx.drawImage(tilesetImage, 0, 0, tilesetCanvas.width, tilesetCanvas.height);

    // Draw grid
    tctx.strokeStyle = 'rgba(233, 69, 96, 0.5)';
    tctx.lineWidth = 1;

    const scaledTileSize = tileSize * scale;

    for (let x = 0; x <= tilesetCanvas.width; x += scaledTileSize) {
        tctx.beginPath();
        tctx.moveTo(x, 0);
        tctx.lineTo(x, tilesetCanvas.height);
        tctx.stroke();
    }

    for (let y = 0; y <= tilesetCanvas.height; y += scaledTileSize) {
        tctx.beginPath();
        tctx.moveTo(0, y);
        tctx.lineTo(tilesetCanvas.width, y);
        tctx.stroke();
    }

    // Highlight tiles that are already added
    for (const key in tiles) {
        const tile = tiles[key];
        tctx.fillStyle = 'rgba(74, 222, 128, 0.3)';
        tctx.fillRect(tile.x * scale, tile.y * scale, tileSize * scale, tileSize * scale);
    }

    // Brush / drag-selection outline
    if (tilesetSelectionRect) {
        const r = tilesetSelectionRect;
        const x = Math.min(r.x1, r.x2) * scaledTileSize;
        const y = Math.min(r.y1, r.y2) * scaledTileSize;
        const w = (Math.abs(r.x2 - r.x1) + 1) * scaledTileSize;
        const h = (Math.abs(r.y2 - r.y1) + 1) * scaledTileSize;
        tctx.fillStyle = 'rgba(155, 89, 182, 0.25)';
        tctx.fillRect(x, y, w, h);
        tctx.strokeStyle = '#9b59b6';
        tctx.lineWidth = 2;
        tctx.strokeRect(x, y, w, h);
    }
}

function clearTileset() {
    tilesetImage = null;
    tilesetDataURLCache = '';
    tilesetSourceURL = '';
    tiles = {};
    nextTileKey = 'A';
    document.getElementById('tileset-preview').classList.remove('visible');
    document.getElementById('tileset-dropzone').style.display = 'block';
    document.getElementById('tileset-url-section').style.display = 'block';
    document.getElementById('selected-tile-info').classList.remove('visible');
    renderTilePalette();
    draw();
}

// Change to a different tileset (keeps existing tile selections)
function changeTileset() {
    const tileCount = Object.keys(tiles).length;

    let message = `<p>Load a different tileset image?</p>`;

    if (tileCount > 0) {
        message += `
            <div class="warning">
                <strong><svg class="gm-icon"><use href="#icon-warning"/></svg> Warning:</strong> You have <strong>${tileCount} tile${tileCount > 1 ? 's' : ''}</strong> selected from the current tileset.
                <br><br>
                If the new tileset has a different layout, your tiles will reference wrong positions and your game may look broken.
                <br><br>
                <strong>Safe to change if:</strong>
                <ul style="margin: 8px 0 0 20px; text-align: left;">
                    <li>New tileset has the same grid layout</li>
                    <li>You're replacing with an edited version of the same tileset</li>
                </ul>
            </div>
        `;
    }

    showConfirmModal({
        title: 'Change Tileset',
        message: message,
        confirmText: 'Change Tileset',
        cancelText: 'Cancel',
        confirmStyle: tileCount > 0 ? 'danger' : 'primary',
        onConfirm: () => {
            // Show the dropzone and URL input without clearing tiles
            tilesetImage = null;
            tilesetDataURLCache = '';
            tilesetSourceURL = '';
            document.getElementById('tileset-preview').classList.remove('visible');
            document.getElementById('tileset-dropzone').style.display = 'block';
            document.getElementById('tileset-url-section').style.display = 'block';
            showToast('Select a new tileset image', 'info');
        }
    });
}

// Refresh/reload the current tileset
function refreshTileset() {
    if (!tilesetImage && !tilesetDataURLCache) {
        showToast('No tileset loaded to refresh', 'error');
        return;
    }

    const tileCount = Object.keys(tiles).length;

    let message = `<p>Reload the current tileset image?</p>`;

    if (tileCount > 0) {
        message += `
            <div class="warning">
                <strong><svg class="gm-icon"><use href="#icon-warning"/></svg> Warning:</strong> You have <strong>${tileCount} tile${tileCount > 1 ? 's' : ''}</strong> selected.
                <br><br>
                If you've changed the tileset externally (added/removed/moved tiles), your existing tile selections may no longer match.
                <br><br>
                <strong>Safe to refresh if:</strong>
                <ul style="margin: 8px 0 0 20px; text-align: left;">
                    <li>You only edited existing tile graphics</li>
                    <li>You only added new tiles at the end</li>
                    <li>The grid layout is unchanged</li>
                </ul>
            </div>
        `;
    }

    showConfirmModal({
        title: 'Refresh Tileset',
        message: message,
        confirmText: 'Refresh',
        cancelText: 'Cancel',
        confirmStyle: tileCount > 0 ? 'danger' : 'primary',
        onConfirm: () => {
            if (tilesetSourceURL) {
                // Reload from URL with cache-busting
                const cacheBustURL = tilesetSourceURL + (tilesetSourceURL.includes('?') ? '&' : '?') + '_t=' + Date.now();
                const img = new Image();
                img.crossOrigin = 'anonymous';

                img.onload = () => {
                    tilesetImage = img;

                    // Re-cache as data URL
                    try {
                        const tempCanvas = document.createElement('canvas');
                        tempCanvas.width = img.width;
                        tempCanvas.height = img.height;
                        const tempCtx = tempCanvas.getContext('2d');
                        tempCtx.drawImage(img, 0, 0);
                        tilesetDataURLCache = tempCanvas.toDataURL('image/png');
                    } catch (e) {
                        console.warn('Could not convert refreshed tileset to data URL (CORS)');
                        tilesetDataURLCache = tilesetSourceURL;
                    }

                    renderTilesetPreview();
                    renderTilePalette();
                    draw();
                    showToast('Tileset refreshed!', 'success');
                };

                img.onerror = () => {
                    showToast('Failed to reload tileset from URL', 'error');
                };

                img.src = cacheBustURL;
            } else if (tilesetDataURLCache) {
                // For file uploads, we can only reload from cached data URL
                // This won't pick up external changes, but at least re-renders
                const img = new Image();
                img.onload = () => {
                    tilesetImage = img;
                    renderTilesetPreview();
                    renderTilePalette();
                    draw();
                    showToast('Tileset re-rendered from cache', 'info');
                };
                img.src = tilesetDataURLCache;
            } else {
                showToast('Cannot refresh - no tileset source available', 'error');
            }
        }
    });
}

// Tileset mouse handlers - attached after DOM loads.
// Single click: pick (or add) a single tile (legacy behavior, clears brush)
// Shift+drag: build a multi-cell stamp brush from the dragged rect
function initTilesetClickHandler() {
    const tc = document.getElementById('tileset-canvas');
    if (!tc) return;
    const scale = 2;
    let dragStart = null;
    let isShiftDrag = false;

    function cellAt(e) {
        const rect = tc.getBoundingClientRect();
        return {
            cx: Math.floor((e.clientX - rect.left) / scale / tileSize),
            cy: Math.floor((e.clientY - rect.top) / scale / tileSize),
        };
    }

    tc.addEventListener('mousedown', (e) => {
        if (!tilesetImage || e.button !== 0) return;
        const c = cellAt(e);
        dragStart = c;
        isShiftDrag = e.shiftKey;
        if (isShiftDrag) {
            tilesetSelectionRect = { x1: c.cx, y1: c.cy, x2: c.cx, y2: c.cy };
            renderTilesetPreview();
            e.preventDefault();
        }
    });

    tc.addEventListener('mousemove', (e) => {
        if (!isShiftDrag || !dragStart) return;
        const c = cellAt(e);
        tilesetSelectionRect = { x1: dragStart.cx, y1: dragStart.cy, x2: c.cx, y2: c.cy };
        renderTilesetPreview();
    });

    tc.addEventListener('mouseup', (e) => {
        if (!tilesetImage || !dragStart) return;
        const c = cellAt(e);
        const sameCell = (c.cx === dragStart.cx && c.cy === dragStart.cy);

        if (isShiftDrag && !sameCell) {
            buildBrushFromTilesetRect(dragStart.cx, dragStart.cy, c.cx, c.cy);
        } else if (sameCell) {
            // Treat as single-click: pick or add the tile, clear any brush
            tileBrush = null;
            tilesetSelectionRect = null;
            const px = c.cx * tileSize, py = c.cy * tileSize;
            let foundKey = null;
            for (const key in tiles) {
                if (tiles[key].x === px && tiles[key].y === py) { foundKey = key; break; }
            }
            if (foundKey) selectTile(foundKey);
            else addTileFromTileset(px, py);
            renderTilesetPreview();
            updateBrushIndicator();
        }
        dragStart = null;
        isShiftDrag = false;
    });
}

// Given two corners of a drag in tileset cell coords, ensure tile keys exist
// for every cell in the rect, then build tileBrush from them.
function buildBrushFromTilesetRect(x1, y1, x2, y2) {
    const lo = (a, b) => Math.min(a, b), hi = (a, b) => Math.max(a, b);
    const cx1 = lo(x1, x2), cy1 = lo(y1, y2), cx2 = hi(x1, x2), cy2 = hi(y1, y2);
    const w = cx2 - cx1 + 1, h = cy2 - cy1 + 1;
    const rows = [];
    let added = 0;
    for (let cy = cy1; cy <= cy2; cy++) {
        let row = '';
        for (let cx = cx1; cx <= cx2; cx++) {
            const px = cx * tileSize, py = cy * tileSize;
            let foundKey = null;
            for (const k in tiles) {
                if (tiles[k].x === px && tiles[k].y === py) { foundKey = k; break; }
            }
            if (!foundKey) {
                foundKey = getNextTileKey();
                tiles[foundKey] = { x: px, y: py, solid: true, hitbox: 'fit', name: 'Tile ' + foundKey };
                added++;
            }
            row += foundKey;
        }
        rows.push(row);
    }
    tileBrush = { tiles: rows, w: w, h: h };
    tilesetSelectionRect = { x1: cx1, y1: cy1, x2: cx2, y2: cy2 };
    if (added > 0) {
        markDirty();
        renderTilePalette();
    }
    renderTilesetPreview();
    updateBrushIndicator();
    showToast('Brush: ' + w + '×' + h + (added > 0 ? ' (+' + added + ' new tile' + (added > 1 ? 's' : '') + ')' : ''));
}

// Lightweight UI hint that a multi-cell brush is active
function updateBrushIndicator() {
    const el = document.getElementById('brush-indicator');
    if (!el) return;
    if (tileBrush) {
        el.style.display = '';
        el.textContent = 'Brush ' + tileBrush.w + '×' + tileBrush.h + ' brush';
    } else {
        el.style.display = 'none';
    }
}

function addTileFromTileset(x, y) {
    const key = getNextTileKey();
    tiles[key] = {
        x: x,
        y: y,
        solid: true,
        hitbox: 'fit',
        name: `Tile ${key}`
    };

    markDirty();
    renderTilePalette();
    renderTilesetPreview();
    selectTile(key);
    showToast(`Added tile "${key}"`);
}

function getNextTileKey() {
    // Skip used keys
    while (tiles[nextTileKey] || nextTileKey === '.') {
        if (nextTileKey === 'Z') {
            nextTileKey = 'a';
        } else if (nextTileKey === 'z') {
            nextTileKey = '0';
        } else if (nextTileKey === '9') {
            nextTileKey = '!';
        } else {
            nextTileKey = String.fromCharCode(nextTileKey.charCodeAt(0) + 1);
        }
    }
    const key = nextTileKey;
    nextTileKey = String.fromCharCode(nextTileKey.charCodeAt(0) + 1);
    return key;
}

// ============================================
// TILE PALETTE
// ============================================

function renderTilePalette() {
    const grid = document.getElementById('tile-grid');
    grid.innerHTML = '';

    // Eraser tile (shortcut: 0)
    const eraserDiv = document.createElement('div');
    eraserDiv.className = 'tile-item eraser' + (selectedTileKey === '.' ? ' selected' : '');
    eraserDiv.dataset.key = '.';
    eraserDiv.dataset.shortcut = '0';
    eraserDiv.innerHTML = '<span class="tile-key" title="Press 0">0</span>';
    eraserDiv.onclick = () => selectTile('.');
    grid.appendChild(eraserDiv);

    // User-added tiles (shortcuts: 1-9 for first 9 tiles)
    let tileIndex = 0;
    for (const key in tiles) {
        const tile = tiles[key];
        const div = document.createElement('div');
        div.className = 'tile-item' + (selectedTileKey === key ? ' selected' : '');
        div.dataset.key = key;

        // Create mini canvas for tile preview
        const miniCanvas = document.createElement('canvas');
        miniCanvas.width = tileSize;
        miniCanvas.height = tileSize;
        const mctx = miniCanvas.getContext('2d');

        if (tilesetImage) {
            mctx.drawImage(tilesetImage, tile.x, tile.y, tileSize, tileSize, 0, 0, tileSize, tileSize);
        }

        div.appendChild(miniCanvas);

        const keySpan = document.createElement('span');
        keySpan.className = 'tile-key';

        // Show shortcut number for first 9 tiles, otherwise show internal key
        if (tileIndex < 9) {
            const shortcut = tileIndex + 1;
            keySpan.textContent = shortcut;
            keySpan.title = `Press ${shortcut}`;
            div.dataset.shortcut = shortcut;
        } else {
            keySpan.textContent = key;
            keySpan.title = `Internal key: ${key}`;
        }
        div.appendChild(keySpan);

        // Delete button (appears on hover)
        const actions = document.createElement('div');
        actions.className = 'tile-actions';
        actions.innerHTML = `<button onclick="event.stopPropagation(); deleteTile('${key}')" title="Remove tile">×</button>`;
        div.appendChild(actions);

        div.onclick = () => selectTile(key);
        grid.appendChild(div);
        tileIndex++;
    }
}

// Delete a tile from the palette
function deleteTile(key) {
    if (!tiles[key]) return;

    const tileName = tiles[key].name || `Tile ${key}`;

    // Count how many times this tile is used in current level
    let usageCount = 0;
    for (let y = 0; y < level.length; y++) {
        for (let x = 0; x < level[y].length; x++) {
            if (level[y][x] === key) usageCount++;
        }
    }

    // Also check all other levels
    let totalUsage = usageCount;
    for (let i = 0; i < levels.length; i++) {
        if (i === currentLevelIndex) continue; // Already counted current level
        const lvl = levels[i];
        if (lvl.tiles) {
            for (let y = 0; y < lvl.tiles.length; y++) {
                for (let x = 0; x < lvl.tiles[y].length; x++) {
                    if (lvl.tiles[y][x] === key) totalUsage++;
                }
            }
        }
    }

    // Build message with optional warning
    let message = `Remove <strong>"${tileName}"</strong> from the tile palette?`;
    if (totalUsage > 0) {
        message += `<div class="warning"><svg class="gm-icon"><use href="#icon-warning"/></svg> This tile is used <strong>${totalUsage} time${totalUsage > 1 ? 's' : ''}</strong> in your level${levels.length > 1 ? 's' : ''}. Those tiles will be cleared.</div>`;
    }

    showConfirmModal({
        title: 'Remove Tile',
        message: message,
        confirmText: 'Remove',
        cancelText: 'Cancel',
        confirmStyle: 'danger',
        onConfirm: () => {
            // Remove from current level
            for (let y = 0; y < level.length; y++) {
                level[y] = level[y].split('').map(c => c === key ? '.' : c).join('');
            }

            // Remove from all other levels
            for (let i = 0; i < levels.length; i++) {
                if (i === currentLevelIndex) continue;
                const lvl = levels[i];
                if (lvl.tiles) {
                    for (let y = 0; y < lvl.tiles.length; y++) {
                        lvl.tiles[y] = lvl.tiles[y].split('').map(c => c === key ? '.' : c).join('');
                    }
                }
            }

            // Remove from tiles object
            delete tiles[key];

            // If this was selected, select eraser
            if (selectedTileKey === key) {
                selectTile('.');
            }

            markDirty();
            renderTilePalette();
            renderTilesetPreview();
            draw();
            showToast(`Removed "${tileName}" from palette`, 'info');
        }
    });
}

// Get tile key by shortcut number (0 = eraser, 1-9 = tiles)
function getTileKeyByShortcut(shortcutNum) {
    if (shortcutNum === 0) return '.';

    const tileKeys = Object.keys(tiles);
    const index = shortcutNum - 1;

    if (index >= 0 && index < tileKeys.length) {
        return tileKeys[index];
    }
    return null;
}

function selectTile(key) {
    selectedTileKey = key;

    // Picking a single tile cancels any multi-cell stamp brush
    if (typeof tileBrush !== 'undefined' && tileBrush !== null) {
        tileBrush = null;
        tilesetSelectionRect = null;
        if (typeof updateBrushIndicator === 'function') updateBrushIndicator();
        if (typeof renderTilesetPreview === 'function') renderTilesetPreview();
    }

    // Clear any selected object when selecting a tile (mutual exclusivity)
    if (typeof clearObjectSelection === 'function') {
        clearObjectSelection();
    }

    // Update palette selection (both regular and custom tiles)
    document.querySelectorAll('.tile-item').forEach(el => {
        el.classList.toggle('selected', el.dataset.key === key);
    });

    // Update selected tile info panel
    const infoPanel = document.getElementById('selected-tile-info');

    if (key === '.') {
        infoPanel.classList.remove('visible');
        stopSelectedTileEffectPreview();
    } else if (isCustomTile(key) && customTiles[key]) {
        // Custom tile selected
        infoPanel.classList.add('visible');
        document.getElementById('tile-key-input').value = customTiles[key].name || key;
        document.getElementById('tile-key-input').disabled = true; // Can't change custom tile key directly
        document.getElementById('tile-solid-checkbox').checked = customTiles[key].solid !== false;
        populateTileEffectControls(customTiles[key]);
        syncTileHitboxRow();
        // Render the preview (with motion effect applied if any). Animation
        // loop only runs while an effect is set; static draw otherwise.
        startSelectedTileEffectPreview();
    } else if (tiles[key]) {
        // Regular tileset tile selected
        infoPanel.classList.add('visible');
        document.getElementById('tile-key-input').value = key;
        document.getElementById('tile-key-input').disabled = false;
        document.getElementById('tile-solid-checkbox').checked = tiles[key].solid;
        populateTileEffectControls(tiles[key]);
        syncTileHitboxRow();
        startSelectedTileEffectPreview();
    }
}

// ============================================
// SELECTED TILE PREVIEW (with motion-effect animation)
// ============================================
// Mirrors the runtime's applyTileEffect() so authors can see what their
// configured effect looks like before play-testing. Runs while an effect
// is set on the currently selected tile; falls back to a single static
// draw when effect === 'none'.

var selectedTileEffectRAF = null;
var selectedTileEffectStart = 0;

function stopSelectedTileEffectPreview() {
    if (selectedTileEffectRAF) {
        cancelAnimationFrame(selectedTileEffectRAF);
        selectedTileEffectRAF = null;
    }
}

function startSelectedTileEffectPreview() {
    stopSelectedTileEffectPreview();
    selectedTileEffectStart = performance.now();
    drawSelectedTilePreview();
    // Only animate when an effect is set. Saves cycles otherwise.
    var tile = isCustomTile(selectedTileKey)
        ? customTiles[selectedTileKey]
        : tiles[selectedTileKey];
    if (tile && tile.effect && tile.effect !== 'none') {
        var loop = function() {
            drawSelectedTilePreview();
            selectedTileEffectRAF = requestAnimationFrame(loop);
        };
        selectedTileEffectRAF = requestAnimationFrame(loop);
    }
}

function drawSelectedTilePreview() {
    var canvas = document.getElementById('selected-tile-preview');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var SIZE = 48;
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.imageSmoothingEnabled = false;

    var key = selectedTileKey;
    if (key === '.' || !key) return;

    // Source image + crop rect for the tile
    var img = null;
    var sx = 0, sy = 0;
    var srcSize = tileSize;
    var tile = null;
    if (isCustomTile(key) && customTiles[key]) {
        tile = customTiles[key];
        img = getCustomTileImage(key);
        // a tile kept at its original detail is larger than the grid: use all of it
        srcSize = (img && img.naturalWidth) || tileSize;
    } else if (tiles[key]) {
        tile = tiles[key];
        img = tilesetImage;
        sx = tile.x;
        sy = tile.y;
        srcSize = tileSize;
    }
    if (!img || !tile) return;
    if (img.complete === false || (img.naturalWidth === 0 && img.complete !== undefined)) {
        // Custom-tile image still loading: re-render on load (one-shot)
        if (img.addEventListener) {
            img.addEventListener('load', drawSelectedTilePreview, { once: true });
        }
        return;
    }

    // Apply motion effect transform, then draw the tile. Math matches the
    // runtime's applyTileEffect in gameGenerator.js so the editor preview
    // and the actual game match.
    var effect = tile.effect;
    var saved = false;
    if (effect && effect !== 'none') {
        var intensity = (tile.effectIntensity || 5) / 10;
        var speed = (tile.effectSpeed || 5) / 5;
        var t = (performance.now() - selectedTileEffectStart) * speed / 1000;
        // No position-based phase in the editor preview; the tile is
        // shown in isolation so phase = 0 reads naturally.
        var phase = 0;
        var cx = SIZE / 2, cy = SIZE / 2;
        ctx.save();
        saved = true;
        switch (effect) {
            case 'sway':
                var ang = Math.sin(t * 2 + phase) * intensity * 0.15;
                ctx.translate(cx, SIZE);
                ctx.rotate(ang);
                ctx.translate(-cx, -SIZE);
                break;
            case 'pulse':
                var s = 1 + Math.sin(t * 3 + phase) * intensity * 0.1;
                ctx.translate(cx, cy);
                ctx.scale(s, s);
                ctx.translate(-cx, -cy);
                break;
            case 'bounce':
                ctx.translate(0, -Math.abs(Math.sin(t * 4 + phase)) * intensity * SIZE * 0.1);
                break;
            case 'float':
                ctx.translate(0, Math.sin(t * 1.5 + phase) * intensity * SIZE * 0.08);
                break;
            case 'shimmer':
                var sX = 1 + Math.sin(t * 5 + phase) * intensity * 0.05;
                var sY = 1 + Math.cos(t * 4 + phase * 1.3) * intensity * 0.05;
                ctx.translate(cx, cy);
                ctx.scale(sX, sY);
                ctx.translate(-cx, -cy);
                break;
            case 'wave':
                ctx.translate(Math.sin(t * 3) * intensity * SIZE * 0.08, 0);
                break;
            case 'shake':
                ctx.translate(
                    Math.sin(t * 15 + phase) * intensity * SIZE * 0.05,
                    Math.cos(t * 12 + phase * 1.2) * intensity * SIZE * 0.05
                );
                break;
        }
    }
    var smoothWas = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = !!(tile && tile.detail);
    ctx.drawImage(img, sx, sy, srcSize, srcSize, 0, 0, SIZE, SIZE);
    ctx.imageSmoothingEnabled = smoothWas;
    if (saved) ctx.restore();

    const hb = tile.solid !== false ? tileHitboxRect(tile, isCustomTile(key)) : null;
    if (hb) {
        ctx.strokeStyle = 'rgba(0, 255, 0, 0.9)';
        ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(hb.x * SIZE) + 0.5, Math.round(hb.y * SIZE) + 0.5,
            Math.round(hb.w * SIZE) - 1, Math.round(hb.h * SIZE) - 1);
    }
}

function updateSelectedTileKey() {
    const newKey = document.getElementById('tile-key-input').value.trim();
    if (!newKey || newKey === selectedTileKey) return;

    if (tiles[newKey] || newKey === '.') {
        showToast('Key already in use!', 'error');
        document.getElementById('tile-key-input').value = selectedTileKey;
        return;
    }

    // Update tile key
    tiles[newKey] = tiles[selectedTileKey];
    delete tiles[selectedTileKey];

    // Update level data
    for (let y = 0; y < level.length; y++) {
        level[y] = level[y].split('').map(c => c === selectedTileKey ? newKey : c).join('');
    }

    selectedTileKey = newKey;
    markDirty();
    renderTilePalette();
    renderTilesetPreview();
    draw();
}

function updateSelectedTileSolid() {
    const isSolid = document.getElementById('tile-solid-checkbox').checked;
    if (isCustomTile(selectedTileKey) && customTiles[selectedTileKey]) {
        customTiles[selectedTileKey].solid = isSolid;
        markDirty();
    } else if (tiles[selectedTileKey]) {
        tiles[selectedTileKey].solid = isSolid;
        markDirty();
    }
    syncTileHitboxRow();
    drawSelectedTilePreview();
}

// Pixel-editor tiles set their hitbox in the pixel editor, where it can be read from every frame,
// so the row only shows for a solid tileset tile. A tile saved before hitboxes existed has none,
// which is the whole tile.
function syncTileHitboxRow() {
    const row = document.getElementById('tile-hitbox-row');
    const sel = document.getElementById('tile-hitbox-select');
    const box = document.getElementById('tile-hitbox-custom');
    const preview = document.getElementById('selected-tile-preview');
    if (!row || !sel) return;
    const t = tiles[selectedTileKey];
    const show = !!t && !isCustomTile(selectedTileKey) && t.solid;
    row.style.display = show ? '' : 'none';
    if (show) sel.value = t.hitbox || 'full';
    const custom = show && t.hitbox === 'custom';
    if (box) box.style.display = custom ? '' : 'none';
    if (custom) {
        const r = tileCustomHitboxPx(t);
        for (const k of ['x', 'y', 'w', 'h']) {
            const el = document.getElementById('tile-hitbox-' + k);
            el.value = r[k];
            el.max = k === 'w' || k === 'h' ? tileSize : tileSize - 1;
        }
    }
    if (preview) {
        preview.classList.toggle('hitbox-drag', show);
        preview.title = show ? 'Drag a box to set a custom hitbox' : '';
        bindHitboxDrag(preview);
    }
}

function updateSelectedTileHitbox() {
    const t = tiles[selectedTileKey];
    if (!t || isCustomTile(selectedTileKey)) return;
    const v = document.getElementById('tile-hitbox-select').value;
    if (v === 'custom' && t.hitbox !== 'custom') {
        // start from the box the tile had, so Custom is a nudge and not a blank
        const r = tileHitboxRect(t, false) || { x: 0, y: 0, w: 1, h: 1 };
        t.hitboxRect = {
            x: Math.round(r.x * tileSize), y: Math.round(r.y * tileSize),
            w: Math.round(r.w * tileSize), h: Math.round(r.h * tileSize)
        };
    }
    t.hitbox = v;
    markDirty();
    syncTileHitboxRow();
    drawSelectedTilePreview();
}

// A custom hitbox is kept in tileset pixels, the numbers the student typed. Clamped on every read
// because the tile size can change after it was set.
function tileCustomHitboxPx(t) {
    const r = t.hitboxRect || {};
    const n = (v, d) => Number.isFinite(+v) ? Math.round(+v) : d;
    const x = Math.min(Math.max(n(r.x, 0), 0), tileSize - 1);
    const y = Math.min(Math.max(n(r.y, 0), 0), tileSize - 1);
    return {
        x: x, y: y,
        w: Math.min(Math.max(n(r.w, tileSize), 1), tileSize - x),
        h: Math.min(Math.max(n(r.h, tileSize), 1), tileSize - y)
    };
}

function updateTileHitboxCustom() {
    const t = tiles[selectedTileKey];
    if (!t || isCustomTile(selectedTileKey)) return;
    const v = k => document.getElementById('tile-hitbox-' + k).value;
    t.hitbox = 'custom';
    t.hitboxRect = tileCustomHitboxPx({ hitboxRect: { x: v('x'), y: v('y'), w: v('w'), h: v('h') } });
    markDirty();
    syncTileHitboxRow();
    drawSelectedTilePreview();
}

// Dragging on the tile picture sets a custom box by whole tileset pixels, corner to corner.
let hitboxDragBound = false;
function bindHitboxDrag(canvas) {
    if (hitboxDragBound) return;
    hitboxDragBound = true;
    let start = null;
    const cellAt = e => {
        const b = canvas.getBoundingClientRect();
        const px = Math.floor((e.clientX - b.left) / b.width * tileSize);
        const py = Math.floor((e.clientY - b.top) / b.height * tileSize);
        return { x: Math.min(Math.max(px, 0), tileSize - 1), y: Math.min(Math.max(py, 0), tileSize - 1) };
    };
    const apply = e => {
        const t = tiles[selectedTileKey];
        if (!t) return;
        const c = cellAt(e);
        t.hitbox = 'custom';
        t.hitboxRect = {
            x: Math.min(start.x, c.x), y: Math.min(start.y, c.y),
            w: Math.abs(c.x - start.x) + 1, h: Math.abs(c.y - start.y) + 1
        };
        syncTileHitboxRow();
        drawSelectedTilePreview();
    };
    canvas.addEventListener('pointerdown', e => {
        const t = tiles[selectedTileKey];
        if (!t || isCustomTile(selectedTileKey) || !t.solid) return;
        e.preventDefault();
        canvas.setPointerCapture(e.pointerId);
        start = cellAt(e);
        apply(e);
    });
    canvas.addEventListener('pointermove', e => { if (start) apply(e); });
    const end = () => {
        if (!start) return;
        start = null;
        markDirty();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
}

// A "fit" hitbox is the box around a tile's visible pixels, in 0-1 units of the tile so it holds
// at any render scale. Pixels under alpha 32 do not count, or a soft shadow under the art would
// widen it. A tile with no visible pixels gives null and stays fully solid: an invisible solid
// tile is how students build invisible walls.
function fitRectFromPixels(data, stride, sx, sy, w, h) {
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (data[((sy + y) * stride + sx + x) * 4 + 3] < 32) continue;
            if (x < x0) x0 = x;
            if (x > x1) x1 = x;
            if (y < y0) y0 = y;
            if (y > y1) y1 = y;
        }
    }
    if (x1 < 0) return null;
    return { x: x0 / w, y: y0 / h, w: (x1 - x0 + 1) / w, h: (y1 - y0 + 1) / h };
}

let tilesetPixelCache = null;

function tilesetTileFitRect(tile) {
    if (!tilesetImage || !tilesetImage.naturalWidth) return null;
    if (!tilesetPixelCache || tilesetPixelCache.img !== tilesetImage) {
        const c = document.createElement('canvas');
        c.width = tilesetImage.naturalWidth;
        c.height = tilesetImage.naturalHeight;
        const g = c.getContext('2d');
        g.drawImage(tilesetImage, 0, 0);
        try {
            tilesetPixelCache = { img: tilesetImage, data: g.getImageData(0, 0, c.width, c.height).data, width: c.width, height: c.height };
        } catch (e) {
            return null;
        }
    }
    const w = Math.min(tileSize, tilesetPixelCache.width - tile.x);
    const h = Math.min(tileSize, tilesetPixelCache.height - tile.y);
    if (w <= 0 || h <= 0) return null;
    const r = fitRectFromPixels(tilesetPixelCache.data, tilesetPixelCache.width, tile.x, tile.y, w, h);
    if (!r || (w === tileSize && h === tileSize)) return r;
    // a tile cut off by the image edge: the rect is in units of the part that exists
    return { x: r.x * w / tileSize, y: r.y * h / tileSize, w: r.w * w / tileSize, h: r.h * h / tileSize };
}

// The solid box of a tile as {x, y, w, h} in 0-1 units, or null when the whole tile is solid.
// The selected-tile preview outlines it. The game measures a tileset tile's fit itself, with the
// same alpha cutoff (fitTileHitboxes in gameGenerator.js), so the two agree.
function tileHitboxRect(tile, isCustom) {
    if (!tile || !tile.hitbox || tile.hitbox === 'full') return null;
    let r;
    if (tile.hitbox === 'fit') r = isCustom ? tile.fitRect : tilesetTileFitRect(tile);
    else if (tile.hitbox === 'custom') {
        if (isCustom) return null;
        const p = tileCustomHitboxPx(tile);
        r = { x: p.x / tileSize, y: p.y / tileSize, w: p.w / tileSize, h: p.h / tileSize };
    }
    else r = hitboxPresets[tile.hitbox];
    if (!r || (r.x === 0 && r.y === 0 && r.w === 1 && r.h === 1)) return null;
    return r;
}

// Populate the motion-effect controls from a tile object (custom or tileset).
function populateTileEffectControls(t) {
    const sel = document.getElementById('tile-effect-type');
    const intens = document.getElementById('tile-effect-intensity');
    const speed = document.getElementById('tile-effect-speed');
    const intensV = document.getElementById('tile-effect-intensity-value');
    const speedV = document.getElementById('tile-effect-speed-value');
    const params = document.getElementById('tile-effect-params');
    if (!sel) return;
    const eff = (t && t.effect) || 'none';
    sel.value = eff;
    const i = (t && t.effectIntensity) || 5;
    const s = (t && t.effectSpeed) || 5;
    if (intens) intens.value = i;
    if (speed) speed.value = s;
    if (intensV) intensV.textContent = i;
    if (speedV) speedV.textContent = s;
    if (params) params.style.display = eff === 'none' ? 'none' : '';
}

// Read motion-effect controls and write to the currently selected tile.
function updateSelectedTileEffect() {
    const effEl = document.getElementById('tile-effect-type');
    const intensEl = document.getElementById('tile-effect-intensity');
    const speedEl = document.getElementById('tile-effect-speed');
    if (!effEl) return;
    const effect = effEl.value;
    const intensity = parseInt(intensEl && intensEl.value) || 5;
    const speed = parseInt(speedEl && speedEl.value) || 5;
    const intensV = document.getElementById('tile-effect-intensity-value');
    const speedV = document.getElementById('tile-effect-speed-value');
    if (intensV) intensV.textContent = intensity;
    if (speedV) speedV.textContent = speed;
    const params = document.getElementById('tile-effect-params');
    if (params) params.style.display = effect === 'none' ? 'none' : '';

    let target = null;
    if (isCustomTile(selectedTileKey) && customTiles[selectedTileKey]) {
        target = customTiles[selectedTileKey];
    } else if (tiles[selectedTileKey]) {
        target = tiles[selectedTileKey];
    }
    if (!target) return;

    if (effect === 'none') {
        delete target.effect;
        delete target.effectIntensity;
        delete target.effectSpeed;
    } else {
        target.effect = effect;
        target.effectIntensity = intensity;
        target.effectSpeed = speed;
    }
    markDirty();
    // Reflect the change in the live preview immediately.
    if (typeof startSelectedTileEffectPreview === 'function') {
        startSelectedTileEffectPreview();
    }
}

// ============================================
// CUSTOM TILES PALETTE
// ============================================

function renderCustomTilesPalette() {
    const grid = document.getElementById('custom-tile-grid');
    const emptyMsg = document.getElementById('custom-tiles-empty');
    if (!grid) return;

    // Clear existing tiles (keep empty message)
    const existingTiles = grid.querySelectorAll('.custom-tile-item');
    existingTiles.forEach(el => el.remove());

    const customTileKeys = Object.keys(customTiles);

    // Show/hide empty message
    if (emptyMsg) {
        emptyMsg.style.display = customTileKeys.length === 0 ? 'block' : 'none';
    }

    // Render each custom tile
    customTileKeys.forEach((key, index) => {
        const tile = customTiles[key];
        const div = document.createElement('div');
        div.className = 'tile-item custom-tile-item';
        div.dataset.key = key;
        if (selectedTileKey === key) {
            div.classList.add('selected');
        }

        // Create mini canvas for preview
        const miniCanvas = document.createElement('canvas');
        miniCanvas.width = tileSize;
        miniCanvas.height = tileSize;
        miniCanvas.style.imageRendering = 'pixelated';
        const mctx = miniCanvas.getContext('2d');
        mctx.imageSmoothingEnabled = false;

        // Draw from cached image or load from data URL
        const img = getCustomTileImage(key);
        if (img && img.complete) {
            mctx.drawImage(img, 0, 0, tileSize, tileSize);
        } else if (img) {
            img.onload = () => {
                mctx.drawImage(img, 0, 0, tileSize, tileSize);
            };
        }

        div.appendChild(miniCanvas);

        // Set tooltip to show tile name on hover
        div.title = tile.name || 'Custom Tile';

        // Click to select
        div.onclick = (e) => {
            if (!e.target.closest('.custom-tile-actions')) {
                selectTile(key);
            }
        };

        // Hover actions (edit/delete)
        const actions = document.createElement('div');
        actions.className = 'custom-tile-actions';
        actions.innerHTML = `
            <button onclick="openPixelEditor('${key}')" title="Edit"><svg class="gm-icon"><use href="#icon-pencil"/></svg></button>
            <button onclick="deleteCustomTile('${key}')" title="Delete"><svg class="gm-icon"><use href="#icon-trash"/></svg></button>
        `;
        div.appendChild(actions);

        grid.appendChild(div);
    });
}

function deleteCustomTile(key) {
    if (!customTiles[key]) return;

    const tileName = customTiles[key].name || key;

    // Count usage in current level
    let usageCount = 0;
    for (let y = 0; y < level.length; y++) {
        for (let x = 0; x < level[y].length; x++) {
            if (level[y][x] === key) usageCount++;
        }
    }

    // Count usage in other levels
    let totalUsage = usageCount;
    for (let i = 0; i < levels.length; i++) {
        if (i === currentLevelIndex) continue;
        const lvl = levels[i];
        if (lvl.tiles) {
            for (let y = 0; y < lvl.tiles.length; y++) {
                for (let x = 0; x < lvl.tiles[y].length; x++) {
                    if (lvl.tiles[y][x] === key) totalUsage++;
                }
            }
        }
    }

    // Build message
    let message = `Delete custom tile <strong>"${tileName}"</strong>?`;
    if (totalUsage > 0) {
        message += `<div class="warning"><svg class="gm-icon"><use href="#icon-warning"/></svg> This tile is used <strong>${totalUsage} time${totalUsage > 1 ? 's' : ''}</strong> in your level${levels.length > 1 ? 's' : ''}. Those tiles will be cleared.</div>`;
    }

    showConfirmModal({
        title: 'Delete Custom Tile',
        message: message,
        confirmText: 'Delete',
        cancelText: 'Cancel',
        confirmStyle: 'danger',
        onConfirm: () => {
            // Remove from current level
            for (let y = 0; y < level.length; y++) {
                level[y] = level[y].split('').map(c => c === key ? '.' : c).join('');
            }

            // Remove from all other levels
            for (let i = 0; i < levels.length; i++) {
                if (i === currentLevelIndex) continue;
                const lvl = levels[i];
                if (lvl.tiles) {
                    for (let y = 0; y < lvl.tiles.length; y++) {
                        lvl.tiles[y] = lvl.tiles[y].split('').map(c => c === key ? '.' : c).join('');
                    }
                }
            }

            // Remove from customTiles
            delete customTiles[key];

            // Remove from cache
            delete customTileImageCache[key];

            // If this was selected, deselect
            if (selectedTileKey === key) {
                selectTile('.');
            }

            markDirty();
            renderCustomTilesPalette();
            draw();
            showToast(`Deleted custom tile "${tileName}"`, 'info');
        }
    });
}

// Clear the multi-cell stamp brush. Pass silent=true to skip the toast
// (used when the user is implicitly switching away from tile painting,
// e.g. selecting an object to place, pressing Escape).
function clearTileBrush(silent) {
    if (!tileBrush && !tilesetSelectionRect) return;
    tileBrush = null;
    tilesetSelectionRect = null;
    if (typeof updateBrushIndicator === 'function') updateBrushIndicator();
    if (typeof renderTilesetPreview === 'function') renderTilesetPreview();
    if (!silent) showToast('Brush cleared');
}
