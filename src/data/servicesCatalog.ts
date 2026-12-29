import type { CareService, ServiceCategory } from '../types/app';

export type CanonicalServiceCategory =
  | 'cleaning'
  | 'floral'
  | 'visiting'
  | 'identification'
  | 'restoration'
  | 'packages';

export interface ServiceCategoryMeta {
  id: CanonicalServiceCategory;
  code: string;
  labelEn: string;
  shortEn: string;
  labelUr: string;
  shortUr: string;
  descriptionEn: string;
}

export const SERVICE_CATEGORIES: ServiceCategoryMeta[] = [
  {
    id: 'cleaning',
    code: 'A',
    labelEn: 'Grave Cleaning & Maintenance',
    shortEn: 'Cleaning & Maintenance',
    labelUr: 'قبر کی صفائی اور دیکھ بھال',
    shortUr: 'صفائی و دیکھ بھال',
    descriptionEn: 'Routine sweeping, gentle marble washing, deep cleaning, weed clearing, and occasion upkeep.',
  },
  {
    id: 'floral',
    code: 'B',
    labelEn: 'Flowers & Respectful Arrangements',
    shortEn: 'Flowers & Arrangements',
    labelUr: 'تازہ پھول اور باادب سجاوٹ',
    shortUr: 'تازہ پھول',
    descriptionEn:
      'Flower prices may change according to seasonal availability. Flower/material cost is shown separately from the service charge.',
  },
  {
    id: 'visiting',
    code: 'C',
    labelEn: 'Visiting & Documentation',
    shortEn: 'Visiting & Documentation',
    labelUr: 'حاضری اور دستاویزی ریکارڈ',
    shortUr: 'وزٹ و ریکارڈ',
    descriptionEn: 'Scheduled caretaker visits, private before-and-after photography, video updates, and special visits.',
  },
  {
    id: 'identification',
    code: 'D',
    labelEn: 'Grave Identification & Registration Assistance',
    shortEn: 'Identification & Registration',
    labelUr: 'قبر کی شناخت اور رجسٹریشن معاونت',
    shortUr: 'شناخت و رجسٹریشن',
    descriptionEn:
      'Assistance based on available records and on-site checks. These services do not promise access to restricted cemetery records or official verification without authorization.',
  },
  {
    id: 'restoration',
    code: 'E',
    labelEn: 'Grave Restoration & Special Maintenance',
    shortEn: 'Restoration & Special Care',
    labelUr: 'مرمت اور خصوصی دیکھ بھال',
    shortUr: 'مرمت و بحالی',
    descriptionEn:
      'Repair, construction, paint, stone, nameplate and other material costs are quoted separately. Cemetery permission is obtained where required.',
  },
  {
    id: 'packages',
    code: 'F',
    labelEn: 'Subscription & Family Packages',
    shortEn: 'Packages & Family Plans',
    labelUr: 'ماہانہ، سالانہ اور فیملی پیکجز',
    shortUr: 'پیکجز',
    descriptionEn:
      'Predictable maintenance schedules and custom family plans designed to support regular, ongoing grave care.',
  },
];

export const SERVICE_CATEGORY_MAP: Record<CanonicalServiceCategory, ServiceCategoryMeta> =
  SERVICE_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<CanonicalServiceCategory, ServiceCategoryMeta>,
  );

export function normalizeServiceCategory(raw?: string | null): CanonicalServiceCategory {
  switch ((raw || '').toLowerCase()) {
    case 'cleaning':
    case 'care':
      return 'cleaning';
    case 'floral':
      return 'floral';
    case 'visiting':
    case 'media':
    case 'special':
      return 'visiting';
    case 'identification':
      return 'identification';
    case 'restoration':
      return 'restoration';
    case 'packages':
      return 'packages';
    default:
      return 'cleaning';
  }
}

export function getServiceCategoryLabel(
  category: ServiceCategory | string | undefined,
  lang: 'en' | 'ur' = 'en',
): string {
  const meta = SERVICE_CATEGORY_MAP[normalizeServiceCategory(category)];
  return lang === 'ur' ? meta.labelUr : meta.labelEn;
}

const IMG_AFTER = './src/assets/images/grave_after_care_1798215663699.jpg';
const IMG_BEFORE = './src/assets/images/grave_before_care_1798215663976.jpg';
const IMG_FLOWERS = './src/assets/images/grave_flower_offering_1798215664341.jpg';
const IMG_GARDEN = './src/assets/images/grave_care_hero_garden_1798215664089.jpg';

