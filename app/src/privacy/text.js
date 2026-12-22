// The privacy policy, in both languages. Keep it true to what the code does:
// server/src/photos.js (photos, a month), app.js (events, 5 versions,
// sessions 60 days), tries.js (10 minutes), account.js (deleting an account),
// runs.js (live runs).
export const UPDATED = "2026-12-22";

export const POLICY = {
  he: {
    title: "מדיניות הפרטיות",
    updated: "עודכן לאחרונה:",
    other: "English",
    back: "לסטודיו",
    intro:
      "Outdoor Escape הוא סטודיו ליצירת משחקי בריחה להדפסה ולטלפון. הדף הזה מסביר מה נשמר, איפה, לכמה זמן ומי רואה את זה. הכלל: כמה שפחות, ורק כדי שהמשחקים יעבדו.",
    sections: [
      ["בלי חשבון", ["כל מה שיוצרים בסטודיו – אירועים, הגדרות של אתגרים ותמונות – נשמר רק בדפדפן שלכם, במחשב שלכם. שום דבר לא נשלח אלינו.", "אפשר לשמור גיבוי בקובץ (ייצוא אירועים) ולמחוק הכול מהדפדפן בכל רגע."]],
      ["עם חשבון", ["ההתחברות היא עם Google. נשמרים: השם, כתובת האימייל, התמונה של חשבון Google והמזהה שלו – רק כדי לזהות אתכם. ההתחברות נשמרת בדפדפן עד 60 יום; בשרת נשמר רק גיבוב שלה.", "אירועים שאתם שומרים בחשבון נשמרים בשרת שלנו (Cloudflare), עם 5 הגרסאות האחרונות של כל אירוע. מארגנים שותפים שאתם מזמינים (לפי אימייל) רואים את האירוע ויכולים לערוך אותו."]],
      ["תמונות", ["תמונה שמוסיפים לאתגר (מפה, פאזל, תקריב…) מוקטנת בדפדפן לפני שהיא נשמרת.", "כשמחוברים לחשבון, היא נשמרת בשרת שלנו בנפרד מהאירוע – ונמחקת אוטומטית 30 יום אחרי ששלחו אותה. העותק שבדפדפן שלכם נשאר אצלכם.", "במשחק שמפרסמים באתר, התמונות לא נכנסות לקבצי המשחק בגיטהאב: המשחק מקשר לעותק שבשרת שלנו, שגם הוא נמחק אחרי 30 יום. רק אם תבחרו במפורש לשים את התמונות בתוך המשחק, הן יישארו בגיטהאב כל עוד המשחק באתר.", "בבקשה בלי צילומים שבהם רואים אנשים, ובמיוחד ילדים."]],
      ["משחקים שמפרסמים באתר", ["משחק מפורסם נמצא באתר המשחקים (outdoorescape-games.github.io, באחסון של GitHub) וגלוי לכל מי שיש לו את הכתובת. הפתרונות נמצאים רק בדף המארגנים, שנעול בסיסמה שאתם בוחרים.", "פרסום דרך החשבון יכול לחכות לאישור של מנהל האתר."]],
      ["המשחק בטלפון", ["ההתקדמות של השחקנים נשמרת בטלפון שלהם.", "במשחק \"חי\" שהמארגנים מנהלים, נשלחים לשרת שם הקבוצה, אילו תחנות נפתחו ונפתרו, מתי, וכמה רמזים נלקחו – כדי שהמארגנים יראו את ההתקדמות. הודעות שקבוצה שולחת למארגנים נשמרות גם הן. כל אלה נמחקים כשהאירוע נמחק.", "ניסיון של משחק מהסטודיו בטלפון נשמר בשרת 10 דקות בלבד."]],
      ["שירותים אחרים", ["Google – להתחברות. Cloudflare – השרת, מסד הנתונים והקבצים. GitHub – אחסון האתר והמשחקים המפורסמים. OpenStreetMap – מפות וחיפוש מקומות, כשבוחרים מקום על מפה (נשלחים אזור המפה ומה שמחפשים). לשירותים האלה יש מדיניות פרטיות משלהם, והם עשויים לרשום כתובת IP כמו כל אתר.", "אין פרסומות, אין כלי מעקב או סטטיסטיקה, ואין מכירה של מידע."]],
      ["מחיקה", ["אירוע שמוחקים בסטודיו נמחק מהחשבון, עם כל הגרסאות שלו.", "בעמוד החשבון אפשר למחוק את החשבון: נמחקים האירועים, התמונות, המשחקים החיים וההתחברויות. משחקים שפורסמו באתר צריך להוריד קודם."]],
    ],
  },
  en: {
    title: "Privacy policy",
    updated: "Last updated:",
    other: "עברית",
    back: "To the studio",
    intro:
      "Outdoor Escape is a studio for making escape games to print and to play on a phone. This page explains what is kept, where, for how long and who sees it. The rule: as little as possible, and only so the games work.",
    sections: [
      ["Without an account", ["Everything you make in the studio – events, challenge settings and photos – is kept only in your browser, on your computer. Nothing is sent to us.", "You can save a backup file (export events) and clear everything from the browser at any time."]],
      ["With an account", ["Signing in is with Google. We keep your Google account's name, email address, picture and id – only to know it's you. Your sign-in is kept in the browser for up to 60 days; the server keeps only a hash of it.", "Events you save to your account are kept on our server (Cloudflare), with each event's last 5 versions. Co-organisers you invite (by email) can see the event and edit it."]],
      ["Photos", ["A photo you add to a challenge (a map, a jigsaw, a close-up…) is made smaller in your browser before it's kept.", "When you're signed in, it's kept on our server apart from the event – and deleted automatically 30 days after it was sent. The copy in your browser stays with you.", "In a game you publish on the site, photos are not put in the game's files on GitHub: the game links to the copy on our server, which is also deleted after 30 days. Only if you explicitly choose to put the photos inside the game do they stay on GitHub, for as long as the game is on the site.", "Please don't use photos that show people, children especially."]],
      ["Games published on the site", ["A published game is on the games site (outdoorescape-games.github.io, hosted by GitHub) and anyone with its address can see it. The answers are only on the organisers' page, locked with a passphrase you choose.", "Publishing through an account may wait for the site admin's approval."]],
      ["The phone game", ["Players' progress is kept on their phone.", "In a \"live\" game run by organisers, the server receives each team's name, which stations it opened and solved, when, and how many hints it took – so the organisers can follow along. Messages a team sends the organisers are kept too. All of this is deleted when the event is deleted.", "A try-out of a game from the studio on a phone is kept on the server for 10 minutes only."]],
      ["Other services", ["Google – for signing in. Cloudflare – the server, database and files. GitHub – hosting the site and published games. OpenStreetMap – maps and place search, when you pick a place on a map (the map area and what you search for are sent). These services have privacy policies of their own and may log IP addresses, as any website does.", "No ads, no tracking or analytics tools, and no selling of data."]],
      ["Deleting", ["An event you delete in the studio is deleted from your account, with all its versions.", "On the account page you can delete your account: its events, photos, live games and sign-ins are deleted. Games published on the site need to be taken down first."]],
    ],
  },
};
