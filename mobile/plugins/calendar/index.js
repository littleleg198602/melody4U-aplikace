const { withAndroidManifest, withMainApplication } = require('expo/config-plugins');
const fs = require('fs'),
  path = require('path');
function addPackage(src) {
  if (src.includes('packages.add(com.melody4u.calendar.CalendarPackage())')) return src;
  const marker = 'val packages = PackageList(this).packages';
  if (!src.includes(marker)) throw Error('Check MainApplication.kt package registration');
  return src.replace(
    marker,
    marker + '\n            packages.add(com.melody4u.calendar.CalendarPackage())',
  );
}
function copySources(root) {
  const dest = path.join(root, 'app/src/main/java/com/melody4u/calendar');
  for (const dir of ['jniLibs','assets']) fs.cpSync(path.join(__dirname, 'audio',dir),path.join(root,'app/src/main',dir),{recursive:true});
  fs.mkdirSync(dest, { recursive: true });
  for (const f of ['CalendarPackage.kt', 'ReminderClock.kt', 'PhoneMix.java', 'AudioEngine.java'])
    fs.copyFileSync(path.join(__dirname, f), path.join(dest, f));
}
function manifest(m) {
  const perms = (m['uses-permission'] ||= []);
  for (const p of [
    'android.permission.ACCESS_NETWORK_STATE',
    'android.permission.POST_NOTIFICATIONS',
    'android.permission.RECEIVE_BOOT_COMPLETED',
  ])
    if (!perms.some((x) => x.$['android:name'] === p)) perms.push({ $: { 'android:name': p } });
  const app = m.application[0];
  const receivers = (app.receiver ||= []);
  const name = 'com.melody4u.calendar.OccasionsReceiver';
  if (!receivers.some((x) => x.$['android:name'] === name))
    receivers.push({
      $: { 'android:name': name, 'android:exported': 'false' },
      'intent-filter': [
        {
          action: ['BOOT_COMPLETED', 'MY_PACKAGE_REPLACED', 'TIME_SET', 'TIMEZONE_CHANGED'].map(
            (a) => ({ $: { 'android:name': 'android.intent.action.' + a } }),
          ),
        },
      ],
    });
}
module.exports = (config) => {
  config = withAndroidManifest(config, (c) => {
    manifest(c.modResults.manifest);
    return c;
  });
  return withMainApplication(config, (c) => {
    copySources(c.modRequest.platformProjectRoot);
    c.modResults.contents = addPackage(c.modResults.contents);
    return c;
  });
};
