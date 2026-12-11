/**
 * @fileoverview ミニプレイヤーのドラッグ移動および四隅リサイズ制御を担当するクラス
 */

class DragResizeController {
  /**
   * @param {Object} options
   * @param {Function} options.onDragStart - ドラッグまたはリサイズ開始時のコールバック（保存ボタン非表示用）
   * @param {Function} options.onDragEnd - ドラッグまたはリサイズ完了時のコールバック（新設定の適用と保存ボタン表示用）
   * @param {Function} options.getSettings - 最新の設定を取得する関数
   */
  constructor({ onDragStart, onDragEnd, getSettings }) {
    this.onDragStart = onDragStart;
    this.onDragEnd = onDragEnd;
    this.getSettings = getSettings;

    this.playerElement = null;

    // ドラッグ・リサイズの内部状態
    this.dragData = {
      isDragging: false,
      isResizing: false,
      resizeCorner: null,
      startX: 0,
      startY: 0,
      initialLeft: 0,
      initialTop: 0,
      initialWidth: 0,
      initialHeight: 0,
      hasMoved: false,
      isClickSuppressed: false
    };

    // イベントリスナーの this バインド
    this.boundOnMouseDown = this.onMouseDown.bind(this);
    this.boundOnMouseMove = this.onMouseMove.bind(this);
    this.boundOnMouseUp = this.onMouseUp.bind(this);
    this.boundOnClick = this.onClick.bind(this);
  }

  /**
   * プレイヤー要素へのイベントリスナー登録
   * @param {HTMLElement} playerElement 
   */
  attach(playerElement) {
    this.playerElement = playerElement;
    this.playerElement.addEventListener('mousedown', this.boundOnMouseDown);
    this.playerElement.addEventListener('click', this.boundOnClick, true);
    document.addEventListener('mousemove', this.boundOnMouseMove);
    document.addEventListener('mouseup', this.boundOnMouseUp);
  }

  /**
   * イベントリスナーの解除
   */
  detach() {
    if (this.playerElement) {
      this.playerElement.removeEventListener('mousedown', this.boundOnMouseDown);
      this.playerElement.removeEventListener('click', this.boundOnClick, true);
    }
    document.removeEventListener('mousemove', this.boundOnMouseMove);
    document.removeEventListener('mouseup', this.boundOnMouseUp);
    this.playerElement = null;
    this.resetDragState();
  }

  /**
   * 状態をリセット
   */
  resetDragState() {
    this.dragData.isDragging = false;
    this.dragData.isResizing = false;
    this.dragData.resizeCorner = null;
    this.dragData.hasMoved = false;
  }

  /**
   * ドラッグ・リサイズ開始
   * @param {MouseEvent} e 
   */
  onMouseDown(e) {
    if (!this.playerElement) return;
    // 左クリック以外（右クリックによるコンテキストメニュー操作等）ではドラッグ・リサイズを開始しない
    if (e.button !== 0) return;

    if (e.target.classList.contains('you-utility-resize-handle')) {
      this.dragData.isResizing = true;
      this.dragData.resizeCorner = e.target.dataset.corner;
    } else if (
      e.target.closest('.ytp-chrome-bottom') ||
      e.target.closest('.ytp-chrome-top') ||
      e.target.closest('.ytp-gradient-bottom') ||
      e.target.closest('.ytp-gradient-top') ||
      e.target.closest('.ytp-popup') ||
      e.target.closest('.you-utility-close-btn') ||
      e.target.closest('.you-utility-save-btn')
    ) {
      // YouTubeプレイヤーの操作バーやボタン上でのドラッグは無視
      return;
    } else {
      this.dragData.isDragging = true;
    }

    if (typeof this.onDragStart === 'function') {
      this.onDragStart();
    }

    this.dragData.hasMoved = false;
    this.dragData.isClickSuppressed = false;
    this.dragData.startX = e.clientX;
    this.dragData.startY = e.clientY;

    const rect = this.playerElement.getBoundingClientRect();
    this.dragData.initialLeft = rect.left;
    this.dragData.initialTop = rect.top;
    this.dragData.initialWidth = rect.width;
    this.dragData.initialHeight = rect.height;

    this.playerElement.style.setProperty('top', `${rect.top}px`, 'important');
    this.playerElement.style.setProperty('left', `${rect.left}px`, 'important');
    this.playerElement.style.setProperty('bottom', 'auto', 'important');
    this.playerElement.style.setProperty('right', 'auto', 'important');
    this.playerElement.style.setProperty('width', `${rect.width}px`, 'important');

    e.preventDefault();
  }

