// TODO: Native Amharic speaker review required across all strings before claiming full multilingual support.
import { en, type MessageKey } from './en';

export const am: Record<MessageKey, string> = {
  ...en,
  // Trust & Navigation
  'trust.strip': 'የሙከራ ኔትወርክ ፕሮቶታይፕ፣ የሙከራ ገንዘብ ብቻ', // TODO: native review
  'trust.mode': 'የክፍያ ሁኔታ', // TODO: native review
  'nav.home': 'መነሻ',
  'nav.why': 'ለምን ጅማ', // TODO: native review
  'nav.how': 'እንዴት ይሰራል', // TODO: native review
  'nav.promise': 'ቃላችን', // TODO: native review
  'nav.roadmap': 'የጉዞ ዕቅድ', // TODO: native review
  'nav.team': 'ቡድን', // TODO: native review
  'nav.signIn': 'ግባ',
  'nav.createAccount': 'መለያ ፍጠር',
  'nav.openDashboard': 'ዳሽቦርድ ክፈት', // TODO: native review
  'nav.student': 'ተማሪ',
  'nav.vendor': 'ሻጭ',
  'nav.counter': 'የካውንተር ሁኔታ', // TODO: native review
  'nav.admin': 'አስተዳዳሪ',
  'nav.demo': 'የሙከራ ላብ', // TODO: native review
  'nav.signOut': 'ውጣ',
  'lang.note': 'የመጀመሪያ ደረጃ ትርጉም፤ የአፍ መፍቻ ቋንቋ ግምገማ ይፈልጋል።', // TODO: native review

  // Landing Hero & Story
  'hero.kicker': 'የጅማ ዩኒቨርሲቲ ካምፓስ ክፍያዎች', // TODO: native review
  'hero.headline': 'ክፍያውን ያረጋግጡ። በእምነት ይልቀቁ።',
  'hero.sub': 'ትዕዛዝ ክፍያው የሻጩ ዋሌት ካረጋገጠ በኋላ ብቻ ተከፍሏል ይባላል። ስክሪንሾት ወይም የተማሪ ስክሪን በፍጹም አያረጋግጥም።', // TODO: native review
  'hero.screenshot': 'ስክሪንሾት ብቻ', // TODO: native review
  'hero.wallet': 'የሻጭ ዋሌት ያረጋግጣል', // TODO: native review
  'hero.waiting': 'የሻጩን ዋሌት በመፈተሽ ላይ…', // TODO: native review
  'hero.paid': 'ተከፍሏል (PAID)', // TODO: native review
  'hero.notConfirmed': 'አልተረጋገጠም', // TODO: native review
  'hero.held': 'ትዕዛዙ ተይዟል። ገና አይስጡ።', // TODO: native review
  'hero.release': 'የሻጩ ዋሌት አረጋግጧል። ትዕዛዙን ይልቀቁ።', // TODO: native review
  'hero.receiptTitle': 'የካፍቴሪያ ትዕዛዝ', // TODO: native review
  'hero.watch': 'የ20 ሰከንድ ሙከራ ይመልከቱ', // TODO: native review

  // Why, How, Roles, Promises, Roadmap, Team, CTA
  'why.kicker': 'በካውንተር ላይ', // TODO: native review
  'why.title': 'በካውንተር ላይ ያለው ችግር', // TODO: native review
  'why.body': 'ተማሪ ሻጩ ማረጋገጥ የማይችለውን የስኬት ስክሪን ሊያሳይ ይችላል። ሰልፉ ይቆማል ወይም ምግብ ሳይከፈል ይወጣል። JPay Verify የሻጩን ዋሌት ይጠብቃል።', // TODO: native review
  'how.title': 'ክፍያ እንዴት ተከፍሏል እንደሚሆን', // TODO: native review
  'how.stepsTitle': 'ከትዕዛዝ እስከ መልቀቅ ስምንት እርምጃዎች', // TODO: native review
  'how.s1': 'ሻጩ ትዕዛዝ ፈጥሮ QR ያሳያል።', // TODO: native review
  'how.s2': 'ተማሪው QR በስልኩ ይቃኛል።', // TODO: native review
  'how.s3': 'ስክሪኑ ሻጩ የሚቀበለውን፣ ክፍያዎችን እና ዋሌቱ የሚከፍለውን ያሳያል።', // TODO: native review
  'how.s4': 'ዋጋው ተቆልፎ ሰዓት ቆጣሪ ይጀምራል።', // TODO: native review
  'how.s5': 'ተማሪው በዋሌት ገጽ ላይ ይፈቅዳል። JPay Verify ፒን አይጠይቅም።', // TODO: native review
  'how.s6': 'ዋሌቱ ክፍያውን ይልካል።', // TODO: native review
  'how.s7': 'ሰርቨሩ የሻጩን ገቢ ክፍያ ያነባል።', // TODO: native review
  'how.s8': 'ሙሉ መጠን በዋሌቱ ከተረጋገጠ ብቻ ተከፍሏል ይባላል። ከዚያ ትዕዛዙን ይልቀቁ።', // TODO: native review
  'phone.s1.title': 'QR ይቃኙ', // TODO: native review
  'phone.s1.body': 'ተማሪው ካሜራውን ወደ ካውንተሩ QR ያነጣጥራል።', // TODO: native review
  'phone.s2.title': 'ወጪውን ይመልከቱ', // TODO: native review
  'phone.s2.body': 'ሻጭ የሚቀበለው፣ ክፍያዎች፣ ዋሌት የሚከፍለው እና የዋጋ ሰዓት ቆጣሪ።', // TODO: native review
  'phone.s3.title': 'በዋሌት ላይ ይፈቅዱ', // TODO: native review
  'phone.s3.body': 'በዋሌት ገጽ ላይ ይፍቀዱ ወይም ይከልክሉ። መከልከል ትዕዛዙን ሳይከፈል ያቆየዋል።', // TODO: native review
  'phone.s4.title': 'ተከፍሏል፣ ከሰዓት ጋር', // TODO: native review
  'phone.s4.body': 'በካውንተር ሰዓት ተረጋግጧል፣ የሻጭ ዋሌት አረጋግጧል።', // TODO: native review
  'roles.title': 'ሶስት ሚናዎች፣ አንድ ህግ', // TODO: native review
  'roles.student': 'ተማሪ',
  'roles.vendor': 'ሻጭ',
  'roles.admin': 'የካምፓስ አስተዳዳሪ', // TODO: native review
  'promise.title': 'ቃል የምንገባው እና የማንገባው', // TODO: native review
  'promise.doTitle': 'ቃል እንገባለን', // TODO: native review
  'promise.dontTitle': 'ቃል አንገባም', // TODO: native review
  'promise.dont1': 'ቴሌብር አልተገናኘም።', // TODO: native review
  'promise.dont2': 'ማንኛውም ባንክ አልተገናኘም።', // TODO: native review
  'targets.title': 'የማረጋገጫ ግቦች', // TODO: native review
  'roadmap.title': 'የጉዞ ዕቅድ', // TODO: native review
  'roadmap.here': 'አሁን ያለንበት', // TODO: native review
  'team.title': 'ቡድን', // TODO: native review
  'cta.title': 'ስክሪንሾቱን ሳይሆን ካውንተሩን ይሞክሩ።', // TODO: native review

  // Auth
  'auth.signInTitle': 'ግባ',
  'auth.createTitle': 'መለያ ፍጠር',
  'auth.signInBody': 'ለተማሪ፣ ለሻጭ ወይም ለአስተዳዳሪ መለያዎ ኢሜይል እና የይለፍ ቃል ይጠቀሙ።', // TODO: native review
  'auth.createBody': 'ተማሪዎች እና ሻጮች መመዝገብ ይችላሉ። የአስተዳዳሪ መለያ እዚህ አይፈጠርም።', // TODO: native review
  'auth.email': 'ኢሜይል',
  'auth.password': 'የይለፍ ቃል',
  'auth.show': 'የይለፍ ቃል አሳይ', // TODO: native review
  'auth.hide': 'የይለፍ ቃል ደብቅ', // TODO: native review
  'auth.submitSignIn': 'ግባ',
  'auth.submitCreate': 'መለያ ፍጠር',
  'auth.working': 'በመስራት ላይ…',
  'auth.error': 'መግባት አልተሳካም። ኢሜይል እና የይለፍ ቃልዎን ያረጋግጡና እንደገና ይሞክሩ።', // TODO: native review
  'auth.createError': 'መለያ መፍጠር አልተቻለም። መስኮቹን ያረጋግጡና እንደገና ይሞክሩ።', // TODO: native review
  'auth.new': 'አዲስ ነዎት?',
  'auth.have': 'መለያ አለዎት?',
  'auth.student': 'ተማሪ',
  'auth.vendor': 'ሻጭ',
  'auth.fullName': 'ሙሉ ስም',
  'auth.studentId': 'የተማሪ መታወቂያ', // TODO: native review
  'auth.department': 'ትምህርት ክፍል', // TODO: native review
  'auth.business': 'የንግድ ስም', // TODO: native review
  'auth.location': 'የካምፓስ ቦታ', // TODO: native review
  'auth.demoLabel': 'የሙከራ መለያዎች፣ ለሙከራ ኔትወርክ ብቻ', // TODO: native review
  'auth.pendingVendor': 'የሻጭ መለያዎች በካምፓስ አስተዳዳሪ እስኪጸድቁ ድረስ በመጠባበቅ ላይ ይቆያሉ።', // TODO: native review

  // Six Status Labels + Explanations
  'status.AWAITING_PAYMENT': 'ክፍያ በመጠበቅ ላይ', // TODO: native review
  'status.PAYMENT_PENDING': 'ክፍያ በሂደት ላይ', // TODO: native review
  'status.PAID': 'ተከፍሏል', // TODO: native review
  'status.NOT_CONFIRMED': 'አልተረጋገጠም', // TODO: native review
  'status.PARTIAL': 'ከፊል ክፍያ', // TODO: native review
  'status.EXPIRED': 'ጊዜው አልፏል', // TODO: native review
  'status.explain.AWAITING_PAYMENT': 'QR ንቁ ነው። ምንም ከመልቀቅዎ በፊት የሻጩን ዋሌት ይጠብቁ።', // TODO: native review
  'status.explain.PAYMENT_PENDING': 'ክፍያ ተጀምሯል። የሻጩ ዋሌት ገና አላረጋገጠም።', // TODO: native review
  'status.explain.PAID': 'የሻጩ ዋሌት ክፍያውን አረጋግጧል። ትዕዛዙን ይልቀቁ።', // TODO: native review
  'status.explain.NOT_CONFIRMED': 'የሻጩ ዋሌት ክፍያውን አላረጋገጠም። ገና አይስጡ።', // TODO: native review
  'status.explain.PARTIAL': 'የመጠኑ ከፊል ብቻ ደርሷል። ገና አይስጡ።', // TODO: native review
  'status.explain.EXPIRED': 'ይህ QR ጊዜው አልፎበታል። አዲስ ትዕዛዝ ይፍጠሩ።', // TODO: native review

  // Pay Flow & Receipts
  'pay.title': 'የካምፓስ ክፍያ', // TODO: native review
  'pay.senderLabel': 'የእርስዎ ዋሌት አድራሻ', // TODO: native review
  'pay.getQuote': 'ዋጋ ቆልፍ', // TODO: native review
  'pay.vendorReceives': 'ሻጩ የሚቀበለው', // TODO: native review
  'pay.knownCharges': 'የታወቁ ክፍያዎች', // TODO: native review
  'pay.walletPays': 'ዋሌቱ የሚከፍለው', // TODO: native review
  'pay.countdown': 'የዋጋ ጊዜ ቆጣሪ', // TODO: native review
  'pay.consent': 'ወደ ዋሌት ፈቃድ ቀጥል', // TODO: native review
  'pay.recheck': 'የሻጭ ዋሌት እንደገና ፈትሽ', // TODO: native review
  'pay.verified': 'በ{time} ተረጋግጧል፣ የሻጭ ዋሌት አረጋግጧል', // TODO: native review
  'pay.walletAddress': 'የሻጭ ዋሌት', // TODO: native review
  'pay.signIn': 'ይህን ትዕዛዝ ለመክፈል እንደ ተማሪ ይግቡ።', // TODO: native review
  'pay.missing': 'ይህ የክፍያ አገናኝ የለም ወይም ጊዜው አልፏል። ሻጩን አዲስ QR ይጠይቁ።', // TODO: native review
  'consent.title': 'የዋሌት ፈቃድ', // TODO: native review
  'consent.approve': 'ክፍያውን ፍቀድ', // TODO: native review
  'consent.decline': 'ከልክል', // TODO: native review
  'receipt.title': 'የተረጋገጠ የክፍያ ደረሰኝ', // TODO: native review
  'receipt.download': 'ደረሰኝ አውርድ (PDF)', // TODO: native review
  'receipt.copy': 'መለያ ቁጥር ቅዳ', // TODO: native review
  'receipt.copied': 'መለያ ቁጥሩ ተቀድቷል። ካስፈለገ ለክርክር ይጠቀሙበት።', // TODO: native review
  'receipt.open': 'ደረሰኝ ክፈት', // TODO: native review
  'counter.exit': 'ከካውንተር ውጣ', // TODO: native review
  'counter.new': 'አዲስ ትዕዛዝ', // TODO: native review
  'counter.release': 'ትዕዛዙን ይልቀቁ', // TODO: native review
  'counter.hold': 'ገና አይስጡ', // TODO: native review
};
