// 导出所有组件模块
import useAudioController from './AudioController';
import useLyricsHandler from './LyricsHandler';
import {
  normalizeLineCharacters,
  findActiveLineIndex,
  computeCharProgress,
  createLyricsClock,
  createLyricsRenderer
} from './LyricsTimeline';
import useProgressBar from './ProgressBar';
import usePlaybackMode from './PlaybackMode';
import useMediaSession from './MediaSession';
import useSongQueue from './SongQueue';
import { useHelpers } from './Helpers';
import { setAudioOutputDevice } from './AudioOutput';

export {
  useAudioController,
  useLyricsHandler,
  normalizeLineCharacters,
  findActiveLineIndex,
  computeCharProgress,
  createLyricsClock,
  createLyricsRenderer,
  useProgressBar,
  usePlaybackMode,
  useMediaSession,
  useSongQueue,
  useHelpers,
  setAudioOutputDevice
};