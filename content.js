/**
 * @fileoverview YouUtility Content Script - ISOLATED World エントリーポイント
 * 各コントローラーの初期化、ライフサイクル管理、Chrome拡張API（Storage/Message）とMAINワールドへのイベント中継を担当。
 */

(() => {
  let currentSettings = { ...DEFAULT_SETTINGS };

  // MAINワールド（画質マネージャー等）への設定通知
  function syncSettingsToMainWorld(settings) {
    const detail = {
      ...settings,
      isMiniPlayerActive: pinManager.isPinnedActive
    };
    window.dispatchEvent(new CustomEvent('YouUtilitySettingsUpdate', { detail }));
  }

  // 設定保存ハンドラー（四捨五入して10px単位にスナップして保存）
  function handleSaveSettings() {
    const snappedSize = Math.round(currentSettings.size / 10) * 10;
    const snappedFreePos = {
      top: Math.round(currentSettings.freePosition.top / 10) * 10,
      left: Math.round(currentSettings.freePosition.left / 10) * 10
    };
    currentSettings.size = snappedSize;
    currentSettings.freePosition = snappedFreePos;

    pinManager.applySettings(currentSettings);

    chrome.storage.local.set({
      size: currentSettings.size,
      position: currentSettings.position,
      pinMode: currentSettings.pinMode,
      freePosition: currentSettings.freePosition
    }, () => {
      uiOverlay.setSavedState();
    });
  }

  // 配置モード切替ハンドラー
  function handleToggleMode() {
    currentSettings.pinMode = currentSettings.pinMode === 'corner' ? 'free' : 'corner';
    if (currentSettings.pinMode === 'free' && pinManager.playerReference) {
      const rect = pinManager.playerReference.getBoundingClientRect();
      currentSettings.freePosition = { top: rect.top, left: rect.left };
    }

    pinManager.applySettings(currentSettings);
    uiOverlay.updateModeToggleButtonText(currentSettings.pinMode);
    uiOverlay.showSaveAndModeButtons(pinManager.playerReference, currentSettings);
  }

  // ドラッグ／リサイズ完了ハンドラー
  function handleDragEnd(updatedValues) {
    Object.assign(currentSettings, updatedValues);
    pinManager.applySettings(currentSettings);
    requestAnimationFrame(() => {
      uiOverlay.showSaveAndModeButtons(pinManager.playerReference, currentSettings);
    });
    window.dispatchEvent(new Event('resize'));
  }

  // UIオーバーレイのインスタンス生成
  const uiOverlay = new UiOverlay({
    onClose: () => pinManager.closeByUser(),
    onSave: handleSaveSettings,
    onToggleMode: handleToggleMode,
    getLang: () => currentSettings.lang
  });

  // ドラッグ＆リサイズコントローラーのインスタンス生成
  const dragResizeController = new DragResizeController({
    onDragStart: () => uiOverlay.hideSaveAndModeButtons(),
    onDragEnd: handleDragEnd,
    getSettings: () => currentSettings
  });

  // ピン留めマネージャーのインスタンス生成
  const pinManager = new PinManager({
    onPinChange: (isActive) => syncSettingsToMainWorld(currentSettings),
    onAttachUI: (playerElement) => {
      uiOverlay.attach(playerElement);
      dragResizeController.attach(playerElement);
    },
    onDetachUI: () => {
      uiOverlay.detach();
      dragResizeController.detach();
    },
    getSettings: () => currentSettings
  });

  // おすすめショート動画シェルフのドラッグ操作コントローラー
  const shortsShelfDragController = new ShortsShelfDragController();

  // 初期ロード時の設定読み込み
  chrome.storage.local.get([
    'isPinned', 'position', 'size', 'theme', 'lang', 'pinMode',
    'freePosition', 'autoResolution', 'mainResolution', 'fallbackResolutions',
    'playlistResolution', 'enablePlaylistResolution', 'enableShortsShelfDrag'
  ], (result) => {
    currentSettings = { ...DEFAULT_SETTINGS, ...result };
    pinManager.applySettings(currentSettings);
    shortsShelfDragController.setEnabled(currentSettings.enableShortsShelfDrag);
    syncSettingsToMainWorld(currentSettings);

    setTimeout(() => {
      pinManager.initObserver();
    }, 1000);
  });

  // オプション画面からの設定変更を受信
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "updateSettings") {
      currentSettings = { ...currentSettings, ...request.settings };
      pinManager.applySettings(currentSettings);
      shortsShelfDragController.setEnabled(currentSettings.enableShortsShelfDrag);
      syncSettingsToMainWorld(currentSettings);

      if (!currentSettings.isPinned) {
        pinManager.cleanupObserver();
        pinManager.unpinPlayer();
      } else {
        pinManager.initObserver();
      }
    }
  });
})();
