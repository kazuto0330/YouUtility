/**
 * YouTube の遷移イベントやプレイヤー状態イベントを監視するクラス。
 */
class PlaybackMonitor {
    /**
     * @param {Object} callbacks
     * @param {Function} callbacks.onTrigger - 画質適用処理の実行が必要なタイミングで呼ばれる
     * @param {Function} callbacks.onSettingsUpdate - 拡張機能の設定が更新されたタイミングで呼ばれる
     * @param {Function} callbacks.onManualQualityChange - ユーザーが手動で画質変更した可能性があるタイミングで呼ばれる
     * @param {Function} [callbacks.onExternalQualityStorageChange] - 他タブによる yt-player-quality の変更を検知したタイミングで呼ばれる
     */
    constructor(callbacks) {
        this.callbacks = callbacks;
        this.attachedPlayers = new WeakSet();
        this.checkTimer = null;
        this.urlCheckTimer = null;
        this.lastUrl = window.location.href;

        this.handleNavigateFinish = () => {
            this.lastUrl = window.location.href;
            this.startPlayerPolling();
            if (typeof this.callbacks.onTrigger === 'function') {
                this.callbacks.onTrigger({ reason: 'navigate-finish' });
            }
        };

        this.handleSettingsUpdate = (e) => {
            if (typeof this.callbacks.onSettingsUpdate === 'function') {
                this.callbacks.onSettingsUpdate(e.detail);
            }
        };

        // 【特殊な実装】storage イベントは他タブで localStorage が更新された場合のみ発火する。
        // 別タブのYouTube再生等による yt-player-quality 変更が自タブへ波及した際の誤判定・上書きを防ぐために監視する。
        this.handleStorageChange = (e) => {
            if (e.key === 'yt-player-quality' && typeof this.callbacks.onExternalQualityStorageChange === 'function') {
                this.callbacks.onExternalQualityStorageChange();
            }
        };
    }

    /**
     * プレイヤー要素を取得（YoutubePlayerの共通ロジックに委譲）。
     */
    findPlayerElement() {
        return YoutubePlayer.findPlayerElement();
    }

    /**
     * イベント監視を開始。
     */
    start() {
        // YouTubeのSPAナビゲーション完了イベント
        window.addEventListener('yt-navigate-finish', this.handleNavigateFinish);

        // 拡張機能の設定更新イベント
        window.addEventListener('YouUtilitySettingsUpdate', this.handleSettingsUpdate);

        // 他タブによる localStorage['yt-player-quality'] 更新イベント
        window.addEventListener('storage', this.handleStorageChange);

        // 【特殊な実装】YouTube Shorts等でスワイプして動画を切り替えた際に
        // SPAナビゲーションイベント（yt-navigate-finish）が正しく発火しない場合があるため、
        // URLの書き換わりを定期的に検知する監視タイマーを設置する。
        this.lastUrl = window.location.href;
        this.urlCheckTimer = setInterval(() => {
            if (window.location.href !== this.lastUrl) {
                this.lastUrl = window.location.href;
                this.startPlayerPolling();
                if (typeof this.callbacks.onTrigger === 'function') {
                    this.callbacks.onTrigger({ reason: 'navigate-finish' });
                }
            }
        }, 500);

        // 【特殊な実装】YouTubeの動画プレイヤー要素は遅延ロードされる可能性があるため、
        // 定期的にポーリングしてプレイヤーの生成を検知し、イベントをアタッチする。
        this.startPlayerPolling();
    }

    /**
     * YouTubeプレイヤー要素がDOMに出現して準備ができるまでポーリングし、
     * 準備ができたら内部イベントリスナーを登録する。
     */
    startPlayerPolling() {
        const player = this.findPlayerElement();
        
        // プレイヤーが存在し、addEventListener があれば登録
        // WeakSet を用いて同一要素への多重登録を防止する
        if (player && typeof player.addEventListener === 'function') {
            if (!this.attachedPlayers.has(player)) {
                this.setupPlayerListeners(player);
            }
        } else {
            // 見つかるまで1秒おきにリトライ
            if (this.checkTimer) clearTimeout(this.checkTimer);
            this.checkTimer = setTimeout(() => this.startPlayerPolling(), 1000);
        }
    }

    /**
     * プレイヤー内部のAPIイベントのリスナーを設定。
     * @param {HTMLElement} player - YouTubeプレイヤー要素
     */
    setupPlayerListeners(player) {
        if (this.attachedPlayers.has(player)) return;

        try {
            // 再生状態変更（1: 再生中, 3: バッファリング中）をトリガーに適用を試みる
            player.addEventListener('onStateChange', (state) => {
                if (state === 1 || state === 3) {
                    if (typeof this.callbacks.onTrigger === 'function') {
                        this.callbacks.onTrigger({ reason: 'state-change', state });
                    }
                }
            });

            // 実際の動画画質変更イベント（ユーザー手動変更の検知に利用）
            player.addEventListener('onPlaybackQualityChange', (quality) => {
                if (typeof this.callbacks.onManualQualityChange === 'function') {
                    this.callbacks.onManualQualityChange(quality);
                }
            });

            this.attachedPlayers.add(player);
        } catch (e) {
            console.warn("YouUtility: Failed to setup player internal listeners", e);
            // 登録に失敗した場合はリトライさせるためにポーリングを再開
            if (this.checkTimer) clearTimeout(this.checkTimer);
            this.checkTimer = setTimeout(() => this.startPlayerPolling(), 2000);
        }
    }

    /**
     * 監視を停止しクリーンアップ（将来用）。
     */
    destroy() {
        window.removeEventListener('yt-navigate-finish', this.handleNavigateFinish);
        window.removeEventListener('YouUtilitySettingsUpdate', this.handleSettingsUpdate);
        window.removeEventListener('storage', this.handleStorageChange);

        if (this.checkTimer) {
            clearTimeout(this.checkTimer);
            this.checkTimer = null;
        }
        if (this.urlCheckTimer) {
            clearInterval(this.urlCheckTimer);
            this.urlCheckTimer = null;
        }
    }
}
