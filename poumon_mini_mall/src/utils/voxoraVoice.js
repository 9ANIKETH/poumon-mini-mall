// Poumon AI Voice Engine — Dual Native Android + Voxora Web Neural Female Voice
// On installed Android APK: uses window.AndroidVoice (direct Voxora Neural MP3 via Java
// MediaPlayer on loud USAGE_MEDIA speaker -> instant native Android TextToSpeech fallback).
// On web browser: uses /api/voxora proxy -> Web Speech API fallback.

import { detectNlpLanguage } from "./nlpLang";

const VOXORA_ENDPOINT = "/api/voxora/api/synthesize";
let _voxoraUnavailable = false;
let _voicesPreloaded = false;
let _nativeCbSeq = 0;
const _nativeCallbacks = new Map();

// Exact Tone Presets mirrored from C:\Users\Aniketh\Desktop\tone\src\utils\languages.js
export const VOXORA_TONE_PRESETS = {
  warm:         { rate: "-6%",  pitch: "-5Hz",  webRate: 0.94, webPitch: 1.05 },
  calm:         { rate: "-12%", pitch: "-15Hz", webRate: 0.88, webPitch: 1.0  },
  professional: { rate: "+2%",  pitch: "-8Hz",  webRate: 1.02, webPitch: 1.03 },
  cheerful:     { rate: "+8%",  pitch: "+12Hz", webRate: 1.08, webPitch: 1.12 },
  neutral:      { rate: "+0%",  pitch: "+0Hz",  webRate: 1.0,  webPitch: 1.06 }
};

// Fixed consistent studio-grade Female Neural Voices (Bengali / Hindi / English-IN)
const FEMALE_NEURAL_VOICES = {
  bn: { voice: "bn-IN-TanishaaNeural", locale: "bn-IN", label: "Tanishaa" },
  hi: { voice: "hi-IN-SwaraNeural",    locale: "hi-IN", label: "Swara" },
  en: { voice: "en-IN-NeerjaNeural",   locale: "en-IN", label: "Neerja" }
};

const FEMALE_WEB_HINTS = /\b(neerja|heera|swara|aditi|raveena|tanishaa|nabanita|kalpana|aria|jenny|zira|samantha|victoria|karen|moira|tessa|female|woman)\b/i;
const MALE_WEB_HINTS = /\b(male|man|boy|david|mark|ravi|prabhat|madhur|bashkar|pradeep|george|daniel|alex|fred|guy|ryan)\b/i;

const _audioCache = new Map();
let _activeAudio = null;
let _activeAbort = null;

export function hasNativeAndroidVoice() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.AndroidVoice) &&
    typeof window.AndroidVoice.speak === "function"
  );
}

