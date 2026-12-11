/**
 * @fileoverview 動画視聴ページの「次に見る」エリア内ショート動画シェルフにおいて、
 * 左クリック長押し＋左右ドラッグによるページ送り（左右矢印ボタン連動）を制御するクラス
 */

class ShortsShelfDragController {
  /**
   * @param {Object} [options]
   * @param {number} [options.dragStartThreshold=8] - ドラッグ開始とみなす移動量(px)
   * @param {number} [options.pageTurnThreshold=40] - ページ送り（矢印ボタン押下）を発火させる横移動量(px)
   */
  constructor({ dragStartThreshold = 8, pageTurnThreshold = 40 } = {}) {
    this.dragStartThreshold = dragStartThreshold;
    this.pageTurnThreshold = pageTurnThreshold;

    this.enabled = false;
    this.isAttached = false;

    this.dragState = {
      isPointerDown: false,
      isDragging: false,
      isVerticalScroll: false,
      startX: 0,
      startY: 0,
      activeShelf: null
    };

    this.suppressNextClick = false;
    this.suppressClickTimer = null;

    this.boundOnMouseDown = this.onMouseDown.bind(this);
    this.boundOnMouseMove = this.onMouseMove.bind(this);
    this.boundOnMouseUp = this.onMouseUp.bind(this);
    this.boundOnDragStart = this.onDragStart.bind(this);
    this.boundOnClick = this.onClick.bind(this);
    this.boundOnWindowBlur = this.onWindowBlur.bind(this);
  }

  /**
   * 機能の有効／無効を切り替え、リスナーとCSSクラスを同期する
   * @param {boolean} enabled
   */
  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    document.documentElement.classList.toggle('you-utility-shorts-drag-enabled', this.enabled);

