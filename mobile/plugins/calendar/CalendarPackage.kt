package com.melody4u.calendar

import android.app.*
import android.content.*
import android.net.Uri
import android.os.Build
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

class CalendarPackage : ReactPackage {
    override fun createNativeModules(ctx: ReactApplicationContext) = listOf<NativeModule>(CalendarModule(ctx), PhoneMix(ctx))
    override fun createViewManagers(ctx: ReactApplicationContext) = emptyList<ViewManager<*, *>>()
}

private const val CHANNEL = "occasions"
private const val ACTION = "com.melody4u.calendar.ALERT"
private fun prefs(c: Context) = c.getSharedPreferences("occasions", Context.MODE_PRIVATE)
private fun manager(c: Context) = c.getSystemService(NotificationManager::class.java)
private fun allowed(c: Context): Boolean {
    val n = manager(c)
    if (Build.VERSION.SDK_INT >= 26) {
        n.createNotificationChannel(NotificationChannel(CHANNEL,"Připomínky",NotificationManager.IMPORTANCE_DEFAULT))
        if (n.getNotificationChannel(CHANNEL)?.importance == NotificationManager.IMPORTANCE_NONE) return false
    }
    return n.areNotificationsEnabled()
}

class CalendarModule(private val ctx:ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "Occasions"
    @ReactMethod fun list(p:Promise) {
        try {
            Scheduler.refresh(ctx)
            p.resolve(prefs(ctx).getString("items","[]"))
        } catch(e:Exception) { p.reject("load",e) }
    }
    @ReactMethod fun enabled(p:Promise) {
        try { p.resolve(allowed(ctx)) } catch(e:Exception) { p.reject("check",e) }
    }
    @ReactMethod fun write(raw:String,p:Promise) {
        try {
            Scheduler.replace(ctx,raw)
            p.resolve(true)
        } catch(e:Exception) { p.reject("save",e) }
    }
    @ReactMethod fun pickTime(hour:Int,minute:Int,p:Promise) {
        UiThreadUtil.runOnUiThread {
            val a=ctx.currentActivity
            if (a==null || a.isFinishing) p.resolve(null)
            else TimePickerDialog(a, { _,h,m ->
                p.resolve(String.format(Locale.ROOT,"%02d:%02d",h,m))
            },hour,minute,true).apply { setOnCancelListener { p.resolve(null) }; show() }
        }
    }
}

class OccasionsReceiver: BroadcastReceiver() {
    override fun onReceive(c:Context,intent:Intent) {
        Scheduler.refresh(c)
    }
}

private object Scheduler {
    private fun pending(c:Context) = PendingIntent.getBroadcast(c,0,
        Intent(c,OccasionsReceiver::class.java).setAction(ACTION),
        PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    @Synchronized fun replace(c:Context,raw:String) {
        val old=prefs(c).getString("items","[]")!!
        val items=JSONArray(raw)
        val keep=(0 until items.length()).map { items.getJSONObject(it).getString("id") }.toSet()
        check(prefs(c).edit().putString("items",raw).commit())
        try { refresh(c) } catch(e:Exception) {
            prefs(c).edit().putString("items",old).commit()
            refresh(c)
            throw e
        }
        val before=JSONArray(old)
        for(i in 0 until before.length()) {
            val id=before.getJSONObject(i).getString("id")
            if(id !in keep) { manager(c).cancel(id,1); prefs(c).edit().remove(id).apply() }
        }
    }

    // One wake-up for all due items. Keep the last delivered occurrence across reboots.
    @Synchronized fun refresh(c:Context) {
        val store=prefs(c)
        val items=JSONArray(store.getString("items","[]")!!)
        val now=System.currentTimeMillis()
        val year=Calendar.getInstance().get(Calendar.YEAR)
        var earliest=Long.MAX_VALUE
        for(i in 0 until items.length()) {
            val r=items.getJSONObject(i)
            val id=r.getString("id")
            val start=r.getInt("y")
            val end=if(r.getBoolean("annual")) maxOf(year,start)+8 else start
            for(y in maxOf(start,year-1)..end) {
                val at=ReminderClock.at(y,r.getInt("m"),r.getInt("d"),r.getInt("lead"),r.getString("time")) ?: continue
                val key="$y-" + r.getInt("m")+"-"+r.getInt("d")+"-"+r.getInt("lead")+"-"+r.getString("time")
                if(store.getString(id,null)==key) continue
                if(at>now) { earliest=minOf(earliest,at); break }
                if(now-at<86400000L && allowed(c)) {
                    notifyUser(c,r,y)
                    store.edit().putString(id,key).apply()
                }
            }
        }
        val am=c.getSystemService(AlarmManager::class.java)
        if(earliest==Long.MAX_VALUE) am.cancel(pending(c))
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,earliest,pending(c))
    }

    @Suppress("DEPRECATION")
    private fun notifyUser(c:Context,r:JSONObject,y:Int) {
        val id=r.getString("id")
        val m=r.getInt("m")
        val d=r.getInt("d")
        val scheme=when {
            c.packageName.endsWith(".preview12") -> "melody4u12test"
            c.packageName.endsWith(".preview") -> "melody4utest"
            else -> "melody4u"
        }
        val uri=Uri.parse("$scheme:///calendar?on=$y-$m-$d&id=$id")
        val open=c.packageManager.getLaunchIntentForPackage(c.packageName) ?: return
        open.action=Intent.ACTION_VIEW
        open.data=uri
        open.flags=Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        val tap=PendingIntent.getActivity(c,0,open,PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val b=if(Build.VERSION.SDK_INT>=26) Notification.Builder(c,CHANNEL) else Notification.Builder(c)
        val kind=r.getString("kind")
        val title=(if(kind=="Vlastní") "" else "$kind · ")+r.getString("label")
        val body=if(kind=="Vlastní") "$d. $m. $y · Otevřít kalendář" else "$d. $m. $y · Chceš vytvořit hudební přání?"
        val n=b.setContentTitle(title).setContentText(body).setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PRIVATE)
            .setAutoCancel(true).setContentIntent(tap).build()
        try { manager(c).notify(id,1,n) } catch (_:SecurityException) { /* permission revoked */ }
    }
}
