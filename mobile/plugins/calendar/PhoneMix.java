package com.melody4u.calendar;

import android.net.*;
import com.facebook.react.bridge.*;
import java.util.concurrent.*;
import java.io.*;

public final class PhoneMix extends ReactContextBaseJavaModule {
    private static final ExecutorService worker = Executors.newSingleThreadExecutor();
    public PhoneMix(ReactApplicationContext ctx) { super(ctx); }
    @Override public String getName() { return "PhoneMix"; }

    @ReactMethod public void wifi(Promise p) {
        try {
            ConnectivityManager cm = getReactApplicationContext().getSystemService(ConnectivityManager.class);
            NetworkCapabilities n = cm.getNetworkCapabilities(cm.getActiveNetwork());
            p.resolve(n != null && n.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                && n.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) && !cm.isActiveNetworkMetered());
        } catch (Exception e) { p.resolve(false); }
    }

    private File local(String path) throws IOException {
        Uri u = Uri.parse(path);
        if (!"file".equals(u.getScheme())) throw new IOException("local_only");
        File f = new File(u.getPath()).getCanonicalFile();
        ReactApplicationContext c = getReactApplicationContext();
        if (!f.isFile() || !(f.getPath().startsWith(c.getFilesDir().getCanonicalPath()+"/")
            || f.getPath().startsWith(c.getCacheDir().getCanonicalPath()+"/"))) throw new IOException("missing_file");
        return f;
    }

    @ReactMethod public void mix(String voice,String music,double gain,double delay,Promise p) {
        worker.execute(() -> {
            File out = null;
            try {
                out = File.createTempFile("greeting-", ".mp3",getReactApplicationContext().getCacheDir());
                AudioEngine.render(local(voice),local(music),out,gain,delay);
                p.resolve(Uri.fromFile(out).toString());
            } catch (Exception | LinkageError e) {
                if (out != null) out.delete();
                p.reject("mix_failed",e.getMessage(),e);
            }
        });
    }
}
