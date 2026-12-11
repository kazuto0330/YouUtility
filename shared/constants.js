/**
 * @fileoverview YouUtility 全体で共有される定数定義
 */

/**
 * 拡張機能のデフォルト設定値
 */
const DEFAULT_SETTINGS = {
  // ミニプレイヤー設定
  isPinned: true,
  position: 'top-right',
  size: 500,
  pinMode: 'corner',
  freePosition: { top: 100, left: 100 },
  
  // 一般設定
  lang: 'en',
  theme: 'system',
  
  // 解像度設定
  autoResolution: false,
  mainResolution: 'hd1080',
  fallbackResolutions: ['hd720', 'large'],
  playlistResolution: 'hd720',
  enablePlaylistResolution: false,

  // ショート動画エリア設定
  enableShortsShelfDrag: true
};

/**
 * 解像度識別子とUI表示ラベルのマッピング
 */
const RES_LABELS = {
  'hd2160': '2160p (4K)',
  'hd1440': '1440p (2K)',
  'hd1080': '1080p (HD)',
  'hd720': '720p (HD)',
  'large': '480p',
  'medium': '360p',
  'small': '240p',
  'tiny': '144p'
};
