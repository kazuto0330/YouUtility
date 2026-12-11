/**
 * @fileoverview YouUtility オプション設定画面のUI制御スクリプト
 */

let currentFallbackList = [];

document.addEventListener('DOMContentLoaded', () => {
  // DOM要素の参照取得
  const pinToggle = document.getElementById('pin-toggle');
  const langSelect = document.getElementById('lang-select');
  const themeSelect = document.getElementById('theme-select');
  const sizeInput = document.getElementById('size-input');
  const sizeSlider = document.getElementById('size-slider');
  const posBtns = document.querySelectorAll('.pos-btn');
  const modeBtns = document.querySelectorAll('.mode-btn');
  const positionGrid = document.getElementById('position-grid');
  const freeCoordsDisplay = document.getElementById('free-coords-display');
  const coordX = document.getElementById('coord-x');
  const coordY = document.getElementById('coord-y');

  const autoResToggle = document.getElementById('auto-res-toggle');
  const mainResSelect = document.getElementById('main-res-select');
  
  const playlistResToggle = document.getElementById('playlist-res-toggle');
  const playlistResSelect = document.getElementById('playlist-res-select');

  const resSettingsContent = document.getElementById('res-settings-content');
  const fallbackResList = document.getElementById('fallback-res-list');
  const addResSelect = document.getElementById('add-res-select');
  const addResBtn = document.getElementById('add-res-btn');
  const shortsShelfDragToggle = document.getElementById('shorts-shelf-drag-toggle');

  // 設定のロードとUI初期化
  chrome.storage.local.get([
    'isPinned', 'position', 'size', 'theme', 'lang', 'pinMode',
    'freePosition', 'autoResolution', 'mainResolution', 'fallbackResolutions',
    'playlistResolution', 'enablePlaylistResolution', 'enableShortsShelfDrag'
  ], (result) => {
    let lang = result.lang;
    if (!lang) {
      const browserLang = navigator.language || navigator.userLanguage; 
      lang = browserLang.startsWith('ja') ? 'ja' : 'en';
    }

    const settings = { ...DEFAULT_SETTINGS, lang, ...result };
    if (!result.lang) {
      chrome.storage.local.set({ lang });
    }
    
    // 一般・ミニプレイヤー設定のUI反映
    pinToggle.checked = settings.isPinned;
    langSelect.value = settings.lang;
    themeSelect.value = settings.theme;
    sizeInput.value = settings.size;
    sizeSlider.value = settings.size;
    updatePositionUI(settings.position);
    updateModeUI(settings.pinMode, settings.freePosition);

    // 解像度設定のUI反映
    autoResToggle.checked = settings.autoResolution;
    mainResSelect.value = settings.mainResolution;
    
    playlistResToggle.checked = settings.enablePlaylistResolution;
    playlistResSelect.value = settings.playlistResolution;

    currentFallbackList = settings.fallbackResolutions || [];
    renderFallbackList();
    updateResolutionUI(settings.autoResolution);

    // ショート動画エリア設定のUI反映
    shortsShelfDragToggle.checked = settings.enableShortsShelfDrag;
    
    applyTheme(settings.theme);
    applyLanguage(settings.lang);
  });

  // イベントリスナーの登録
  pinToggle.addEventListener('change', () => saveAndSync({ isPinned: pinToggle.checked }));
  
  langSelect.addEventListener('change', () => {
    applyLanguage(langSelect.value);
    saveAndSync({ lang: langSelect.value });
  });

  themeSelect.addEventListener('change', () => {
    applyTheme(themeSelect.value);
    saveAndSync({ theme: themeSelect.value });
  });

  sizeInput.addEventListener('change', () => {
    const val = parseInt(sizeInput.value, 10);
    sizeSlider.value = val;
    saveAndSync({ size: val });
  });

  sizeSlider.addEventListener('input', () => {
    const val = parseInt(sizeSlider.value, 10);
    sizeInput.value = val;
    saveAndSync({ size: val });
  });

  posBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      updatePositionUI(btn.dataset.pos);
      saveAndSync({ position: btn.dataset.pos });
    });
  });

  modeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.mode;
      chrome.storage.local.get(['freePosition'], (res) => {
        const fp = res.freePosition || DEFAULT_SETTINGS.freePosition;
        updateModeUI(mode, fp);
        saveAndSync({ pinMode: mode });
      });
    });
  });

  // 解像度設定イベント
  autoResToggle.addEventListener('change', () => {
    updateResolutionUI(autoResToggle.checked);
    saveAndSync({ autoResolution: autoResToggle.checked });
  });

  mainResSelect.addEventListener('change', () => {
    saveAndSync({ mainResolution: mainResSelect.value });
  });
  
  playlistResToggle.addEventListener('change', () => {
    saveAndSync({ enablePlaylistResolution: playlistResToggle.checked });
  });

  playlistResSelect.addEventListener('change', () => {
    saveAndSync({ playlistResolution: playlistResSelect.value });
  });

  // ショート動画エリア設定イベント
  shortsShelfDragToggle.addEventListener('change', () => {
    saveAndSync({ enableShortsShelfDrag: shortsShelfDragToggle.checked });
  });

  addResBtn.addEventListener('click', () => {
    const res = addResSelect.value;
    if (!currentFallbackList.includes(res)) {
      currentFallbackList.push(res);
      renderFallbackList();
      saveAndSync({ fallbackResolutions: currentFallbackList });
    }
  });

  // フォールバックリストの描画
  function renderFallbackList() {
    fallbackResList.innerHTML = '';
    currentFallbackList.forEach((res, index) => {
      const item = document.createElement('div');
      item.className = 'fallback-item';
      item.draggable = true;
      item.dataset.index = index;
      item.dataset.value = res;

      item.innerHTML = `
        <span class="drag-handle">☰</span>
        <span class="res-name">${RES_LABELS[res] || res}</span>
        <button class="remove-res-btn" title="Remove">&times;</button>
      `;

      item.querySelector('.remove-res-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        currentFallbackList.splice(index, 1);
        renderFallbackList();
        saveAndSync({ fallbackResolutions: currentFallbackList });
      });

      // ドラッグ＆ドロップ並び替えイベント
      item.addEventListener('dragstart', handleDragStart);
      item.addEventListener('dragover', handleDragOver);
      item.addEventListener('drop', handleDrop);
      item.addEventListener('dragend', handleDragEnd);
      item.addEventListener('dragenter', e => e.preventDefault());

      fallbackResList.appendChild(item);
    });
  }

  // ドラッグ＆ドロップハンドラー
  let dragSourceItem = null;

  function handleDragStart(e) {
    dragSourceItem = this;
    this.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', this.dataset.index);
  }

  function handleDragOver(e) {
    if (e.preventDefault) e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    return false;
  }

  function handleDrop(e) {
    if (e.stopPropagation) e.stopPropagation();
    
    if (dragSourceItem !== this) {
      const fromIndex = parseInt(dragSourceItem.dataset.index, 10);
      const toIndex = parseInt(this.dataset.index, 10);
      
      const movedItem = currentFallbackList.splice(fromIndex, 1)[0];
      currentFallbackList.splice(toIndex, 0, movedItem);
      
      renderFallbackList();
      saveAndSync({ fallbackResolutions: currentFallbackList });
    }
    return false;
  }

  function handleDragEnd() {
    this.classList.remove('dragging');
    dragSourceItem = null;
  }

  // UI状態更新ヘルパー関数群
  function updateResolutionUI(enabled) {
    if (enabled) {
      resSettingsContent.classList.remove('disabled');
    } else {
      resSettingsContent.classList.add('disabled');
    }
  }

  function updatePositionUI(position) {
    posBtns.forEach(btn => {
      if (btn.dataset.pos === position) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  }

  function updateModeUI(mode, freePosition) {
    modeBtns.forEach(btn => {
      if (btn.dataset.mode === mode) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });

    if (mode === 'free') {
      positionGrid.style.display = 'none';
      freeCoordsDisplay.style.display = 'block';
      if (freePosition) {
        coordX.textContent = Math.round(freePosition.left);
        coordY.textContent = Math.round(freePosition.top);
      }
    } else {
      positionGrid.style.display = 'grid';
      freeCoordsDisplay.style.display = 'none';
    }
  }

  function applyTheme(theme) {
    const body = document.body;
    if (theme === 'system') {
      const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      body.setAttribute('data-theme', isDark ? 'dark' : 'light');
    } else {
      body.setAttribute('data-theme', theme);
    }
  }

  function applyLanguage(lang) {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const text = getTranslation(lang, key);
      if (text) el.textContent = text;
    });
  }

  /**
   * 設定値をstorageに保存し、YouTubeタブへブロードキャスト
   * @param {Object} data 
   */
  function saveAndSync(data) {
    chrome.storage.local.set(data);
    chrome.tabs.query({ url: "*://www.youtube.com/*" }, (tabs) => {
      tabs.forEach(tab => {
        chrome.tabs.sendMessage(tab.id, { action: "updateSettings", settings: data });
      });
    });
  }
});
