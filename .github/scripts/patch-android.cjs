const fs = require('fs');
const path = require('path');

const srcIcon = path.resolve('public/icons/icon-512.png');
const resDir = path.resolve('android/app/src/main/res');

if (fs.existsSync(srcIcon) && fs.existsSync(resDir)) {
  for (const dir of fs.readdirSync(resDir)) {
    if (!dir.startsWith('mipmap-')) continue;
    const target = path.join(resDir, dir);
    for (const name of ['ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png']) {
      const file = path.join(target, name);
      if (fs.existsSync(file)) {
        fs.copyFileSync(srcIcon, file);
      }
    }
  }
}

const manifestPath = path.resolve('android/app/src/main/AndroidManifest.xml');
let xml = fs.readFileSync(manifestPath, 'utf8');

const permissions = [
  'android.permission.INTERNET',
  'android.permission.CAMERA',
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.READ_MEDIA_IMAGES',
];

for (const perm of permissions) {
  if (!xml.includes(perm)) {
    xml = xml.replace('<application', `    <uses-permission android:name="${perm}" />\n    <application`);
  }
}

if (!xml.includes('usesCleartextTraffic')) {
  xml = xml.replace('<application', '<application android:usesCleartextTraffic="true"');
}

fs.writeFileSync(manifestPath, xml, 'utf8');
console.log('Patched Android icons and permissions successfully.');
