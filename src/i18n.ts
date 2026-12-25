import { useEffect, useState } from 'react';

export type Lang = 'en' | 'hi' | 'te';

export const LANG_STORAGE_KEY = 'kshana_lang';
const LANG_CHANGE_EVENT = 'kshana:lang-change';

export interface LanguageOption {
  code: Lang;
  label: string;
  nativeLabel: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
];

function isValidLang(value: unknown): value is Lang {
  return value === 'en' || value === 'hi' || value === 'te';
}

export function getStoredLang(): Lang {
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY);
    return isValidLang(raw) ? raw : 'en';
  } catch {
    return 'en';
  }
}

export function setStoredLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors in restricted contexts
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<Lang>(LANG_CHANGE_EVENT, { detail: lang }));
  }
}

export const DICTIONARY = {
  en: {
    // Shared
    backToHome: 'Back to home',
    languageLabel: 'Language',
    room: 'Room',
    minUnit: 'min',
    etaAbout: 'about {min}-{max} min',
    estimatesRefresh: 'Estimates refresh every 15 seconds.',
    yourTokenBadge: 'Your token',
    none: 'None',

    // Check-in page
    checkinTitle: 'Patient check-in',
    checkinSubtitle: 'Enter your details to receive a queue token and live wait estimate.',
    selectDoctor: 'Select doctor',
    waitingCountInline: '{count} waiting',
    currentWaitInline: 'Current wait for {doctor}: about {min}-{max} min',
    aheadInQueue: '{count} ahead in queue',
    fullName: 'Full name',
    fullNamePlaceholder: 'e.g. Aarav Mehta',
    phoneNumber: 'Phone number',
    phonePlaceholder: 'e.g. 9876543210',
    getQueueToken: 'Get queue token',
    creatingToken: 'Creating token...',
    doctorNotFoundError: 'The requested doctor was not found. Please choose a doctor below.',
    selectDoctorError: 'Please select a doctor.',
    createTicketError: 'Unable to create ticket.',

    // Ticket page
    ticketNotFoundTitle: 'Ticket not found',
    ticketNotFoundBody: 'We could not find token {token}. Check your link or check in again.',
    patientCheckinBtn: 'Patient check-in',
    goHomeBtn: 'Go home',
    yourTokenHeading: 'Your token',
    priorityEmergency: 'Emergency priority',
    priorityUrgent: 'Urgent priority',
    priorityNormal: 'Normal priority',
    statusWaitingTitle: 'Waiting in queue',
    positionInLine: 'Position #{position} in line',
    youAreNext: 'you are next',
    agedToUrgentNote: 'Moved to Urgent priority after waiting over 45 minutes.',
    statusCalledTitle: 'It is your turn — please proceed to Room {room}',
    statusCalledHint: 'Remaining time before this token is marked as no-show.',
    statusInConsultTitle: 'Consultation in progress',
    statusInConsultBody: 'You are currently with {doctor} in Room {room}.',
    statusNoShowTitle: 'Marked as no-show',
    rejoinEligibleBody: 'You can rejoin once within the next {time}. Rejoining places you at the back of your priority group.',
    rejoinBtn: 'Rejoin queue',
    rejoinAlreadyUsed: 'This token has already used its one-time rejoin.',
    rejoinExpired: 'The 30-minute rejoin window has expired. Please check in again for a new token.',
    rejoinError: 'Unable to rejoin the queue.',
    rejoinSuccessToast: 'You have rejoined the queue at the back of your priority tier.',
    statusDoneTitle: 'Visit complete',
    statusDoneBody: 'Your consultation with {doctor} has finished.',
    statusCancelledTitle: 'Ticket cancelled',
    statusCancelledBody: 'Please check in again if you still need to see {doctor}.',
    newCheckinLink: 'New check-in',
    keepPageOpen: 'Keep this page open',
    etaChangedToast: 'ETA changed to {eta} — {reason}',
    etaReasonDefault: 'Wait time updated from the live queue.',
    etaReasonPriority: 'Your ticket priority changed, updating your wait estimate.',
    etaReasonRejoined: 'You rejoined the queue at the back of your priority group.',
    etaReasonAged: 'Your ticket was promoted to Urgent after waiting over 45 min.',

    // Queue display page
    queueDisplayTitle: 'Live queue',
    queueDoctorNotFound: 'Requested doctor was not found. Showing {doctor}.',
    nowServing: 'Now serving',
    beingCalled: 'Being called',
    graceRemaining: 'Grace time left',
    waitingLabel: 'Waiting',
    avgConsultLabel: 'Avg consult',
    nextFiveTitle: 'Next 5 tokens',
    noWaitingTokens: 'No tokens currently waiting.',
    positionShort: '#{position}',
    tokenOnlyNote: 'Read-only display. Tokens only.',
  },
  hi: {
    // Shared
    backToHome: 'होम पर वापस जाएं',
    languageLabel: 'भाषा',
    room: 'कक्ष',
    minUnit: 'मिनट',
    etaAbout: 'लगभग {min}-{max} मिनट',
    estimatesRefresh: 'अनुमान हर 15 सेकंड में अपडेट होते हैं।',
    yourTokenBadge: 'आपका टोकन',
    none: 'कोई नहीं',

    // Check-in page
    checkinTitle: 'मरीज़ चेक-इन',
    checkinSubtitle: 'कतार टोकन और लाइव प्रतीक्षा समय पाने के लिए अपना विवरण भरें।',
    selectDoctor: 'डॉक्टर चुनें',
    waitingCountInline: '{count} प्रतीक्षा में',
    currentWaitInline: '{doctor} के लिए वर्तमान प्रतीक्षा: लगभग {min}-{max} मिनट',
    aheadInQueue: 'कतार में {count} आगे',
    fullName: 'पूरा नाम',
    fullNamePlaceholder: 'जैसे आरव मेहता',
    phoneNumber: 'फ़ोन नंबर',
    phonePlaceholder: 'जैसे 9876543210',
    getQueueToken: 'कतार टोकन प्राप्त करें',
    creatingToken: 'टोकन बन रहा है...',
    doctorNotFoundError: 'अनुरोधित डॉक्टर नहीं मिले। कृपया नीचे से डॉक्टर चुनें।',
    selectDoctorError: 'कृपया एक डॉक्टर चुनें।',
    createTicketError: 'टोकन नहीं बनाया जा सका।',

    // Ticket page
    ticketNotFoundTitle: 'टोकन नहीं मिला',
    ticketNotFoundBody: 'हमें टोकन {token} नहीं मिला। अपना लिंक जांचें या दोबारा चेक-इन करें।',
    patientCheckinBtn: 'मरीज़ चेक-इन',
    goHomeBtn: 'होम पर जाएं',
    yourTokenHeading: 'आपका टोकन',
    priorityEmergency: 'आपातकालीन प्राथमिकता',
    priorityUrgent: 'तत्काल प्राथमिकता',
    priorityNormal: 'सामान्य प्राथमिकता',
    statusWaitingTitle: 'कतार में प्रतीक्षा',
    positionInLine: 'कतार में स्थान #{position}',
    youAreNext: 'अगली बारी आपकी है',
    agedToUrgentNote: '45 मिनट से अधिक प्रतीक्षा के बाद तत्काल प्राथमिकता में बदला गया।',
    statusCalledTitle: 'आपकी बारी है — कृपया कक्ष {room} में जाएं',
    statusCalledHint: 'नो-शो चिह्नित होने से पहले शेष समय।',
    statusInConsultTitle: 'परामर्श जारी है',
    statusInConsultBody: 'आप अभी कक्ष {room} में {doctor} के साथ हैं।',
    statusNoShowTitle: 'नो-शो चिह्नित किया गया',
    rejoinEligibleBody: 'आप अगले {time} के भीतर एक बार फिर से जुड़ सकते हैं। दोबारा जुड़ने पर आप अपनी प्राथमिकता समूह के अंत में जाएंगे।',
    rejoinBtn: 'कतार में फिर से जुड़ें',
    rejoinAlreadyUsed: 'इस टोकन का एक बार फिर से जुड़ने का अवसर उपयोग हो चुका है।',
    rejoinExpired: '30 मिनट की दोबारा जुड़ने की अवधि समाप्त हो गई है। कृपया नए टोकन के लिए फिर से चेक-इन करें।',
    rejoinError: 'कतार में फिर से नहीं जुड़ा जा सका।',
    rejoinSuccessToast: 'आप अपनी प्राथमिकता समूह के अंत में कतार में फिर से जुड़ गए हैं।',
    statusDoneTitle: 'परामर्श पूर्ण',
    statusDoneBody: '{doctor} के साथ आपका परामर्श समाप्त हो गया है।',
    statusCancelledTitle: 'टोकन रद्द',
    statusCancelledBody: 'यदि आप अभी भी {doctor} से मिलना चाहते हैं तो कृपया दोबारा चेक-इन करें।',
    newCheckinLink: 'नया चेक-इन',
    keepPageOpen: 'इस पेज को खुला रखें',
    etaChangedToast: 'अनुमानित समय बदलकर {eta} हुआ — {reason}',
    etaReasonDefault: 'लाइव कतार के आधार पर प्रतीक्षा समय अपडेट किया गया।',
    etaReasonPriority: 'आपके टोकन की प्राथमिकता बदली गई, जिससे अनुमान अपडेट हुआ।',
    etaReasonRejoined: 'आप अपनी प्राथमिकता समूह के अंत में फिर से जुड़ गए।',
    etaReasonAged: '45 मिनट से अधिक प्रतीक्षा के बाद आपका टोकन तत्काल में बदल दिया गया।',

    // Queue display page
    queueDisplayTitle: 'लाइव कतार',
    queueDoctorNotFound: 'अनुरोधित डॉक्टर नहीं मिले। {doctor} की कतार दिखाई जा रही है।',
    nowServing: 'अभी परामर्श में',
    beingCalled: 'बुलाया जा रहा है',
    graceRemaining: 'शेष समय',
    waitingLabel: 'प्रतीक्षा में',
    avgConsultLabel: 'औसत परामर्श',
    nextFiveTitle: 'अगले 5 टोकन',
    noWaitingTokens: 'अभी कोई टोकन प्रतीक्षा में नहीं है।',
    positionShort: '#{position}',
    tokenOnlyNote: 'केवल पढ़ने के लिए। केवल टोकन दिखाए जाते हैं।',
  },
  te: {
    // Shared
    backToHome: 'హోమ్‌కు తిరిగి వెళ్ళండి',
    languageLabel: 'భాష',
    room: 'గది',
    minUnit: 'నిమి',
    etaAbout: 'సుమారు {min}-{max} నిమి',
    estimatesRefresh: 'అంచనాలు ప్రతి 15 సెకన్లకు నవీకరించబడతాయి.',
    yourTokenBadge: 'మీ టోకెన్',
    none: 'లేవు',

    // Check-in page
    checkinTitle: 'రోగి చెక్-ఇన్',
    checkinSubtitle: 'క్యూ టోకెన్ మరియు ప్రత్యక్ష వేచి ఉండే సమయం పొందడానికి మీ వివరాలు నమోదు చేయండి.',
    selectDoctor: 'డాక్టర్‌ను ఎంచుకోండి',
    waitingCountInline: '{count} వేచి ఉన్నారు',
    currentWaitInline: '{doctor} కోసం ప్రస్తుత వేచి ఉండే సమయం: సుమారు {min}-{max} నిమి',
    aheadInQueue: 'క్యూలో {count} మంది ముందు ఉన్నారు',
    fullName: 'పూర్తి పేరు',
    fullNamePlaceholder: 'ఉదా. ఆరవ్ మెహతా',
    phoneNumber: 'ఫోన్ నంబర్',
    phonePlaceholder: 'ఉదా. 9876543210',
    getQueueToken: 'క్యూ టోకెన్ పొందండి',
    creatingToken: 'టోకెన్ రూపొందించబడుతోంది...',
    doctorNotFoundError: 'కోరిన డాక్టర్ కనుగొనబడలేదు. దయచేసి క్రింది నుండి డాక్టర్‌ను ఎంచుకోండి.',
    selectDoctorError: 'దయచేసి ఒక డాక్టర్‌ను ఎంచుకోండి.',
    createTicketError: 'టోకెన్ రూపొందించలేకపోయాము.',

    // Ticket page
    ticketNotFoundTitle: 'టోకెన్ కనుగొనబడలేదు',
    ticketNotFoundBody: 'టోకెన్ {token} కనుగొనబడలేదు. మీ లింక్‌ను తనిఖీ చేయండి లేదా మళ్ళీ చెక్-ఇన్ చేయండి.',
    patientCheckinBtn: 'రోగి చెక్-ఇన్',
    goHomeBtn: 'హోమ్‌కు వెళ్ళండి',
    yourTokenHeading: 'మీ టోకెన్',
    priorityEmergency: 'అత్యవసర ప్రాధాన్యత',
    priorityUrgent: 'తక్షణ ప్రాధాన్యత',
    priorityNormal: 'సాధారణ ప్రాధాన్యత',
    statusWaitingTitle: 'క్యూలో వేచి ఉన్నారు',
    positionInLine: 'వరుసలో స్థానం #{position}',
    youAreNext: 'తదుపరి మీ వంతు',
    agedToUrgentNote: '45 నిమిషాలకు పైగా వేచి ఉన్నందున తక్షణ ప్రాధాన్యతకు మార్చబడింది.',
    statusCalledTitle: 'మీ వంతు వచ్చింది — దయచేసి గది {room} కు వెళ్ళండి',
    statusCalledHint: 'నో-షోగా గుర్తించే ముందు మిగిలిన సమయం.',
    statusInConsultTitle: 'పరీక్ష కొనసాగుతోంది',
    statusInConsultBody: 'మీరు ప్రస్తుతం గది {room} లో {doctor} వద్ద ఉన్నారు.',
    statusNoShowTitle: 'నో-షోగా గుర్తించబడింది',
    rejoinEligibleBody: 'మీరు తదుపరి {time} లోపు ఒకసారి మళ్ళీ చేరవచ్చు. మళ్ళీ చేరితే మీ ప్రాధాన్యత గ్రూప్ చివరిలో ఉంచబడతారు.',
    rejoinBtn: 'క్యూలో మళ్ళీ చేరండి',
    rejoinAlreadyUsed: 'ఈ టోకెన్ తన ఒకసారి మళ్ళీ చేరే అవకాశాన్ని ఉపయోగించుకుంది.',
    rejoinExpired: '30 నిమిషాల మళ్ళీ చేరే గడువు ముగిసింది. కొత్త టోకెన్ కోసం దయచేసి మళ్ళీ చెక్-ఇన్ చేయండి.',
    rejoinError: 'క్యూలో మళ్ళీ చేరలేకపోయాము.',
    rejoinSuccessToast: 'మీరు మీ ప్రాధాన్యత గ్రూప్ చివరిలో క్యూలో మళ్ళీ చేరారు.',
    statusDoneTitle: 'సందర్శన పూర్తయింది',
    statusDoneBody: '{doctor} తో మీ పరీక్ష పూర్తయింది.',
    statusCancelledTitle: 'టోకెన్ రద్దు చేయబడింది',
    statusCancelledBody: 'మీరు ఇంకా {doctor} ను కలవాలంటే దయచేసి మళ్ళీ చెక్-ఇన్ చేయండి.',
    newCheckinLink: 'కొత్త చెక్-ఇన్',
    keepPageOpen: 'ఈ పేజీని తెరిచి ఉంచండి',
    etaChangedToast: 'అంచనా సమయం {eta} కు మారింది — {reason}',
    etaReasonDefault: 'ప్రత్యక్ష క్యూ ఆధారంగా వేచి ఉండే సమయం నవీకరించబడింది.',
    etaReasonPriority: 'మీ టోకెన్ ప్రాధాన్యత మారడం వల్ల అంచనా నవీకరించబడింది.',
    etaReasonRejoined: 'మీరు మీ ప్రాధాన్యత గ్రూప్ చివరిలో మళ్ళీ చేరారు.',
    etaReasonAged: '45 నిమిషాలకు పైగా వేచి ఉన్నందున మీ టోకెన్ తక్షణ ప్రాధాన్యతకు మార్చబడింది.',

    // Queue display page
    queueDisplayTitle: 'ప్రత్యక్ష క్యూ',
    queueDoctorNotFound: 'కోరిన డాక్టర్ కనుగొనబడలేదు. {doctor} క్యూ చూపబడుతోంది.',
    nowServing: 'ప్రస్తుతం పరీక్షలో',
    beingCalled: 'పిలవబడుతున్నది',
    graceRemaining: 'మిగిలిన సమయం',
    waitingLabel: 'వేచి ఉన్నారు',
    avgConsultLabel: 'సగటు సమయం',
    nextFiveTitle: 'తదుపరి 5 టోకెన్లు',
    noWaitingTokens: 'ప్రస్తుతం వేచి ఉన్న టోకెన్లు లేవు.',
    positionShort: '#{position}',
    tokenOnlyNote: 'చదవడానికి మాత్రమే. టోకెన్లు మాత్రమే చూపబడతాయి.',
  },
} as const;

export type TranslationKey = keyof typeof DICTIONARY.en;

export function translate(
  lang: Lang,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string {
  const template: string = DICTIONARY[lang][key] ?? DICTIONARY.en[key];
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, token: string) =>
    vars[token] !== undefined ? String(vars[token]) : `{${token}}`
  );
}

export function useI18n() {
  const [lang, setLangState] = useState<Lang>(() => getStoredLang());

  useEffect(() => {
    const onLocalChange = (event: Event) => {
      const detail = (event as CustomEvent<Lang>).detail;
      if (isValidLang(detail)) {
        setLangState(detail);
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === LANG_STORAGE_KEY && isValidLang(event.newValue)) {
        setLangState(event.newValue);
      }
    };
    window.addEventListener(LANG_CHANGE_EVENT, onLocalChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LANG_CHANGE_EVENT, onLocalChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const setLang = (next: Lang) => {
    setLangState(next);
    setStoredLang(next);
  };

  const t = (key: TranslationKey, vars?: Record<string, string | number>) =>
    translate(lang, key, vars);

  return { lang, setLang, t };
}