export const PROPOSED_CARE_SERVICES: CareService[] = [
  // ===========================================================================
  // A. Grave Cleaning & Maintenance (1–8)
  // ===========================================================================
  {
    id: 'basic_grave_cleaning',
    serviceCode: 'SRV-01',
    category: 'cleaning',
    displayOrder: 1,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Basic Grave Cleaning',
    titleUr: 'بنیادی قبر کی صفائی',
    shortEn:
      'Removal of dust, dry leaves, loose debris and other surface dirt from the grave and its immediate surroundings. Suitable for routine maintenance.',
    shortUr: 'قبر اور اس کے فوری اطراف سے گرد، خشک پتے، کچرا اور سطحی مٹی کی صفائی۔ معمول کی دیکھ بھال کے لیے موزوں۔',
    descriptionEn:
      'Removal of dust, dry leaves, loose debris and other surface dirt from the grave and its immediate surroundings. Suitable for routine maintenance.',
    descriptionUr:
      'قبر اور اس کے فوری اطراف سے گرد و غبار، خشک پتے، کھلا کچرا اور دیگر سطحی گندگی کی صفائی۔ یہ سروس معمول کی باقاعدہ دیکھ بھال کے لیے موزوں ہے۔',
    inclusionsEn: [
      'Removal of dust, dry leaves, and loose surface dirt',
      'Clearing debris from the grave and immediate surroundings',
      'Suitable for routine scheduled maintenance',
      'Timestamped caretaker arrival & completion check-in',
    ],
    inclusionsUr: [
      'گرد، خشک پتوں اور سطحی گندگی کی صفائی',
      'قبر اور فوری اطراف سے کچرا ہٹانا',
      'معمول کی دیکھ بھال کے لیے موزوں',
      'وقت کے ساتھ حاضری کی تصدیق',
    ],
    durationMinutes: 30,
    pricePkr: 1000,
    estimatedRangePkr: 'Rs. 800–1,200',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'grave_washing',
    serviceCode: 'SRV-02',
    category: 'cleaning',
    displayOrder: 2,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Grave Washing',
    titleUr: 'قبر کی دھلائی',
    shortEn:
      "Careful washing of the grave surface using appropriate cleaning materials and water, where permitted by cemetery rules and the grave's condition.",
    shortUr: 'قبرستان کے قواعد اور قبر کی حالت کے مطابق موزوں صفائی کے سامان اور پانی سے احتیاط کے ساتھ دھلائی۔',
    descriptionEn:
      "Careful washing of the grave surface using appropriate cleaning materials and water, where permitted by cemetery rules and the grave's condition.",
    descriptionUr:
      'قبرستان کے قواعد اور قبر کی ساخت کی حالت کے مطابق مناسب صفائی کے سامان اور صاف پانی کے ساتھ قبر کی سطح کی احتیاط سے دھلائی۔',
    inclusionsEn: [
      'Careful surface washing with clean water & appropriate materials',
      'Condition check prior to washing to protect stone & marble',
      'Performed strictly where permitted by cemetery rules',
      'Gentle rinse and tidy completion check-in',
    ],
    inclusionsUr: [
      'صاف پانی اور موزوں سامان کے ساتھ احتیاط سے دھلائی',
      'دھلائی سے قبل قبر کی حالت کا معائنہ',
      'قبرستان کے قواعد کے عین مطابق عملدرآمد',
      'تکمیل کی تصدیق',
    ],
    durationMinutes: 45,
    pricePkr: 1600,
    estimatedRangePkr: 'Rs. 1,200–2,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'deep_grave_cleaning',
    serviceCode: 'SRV-03',
    category: 'cleaning',
    displayOrder: 3,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Deep Grave Cleaning',
    titleUr: 'مکمل اور گہری قبر کی صفائی',
    shortEn:
      'A more thorough cleaning service involving stubborn dirt removal, careful surface treatment and cleaning of the surrounding area. Special chemicals or repairs are not included.',
    shortUr: 'ضدی مٹی کی صفائی، سطح کی احتیاط سے دیکھ بھال اور اطراف کی مکمل صفائی۔ خصوصی کیمیکل یا مرمت شامل نہیں۔',
    descriptionEn:
      'A more thorough cleaning service involving stubborn dirt removal, careful surface treatment and cleaning of the surrounding area. Special chemicals or repairs are not included.',
    descriptionUr:
      'مزید گہری صفائی کی سروس جس میں ضدی گرد و مٹی ہٹانا، قبر کی سطح کی احتیاط سے صفائی اور اطراف کے رقبے کی مکمل صفائی شامل ہے۔ خصوصی کیمیکل یا مرمت اس میں شامل نہیں ہیں۔',
    inclusionsEn: [
      'Thorough removal of stubborn dirt and built-up dust',
      'Careful non-damaging surface treatment',
      'Cleaning of the immediate surrounding area',
      'Note: Special chemicals and structural repairs are excluded',
    ],
    inclusionsUr: [
      'ضدی گندگی اور جمی ہوئی مٹی کی مکمل صفائی',
      'قبر کی سطح کی محتاط صفائی',
      'اطراف کے حصے کی صفائی',
      'نوٹ: خصوصی کیمیکل یا مرمت شامل نہیں',
    ],
    durationMinutes: 65,
    pricePkr: 2800,
    estimatedRangePkr: 'Rs. 2,000–3,500',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'grave_surface_maintenance',
    serviceCode: 'SRV-04',
    category: 'cleaning',
    displayOrder: 4,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Grave Surface Maintenance',
    titleUr: 'قبر کی سطح کی دیکھ بھال',
    shortEn:
      'Cleaning and minor upkeep of the visible grave surface, including removal of loose dirt and checking for minor surface deterioration.',
    shortUr: 'قبر کی ظاہری سطح کی صفائی، کھلی مٹی ہٹانا اور معمولی ٹوٹ پھوٹ یا خرابی کا معائنہ۔',
    descriptionEn:
      'Cleaning and minor upkeep of the visible grave surface, including removal of loose dirt and checking for minor surface deterioration.',
    descriptionUr:
      'قبر کی ظاہری سطح کی صفائی اور معمولی دیکھ بھال، جس میں کھلی مٹی ہٹانا اور سطح کی معمولی خرابی یا ٹوٹ پھوٹ کا معائنہ شامل ہے۔',
    inclusionsEn: [
      'Cleaning and minor upkeep of the visible grave surface',
      'Removal of loose dirt and settled debris',
      'Visual check for minor surface deterioration',
      'Brief condition note for the family',
    ],
    inclusionsUr: [
      'قبر کی ظاہری سطح کی صفائی اور معمولی دیکھ بھال',
      'کھلی مٹی اور گرد ہٹانا',
      'سطح کی معمولی خرابی کا معائنہ',
      'خاندان کے لیے مختصر رپورٹ',
    ],
    durationMinutes: 45,
    pricePkr: 1400,
    estimatedRangePkr: 'Rs. 1,000–1,800',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },
  {
    id: 'grave_surrounding_area_cleaning',
    serviceCode: 'SRV-05',
    category: 'cleaning',
    displayOrder: 5,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Surrounding Area Cleaning',
    titleUr: 'قبر کے اطراف کی صفائی',
    shortEn:
      'Cleaning the immediate area around the grave, removing dry leaves, litter and loose debris.',
    shortUr: 'قبر کے فوری اطراف کی صفائی، خشک پتے، کچرا اور بکھری ہوئی گندگی ہٹانا۔',
    descriptionEn:
      'Cleaning the immediate area around the grave, removing dry leaves, litter and loose debris.',
    descriptionUr:
      'قبر کے فوری اطراف کے رقبے کی صفائی، خشک پتے، کچرا اور بکھرے ہوئے ذرات ہٹانا تاکہ ماحول صاف اور پرسکون رہے۔',
    inclusionsEn: [
      'Sweeping the immediate area around the grave',
      'Removal of dry leaves, litter, and loose debris',
      'Clearing adjacent pathway access around the plot',
      'Respectful disposal of collected waste',
    ],
    inclusionsUr: [
      'قبر کے فوری اطراف کی جھاڑ پونچھ',
      'خشک پتوں، کچرے اور بکھری گندگی کا خاتمہ',
      'قریبی راستے کی صفائی',
      'کچرے کو مناسب طریقے سے ٹھکانے لگانا',
    ],
    durationMinutes: 35,
    pricePkr: 1000,
    estimatedRangePkr: 'Rs. 700–1,200',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },
  {
    id: 'weed_and_grass_removal',
    serviceCode: 'SRV-06',
    category: 'cleaning',
    displayOrder: 6,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Weed and Grass Removal',
    titleUr: 'گھاس اور جھاڑیوں کی صفائی',
    shortEn:
      'Removal of unwanted weeds and grass growing around the grave, subject to cemetery rules.',
    shortUr: 'قبرستان کے قواعد کے مطابق قبر کے گرد اگنے والی غیر ضروری گھاس اور جھاڑیوں کی صفائی۔',
    descriptionEn:
      'Removal of unwanted weeds and grass growing around the grave, subject to cemetery rules.',
    descriptionUr:
      'قبرستان کے قواعد کے مطابق قبر کے اطراف میں اگنے والی غیر ضروری جھاڑیوں اور جنگلی گھاس کی احتیاط سے صفائی۔',
    inclusionsEn: [
      'Manual removal of unwanted weeds around the grave',
      'Trimming and clearing overgrown wild grass',
      'Performed strictly in accordance with cemetery rules',
      'Neat disposal of cleared vegetation',
    ],
    inclusionsUr: [
      'قبر کے گرد غیر ضروری جھاڑیوں کی صفائی',
      'بڑھی ہوئی جنگلی گھاس کی کٹائی',
      'قبرستان کے قواعد کے مطابق عملدرآمد',
      'کٹی ہوئی گھاس کو صاف کر کے ٹھکانے لگانا',
    ],
    durationMinutes: 40,
    pricePkr: 1200,
    estimatedRangePkr: 'Rs. 800–1,500',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_BEFORE,
  },
  {
    id: 'monthly_grave_maintenance',
    serviceCode: 'SRV-07',
    category: 'cleaning',
    displayOrder: 7,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Monthly Grave Maintenance',
    titleUr: 'ماہانہ قبر کی دیکھ بھال',
    shortEn:
      'A recurring maintenance service with up to four scheduled visits per month. Each visit includes basic cleaning and a brief completion update.',
    shortUr: 'ماہانہ 4 تک مقررہ وزٹس کی مستقل سروس، جس میں ہر وزٹ پر بنیادی صفائی اور مختصر تکمیلی اپ ڈیٹ شامل ہے۔',
    descriptionEn:
      'A recurring maintenance service with up to four scheduled visits per month. Each visit includes basic cleaning and a brief completion update.',
    descriptionUr:
      'مستقل ماہانہ دیکھ بھال کی سروس جس میں ہر ماہ چار (4) تک مقررہ وزٹس شامل ہیں۔ ہر وزٹ میں بنیادی صفائی اور تکمیل کی مختصر اطلاع فراہم کی جاتی ہے۔',
    inclusionsEn: [
      'Up to four scheduled maintenance visits per month',
      'Basic grave cleaning performed on every visit',
      'Brief completion update after each visit',
      'Consistent recurring care without manual rebooking',
    ],
    inclusionsUr: [
      'ہر ماہ چار (4) تک مقررہ وزٹس',
      'ہر وزٹ پر بنیادی صفائی شامل',
      'ہر وزٹ کے بعد مختصر تکمیلی اپ ڈیٹ',
      'بغیر بار بار بکنگ کے مستقل دیکھ بھال',
    ],
    durationMinutes: 30,
    pricePkr: 3200,
    estimatedRangePkr: 'Rs. 2,500–4,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'special_occasion_cleaning',
    serviceCode: 'SRV-08',
    category: 'cleaning',
    displayOrder: 8,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Special Occasion Cleaning',
    titleUr: 'خصوصی مواقع کی صفائی',
    shortEn:
      'A dedicated cleaning visit requested for an anniversary, family remembrance date, religious occasion or other special day.',
    shortUr: 'برسی، خاندانی یادگاری دن، مذہبی موقع یا کسی خاص دن کے لیے مخصوص صفائی کا وزٹ۔',
    descriptionEn:
      'A dedicated cleaning visit requested for an anniversary, family remembrance date, religious occasion or other special day.',
    descriptionUr:
      'برسی، خاندانی یادگاری تاریخ، مذہبی موقع یا کسی بھی خاص دن کے لیے درخواست پر مخصوص صفائی کا وزٹ۔',
    inclusionsEn: [
      'Dedicated cleaning visit for your chosen special date',
      'Suitable for anniversaries, Eid, Ramadan, or remembrance days',
      'Thorough grave and immediate surroundings tidy-up',
      'Completion update sent upon finishing the visit',
    ],
    inclusionsUr: [
      'آپ کے منتخب خاص دن کے لیے علیحدہ صفائی وزٹ',
      'برسی، عید، رمضان یا یادگاری مواقع کے لیے موزوں',
      'قبر اور فوری اطراف کی مکمل صفائی',
      'تکمیل کے بعد فوری اطلاع',
    ],
    durationMinutes: 50,
    pricePkr: 2000,
    estimatedRangePkr: 'Rs. 1,500–2,500',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },

  // ===========================================================================
  // B. Flowers & Respectful Arrangements (9–12)
  // ===========================================================================
  {
    id: 'fresh_flower_placement',
    serviceCode: 'SRV-09',
    category: 'floral',
    displayOrder: 9,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Fresh Flower Placement',
    titleUr: 'تازہ پھول چڑھانا',
    shortEn:
      'Purchase and respectful placement of fresh flowers at the grave. Flower type and quantity should be confirmed before booking.',
    shortUr: 'تازہ پھولوں کی خریداری اور قبر پر باادب سجاوٹ۔ بکنگ سے قبل پھولوں کی قسم اور مقدار کی تصدیق ضروری ہے۔',
    descriptionEn:
      'Purchase and respectful placement of fresh flowers at the grave. Flower type and quantity should be confirmed before booking.',
    descriptionUr:
      'تازہ پھولوں کی خریداری اور قبر پر احترام کے ساتھ سجاوٹ۔ بکنگ کی تصدیق سے قبل پھولوں کی قسم اور مقدار طے کی جاتی ہے۔',
    inclusionsEn: [
      'Purchase and respectful placement of fresh flowers',
      'Flower type and quantity confirmed prior to booking',
      'Flower/material cost itemized separately from service charge',
      'Subject to seasonal market availability',
    ],
    inclusionsUr: [
      'تازہ پھولوں کی خریداری اور باادب سجاوٹ',
      'بکنگ سے قبل پھولوں کی قسم اور مقدار کی تصدیق',
      'پھولوں/سامان کی لاگت سروس چارج سے الگ درج',
      'موسمی دستیابی کے مطابق نرخ میں تبدیلی ممکن',
    ],
    durationMinutes: 20,
    pricePkr: 500,
    estimatedRangePkr: 'Rs. 800–1,500',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 650,
    additionalChargeLabelEn: 'Est. flower/material cost (seasonal)',
    additionalChargeLabelUr: 'پھولوں اور سامان کی تخمینی لاگت (موسم کے مطابق)',
    samplePricing: true,
    imageUrl: IMG_FLOWERS,
  },
  {
    id: 'rose_petal_arrangement',
    serviceCode: 'SRV-10',
    category: 'floral',
    displayOrder: 10,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Rose Petal Arrangement',
    titleUr: 'گلاب کی پتیوں کی سجاوٹ',
    shortEn:
      'Placement of rose petals in a simple arrangement. Pricing depends on the quantity and availability of fresh petals.',
    shortUr: 'سادہ انداز میں تازہ گلاب کی پتیوں کی سجاوٹ۔ نرخ پتیوں کی مقدار اور دستیابی پر منحصر ہیں۔',
    descriptionEn:
      'Placement of rose petals in a simple arrangement. Pricing depends on the quantity and availability of fresh petals.',
    descriptionUr:
      'قبر پر سادہ اور باوقار انداز میں گلاب کی پتیوں کی سجاوٹ۔ قیمت تازہ پتیوں کی مقدار اور دستیابی کے مطابق طے ہوتی ہے۔',
    inclusionsEn: [
      'Simple, respectful placement of fresh rose petals',
      'Quantity confirmed according to customer preference',
      'Petal/material cost shown separately from service charge',
      'Pricing depends on seasonal petal availability',
    ],
    inclusionsUr: [
      'تازہ گلاب کی پتیوں کی سادہ اور باادب سجاوٹ',
      'گاہک کی پسند کے مطابق مقدار کی تصدیق',
      'پتیوں کی لاگت سروس چارج سے الگ واضح',
      'موسمی دستیابی کے مطابق نرخ میں تبدیلی ممکن',
    ],
    durationMinutes: 20,
    pricePkr: 400,
    estimatedRangePkr: 'Rs. 700–1,200',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 550,
    additionalChargeLabelEn: 'Est. rose petals/material cost (seasonal)',
    additionalChargeLabelUr: 'گلاب کی پتیوں کی تخمینی لاگت (موسم کے مطابق)',
    samplePricing: true,
    imageUrl: IMG_FLOWERS,
  },
  {
    id: 'seasonal_flower_arrangement',
    serviceCode: 'SRV-11',
    category: 'floral',
    displayOrder: 11,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Seasonal Flower Arrangement',
    titleUr: 'موسمی پھولوں کی سجاوٹ',
    shortEn:
      'An arrangement using flowers available during the relevant season. The customer can select from the available options.',
    shortUr: 'متعلقہ موسم میں دستیاب تازہ پھولوں کی سجاوٹ، جن میں سے گاہک دستیاب آپشنز منتخب کر سکتے ہیں۔',
    descriptionEn:
      'An arrangement using flowers available during the relevant season. The customer can select from the available options.',
    descriptionUr:
      'متعلقہ موسم میں دستیاب تازہ پھولوں کا استعمال کرتے ہوئے باوقار سجاوٹ۔ گاہک دستیاب موسمی پھولوں میں سے اپنی پسند کا انتخاب کر سکتے ہیں۔',
    inclusionsEn: [
      'Selection from fresh flowers available in the current season',
      'Customer chooses preferred available seasonal options',
      'Flower/material cost itemized separately from service charge',
      'Pricing varies according to seasonal availability',
    ],
    inclusionsUr: [
      'موجودہ موسم کے دستیاب تازہ پھولوں کی سجاوٹ',
      'دستیاب موسمی آپشنز میں سے انتخاب کی سہولت',
      'پھولوں کی لاگت سروس چارج سے الگ درج',
      'موسمی دستیابی کے مطابق نرخ میں تبدیلی ممکن',
    ],
    durationMinutes: 25,
    pricePkr: 600,
    estimatedRangePkr: 'Rs. 1,200–2,000',
    currency: 'PKR',
    availabilityStatus: 'seasonal',
    additionalChargePkr: 1000,
    additionalChargeLabelEn: 'Est. seasonal flower/material cost',
    additionalChargeLabelUr: 'موسمی پھولوں اور سامان کی تخمینی لاگت',
    samplePricing: true,
    imageUrl: IMG_FLOWERS,
  },
  {
    id: 'special_occasion_flower_arrangement',
    serviceCode: 'SRV-12',
    category: 'floral',
    displayOrder: 12,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Special Occasion Flower Arrangement',
    titleUr: 'خصوصی مواقع کے لیے پھولوں کی سجاوٹ',
    shortEn:
      'A more elaborate arrangement for a requested occasion, with the flower selection and estimated budget approved by the customer before purchase.',
    shortUr: 'کسی خاص موقع کے لیے تفصیلی سجاوٹ، جس کے پھول اور تخمینی بجٹ خریداری سے قبل گاہک سے منظور کرائے جاتے ہیں۔',
    descriptionEn:
      'A more elaborate arrangement for a requested occasion, with the flower selection and estimated budget approved by the customer before purchase.',
    descriptionUr:
      'درخواست کردہ خاص موقع کے لیے تفصیلی اور باوقار پھولوں کی سجاوٹ، جس میں پھولوں کا انتخاب اور تخمینی بجٹ خریداری سے قبل گاہک سے منظور کرایا جاتا ہے۔',
    inclusionsEn: [
      'Elaborate floral arrangement tailored to the requested occasion',
      'Flower selection and estimated budget approved before purchase',
      'Flower/material cost shown separately from service charge',
      'Subject to seasonal flower availability and pricing',
    ],
    inclusionsUr: [
      'مخصوص موقع کے لیے تفصیلی پھولوں کی سجاوٹ',
      'خریداری سے قبل پھولوں اور تخمینی بجٹ کی منظوری',
      'پھولوں/سامان کی لاگت سروس چارج سے الگ واضح',
      'موسمی دستیابی کے مطابق نرخ میں تبدیلی ممکن',
    ],
    durationMinutes: 35,
    pricePkr: 1000,
    estimatedRangePkr: 'Rs. 2,000–4,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 2000,
    additionalChargeLabelEn: 'Est. occasion flower/material cost (pre-approved)',
    additionalChargeLabelUr: 'خصوصی پھولوں کی تخمینی لاگت (پیشگی منظور شدہ)',
    samplePricing: true,
    imageUrl: IMG_FLOWERS,
  },

  // ===========================================================================
  // C. Visiting & Documentation (13–17)
  // ===========================================================================
  {
    id: 'scheduled_grave_visit',
    serviceCode: 'SRV-13',
    category: 'visiting',
    displayOrder: 13,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Scheduled Grave Visit',
    titleUr: 'شیڈول کے مطابق قبر پر حاضری',
    shortEn:
      'A caretaker visits the registered grave during an available session. The service includes a visit confirmation and basic attendance record.',
    shortUr: 'دستیاب سیشن کے دوران کیئرٹیکر کی رجسٹرڈ قبر پر حاضری، وزٹ کی تصدیق اور بنیادی حاضری کا ریکارڈ۔',
    descriptionEn:
      'A caretaker visits the registered grave during an available session. The service includes a visit confirmation and basic attendance record.',
    descriptionUr:
      'ایک کیئرٹیکر دستیاب وزٹنگ سیشن کے دوران رجسٹرڈ قبر پر حاضری دیتا ہے۔ اس سروس میں وزٹ کی تصدیق اور بنیادی حاضری کا ریکارڈ شامل ہے۔',
    inclusionsEn: [
      'Caretaker visit to the registered grave during an available session',
      'Visit confirmation logged in your account',
      'Basic attendance record for the completed visit',
      'Respectful on-site check during published session hours',
    ],
    inclusionsUr: [
      'دستیاب سیشن کے دوران رجسٹرڈ قبر پر کیئرٹیکر کی حاضری',
      'آپ کے اکاؤنٹ میں وزٹ کی تصدیق کا اندراج',
      'مکمل ہونے والے وزٹ کا بنیادی حاضری ریکارڈ',
      'مقررہ سیشن کے اوقات میں باوقار معائنہ',
    ],
    durationMinutes: 30,
    pricePkr: 850,
    estimatedRangePkr: 'Rs. 700–1,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },
  {
    id: 'before_after_photo',
    serviceCode: 'SRV-14',
    category: 'visiting',
    displayOrder: 14,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Before-and-After Photography',
    titleUr: 'پہلے اور بعد کی فوٹوگرافی',
    shortEn:
      'Photographs are taken before and after the requested work to demonstrate the condition of the grave and the completed service.',
    shortUr: 'مطلوبہ کام سے پہلے اور بعد کی تصاویر تاکہ قبر کی حالت اور مکمل شدہ سروس واضح ہو سکے۔',
    descriptionEn:
      'Photographs are taken before and after the requested work to demonstrate the condition of the grave and the completed service.',
    descriptionUr:
      'مطلوبہ کام سے پہلے اور بعد میں تصاویر لی جاتی ہیں تاکہ قبر کی اصل حالت اور مکمل ہونے والی سروس کی واضح صورتحال دکھائی جا سکے۔',
    inclusionsEn: [
      'Photographs taken before requested work begins',
      'Photographs taken after service completion',
      'Visual record showing grave condition and completed work',
      'Private customer-only gallery access in your account',
    ],
    inclusionsUr: [
      'مطلوبہ کام شروع ہونے سے پہلے کی تصاویر',
      'سروس مکمل ہونے کے بعد کی تصاویر',
      'قبر کی حالت اور مکمل کام کا واضح تصویری ریکارڈ',
      'آپ کے اکاؤنٹ میں نجی گیلری تک محفوظ رسائی',
    ],
    durationMinutes: 15,
    pricePkr: 400,
    estimatedRangePkr: 'Rs. 300–500',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_BEFORE,
  },
  {
    id: 'video_recording',
    serviceCode: 'SRV-15',
    category: 'visiting',
    displayOrder: 15,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Video Recording of Visit',
    titleUr: 'وزٹ کی ویڈیو ریکارڈنگ',
    shortEn:
      "A short video recording showing the grave and completed work. The video is uploaded to the customer's private account.",
    shortUr: 'قبر اور مکمل کام کی مختصر ویڈیو ریکارڈنگ، جو گاہک کے نجی اکاؤنٹ میں اپ لوڈ کی جاتی ہے۔',
    descriptionEn:
      "A short video recording showing the grave and completed work. The video is uploaded to the customer's private account.",
    descriptionUr:
      'قبر اور مکمل ہونے والے کام کو دکھانے والی ایک مختصر ویڈیو ریکارڈنگ، جو صرف گاہک کے نجی اکاؤنٹ میں محفوظ طریقے سے اپ لوڈ کی جاتی ہے۔',
    inclusionsEn: [
      'Short video recording showing the grave and completed work',
      "Uploaded directly to the customer's private account",
      'Respectful, clear framing of the grave and surroundings',
      'Timestamped visit confirmation record',
    ],
    inclusionsUr: [
      'قبر اور مکمل شدہ کام کی مختصر ویڈیو ریکارڈنگ',
      'گاہک کے نجی اکاؤنٹ میں براہِ راست محفوظ اپ لوڈ',
      'قبر اور اطراف کی باوقار اور واضح عکس بندی',
      'تاریخ اور وقت کے ساتھ وزٹ کی تصدیق',
    ],
    durationMinutes: 20,
    pricePkr: 650,
    estimatedRangePkr: 'Rs. 500–800',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },
  {
    id: 'complete_visit_documentation',
    serviceCode: 'SRV-16',
    category: 'visiting',
    displayOrder: 16,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Complete Visit Documentation',
    titleUr: 'مکمل وزٹ دستاویزی پیکج',
    shortEn:
      'A combined documentation service including photographs, a short video, visit date, completion status and a written service report.',
    shortUr: 'تصاویر، مختصر ویڈیو، وزٹ کی تاریخ، تکمیل کی صورتحال اور تحریری سروس رپورٹ پر مشتمل مکمل دستاویزی سروس۔',
    descriptionEn:
      'A combined documentation service including photographs, a short video, visit date, completion status and a written service report.',
    descriptionUr:
      'ایک جامع دستاویزی سروس جس میں تصاویر، مختصر ویڈیو، وزٹ کی تاریخ، کام کی تکمیل کی صورتحال اور ایک تحریری سروس رپورٹ شامل ہے۔',
    inclusionsEn: [
      'Before-and-after photographs of the grave',
      'Short video recording uploaded to your private account',
      'Recorded visit date and completion status',
      'Written service report saved in your booking history',
    ],
    inclusionsUr: [
      'قبر کی قبل اور بعد کی تصاویر',
      'آپ کے نجی اکاؤنٹ میں مختصر ویڈیو ریکارڈنگ',
      'وزٹ کی تاریخ اور تکمیل کی صورتحال کا اندراج',
      'بکنگ ہسٹری میں محفوظ تحریری سروس رپورٹ',
    ],
    durationMinutes: 30,
    pricePkr: 1250,
    estimatedRangePkr: 'Rs. 1,000–1,500',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'special_visit_request',
    serviceCode: 'SRV-17',
    category: 'visiting',
    displayOrder: 17,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Special Visit on Customer Request',
    titleUr: 'کسٹمر کی فرمائش پر خصوصی وزٹ',
    shortEn:
      'A visit requested outside the regular published visiting sessions, subject to caretaker availability and cemetery access permission.',
    shortUr: 'معمول کے شائع شدہ وزٹنگ سیشنز کے علاوہ خصوصی وزٹ، جو کیئرٹیکر کی دستیابی اور قبرستان تک رسائی کی اجازت سے مشروط ہے۔',
    descriptionEn:
      'A visit requested outside the regular published visiting sessions, subject to caretaker availability and cemetery access permission.',
    descriptionUr:
      'معمول کے شائع شدہ وزٹنگ سیشنز کے علاوہ گاہک کی درخواست پر خصوصی وزٹ، جو کیئرٹیکر کی دستیابی اور قبرستان میں داخلے کی اجازت سے مشروط ہے۔',
    inclusionsEn: [
      'Visit arranged outside regular published visiting sessions',
      'Subject to caretaker availability on the requested date',
      'Subject to cemetery access permission and hours',
      'Visit confirmation and attendance update in your account',
    ],
    inclusionsUr: [
      'معمول کے وزٹنگ سیشنز کے علاوہ خصوصی حاضری کا انتظام',
      'مطلوبہ تاریخ پر کیئرٹیکر کی دستیابی سے مشروط',
      'قبرستان تک رسائی کی اجازت اور اوقات سے مشروط',
      'آپ کے اکاؤنٹ میں وزٹ کی تصدیق اور حاضری کی اطلاع',
    ],
    durationMinutes: 45,
    pricePkr: 1500,
    estimatedRangePkr: 'Rs. 1,000–2,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },

  // ===========================================================================
  // D. Grave Identification & Registration Assistance (18–21)
  // ===========================================================================
  {
    id: 'grave_location_verification',
    serviceCode: 'SRV-18',
    category: 'identification',
    displayOrder: 18,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Grave Location Verification',
    titleUr: 'قبر کے مقام کی تصدیق',
    shortEn:
      'A caretaker checks the supplied cemetery location, block, section and grave number to help establish whether the grave can be located.',
    shortUr: 'کیئرٹیکر فراہم کردہ قبرستان، بلاک، سیکشن اور قبر نمبر کی جانچ کرتا ہے تاکہ قبر کے مقام کا تعین ہو سکے۔',
    descriptionEn:
      'A caretaker checks the supplied cemetery location, block, section and grave number to help establish whether the grave can be located.',
    descriptionUr:
      'ایک کیئرٹیکر فراہم کردہ قبرستان کے مقام، بلاک، سیکشن اور قبر نمبر کی موقع پر جانچ کرتا ہے تاکہ یہ معلوم کیا جا سکے کہ قبر کی نشاندہی ممکن ہے یا نہیں۔',
    inclusionsEn: [
      'On-site check of supplied cemetery location, block, section and grave number',
      'Assessment of whether the grave can be located from supplied details',
      'Reference notes recorded for your registration file',
      'Based on accessible site areas; does not guarantee restricted record access',
    ],
    inclusionsUr: [
      'فراہم کردہ قبرستان، بلاک، سیکشن اور قبر نمبر کی موقع پر جانچ',
      'فراہم کردہ تفصیلات سے قبر کی نشاندہی کے امکان کا جائزہ',
      'آپ کی رجسٹریشن فائل کے لیے حوالہ جاتی نوٹس کا اندراج',
      'صرف دستیاب رسائی پر مبنی؛ محدود ریکارڈ تک رسائی کی ضمانت نہیں',
    ],
    durationMinutes: 45,
    pricePkr: 1500,
    estimatedRangePkr: 'Rs. 1,000–2,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_BEFORE,
  },
  {
    id: 'grave_identification_assistance',
    serviceCode: 'SRV-19',
    category: 'identification',
    displayOrder: 19,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Grave Identification Assistance',
    titleUr: 'قبر کی تلاش اور شناخت میں معاونت',
    shortEn:
      "Assistance in identifying a grave using information provided by the family, such as the deceased person's name, burial date, cemetery and available records.",
    shortUr: 'خاندان کی فراہم کردہ معلومات جیسے مرحوم کا نام، تاریخِ تدفین، قبرستان اور دستیاب ریکارڈ کی مدد سے قبر کی شناخت میں معاونت۔',
    descriptionEn:
      "Assistance in identifying a grave using information provided by the family, such as the deceased person's name, burial date, cemetery and available records.",
    descriptionUr:
      'اہلِ خانہ کی فراہم کردہ معلومات مثلاً مرحوم کا نام، تاریخِ تدفین، قبرستان اور دستیاب ریکارڈ کی مدد سے قبر کی شناخت میں معاونت۔',
    inclusionsEn: [
      'Field search using family-provided name, burial date and cemetery details',
      'Review of available records where accessible without special authorization',
      'Reference photographs shared with the family for confirmation',
      'Does not promise access to restricted cemetery records or official verification',
    ],
    inclusionsUr: [
      'فراہم کردہ نام، تاریخِ تدفین اور قبرستان کی تفصیلات سے موقع پر تلاش',
      'دستیاب اور قابلِ رسائی ریکارڈ کا جائزہ',
      'اہلِ خانہ کی تصدیق کے لیے حوالہ جاتی تصاویر کی فراہمی',
      'محدود قبرستان ریکارڈ تک رسائی یا سرکاری تصدیق کی ضمانت شامل نہیں',
    ],
    durationMinutes: 60,
    pricePkr: 1800,
    estimatedRangePkr: 'Rs. 1,000–2,500',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_BEFORE,
  },
  {
    id: 'grave_certificate_verification_assistance',
    serviceCode: 'SRV-20',
    category: 'identification',
    displayOrder: 20,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Grave Certificate Verification Assistance',
    titleUr: 'قبر سرٹیفکیٹ کی تصدیق میں معاونت',
    shortEn:
      'Review of customer-submitted documentation for registration purposes and assistance with checking available cemetery records. This does not constitute official certification or guarantee that a cemetery authority will confirm the document.',
    shortUr: 'رجسٹریشن کے لیے فراہم کردہ دستاویزات کا جائزہ اور دستیاب قبرستان ریکارڈ کی جانچ میں معاونت۔ یہ سرکاری تصدیق یا قبرستان انتظامیہ کی لازمی توثیق کی ضمانت نہیں ہے۔',
    descriptionEn:
      'Review of customer-submitted documentation for registration purposes and assistance with checking available cemetery records. This does not constitute official certification or guarantee that a cemetery authority will confirm the document.',
    descriptionUr:
      'رجسٹریشن کے مقاصد کے لیے گاہک کی جمع کردہ دستاویزات کا جائزہ اور دستیاب قبرستان ریکارڈ کی جانچ میں معاونت۔ یہ عمل سرکاری تصدیق شمار نہیں ہوتا اور نہ ہی اس بات کی ضمانت دیتا ہے کہ قبرستان انتظامیہ دستاویز کی توثیق کرے گی۔',
    inclusionsEn: [
      'Review of customer-submitted documentation for registration purposes',
      'Assistance with checking available cemetery records where accessible',
      'Clear status update logged in your Grave Care account',
      'Not official certification; no guarantee of cemetery authority confirmation',
    ],
    inclusionsUr: [
      'رجسٹریشن کے لیے گاہک کی فراہم کردہ دستاویزات کا جائزہ',
      'دستیاب اور قابلِ رسائی قبرستان ریکارڈ کی جانچ میں معاونت',
      'آپ کے اکاؤنٹ میں واضح اسٹیٹس اپ ڈیٹ کا اندراج',
      'یہ سرکاری تصدیق نہیں اور قبرستان انتظامیہ کی توثیق کی ضمانت نہیں',
    ],
    durationMinutes: 45,
    pricePkr: 750,
    estimatedRangePkr: 'Rs. 500–1,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },
  {
    id: 'cemetery_information_collection',
    serviceCode: 'SRV-21',
    category: 'identification',
    displayOrder: 21,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Cemetery Information Collection',
    titleUr: 'قبرستان کی معلومات جمع کرنا',
    shortEn:
      'Collection of available cemetery information, such as location, section details, contact information and access requirements.',
    shortUr: 'قبرستان کے بارے میں دستیاب معلومات جیسے مقام، سیکشن کی تفصیلات، رابطہ معلومات اور رسائی کے تقاضے جمع کرنا۔',
    descriptionEn:
      'Collection of available cemetery information, such as location, section details, contact information and access requirements.',
    descriptionUr:
      'قبرستان کے بارے میں دستیاب معلومات جمع کرنا، جن میں مقام، سیکشن کی تفصیلات، رابطہ معلومات اور رسائی کے تقاضے شامل ہیں۔',
    inclusionsEn: [
      'Collection of available cemetery location and section details',
      'Available contact information and general visiting hours',
      'Summary of publicly stated access requirements',
      'Limited to available information; does not include restricted records',
    ],
    inclusionsUr: [
      'قبرستان کے مقام اور سیکشن کی دستیاب تفصیلات کا اندراج',
      'دستیاب رابطہ معلومات اور عمومی اوقاتِ حاضری',
      'رسائی کے عمومی تقاضوں کا تحریری خلاصہ',
      'صرف دستیاب معلومات تک محدود؛ محدود ریکارڈ شامل نہیں',
    ],
    durationMinutes: 40,
    pricePkr: 1150,
    estimatedRangePkr: 'Rs. 800–1,500',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },

  // ===========================================================================
  // E. Grave Restoration & Special Maintenance (22–26)
  // ===========================================================================
  {
    id: 'minor_grave_surface_repair',
    serviceCode: 'SRV-22',
    category: 'restoration',
    displayOrder: 22,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Minor Grave Surface Repair',
    titleUr: 'قبر کی سطح کی معمولی مرمت',
    shortEn:
      'Minor repair work for small cracks, loose surface material or minor visible damage. Final pricing requires inspection and customer approval.',
    shortUr: 'چھوٹی دراڑوں، ڈھیلے سطحی مواد یا معمولی ظاہری نقصان کی مرمت۔ حتمی قیمت معائنے اور گاہک کی منظوری سے مشروط ہے۔',
    descriptionEn:
      'Minor repair work for small cracks, loose surface material or minor visible damage. Final pricing requires inspection and customer approval.',
    descriptionUr:
      'چھوٹی دراڑوں، ڈھیلے سطحی مواد یا معمولی ظاہری نقصان کی احتیاط سے مرمت۔ حتمی قیمت موقع کے معائنے اور گاہک کی منظوری کے بعد طے کی جاتی ہے۔',
    inclusionsEn: [
      'Minor repair of small cracks, loose surface material or visible damage',
      'On-site inspection and customer approval required before final pricing',
      'Repair, construction, paint and stone material costs quoted separately',
      'Cemetery permission obtained where required',
    ],
    inclusionsUr: [
      'چھوٹی دراڑوں، ڈھیلے مواد یا معمولی ظاہری نقصان کی مرمت',
      'حتمی قیمت سے قبل معائنہ اور گاہک کی منظوری لازمی',
      'مرمت، رنگ اور پتھر کے سامان کی لاگت علیحدہ کوٹیشن میں',
      'جہاں ضروری ہو وہاں قبرستان انتظامیہ کی اجازت',
    ],
    durationMinutes: 90,
    pricePkr: 3500,
    estimatedRangePkr: 'Rs. 2,500–5,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'grave_border_cleaning_maintenance',
    serviceCode: 'SRV-23',
    category: 'restoration',
    displayOrder: 23,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Grave Border Cleaning and Maintenance',
    titleUr: 'قبر کے بارڈر کی صفائی اور دیکھ بھال',
    shortEn:
      'Cleaning and minor maintenance of the visible grave border, including removal of accumulated dirt and debris.',
    shortUr: 'قبر کے ظاہری بارڈر کی صفائی اور معمولی دیکھ بھال، بشمول جمع شدہ مٹی اور کچرے کی صفائی۔',
    descriptionEn:
      'Cleaning and minor maintenance of the visible grave border, including removal of accumulated dirt and debris.',
    descriptionUr:
      'قبر کے نظر آنے والے بارڈر کی صفائی اور معمولی دیکھ بھال، جس میں جمع شدہ مٹی، گرد اور کچرے کی صفائی شامل ہے۔',
    inclusionsEn: [
      'Cleaning of the visible grave border',
      'Removal of accumulated dirt and debris along the border',
      'Minor upkeep where grave condition and cemetery rules permit',
      'Any stone, paint or repair materials quoted separately',
    ],
    inclusionsUr: [
      'قبر کے ظاہری بارڈر کی مکمل صفائی',
      'جمع شدہ مٹی اور کچرے کا خاتمہ',
      'قبر کی حالت اور قبرستان کے قواعد کے مطابق معمولی دیکھ بھال',
      'کسی بھی پتھر، پینٹ یا مرمتی سامان کا علیحدہ کوٹیشن',
    ],
    durationMinutes: 60,
    pricePkr: 2200,
    estimatedRangePkr: 'Rs. 1,500–3,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'nameplate_cleaning',
    serviceCode: 'SRV-24',
    category: 'restoration',
    displayOrder: 24,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Nameplate Cleaning',
    titleUr: 'کتبے کی صفائی',
    shortEn:
      'Careful cleaning of the existing grave nameplate without damaging its lettering or material.',
    shortUr: 'موجودہ کتبے کی احتیاط سے صفائی، اس کے حروف یا مادے کو نقصان پہنچائے بغیر۔',
    descriptionEn:
      'Careful cleaning of the existing grave nameplate without damaging its lettering or material.',
    descriptionUr:
      'قبر کے موجودہ کتبے کی نہایت احتیاط سے صفائی تاکہ اس کے کندہ حروف یا اصل پتھر کو کوئی نقصان نہ پہنچے۔',
    inclusionsEn: [
      'Gentle cleaning of the existing grave nameplate',
      'Non-abrasive handling to protect lettering and stone material',
      'Removal of surface dust and light residue',
      'Any repainting or restoration materials quoted separately',
    ],
    inclusionsUr: [
      'موجودہ قبر کے کتبے کی نرم اور محفوظ صفائی',
      'حروف اور پتھر کے تحفظ کے لیے غیر مضر طریقہ کار',
      'سطحی گرد اور ہلکے داغوں کی صفائی',
      'کسی بھی رنگ یا مرمتی سامان کا علیحدہ کوٹیشن',
    ],
    durationMinutes: 25,
    pricePkr: 750,
    estimatedRangePkr: 'Rs. 500–1,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'nameplate_replacement_assistance',
    serviceCode: 'SRV-25',
    category: 'restoration',
    displayOrder: 25,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Nameplate Replacement Assistance',
    titleUr: 'کتبے کی تبدیلی میں معاونت',
    shortEn:
      'Assistance with arranging a replacement nameplate, including design, material selection and installation where cemetery rules permit.',
    shortUr: 'نئے کتبے کے انتظام میں معاونت، بشمول ڈیزائن، میٹیریل کا انتخاب اور قبرستان کے قواعد کے مطابق تنصیب۔',
    descriptionEn:
      'Assistance with arranging a replacement nameplate, including design, material selection and installation where cemetery rules permit.',
    descriptionUr:
      'متبادل کتبے کے انتظام میں مکمل معاونت، جس میں ڈیزائن، میٹیریل کا انتخاب اور قبرستان کے قواعد کی اجازت کے مطابق تنصیب شامل ہے۔',
    inclusionsEn: [
      'Assistance with replacement nameplate design and material selection',
      'Installation coordination where cemetery rules permit',
      'Nameplate, stone and installation materials quoted separately before work',
      'Cemetery permission obtained where required',
    ],
    inclusionsUr: [
      'نئے کتبے کے ڈیزائن اور میٹیریل کے انتخاب میں معاونت',
      'قبرستان کے قواعد کی اجازت کے مطابق تنصیب کا انتظام',
      'کتبے، پتھر اور تنصیب کے سامان کا کام سے قبل علیحدہ کوٹیشن',
      'جہاں ضروری ہو وہاں قبرستان انتظامیہ کی اجازت',
    ],
    durationMinutes: 90,
    pricePkr: 3500,
    estimatedRangePkr: 'Rs. 2,000–5,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'grave_surrounding_improvement',
    serviceCode: 'SRV-26',
    category: 'restoration',
    displayOrder: 26,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Grave Surrounding Improvement',
    titleUr: 'قبر کے اطراف کی بہتری',
    shortEn:
      'Minor improvements to the immediate grave surroundings, such as cleaning, arranging permitted materials and improving the overall appearance.',
    shortUr: 'قبر کے قریبی اطراف میں معمولی بہتری، جیسے صفائی، مجاز مواد کی ترتیب اور مجموعی ظاہری شکل کی بہتری۔',
    descriptionEn:
      'Minor improvements to the immediate grave surroundings, such as cleaning, arranging permitted materials and improving the overall appearance.',
    descriptionUr:
      'قبر کے قریبی اطراف میں معمولی بہتری، مثلاً صفائی، قبرستان کی طرف سے مجاز مواد کی ترتیب اور مجموعی ظاہری منظر کو بہتر بنانا۔',
    inclusionsEn: [
      'Cleaning and tidying of the immediate grave surroundings',
      'Arranging cemetery-permitted materials to improve appearance',
      'Stone, soil, paint and other material costs quoted separately',
      'Cemetery permission obtained where required',
    ],
    inclusionsUr: [
      'قبر کے قریبی اطراف کی صفائی اور ترتیب',
      'مجموعی ظاہری بہتری کے لیے مجاز مواد کا انتظام',
      'پتھر، مٹی، پینٹ اور دیگر سامان کی لاگت علیحدہ کوٹیشن میں',
      'جہاں ضروری ہو وہاں قبرستان انتظامیہ کی اجازت',
    ],
    durationMinutes: 75,
    pricePkr: 4000,
    estimatedRangePkr: 'Rs. 2,500–6,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },

  // ===========================================================================
  // F. Subscription & Family Packages (27–31)
  // ===========================================================================
  {
    id: 'monthly_maintenance_package',
    serviceCode: 'SRV-27',
    category: 'packages',
    displayOrder: 27,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Monthly Maintenance Package',
    titleUr: 'ماہانہ دیکھ بھال پیکج',
    shortEn:
      'Up to four scheduled visits per month with basic grave cleaning, before-and-after photographs, and a monthly activity report.',
    shortUr: 'ماہانہ چار مقررہ وزٹس تک، ہر وزٹ پر بنیادی صفائی، قبل و بعد کی تصاویر اور ماہانہ سرگرمی کی رپورٹ۔',
    descriptionEn:
      'Predictable monthly maintenance schedule including up to four scheduled visits, basic grave cleaning at each visit, before-and-after photographs, and a monthly activity report.',
    descriptionUr:
      'باقاعدہ ماہانہ دیکھ بھال کا پیکج جس میں چار مقررہ وزٹس تک، ہر وزٹ پر بنیادی صفائی، قبل و بعد کی تصاویر اور ماہانہ سرگرمی کی رپورٹ شامل ہے۔',
    inclusionsEn: [
      'Up to four scheduled visits',
      'Basic grave cleaning at each visit',
      'Before-and-after photographs',
      'Monthly activity report',
    ],
    inclusionsUr: [
      'ماہانہ چار مقررہ وزٹس تک',
      'ہر وزٹ پر قبر کی بنیادی صفائی',
      'پہلے اور بعد کی تصاویر',
      'ماہانہ سرگرمی کی رپورٹ',
    ],
    durationMinutes: 40,
    pricePkr: 3500,
    estimatedRangePkr: 'Rs. 2,500–4,000/month',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_FLOWERS,
  },
  {
    id: 'quarterly_maintenance_package',
    serviceCode: 'SRV-28',
    category: 'packages',
    displayOrder: 28,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Quarterly Maintenance Package',
    titleUr: 'سہ ماہی دیکھ بھال پیکج',
    shortEn:
      'Up to twelve scheduled visits over three months with basic cleaning, maintenance, photo updates, and a quarterly service summary.',
    shortUr: 'تین ماہ میں بارہ مقررہ وزٹس تک، بنیادی صفائی و دیکھ بھال، تصویری اپ ڈیٹس اور سہ ماہی خلاصہ۔',
    descriptionEn:
      'Three-month maintenance plan covering up to twelve scheduled visits over three months, basic cleaning and maintenance, photo updates, and a quarterly service summary.',
    descriptionUr:
      'تین ماہ کا باقاعدہ دیکھ بھال پیکج جس میں بارہ مقررہ وزٹس تک، بنیادی صفائی و دیکھ بھال، تصویری اپ ڈیٹس اور سہ ماہی سروس خلاصہ شامل ہے۔',
    inclusionsEn: [
      'Up to twelve scheduled visits over three months',
      'Basic cleaning and maintenance',
      'Photo updates',
      'Quarterly service summary',
    ],
    inclusionsUr: [
      'تین ماہ میں بارہ مقررہ وزٹس تک',
      'بنیادی صفائی اور دیکھ بھال',
      'باقاعدہ تصویری اپ ڈیٹس',
      'سہ ماہی سروس خلاصہ',
    ],
    durationMinutes: 40,
    pricePkr: 8500,
    estimatedRangePkr: 'Rs. 7,000–10,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_AFTER,
  },
  {
    id: 'six_month_maintenance_package',
    serviceCode: 'SRV-29',
    category: 'packages',
    displayOrder: 29,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Six-Month Maintenance Package',
    titleUr: 'ششماہی دیکھ بھال پیکج',
    shortEn:
      'Up to twenty-four scheduled visits with regular cleaning and maintenance, photo documentation, and a six-month activity report.',
    shortUr: 'چھ ماہ میں چوبیس مقررہ وزٹس تک، باقاعدہ صفائی و دیکھ بھال، تصویری دستاویزات اور ششماہی رپورٹ۔',
    descriptionEn:
      'Six-month maintenance plan including up to twenty-four scheduled visits, regular cleaning and maintenance, photo documentation, and a six-month activity report.',
    descriptionUr:
      'چھ ماہ کا دیکھ بھال پیکج جس میں چوبیس مقررہ وزٹس تک، باقاعدہ صفائی و دیکھ بھال، تصویری ریکارڈ اور ششماہی سرگرمی کی رپورٹ شامل ہے۔',
    inclusionsEn: [
      'Up to twenty-four scheduled visits',
      'Regular cleaning and maintenance',
      'Photo documentation',
      'Six-month activity report',
    ],
    inclusionsUr: [
      'چوبیس مقررہ وزٹس تک',
      'باقاعدہ صفائی اور دیکھ بھال',
      'مکمل تصویری دستاویزات',
      'ششماہی سرگرمی کی رپورٹ',
    ],
    durationMinutes: 40,
    pricePkr: 15500,
    estimatedRangePkr: 'Rs. 13,000–18,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },
  {
    id: 'annual_grave_care_package',
    serviceCode: 'SRV-30',
    category: 'packages',
    displayOrder: 30,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Annual Grave Care Package',
    titleUr: 'سالانہ قبر کی دیکھ بھال پیکج',
    shortEn:
      'Up to forty-eight scheduled visits per year with regular cleaning, before-and-after photographs, periodic reports, and priority session access.',
    shortUr: 'سالانہ اڑتالیس مقررہ وزٹس تک، باقاعدہ صفائی، قبل و بعد کی تصاویر، وقتاً فوقتاً رپورٹس اور سیشنز میں ترجیحی رسائی۔',
    descriptionEn:
      'Full-year maintenance plan with up to forty-eight scheduled visits, regular grave cleaning, before-and-after photographs, periodic maintenance reports, and priority access to available visiting sessions.',
    descriptionUr:
      'پورے سال کا جامع دیکھ بھال پیکج جس میں اڑتالیس مقررہ وزٹس تک، باقاعدہ صفائی، قبل و بعد کی تصاویر، وقتاً فوقتاً رپورٹس اور دستیاب وزٹنگ سیشنز تک ترجیحی رسائی شامل ہے۔',
    inclusionsEn: [
      'Up to forty-eight scheduled visits',
      'Regular grave cleaning',
      'Before-and-after photographs',
      'Periodic maintenance reports',
      'Priority access to available visiting sessions',
    ],
    inclusionsUr: [
      'سالانہ اڑتالیس مقررہ وزٹس تک',
      'قبر کی باقاعدہ صفائی',
      'پہلے اور بعد کی تصاویر',
      'وقتاً فوقتاً دیکھ بھال کی رپورٹس',
      'دستیاب وزٹنگ سیشنز تک ترجیحی رسائی',
    ],
    durationMinutes: 40,
    pricePkr: 30000,
    estimatedRangePkr: 'Rs. 24,000–36,000',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_GARDEN,
  },
  {
    id: 'multiple_graves_family_package',
    serviceCode: 'SRV-31',
    category: 'packages',
    displayOrder: 31,
    publishStatus: 'published',
    version: 1,
    titleEn: 'Multiple Graves Family Package',
    titleUr: 'متعدد قبروں کا فیملی پیکج',
    shortEn:
      'A customized package for customers managing two or more graves, potentially at the same cemetery or nearby locations. The price depends on the number of graves, visit frequency and travel requirements.',
    shortUr: 'دو یا زیادہ قبروں کی دیکھ بھال کے لیے کسٹمائزڈ فیملی پیکج۔ قیمت قبروں کی تعداد، وزٹ کی تعداد اور سفری ضروریات پر منحصر ہے۔',
    descriptionEn:
      'A customized package for customers managing two or more graves, potentially at the same cemetery or nearby locations. The price depends on the number of graves, visit frequency and travel requirements.',
    descriptionUr:
      'ان گاہکوں کے لیے مخصوص پیکج جو ایک ہی قبرستان یا قریبی مقامات پر دو یا دو سے زیادہ قبروں کی دیکھ بھال کروانا چاہتے ہیں۔ قیمت قبروں کی تعداد، وزٹس کی تعداد اور سفری تقاضوں کے مطابق طے ہوتی ہے۔',
    inclusionsEn: [
      'Customized schedule for two or more family graves',
      'Supports graves at the same cemetery or nearby locations',
      'Tailored visit frequency and documentation options',
      'Custom quotation based on grave count, frequency and travel',
    ],
    inclusionsUr: [
      'دو یا زیادہ خاندانی قبروں کے لیے مخصوص شیڈول',
      'ایک ہی قبرستان یا قریبی مقامات کے لیے سہولت',
      'ضرورت کے مطابق وزٹ کی تعداد اور دستاویزی آپشنز',
      'قبروں کی تعداد، وزٹس اور سفر کے مطابق کسٹم کوٹیشن',
    ],
    durationMinutes: 90,
    pricePkr: 0,
    estimatedRangePkr: 'Custom quotation',
    currency: 'PKR',
    availabilityStatus: 'available',
    additionalChargePkr: 0,
    samplePricing: true,
    imageUrl: IMG_FLOWERS,
  },
];

// =============================================================================
// 3. Recommended Additional Charges (Configured Separately in Admin Dashboard)
// =============================================================================
export type AdditionalChargePricingMode =
  | 'range_pkr'
  | 'fixed_pkr'
  | 'distance_based'
  | 'actual_cost_with_approval'
  | 'quotation_before_work';

export interface AdditionalChargeConfig {
  id: string;
  code: string;
  nameEn: string;
  nameUr: string;
  suggestedChargeLabel: string;
  pricingMode: AdditionalChargePricingMode;
  amountPkr: number;
  unitLabel: string;
  notesEn: string;
  active: boolean;
  displayOrder: number;
  updatedAt?: string;
}

export const RECOMMENDED_ADDITIONAL_CHARGES: AdditionalChargeConfig[] = [
  {
    id: 'additional_grave_same_cemetery',
    code: 'ADD-01',
    nameEn: 'Additional grave at the same cemetery',
    nameUr: 'اسی قبرستان میں اضافی قبر',
    suggestedChargeLabel: 'Rs. 400–700 per visit',
    pricingMode: 'range_pkr',
    amountPkr: 550,
    unitLabel: 'per visit',
    notesEn: 'Applied when tending an extra registered family grave during the same cemetery visit.',
    active: true,
    displayOrder: 1,
  },
  {
    id: 'extra_photography',
    code: 'ADD-02',
    nameEn: 'Extra photography',
    nameUr: 'اضافی فوٹوگرافی',
    suggestedChargeLabel: 'Rs. 200–300',
    pricingMode: 'range_pkr',
    amountPkr: 250,
    unitLabel: 'per request',
    notesEn: 'Additional close-up or multi-angle photographs beyond the standard photo set.',
    active: true,
    displayOrder: 2,
  },
  {
    id: 'additional_video_recording',
    code: 'ADD-03',
    nameEn: 'Additional video recording',
    nameUr: 'اضافی ویڈیو ریکارڈنگ',
    suggestedChargeLabel: 'Rs. 300–500',
    pricingMode: 'range_pkr',
    amountPkr: 400,
    unitLabel: 'per video',
    notesEn: 'Extra short video clip uploaded privately to the customer account.',
    active: true,
    displayOrder: 3,
  },
  {
    id: 'urgent_special_scheduling',
    code: 'ADD-04',
    nameEn: 'Urgent/special scheduling',
    nameUr: 'فوری یا خصوصی شیڈولنگ',
    suggestedChargeLabel: 'Rs. 500–1,000',
    pricingMode: 'range_pkr',
    amountPkr: 750,
    unitLabel: 'per booking',
    notesEn: 'Priority or off-schedule visit coordination, subject to caretaker availability and cemetery access.',
    active: true,
    displayOrder: 4,
  },
  {
    id: 'long_distance_travel',
    code: 'ADD-05',
    nameEn: 'Long-distance travel',
    nameUr: 'طویل فاصلے کا سفر',
    suggestedChargeLabel: 'Based on actual distance',
    pricingMode: 'distance_based',
    amountPkr: 0,
    unitLabel: 'distance-based',
    notesEn: 'Calculated transparently according to cemetery distance from the local caretaker zone.',
    active: true,
    displayOrder: 5,
  },
  {
    id: 'special_materials',
    code: 'ADD-06',
    nameEn: 'Special materials',
    nameUr: 'خصوصی سامان',
    suggestedChargeLabel: 'Actual cost with approval',
    pricingMode: 'actual_cost_with_approval',
    amountPkr: 0,
    unitLabel: 'pre-approved actual cost',
    notesEn: 'Flowers, permitted decorative materials, or special supplies billed separately after customer approval.',
    active: true,
    displayOrder: 6,
  },
  {
    id: 'nameplate_or_repair_materials',
    code: 'ADD-07',
    nameEn: 'Nameplate or repair materials',
    nameUr: 'کتبہ یا مرمتی سامان',
    suggestedChargeLabel: 'Quotation before work',
    pricingMode: 'quotation_before_work',
    amountPkr: 0,
    unitLabel: 'quoted before work',
    notesEn: 'Stone, paint, construction, or replacement nameplate materials quoted separately before work begins.',
    active: true,
    displayOrder: 7,
  },
];

// =============================================================================
// 4. Recommended Service Packages for Launch (Highlighted First on Landing Page)
// =============================================================================
export interface LaunchPackageOffer {
  id: string;
  tierLabel?: string;
  title: string;
  priceLabel: string;
  description: string;
  linkedServiceId: string;
  featured?: boolean;
}

export const RECOMMENDED_LAUNCH_PACKAGES: LaunchPackageOffer[] = [
  {
    id: 'launch_basic_grave_care',
    tierLabel: 'Entry-level',
    title: 'Basic Grave Care',
    priceLabel: 'Rs. 1,200',
    description: 'Basic cleaning and completion photographs.',
    linkedServiceId: 'basic_grave_cleaning',
  },
  {
    id: 'launch_cleaning_washing',
    title: 'Cleaning & Washing',
    priceLabel: 'Rs. 2,000',
    description: 'Thorough cleaning and careful grave washing.',
    linkedServiceId: 'grave_washing',
  },
  {
    id: 'launch_flowers_care',
    title: 'Flowers & Care',
    priceLabel: 'Rs. 2,000',
    description: 'Basic cleaning and fresh flower placement, subject to flower availability.',
    linkedServiceId: 'fresh_flower_placement',
  },
  {
    id: 'launch_documented_visit',
    title: 'Documented Visit',
    priceLabel: 'Rs. 1,500',
    description: 'Scheduled visit, photographs and written report.',
    linkedServiceId: 'complete_visit_documentation',
  },
  {
    id: 'launch_monthly_care',
    title: 'Monthly Care',
    priceLabel: 'Rs. 3,500/month',
    description: 'Up to four scheduled maintenance visits.',
    linkedServiceId: 'monthly_maintenance_package',
  },
  {
    id: 'launch_annual_care',
    tierLabel: 'Premium package',
    title: 'Annual Care',
    priceLabel: 'Rs. 30,000/year',
    description: 'Up to forty-eight scheduled visits with documentation.',
    linkedServiceId: 'annual_grave_care_package',
    featured: true,
  },
];

export const LAUNCH_PACKAGES_DISCLAIMER =
  'These are proposed example package prices, not final quotations. Confirm the exact included services and costs before publishing.';

