export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export interface BloodComponentMeta {
  id: string;
  code: string;
  name: string;
  nameHi: string;
  description: string;
  shelfLifeDays: number;
}

export const STANDARD_BLOOD_COMPONENTS: BloodComponentMeta[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    code: "WHOLE_BLOOD",
    name: "Whole Blood",
    nameHi: "संपूर्ण रक्त (Whole Blood)",
    description: "Unseparated blood containing red cells, plasma, and platelets.",
    shelfLifeDays: 35,
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    code: "PRBC",
    name: "Packed Red Blood Cells (PRBC)",
    nameHi: "पैक्ड रेड ब्लड सेल्स (PRBC)",
    description: "Concentrated red cells for trauma, surgery, and severe anemia.",
    shelfLifeDays: 42,
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    code: "PLATELETS",
    name: "Platelets",
    nameHi: "प्लेटलेट्स (Platelets)",
    description: "Essential for clotting in dengue, oncology, and surgery.",
    shelfLifeDays: 5,
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    code: "FFP",
    name: "Fresh Frozen Plasma (FFP)",
    nameHi: "फ्रेश फ्रोजन प्लाज्मा (FFP)",
    description: "Used for coagulation factor deficiencies and liver disorders.",
    shelfLifeDays: 365,
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    code: "CRYOPRECIPITATE",
    name: "Cryoprecipitate",
    nameHi: "क्रायोप्रेसिपिटेट",
    description: "Concentrated fibrinogen and clotting factor VIII.",
    shelfLifeDays: 365,
  },
];

export const EMERGENCY_STATUS_FLOW = [
  "Request Created",
  "Request Sent",
  "Blood Bank Notified",
  "Donors Notified",
  "Donor Responded",
  "Blood Availability Confirmed",
  "Collection Coordinated",
  "Completed",
  "Cancelled",
  "Unfulfilled",
] as const;

export type EmergencyRequestStatus = (typeof EMERGENCY_STATUS_FLOW)[number];

export const BLOOD_GROUP_INFO: Record<
  BloodGroup,
  {
    canDonateRbcToNote: string;
    canReceiveRbcFromNote: string;
    populationNote: string;
  }
> = {
  "O-": {
    canDonateRbcToNote: "Commonly used in emergencies for red blood cells; final cross-matching by a licensed blood centre is mandatory.",
    canReceiveRbcFromNote: "Typically O- (subject to medical cross-match).",
    populationNote: "Rare in India (~1-2%); critical emergency reserve.",
  },
  "O+": {
    canDonateRbcToNote: "Commonly compatible for Rh+ red blood cell recipients after lab cross-match.",
    canReceiveRbcFromNote: "O+ or O- (subject to medical cross-match).",
    populationNote: "One of the most common groups in India (~32-35%).",
  },
  "A+": {
    canDonateRbcToNote: "A+ and AB+ (subject to lab cross-match).",
    canReceiveRbcFromNote: "A+, A-, O+, O- (subject to lab cross-match).",
    populationNote: "Common across India (~21-23%).",
  },
  "A-": {
    canDonateRbcToNote: "A+, A-, AB+, AB- (subject to lab cross-match).",
    canReceiveRbcFromNote: "A-, O- (subject to lab cross-match).",
    populationNote: "Less common Rh-negative group (~1.5%).",
  },
  "B+": {
    canDonateRbcToNote: "B+ and AB+ (subject to lab cross-match).",
    canReceiveRbcFromNote: "B+, B-, O+, O- (subject to lab cross-match).",
    populationNote: "Most prevalent group in several regions of India (~33-36%).",
  },
  "B-": {
    canDonateRbcToNote: "B+, B-, AB+, AB- (subject to lab cross-match).",
    canReceiveRbcFromNote: "B-, O- (subject to lab cross-match).",
    populationNote: "Uncommon Rh-negative group (~1.5-2%).",
  },
  "AB+": {
    canDonateRbcToNote: "AB+ for red cells; AB plasma is widely utilized after clinical screening.",
    canReceiveRbcFromNote: "Compatible with multiple ABO/Rh RBC groups only after authorized cross-match.",
    populationNote: "Moderately common (~7-9%).",
  },
  "AB-": {
    canDonateRbcToNote: "AB+, AB- for red cells (subject to lab cross-match).",
    canReceiveRbcFromNote: "AB-, A-, B-, O- (subject to lab cross-match).",
    populationNote: "Very rare blood group in India (<1%).",
  },
};
