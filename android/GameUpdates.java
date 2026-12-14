package garden.huajian.xiaozhu;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.BitmapFactory;
import android.util.Log;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import javax.net.ssl.HttpsURLConnection;

final class GameUpdates {
    static final String TAG = "GardenUpdate";
    private static final String API = "https://api.github.com/repos/zhuhaoran291/huajian-garden/git/";
    private static final int MB = 1024 * 1024;
    private static final Pattern IMAGE = Pattern.compile("assets/[a-zA-Z0-9_-]+\\.webp");
    private final Context app;
    private final SharedPreferences state;

    GameUpdates(Context context) {
        app = context.getApplicationContext();
        state = app.getSharedPreferences("updates", Context.MODE_PRIVATE);
    }

    // 空字符串代表安装包。缓存版本第一位为目录编号，余下为 Git 版本。
    String active() { return state.getString("active", ""); }
    String next() { return state.getString("ready", active()); }

    void finish(String version, boolean works) {
        SharedPreferences.Editor edit = state.edit().remove("ready");
        if (works) edit.putString("active", version).remove("failed");
        else if (version.equals(active())) edit.remove("active");
        else edit.putString("failed", version.substring(1));
        edit.apply();
    }

    static boolean allowed(String path) {
        return path.equals("index.html") || path.equals("game.js") || path.equals("game.css")
                || IMAGE.matcher(path).matches();
    }

    private File folder(String version) {
        return new File(app.getFilesDir(), "garden-" + version.charAt(0));
    }

    InputStream open(String version, String path) throws IOException {
        return version.isEmpty() ? app.getAssets().open(path) : new FileInputStream(new File(folder(version), path));
    }

    private static byte[] read(InputStream input, int limit) throws IOException {
        try (InputStream in = input) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) != -1;) {
                if (out.size() + n > limit) throw new IOException("File too large");
                out.write(buf, 0, n);
            }
            return out.toByteArray();
        }
    }

    private static byte[] fetch(String path, int limit) throws IOException {
        HttpsURLConnection conn = (HttpsURLConnection) new URL(API + path).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        conn.setConnectTimeout(7000);
        conn.setReadTimeout(12000);
        conn.setRequestProperty("User-Agent", "HuajianGarden-Android");
        conn.setRequestProperty("Accept", path.startsWith("blobs/") ?
                "application/vnd.github.raw+json" : "application/vnd.github+json");
        try {
            int code = conn.getResponseCode();
            if (code != 200) throw new IOException("GitHub HTTP " + code);
            return read(conn.getInputStream(), limit);
        } finally {
            conn.disconnect();
        }
    }

    // 与 Git 树中的 blob ID 比对，确保各个文件来自同一个版本。
    private static String blobId(byte[] bytes) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-1");
        digest.update(("blob " + bytes.length + "\0").getBytes(StandardCharsets.US_ASCII));
        StringBuilder hex = new StringBuilder();
        for (byte b : digest.digest(bytes)) hex.append(Integer.toHexString(256 + (b & 255)).substring(1));
        return hex.toString();
    }

    // 仅写入备用目录，全部文件校验通过后才允许试运行。
    void check() throws Exception {
        if (state.contains("ready")) return;
        String current = active();
        JSONObject tree = new JSONObject(new String(fetch("trees/main?recursive=1", MB), StandardCharsets.UTF_8));
        String revision = tree.getString("sha");
        if (tree.getBoolean("truncated") || !revision.matches("[a-f0-9]{40}")) throw new IOException("Invalid tree");
        if (current.endsWith(revision)) {
            Log.i(TAG, "Up to date " + revision);
            return;
        }
        if (revision.equals(state.getString("failed", ""))) return;
        String candidate = (current.startsWith("0") ? "1" : "0") + revision;
        File dir = folder(candidate);
        new File(dir, "assets").mkdirs();
        JSONArray entries = tree.getJSONArray("tree");
        Set<String> files = new HashSet<>();
        Set<String> required = new HashSet<>();
        required.add("index.html");
        required.add("game.js");
        required.add("game.css");
        int remaining = 24 * MB, downloaded = 0;
        for (int i = 0; i < entries.length(); i++) {
            JSONObject entry = entries.getJSONObject(i);
            String path = entry.getString("path");
            if (!allowed(path)) continue;
            String hash = entry.getString("sha");
            int size = entry.getInt("size");
            if (!"100644".equals(entry.getString("mode")) || !hash.matches("[a-f0-9]{40}")
                    || size <= 0 || size > 6 * MB || (remaining -= size) < 0 || !files.add(path))
                throw new IOException("Invalid entry " + path);
            byte[] data = null;
            try { data = read(open(current, path), 6 * MB); }
            catch (IOException missing) { /* 新素材 */ }
            if (data == null || !blobId(data).equals(hash)) {
                data = fetch("blobs/" + hash, size);
                if (data.length != size || !blobId(data).equals(hash)) throw new IOException("Mismatch " + path);
                if (path.endsWith(".webp")) {
                    BitmapFactory.Options bounds = new BitmapFactory.Options();
                    bounds.inJustDecodeBounds = true;
                    BitmapFactory.decodeByteArray(data, 0, size, bounds);
                    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) throw new IOException("Invalid " + path);
                }
                downloaded++;
            }
            if (!path.endsWith(".webp")) {
                Matcher images = IMAGE.matcher(new String(data, StandardCharsets.UTF_8));
                while (images.find()) required.add(images.group());
            }
            try (FileOutputStream out = new FileOutputStream(new File(dir, path))) {
                out.write(data);
            }
        }
        if (!files.containsAll(required)) throw new IOException("Missing garden resources");
        if (!state.edit().putString("ready", candidate).commit()) throw new IOException("Storage error");
        Log.i(TAG, "Verified " + revision + " files=" + files.size() + " downloaded=" + downloaded);
    }
}