    if (this.enabled) {
      this.attach();
    } else {
      this.detach();
    }
  }

  /**
   * 【特殊な実装】YouTubeのSPA遷移や関連動画エリアの遅延レンダリングに追従するため、
   * 個別DOM要素ではなく document へのイベント委譲でドラッグ操作を監視する。
   */
  attach() {
    if (this.isAttached) return;
    document.addEventListener('mousedown', this.boundOnMouseDown);
    document.addEventListener('mousemove', this.boundOnMouseMove);
    document.addEventListener('mouseup', this.boundOnMouseUp);
    document.addEventListener('dragstart', this.boundOnDragStart);
    document.addEventListener('click', this.boundOnClick, true);
    window.addEventListener('blur', this.boundOnWindowBlur);
    this.isAttached = true;
  }

  /**
   * 登録したイベントリスナーを解除し内部状態をリセットする
   */
  detach() {
    if (!this.isAttached) return;
    document.removeEventListener('mousedown', this.boundOnMouseDown);
    document.removeEventListener('mousemove', this.boundOnMouseMove);
    document.removeEventListener('mouseup', this.boundOnMouseUp);
    document.removeEventListener('dragstart', this.boundOnDragStart);
    document.removeEventListener('click', this.boundOnClick, true);
    window.removeEventListener('blur', this.boundOnWindowBlur);
    this.isAttached = false;
    this.resetDragState();
    this.clearClickSuppression();
  }

  /**
   * ドラッグ状態をリセットし、一時付与したCSSクラスを除去する
   */
  resetDragState() {
    if (this.dragState.activeShelf) {
      this.dragState.activeShelf.classList.remove('you-utility-shorts-dragging');
    }
    document.documentElement.classList.remove('you-utility-shorts-dragging-global');

    this.dragState.isPointerDown = false;
    this.dragState.isDragging = false;
    this.dragState.isVerticalScroll = false;
    this.dragState.startX = 0;
    this.dragState.startY = 0;
    this.dragState.activeShelf = null;
  }

  /**
   * ドラッグ直後のクリック誤爆防止フラグを一定時間だけ有効化する
   */
  armClickSuppression() {
    this.clearClickSuppression();
    this.suppressNextClick = true;
    // クリックイベントが発火しないケースでも次の通常操作に影響しないよう自動解除
    this.suppressClickTimer = setTimeout(() => {
      this.suppressNextClick = false;
      this.suppressClickTimer = null;
    }, 300);
  }

  /**
   * クリック誤爆防止フラグを解除する
   */
  clearClickSuppression() {
    this.suppressNextClick = false;
    if (this.suppressClickTimer) {
      clearTimeout(this.suppressClickTimer);
      this.suppressClickTimer = null;
    }
  }

  /**
   * 操作対象となる「動画視聴ページの次に見るエリア内ショート動画シェルフ」を判定して返す
   * @param {EventTarget|null} target
   * @returns {HTMLElement|null}
   */
  findTargetShelf(target) {
    if (!this.enabled || window.location.pathname !== '/watch') return null;
    if (!(target instanceof Element)) return null;

    // 動画視聴ページの「次に見る」コンテナ内（狭い画面で #below 側へ移動した #related を含む）に限定
    const relatedContainer = target.closest('#secondary, #related, ytd-watch-next-secondary-results-renderer');
    if (!relatedContainer) return null;

    // 従来UI (ytd-reel-shelf-renderer) および新UI (grid-shelf-view-model) のショート動画シェルフを検出
    let shelf = target.closest('ytd-reel-shelf-renderer');
    if (!shelf) {
      const gridShelf = target.closest('grid-shelf-view-model');
      if (gridShelf && gridShelf.querySelector('a[href^="/shorts/"], ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2')) {
        shelf = gridShelf;
      }
    }
    if (!shelf) return null;

    // 既存の左右矢印ボタン・ヘッダー・3点メニューボタン等の操作は阻害しない
    if (
      target.closest(
        '#title-container, #header, #left-arrow, #right-arrow, #left-arrow-button, #right-arrow-button, ' +
        '#left-arrow-container, #right-arrow-container, ytd-menu-renderer, yt-icon-button, button, ' +
        '.shortsLockupViewModelHostOutsideMetadataMenu'
      )
    ) {
      return null;
    }

    // ショート動画のアイテム一覧領域上での操作のみを対象とする
    const inItemsArea = target.closest(
      '#items, #scroll-container, yt-horizontal-list-renderer, ytd-reel-item-renderer, ' +
      'ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, .ytGridShelfViewModelGridShelfRow'
    );
    if (!inItemsArea) return null;

    return shelf;
  }

  /**
   * 対象要素およびシェルフ内の祖先要素が視覚的に表示かつクリック可能かを判定する
   * @param {HTMLElement} el
   * @param {HTMLElement} shelf
   * @returns {boolean}
   */
  isClickableButton(el, shelf) {
    if (!el || !el.isConnected) return false;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;

    let current = el;
    while (current && current !== shelf) {
      if (current.hidden) return false;
      const style = window.getComputedStyle(current);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        style.opacity === '0' ||
        style.pointerEvents === 'none'
      ) {
        return false;
      }
      current = current.parentElement;
    }

    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  /**
   * シェルフ内の左／右矢印ボタン（操作可能な要素）を検索する
   * @param {HTMLElement} shelf
   * @param {'next'|'prev'} direction
   * @returns {HTMLElement|null}
   */
  findArrowButton(shelf, direction) {
    if (!shelf) return null;

    const selectors = direction === 'next'
      ? [
          '#right-arrow button',
          '#right-arrow-button button',
          'button#right-arrow',
          '#right-arrow-container button',
          '#right-arrow ytd-button-renderer',
          '#right-arrow',
          'button[aria-label*="次"]',
          'button[aria-label*="Next" i]'
        ]
      : [
          '#left-arrow button',
          '#left-arrow-button button',
          'button#left-arrow',
          '#left-arrow-container button',
          '#left-arrow ytd-button-renderer',
          '#left-arrow',
          'button[aria-label*="前"]',
          'button[aria-label*="Previous" i]'
        ];

    for (const selector of selectors) {
      const candidates = shelf.querySelectorAll(selector);
      for (const candidate of candidates) {
        if (this.isClickableButton(candidate, shelf)) {
          return candidate;
        }
      }
    }

    return null;
  }

  /**
   * マウス押下時の処理（左クリックのみドラッグ待機を開始）
   * @param {MouseEvent} e
   */
  onMouseDown(e) {
    if (e.button !== 0) return;

    const shelf = this.findTargetShelf(e.target);
    if (!shelf) return;

    this.dragState.isPointerDown = true;
    this.dragState.isDragging = false;
    this.dragState.isVerticalScroll = false;
    this.dragState.startX = e.clientX;
    this.dragState.startY = e.clientY;
    this.dragState.activeShelf = shelf;
  }

  /**
   * 【特殊な実装】ショート動画カード（<a> / <img>）のブラウザ標準ドラッグ（ゴースト画像）を抑止し、
   * 左クリック長押し移動でスムーズにページ送り操作できるようにする。
   * @param {DragEvent} e
   */
  onDragStart(e) {
    if (this.dragState.isPointerDown) {
      e.preventDefault();
    }
  }

  /**
   * マウス移動時の処理（横方向ドラッグの開始判定）
   * @param {MouseEvent} e
   */
  onMouseMove(e) {
    if (!this.dragState.isPointerDown || this.dragState.isVerticalScroll) return;

    const dx = e.clientX - this.dragState.startX;
    const dy = e.clientY - this.dragState.startY;

    if (!this.dragState.isDragging) {
      if (Math.hypot(dx, dy) < this.dragStartThreshold) return;

      // 縦方向が優位な場合は通常のページスクロールとして扱い介入しない
      if (Math.abs(dy) > Math.abs(dx)) {
        this.dragState.isVerticalScroll = true;
        return;
      }

      this.dragState.isDragging = true;
      if (this.dragState.activeShelf) {
        this.dragState.activeShelf.classList.add('you-utility-shorts-dragging');
      }
      document.documentElement.classList.add('you-utility-shorts-dragging-global');

      // ドラッグ開始時に誤って選択されたテキストを解除
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        selection.removeAllRanges();
      }
    }
  }

  /**
   * マウスボタン解放時の処理（閾値以上の横ドラッグでYouTubeの左右矢印ボタンを押下）
   * @param {MouseEvent} e
   */
  onMouseUp(e) {
    if (!this.dragState.isPointerDown) return;

    const { isDragging, startX, startY, activeShelf } = this.dragState;

    if (isDragging) {
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (
        activeShelf &&
        activeShelf.isConnected &&
        Math.abs(dx) >= this.pageTurnThreshold &&
        Math.abs(dx) > Math.abs(dy)
      ) {
        // 左へドラッグ (dx < 0) で右側の動画へ進む、右へドラッグ (dx > 0) で左側の動画へ戻る
        const direction = dx < 0 ? 'next' : 'prev';
        const arrowBtn = this.findArrowButton(activeShelf, direction);
        if (arrowBtn) {
          arrowBtn.click();
        }
      }

      // ドラッグ後の意図しないショート動画リンク遷移を防止（プログラム由来の arrowBtn.click() 実行後に有効化）
      this.armClickSuppression();
    }

    this.resetDragState();
  }

  /**
   * 【特殊な実装】ドラッグ完了直後にショート動画リンクのクリック遷移が誤発火するのを
   * キャプチャフェーズで消費・抑制する。
   * @param {MouseEvent} e
   */
  onClick(e) {
    if (this.suppressNextClick && e.isTrusted) {
      e.preventDefault();
      e.stopPropagation();
      this.clearClickSuppression();
    }
  }

  /**
   * ウィンドウフォーカス喪失時にドラッグ状態をクリーンアップする
   */
  onWindowBlur() {
    if (this.dragState.isPointerDown) {
      this.resetDragState();
    }
  }
}
