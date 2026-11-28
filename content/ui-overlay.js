/**
 * @fileoverview ミニプレイヤー上のオーバーレイUI（閉じるボタン、保存ボタン、モード切替ボタン、リサイズハンドル）を管理するクラス
 */

class UiOverlay {
  /**
   * @param {Object} options
   * @param {Function} options.onClose - 閉じるボタン押下時のコールバック
   * @param {Function} options.onSave - 保存ボタン押下時のコールバック
   * @param {Function} options.onToggleMode - モード切替ボタン押下時のコールバック
   * @param {Function} options.getLang - 現在の言語を取得する関数
   */
  constructor({ onClose, onSave, onToggleMode, getLang }) {
    this.onClose = onClose;
    this.onSave = onSave;
    this.onToggleMode = onToggleMode;
    this.getLang = getLang;

    this.closeButton = null;
    this.saveButton = null;
    this.modeToggleButton = null;
    this.resizeHandles = [];
    this.saveTimeout = null;
  }

  /**
   * 現在の言語に応じた翻訳テキストを取得
   * @param {string} key 
   * @returns {string}
   */
  getText(key) {
    const lang = typeof this.getLang === 'function' ? this.getLang() : 'en';
    return getTranslation(lang, key);
  }

  /**
   * 閉じるボタン（×）を生成
   * @returns {HTMLElement}
   */
  createCloseButton() {
    const btn = document.createElement('div');
    btn.className = 'you-utility-close-btn';
    btn.innerHTML = '&times;';
    btn.title = this.getText('close');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof this.onClose === 'function') {
        this.onClose();
      }
    });
    return btn;
  }

  /**
   * モード切替ボタン（端固定 / 自由位置）を生成
   * @returns {HTMLElement}
   */
  createModeToggleButton() {
    const btn = document.createElement('button');
    btn.className = 'you-utility-mode-toggle-btn';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof this.onToggleMode === 'function') {
        this.onToggleMode();
      }
    });
    document.body.appendChild(btn);
    return btn;
  }

  /**
   * モード切替ボタンの表示テキストを更新
   * @param {string} pinMode - 'corner' または 'free'
   */
  updateModeToggleButtonText(pinMode) {
    if (!this.modeToggleButton) return;
    const isCorner = pinMode === 'corner';
    this.modeToggleButton.textContent = isCorner
      ? this.getText('modeToFree')
      : this.getText('modeToCorner');
  }

  /**
   * 設定保存ボタンを生成
   * @returns {HTMLElement}
   */
  createSaveButton() {
    const btn = document.createElement('button');
    btn.className = 'you-utility-save-btn';
    btn.textContent = this.getText('save');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeof this.onSave === 'function') {
        this.onSave();
      }
    });
    document.body.appendChild(btn);
    return btn;
  }

  /**
   * 保存完了状態の表示に更新
   */
  setSavedState() {
    if (this.saveButton) {
      this.saveButton.textContent = this.getText('saved');
      if (this.saveTimeout) clearTimeout(this.saveTimeout);
      this.saveTimeout = setTimeout(() => this.hideSaveAndModeButtons(), 1000);
    }
  }

  /**
   * 保存・モード切替ボタンを非表示化
   */
  hideSaveAndModeButtons() {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
      this.saveTimeout = null;
    }
    if (this.saveButton) this.saveButton.classList.remove('visible');
    if (this.modeToggleButton) this.modeToggleButton.classList.remove('visible');
  }

  /**
   * 【特殊な実装】プレイヤーの位置および画面端の制約を計算し、
   * 重ならない位置に保存ボタンとモード切替ボタンを表示する。
   * @param {HTMLElement} playerReference - プレイヤーDOM要素
   * @param {Object} currentSettings - 現在の設定情報
   */
  showSaveAndModeButtons(playerReference, currentSettings) {
    if (!playerReference) return;

    if (!this.saveButton) this.saveButton = this.createSaveButton();
    if (!this.modeToggleButton) this.modeToggleButton = this.createModeToggleButton();
    this.updateModeToggleButtonText(currentSettings.pinMode);

    const rect = playerReference.getBoundingClientRect();
    const btnRect = this.saveButton.getBoundingClientRect();
    const modeBtnRect = this.modeToggleButton.getBoundingClientRect();
    const winWidth = window.innerWidth;
    const winHeight = window.innerHeight;

    let btnTop;
    const margin = 12;
    const gap = 8;
    const isTopHalf = (rect.top + rect.height / 2) < (winHeight / 2);

    if (isTopHalf) {
      btnTop = rect.bottom + margin;
    } else {
      btnTop = rect.top - btnRect.height - margin;
    }

    const isLeftHalf = (rect.left + rect.width / 2) < (winWidth / 2);
    const totalWidth = btnRect.width + gap + modeBtnRect.width;

    let btnLeft;
    if (isLeftHalf) {
      btnLeft = rect.left;
    } else {
      btnLeft = rect.right - totalWidth;
    }

    this.saveButton.style.top = `${btnTop}px`;
    this.saveButton.style.left = `${btnLeft}px`;
    this.saveButton.classList.add('visible');
    this.saveButton.textContent = this.getText('save');

    this.modeToggleButton.style.top = `${btnTop}px`;
    this.modeToggleButton.style.left = `${btnLeft + btnRect.width + gap}px`;
    this.modeToggleButton.classList.add('visible');

    if (this.saveTimeout) clearTimeout(this.saveTimeout);
    this.saveTimeout = setTimeout(() => this.hideSaveAndModeButtons(), 5000);
  }

  /**
   * 四隅のリサイズハンドルを生成
   * @returns {HTMLElement[]}
   */
  createResizeHandles() {
    const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
    return corners.map(corner => {
      const handle = document.createElement('div');
      handle.className = `you-utility-resize-handle ${corner}`;
      handle.dataset.corner = corner;
      return handle;
    });
  }

  /**
   * プレイヤー要素へUIコントロールを配置
   * @param {HTMLElement} playerElement 
   */
  attach(playerElement) {
    if (!playerElement) return;

    // 閉じるボタン
    if (!this.closeButton) this.closeButton = this.createCloseButton();
    playerElement.appendChild(this.closeButton);

    // リサイズハンドル
    this.resizeHandles = this.createResizeHandles();
    this.resizeHandles.forEach(h => playerElement.appendChild(h));
  }

  /**
   * UIコントロールをDOMから取り外しクリーンアップ
   */
  detach() {
    this.hideSaveAndModeButtons();

    if (this.closeButton?.parentNode) {
      this.closeButton.remove();
    }
    this.closeButton = null;

    if (this.saveButton?.parentNode) {
      this.saveButton.remove();
    }
    this.saveButton = null;

    if (this.modeToggleButton?.parentNode) {
      this.modeToggleButton.remove();
    }
    this.modeToggleButton = null;

    this.resizeHandles.forEach(h => h.parentNode?.remove());
    this.resizeHandles = [];
  }
}
