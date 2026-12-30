<p align="center"><img src="icon-512.png" width="120" alt=""></p>

<div dir="rtl">

# נוקי ל‑Apple Home — homebridge-nuki-mqtt-events

**[English — click here](README.md)** · **[מה חדש](CHANGELOG.md)**

מנעול Nuki כ**מנעול Matter אמיתי באפליקציית הבית**, ישירות מ‑Homebridge. אין צורך ב‑Home Assistant או ב‑Mosquitto. המנעול מדבר עם הפלאגין דרך **MQTT** מובנה, ומנעולים ישנים בלי MQTT (Smart Lock 1.0 / 2.0 / 3.0) מתחברים דרך ה‑**Nuki Bridge**.

![תכונות](docs/images/features-he.png)

| | |
|---|---|
| 🚪 **נעילה אחרי סגירה** | ננעל לבד אחרי שהדלת נסגרת (הזמן נקבע באפליקציית הבית), ואף פעם לא כשהיא פתוחה. עובד עם כל חיישן דלת (Aqara, Eve…). |
| 🔓 **כפתור פתיחת דלת** | ב‑Home מופיע "פתיחה" ליד "ביטול נעילה", כדי לפתוח את הדלת. |
| 🔢 **קודים מ‑Home לקודן** | קודים שמוסיפים ב‑Home (ניהול גישה) נכנסים לקודן של נוקי, משתנים ונמחקים יחד עם Home. קודים לאורחים שומרים על **ימים / שעות / תאריכים**. |
| 🧒 **נעילת ילדים** | מנטרלת את הכפתור הפיזי על המנעול, ישר מכרטיס המנעול ב‑Home. |
| 💡 **מתג לד המנעול** | מתג ב‑Home שמכבה ומדליק את נורת הלד על המנעול (צריך טוקן Nuki Web). |
| 🔋 **סוללה** | אחוז סוללה ומצב טעינה, והתראה על סוללה חלשה בקודן. |
| 🔔 **התראות** | "ננעל / נפתח" גם כשמשתמשים באפליקציית נוקי, בקודן, בטביעת אצבע או בכפתור. מנעול תקוע. |
| 🚨 **התראות דלת** | **פריצה** (הדלת נפתחה בזמן שהמנעול נעול) ו**דלת נשארה פתוחה** (אחרי 5 דקות, וחוזר כל עוד היא פתוחה). |
| 📱 **הקודן הוזז** | התראה חזקה כשמזיזים או עוקרים את קודן Keypad 2 NFC (עם מכסה הסוללה של נוקי לזיהוי גניבה). |
| 🕒 **היסטוריית פתיחות** | 20 הפעולות האחרונות בדף ההגדרות: מי, מה, מתי ואיך. |
| 👆 **מתג טביעת אצבע** | מתג לאוטומציות, למשל: פתיחה בטביעת אצבע ← נטרול אזעקה. |

## מנעולים נתמכים

| מנעול | איך מתחבר | מצב |
|---|---|---|
| Nuki Smart Lock Ultra | MQTT (מובנה) | ✅ נבדק |
| Nuki Smart Lock Pro (דור 5) · Smart Lock (דור 5) · Smart Lock Go | MQTT (מובנה) | אמור לעבוד (Nuki MQTT API) |
| Nuki Smart Lock דור 4 · Pro דור 4 | MQTT (מובנה) | אמור לעבוד (Nuki MQTT API) |
| Nuki Smart Lock 3.0 Pro (קושחה 3.5.12 ומעלה) | MQTT (מובנה) | אמור לעבוד (Nuki MQTT API) |
| Nuki Smart Lock 3.0 · 2.0 · 1.0 | **Nuki Bridge** (HTTP API) | חדש בגרסה 1.21.0 |
| כל אחד מהם שמחובר ל‑Nuki Bridge (Wi‑Fi כבוי) | **Nuki Bridge** (HTTP API) | חדש בגרסה 1.21.0 |

עם ה‑**Bridge** מקבלים את המנעול ב‑Home (נעילה, ביטול נעילה, פתיחת דלת), נעילה אחרי סגירה, התראות, סוללה, סוללת הקודן, חיישן הדלת של נוקי והתראות הדלת. מתגי טביעת אצבע / קוד וכפתור הקודן דורשים MQTT (ה‑Bridge לא מדווח מי פתח). נשמח לשמוע על עוד מנעולים.

![ככה זה נראה באפליקציית הבית](docs/images/home-app-he.png)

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

