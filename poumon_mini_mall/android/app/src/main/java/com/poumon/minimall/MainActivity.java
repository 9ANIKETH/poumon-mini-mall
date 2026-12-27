package com.poumon.minimall;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import androidx.activity.EdgeToEdge;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final int REQ_APP_PERMISSIONS = 1001;
    private static final String VOXORA_URL = "https://voxora.deyaniketh320.workers.dev/api/synthesize";

    private TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private SpeechRecognizer speechRecognizer;
    private MediaPlayer mediaPlayer;
    private AudioManager audioManager;
    private AudioFocusRequest focusRequest;
    private final ExecutorService ttsExecutor = Executors.newSingleThreadExecutor();
    private final AtomicLong speakToken = new AtomicLong(0);
    private volatile String activeTtsCallbackId = "";
    private volatile String activeTtsVoiceLabel = "Device";
    private WebView activePrintWebView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);

        // Request Mic, Camera, Storage & Bluetooth runtime permissions on Android startup
        requestNeededPermissions();

        // Initialize native Android Text-to-Speech speaker engine (reliable fallback & offline voice)
        initNativeTts();

        // Optimize WebView for smooth 60/120fps rendering, speaker playback & native voice bridge
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.setLayerType(View.LAYER_TYPE_HARDWARE, null);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);

            // Expose native Android speaker + microphone + print/PDF/export bridges to JS
            webView.addJavascriptInterface(new AndroidVoiceBridge(), "AndroidVoice");
            webView.addJavascriptInterface(new AndroidExportBridge(), "AndroidExport");

            webView.setWebChromeClient(new BridgeWebChromeClient(getBridge()) {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> {
                        try {
                            request.grant(request.getResources());
                        } catch (Exception ignored) {
                        }
                    });
                }
            });
        }
    }

    private void initNativeTts() {
        try {
            tts = new TextToSpeech(this, status -> {
                if (status == TextToSpeech.SUCCESS) {
                    ttsReady = true;
                    try {
                        AudioAttributes attrs = new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build();
                        tts.setAudioAttributes(attrs);
                        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                            @Override
                            public void onStart(String utteranceId) {
                                if (utteranceId != null && utteranceId.equals(activeTtsCallbackId)) {
                                    emitVoiceEvent(utteranceId, "start", "android_tts", activeTtsVoiceLabel);
                                }
                            }

                            @Override
                            public void onDone(String utteranceId) {
                                abandonAudioFocus();
                                if (utteranceId != null && utteranceId.equals(activeTtsCallbackId)) {
                                    emitVoiceEvent(utteranceId, "end", "android_tts", activeTtsVoiceLabel);
                                }
                            }

                            @Override
                            @Deprecated
                            public void onError(String utteranceId) {
                                abandonAudioFocus();
                                if (utteranceId != null && utteranceId.equals(activeTtsCallbackId)) {
                                    emitVoiceEvent(utteranceId, "error", "android_tts", activeTtsVoiceLabel);
                                }
                            }

                            @Override
                            public void onError(String utteranceId, int errorCode) {
                                abandonAudioFocus();
                                if (utteranceId != null && utteranceId.equals(activeTtsCallbackId)) {
                                    emitVoiceEvent(utteranceId, "error", "android_tts", activeTtsVoiceLabel);
                                }
                            }
                        });
                    } catch (Exception ignored) {
                    }
                } else {
                    ttsReady = false;
                }
            });
        } catch (Exception ignored) {
            ttsReady = false;
        }
    }

    private void requestAudioFocusForSpeech() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (focusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                    focusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(attrs)
                        .setAcceptsDelayedFocusGain(false)
                        .build();
                }
                audioManager.requestAudioFocus(focusRequest);
            } else {
                audioManager.requestAudioFocus(
                    null,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                );
            }
            // Route cleanly to speaker (avoid stuck earpiece state from prior call)
            audioManager.setMode(AudioManager.MODE_NORMAL);
        } catch (Exception ignored) {
        }
    }

    private void abandonAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focusRequest != null) {
                audioManager.abandonAudioFocusRequest(focusRequest);
            } else {
                audioManager.abandonAudioFocus(null);
            }
        } catch (Exception ignored) {
        }
    }

    private void stopAllPlaybackInternal() {
        speakToken.incrementAndGet();
        activeTtsCallbackId = "";
        runOnUiThread(() -> {
            if (mediaPlayer != null) {
                try {
                    if (mediaPlayer.isPlaying()) mediaPlayer.stop();
                } catch (Exception ignored) {
                }
                try {
                    mediaPlayer.reset();
                    mediaPlayer.release();
                } catch (Exception ignored) {
                }
                mediaPlayer = null;
            }
            if (tts != null && ttsReady) {
                try {
                    tts.stop();
                } catch (Exception ignored) {
                }
            }
            abandonAudioFocus();
        });
    }

    private File getCachedMp3File(String cacheKey) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            byte[] hash = md.digest(cacheKey.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder("poumon_tts_");
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            sb.append(".mp3");
            return new File(getCacheDir(), sb.toString());
        } catch (Exception e) {
            return new File(getCacheDir(), "poumon_tts_tmp.mp3");
        }
    }

    private void cleanupOldMp3Cache() {
        try {
            File[] files = getCacheDir().listFiles((dir, name) -> name.startsWith("poumon_tts_") && name.endsWith(".mp3"));
            if (files == null || files.length <= 24) return;
            java.util.Arrays.sort(files, (a, b) -> Long.compare(a.lastModified(), b.lastModified()));
            for (int i = 0; i < files.length - 18; i++) {
                //noinspection ResultOfMethodCallIgnored
                files[i].delete();
            }
        } catch (Exception ignored) {
        }
    }

    private File fetchVoxoraMp3(String text, String voice, String locale, String tone, String rate, String pitch) {
        String cacheKey = voice + "|" + tone + "|" + text;
        File cached = getCachedMp3File(cacheKey);
        if (cached.exists() && cached.length() > 300) {
            //noinspection ResultOfMethodCallIgnored
            cached.setLastModified(System.currentTimeMillis());
            return cached;
        }

        HttpURLConnection conn = null;
        try {
            URL url = new URL(VOXORA_URL);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(4000);
            conn.setReadTimeout(6500);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("Accept", "audio/mpeg, audio/*");

            JSONObject body = new JSONObject();
            body.put("text", text);
            body.put("voice", voice);
            body.put("locale", locale);
            body.put("tone", tone);
            body.put("rate", rate);
            body.put("pitch", pitch);
            body.put("human_reaction", true);

            byte[] outBytes = body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(outBytes);
                os.flush();
            }

            int code = conn.getResponseCode();
            String ct = conn.getContentType();
            if (code != 200 || ct == null || !ct.toLowerCase(Locale.US).contains("audio")) {
                return null;
            }

            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            try (InputStream is = conn.getInputStream()) {
                byte[] chunk = new byte[4096];
                int n;
                while ((n = is.read(chunk)) != -1) {
                    buf.write(chunk, 0, n);
                }
            }
            byte[] audioBytes = buf.toByteArray();
            if (audioBytes.length < 300) return null;

            try (FileOutputStream fos = new FileOutputStream(cached)) {
                fos.write(audioBytes);
                fos.flush();
            }
            cleanupOldMp3Cache();
            return cached;
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private void playMp3File(
        File file,
        long token,
        String callbackId,
        String voiceLabel,
        String fallbackText,
        String fallbackLocale,
        float webRate,
        float webPitch
    ) {
        runOnUiThread(() -> {
            if (speakToken.get() != token) return;
            try {
                if (mediaPlayer != null) {
                    try {
                        mediaPlayer.release();
                    } catch (Exception ignored) {
                    }
                    mediaPlayer = null;
                }
                requestAudioFocusForSpeech();
                MediaPlayer mp = new MediaPlayer();
                mp.setAudioAttributes(
                    new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                );
                mp.setDataSource(file.getAbsolutePath());
                mp.setOnPreparedListener(player -> {
                    if (speakToken.get() != token) {
                        try {
                            player.release();
                        } catch (Exception ignored) {
                        }
                        return;
                    }
                    emitVoiceEvent(callbackId, "start", "voxora_native", voiceLabel);
                    player.start();
                });
                mp.setOnCompletionListener(player -> {
                    abandonAudioFocus();
                    if (mediaPlayer == player) mediaPlayer = null;
                    try {
                        player.release();
                    } catch (Exception ignored) {
                    }
                    if (speakToken.get() == token) {
                        emitVoiceEvent(callbackId, "end", "voxora_native", voiceLabel);
                    }
                });
                mp.setOnErrorListener((player, what, extra) -> {
                    abandonAudioFocus();
                    if (mediaPlayer == player) mediaPlayer = null;
                    try {
                        player.release();
                    } catch (Exception ignored) {
                    }
                    if (speakToken.get() == token) {
                        speakWithNativeTts(fallbackText, fallbackLocale, voiceLabel, webRate, webPitch, token, callbackId);
                    }
                    return true;
                });
                mediaPlayer = mp;
                mp.prepareAsync();
            } catch (Exception e) {
                abandonAudioFocus();
                if (speakToken.get() == token) {
                    speakWithNativeTts(fallbackText, fallbackLocale, voiceLabel, webRate, webPitch, token, callbackId);
                }
            }
        });
    }

    private void speakWithNativeTts(
        String text,
        String localeTag,
        String voiceLabel,
        float webRate,
        float webPitch,
        long token,
        String callbackId
    ) {
        runOnUiThread(() -> {
            if (speakToken.get() != token) return;
            if (!ttsReady || tts == null) {
                emitVoiceEvent(callbackId, "error", "android_tts", voiceLabel);
                return;
            }
            try {
                Locale targetLocale = Locale.forLanguageTag(localeTag != null && !localeTag.isEmpty() ? localeTag : "en-IN");
                int langRes = tts.setLanguage(targetLocale);
                if (langRes == TextToSpeech.LANG_MISSING_DATA || langRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                    tts.setLanguage(new Locale("en", "IN"));
                }

                // Prefer a female Indian voice for natural tone consistency
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    Set<Voice> voices = tts.getVoices();
                    if (voices != null) {
                        String wantPrefix = targetLocale.getLanguage().toLowerCase(Locale.US);
                        Voice best = null;
                        for (Voice v : voices) {
                            Locale vl = v.getLocale();
                            if (vl == null) continue;
                            String vlLang = vl.getLanguage().toLowerCase(Locale.US);
                            String vName = v.getName().toLowerCase(Locale.US);
                            boolean isMale = vName.contains("male") || vName.contains("madhur") || vName.contains("prabhat") || vName.contains("bashkar") || vName.contains("ravi") || vName.contains("iom") || vName.contains("enc");
                            boolean isFemaleHint = vName.contains("female") || vName.contains("neerja") || vName.contains("swara") || vName.contains("tanishaa") || vName.contains("ind") || vName.contains("bng") || vName.contains("hin") || vName.contains("sfg") || vName.contains("iob");
                            if (vlLang.equals(wantPrefix) && !isMale) {
                                if (best == null || (isFemaleHint && !v.isNetworkConnectionRequired())) {
                                    best = v;
                                }
                                if (isFemaleHint && vl.getCountry().equalsIgnoreCase("IN")) {
                                    best = v;
                                    break;
                                }
                            }
                        }
                        if (best != null) {
                            tts.setVoice(best);
                        }
                    }
                }

                tts.setSpeechRate(Math.max(0.75f, Math.min(1.35f, webRate)));
                tts.setPitch(Math.max(0.8f, Math.min(1.35f, webPitch)));

                activeTtsCallbackId = callbackId;
                activeTtsVoiceLabel = voiceLabel;
                requestAudioFocusForSpeech();

                Bundle params = new Bundle();
                params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
                params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
                int r = tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, callbackId);
                if (r != TextToSpeech.SUCCESS) {
                    abandonAudioFocus();
                    emitVoiceEvent(callbackId, "error", "android_tts", voiceLabel);
                }
            } catch (Exception e) {
                abandonAudioFocus();
                emitVoiceEvent(callbackId, "error", "android_tts", voiceLabel);
            }
        });
    }

    private void emitVoiceEvent(String callbackId, String type, String engine, String voice) {
        if (callbackId == null || callbackId.isEmpty()) return;
        try {
            JSONObject obj = new JSONObject();
            obj.put("id", callbackId);
            obj.put("type", type);
            obj.put("engine", engine);
            obj.put("voice", voice);
            String js = "window.__androidVoiceEvent && window.__androidVoiceEvent(" + obj.toString() + ");";
            runOnUiThread(() -> {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv != null) wv.evaluateJavascript(js, null);
            });
        } catch (Exception ignored) {
        }
    }

    private void emitRecEvent(String type, String text, float rms, String errorMsg) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("type", type);
            if (text != null) obj.put("text", text);
            obj.put("rms", rms);
            if (errorMsg != null) obj.put("error", errorMsg);
            String js = "window.__androidRecEvent && window.__androidRecEvent(" + obj.toString() + ");";
            runOnUiThread(() -> {
                WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv != null) wv.evaluateJavascript(js, null);
            });
        } catch (Exception ignored) {
        }
    }

    private void destroyRecognizerInternal() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {
            }
            speechRecognizer = null;
        }
    }

    public class AndroidVoiceBridge {
        @JavascriptInterface
        public String getAudioStatus() {
            try {
                int vol = audioManager != null ? audioManager.getStreamVolume(AudioManager.STREAM_MUSIC) : 0;
                int maxVol = audioManager != null ? audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC) : 15;
                boolean hasMic = ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                    == PackageManager.PERMISSION_GRANTED;
                boolean hasRec = SpeechRecognizer.isRecognitionAvailable(MainActivity.this);
                JSONObject o = new JSONObject();
                o.put("musicVol", vol);
                o.put("maxMusicVol", maxVol);
                o.put("hasMicPerm", hasMic);
                o.put("hasRecognizer", hasRec);
                o.put("hasTts", ttsReady);
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void requestMicPermission() {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(
                        MainActivity.this,
                        new String[] { Manifest.permission.RECORD_AUDIO },
                        REQ_APP_PERMISSIONS
                    );
                }
            });
        }

        @JavascriptInterface
        public void speak(
            String text,
            String voice,
            String locale,
            String voiceLabel,
            String tone,
            String rateStr,
            String pitchStr,
            float webRate,
            float webPitch,
            String callbackId
        ) {
            stopAllPlaybackInternal();
            final long myToken = speakToken.incrementAndGet();
            final String safeLabel = voiceLabel != null ? voiceLabel : "Poumon AI";
            ttsExecutor.execute(() -> {
                if (speakToken.get() != myToken) return;
                // 1. First try real Voxora Neural Female MP3 natively (zero CORS, studio voice!)
                File mp3 = fetchVoxoraMp3(text, voice, locale, tone, rateStr, pitchStr);
                if (speakToken.get() != myToken) return;
                if (mp3 != null && mp3.exists() && mp3.length() > 300) {
                    playMp3File(mp3, myToken, callbackId, safeLabel, text, locale, webRate, webPitch);
                } else {
                    // 2. Instant fallback to native Android TextToSpeech on loud speaker
                    speakWithNativeTts(text, locale, safeLabel, webRate, webPitch, myToken, callbackId);
                }
            });
        }

        @JavascriptInterface
        public void stopSpeaking() {
            stopAllPlaybackInternal();
        }

        @JavascriptInterface
        public void startListening(String langCode) {
            runOnUiThread(() -> {
                if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.RECORD_AUDIO)
                    != PackageManager.PERMISSION_GRANTED) {
                    requestMicPermission();
                    emitRecEvent("error", null, 0f, "not-allowed");
                    return;
                }
                if (!SpeechRecognizer.isRecognitionAvailable(MainActivity.this)) {
                    emitRecEvent("error", null, 0f, "unavailable");
                    return;
                }
                // Stop speaker briefly so mic never picks up echo
                stopAllPlaybackInternal();
                destroyRecognizerInternal();

                try {
                    speechRecognizer = SpeechRecognizer.createSpeechRecognizer(MainActivity.this);
                    speechRecognizer.setRecognitionListener(new RecognitionListener() {
                        @Override
                        public void onReadyForSpeech(Bundle params) {
                            emitRecEvent("ready", "", 0f, null);
                        }

                        @Override
                        public void onBeginningOfSpeech() {
                            emitRecEvent("speech_start", "", 0.35f, null);
                        }

                        @Override
                        public void onRmsChanged(float rmsdB) {
                            float norm = Math.max(0f, Math.min(1f, (rmsdB + 2f) / 12f));
                            emitRecEvent("rms", null, norm, null);
                        }

                        @Override
                        public void onBufferReceived(byte[] buffer) {
                        }

                        @Override
                        public void onEndOfSpeech() {
                            emitRecEvent("speech_end", null, 0f, null);
                        }

                        @Override
                        public void onError(int error) {
                            String code = "unknown";
                            if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                                code = "no-speech";
                            } else if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                                code = "not-allowed";
                            } else if (error == SpeechRecognizer.ERROR_AUDIO) {
                                code = "audio-capture";
                            } else if (error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) {
                                code = "network";
                            } else if (error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY) {
                                code = "busy";
                            }
                            emitRecEvent("error", null, 0f, code);
                        }

                        @Override
                        public void onResults(Bundle results) {
                            ArrayList<String> list = results != null
                                ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                : null;
                            String best = (list != null && !list.isEmpty()) ? list.get(0) : "";
                            emitRecEvent("final", best, 0f, null);
                        }

                        @Override
                        public void onPartialResults(Bundle partialResults) {
                            ArrayList<String> list = partialResults != null
                                ? partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                                : null;
                            String best = (list != null && !list.isEmpty()) ? list.get(0) : "";
                            if (!best.isEmpty()) {
                                emitRecEvent("partial", best, 0f, null);
                            }
                        }

                        @Override
                        public void onEvent(int eventType, Bundle params) {
                        }
                    });

                    Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    String lang = (langCode != null && !langCode.isEmpty()) ? langCode : "en-IN";
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
                    intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
                    intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                    intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                    intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName());
                    // Human-friendly pause tolerance so user isn't cut off mid-sentence
                    intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 1900L);
                    intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1500L);
                    intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 500L);
                    speechRecognizer.startListening(intent);
                } catch (Exception e) {
                    emitRecEvent("error", null, 0f, "start-failed");
                }
            });
        }

        @JavascriptInterface
        public void stopListening() {
            runOnUiThread(() -> destroyRecognizerInternal());
        }
    }

    public class AndroidExportBridge {
        @JavascriptInterface
        public void printHtml(String htmlContent, String jobName) {
            final String safeJob = (jobName != null && !jobName.trim().isEmpty())
                ? jobName.trim()
                : "Poumon-Mini-Mall";
            runOnUiThread(() -> {
                try {
                    WebView printView = new WebView(MainActivity.this);
                    WebSettings ws = printView.getSettings();
                    ws.setDefaultTextEncodingName("utf-8");
                    ws.setJavaScriptEnabled(false);
                    ws.setAllowFileAccess(false);
                    ws.setLoadWithOverviewMode(true);
                    ws.setUseWideViewPort(false);
                    printView.setWebViewClient(new WebViewClient() {
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            try {
                                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                if (pm != null) {
                                    PrintDocumentAdapter adapter = view.createPrintDocumentAdapter(safeJob);
                                    PrintAttributes attrs = new PrintAttributes.Builder()
                                        .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                                        .build();
                                    pm.print(safeJob, adapter, attrs);
                                }
                            } catch (Exception e) {
                                Toast.makeText(MainActivity.this, "Print unavailable on this device", Toast.LENGTH_SHORT).show();
                            }
                        }
                    });
                    // Keep strong reference so WebView isn't garbage collected before print job renders
                    activePrintWebView = printView;
                    printView.loadDataWithBaseURL(
                        "https://localhost/",
                        htmlContent != null ? htmlContent : "",
                        "text/html",
                        "UTF-8",
                        null
                    );
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Could not launch PDF print dialog", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void printCurrentPage(String jobName) {
            final String safeJob = (jobName != null && !jobName.trim().isEmpty())
                ? jobName.trim()
                : "Poumon-Mini-Mall";
            runOnUiThread(() -> {
                try {
                    WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                    PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (wv != null && pm != null) {
                        PrintDocumentAdapter adapter = wv.createPrintDocumentAdapter(safeJob);
                        PrintAttributes attrs = new PrintAttributes.Builder()
                            .setColorMode(PrintAttributes.COLOR_MODE_COLOR)
                            .build();
                        pm.print(safeJob, adapter, attrs);
                    }
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Print unavailable on this device", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void saveAndShareFile(String filename, String mimeType, String textContent, boolean shareAfter) {
            final String safeName = (filename != null && !filename.trim().isEmpty())
                ? filename.replaceAll("[\\\\/:*?\"<>|]+", "-")
                : "poumon-export.txt";
            final String baseMime = (mimeType != null && !mimeType.trim().isEmpty())
                ? mimeType.split(";")[0].trim()
                : "text/plain";
            final byte[] data = (textContent != null ? textContent : "").getBytes(StandardCharsets.UTF_8);

            ttsExecutor.execute(() -> {
                boolean savedToDownloads = false;
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        ContentResolver cr = getContentResolver();
                        ContentValues cv = new ContentValues();
                        cv.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                        cv.put(MediaStore.Downloads.MIME_TYPE, baseMime);
                        cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/PoumonMiniMall");
                        Uri dlUri = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                        if (dlUri != null) {
                            try (OutputStream os = cr.openOutputStream(dlUri)) {
                                if (os != null) {
                                    os.write(data);
                                    os.flush();
                                    savedToDownloads = true;
                                }
                            }
                        }
                    } else {
                        File dlDir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                        if (dlDir != null) {
                            File sub = new File(dlDir, "PoumonMiniMall");
                            if (!sub.exists()) {
                                //noinspection ResultOfMethodCallIgnored
                                sub.mkdirs();
                            }
                            File outFile = new File(sub, safeName);
                            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                                fos.write(data);
                                fos.flush();
                                savedToDownloads = true;
                            }
                        }
                    }
                } catch (Exception ignored) {
                }

                // Write shareable copy in app cache for FileProvider (WhatsApp / Gmail / Drive / Files)
                File cacheFile = null;
                try {
                    File exportDir = new File(getCacheDir(), "exports");
                    if (!exportDir.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        exportDir.mkdirs();
                    }
                    cacheFile = new File(exportDir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(cacheFile)) {
                        fos.write(data);
                        fos.flush();
                    }
                } catch (Exception ignored) {
                }

                final boolean okDl = savedToDownloads;
                final File finalShareFile = cacheFile;
                runOnUiThread(() -> {
                    if (okDl) {
                        Toast.makeText(
                            MainActivity.this,
                            "Saved to Downloads/PoumonMiniMall/" + safeName,
                            Toast.LENGTH_LONG
                        ).show();
                    }
                    if (shareAfter && finalShareFile != null && finalShareFile.exists()) {
                        try {
                            Uri shareUri = FileProvider.getUriForFile(
                                MainActivity.this,
                                getPackageName() + ".fileprovider",
                                finalShareFile
                            );
                            Intent sendIntent = new Intent(Intent.ACTION_SEND);
                            sendIntent.setType(baseMime);
                            sendIntent.putExtra(Intent.EXTRA_STREAM, shareUri);
                            sendIntent.putExtra(Intent.EXTRA_SUBJECT, safeName);
                            sendIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            Intent chooser = Intent.createChooser(sendIntent, "Save or Share " + safeName);
                            startActivity(chooser);
                        } catch (Exception e) {
                            if (!okDl) {
                                Toast.makeText(MainActivity.this, "Could not export " + safeName, Toast.LENGTH_SHORT).show();
                            }
                        }
                    } else if (!okDl) {
                        Toast.makeText(MainActivity.this, "Could not save " + safeName, Toast.LENGTH_SHORT).show();
                    }
                });
            });
        }
    }

    @Override
    public void onPause() {
        super.onPause();
        destroyRecognizerInternal();
    }

    @Override
    public void onDestroy() {
        stopAllPlaybackInternal();
        destroyRecognizerInternal();
        if (tts != null) {
            try {
                tts.shutdown();
            } catch (Exception ignored) {
            }
            tts = null;
        }
        ttsExecutor.shutdownNow();
        super.onDestroy();
    }

    private void requestNeededPermissions() {
        List<String> needed = new ArrayList<>();
        String[] base = new String[] {
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.CAMERA
        };
        for (String perm : base) {
            if (ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED) {
                needed.add(perm);
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_MEDIA_IMAGES)
                != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.READ_MEDIA_IMAGES);
            }
        } else {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_EXTERNAL_STORAGE)
                != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_CONNECT)
                != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.BLUETOOTH_CONNECT);
            }
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.BLUETOOTH_SCAN)
                != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.BLUETOOTH_SCAN);
            }
        }

        if (!needed.isEmpty()) {
            ActivityCompat.requestPermissions(
                this,
                needed.toArray(new String[0]),
                REQ_APP_PERMISSIONS
            );
        }
    }
}
