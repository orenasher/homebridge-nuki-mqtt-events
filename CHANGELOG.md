# What's new · מה חדש

Every version in English and in Hebrew. The settings page of the plugin shows the latest ones under **What's new**.

## 1.22.3

### English
- 🎨 **A new icon** – a round smart lock with a fingerprint, in black. Nothing changes in how the plugin works.

### עברית
- 🎨 **אייקון חדש** – מנעול חכם עגול עם טביעת אצבע, בשחור. שום דבר לא משתנה באופן שבו הפלאגין עובד.

## 1.22.2

### English
- 🔢 **A removed guest code is always removed** – a code you removed in Home while the internet was down, just before Homebridge restarted, could stay on the keypad. Now the plugin finishes the job after the restart. The same goes for codes you added or changed.
- 🚪 **No late unlocking (external MQTT broker)** – when the connection to the broker is down, a lock or unlock command is refused at once. Until now it could wait, and open the door after the connection came back. An auto-lock that was refused starts again when the connection is back. The built-in broker never did this.

### עברית
- 🔢 **קוד אורח שנמחק באמת נמחק** – קוד שמחקתם באפליקציית הבית כשהאינטרנט היה מנותק, רגע לפני ש‑Homebridge הופעל מחדש, היה יכול להישאר בקודן. עכשיו הפלאגין משלים את המחיקה אחרי ההפעלה. כך גם לגבי קודים שהוספתם או שיניתם.
- 🚪 **בלי פתיחה מאוחרת (ברוקר MQTT חיצוני)** – כשהחיבור לברוקר מנותק, פקודת נעילה או פתיחה נדחית מיד. עד עכשיו היא הייתה יכולה לחכות ולפתוח את הדלת כשהחיבור חזר. נעילה אוטומטית שנדחתה מתחילה מחדש כשהחיבור חוזר. בברוקר המובנה זה לא קרה.

## 1.22.1

### English
- 🏷️ **Rename a switch without losing it** – a new name for a fingerprint or code switch in the settings now keeps the same switch in Home, with its room and automations. Until now it was removed and a new one was added.
- 🆔 **Fill in the Nuki ID at any time** – filling it in or changing it no longer replaces the accessories in Home.
- ✅ Nothing changes when you update: all your accessories, names and automations stay.

### עברית
- 🏷️ **שינוי שם של מתג בלי לאבד אותו** – שם חדש למתג טביעת אצבע או קוד בהגדרות משאיר את אותו מתג בבית, עם החדר והאוטומציות שלו. עד עכשיו הוא הוסר ונוסף מתג חדש.
- 🆔 **אפשר למלא Nuki ID בכל זמן** – מילוי או שינוי שלו כבר לא מחליפים את האביזרים בבית.
- ✅ שום דבר לא משתנה בעדכון: כל האביזרים, השמות והאוטומציות נשארים.

## 1.22.0

### English
- ⚠️ **Read this before updating: the built-in MQTT broker now needs a user name and password** – without them, the fingerprint and code switches and the person sensors do not work, nor automations that use them, such as disarming an alarm. Anyone on your network could have faked a fingerprint. In step 2 of the settings press **Create a login**, save, restart Homebridge, and enter the same details in the Nuki app. Already have a login, or use a Nuki Bridge or another MQTT broker? Nothing changes for you.
- 🔢 **Guest codes are never open longer than you chose** – when Home has different hours on different days, or several date ranges, the keypad code used to work during all the time between them. The Nuki Keypad holds one window per code, so now only the first one (and the current dates) is used, and the log says so.
- 🚪 **No guessing after a restart** – until the lock and the door sensor have reported, Home shows "unknown" and not "locked" and "closed".
- 👤 **Person sensors stay** – resetting the Matter pairing, or a missing file, no longer removes them from Home.
- 🛡️ **A wrong port number no longer stops Homebridge**, and a password written inside the broker address stays out of the log.

