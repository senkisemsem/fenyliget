#!/bin/sh
# A játék friss megnyitása a telefon Jelly böngészőjében, hibakereső porttal.
adb shell input keyevent KEYCODE_WAKEUP; adb shell wm dismiss-keyguard
adb shell am start -a android.intent.action.VIEW -d "http://localhost:5180/?nosw=$(date +%s)" org.lineageos.jelly >/dev/null 2>&1; sleep 4
adb forward tcp:9333 localabstract:webview_devtools_remote_$(adb shell pidof org.lineageos.jelly) >/dev/null
