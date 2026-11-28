/**
 * @fileoverview YouTubeプレイヤーのスクロール監視、DOMプレースホルダー挿入、
 * ピン留め（ミニプレイヤー化）および解除のライフサイクルを制御するクラス
 */

class PinManager {
  /**
   * @param {Object} options
   * @param {Function} options.onPinChange - ピン留め状態変更時のコールバック (isActive: boolean) => void
   * @param {Function} options.onAttachUI - ミニプレイヤー化時にUI要素をアタッチするコールバック (playerElement) => void
   * @param {Function} options.onDetachUI - ピン留め解除時にUI要素をデタッチするコールバック () => void
   * @param {Function} options.getSettings - 最新の設定を取得する関数
   */
  constructor({ onPinChange, onAttachUI, onDetachUI, getSettings }) {
    this.onPinChange = onPinChange;
    this.onAttachUI = onAttachUI;
    this.onDetachUI = onDetachUI;
    this.getSettings = getSettings;

    this.isPinnedActive = false;
    this.userClosed = false;
    this.playerReference = null;
    this.parentReference = null;
    this.placeholder = null;
    this.observer = null;
    this.pollTimer = null;
  }

  /**
   * スクロール監視の初期化
   */
  initObserver() {
    const settings = this.getSettings();
    if (!settings.isPinned) return;
    if (this.observer) return;

    const player = document.querySelector("#movie_player");
    if (!player) {
      if (this.pollTimer) clearTimeout(this.pollTimer);
      this.pollTimer = setTimeout(() => this.initObserver(), 1000);
      return;
    }

    this.playerReference = player;
    this.parentReference = player.parentNode;

    if (!this.placeholder) {
      this.placeholder = document.createElement("div");
      this.placeholder.id = "you-utility-placeholder";
      this.placeholder.style.width = "100%";
      this.placeholder.style.height = "100%";
    }

    // 【特殊な実装】YouTubeの固定ヘッダー（約56px）を避けて判定するため rootMargin: "-60px 0px 0px 0px" を指定
    this.observer = new IntersectionObserver((entries) => this.handleIntersect(entries), {
      threshold: 0,
      rootMargin: "-60px 0px 0px 0px"
    });

    this.observer.observe(this.parentReference);
  }

  /**
   * スクロール監視を停止
   */
  cleanupObserver() {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  /**
   * IntersectionObserverのコールバック
   * @param {IntersectionObserverEntry[]} entries 
   */
  handleIntersect(entries) {
    const entry = entries[0];
    const isScrolledPast = entry.boundingClientRect.top < 0;
    const settings = this.getSettings();

    if (entry.isIntersecting) {
      this.userClosed = false;
      this.unpinPlayer();
    } else if (settings.isPinned && !entry.isIntersecting && isScrolledPast && !this.userClosed) {
      this.pinPlayer();
    } else {
      if (this.userClosed) {
        this.unpinPlayer();
      }
    }
  }

  /**
   * CSS変数を更新してミニプレイヤーの位置とサイズを適用
   * @param {Object} settings 
   */
  applySettings(settings) {
    const root = document.documentElement;
    root.style.setProperty('--yu-width', `${settings.size}px`);

    const baseMargin = 20;
    const headerMargin = 80;

    root.style.setProperty('--yu-top', 'auto');
    root.style.setProperty('--yu-bottom', 'auto');
    root.style.setProperty('--yu-left', 'auto');
    root.style.setProperty('--yu-right', 'auto');

    if (settings.pinMode === 'free') {
      root.style.setProperty('--yu-top', `${settings.freePosition.top}px`);
      root.style.setProperty('--yu-left', `${settings.freePosition.left}px`);
    } else {
      switch (settings.position) {
        case 'top-left':
          root.style.setProperty('--yu-top', `${headerMargin}px`);
          root.style.setProperty('--yu-left', `${baseMargin}px`);
          break;
        case 'top-right':
          root.style.setProperty('--yu-top', `${headerMargin}px`);
          root.style.setProperty('--yu-right', `${baseMargin}px`);
          break;
        case 'bottom-left':
          root.style.setProperty('--yu-bottom', `${baseMargin}px`);
          root.style.setProperty('--yu-left', `${baseMargin}px`);
          break;
        case 'bottom-right':
          root.style.setProperty('--yu-bottom', `${baseMargin}px`);
          root.style.setProperty('--yu-right', `${baseMargin}px`);
          break;
      }
    }
  }

  /**
   * 【特殊な実装】動画プレイヤーをDOMから抜き出してbody直下に移動し、
   * 元の位置に同サイズのプレースホルダーを挿入することでレイアウト崩れを防ぐ。
   */
  pinPlayer() {
    if (this.isPinnedActive || !this.playerReference || !this.parentReference) return;

    const video = this.playerReference.querySelector('video');
    if (video && video.readyState === 0) return;

    const rect = this.playerReference.getBoundingClientRect();
    this.placeholder.style.height = `${rect.height}px`;

    this.parentReference.insertBefore(this.placeholder, this.playerReference);
    document.body.appendChild(this.playerReference);
    this.playerReference.classList.add("you-utility-pinned");

    if (typeof this.onAttachUI === 'function') {
      this.onAttachUI(this.playerReference);
    }

    this.isPinnedActive = true;

    if (typeof this.onPinChange === 'function') {
      this.onPinChange(true);
    }

    window.dispatchEvent(new Event('resize'));
  }

  /**
   * ピン留めを解除し、元の位置（プレースホルダー）に戻す
   */
  unpinPlayer() {
    if (!this.isPinnedActive && !document.querySelector('.you-utility-pinned')) return;

    if (typeof this.onDetachUI === 'function') {
      this.onDetachUI();
    }

    if (this.playerReference) {
      this.playerReference.style.removeProperty('top');
      this.playerReference.style.removeProperty('left');
      this.playerReference.style.removeProperty('bottom');
      this.playerReference.style.removeProperty('right');
      this.playerReference.style.removeProperty('width');

      if (this.placeholder && this.placeholder.parentNode === this.parentReference) {
        this.parentReference.insertBefore(this.playerReference, this.placeholder);
        this.placeholder.remove();
      } else if (this.parentReference) {
        this.parentReference.appendChild(this.playerReference);
      }

      this.playerReference.classList.remove("you-utility-pinned");
    }

    this.isPinnedActive = false;

    if (typeof this.onPinChange === 'function') {
      this.onPinChange(false);
    }

    window.dispatchEvent(new Event('resize'));
  }

  /**
   * ユーザー手動による閉じる操作
   */
  closeByUser() {
    this.userClosed = true;
    this.unpinPlayer();
  }
}
