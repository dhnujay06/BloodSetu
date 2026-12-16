export type SupportedLocale = "en" | "hi";

export const TRANSLATIONS: Record<SupportedLocale, Record<string, string>> = {
  en: {
    brandName: "BloodSetu",
    tagline: "Every Drop Connects a Life.",
    heroHeadline: "Find Blood. Connect with Donors. Save Lives.",
    heroSubheadline: "One platform connecting patients, verified blood banks and voluntary donors across India.",
    navHome: "Home",
    navFindBlood: "Find Blood",
    navFindDonors: "Find Donors",
    navBloodBanks: "Blood Banks",
    navAbout: "About Us",
    navLogin: "Login",
    navRegisterDonor: "Register as Donor",
    navEmergency: "Emergency Request",
    searchButton: "Find Available Blood",
    howItWorksTitle: "How BloodSetu Works",
    becomeDonorTitle: "Become a Voluntary Blood Donor",
    faqTitle: "Frequently Asked Questions",
    medicalDisclaimer:
      "Emergency Disclaimer: BloodSetu connects patients with licensed blood centres and consenting voluntary donors. It does not replace emergency medical care, nor does it certify donor medical eligibility or perform cross-matching.",
  },
  hi: {
    brandName: "ब्लडसेतु (BloodSetu)",
    tagline: "हर बूंद एक जीवन जोड़ती है।",
    heroHeadline: "रक्त खोजें। रक्तदाताओं से जुड़ें। जीवन बचाएं।",
    heroSubheadline: "पूरे भारत में मरीजों, सत्यापित ब्लड बैंकों और स्वैच्छिक रक्तदाताओं को जोड़ने वाला एक मंच।",
    navHome: "होम",
    navFindBlood: "रक्त खोजें",
    navFindDonors: "रक्तदाता खोजें",
    navBloodBanks: "ब्लड बैंक",
    navAbout: "हमारे बारे में",
    navLogin: "लॉगिन",
    navRegisterDonor: "रक्तदाता पंजीकरण",
    navEmergency: "आपातकालीन अनुरोध",
    searchButton: "उपलब्ध रक्त खोजें",
    howItWorksTitle: "BloodSetu कैसे काम करता है",
    becomeDonorTitle: "स्वैच्छिक रक्तदाता बनें",
    faqTitle: "अक्सर पूछे जाने वाले प्रश्न",
    medicalDisclaimer:
      "आपातकालीन अस्वीकरण: BloodSetu मरीजों को लाइसेंस प्राप्त ब्लड केंद्रों और सहमति देने वाले स्वैच्छिक रक्तदाताओं से जोड़ता है। यह आपातकालीन चिकित्सा सेवा का विकल्प नहीं है और न ही रक्तदाता की चिकित्सकीय पात्रता प्रमाणित करता है।",
  },
};
