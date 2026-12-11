/**
 * @fileoverview YouUtility 多言語対応（i18n）リソースおよびヘルパー
 */

const TRANSLATIONS = {
  en: {
    // オプション画面
    general: 'General',
    language: 'Language',
    theme: 'Theme',
    themeSystem: 'System Default',
    themeLight: 'Light',
    themeDark: 'Dark',
    playerAppearance: 'Mini Video Player',
    position: 'Position',
    size: 'Size (Width in px)',
    pinMode: 'Pin Mode',
    modeCorner: 'Corner',
    modeFree: 'Free Position',
    currentPosition: 'Current Position',
    resolutionSettings: 'Resolution',
    mainResolution: 'Main Resolution',
    fallbackResolutions: 'Fallback Resolutions (Priority order)',
    playlistResolution: 'Playlist Resolution',
    shortsShelfSettings: 'Shorts Shelf',
    shortsShelfDrag: 'Drag to Scroll Recommended Shorts',
    shortsShelfDragDesc: 'Hold left-click and drag left/right on the recommended Shorts shelf on watch pages to flip pages.',

    // ミニプレイヤー内コントロール
    save: 'Save Settings',
    saved: 'Saved!',
    modeToFree: 'To Free Position Mode',
    modeToCorner: 'To Corner Mode',
    close: 'Close Mini Player'
  },
  ja: {
    // オプション画面
    general: '一般',
    language: '言語',
    theme: 'テーマ',
    themeSystem: 'システム設定',
    themeLight: 'ライト',
    themeDark: 'ダーク',
    playerAppearance: 'ミニ動画プレイヤー',
    position: '位置',
    size: 'サイズ (幅 px)',
    pinMode: '固定モード',
    modeCorner: '端に固定',
    modeFree: '自由な位置',
    currentPosition: '現在の座標',
    resolutionSettings: '解像度',
    mainResolution: 'メインの解像度',
    fallbackResolutions: 'フォールバック解像度 (優先順)',
    playlistResolution: 'リスト再生時の解像度',
    shortsShelfSettings: 'ショート動画エリア',
    shortsShelfDrag: 'おすすめショート動画のドラッグ操作',
    shortsShelfDragDesc: '動画視聴ページの「次に見る」内ショート動画上で左クリック長押し＆左右ドラッグするとページ送りできます。',

    // ミニプレイヤー内コントロール
    save: '設定を保存',
    saved: '保存しました',
    modeToFree: '自由な位置モードへ',
    modeToCorner: '端に固定モードへ',
    close: 'ミニ動画プレイヤーを閉じる'
  }
};

/**
 * 指定した言語とキーに対応する翻訳テキストを取得する。
 * @param {string} lang - 'ja' または 'en'
 * @param {string} key - 翻訳キー
 * @returns {string} 翻訳された文字列（存在しない場合は空文字）
 */
function getTranslation(lang, key) {
  const selectedLang = lang || 'en';
  const dict = TRANSLATIONS[selectedLang] || TRANSLATIONS['en'];
  return dict[key] || '';
}
