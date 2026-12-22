import { addMessages } from "../../i18n.js";

addMessages({
  he: {
    "overlay.title": "שני שקפים",
    "overlay.intro":
      "שני דפים שכל אחד מהם נראה כמו רעש אחיד. רק כשמניחים אותם אחד על השני, מיושרים, המסר מופיע בשחור. מדפיסים על שקפים, או אחד על נייר ואחד על שקף.",
    "overlay.message": "המסר",
    "overlay.pixel": "גודל פיקסל (מ\"מ)",
    "overlay.pixelHint": "גדול = קל ליישר, פחות פרטים",
    "overlay.paper": "גודל נייר",
    "overlay.mirror": "להפוך את הדף השני (כשמניחים אותו הפוך, פנים אל פנים)",
    "overlay.preview": "להציג על המסך את שני הדפים מונחים יחד",
    "overlay.answerKey": "להוסיף דף פתרון למנחה",
    "overlay.phone": "📱 במשחק בטלפון: שני שקפים להזיז על המסך",
    "overlay.phoneHint": "בתחנה הזאת במשחק בטלפון מופיעים שני שקפים של רעש: גוררים אחד על השני עד שהמסר מופיע, במקום הדפים להדפסה. בלי הסימון, גם הטלפון מראה את הדפים, ומדפיסים על שקפים אמיתיים.",
    "overlay.summary": ({ cols, rows, sub }) => `${cols}×${rows} פיקסלים, ריבועים של ${sub} מ"מ.`,
    "overlay.working": "מכין…",
    "overlay.printTip":
      "מדפיסים בקנה מידה 100%, באותה מדפסת לשני הדפים. מיישרים את הדפים לפי המסגרת וסימני ה-+.",
    "overlay.pageA": "דף א",
    "overlay.pageB": "דף ב",
    "overlay.pageKey": "פתרון למנחה",
    "overlay.sheet.keyTitle": "שני שקפים – פתרון",
    "overlay.sheet.message": "המסר:",
    "overlay.sheet.stacked": "כך זה נראה כששני הדפים מונחים יחד:",
    "problem.pixel-small": "פיקסלים קטנים מ-1.5 מ\"מ קשים ליישור ביד.",
  },
  en: {
    "overlay.title": "Two transparencies",
    "overlay.intro":
      "Two sheets that each look like even noise. Only when laid on top of each other, lined up, does the message appear in black. Print on transparencies, or one on paper and one on a transparency.",
    "overlay.message": "Message",
    "overlay.pixel": "Pixel size (mm)",
    "overlay.pixelHint": "larger = easier to line up, less detail",
    "overlay.paper": "Paper size",
    "overlay.mirror": "Mirror the second sheet (when it is laid face down)",
    "overlay.preview": "Show both sheets stacked on screen",
    "overlay.answerKey": "Add an answer key for the game master",
    "overlay.phone": "📱 In the phone game: two sheets to slide on the screen",
    "overlay.phoneHint": "This station in the phone game shows two sheets of noise: drag one onto the other until the message shows, instead of the pages to print. Without it, the phone shows the pages too, and they are printed on real transparencies.",
    "overlay.summary": ({ cols, rows, sub }) => `${cols}×${rows} pixels, ${sub} mm squares.`,
    "overlay.working": "Preparing…",
    "overlay.printTip":
      "Print at 100% scale, both sheets on the same printer. Line the sheets up by the frame and the + marks.",
    "overlay.pageA": "Sheet A",
    "overlay.pageB": "Sheet B",
    "overlay.pageKey": "Answer key",
    "overlay.sheet.keyTitle": "Two transparencies – answer key",
    "overlay.sheet.message": "Message:",
    "overlay.sheet.stacked": "This is what the two sheets show stacked:",
    "problem.pixel-small": "Pixels under 1.5 mm are hard to line up by hand.",
  },
});