### עברית
- ⚠️ **לקרוא לפני העדכון: ברוקר ה‑MQTT המובנה צריך עכשיו שם משתמש וסיסמה** – בלעדיהם מתגי טביעת האצבע והקוד וחיישני האנשים לא פועלים, וגם לא אוטומציות שתלויות בהם, כמו נטרול אזעקה. כל מכשיר ברשת היה יכול לזייף טביעת אצבע. בשלב 2 בהגדרות לוחצים **יצירת שם משתמש וסיסמה**, שומרים, מפעילים מחדש את Homebridge ומזינים את אותם פרטים באפליקציית נוקי. כבר יש שם משתמש וסיסמה, או שמחוברים דרך Nuki Bridge או ברוקר MQTT אחר? שום דבר לא משתנה.
- 🔢 **קוד של אורח אף פעם לא פתוח יותר ממה שבחרתם** – כשב‑Home הוגדרו שעות שונות לימים שונים, או כמה טווחי תאריכים, הקוד עבד גם בכל הזמן שביניהם. בקודן של נוקי יש מקום לחלון אחד לכל קוד, ולכן עכשיו נכנסים רק החלון הראשון והתאריכים הנוכחיים, וזה נכתב בלוג.
- 🚪 **בלי ניחושים אחרי הפעלה מחדש** – עד שהמנעול וחיישן הדלת מדווחים, הבית מציג "לא ידוע" ולא "נעול" ו"סגור".
- 👤 **חיישני האנשים נשארים** – איפוס הצימוד של Matter, או קובץ חסר, כבר לא מסירים אותם מהבית.
- 🛡️ **מספר פורט שגוי כבר לא עוצר את Homebridge**, וסיסמה שנכתבה בתוך כתובת הברוקר לא מופיעה בלוג.

## 1.21.2

### English
- 🔐 **Security update for the built-in MQTT broker** – without a user name and password, lock and unlock commands from other devices on your network are now blocked. Lock and unlock from Apple Home work as before.
- 🔑 **Create a login with one press** – in step 2 of the settings. New installations get a user name and password by themselves. Existing locks stay connected and nothing is changed for you, but we recommend adding a login: it also stops false events, such as a fake fingerprint.
- ℹ️ **Do you lock or unlock through this broker from Home Assistant without a login?** Create a login, and enter it in Home Assistant and in the Nuki app.

### עברית
- 🔐 **עדכון אבטחה לברוקר ה‑MQTT המובנה** – בלי שם משתמש וסיסמה, פקודות נעילה ופתיחה ממכשירים אחרים ברשת נחסמות עכשיו. נעילה ופתיחה מאפליקציית הבית עובדות כמו קודם.
- 🔑 **יצירת שם משתמש וסיסמה בלחיצה אחת** – בשלב 2 בהגדרות. בהתקנה חדשה הם נוצרים לבד. מנעולים קיימים נשארים מחוברים ושום דבר לא משתנה לבד, אבל מומלץ להוסיף סיסמה: היא חוסמת גם אירועים מזויפים, כמו טביעת אצבע מזויפת.
- ℹ️ **נועלים או פותחים דרך הברוקר הזה מ‑Home Assistant בלי סיסמה?** יוצרים שם משתמש וסיסמה, ומזינים אותם ב‑Home Assistant ובאפליקציית נוקי.

## 1.21.1

### English
- 📢 **A bigger WhatsApp channel banner** – the **Apple Home Israel WhatsApp channel** is now big at the very top of the settings screen and the guide, and every link has its network's own logo: WhatsApp, Facebook, Telegram, Instagram and TikTok. Nothing changes in how the plugin works.

### עברית
- 📢 **באנר גדול לערוץ הוואטסאפ** – **ערוץ הוואטסאפ של בית חכם – Apple Home Israel** מופיע עכשיו בגדול בראש מסך ההגדרות והמדריך, וליד כל קישור יש את הסמל של הרשת: וואטסאפ, פייסבוק, טלגרם, אינסטגרם וטיקטוק. בפעולת הפלאגין לא השתנה כלום.

## 1.21.0