  /**
   * ドラッグ・リサイズ移動処理
   * @param {MouseEvent} e 
   */
  onMouseMove(e) {
    if (!this.dragData.isDragging && !this.dragData.isResizing) return;
    if (!this.playerElement) return;

    const dx = e.clientX - this.dragData.startX;
    const dy = e.clientY - this.dragData.startY;

    // わずかなブレ（5px未満）はクリック誤認識防止のため無視
    if (!this.dragData.hasMoved && Math.hypot(dx, dy) < 5) return;
    this.dragData.hasMoved = true;

    if (this.dragData.isResizing) {
      this.handleResizeMove(dx, dy);
    } else if (this.dragData.isDragging) {
      this.playerElement.style.setProperty('top', `${this.dragData.initialTop + dy}px`, 'important');
      this.playerElement.style.setProperty('left', `${this.dragData.initialLeft + dx}px`, 'important');
    }
  }

  /**
   * 【特殊な実装】動画標準の16:9アスペクト比を維持しながら
   * 操作されたハンドルに応じて幅・位置を計算するリサイズ処理。
   */
  handleResizeMove(dx, dy) {
    let newWidth = this.dragData.initialWidth;
    let newLeft = this.dragData.initialLeft;
    let newTop = this.dragData.initialTop;
    const aspect = 16 / 9;

    if (this.dragData.resizeCorner.includes('right')) {
      newWidth = this.dragData.initialWidth + dx;
    } else if (this.dragData.resizeCorner.includes('left')) {
      newWidth = this.dragData.initialWidth - dx;
    }

    // 最小・最大幅の制約
    const minWidth = 200;
    const maxWidth = window.innerWidth - 40;
    if (newWidth < minWidth) newWidth = minWidth;
    if (newWidth > maxWidth) newWidth = maxWidth;

    if (this.dragData.resizeCorner.includes('left')) {
      newLeft = this.dragData.initialLeft + (this.dragData.initialWidth - newWidth);
    }
    if (this.dragData.resizeCorner.includes('top')) {
      const newHeight = newWidth / aspect;
      newTop = this.dragData.initialTop - (newHeight - this.dragData.initialHeight);
    }

    this.playerElement.style.setProperty('width', `${newWidth}px`, 'important');
    this.playerElement.style.setProperty('left', `${newLeft}px`, 'important');
    this.playerElement.style.setProperty('top', `${newTop}px`, 'important');
  }

  /**
   * マウスボタンを離した時の処理（四隅吸着と座標更新）
   * @param {MouseEvent} e 
   */
  onMouseUp(e) {
    if (!this.dragData.isDragging && !this.dragData.isResizing) return;
    if (!this.playerElement) return;

    if (this.dragData.hasMoved) {
      // 【特殊な実装】ドラッグ直後に動画の再生/一時停止クリックが暴発するのを抑制
      this.dragData.isClickSuppressed = true;

      const rect = this.playerElement.getBoundingClientRect();
      const currentSettings = typeof this.getSettings === 'function' ? this.getSettings() : {};
      const updatedValues = {};

      if (currentSettings.pinMode === 'free') {
        updatedValues.freePosition = { top: rect.top, left: rect.left };
      } else {
        // 【特殊な実装】四隅の中で最も近い位置を自動判定して吸着
        const winWidth = window.innerWidth;
        const winHeight = window.innerHeight;
        const isTop = (rect.top + rect.height / 2) < (winHeight / 2);
        const isLeft = (rect.left + rect.width / 2) < (winWidth / 2);

        if (isTop) {
          updatedValues.position = isLeft ? 'top-left' : 'top-right';
        } else {
          updatedValues.position = isLeft ? 'bottom-left' : 'bottom-right';
        }
      }

      if (this.dragData.isResizing) {
        updatedValues.size = rect.width;
      }

      // インラインスタイルをリセット（CSS変数での制御に戻す）
      this.playerElement.style.removeProperty('top');
      this.playerElement.style.removeProperty('left');
      this.playerElement.style.removeProperty('bottom');
      this.playerElement.style.removeProperty('right');
      this.playerElement.style.removeProperty('width');

      if (typeof this.onDragEnd === 'function') {
        this.onDragEnd(updatedValues);
      }
    }

    this.resetDragState();
  }

  /**
   * 【特殊な実装】ドラッグ完了直後のクリックイベントをキャンセル
   * @param {MouseEvent} e 
   */
  onClick(e) {
    if (this.dragData.isClickSuppressed) {
      e.preventDefault();
      e.stopPropagation();
      this.dragData.isClickSuppressed = false;
      return false;
    }
  }
}