## תוכן
1. [התקנה](#1-התקנה)
2. [דף ההגדרות — בוחרים תבנית](#2-דף-ההגדרות--בוחרים-תבנית)
3. [חיבור הנוקי (MQTT)](#3-חיבור-הנוקי-mqtt)
4. [טוקן Nuki Web (נעילת ילדים וקודים)](#4-טוקן-nuki-web-נעילת-ילדים-וקודים)
5. [הוספת המנעול לאפליקציית הבית](#5-הוספת-המנעול-לאפליקציית-הבית)
6. [חיבור חיישן דלת](#6-חיבור-חיישן-דלת)
7. [קודים ואורחים](#7-קודים-ואורחים)
8. [התראות](#8-התראות)
9. [מי פתח — חיישן לכל אדם](#9-מי-פתח--חיישן-לכל-אדם)
10. [מתג טביעת אצבע ← נטרול אזעקה](#10-מתג-טביעת-אצבע--נטרול-אזעקה)
11. [פתרון בעיות](#11-פתרון-בעיות)

---

## 1. התקנה
ב‑Homebridge: **Plugins** ← מחפשים **homebridge-nuki-mqtt-events** ← Install. נדרש Homebridge 1.8 ומעלה או 2.x, ו‑Node 20 ומעלה.


> 📢 **רוצים להתעדכן?** [עקבו אחרי ערוץ הוואטסאפ](https://whatsapp.com/channel/0029VaLzt1m77qVO7DFHaY2M) – פלאגינים חדשים ועדכונים קודם כל שם. צריכים עזרה? שאלו ב[קהילת הוואטסאפ](https://chat.whatsapp.com/CeHGsakbDbu6c12ygPSpp5), ב[קבוצת הפייסבוק](https://www.facebook.com/share/g/1DbzBW7MWB/) או ב[טלגרם](https://t.me/homekitisrael). עקבו גם ב[אינסטגרם](https://www.instagram.com/homekitisrael) וב[טיקטוק](https://www.tiktok.com/@homekitisrael).

## 2. דף ההגדרות — בוחרים תבנית
פותחים את **ההגדרות** של הפלאגין. הדף ב**עברית או באנגלית** (בוחרים למעלה).

![הגדרות](docs/images/settings-he-1.png)

בוחרים תבנית אחת, וכל מה שבה נדלק עם הגדרות טובות:

| תבנית | מה מקבלים |
|---|---|
| ⭐ הכול | המנעול עם כל התכונות, הקודן כאביזר, התראות ומתג טביעת אצבע |
| 🔒 רק מנעול | המנעול עם כל התכונות וההתראות |
| 👆 רק טביעת אצבע | רק מתג שנדלק כשהדלת נפתחת בטביעת אצבע |
| ⚙️ מותאם אישית | בוחרים כל תכונה לבד |

בתחתית, **מתקדם** פותח את כל ההגדרות הטכניות (פורטים, ברוקר MQTT, קוד Matter).

## 3. חיבור הנוקי (MQTT)
פעם אחת, ב**אפליקציית נוקי**:
1. בוחרים את המנעול ← **הגדרות ← Features & Configuration ← MQTT** ← מפעילים.
2. **Host** = כתובת ה‑IP של שרת ה‑Homebridge (מופיעה בדף ההגדרות). **Port** = 1883.
3. **שם משתמש** ו**סיסמה** = הפרטים שמופיעים בשלב 2 בדף ההגדרות של הפלאגין. בהתקנה חדשה הם נוצרים לבד. קודם שומרים את ההגדרות ומפעילים מחדש את Homebridge.
4. מפעילים **Allow lock actions**. שומרים.

**⚠️ כבר מחוברים בלי סיסמה?** מתגי טביעת האצבע והקוד וחיישני האנשים **לא פועלים עד שמגדירים שם משתמש וסיסמה** (מגרסה 1.22.0), ופקודות נעילה ופתיחה ממכשירים אחרים (כמו Home Assistant) חסומות. בלי סיסמה, כל מכשיר ברשת יכול לזייף טביעת אצבע ולנטרל את האזעקה. נעילה ופתיחה מאפליקציית הבית ממשיכות לעבוד. כדי להוסיף: לוחצים **יצירת שם משתמש וסיסמה** בשלב 2 בדף ההגדרות, שומרים, מפעילים מחדש את Homebridge ומזינים את הפרטים באפליקציית נוקי. עד שמזינים אותם המנעול לא מחובר לפלאגין, אז כדאי שיהיה עליכם מפתח. לעולם לא פותחים את פורט 1883 לאינטרנט.

בדף ההגדרות, בתיבת המצב למעלה, יופיע **מחובר** אחרי שהמנעול ישלח את ההודעה הראשונה.

### נוקי עם Bridge (Smart Lock 1.0 / 2.0 / 3.0)
מנעולים בלי MQTT מתחברים דרך ה‑**Nuki Bridge**:
1. ב**אפליקציית נוקי** בוחרים את ה‑**Bridge** ← **Manage Bridge** ← **HTTP API** ← מפעילים. מעתיקים את ה‑**Token**.
2. בדף ההגדרות של הפלאגין, בשלב 2, בוחרים **Nuki Bridge**.
3. לוחצים **חיפוש** (או מקלידים את ה‑IP של ה‑Bridge מאותו מסך באפליקציית נוקי), מדביקים את ה‑Token ולוחצים **בדיקה**. יופיע שם המנעול.
4. מפעילים מחדש את Homebridge. בלוג יופיעו `Bridge … connected` ו‑`callback added`.

ה‑Bridge שולח כל שינוי לפורט **8891** בשרת ה‑Homebridge (אפשר לשנות בהגדרות המתקדמות אם הוא תפוס), ובנוסף הפלאגין בודק אותו כל 30 שניות.

## 4. טוקן Nuki Web (נעילת ילדים וקודים)
נדרש רק לנעילת ילדים ולקודים מ‑Home בקודן.
1. באפליקציית נוקי מפעילים **Nuki Web** למנעול. ב‑**web.nuki.io** מזינים פעם אחת את קוד ה‑PIN של המנעול.
2. ‏web.nuki.io ← **API** ← **Generate API token**. מסמנים **רק**:
   - View devices
   - View and edit devices
   - Manage device configuration
   - View and manage authorizations
3. מדביקים את הטוקן בדף ההגדרות ולוחצים **בדיקה**.

## 5. הוספת המנעול לאפליקציית הבית
**סוג המנעול** (דף ההגדרות ← **במנעול**):
- **Matter (מומלץ, ברירת מחדל)** — המנעול המלא: פתיחת דלת, קודים לקודן, נעילה אחרי סגירה. צריך רכזת Matter: **HomePod, ‏HomePod mini או Apple TV 4K**. מצמדים אותו בנפרד עם קוד (בהמשך).
- **HomeKit** — לבתים עם Apple TV ישן או בלי רכזת Matter. המנעול מופיע **מיד על הגשר של Homebridge**, בלי צימוד. יש לו כפתור **פתיחה** נפרד לפתיחת הדלת, וזמן הנעילה האוטומטית נבחר בדף ההגדרות. אין קודים מ‑Home לקודן.

עם **Matter**: שומרים את ההגדרות ומפעילים מחדש את Homebridge. דף ההגדרות (וגם הלוג) מציג **קוד צימוד**.
אפליקציית הבית ← **+** ← **הוספת אביזר** ← **אפשרויות נוספות** ← מקלידים את הקוד.

בכרטיס המנעול ב‑Home יופיעו: סוללה, **נעילת ילדים**, **ניהול גישה** ו**נעילה אוטומטית** (בוחרים זמן, למשל 30 שניות).

> מחקתם את המנעול מ‑Home ורוצים להוסיף מחדש? הפלאגין עדיין זוכר את הצימוד הקודם. מאפסים ומוסיפים שוב:
> ```bash
> sudo hb-service stop && sudo rm -rf /var/lib/homebridge/nuki-matter-lock && sudo hb-service start
> ```
>
> זה מוחק רק את הצימוד. חיישני האנשים, עם החדרים, השמות והאוטומציות שלהם, נשארים.

## 6. חיבור חיישן דלת
כדי שהמנעול יידע מתי הדלת פתוחה, הפלאגין יוצר מתג בשם **Door Open**. מחברים אליו את חיישן הדלת בשתי אוטומציות באפליקציית הבית:
1. כשחיישן הדלת **נפתח** ← להדליק את **Door Open**.
2. כשחיישן הדלת **נסגר** ← לכבות את **Door Open**.

מעכשיו הנעילה האוטומטית מחכה שהדלת תיסגר, וההתראות יודעות מתי היא פתוחה.

## 7. קודים ואורחים
בכרטיס המנעול ב‑Home ← **ניהול גישה**: מוסיפים את הקוד שלכם, או אורח עם קוד.
- הקוד מופיע בקודן של נוקי תוך שניות, בשם **Apple Home** (כשיש כמה: Apple Home 1, ‏Apple Home 2…).
- מוחקים ב‑Home ← נמחק מהקודן.
- אורח שמוגבל לימים / שעות / תאריכים ← הקוד בקודן מקבל את אותה הגבלה. בקודן של נוקי יש מקום לחלון שעות אחד ולטווח תאריכים אחד לכל קוד: אם ב‑Home הוגדרו שעות שונות לימים שונים, הקוד יעבוד רק בחלון הראשון (וזה נכתב בלוג).
- **קוד לקודן: 6 ספרות מ‑1 עד 9 (בלי 0), ולא מתחיל ב‑12.** קוד אחר עובד רק ב‑Home.

קודים שמוסיפים ישירות באפליקציית נוקי — הפלאגין לא נוגע בהם.

## 8. התראות
נוספים ל‑Home עד שישה חיישנים (מפעילים להם התראות באפליקציית הבית):
- **Door Forced Open** — נפתח כשהדלת נפתחת בזמן שהמנעול נעול (פריצה). הוא מחכה קודם 10 שניות להודעה מהמנעול (ההודעה של נוקי יכולה להגיע כמה שניות אחרי חיישן הדלת), כך שפתיחה רגילה מבפנים לא מפעילה אותו.
- **Door Left Open** — נפתח אחרי שהדלת פתוחה 5 דקות, ושוב כל 5 דקות כל עוד היא פתוחה.
- **Keypad Battery Low (סוללת הקודן חלשה)** — נפתח כשנוקי מדווחים שהסוללה של הקודן חלשה, ונפתח שוב כל שעתיים (התראה חדשה בכל פעם) עד שמחליפים סוללות. בלילה (23:00–07:00) אין התראות חוזרות. את הדקות ואת מצב הלילה קובעים בדף ההגדרות.
- **Lock Battery Low (סוללת המנעול חלשה)** — נפתח כשהסוללה של המנעול ב‑20% או פחות ולא בטעינה, ושוב כל שעתיים עד שמטעינים. ברגע שמתחילים לטעון ההתראות נפסקות. בלילה (23:00–07:00) אין התראות חוזרות. את האחוז, הזמן ומצב הלילה קובעים בדף ההגדרות.
- **Lock Jammed (המנעול נתקע)** — נפתח כשהמנוע של המנעול נחסם ונסגר כשהמנעול חוזר לעבוד. משתמשים בו לאוטומציות (למשל הכרזה ב‑HomePod): Home מפעיל אוטומציות על חיישן בצורה אמינה, ואילו אוטומציה על מצב "נתקע" של המנעול עצמו לפעמים לא רצה.
- **Keypad Moved (הקודן הוזז)** (כבוי עד שמפעילים אותו בדף ההגדרות) — רק לקודן Keypad 2 NFC עם מכסה הסוללה של נוקי לזיהוי גניבה (נמכר בנפרד; מפעילים Theft detection לקודן באפליקציית נוקי). בלי המכסה הקודן לא מרגיש שמזיזים אותו. כשמזיזים או עוקרים את הקודן, החיישן נפתח ל‑5 דקות והמנעול ב‑Home מדווח על חבלה. הפלאגין קורא את זה מיומן הפעילות של נוקי (נבדק כל דקה, צריך טוקן Nuki Web), כך שההתראה יכולה להגיע עד דקה‑שתיים אחרי שהקודן הוזז.

את הדקות, החזרה והשמות קובעים בדף ההגדרות.

**בדיקת ההתראות:** דף ההגדרות ← **התראות** ← כפתורי **בדיקה**. התראה אמיתית נשלחת ל‑Home והחיישן חוזר למצב רגיל אחרי 15 שניות. כדאי לעשות את זה פעם אחת כדי לוודא שההתראות מגיעות לטלפון.

### היסטוריית פתיחות
עם טוקן Nuki Web, דף ההגדרות מציג את 20 הפעולות האחרונות מיומן הפעילות של נוקי: מתי, מה (פתיחת נעילה, נעילה, פתיחת הדלת, הדלת נפתחה…), מי ואיך (טביעת אצבע, קוד, אפליקציית נוקי, Home, כפתור). קוד שגוי בקודן מסומן ב‑⚠️.

לא רוצים התראה בכל פעם שהדלת נפתחת או נסגרת? בדף ההגדרות ← **במנעול** ← מורידים את הסימון מ‑**הצגת "דלת פתוחה / סגורה" ב‑Home**. הנעילה האוטומטית וההתראות ממשיכות לעבוד.

## 9. מי פתח — חיישן לכל אדם
Home לא מציג שם בהתראה של המנעול, ולכן הפלאגין יכול להוסיף **חיישן לכל אדם**:
1. באפליקציית נוקי, לכל אדם הרשאה משלו בקודן (Keypad ← **Add permission**) עם השם וטביעות האצבע שלו. (כל טביעות האצבע בתוך הרשאה אחת נחשבות לאותו אדם.)
2. בדף ההגדרות ← **מי פתח** ← מפעילים **חיישן לכל אדם בקודן**, שומרים ומפעילים מחדש. אחרי זה הדף מציג את כל האנשים שהפלאגין מכיר — מסמנים למי ליצור חיישן ב‑Home (מי שלא מסומן, החיישן שלו יוסר), וכותבים את השם שהחיישן יקבל ב‑Apple Home — השם מנוקי מופיע לידו. מי שפותח עם אפליקציית נוקי בטלפון מופיע כ‑"<שם> (app)".
3. ב‑Home מופיע חיישן בשם של כל אדם (הרשימה מתעדכנת בכל הפעלה מחדש, כל 10 דקות, ומיד כשמישהו חדש פותח). מפעילים לו התראות. כשהאדם פותח את הדלת, החיישן נפתח לרגע ו‑Home שולח התראה עם השם.

השמות מגיעים מ‑Nuki Web. אם Nuki Web עוד לא מכיר מישהו (אפליקציית נוקי צריכה להיות מחוברת לחשבון נוקי כדי שהשינויים יגיעו ל‑Nuki Web), הפלאגין ייצור לו חיישן בכל זאת בפעם הראשונה שהוא פותח, בשם כמו "Keypad 8194" — משנים את השם באפליקציית הבית.

## 10. מתג טביעת אצבע ← נטרול אזעקה
המתג **Nuki Fingerprint** נדלק לשנייה כשהדלת נפתחת בטביעת אצבע. אוטומציה באפליקציית הבית:
*כש‑Nuki Fingerprint נדלק ← להעביר את מערכת האבטחה לכבוי.*
כך האזעקה מתנטרלת רק בטביעת אצבע, ולא כשפותחים את הדלת מבפנים. בדף ההגדרות אפשר להוסיף עוד מתגים (למשל לקודים).

## 11. פתרון בעיות
| בעיה | פתרון |
|---|---|
| במצב כתוב "עוד לא התקבלה הודעה" | בדקו את ה‑MQTT באפליקציית נוקי (Host = ה‑IP של Homebridge, פורט 1883). עם Bridge: לוחצים **בדיקה** בשלב 2 ומחפשים `Bridge` בלוג. |
| Bridge: ‏"wrong token (401)" | מעתיקים שוב את ה‑Token מאפליקציית נוקי (Bridge ← Manage Bridge ← HTTP API). |
| Bridge: ‏"no callback" בלוג | ב‑Bridge יש מקום ל‑3 callbacks לכל היותר. מוחקים ישן, או משאירים ככה: הפלאגין יבדוק כל 30 שניות. |
| ב‑Home כתוב "אין תגובה" | הפעילו מחדש את Homebridge. עדיין לא? אפסו את הצימוד (סעיף 5) והוסיפו מחדש. |
| נעילה/פתיחה מ‑Home לא עושה כלום | הפעילו **Allow lock actions** בהגדרות ה‑MQTT של נוקי. |
| שגיאה 423 בנעילת ילדים בלוג | המנעול עוד החיל את השינוי הקודם; הפלאגין מנסה שוב לבד. |
| הקוד לא הגיע לקודן | בדקו את כללי הקוד (סעיף 7) ואת הרשאת הטוקן "View and manage authorizations". |
| העדכון נכשל עם `ETARGET` מיד אחרי פרסום | npm צריך כמה דקות; נסו שוב. |
| אין כפתור "פתיחה" אחרי עדכון מגרסה ישנה | Home זוכר את מה שהמנעול הציג בזמן הצימוד. אפסו את הצימוד (סעיף 5) והוסיפו מחדש. עד אז "ביטול נעילה" ב‑Home רק פותח את המנעול. |

הלוג מציג כל מה שהפלאגין עושה (`Matter lock:`, ‏`Access codes:`, ‏`Child lock`, ‏`ALERT:`).

## תמיכה
אם הפלאגין עוזר לכם: https://paypal.me/orenasher

</div>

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
