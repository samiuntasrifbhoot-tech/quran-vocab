package com.quranvocab.app;

import android.annotation.SuppressLint;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class MainActivity extends AppCompatActivity {

    private WebView webView;
    private long backPressedTime = 0;
    private Toast exitToast;

    private ValueCallback<Uri[]> filePathCallback;
    private ActivityResultLauncher<Intent> fileChooserLauncher;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Register file picker launcher for WebChromeClient.onShowFileChooser (backup JSON restore)
        fileChooserLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    if (filePathCallback == null) return;
                    Uri[] results = null;
                    if (result.getResultCode() == RESULT_OK && result.getData() != null) {
                        Intent data = result.getData();
                        results = WebChromeClient.FileChooserParams.parseResult(result.getResultCode(), data);
                        if (results == null) {
                            ClipData clipData = data.getClipData();
                            if (clipData != null && clipData.getItemCount() > 0) {
                                results = new Uri[clipData.getItemCount()];
                                for (int i = 0; i < clipData.getItemCount(); i++) {
                                    results[i] = clipData.getItemAt(i).getUri();
                                }
                            } else if (data.getData() != null) {
                                results = new Uri[]{data.getData()};
                            }
                        }
                    }
                    filePathCallback.onReceiveValue(results);
                    filePathCallback = null;
                }
        );

        // Dark emerald green status bar matching Quran hero (#093928)
        Window window = getWindow();
        window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.parseColor("#093928"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            window.setNavigationBarColor(Color.parseColor("#101e18"));
        }

        webView = new WebView(this);
        setContentView(webView);

        // Modern WebViewAssetLoader (official Google Jetpack library)
        // Serves local assets via https://appassets.androidplatform.net/assets/
        // enabling IndexedDB, CORS-free fetch, and offline storage.
        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // Expose JS bridge so web backup export saves reliably into Downloads inside APK
        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        // Handle data: URI downloads triggered from WebView
        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
                if (url == null) return;
                if (url.startsWith("data:")) {
                    try {
                        int commaIdx = url.indexOf(',');
                        if (commaIdx > 0) {
                            String meta = url.substring(5, commaIdx);
                            String payload = url.substring(commaIdx + 1);
                            byte[] bytes;
                            if (meta.endsWith(";base64")) {
                                bytes = Base64.decode(payload, Base64.DEFAULT);
                            } else {
                                bytes = URLDecoder.decode(payload, StandardCharsets.UTF_8.name()).getBytes(StandardCharsets.UTF_8);
                            }
                            String guessed = URLUtil.guessFileName(url, contentDisposition, mimeType);
                            String defaultName = "quran-vocab-backup-" + new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()) + ".json";
                            String filename = (guessed != null && guessed.endsWith(".json")) ? guessed : defaultName;
                            String savedName = writeBackupToDownloads(filename, bytes);
                            if (savedName != null && !"__PENDING_PERMISSION__".equals(savedName)) {
                                notifyWebBackupSaved(savedName);
                            }
                        }
                    } catch (Exception e) {
                        Toast.makeText(MainActivity.this, "ব্যাকআপ সেভ করতে সমস্যা হয়েছে", Toast.LENGTH_SHORT).show();
                    }
                } else {
                    Toast.makeText(MainActivity.this, "এই ডাউনলোডটি অ্যাপের ভেতর সমর্থিত নয়", Toast.LENGTH_SHORT).show();
                }
            }
        });

        // Custom WebViewClient routing requests through WebViewAssetLoader
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            @SuppressWarnings("deprecation")
            public WebResourceResponse shouldInterceptRequest(WebView view, String url) {
                return assetLoader.shouldInterceptRequest(Uri.parse(url));
            }
        });

        // WebChromeClient with file chooser support for JSON backup restore
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                return super.onConsoleMessage(consoleMessage);
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> callback, FileChooserParams fileChooserParams) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                    filePathCallback = null;
                }
                filePathCallback = callback;

                try {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                            "application/json",
                            "text/json",
                            "text/plain",
                            "application/octet-stream"
                    });
                    Intent chooserIntent = Intent.createChooser(intent, "ব্যাকআপ JSON ফাইল নির্বাচন করুন");
                    fileChooserLauncher.launch(chooserIntent);
                    return true;
                } catch (Exception e) {
                    if (filePathCallback != null) {
                        filePathCallback.onReceiveValue(null);
                        filePathCallback = null;
                    }
                    Toast.makeText(MainActivity.this, "ফাইল পিকার খোলা যায়নি", Toast.LENGTH_SHORT).show();
                    return false;
                }
            }
        });

        // Handle hardware Back button via modern OnBackPressedCallback
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function() { " +
                    "  if (window.app && typeof window.app.handleBackAction === 'function') { " +
                    "    var openModals = document.querySelectorAll('.modal-overlay[style*=\"display: flex\"], .modal-overlay[style*=\"display: block\"]'); " +
                    "    if (openModals.length > 0) { window.app.handleBackAction(); return true; } " +
                    "    if (window.app.currentScreen && window.app.currentScreen !== 'home') { window.app.handleBackAction(); return true; } " +
                    "  } " +
                    "  return false; " +
                    "})()",
                    value -> {
                        if ("true".equals(value)) {
                            return;
                        }

                        if (webView.canGoBack()) {
                            webView.goBack();
                            return;
                        }

                        if (backPressedTime + 2000 > System.currentTimeMillis()) {
                            if (exitToast != null) exitToast.cancel();
                            finish();
                        } else {
                            exitToast = Toast.makeText(getBaseContext(), "প্রস্থান করতে পুনরায় ব্যাক বাটন চাপুন", Toast.LENGTH_SHORT);
                            exitToast.show();
                            backPressedTime = System.currentTimeMillis();
                        }
                    }
                );
            }
        });

        // Load the local Quran Vocab application
        webView.loadUrl("https://appassets.androidplatform.net/assets/index.html");
    }

    private class AndroidBridge {
        @JavascriptInterface
        public String saveBackupJson(String filename, String jsonContent) {
            if (jsonContent == null) return "";
            String fallbackName = "quran-vocab-backup-" + new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date()) + ".json";
            String safeName = sanitizeFileName((filename != null && !filename.trim().isEmpty()) ? filename : fallbackName);
            String saved = writeBackupToDownloads(safeName, jsonContent.getBytes(StandardCharsets.UTF_8));
            return saved != null ? saved : "";
        }

        // ---- Advanced Settings: launcher icon changer ----
        // Icon ids: "default" (MainActivity itself) and "alt1".."alt32"
        // (the .IconAlt1..32 activity-aliases declared in the manifest).

        @JavascriptInterface
        public String getAppIcon() {
            SharedPreferences prefs = getSharedPreferences(ICON_PREFS_NAME, MODE_PRIVATE);
            String id = prefs.getString(ICON_PREF_KEY, "default");
            return (id != null && iconComponentFor(id) != null) ? id : "default";
        }

        @JavascriptInterface
        public void setAppIcon(String id) {
            final String targetId = (id != null && iconComponentFor(id) != null) ? id : "default";
            getSharedPreferences(ICON_PREFS_NAME, MODE_PRIVATE)
                    .edit()
                    .putString(ICON_PREF_KEY, targetId)
                    .apply();
            runOnUiThread(() -> applyAppIconSelection(targetId));
        }

        // ---- Advanced Settings: app-wide text zoom (WebView text scaling) ----

        @JavascriptInterface
        public void setTextZoom(int percent) {
            final int zoom = Math.max(50, Math.min(200, percent));
            runOnUiThread(() -> {
                if (webView != null) {
                    webView.getSettings().setTextZoom(zoom);
                }
            });
        }
    }

    private static final String ICON_PREFS_NAME = "quran_vocab_prefs";
    private static final String ICON_PREF_KEY = "app_icon";
    private static final int ALT_ICON_COUNT = 32;
    private static final String[] ICON_IDS = buildIconIds();

    private static String[] buildIconIds() {
        String[] ids = new String[ALT_ICON_COUNT + 1];
        ids[0] = "default";
        for (int i = 1; i <= ALT_ICON_COUNT; i++) {
            ids[i] = "alt" + i;
        }
        return ids;
    }

    /** Maps an icon id to its launcher component class name (null if unknown). */
    private String iconComponentFor(String id) {
        if (id == null) return null;
        if ("default".equals(id)) return getPackageName() + ".MainActivity";
        if (id.startsWith("alt")) {
            try {
                int n = Integer.parseInt(id.substring(3));
                if (n >= 1 && n <= ALT_ICON_COUNT) {
                    return getPackageName() + ".IconAlt" + n;
                }
            } catch (NumberFormatException ignored) {
                // Not a numeric alt id — fall through to null.
            }
        }
        return null;
    }

    /**
     * Enables exactly the chosen launcher component and disables all others,
     * so the home screen shows a single app icon with the selected artwork.
     */
    private void applyAppIconSelection(String targetId) {
        try {
            PackageManager pm = getPackageManager();
            String targetComponent = iconComponentFor(targetId);
            for (String id : ICON_IDS) {
                String component = iconComponentFor(id);
                if (component == null) continue;
                int state = component.equals(targetComponent)
                        ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED
                        : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
                pm.setComponentEnabledSetting(
                        new ComponentName(getPackageName(), component),
                        state,
                        PackageManager.DONT_KILL_APP
                );
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
    }

    private String sanitizeFileName(String name) {
        String cleaned = name.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (cleaned.isEmpty() || ".".equals(cleaned) || "..".equals(cleaned)) {
            cleaned = "quran-vocab-backup.json";
        }
        if (!cleaned.endsWith(".json")) {
            cleaned = cleaned + ".json";
        }
        return cleaned;
    }

    private String writeBackupToDownloads(String filename, byte[] bytes) {
        String safeName = sanitizeFileName(filename);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return saveBytesToDownloadsInternal(safeName, bytes, true);
        }
        // Pre-Android-10 (API 24-28): the app-specific external downloads
        // directory needs no storage permission, so save there directly
        // instead of requesting WRITE_EXTERNAL_STORAGE, and return the
        // saved file's path.
        String savedName = saveBytesToDownloadsInternal(safeName, bytes, false);
        if (savedName == null) {
            return null;
        }
        File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        return dir != null ? new File(dir, savedName).getAbsolutePath() : savedName;
    }

    private String saveBytesToDownloadsInternal(String safeName, byte[] bytes, boolean allowPublicDownloads) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContentResolver();
                // Overwrite semantics: MediaStore.insert() would otherwise
                // create "name (1).json", "name (2).json"… copies. Delete any
                // existing Downloads entry with the same display name first,
                // so a fixed-name file (e.g. the auto-backup) is truly
                // replaced by the newest copy.
                try {
                    resolver.delete(
                        MediaStore.Downloads.EXTERNAL_CONTENT_URI,
                        MediaStore.Downloads.DISPLAY_NAME + " = ?",
                        new String[]{ safeName }
                    );
                } catch (Exception ignored) {}
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, "application/json");
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    try (OutputStream out = resolver.openOutputStream(uri)) {
                        if (out != null) {
                            out.write(bytes);
                            out.flush();
                            return safeName;
                        }
                    }
                }
            } else {
                File dir = allowPublicDownloads
                        ? Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
                        : getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir != null && (dir.exists() || dir.mkdirs())) {
                    File outFile = new File(dir, safeName);
                    // The fixed-name auto-backup must overwrite itself; dated
                    // manual backups keep the old rename-to-unique behaviour.
                    if (outFile.exists() && !"quran-vocab-auto-backup.json".equals(safeName)) {
                        String stem = safeName.substring(0, safeName.length() - 5);
                        safeName = stem + "-" + System.currentTimeMillis() + ".json";
                        outFile = new File(dir, safeName);
                    }
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                        fos.flush();
                        return safeName;
                    }
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        return null;
    }

    private void notifyWebBackupSaved(final String savedName) {
        runOnUiThread(() -> {
            if (webView != null) {
                String escaped = savedName.replace("\\", "\\\\").replace("'", "\\'");
                webView.evaluateJavascript(
                        "if (window.app && typeof window.app.showToast === 'function') { " +
                        "  window.app.showToast('ব্যাকআপ Downloads ফোল্ডারে সেভ হয়েছে: " + escaped + "', 'success', 4200); " +
                        "}",
                        null
                );
            }
            Toast.makeText(MainActivity.this, "ব্যাকআপ সেভ হয়েছে: " + savedName, Toast.LENGTH_LONG).show();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) {
            webView.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }
}