### English
- 🌉 **Older Nuki locks are now supported, through the Nuki Bridge.** Smart Lock 1.0, 2.0 and 3.0 (and any Nuki paired with a Bridge) have no MQTT, so until now they could not use this plugin. Choose **Nuki Bridge** in step 2 of the settings, press **Find**, paste the Bridge token and press **Test**. The lock then appears in Apple Home as a Matter lock with lock / unlock / unlatch, lock after closing, notifications, battery, keypad battery, the Nuki door sensor and the door alerts.
- ⚡ **Instant updates**: the Bridge pushes every change to the plugin right away (callback), and the plugin also checks it every 30 seconds as a backup. The token is sent hashed, never in plain text.
- ✅ **Nothing changes for MQTT locks** (Smart Lock 3.0 Pro, 4th gen, 5th gen, Ultra, Go): MQTT stays the default, and the new code only runs when Nuki Bridge is chosen.
- ℹ️ With the Bridge, fingerprint / code switches and the keypad button are not available, because the Bridge does not report who opened. The history and "who opened" from Nuki Web still work.
- 🏠 **New lock type: HomeKit — for homes without a Matter hub.** The Matter lock needs a HomePod, HomePod mini or Apple TV 4K. If the home has only an older Apple TV, choose **HomeKit** under **On the lock** in the settings: the lock appears straight away on the Homebridge bridge (no extra pairing), with lock / unlock, battery, notifications, a separate **Open** button to unlatch, and auto-lock chosen in the settings (off, as soon as the door closes, or after 30 s – 10 min). Codes from Home on the keypad need Matter. **Matter stays the default** and works as before.

### עברית
- 🌉 **תמיכה במנעולי נוקי ישנים, דרך ה‑Nuki Bridge.** ל‑Smart Lock 1.0, 2.0 ו‑3.0 (ולכל נוקי שמחובר ל‑Bridge) אין MQTT, ולכן עד עכשיו הם לא עבדו עם הפלאגין. בשלב 2 בהגדרות בוחרים **Nuki Bridge**, לוחצים **חיפוש**, מדביקים את ה‑Token של ה‑Bridge ולוחצים **בדיקה**. המנעול מופיע באפליקציית הבית כמנעול Matter, עם נעילה / ביטול נעילה / פתיחת דלת, נעילה אחרי סגירה, התראות, סוללה, סוללת הקודן, חיישן הדלת של נוקי והתראות הדלת.
- ⚡ **עדכון מיידי**: ה‑Bridge שולח לפלאגין כל שינוי מיד (callback), ובנוסף הפלאגין בודק אותו כל 30 שניות לגיבוי. ה‑Token נשלח מוצפן, אף פעם לא כטקסט גלוי.
- ✅ **במנעולי MQTT לא השתנה כלום** (Smart Lock 3.0 Pro, דור 4, דור 5, Ultra, Go): MQTT נשאר ברירת המחדל, והקוד החדש רץ רק כשבוחרים Nuki Bridge.
- ℹ️ עם ה‑Bridge אין מתגי טביעת אצבע / קוד ואין את כפתור הקודן, כי ה‑Bridge לא מדווח מי פתח. ההיסטוריה ו"מי פתח" מ‑Nuki Web ממשיכים לעבוד.
- 🏠 **סוג מנעול חדש: HomeKit — לבתים בלי רכזת Matter.** מנעול ה‑Matter צריך HomePod, ‏HomePod mini או Apple TV 4K. אם בבית יש רק Apple TV ישן, בוחרים **HomeKit** בהגדרות, תחת **במנעול**: המנעול מופיע מיד על הגשר של Homebridge (בלי צימוד נוסף), עם נעילה / ביטול נעילה, סוללה, התראות, כפתור **פתיחה** נפרד לפתיחת הדלת, ונעילה אוטומטית שנבחרת בהגדרות (כבוי, מיד כשהדלת נסגרת, או אחרי 30 שניות עד 10 דקות). קודים מ‑Home לקודן דורשים Matter. **Matter נשאר ברירת המחדל** ועובד כמו קודם.

## 1.20.3

### English
- 📢 **A new look for the community links** – a fresh banner at the top of the settings screen and in the guide, led by the **Apple Home Israel WhatsApp channel** (new plugins and updates are posted there first), plus the WhatsApp community, the Facebook group and page, and Telegram. Nothing changes in how the plugin works.

### עברית
- 📢 **עיצוב חדש לקישורי הקהילה** – באנר חדש בראש מסך ההגדרות ובמדריך, ובמרכזו **ערוץ הוואטסאפ של בית חכם – Apple Home Israel** (פלאגינים חדשים ועדכונים מתפרסמים שם קודם), ולצידו הקהילה בוואטסאפ, הקבוצה והדף בפייסבוק והטלגרם. בפעולת הפלאגין לא השתנה כלום.

## 1.20.2

