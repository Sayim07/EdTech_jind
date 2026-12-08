// Menus and headings in English, Hindi and Bengali. Course content, questions and longer
// text stay in the language they were written in.
import { create } from 'zustand';

export const LANGUAGES = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'bn', label: 'বাংলা' },
] as const;
export type Lang = (typeof LANGUAGES)[number]['id'];

const WORDS: Record<string, [hi: string, bn: string]> = {
  Home: ['होम', 'হোম'],
  Explore: ['खोजें', 'খুঁজুন'],
  'Test series': ['टेस्ट सीरीज़', 'টেস্ট সিরিজ'],
  Courses: ['कोर्स', 'কোর্স'],
  Practice: ['अभ्यास', 'অনুশীলন'],
  'My library': ['मेरी लाइब्रेरी', 'আমার লাইব্রেরি'],
  Library: ['लाइब्रेरी', 'লাইব্রেরি'],
  Contact: ['संपर्क', 'যোগাযোগ'],
  Login: ['लॉग इन', 'লগ ইন'],
  'Sign up': ['साइन अप', 'সাইন আপ'],
  'Sign out': ['साइन आउट', 'সাইন আউট'],
  'My profile': ['मेरी प्रोफ़ाइल', 'আমার প্রোফাইল'],
  Profile: ['प्रोफ़ाइल', 'প্রোফাইল'],
  'Practice history': ['अभ्यास का इतिहास', 'অনুশীলনের ইতিহাস'],
  'Wrong answers': ['गलत उत्तर', 'ভুল উত্তর'],
  'My progress': ['मेरी प्रगति', 'আমার অগ্রগতি'],
  Classes: ['कक्षाएँ', 'ক্লাস'],
  Chat: ['चैट', 'চ্যাট'],
  'Previous-year papers': ['पिछले वर्षों के प्रश्नपत्र', 'আগের বছরের প্রশ্নপত্র'],
  Account: ['खाता', 'অ্যাকাউন্ট'],
  'Signed in as': ['इस खाते से लॉग इन', 'লগ ইন করা আছে'],
  Language: ['भाषा', 'ভাষা'],
  Appearance: ['रूप', 'চেহারা'],
  Light: ['हल्का', 'হালকা'],
  Dark: ['गहरा', 'গাঢ়'],
  'Same as device': ['डिवाइस जैसा', 'ডিভাইসের মতো'],
  Notifications: ['सूचनाएँ', 'বিজ্ঞপ্তি'],
};

const KEY = 'cimindia:lang';
const read = (): Lang => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'hi' || v === 'bn' ? v : 'en';
  } catch {
    return 'en';
  }
};

export const useLanguage = create<{ lang: Lang; setLang: (lang: Lang) => void }>()((set) => ({
  lang: read(),
  setLang: (lang) => {
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* storage can be blocked */
    }
    document.documentElement.lang = lang;
    set({ lang });
  },
}));

export const translate = (lang: Lang, text: string) => (lang === 'en' ? text : (WORDS[text]?.[lang === 'hi' ? 0 : 1] ?? text));

/** const t = useT(); t('My library') */
export function useT() {
  const lang = useLanguage((s) => s.lang);
  return (text: string) => translate(lang, text);
}
