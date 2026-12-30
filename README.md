<p align="center"><img src="icon-512.png" width="120" alt=""></p>

# Nuki for Apple Home — homebridge-nuki-mqtt-events

**[עברית — לחצו כאן](README.he.md)** · **[What's new](CHANGELOG.md)**

Your Nuki Smart Lock as a **real Matter lock in Apple Home**, straight from Homebridge, with no Home Assistant or Mosquitto. The lock talks to the plugin over its built-in **MQTT** — or, for older locks without MQTT (Smart Lock 1.0 / 2.0 / 3.0), through the **Nuki Bridge**.

![Features](docs/images/features-en.png)

| | |
|---|---|
| 🚪 **Lock after closing** | Locks by itself once the door closes (time set in the Home app), and never while it is open. Works with any door sensor (Aqara, Eve…). |
| 🔓 **Unlatch button** | Home shows "Unlatch" next to Unlock, to open the door. |
| 🔢 **Home codes on the keypad** | Codes added in Home (Manage Access) go onto the Nuki Keypad, are changed and removed with Home. Guest codes keep their **days / hours / dates**. |
| 🧒 **Child lock** | Turns off the physical button on the lock, right from the lock in Home. |
| 💡 **Lock LED switch** | A switch in Home that turns the LED light on the lock off and on (needs the Nuki Web token). |
| 🔋 **Battery** | Battery level and charging state; low-battery warning for the keypad. |
| 🔔 **Notifications** | "Locked / Unlocked" also when the lock is used from the Nuki app, keypad, fingerprint or button. Jammed lock. |
| 🚨 **Door alerts** | **Forced entry** (door opened while locked) and **door left open** (after 5 minutes, repeating while it stays open). |
| 📱 **Keypad moved** | Strong alert when the Keypad 2 NFC is moved or pulled off (with Nuki's theft-detection battery cover). |
| 🕒 **Activity history** | The last 20 actions in the settings page: who, what, when and how. |
| 👆 **Fingerprint switch** | A switch for automations, e.g. open by fingerprint → disarm the alarm. |

## Supported locks

| Lock | How it connects | Status |
|---|---|---|
| Nuki Smart Lock Ultra | MQTT (built in) | ✅ Tested |
| Nuki Smart Lock Pro (5th gen) · Smart Lock (5th gen) · Smart Lock Go | MQTT (built in) | Should work (Nuki MQTT API) |
| Nuki Smart Lock 4th gen · Pro 4th gen | MQTT (built in) | Should work (Nuki MQTT API) |
| Nuki Smart Lock 3.0 Pro (firmware 3.5.12 or later) | MQTT (built in) | Should work (Nuki MQTT API) |
| Nuki Smart Lock 3.0 · 2.0 · 1.0 | **Nuki Bridge** (HTTP API) | New in 1.21.0 |
| Any of the above, paired with a Nuki Bridge (Wi-Fi off) | **Nuki Bridge** (HTTP API) | New in 1.21.0 |

With the **Bridge** you get the lock in Home (lock, unlock, unlatch), lock after closing, notifications, battery, keypad battery, the Nuki door sensor and the door alerts. Fingerprint / code switches and the keypad button need MQTT (the Bridge does not report who opened). Reports from more locks are welcome.

---

<!-- community-links:start -->
<div align="center">

<a href="https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M"><img alt="Follow the WhatsApp channel" src="https://img.shields.io/badge/Follow%20the%20WhatsApp%20channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" height="64"></a>

<h3>Apple Home Israel · בית חכם</h3>

<b>New plugins, updates and smart-home tips – first on the WhatsApp channel</b><br>
<b>פלאגינים חדשים, עדכונים וטיפים לבית החכם – קודם כל בערוץ הוואטסאפ</b>

<a href="https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M"><b>👈 לחצו כאן ועקבו אחרי הערוץ בוואטסאפ 👉</b></a>

<a href="https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5"><img alt="WhatsApp community" src="https://img.shields.io/badge/WhatsApp%20community-128C7E?style=for-the-badge&logo=whatsapp&logoColor=white"></a>
<a href="https://www.facebook.com/share/g/1DbzBW7MWB/"><img alt="Facebook group" src="https://img.shields.io/badge/Facebook%20group-1877F2?style=for-the-badge&logo=facebook&logoColor=white"></a>
<a href="https://www.facebook.com/share/18DkzAx47R/"><img alt="Facebook page" src="https://img.shields.io/badge/Facebook%20page-0866FF?style=for-the-badge&logo=facebook&logoColor=white"></a>
<a href="https://t.me/homekitisrael"><img alt="Telegram" src="https://img.shields.io/badge/Telegram-229ED9?style=for-the-badge&logo=telegram&logoColor=white"></a>
<a href="https://www.instagram.com/homekitisrael"><img alt="Instagram" src="https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white"></a>
<a href="https://www.tiktok.com/@homekitisrael"><img alt="TikTok" src="https://img.shields.io/badge/TikTok-000000?style=for-the-badge&logo=tiktok&logoColor=white"></a>

</div>
<!-- community-links:end -->

## Contents
1. [Install](#1-install)
2. [Settings page — pick a setup](#2-settings-page--pick-a-setup)
3. [Connect the Nuki (MQTT)](#3-connect-the-nuki-mqtt)
4. [Nuki Web token (child lock & codes)](#4-nuki-web-token-child-lock--codes)
5. [Add the lock to the Home app](#5-add-the-lock-to-the-home-app)
6. [Connect a door sensor](#6-connect-a-door-sensor)
7. [Codes and guests](#7-codes-and-guests)
8. [Alerts](#8-alerts)
9. [Who opened — a sensor per person](#9-who-opened--a-sensor-per-person)
10. [Fingerprint switch → disarm the alarm](#10-fingerprint-switch--disarm-the-alarm)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Install
In Homebridge: **Plugins** → search **homebridge-nuki-mqtt-events** → Install. Homebridge 1.8+ or 2.x, Node 20+.


> 📢 **Stay updated:** [follow the WhatsApp channel](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M) for new plugins and updates first. Need help? Ask in the [WhatsApp community](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5), the [Facebook group](https://www.facebook.com/share/g/1DbzBW7MWB/) or on [Telegram](https://t.me/homekitisrael). Also on [Instagram](https://www.instagram.com/homekitisrael) and [TikTok](https://www.tiktok.com/@homekitisrael).

## 2. Settings page — pick a setup
Open the plugin's **Settings**. The page is in **English or Hebrew** (switch at the top).

![Settings](docs/images/settings-en-1.png)

Pick one setup — everything in it is turned on with good defaults:

| Setup | What you get |
|---|---|
| ⭐ Everything | The lock with all features, keypad accessory, alerts and fingerprint switch |
| 🔒 Lock only | The lock with all features and alerts |
| 👆 Fingerprint only | Just a switch that turns on when the door is opened by fingerprint |
| ⚙️ Custom | Choose every feature yourself |

At the bottom, **Advanced** opens every technical setting (ports, MQTT broker, Matter code).

## 3. Connect the Nuki (MQTT)
Once, in the **Nuki app**:
1. Select the lock → **Settings → Features & Configuration → MQTT** → turn it on.
2. **Host** = the IP of your Homebridge server (the settings page shows it). **Port** = 1883.
3. **User name** and **password** = the ones shown in step 2 of the plugin's settings page. A new installation gets them by itself. Save the settings and restart Homebridge first.
4. Turn on **Allow lock actions**. Save.

**⚠️ Already connected without a login?** The fingerprint and code switches and the person sensors **do not work until there is a login** (version 1.22.0 and later), and lock commands from other devices (such as Home Assistant) are blocked. Without a login, any device on your network could fake a fingerprint and disarm your alarm. Locking and unlocking from Apple Home keeps working. To add one: press **Create a login** in step 2 of the settings page, save, restart Homebridge, and enter the details in the Nuki app. The lock is not connected to the plugin until you have entered them, so keep a key with you. Never open port 1883 to the internet.

The status box at the top of the settings page shows **Connected** once the lock has sent its first message.

### Nuki with a Bridge (Smart Lock 1.0 / 2.0 / 3.0)
Locks without MQTT connect through the **Nuki Bridge** instead:
1. In the **Nuki app**, select the **Bridge** → **Manage Bridge** → **HTTP API** → turn it on. Copy the **token**.
2. In the plugin's settings page, step 2, choose **Nuki Bridge**.
3. Press **Find** (or type the Bridge IP from the same screen in the Nuki app), paste the token and press **Test** — it shows the lock's name.
4. Restart Homebridge. The log shows `Bridge … connected` and `callback added`.

The Bridge pushes every change to port **8891** on the Homebridge server (change it under Advanced if it is taken), and the plugin also checks it every 30 seconds.

## 4. Nuki Web token (child lock & codes)
Needed only for the child lock, the LED switch and Home codes on the keypad.
1. In the Nuki app, turn on **Nuki Web** for the lock. At **web.nuki.io**, enter the lock's PIN once.
2. web.nuki.io → **API** → **Generate API token**. Tick **only**:
   - View devices
   - View and edit devices
   - Manage device configuration
   - View and manage authorizations
3. Paste the token in the settings page and press **Test**.

## 5. Add the lock to the Home app
**Lock type** (settings page → **On the lock**):
- **Matter (recommended, default)** — the full lock: unlatch, codes on the keypad, lock after closing. Needs a Matter home hub: **HomePod, HomePod mini or Apple TV 4K**. Paired on its own with a code (below).
- **HomeKit** — for homes with an older Apple TV or no Matter hub. The lock appears **right away on the Homebridge bridge**, no pairing. It has a separate **Open** button to unlatch, and the auto-lock time is chosen in the settings page. No codes from Home on the keypad.

With **Matter**: save the settings and restart Homebridge. The settings page (and the log) show a **pairing code**.
Home app → **+** → **Add Accessory** → **More options** → enter the code.

In the lock's page in Home you then have: battery, **Child Lock**, **Manage Access** and **Auto-Lock** (choose the time, e.g. 30 seconds; turning it off there turns it off).

> Removed the lock from Home and want to add it again? The plugin still remembers the old pairing. Reset it, then add it again:
> ```bash
> sudo hb-service stop && sudo rm -rf /var/lib/homebridge/nuki-matter-lock && sudo hb-service start
> ```
>
> This deletes only the pairing. The person sensors, with their rooms, names and automations, stay.

## 6. Connect a door sensor
So the lock knows when the door is open, the plugin creates a switch named **Door Open**. Link your door sensor to it with two automations in the Home app:
1. When the door sensor **opens** → turn **Door Open** on.
2. When the door sensor **closes** → turn **Door Open** off.

Now auto-lock waits for the door to close, and the alerts know when it is open.

## 7. Codes and guests
In the lock's page in Home → **Manage Access**: add your code, or a guest with a code.
- The code appears on the Nuki Keypad within seconds, named **Apple Home** (several codes: Apple Home 1, Apple Home 2…).
- Remove it in Home → it is removed from the keypad.
- Guest limited to certain days / hours / dates → the keypad code gets the same limits. The Nuki Keypad holds one time window and one date range per code: if Home has different hours on different days, the code works only in the first window (the log says so).
- **Keypad codes are 6 digits from 1 to 9 (no 0) and do not start with 12.** Any other code works in Home only.

Codes you add directly in the Nuki app are not touched by the plugin.

## 8. Alerts
Up to six sensors are added to Home (turn on their notifications in the Home app):
- **Door Forced Open** — opens when the door is opened while the lock is locked. It waits 10 seconds for the lock's own report first (the Nuki's message can come a few seconds after the door sensor), so a normal opening from inside does not set it off.
- **Door Left Open** — opens after the door has been open 5 minutes, and again every 5 minutes while it stays open.
- **Keypad Battery Low** — opens when Nuki reports the keypad battery is low, and opens again every 2 hours (a new notification each time) until the batteries are replaced. No repeats at night (23:00–07:00). Minutes and night mode are in the settings page.
- **Lock Battery Low** — opens when the lock battery is at 20% or less and not charging, and again every 2 hours until it is charged. Starting to charge stops the alerts. No repeats at night (23:00–07:00). Percent, hours and night mode are in the settings page.
- **Lock Jammed** — opens when the lock's motor is blocked and closes when the lock works again. Use it for automations (e.g. a HomePod announcement): Home runs automations on a sensor reliably, while an automation on the lock's own "jammed" state may not run.
- **Keypad Moved** (off until you turn it on in the settings page) — only for the Keypad 2 NFC with Nuki's theft-detection battery cover (sold separately; turn on Theft detection for the keypad in the Nuki app). Without the cover the keypad cannot tell it was moved. When the keypad is moved or pulled off, the sensor opens for 5 minutes and the lock in Home reports tampering. The plugin reads it from the Nuki activity log (checked every minute, needs the Nuki Web token), so the alert can come up to a minute or two after the keypad was moved.

Minutes, repeating and names are in the settings page.

**Test the alerts:** settings page → **Alerts** → the **Test** buttons. A real notification goes to Home and the sensor clears after 15 seconds. Do this once to make sure the notifications reach your phone.

### Activity history
With the Nuki Web token, the settings page shows the last 20 actions from the Nuki activity log: when, what (unlock, lock, unlatch, door opened…), who and how (fingerprint, code, Nuki app, Home, button). Wrong keypad codes are marked with ⚠️.

Don't want a notification every time the door opens or closes? Settings page → **On the lock** → untick **Show "door open / closed" in Home**. Auto-lock and the alerts keep working.

## 9. Who opened — a sensor per person
Home does not show a name in a lock notification, so the plugin can add **one sensor per person** instead:
1. In the Nuki app, give each person their own keypad permission (Keypad → **Add permission**) with their name and fingerprints. (Fingerprints inside one permission all count as that one person.)
2. Settings page → **Who opened** → turn on **A sensor for each person on the keypad**, save, restart. The page then lists everyone the plugin knows — tick who gets a sensor in Home (unticked people have their sensor removed), and type the name each sensor should have in Apple Home — the name from Nuki is shown next to it. People who open with the Nuki app on their phone show up as "<name> (app)".
3. A sensor named after each person appears in Home (the list refreshes on every restart, every 10 minutes, and right away when someone new opens). Turn on its notifications. When that person opens the door, the sensor opens for a moment and Home notifies with their name.

The names come from Nuki Web. If Nuki Web does not know someone yet (the Nuki app must be logged in to your Nuki account so changes reach Nuki Web), the plugin still makes a sensor the first time that person opens, named "Keypad 8194" or similar — rename it in the Home app.

## 10. Fingerprint switch → disarm the alarm
The switch **Nuki Fingerprint** turns on for a second when the door is opened by fingerprint. Home app automation:
*When Nuki Fingerprint turns on → set the Security System to Off.*
So the alarm is disarmed only by fingerprint, never when the door is opened from inside. More switches (e.g. for codes) can be added in the settings page.

## 11. Troubleshooting
| Problem | Fix |
|---|---|
| Status: "No message yet" | Check MQTT in the Nuki app (host = Homebridge IP, port 1883). With a Bridge: press **Test** in step 2 and check the log for `Bridge`. |
| Bridge: "wrong token (401)" | Copy the token again from the Nuki app (Bridge → Manage Bridge → HTTP API). |
| Bridge: "no callback" in the log | The Bridge holds at most 3 callbacks — remove an old one, or leave it: the plugin then checks every 30 s. |
| Home says "No response" | Restart Homebridge. Still not? Reset the pairing (section 5) and add it again. |
| Lock/unlock from Home does nothing | Turn on **Allow lock actions** in the Nuki MQTT settings. |
| Child lock error 423 in the log | The lock was still applying the previous change; the plugin retries by itself. |
| Code not on the keypad | Check the code rules (section 7) and the token right "View and manage authorizations". |
| Update fails with `ETARGET` right after publishing | npm needs a few minutes; try again. |
| No "Unlatch" button after updating from an older version | Home remembers what the lock offered when it was paired. Reset the pairing (section 5) and add the lock again. Until then, Unlock in Home only unlocks. |

The log shows everything the plugin does (`Matter lock:`, `Access codes:`, `Child lock`, `ALERT:`).

### MQTT event format (Nuki MQTT API)
`LockAction,Trigger,AuthID,CodeID,KeypadSource` — keypad source `1` = code, `2` = fingerprint.

## Support
If this plugin helps you: https://paypal.me/orenasher

<!-- community-links-footer:start -->
## 📢 Community · קהילה

<div align="center">

<a href="https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M"><img alt="Follow the WhatsApp channel" src="https://img.shields.io/badge/Follow%20the%20WhatsApp%20channel-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" height="64"></a>

</div>

**English** – Join **Apple Home Israel**, Israel's Apple Home community. The best way to stay in the loop is the **WhatsApp channel**: new plugins, updates and smart-home tips are posted there first.

| | Where | |
|:--:|---|---|
| ![](https://img.shields.io/badge/WhatsApp-25D366?style=flat-square&logo=whatsapp&logoColor=white) | **WhatsApp channel** – news first ⭐ | **[Follow](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M)** |
| ![](https://img.shields.io/badge/WhatsApp-128C7E?style=flat-square&logo=whatsapp&logoColor=white) | WhatsApp community – questions and help | [Join](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5) |
| ![](https://img.shields.io/badge/Facebook-1877F2?style=flat-square&logo=facebook&logoColor=white) | Facebook group – Apple HomeKit Israel | [Join](https://www.facebook.com/share/g/1DbzBW7MWB/) |
| ![](https://img.shields.io/badge/Facebook-0866FF?style=flat-square&logo=facebook&logoColor=white) | Facebook page | [Like](https://www.facebook.com/share/18DkzAx47R/) |
| ![](https://img.shields.io/badge/Telegram-229ED9?style=flat-square&logo=telegram&logoColor=white) | Telegram channel | [Join](https://t.me/homekitisrael) |
| ![](https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white) | Instagram | [Follow](https://www.instagram.com/homekitisrael) |
| ![](https://img.shields.io/badge/TikTok-000000?style=flat-square&logo=tiktok&logoColor=white) | TikTok | [Follow](https://www.tiktok.com/@homekitisrael) |

**עברית** – הצטרפו ל‑**בית חכם – Apple Home Israel**, קהילת הבית החכם של אפל בישראל. הדרך הכי טובה להתעדכן היא **ערוץ הוואטסאפ**: פלאגינים חדשים, עדכונים וטיפים מתפרסמים שם קודם.

| | איפה | |
|:--:|---|---|
| ![](https://img.shields.io/badge/WhatsApp-25D366?style=flat-square&logo=whatsapp&logoColor=white) | **ערוץ הוואטסאפ** – החדשות קודם כל ⭐ | **[עקבו](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M)** |
| ![](https://img.shields.io/badge/WhatsApp-128C7E?style=flat-square&logo=whatsapp&logoColor=white) | הקהילה בוואטסאפ – שאלות ועזרה | [הצטרפו](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5) |
| ![](https://img.shields.io/badge/Facebook-1877F2?style=flat-square&logo=facebook&logoColor=white) | הקבוצה בפייסבוק – Apple HomeKit ישראל | [הצטרפו](https://www.facebook.com/share/g/1DbzBW7MWB/) |
| ![](https://img.shields.io/badge/Facebook-0866FF?style=flat-square&logo=facebook&logoColor=white) | הדף בפייסבוק | [לייק](https://www.facebook.com/share/18DkzAx47R/) |
| ![](https://img.shields.io/badge/Telegram-229ED9?style=flat-square&logo=telegram&logoColor=white) | ערוץ הטלגרם | [הצטרפו](https://t.me/homekitisrael) |
| ![](https://img.shields.io/badge/Instagram-E4405F?style=flat-square&logo=instagram&logoColor=white) | אינסטגרם | [עקבו](https://www.instagram.com/homekitisrael) |
| ![](https://img.shields.io/badge/TikTok-000000?style=flat-square&logo=tiktok&logoColor=white) | טיקטוק | [עקבו](https://www.tiktok.com/@homekitisrael) |
<!-- community-links-footer:end -->