### English
- 💬 **Join the Apple Home Israel community on WhatsApp** – links to the WhatsApp community and channel now appear at the top of the settings screen and in the guide. Get help with setup, ask questions and be the first to hear about new plugins and updates. Nothing changes in how the plugin works.

### עברית
- 💬 **הצטרפו לקהילת בית חכם – Apple Home Israel בוואטסאפ** – קישורים לקהילה ולערוץ בוואטסאפ מופיעים עכשיו בראש מסך ההגדרות ובמדריך. מקבלים עזרה בהתקנה, שואלים שאלות ושומעים ראשונים על פלאגינים חדשים ועדכונים. בפעולת הפלאגין לא השתנה כלום.

## 1.20.1

### English
- **"Lock LED" switch now turns the LED fully off**: it also sets the LED brightness to 0, so the ring stays dark, including when the lock is turned by hand. Turning it back on restores the previous brightness.

### עברית
- **מתג "לד המנעול" מכבה עכשיו את הלד לגמרי**: הוא מוריד גם את בהירות הלד ל‑0, כך שהטבעת נשארת חשוכה, גם כשמסובבים את המנעול ידנית. הדלקה מחזירה את הבהירות הקודמת.

## 1.20.0

### English
- **Fix: auto-lock off in the Home app now really means off.** Before, when auto-lock was turned off in Home, an older time saved in the plugin settings (for example 30 s) could still lock the door. Now the choice made in the Home app always wins, and the log says where the time came from.
- New **"Lock LED" switch**: turns the LED light on the lock off and on from the Home app (Nuki Web token needed). Turn it on in the settings page under features, and give it a name.

### עברית
- **תיקון: כיבוי הנעילה האוטומטית באפליקציית הבית מכבה אותה באמת.** עד עכשיו, גם אחרי שכיבו את הנעילה האוטומטית ב‑Home, זמן ישן ששמור בהגדרות הפלאגין (למשל 30 שניות) עדיין נעל את הדלת. מעכשיו מה שנבחר באפליקציית הבית קובע תמיד, והלוג מציין מאיפה הגיע הזמן.
- **מתג "לד המנעול"** חדש: מכבה ומדליק את נורת הלד על המנעול מאפליקציית הבית (צריך טוקן Nuki Web). מפעילים אותו בדף ההגדרות תחת היכולות, ונותנים לו שם.

## 1.19.0

### English
- New **"Lock Battery Low" sensor**: opens when the lock battery is at 20% or less and not charging, and alerts again every 2 hours until it is charged. Starting to charge stops the alerts. Percent, hours, night mode and name are in the settings page, with a test button.
- The **"Keypad Battery Low"** sensor now repeats every 2 hours (was every hour).
- No repeated alerts at night (23:00–07:00) for both.
- **Alerts in the settings page are now one card per sensor**, grouped by door, lock and keypad, each with its own settings and its own test button.

### עברית
- **חיישן "סוללת המנעול חלשה"** חדש: נפתח כשהסוללה של המנעול ב‑20% או פחות ולא בטעינה, ומתריע שוב כל שעתיים עד שמטעינים. ברגע שמתחילים לטעון — ההתראות נפסקות. את האחוז, הזמן, מצב הלילה והשם קובעים בדף ההגדרות, וכולל כפתור בדיקה.
- חיישן **"סוללת הקודן חלשה"** מתריע עכשיו כל שעתיים (במקום כל שעה).
- בלילה (23:00–07:00) אין התראות חוזרות בשניהם.
- **ההתראות בדף ההגדרות מסודרות עכשיו בכרטיס נפרד לכל חיישן**, בקבוצות של דלת, מנעול וקודן — לכל אחד ההגדרות שלו וכפתור בדיקה משלו.

## 1.18.0

### English
- New **"Keypad Battery Low" sensor**: opens when Nuki reports the keypad battery is low and alerts again every hour (a new notification each time) until the batteries are replaced. No repeats at night (23:00–07:00). Minutes, night mode and name are in the settings page, with a test button.

### עברית
- **חיישן "סוללת הקודן חלשה"** חדש: נפתח כשנוקי מדווחים שהסוללה של הקודן חלשה ומתריע שוב כל שעה (התראה חדשה בכל פעם) עד שמחליפים סוללות. בלילה (23:00–07:00) אין התראות חוזרות. את הדקות, מצב הלילה והשם קובעים בדף ההגדרות, וכולל כפתור בדיקה.

