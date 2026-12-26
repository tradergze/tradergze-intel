package com.tradergze.app;

import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.*;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;

/** Shows the app that is packed inside the APK. Only the page itself (HOST) can use the bridge; every other address opens in the phone's browser. */
public class Main extends Activity {
  static final String HOST = "appassets.androidplatform.net", HOME = "https://" + HOST + "/index.html", CH = "trades";
  WebView web; ValueCallback<Uri[]> pick; byte[] save; int note = 1, ask; final java.util.concurrent.ExecutorService io = java.util.concurrent.Executors.newSingleThreadExecutor();

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    NotificationChannel c = new NotificationChannel(CH, "Trades and signals", NotificationManager.IMPORTANCE_HIGH);
    ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(c);
    web = new WebView(this); web.setBackgroundColor(0xff0d1014); setContentView(web);
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setTextZoom(100);
    web.addJavascriptInterface(new Bridge(), "TGApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        Uri u = r.getUrl(); if (!HOST.equals(u.getHost())) return null;
        String p = u.getPath(); if (p == null || p.length() < 2) p = "/index.html";
        try { if (p.contains("..")) throw new IOException(); InputStream in = getAssets().open(p.substring(1));
          return new WebResourceResponse(p.endsWith(".html") ? "text/html" : p.endsWith(".png") ? "image/png" : p.endsWith(".js") ? "text/javascript" : "application/json", p.endsWith(".png") ? null : "utf-8", in);
        } catch (IOException e) { return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0])); }
      }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (!r.isForMainFrame() || HOST.equals(r.getUrl().getHost())) return false; browse(r.getUrl()); return true; }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) { if (pick != null) pick.onReceiveValue(null); pick = cb; Intent i = new Intent(Intent.ACTION_GET_CONTENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("*/*"); try { startActivityForResult(i, 1); } catch (ActivityNotFoundException e) { pick = null; return false; } return true; }
    });
    if (b != null) web.restoreState(b); if (web.getUrl() == null) web.loadUrl(HOME);
  }
  void browse(Uri u) { if (!"https".equals(u.getScheme())) return; try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { Toast.makeText(this, "No browser found", Toast.LENGTH_LONG).show(); } }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
  @Override protected void onDestroy() { io.shutdown(); web.destroy(); web = null; super.onDestroy(); }
  @Override public void onBackPressed() { web.evaluateJavascript("(function(){try{if(S.tab!=='chart'){go('chart');return 1}if(panelName){closePanel();return 1}var x=document.querySelector('[data-tb=x]');if(x&&x.offsetHeight){x.click();return 1}}catch(e){}return 0})()", new ValueCallback<String>() { @Override public void onReceiveValue(String r) { if (!"1".equals(r)) moveTaskToBack(true); } }); }
  @Override protected void onActivityResult(int q, int r, Intent d) {
    if (q == 1 && pick != null) { pick.onReceiveValue(r == RESULT_OK && d != null && d.getData() != null ? new Uri[]{d.getData()} : null); pick = null; }
    if (q == 4) picked(r, d);
    if (q == 2 && save != null) { if (r == RESULT_OK && d != null && d.getData() != null) try { OutputStream o = getContentResolver().openOutputStream(d.getData()); try { o.write(save); } finally { o.close(); } Toast.makeText(this, "Saved", Toast.LENGTH_SHORT).show(); } catch (Exception e) { Toast.makeText(this, "Could not save", Toast.LENGTH_LONG).show(); } save = null; }
  }
  // ---- the one sync file the person chose (their Google Drive, through Android's own file picker)
  SharedPreferences prefs() { return getSharedPreferences("sync", MODE_PRIVATE); }
  Uri file() { String u = prefs().getString("uri", null); return u == null ? null : Uri.parse(u); }
  void back(final int n, final boolean ok, final String t) { runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript("window.tgBack&&tgBack(" + n + "," + ok + "," + org.json.JSONObject.quote(t == null ? "" : t) + ")", null); } }); }
  void forget() { Uri u = file(); prefs().edit().clear().apply(); if (u != null) try { getContentResolver().releasePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (SecurityException e) { } }
  String nameOf(Uri u) { try { android.database.Cursor c = getContentResolver().query(u, new String[]{android.provider.OpenableColumns.DISPLAY_NAME}, null, null, null); if (c != null) try { if (c.moveToFirst() && c.getString(0) != null) return c.getString(0); } finally { c.close(); } } catch (Exception e) { } return "Sync file"; }
  void picked(int r, Intent d) { final int n = ask; ask = 0; if (n == 0) return; if (r != RESULT_OK || d == null || d.getData() == null) { back(n, false, "closed"); return; } final Uri u = d.getData(); int rw = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    if ((d.getFlags() & rw) != rw) { back(n, false, "This file cannot be changed by the app. Choose another place."); return; }
    Uri old = file(); try { getContentResolver().takePersistableUriPermission(u, rw); } catch (SecurityException e) { back(n, false, "This place does not allow automatic saving. Choose Google Drive."); return; }
    if (old != null && !old.equals(u)) forget(); prefs().edit().putString("uri", u.toString()).apply(); io.execute(new Runnable() { @Override public void run() { back(n, true, nameOf(u)); } }); }
  String read(Uri u) throws IOException { InputStream in = getContentResolver().openInputStream(u); if (in == null) throw new IOException(); try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int k; while ((k = in.read(b)) > 0) { o.write(b, 0, k); if (o.size() > 20000000) throw new IOException(); } return new String(o.toByteArray(), StandardCharsets.UTF_8); } finally { in.close(); } }
  class Bridge {
    @JavascriptInterface public void driveNew(final int n, final String name) { choose(n, Intent.ACTION_CREATE_DOCUMENT, "application/json", name); }
    @JavascriptInterface public void driveOpen(final int n, final String name) { choose(n, Intent.ACTION_OPEN_DOCUMENT, "*/*", null); }
    void choose(final int n, final String action, final String type, final String name) { runOnUiThread(new Runnable() { @Override public void run() { if (ask != 0) back(ask, false, "closed"); ask = n; Intent i = new Intent(action); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType(type); if (name != null) i.putExtra(Intent.EXTRA_TITLE, name); i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION); try { startActivityForResult(i, 4); } catch (ActivityNotFoundException e) { ask = 0; back(n, false, "No file picker found on this phone."); } } }); }
    @JavascriptInterface public void driveForget() { forget(); }
    @JavascriptInterface public void driveRead(final int n) { io.execute(new Runnable() { @Override public void run() { Uri u = file(); if (u == null) { back(n, false, "Choose your file again."); return; } try { getContentResolver().refresh(u, null, null); } catch (Exception e) { } try { back(n, true, read(u)); } catch (SecurityException e) { back(n, false, "The app may not open this file any more. Tap Other file."); } catch (Exception e) { back(n, false, "Could not open the file. Check your connection, or tap Other file."); } } }); }
    @JavascriptInterface public void driveWrite(final int n, final String text) { io.execute(new Runnable() { @Override public void run() { Uri u = file(); if (u == null) { back(n, false, "Choose your file again."); return; } try { OutputStream o = getContentResolver().openOutputStream(u, "wt"); if (o == null) throw new IOException(); try { o.write(text.getBytes(StandardCharsets.UTF_8)); } finally { o.close(); } back(n, true, ""); } catch (Exception e) { back(n, false, "Could not save to the file. It will try again."); } } }); }
    @JavascriptInterface public void notify(final String m) { runOnUiThread(new Runnable() { @Override public void run() {
      Intent i = new Intent(Main.this, Main.class); PendingIntent p = PendingIntent.getActivity(Main.this, 0, i, PendingIntent.FLAG_IMMUTABLE);
      Notification n = new Notification.Builder(Main.this, CH).setSmallIcon(R.drawable.note).setContentTitle("TraderGze").setContentText(m).setStyle(new Notification.BigTextStyle().bigText(m)).setContentIntent(p).setAutoCancel(true).build();
      ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(note++ % 20, n); } }); }
    @JavascriptInterface public void askNotify() { runOnUiThread(new Runnable() { @Override public void run() { if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 3); } }); }
    @JavascriptInterface public void open(final String u) { runOnUiThread(new Runnable() { @Override public void run() { browse(Uri.parse(u)); } }); }
    @JavascriptInterface public void save(final String name, final String type, final String text) { runOnUiThread(new Runnable() { @Override public void run() { save = text.getBytes(StandardCharsets.UTF_8); Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType(type); i.putExtra(Intent.EXTRA_TITLE, name); try { startActivityForResult(i, 2); } catch (ActivityNotFoundException e) { save = null; } } }); }
  }
}
