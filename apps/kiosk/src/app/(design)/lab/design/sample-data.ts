import type { Lang } from "@shada/ui";
import type { ArtKind } from "@/components/kiosk/ProductArt";

/** SAMPLE content for the mock screens. No real maker, product or number. */

export interface SampleProduct {
  id: string;
  art: ArtKind;
  price: number;
  name: Record<Lang, string>;
  category: Record<Lang, string>;
}

export const PRODUCTS: SampleProduct[] = [
  {
    id: "perfume",
    art: "perfume",
    price: 120,
    name: { en: "Rose and oud perfume oil", ar: "دهن عطر الورد والعود" },
    category: { en: "Perfume oil", ar: "دهن عطر" },
  },
  {
    id: "bakhoor",
    art: "bakhoor",
    price: 85,
    name: { en: "House bakhoor", ar: "بخور البيت" },
    category: { en: "Bakhoor", ar: "بخور" },
  },
  {
    id: "dates",
    art: "dates",
    price: 45,
    name: { en: "Dates with sesame", ar: "تمر بالسمسم" },
    category: { en: "Sweets", ar: "حلويات" },
  },
  {
    id: "pouch",
    art: "pouch",
    price: 160,
    name: { en: "Sadu woven pouch", ar: "حقيبة سدو منسوجة" },
    category: { en: "Weaving", ar: "نسيج" },
  },
];

export const MAKER = {
  name: { en: "Sample Maker A", ar: "صانعة تجريبية أ" },
  place: { en: "Al Dhafra · Perfume and bakhoor", ar: "الظفرة · عطور وبخور" },
  story: {
    en: "I blend each oil by hand, the way my mother taught me.",
    ar: "أمزج كل دهن بيدي، كما علّمتني أمي.",
  },
  contact: { en: "WhatsApp", ar: "واتساب", value: "+971 50 000 0000" },
};

export const COPY = {
  en: {
    sample: "SAMPLE",
    camel: "The camel stands here",
    souq: "Al Dhafra Heritage Souq",
    welcome: "Ahlan wa sahlan.",
    welcomeLead:
      "I am Shada, the guide at this stall. Ask me about any piece, and I will tell you what the maker has told me.",
    start: "Tap to begin",
    otherLanguage: "العربية",
    askAbout: "You might ask",
    suggestions: ["What is good as a gift?", "Which scent is the lightest?", "Who made these?"],
    shada: "Shada",
    you: "You",
    chat: [
      { from: "visitor", text: "Hello! What do you have that smells like home?" },
      {
        from: "camel",
        text: "Ahlan! The house bakhoor is the maker's own blend of oud, rose and sandalwood.",
      },
      { from: "visitor", text: "Is it strong?" },
      { from: "camel", text: "It is gentle: one piece scents a majlis for the evening." },
      { from: "visitor", text: "How much is it?" },
      { from: "camel", text: "85 dirhams a box. Shall I add it to your basket?" },
    ],
    heard: "I heard",
    listening: "Listening…",
    heardText: "How much is it?",
    notWhatISaid: "Not what I said",
    back: "Back",
    add: "Add to basket",
    ask: "Ask Shada",
    description:
      "A soft blend of oud chips and rose, made in small batches. Burn one piece on charcoal and let it settle.",
    details: [
      { label: "Size", value: "12 pieces" },
      { label: "Made", value: "This week" },
      { label: "Notes", value: "Oud, rose, sandalwood" },
    ],
    makerLabel: "The maker",
    slipTitle: "Your order",
    orderLabel: "Order number",
    total: "Total",
    payAt: "Please pay {maker} at the counter.",
    scan: "Scan for your recap",
    thanks: "Thank you. Show this number at the counter.",
    added: "Added to your basket",
    undo: "Undo",
    recapEyebrow: "Shada · Al Dhafra",
    recapTitle: "Your Al Dhafra Edition",
    recapDate: "Friday, 12 December",
    recapLead: "The pieces you chose at the stall today, and how to find the maker again.",
    recapPieces: "Your pieces",
    reorder: "Reorder",
    recapFooter: "Made with the maker's own words. Prices in AED, as at the stall.",
  },
  ar: {
    sample: "عينة",
    camel: "هنا يقف الجمل",
    souq: "سوق الظفرة التراثي",
    welcome: "أهلًا وسهلًا.",
    welcomeLead:
      "أنا شذى، دليلة هذا الركن. اسألني/اسأليني عن أي قطعة، وسأخبرك بما أخبرتني به الصانعة.",
    start: "المس/ي للبدء",
    otherLanguage: "English",
    askAbout: "يمكنك أن تسأل/ي",
    suggestions: ["ما الذي يصلح هدية؟", "أي عطر هو الأخف؟", "من صنع هذه القطع؟"],
    shada: "شذى",
    you: "أنت",
    chat: [
      { from: "visitor", text: "مرحبًا! ما الذي لديك برائحة البيت؟" },
      { from: "camel", text: "أهلًا! بخور البيت خلطة الصانعة الخاصة من العود والورد والصندل." },
      { from: "visitor", text: "هل هو قوي؟" },
      { from: "camel", text: "هو لطيف: قطعة واحدة تعطّر المجلس طوال المساء." },
      { from: "visitor", text: "كم سعره؟" },
      { from: "camel", text: "85 درهمًا للعلبة. هل أضيفه إلى سلتك؟" },
    ],
    heard: "سمعت",
    listening: "أستمع…",
    heardText: "كم سعره؟",
    notWhatISaid: "لم أقل هذا",
    back: "رجوع",
    add: "أضف/ي إلى السلة",
    ask: "اسأل/ي شذى",
    description:
      "خلطة ناعمة من رقائق العود والورد، تُصنع بكميات صغيرة. توضع قطعة على الفحم وتُترك لتهدأ.",
    details: [
      { label: "الحجم", value: "12 قطعة" },
      { label: "الصنع", value: "هذا الأسبوع" },
      { label: "النفحات", value: "عود، ورد، صندل" },
    ],
    makerLabel: "الصانعة",
    slipTitle: "طلبك",
    orderLabel: "رقم الطلب",
    total: "المجموع",
    payAt: "يُرجى الدفع لـ{maker} عند الطاولة.",
    scan: "امسح/ي الرمز لملخص زيارتك",
    thanks: "شكرًا لك. أظهر/ي هذا الرقم عند الطاولة.",
    added: "أُضيف إلى سلتك",
    undo: "تراجع",
    recapEyebrow: "شذى · الظفرة",
    recapTitle: "إصدارك من الظفرة",
    recapDate: "الجمعة، 12 ديسمبر",
    recapLead: "القطع التي اخترتها اليوم من الركن، وكيف تجد/ين الصانعة مرة أخرى.",
    recapPieces: "قطعك",
    reorder: "اطلب/ي مجددًا",
    recapFooter: "بكلمات الصانعة نفسها. الأسعار بالدرهم كما في الركن.",
  },
} as const;

export const ORDER = { number: "A-0412", items: [PRODUCTS[1]!, PRODUCTS[0]!] };
export const RECAP_URL = "https://example.com/r/sample-recap";