## 1.17.3

### English
- New **"Lock Jammed" sensor**: opens when the lock jams and closes when it works again. Build Home automations on it (e.g. a HomePod announcement) — an automation on the lock's own "jammed" state may not run. Test button included.

### עברית
- **חיישן "המנעול נתקע"** חדש: נפתח כשהמנעול נתקע ונסגר כשהוא חוזר לעבוד. בונים עליו אוטומציות ב‑Home (למשל הכרזה ב‑HomePod) — אוטומציה על מצב "נתקע" של המנעול עצמו לפעמים לא רצה. כולל כפתור בדיקה.

## 1.17.2

### English
- The "Keypad moved" alert is now off by default — turn it on in the settings page only if you have Nuki's theft-detection battery cover. Without it the sensor is removed from Home.

### עברית
- ההתראה "הקודן הוזז" כבויה עכשיו כברירת מחדל — מפעילים אותה בדף ההגדרות רק אם יש לכם את מכסה הסוללה של נוקי לזיהוי גניבה. בלעדיה החיישן מוסר מ‑Home.

## 1.17.1

### English
- New versions are now published to npm straight from GitHub (verified, with provenance). Nothing changes in the plugin itself.

### עברית
- גרסאות חדשות מתפרסמות עכשיו ל‑npm ישירות מ‑GitHub (מאומת, עם מקור מוצהר). בפלאגין עצמו לא השתנה כלום.

## 1.17.0

### English
- **Keypad moved alert** (Keypad 2 NFC with Nuki's theft-detection battery cover): when the keypad is moved or pulled off, a "Keypad Moved" sensor opens in Home and the lock reports tampering. Picked up from the Nuki activity log, and from MQTT if Nuki sends it there.
- **Activity history** in the settings page: the last 20 actions — who, what, when and how (fingerprint, code, app, Home, button). Wrong keypad codes are marked.
- **Test buttons** for the alerts (keypad moved, forced open, door left open): a real notification goes to Home and clears after 15 seconds.
- **What's new** box in the settings page, in English and Hebrew.

### עברית
- **התראה כשמזיזים את הקודן** (קודן Keypad 2 NFC עם מכסה הסוללה של נוקי לזיהוי גניבה): כשמזיזים או עוקרים את הקודן, נפתח ב‑Home חיישן "הקודן הוזז" והמנעול מדווח על חבלה. הזיהוי מגיע מיומן הפעילות של נוקי, ומ‑MQTT אם נוקי ישלחו את זה גם שם.
- **היסטוריית פתיחות** בדף ההגדרות: 20 הפעולות האחרונות — מי, מה, מתי ואיך (טביעת אצבע, קוד, אפליקציה, Home, כפתור). קוד שגוי בקודן מסומן.
- **כפתורי בדיקה** להתראות (קודן הוזז, פריצה, דלת פתוחה): התראה אמיתית נשלחת ל‑Home ונעלמת אחרי 15 שניות.
- **"מה חדש"** בדף ההגדרות, בעברית ובאנגלית.

## 1.16.8

### English
- "Who opened" sensors also for people who open with the Nuki app, named "<name> (app)".

### עברית
- חיישני "מי פתח" גם למי שפותח עם אפליקציית נוקי, בשם "<שם> (app)".

## 1.16.7

### English
- The forced-open alert waits 10 seconds for the lock's report and clears itself if an unlock arrives late — no more false alerts when opening from inside.

### עברית
- התראת הפריצה מחכה 10 שניות לדיווח של המנעול ומתבטלת לבד אם פתיחת הנעילה מגיעה באיחור — בלי התראות שווא כשפותחים מבפנים.

## 1.16.0 – 1.16.6

### English
- A "who opened" sensor for each person on the Nuki Keypad, with a name of your choice for Apple Home and a tick for who gets a sensor.
- People Nuki Web does not know yet are learned from the first time they open.
- Renaming the alert sensors in the settings page renames them in Home.

### עברית
- חיישן "מי פתח" לכל אדם בקודן של נוקי, עם שם לבחירתכם ב‑Apple Home וסימון למי ליצור חיישן.
- מי ש‑Nuki Web עוד לא מכיר נלמד מהפעם הראשונה שהוא פותח.
- שינוי שם של חיישני ההתראות בדף ההגדרות משנה אותו גם ב‑Home.