export function getAndroidAudioStatus() {
  if (!hasNativeAndroidVoice() || typeof window.AndroidVoice.getAudioStatus !== "function") {
    return null;
  }
  try {
    const raw = window.AndroidVoice.getAudioStatus();
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function requestNativeMicPermission() {
  if (hasNativeAndroidVoice() && typeof window.AndroidVoice.requestMicPermission === "function") {
    try {
      window.AndroidVoice.requestMicPermission();
    } catch {
      // ignore
    }
  }
}

// Install global callback dispatcher for native Android speaker events
if (typeof window !== "undefined") {
  window.__androidVoiceEvent = (evt) => {
    if (!evt || !evt.id) return;
    const cb = _nativeCallbacks.get(evt.id);
    if (!cb) return;
    if (evt.type === "start") {
      if (cb.onStart) cb.onStart({ engine: evt.engine || "android", voice: evt.voice || "Poumon AI" });
    } else if (evt.type === "end") {
      _nativeCallbacks.delete(evt.id);
      if (cb.onEnd) cb.onEnd({ engine: evt.engine || "android", voice: evt.voice || "Poumon AI" });
    } else if (evt.type === "error") {
      _nativeCallbacks.delete(evt.id);
      if (cb.onError) cb.onError();
    }
  };
}

function canUseVoxoraProxy() {
  if (_voxoraUnavailable) return false;
  if (typeof window === "undefined") return false;
  const proto = window.location.protocol || "";
  const port = window.location.port || "";
  const host = window.location.hostname || "";
  if (proto === "capacitor:" || proto === "file:") return false;
  if ((host === "localhost" || host === "127.0.0.1") && !port) return false;
  return true;
}

export function unlockVoiceEngine() {
  if (typeof window === "undefined") return;
  try {
    if ("speechSynthesis" in window && !_voicesPreloaded) {
      window.speechSynthesis.getVoices();
      if (typeof window.speechSynthesis.addEventListener === "function") {
        window.speechSynthesis.addEventListener("voiceschanged", () => {
          window.speechSynthesis.getVoices();
        });
      }
      _voicesPreloaded = true;
    }
  } catch {
    // ignore
  }
}

export function cleanTextForSpeech(raw = "") {
  return String(raw || "")
    .replace(/\*\*/g, "")
    .replace(/[#`*_~]/g, "")
    .replace(/₹\s*/g, "Rs. ")
    .replace(/[•|·]/g, ", ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1200);
}

export function detectVoxoraVoice(text = "", preferredLang = "auto") {
  const info = detectNlpLanguage(text, preferredLang);
  if (info.family === "bn") return FEMALE_NEURAL_VOICES.bn;
  if (info.family === "hi") return FEMALE_NEURAL_VOICES.hi;
  return FEMALE_NEURAL_VOICES.en;
}

export function stopVoxoraPlayback() {
  _nativeCallbacks.clear();
  if (hasNativeAndroidVoice() && typeof window.AndroidVoice.stopSpeaking === "function") {
    try {
      window.AndroidVoice.stopSpeaking();
    } catch {
      // ignore
    }
  }
  if (_activeAbort) {
    try {
      _activeAbort.abort();
    } catch {
      // ignore abort
    }
    _activeAbort = null;
  }
  if (_activeAudio) {
    try {
      _activeAudio.pause();
      _activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    _activeAudio = null;
  }
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore
  }
}

function speakBrowserFallback(cleanText, targetLocale, tonePreset, onEnd, onError) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    if (onError) onError();
    return;
  }
  const voices = window.speechSynthesis.getVoices() || [];
  const prefix = targetLocale.slice(0, 2).toLowerCase();
  const pick =
    voices.find((v) => v.lang?.toLowerCase() === targetLocale.toLowerCase() && FEMALE_WEB_HINTS.test(v.name)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(prefix) && FEMALE_WEB_HINTS.test(v.name)) ||
    voices.find((v) => v.lang?.toLowerCase() === targetLocale.toLowerCase() && !MALE_WEB_HINTS.test(v.name)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith(prefix) && !MALE_WEB_HINTS.test(v.name)) ||
    voices.find((v) => v.lang?.toLowerCase().startsWith("en") && FEMALE_WEB_HINTS.test(v.name)) ||
    voices.find((v) => !MALE_WEB_HINTS.test(v.name)) ||
    voices[0];

  const utt = new SpeechSynthesisUtterance(cleanText);
  if (pick) {
    utt.voice = pick;
    utt.lang = pick.lang || targetLocale;
  } else {
    utt.lang = targetLocale;
  }
  utt.rate = tonePreset.webRate;
  utt.pitch = tonePreset.webPitch;
  utt.onend = () => {
    if (onEnd) onEnd({ engine: "browser", voice: pick?.name || targetLocale });
  };
  utt.onerror = () => {
    if (onError) onError();
  };
  try {
    window.speechSynthesis.resume();
  } catch {
    // ignore
  }
  window.speechSynthesis.speak(utt);
}

/**
 * Synthesizes and plays text with Native Android Speaker (Voxora MP3 -> Android TTS)
 * on APK, or /api/voxora proxy -> Web Speech API on browser.
 */
export async function speakWithVoxora({
  text,
  preferredLang = "auto",
  tone = "warm",
  onStart,
  onEnd,
  onError
}) {
  stopVoxoraPlayback();
  const clean = cleanTextForSpeech(text);
  if (!clean) {
    if (onEnd) onEnd({ engine: "none" });
    return;
  }

  const target = detectVoxoraVoice(clean, preferredLang);
  const preset = VOXORA_TONE_PRESETS[tone] || VOXORA_TONE_PRESETS.warm;

  // Path 1: Native Android Bridge (installed APK — works loudly on phone speaker, zero CORS!)
  if (hasNativeAndroidVoice()) {
    const cbId = `nv_${++_nativeCbSeq}_${Date.now()}`;
    _nativeCallbacks.set(cbId, { onStart, onEnd, onError });
    try {
      window.AndroidVoice.speak(
        clean,
        target.voice,
        target.locale,
        target.label,
        tone,
        preset.rate,
        preset.pitch,
        preset.webRate,
        preset.webPitch,
        cbId
      );
      return;
    } catch {
      _nativeCallbacks.delete(cbId);
      // fall through to browser fallback
    }
  }

  // Path 2: Web Browser via Vite /api/voxora proxy
  const cacheKey = `${target.voice}|${tone}|${clean}`;
  let objectUrl = _audioCache.get(cacheKey);
  if (!objectUrl && !canUseVoxoraProxy()) {
    if (onStart) onStart({ engine: "browser", voice: target.label });
    speakBrowserFallback(clean, target.locale, preset, onEnd, onError);
    return;
  }
  if (!objectUrl) {
    const controller = new AbortController();
    _activeAbort = controller;
    const timeout = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(VOXORA_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: clean,
          voice: target.voice,
          locale: target.locale,
          tone,
          rate: preset.rate,
          pitch: preset.pitch,
          human_reaction: true
        }),
        signal: controller.signal
      });
      clearTimeout(timeout);
      if (_activeAbort !== controller) return;
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (!res.ok || !ct.includes("audio/")) {
        if (res.status === 404 || ct.includes("text/html")) {
          _voxoraUnavailable = true;
        }
        throw new Error(`HTTP ${res.status} (${ct})`);
      }
      const blob = await res.blob();
      if (!blob || blob.size < 100) throw new Error("Empty audio");
      objectUrl = URL.createObjectURL(blob);
      if (_audioCache.size >= 30) {
        const oldestKey = _audioCache.keys().next().value;
        URL.revokeObjectURL(_audioCache.get(oldestKey));
        _audioCache.delete(oldestKey);
      }
      _audioCache.set(cacheKey, objectUrl);
    } catch (err) {
      clearTimeout(timeout);
      if (err?.name === "AbortError" && _activeAbort !== controller) return;
      _activeAbort = null;
      if (onStart) onStart({ engine: "browser", voice: target.label });
      speakBrowserFallback(clean, target.locale, preset, onEnd, onError);
      return;
    } finally {
      if (_activeAbort === controller) _activeAbort = null;
    }
  }

  try {
    const audio = new Audio(objectUrl);
    audio.preload = "auto";
    _activeAudio = audio;
    audio.onended = () => {
      if (_activeAudio === audio) _activeAudio = null;
      if (onEnd) onEnd({ engine: "voxora", voice: target.label });
    };
    audio.onerror = () => {
      if (_activeAudio === audio) _activeAudio = null;
      speakBrowserFallback(clean, target.locale, preset, onEnd, onError);
    };
    if (onStart) onStart({ engine: "voxora", voice: target.label });
    await audio.play();
  } catch {
    if (_activeAudio) _activeAudio = null;
    speakBrowserFallback(clean, target.locale, preset, onEnd, onError);
  }
}

export function getSpeakerTestPhrase(preferredLang = "auto") {
  if (preferredLang === "bn") {
    return "হ্যালো! আমি পৌমন এআই। আপনার ফোনের স্পিকার একদম ঠিকঠাক কাজ করছে!";
  }
  if (preferredLang === "hi") {
    return "नमस्ते! मैं पौमन एआई हूँ। आपके फ़ोन का स्पीकर बिल्कुल ठीक काम कर रहा है!";
  }
  return "Hi! I am Poumon AI. Your phone speaker is working loud and clear!";
}
