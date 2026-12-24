/* Reference notes: short summaries written from the linked pages.
   They have NOT been reviewed by a pharmacist. Get that review before real-world use. */
const ML = id => `https://medlineplus.gov/druginfo/meds/${id}.html`;

const REFERENCES = {
  paracetamol: {
    name: "Paracetamol (acetaminophen)",
    source: "MedlinePlus",
    url: ML("a681004"),
    revised: "15 Oct 2025",
    storageRule: "dry",
    storageNote: "Store at room temperature in a cool, dry place away from heat and moisture.",
    uses: "Relief of mild to moderate pain, and lowering fever.",
    warnings: [
      "Too much can seriously damage the liver.",
      "Do not take two products that both contain paracetamol.",
      "Tell a doctor if you have liver disease, drink alcohol regularly, are pregnant or are breastfeeding."
    ],
    hi: {
      name: "पैरासिटामोल (Paracetamol)",
      storageNote: "सामान्य तापमान पर सूखी और ठंडी जगह रखें; भाप, नमी और धूप से बचाएँ।",
      uses: "हल्के से तेज़ दर्द और बुखार कम करने के लिए।",
      warnings: [
        "ज़्यादा मात्रा लेने से लिवर को गंभीर नुकसान हो सकता है।",
        "पैरासिटामोल वाली दो अलग दवाएँ एक साथ न लें।",
        "अगर लिवर की बीमारी हो, रोज़ शराब पीते हों, या गर्भवती / स्तनपान कराती हों तो डॉक्टर को बताएँ।"
      ]
    }
  },
  cetirizine: {
    name: "Cetirizine",
    source: "MedlinePlus",
    url: ML("a623043"),
    revised: "15 Apr 2026",
    storageRule: "dry",
    storageNote: "Keep tightly closed in a cool, dry place away from bathroom or kitchen steam.",
    uses: "Relief of allergy symptoms such as sneezing, runny nose and itchy eyes, and of hives.",
    warnings: [
      "Can cause drowsiness. Take care with driving, and avoid alcohol.",
      "Tell a doctor about kidney or liver disease, pregnancy or breastfeeding.",
      "Severe itching can occur after stopping, especially after long use."
    ],
    hi: {
      name: "सेटिरिज़ीन (Cetirizine)",
      storageNote: "नमी और भाप से दूर ठंडी, सूखी जगह बंद पैक में रखें।",
      uses: "एलर्जी जैसे छींक आना, नाक बहना, आँखों की खुजली और पित्ती से आराम के लिए।",
      warnings: [
        "इससे नींद या सुस्ती आ सकती है। गाड़ी चलाते समय ध्यान रखें और शराब न पिएँ।",
        "किडनी या लिवर की बीमारी, गर्भावस्था या स्तनपान हो तो डॉक्टर को बताएँ।",
        "लंबे समय तक लेने के बाद अचानक बंद करने पर तेज़ खुजली हो सकती है।"
      ]
    }
  },
  pantoprazole: {
    name: "Pantoprazole",
    source: "MedlinePlus",
    url: ML("a601246"),
    revised: "15 Sep 2026",
    storageRule: "dry",
    storageNote: "Keep in original blister strip in a dry place; moisture damages enteric-coated tablets.",
    uses: "Reflux disease (GERD) and other conditions where the stomach makes too much acid.",
    warnings: [
      "Some medicines and iron supplements interact with it.",
      "Long-term or high-dose use is linked to a higher risk of fractures.",
      "People aged 65 or over should discuss risks with a doctor."
    ],
    hi: {
      name: "पैंटोप्राज़ोल (Pantoprazole)",
      storageNote: "असली पत्ते में सूखी जगह रखें; नमी से गोली खराब हो सकती है।",
      uses: "एसिडिटी (GERD) और पेट में ज़्यादा गैस या एसिड बनने की परेशानी के लिए।",
      warnings: [
        "कुछ दवाएँ और आयरन की गोलियाँ इसके साथ असर बदल सकती हैं।",
        "लंबे समय तक या ज़्यादा डोज़ लेने से हड्डी कमज़ोर होने का खतरा बढ़ सकता है।",
        "65 साल से ज़्यादा उम्र के लोगों को डॉक्टर से सलाह लेनी चाहिए।"
      ]
    }
  },
  metformin: {
    name: "Metformin",
    source: "MedlinePlus",
    url: ML("a696005"),
    revised: "15 Oct 2026",
    storageRule: "dry",
    storageNote: "Store in a dry, closed container at room temperature away from heat.",
    uses: "Lowering blood sugar in type 2 diabetes. It is not used for type 1 diabetes.",
    warnings: [
      "Rarely causes lactic acidosis, which is life-threatening. Kidney disease and heavy drinking raise the risk.",
      "Get medical help for unusual tiredness, vomiting or fast, deep breathing.",
      "Tell the doctor before surgery or a scan that uses contrast dye."
    ],
    hi: {
      name: "मेटफॉर्मिन (Metformin)",
      storageNote: "गर्मी और नमी से दूर सूखे, बंद डिब्बे या पत्ते में सामान्य तापमान पर रखें।",
      uses: "टाइप 2 शुगर (डायबिटीज़) को कंट्रोल करने के लिए। टाइप 1 में काम नहीं करती।",
      warnings: [
        "बहुत कम मामलों में गंभीर दिक्कत (लैक्टिक एसिडोसिस) हो सकती है। किडनी की बीमारी और ज़्यादा शराब से खतरा बढ़ता है।",
        "अचानक बहुत थकान, उल्टी या तेज़ सांस चलने लगे तो तुरंत डॉक्टर को दिखाएँ।",
        "ऑपरेशन या डाई वाले स्कैन से पहले डॉक्टर को ज़रूर बताएँ।"
      ]
    }
  },
  amlodipine: {
    name: "Amlodipine",
    source: "MedlinePlus",
    url: ML("a692044"),
    revised: "15 Sep 2025",
    storageRule: "dry",
    storageNote: "Store away from light and moisture at room temperature.",
    uses: "High blood pressure, some kinds of angina (chest pain) and coronary artery disease.",
    warnings: [
      "Do not stop without talking to the doctor, even if you feel well.",
      "Tell the doctor about heart or liver disease, pregnancy or breastfeeding.",
      "Get urgent help for worse chest pain, fainting or a pounding heartbeat."
    ],
    hi: {
      name: "एम्लोडिपिन (Amlodipine)",
      storageNote: "तेज़ धूप और नमी से दूर सामान्य तापमान पर रखें।",
      uses: "हाई बीपी (ब्लड प्रेशर) और कुछ तरह के सीने के दर्द या दिल की बीमारी के लिए।",
      warnings: [
        "तबीयत ठीक लगने पर भी डॉक्टर से पूछे बिना दवा बंद न करें।",
        "दिल या लिवर की बीमारी, गर्भावस्था या स्तनपान हो तो डॉक्टर को बताएँ।",
        "सीने में तेज़ दर्द, चक्कर/बेहोशी या बहुत तेज़ धड़कन हो तो तुरंत अस्पताल जाएँ।"
      ]
    }
  },
  ors: {
    name: "Oral rehydration salts (ORS)",
    source: "MSF Essential Drugs guide",
    url: "https://medicalguidelines.msf.org/en/viewport/EssDr/english/oral-rehydration-salts-ors-16684387.html",
    revised: "Oct 2024",
    storageRule: "dry",
    storageNote: "Keep unopened sachets completely dry; discard mixed solution after 24 hours.",
    uses: "Preventing and treating dehydration caused by acute diarrhoea.",
    warnings: [
      "Mix exactly as the sachet says.",
      "If vomiting, pause for 10 minutes, then continue in small, frequent sips.",
      "Signs of severe dehydration need medical care at once."
    ],
    hi: {
      name: "ओआरएस घोल (ORS)",
      storageNote: "बिना खुले पाउच सूखी जगह रखें; पानी में घोलने के 24 घंटे बाद बचा घोल फेंक दें।",
      uses: "दस्त की वजह से शरीर में पानी की कमी (डिहाइड्रेशन) को रोकने और पूरा करने के लिए।",
      warnings: [
        "पाउच पर लिखे हिसाब से ही साफ़ पानी में मिलाएँ।",
        "उल्टी हो रही हो तो 10 मिनट रुकें, फिर थोड़ा-थोड़ा करके पिलाएँ।",
        "बहुत ज़्यादा कमज़ोरी या सूखापन दिखे तो तुरंत डॉक्टर को दिखाएँ।"
      ]
    }
  },
  ibuprofen: {
    name: "Ibuprofen",
    source: "MedlinePlus",
    url: ML("a682159"),
    revised: "15 May 2026",
    storageRule: "dry",
    storageNote: "Store in a tight container at room temperature away from moisture and heat.",
    uses: "Reducing fever and relieving mild to moderate pain, swelling or inflammation.",
    warnings: [
      "NSAIDs can increase the risk of stomach bleeding, ulcers, kidney injury or heart problems.",
      "Do not take with other NSAIDs (like diclofenac or naproxen) unless directed by a doctor.",
      "Tell a doctor about stomach ulcers, kidney/heart disease, asthma or pregnancy."
    ],
    hi: {
      name: "इबुप्रोफेन (Ibuprofen)",
      storageNote: "नमी और गर्मी से दूर बंद डिब्बे या पत्ते में सामान्य तापमान पर रखें।",
      uses: "बुखार उतारने और हल्के से तेज़ दर्द या सूजन कम करने के लिए।",
      warnings: [
        "यह दवा पेट में जलन/छाले, खून बहने, किडनी या दिल का जोखिम बढ़ा सकती है।",
        "डॉक्टर से पूछे बिना दूसरी दर्द की गोली (जैसे डाइक्लोफेनाक) के साथ न लें।",
        "पेट के अल्सर, किडनी/दिल की बीमारी, अस्थमा या गर्भावस्था हो तो डॉक्टर को बताएँ।"
      ]
    }
  },
  azithromycin: {
    name: "Azithromycin",
    source: "MedlinePlus",
    url: ML("a697037"),
    revised: "15 Jan 2026",
    storageRule: "dry",
    storageNote: "Keep tablets dry at room temperature; check label if liquid suspension.",
    uses: "Antibiotic used to treat specific bacterial infections prescribed by a doctor. Does not treat viral colds or flu.",
    warnings: [
      "Only take antibiotics when prescribed for the current illness; never self-start leftover strips.",
      "Can rarely affect heart rhythm (QT prolongation) or liver function.",
      "Seek care for severe watery diarrhoea, rash, yellowing skin or irregular heartbeat."
    ],
    hi: {
      name: "एज़िथ्रोमाइसिन (Azithromycin)",
      storageNote: "गोलियाँ सूखी जगह रखें; सिरप हो तो बोतल पर लिखी जगह देखें।",
      uses: "डॉक्टर की पर्ची पर बैक्टीरियल इन्फेक्शन के लिए एंटीबायोटिक। आम सर्दी-जुकाम में काम नहीं करती।",
      warnings: [
        "एंटीबायोटिक सिर्फ डॉक्टर के कहने पर ही लें; घर में बचे पत्ते अपने आप न खाएँ।",
        "कम मामलों में दिल की धड़कन या लिवर पर असर पड़ सकता है।",
        "बहुत ज़्यादा दस्त, शरीर पर दाने, पीलिया या अजीब धड़कन हो तो डॉक्टर से मिलें।"
      ]
    }
  },
  amoxicillin: {
    name: "Amoxicillin",
    source: "MedlinePlus",
    url: ML("a685001"),
    revised: "15 Aug 2025",
    storageRule: "dry",
    storageNote: "Store capsules/tablets dry; mixed paediatric suspension often needs refrigeration and expires within 7–14 days.",
    uses: "Penicillin-class antibiotic for bacterial infections prescribed by a doctor.",
    warnings: [
      "Do not use if allergic to penicillin or cephalosporin antibiotics.",
      "Do not use leftover antibiotics without medical evaluation.",
      "Get urgent help for breathing trouble, swelling of face/throat or severe rash."
    ],
    hi: {
      name: "एमोक्सिसिलिन (Amoxicillin)",
      storageNote: "कैप्सूल/गोलियाँ सूखी जगह रखें; पानी मिला सिरप अक्सर फ्रिज में रखना होता है और 7–14 दिन में खराब हो जाता है।",
      uses: "डॉक्टर के कहने पर बैक्टीरियल इन्फेक्शन के लिए एंटीबायोटिक।",
      warnings: [
        "अगर पेनिसिलिन या सेफलोस्पोरिन दवा से एलर्जी हो तो इसे न लें।",
        "बिना डॉक्टर को दिखाए घर में बची एंटीबायोटिक न खाएँ।",
        "सांस लेने में दिक्कत, चेहरा/गला सूजना या तेज़ दाने निकलें तो तुरंत अस्पताल जाएँ।"
      ]
    }
  },
  omeprazole: {
    name: "Omeprazole",
    source: "MedlinePlus",
    url: ML("a693050"),
    revised: "15 Jun 2026",
    storageRule: "dry",
    storageNote: "Keep tightly closed away from moisture and direct heat.",
    uses: "Heartburn, acid reflux (GERD) and stomach ulcers.",
    warnings: [
      "Can interact with blood thinners (such as clopidogrel) and other medicines.",
      "Long-term use may lower magnesium or vitamin B12 levels.",
      "See a doctor promptly for trouble swallowing, black stools or unexplained weight loss."
    ],
    hi: {
      name: "ओमेप्राज़ोल (Omeprazole)",
      storageNote: "नमी और सीधी गर्मी से दूर बंद पत्ते या डिब्बे में रखें।",
      uses: "सीने में जलन, एसिडिटी (GERD) और पेट के छालों के लिए।",
      warnings: [
        "खून पतला करने वाली कुछ दवाओं (जैसे क्लोपिडोग्रेल) के साथ इसका असर बदल सकता है।",
        "लंबे समय तक लेने से शरीर में मैग्नीशियम या विटामिन B12 कम हो सकता है।",
        "निगलने में दिक्कत, काला मल या बिना वजह वजन घटे तो तुरंत डॉक्टर को दिखाएँ।"
      ]
    }
  },
  diclofenac: {
    name: "Diclofenac (topical / oral)",
    source: "MedlinePlus",
    url: ML("a689002"),
    revised: "15 Mar 2026",
    storageRule: "dry",
    openDays: 90,
    storageNote: "Keep gel tube tightly capped below 25°C; do not freeze.",
    uses: "Joint or muscle pain, stiffness and inflammation.",
    warnings: [
      "Do not apply topical gel to broken, infected or peeling skin, and keep away from eyes.",
      "Avoid combining oral NSAIDs with diclofenac without medical advice.",
      "Wash hands after applying gel unless hands are the treated area."
    ],
    hi: {
      name: "डाइक्लोफेनाक (जेल / गोली)",
      storageNote: "जेल ट्यूब का ढक्कन कसकर बंद रखें और ठंडी जगह (25°C से कम) रखें; फ्रीजर में न रखें।",
      uses: "जोड़ों या मांसपेशियों के दर्द, अकड़न और सूजन से आराम के लिए।",
      warnings: [
        "कटी, छिली या चोट लगी खुली त्वचा पर जेल न लगाएँ और आँखों से बचाएँ।",
        "डॉक्टर से पूछे बिना दूसरी दर्द की गोलियों के साथ न लें।",
        "जेल लगाने के बाद हाथ साफ़ धो लें।"
      ]
    }
  },
  atorvastatin: {
    name: "Atorvastatin",
    source: "MedlinePlus",
    url: ML("a600045"),
    revised: "15 Jul 2026",
    storageRule: "dry",
    storageNote: "Store at room temperature in a dry, closed container.",
    uses: "Lowering LDL cholesterol and triglycerides to reduce risk of heart attack and stroke.",
    warnings: [
      "Tell a doctor about unexplained muscle pain, tenderness or weakness.",
      "Avoid large amounts of grapefruit juice and discuss alcohol intake with a doctor.",
      "Do not use during pregnancy or breastfeeding."
    ],
    hi: {
      name: "एटोरवास्टेटिन (Atorvastatin)",
      storageNote: "सूखे, बंद पैक में सामान्य तापमान पर रखें।",
      uses: "खराब कोलेस्ट्रॉल कम करने और हार्ट अटैक या स्ट्रोक का खतरा घटाने के लिए।",
      warnings: [
        "बिना वजह मांसपेशियों में दर्द या कमज़ोरी लगे तो डॉक्टर को बताएँ।",
        "ज़्यादा ग्रेपफ्रूट जूस न पिएँ और शराब के बारे में डॉक्टर से बात करें।",
        "गर्भावस्था या स्तनपान के समय इसका इस्तेमाल न करें।"
      ]
    }
  },
  loperamide: {
    name: "Loperamide",
    source: "MedlinePlus",
    url: ML("a682280"),
    revised: "15 Feb 2026",
    storageRule: "dry",
    storageNote: "Store at room temperature away from moisture.",
    uses: "Short-term control of acute diarrhoea symptoms (does not replace ORS hydration).",
    warnings: [
      "Do not use if there is high fever or blood/mucus in stool — see a doctor.",
      "Not for young children unless specifically prescribed by a doctor.",
      "Keep drinking ORS or fluids to prevent dehydration."
    ],
    hi: {
      name: "लोपरामाइड (Loperamide)",
      storageNote: "नमी से दूर सामान्य तापमान पर रखें।",
      uses: "अचानक हुए दस्त को थोड़े समय के लिए रोकने में मदद (यह ORS की जगह नहीं लेती)।",
      warnings: [
        "तेज़ बुखार हो या मल में खून आए तो इसे न लें — डॉक्टर को दिखाएँ।",
        "छोटे बच्चों को डॉक्टर से पूछे बिना न दें।",
        "पानी की कमी न हो, इसके लिए ORS या पानी पीते रहें।"
      ]
    }
  },
  fexofenadine: {
    name: "Fexofenadine",
    source: "MedlinePlus",
    url: ML("a697035"),
    revised: "15 Apr 2026",
    storageRule: "dry",
    storageNote: "Protect from moisture at room temperature.",
    uses: "Non-drowsy relief of seasonal allergy symptoms and hives.",
    warnings: [
      "Fruit juices (apple, orange, grapefruit) and antacids with aluminium/magnesium can reduce absorption.",
      "Check with a doctor if you have kidney disease, are pregnant or breastfeeding."
    ],
    hi: {
      name: "फेक्सोफेनाडिन (Fexofenadine)",
      storageNote: "नमी से बचाकर सामान्य तापमान पर रखें।",
      uses: "मौसमी एलर्जी और पित्ती से आराम के लिए (इससे ज़्यादा नींद नहीं आती)।",
      warnings: [
        "फलों का जूस (सेब, संतरा) और कुछ गैस/एसिडिटी वाली दवाएँ इसका असर कम कर सकती हैं।",
        "किडनी की बीमारी, गर्भावस्था या स्तनपान में डॉक्टर से पूछें।"
      ]
    }
  },
  ondansetron: {
    name: "Ondansetron",
    source: "MedlinePlus",
    url: ML("a601201"),
    revised: "15 Nov 2025",
    storageRule: "dry",
    storageNote: "Store dry at room temperature; keep disintegrating tablets in blister until use.",
    uses: "Preventing nausea and vomiting when prescribed by a healthcare professional.",
    warnings: [
      "Can affect heart rhythm in people with heart conditions or electrolyte imbalance.",
      "Seek urgent care if vomiting prevents keeping fluids down or causes dizziness."
    ],
    hi: {
      name: "ओन्डेनसेट्रॉन (Ondansetron)",
      storageNote: "सूखी जगह रखें; मुंह में घुलने वाली गोली खाने से ठीक पहले ही पत्ते से निकालें।",
      uses: "डॉक्टर के कहने पर जी मिचलाने और उल्टी रोकने के लिए।",
      warnings: [
        "दिल की बीमारी या कमज़ोरी वाले लोगों में धड़कन पर असर पड़ सकता है।",
        "अगर पानी भी न पचे या चक्कर आएँ तो तुरंत डॉक्टर को दिखाएँ।"
      ]
    }
  },
  dextromethorphan: {
    name: "Dextromethorphan",
    source: "MedlinePlus",
    url: ML("a682492"),
    revised: "15 Jan 2026",
    storageRule: "dry",
    openDays: 90,
    storageNote: "Keep bottle tightly capped at room temperature; do not refrigerate unless label states.",
    uses: "Temporary relief of dry cough (not for wet cough with phlegm).",
    warnings: [
      "Do not give cough and cold medicines to young children without a doctor's advice.",
      "Check labels carefully — many cough syrups combine multiple ingredients.",
      "Do not take with MAO inhibitors or certain antidepressants without asking a doctor."
    ],
    hi: {
      name: "डेक्सट्रोमेथॉर्फन (Dextromethorphan)",
      storageNote: "बोतल का ढक्कन कसकर बंद रखें और सामान्य तापमान पर रखें।",
      uses: "सूखी खांसी में कुछ समय के आराम के लिए (बलगम वाली खांसी के लिए नहीं)।",
      warnings: [
        "छोटे बच्चों को डॉक्टर से पूछे बिना खांसी की दवा न दें।",
        "लेबल ध्यान से पढ़ें — कई खांसी के सिरप में एक से ज़्यादा दवाएँ मिली होती हैं।",
        "अगर आप तनाव या डिप्रेशन की दवा ले रहे हैं तो पहले डॉक्टर से पूछें।"
      ]
    }
  },
  artificial_tears: {
    name: "Lubricating eye drops (Artificial tears)",
    source: "MedlinePlus",
    url: ML("a682394"),
    revised: "15 Dec 2025",
    storageRule: "cool",
    openDays: 28,
    storageNote: "Keep dropper tip clean; most multi-dose eye drops must be discarded 28 days after opening.",
    uses: "Relieving dryness, irritation and mild discomfort in the eyes.",
    warnings: [
      "Never touch the dropper tip to the eye, fingers or any surface.",
      "Do not share eye drops with other family members.",
      "Stop and see a doctor for eye pain, vision changes or redness lasting over 72 hours."
    ],
    hi: {
      name: "लुब्रिकेटिंग आई ड्रॉप्स (Artificial Tears)",
      storageNote: "ड्रॉपर की नोक साफ़ रखें; खुलने के 28 दिन बाद ज़्यादातर आई ड्रॉप्स फेंक देनी चाहिए।",
      uses: "आँखों के सूखेपन और हल्की जलन से आराम के लिए।",
      warnings: [
        "ड्रॉपर की नोक आँख, उँगली या किसी भी चीज़ से न छुएँ।",
        "अपनी आई ड्रॉप घर के किसी दूसरे व्यक्ति के साथ इस्तेमाल न करें।",
        "आँख में दर्द, धुंधला दिखना या 3 दिन से ज़्यादा लाली रहे तो डॉक्टर को दिखाएँ।"
      ]
    }
  },
  aceclofenac: {
    name: "Aceclofenac",
    source: "CDSCO / PubChem",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/Aceclofenac",
    revised: "Global INN",
    storageRule: "dry",
    storageNote: "Store in original blister strip below 30°C away from heat and moisture.",
    uses: "NSAID pain reliever used for joint pain, arthritis, dental pain, and swelling.",
    warnings: [
      "Take after food to lower the risk of stomach irritation or ulcers.",
      "Avoid combining with other NSAIDs such as ibuprofen or diclofenac.",
      "Ask a doctor first if you have stomach ulcers, kidney, liver, or heart disease, or are pregnant."
    ],
    hi: {
      name: "एसेक्लोफेनाक (Aceclofenac)",
      storageNote: "असली पत्ते में 30°C से कम तापमान पर सूखी जगह रखें।",
      uses: "जोड़ों के दर्द, सूजन, दाँत दर्द और गठिया में दर्द कम करने के लिए।",
      warnings: [
        "पेट में जलन या गैस से बचने के लिए खाना खाने के बाद लें।",
        "इसे इबुप्रोफेन या डिक्लोफेनाक जैसी दूसरी दर्द निवारक दवाओं के साथ न लें।",
        "पेट के छाले, किडनी, लिवर, दिल की बीमारी या गर्भावस्था में पहले डॉक्टर से पूछें।"
      ]
    }
  },
  domperidone: {
    name: "Domperidone",
    source: "NHS / PubChem",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/Domperidone",
    revised: "Global INN",
    storageRule: "dry",
    storageNote: "Keep tablets in a cool, dry place away from bathroom or kitchen steam.",
    uses: "Relieving nausea and vomiting, often paired with acidity medicines such as pantoprazole (Pan-D).",
    warnings: [
      "Use the lowest effective dose for the shortest needed duration.",
      "Can rarely affect heart rhythm — ask a doctor if you have heart trouble or take other rhythm medicines.",
      "Report dizziness, fainting, or irregular heartbeat straight away."
    ],
    hi: {
      name: "डोमपेरिडोन (Domperidone)",
      storageNote: "नमी और भाप से दूर ठंडी, सूखी जगह रखें।",
      uses: "उल्टी और जी मिचलाने से आराम के लिए (अक्सर गैस की दवा Pan-D आदि में साथ होती है)।",
      warnings: [
        "जितने कम समय ज़रूरत हो, उतने ही समय लें।",
        "बहुत कम मामलों में दिल की धड़कन पर असर डाल सकती है — दिल की समस्या हो तो डॉक्टर से पूछें।",
        "चक्कर आने, बेहोशी या धड़कन तेज़ होने पर तुरंत डॉक्टर को बताएँ।"
      ]
    }
  },
  nimesulide: {
    name: "Nimesulide",
    source: "CDSCO / PubChem",
    url: "https://pubchem.ncbi.nlm.nih.gov/compound/Nimesulide",
    revised: "Global INN",
    storageRule: "dry",
    storageNote: "Keep in a cool, dry place away from sunlight and moisture.",
    uses: "Short-term relief of acute pain (such as dental or sprain pain) when advised by a doctor.",
    warnings: [
      "Not recommended for children under 12 years.",
      "Rarely associated with serious liver reactions — stop immediately and see a doctor if eyes/skin yellow or urine darkens.",
      "Avoid prolonged use and do not mix with other painkillers or alcohol."
    ],
    hi: {
      name: "निमेसुलाइड (Nimesulide)",
      storageNote: "तेज़ धूप और नमी से दूर ठंडी, सूखी जगह रखें।",
      uses: "डॉक्टर की सलाह पर कुछ दिनों के तेज़ दर्द (जैसे दाँत या मोच का दर्द) में आराम के लिए।",
      warnings: [
        "12 साल से कम उम्र के बच्चों को यह दवा नहीं दी जाती।",
        "कभी-कभी लिवर पर असर डाल सकती है — आँखें पीली पड़ें या गहरे रंग का पेशाब आए तो तुरंत बंद करके डॉक्टर को दिखाएँ।",
        "लंबे समय तक न लें और दूसरी दर्द की दवा या शराब के साथ न मिलाएँ।"
      ]
    }
  },
  levocetirizine: {
    name: "Levocetirizine",
    source: "MedlinePlus",
    url: ML("a607056"),
    revised: "Global INN",
    storageRule: "dry",
    storageNote: "Store tightly sealed in a cool, dry cabinet away from moisture.",
    uses: "Relief of allergy sneezing, runny nose, itchy eyes, and skin hives.",
    warnings: [
      "May cause mild drowsiness — be cautious while driving or operating machinery.",
      "Check labels of cold or cough medicines so you do not double up with cetirizine.",
      "Ask a doctor before use if you have kidney disease, are pregnant, or are breastfeeding."
    ],
    hi: {
      name: "लेवोसेटिरिज़ीन (Levocetirizine)",
      storageNote: "नमी से दूर ठंडी, सूखी अलमारी में बंद रखें।",
      uses: "एलर्जी, छींक, बहती नाक, आँखों की खुजली और पित्ती से आराम के लिए।",
      warnings: [
        "हल्की नींद या सुस्ती आ सकती है — गाड़ी चलाते समय सावधानी रखें।",
        "सर्दी-खांसी की अन्य दवाओं के लेबल जाँचें ताकि सेटिरिज़ीन के साथ डबल न हो जाए।",
        "किडनी की दिक्कत, गर्भावस्था या स्तनपान में डॉक्टर से पूछकर लें।"
      ]
    }
  },
  rabeprazole: {
    name: "Rabeprazole",
    source: "MedlinePlus",
    url: ML("a699060"),
    revised: "Global INN",
    storageRule: "dry",
    storageNote: "Keep tablets in the original foil strip; swallow whole without crushing.",
    uses: "Reducing stomach acid in acidity, heartburn, GERD, and stomach ulcers.",
    warnings: [
      "Usually taken before breakfast; do not crush or chew enteric-coated tablets.",
      "Long-term use can lower vitamin B12 or magnesium levels — review periodic use with a doctor.",
      "Seek medical care for trouble swallowing, black stools, or persistent stomach pain."
    ],
    hi: {
      name: "रैबेप्राज़ोल (Rabeprazole)",
      storageNote: "असली फॉइल पत्ते में रखें; गोली को तोड़ें या चबाएँ नहीं, साबुत निगलें।",
      uses: "पेट में तेज़ाब बनना, सीने में जलन (एसिडिटी) और छालों के इलाज में।",
      warnings: [
        "आमतौर पर सुबह नाश्ते से पहले साबुत निगली जाती है; गोली चबाएँ नहीं।",
        "लंबे समय तक लेने से विटामिन B12 या मैग्नीशियम कम हो सकता है — डॉक्टर से जाँच करवाएँ।",
        "निगलने में दिक्कत, काला मल या लगातार पेट दर्द हो तो डॉक्टर को दिखाएँ।"
      ]
    }
  }
};

const PRESETS = [
  { name: "Dolo 650", ref: "paracetamol", strength: "650 mg", form: "Tablet", qty: 15, unit: "tablets", low: 5, rx: false },
  { name: "Crocin 500", ref: "paracetamol", strength: "500 mg", form: "Tablet", qty: 15, unit: "tablets", low: 5, rx: false },
  { name: "Cetzine", ref: "cetirizine", strength: "10 mg", form: "Tablet", qty: 10, unit: "tablets", low: 4, rx: false },
  { name: "Allegra 120", ref: "fexofenadine", strength: "120 mg", form: "Tablet", qty: 10, unit: "tablets", low: 4, rx: false },
  { name: "Pan 40", ref: "pantoprazole", strength: "40 mg", form: "Tablet", qty: 15, unit: "tablets", low: 5, rx: true },
  { name: "Omez 20", ref: "omeprazole", strength: "20 mg", form: "Capsule", qty: 15, unit: "capsules", low: 5, rx: true },
  { name: "Glycomet 500", ref: "metformin", strength: "500 mg", form: "Tablet", qty: 10, unit: "tablets", low: 10, rx: true },
  { name: "Amlong 5", ref: "amlodipine", strength: "5 mg", form: "Tablet", qty: 15, unit: "tablets", low: 7, rx: true },
  { name: "Atorva 10", ref: "atorvastatin", strength: "10 mg", form: "Tablet", qty: 15, unit: "tablets", low: 7, rx: true },
  { name: "Brufen 400", ref: "ibuprofen", strength: "400 mg", form: "Tablet", qty: 15, unit: "tablets", low: 4, rx: false },
  { name: "Azithral 500", ref: "azithromycin", strength: "500 mg", form: "Tablet", qty: 5, unit: "tablets", low: 2, rx: true },
  { name: "Mox 500", ref: "amoxicillin", strength: "500 mg", form: "Capsule", qty: 10, unit: "capsules", low: 3, rx: true },
  { name: "Voveran Emulgel", ref: "diclofenac", strength: "1% w/w", form: "Ointment", qty: 1, unit: "tube", low: 1, rx: false },
  { name: "Vomikind 4", ref: "ondansetron", strength: "4 mg", form: "Tablet", qty: 10, unit: "tablets", low: 3, rx: true },
  { name: "Roko", ref: "loperamide", strength: "2 mg", form: "Capsule", qty: 10, unit: "capsules", low: 3, rx: false },
  { name: "Zerodol", ref: "aceclofenac", strength: "100 mg", form: "Tablet", qty: 10, unit: "tablets", low: 3, rx: true },
  { name: "Domstal 10", ref: "domperidone", strength: "10 mg", form: "Tablet", qty: 10, unit: "tablets", low: 3, rx: true },
  { name: "Razo 20", ref: "rabeprazole", strength: "20 mg", form: "Tablet", qty: 15, unit: "tablets", low: 4, rx: true },
  { name: "Levocet 5", ref: "levocetirizine", strength: "5 mg", form: "Tablet", qty: 10, unit: "tablets", low: 3, rx: false },
  { name: "Nicip", ref: "nimesulide", strength: "100 mg", form: "Tablet", qty: 10, unit: "tablets", low: 3, rx: true },
  { name: "Benadryl DR", ref: "dextromethorphan", strength: "100 ml", form: "Syrup", qty: 1, unit: "bottle", low: 1, rx: false },
  { name: "Refresh Tears", ref: "artificial_tears", strength: "10 ml", form: "Drops", qty: 1, unit: "bottle", low: 1, rx: false },
  { name: "ORS sachets", ref: "ors", strength: "21.8 g", form: "Sachet", qty: 4, unit: "sachets", low: 3, rx: false }
];

function sampleData() {
  const m = offset => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + offset);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const daysAgo = n => {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return d.toISOString().slice(0, 10);
  };
  const med = (id, name, ref, strength, form, qty, unit, low, expiry, location, rx, forWhom, extra = {}) =>
    ({ id, name, ref, strength, form, qty, unit, low, expiry, location, rx, forWhom, notes: "", photo: "", opened: "", ...extra });

  return {
    sample: true,
    locations: ["Kitchen cabinet", "Bedroom drawer", "Fridge door", "Travel pouch"],
    placeKinds: {
      "Kitchen cabinet": "humid",
      "Bedroom drawer": "dry",
      "Fridge door": "fridge",
      "Travel pouch": "travel"
    },
    members: [
      { id: 1, name: "Asha", role: "edit" },
      { id: 2, name: "Ravi", role: "edit" },
      { id: 3, name: "Meera", role: "view" }
    ],
    me: 1,
    meds: [
      med(1, "Dolo 650", "paracetamol", "650 mg", "Tablet", 12, "tablets", 5, m(9), "Kitchen cabinet", false, "Everyone"),
      med(2, "Crocin", "paracetamol", "500 mg", "Tablet", 6, "tablets", 4, m(14), "Travel pouch", false, "Everyone"),
      med(3, "ORS sachets", "ors", "21.8 g", "Sachet", 2, "sachets", 4, m(11), "Kitchen cabinet", false, "Everyone"),
      med(4, "Cetzine", "cetirizine", "10 mg", "Tablet", 8, "tablets", 4, m(1), "Bedroom drawer", false, "Ravi"),
      med(5, "Pan 40", "pantoprazole", "40 mg", "Tablet", 10, "tablets", 5, m(-2), "Bedroom drawer", true, "Asha"),
      med(6, "Glycomet 500", "metformin", "500 mg", "Tablet", 4, "tablets", 10, m(16), "Bedroom drawer", true, "Dadaji"),
      med(7, "Amlong 5", "amlodipine", "5 mg", "Tablet", 24, "tablets", 7, m(12), "Bedroom drawer", true, "Dadaji"),
      med(8, "Refresh Tears", "artificial_tears", "10 ml", "Drops", 1, "bottle", 1, m(18), "Bedroom drawer", false, "Dadaji", { opened: daysAgo(22) })
    ],
    disposal: [],
    checks: {},
    log: []
  };
}

const BRAND_SALTS = {
  "calpol": { salt: "acetaminophen", label: "Paracetamol (Acetaminophen)", ref: "paracetamol" },
  "dolo": { salt: "acetaminophen", label: "Paracetamol (Acetaminophen)", ref: "paracetamol" },
  "crocin": { salt: "acetaminophen", label: "Paracetamol (Acetaminophen)", ref: "paracetamol" },
  "metacin": { salt: "acetaminophen", label: "Paracetamol (Acetaminophen)", ref: "paracetamol" },
  "p650": { salt: "acetaminophen", label: "Paracetamol (Acetaminophen)", ref: "paracetamol" },
  "saridon": { salt: "acetaminophen", label: "Paracetamol + Propyphenazone + Caffeine", ref: "paracetamol" },
  "combiflam": { salt: "ibuprofen", label: "Ibuprofen + Paracetamol", ref: "ibuprofen" },
  "flexon": { salt: "ibuprofen", label: "Ibuprofen + Paracetamol", ref: "ibuprofen" },
  "brufen": { salt: "ibuprofen", label: "Ibuprofen", ref: "ibuprofen" },
  "augmentin": { salt: "amoxicillin clavulanate", label: "Amoxicillin + Clavulanic Acid", ref: "amoxicillin" },
  "moxikind": { salt: "amoxicillin clavulanate", label: "Amoxicillin + Clavulanic Acid", ref: "amoxicillin" },
  "pan d": { salt: "pantoprazole", label: "Pantoprazole + Domperidone", ref: "pantoprazole" },
  "pantocid": { salt: "pantoprazole", label: "Pantoprazole", ref: "pantoprazole" },
  "omez": { salt: "omeprazole", label: "Omeprazole", ref: "omeprazole" },
  "rabicip": { salt: "rabeprazole", label: "Rabeprazole", ref: "rabeprazole" },
  "razo": { salt: "rabeprazole", label: "Rabeprazole", ref: "rabeprazole" },
  "domstal": { salt: "domperidone", label: "Domperidone", ref: "domperidone" },
  "vomistop": { salt: "domperidone", label: "Domperidone", ref: "domperidone" },
  "domperidone": { salt: "domperidone", label: "Domperidone", ref: "domperidone" },
  "gelusil": { salt: "magnesium hydroxide", label: "Aluminum Hydroxide + Magnesium Hydroxide + Simethicone" },
  "digene": { salt: "magnesium hydroxide", label: "Antacid (Magnesium Hydroxide + Simethicone)" },
  "ecosprin": { salt: "aspirin", label: "Aspirin (Acetylsalicylic Acid)" },
  "disprin": { salt: "aspirin", label: "Aspirin (Acetylsalicylic Acid)" },
  "shelcal": { salt: "calcium carbonate", label: "Calcium + Vitamin D3" },
  "montair": { salt: "montelukast", label: "Montelukast + Levocetirizine" },
  "montek": { salt: "montelukast", label: "Montelukast + Levocetirizine" },
  "sinarest": { salt: "chlorpheniramine", label: "Paracetamol + Phenylephrine + Chlorpheniramine" },
  "cheston": { salt: "cetirizine", label: "Cetirizine + Phenylephrine + Paracetamol", ref: "cetirizine" },
  "levocet": { salt: "levocetirizine", label: "Levocetirizine", ref: "levocetirizine" },
  "levocetirizine": { salt: "levocetirizine", label: "Levocetirizine", ref: "levocetirizine" },
  "zyrtec": { salt: "cetirizine", label: "Cetirizine", ref: "cetirizine" },
  "avil": { salt: "pheniramine", label: "Pheniramine Maleate" },
  "meftal": { salt: "mefenamic acid", label: "Mefenamic Acid" },
  "cyclopam": { salt: "dicyclomine", label: "Dicyclomine + Paracetamol" },
  "zerodol": { salt: "aceclofenac", label: "Aceclofenac", ref: "aceclofenac" },
  "acemiz": { salt: "aceclofenac", label: "Aceclofenac + Paracetamol", ref: "aceclofenac" },
  "acenac": { salt: "aceclofenac", label: "Aceclofenac", ref: "aceclofenac" },
  "aceproxyvon": { salt: "aceclofenac", label: "Aceclofenac + Paracetamol", ref: "aceclofenac" },
  "hifenac": { salt: "aceclofenac", label: "Aceclofenac", ref: "aceclofenac" },
  "aceclo": { salt: "aceclofenac", label: "Aceclofenac", ref: "aceclofenac" },
  "aceclofenac": { salt: "aceclofenac", label: "Aceclofenac", ref: "aceclofenac" },
  "azithral": { salt: "azithromycin", label: "Azithromycin", ref: "azithromycin" },
  "azee": { salt: "azithromycin", label: "Azithromycin", ref: "azithromycin" },
  "rantac": { salt: "ranitidine", label: "Ranitidine" },
  "limcee": { salt: "ascorbic acid", label: "Vitamin C (Ascorbic Acid)" },
  "zincovit": { salt: "zinc", label: "Multivitamin + Zinc" },
  "nasivion": { salt: "oxymetazoline", label: "Oxymetazoline Nasal Drops" },
  "otrivin": { salt: "xylometazoline", label: "Xylometazoline Nasal Drops" },
  "emeset": { salt: "ondansetron", label: "Ondansetron", ref: "ondansetron" },
  "metrogyl": { salt: "metronidazole", label: "Metronidazole" },
  "zentel": { salt: "albendazole", label: "Albendazole" },
  "nicip": { salt: "nimesulide", label: "Nimesulide", ref: "nimesulide" },
  "nimulid": { salt: "nimesulide", label: "Nimesulide", ref: "nimesulide" },
  "nimesulide": { salt: "nimesulide", label: "Nimesulide", ref: "nimesulide" },
  "telma": { salt: "telmisartan", label: "Telmisartan" },
  "thyronorm": { salt: "levothyroxine", label: "Levothyroxine Sodium" },
  "eltroxin": { salt: "levothyroxine", label: "Levothyroxine Sodium" },
  "euthyrox": { salt: "levothyroxine", label: "Levothyroxine Sodium" },
  "rosuvas": { salt: "rosuvastatin", label: "Rosuvastatin" },
  "clopivas": { salt: "clopidogrel", label: "Clopidogrel" },
  "asthalin": { salt: "albuterol", label: "Salbutamol (Albuterol)" },
  "salbutamol": { salt: "albuterol", label: "Salbutamol (Albuterol)" },
  "budecort": { salt: "budesonide", label: "Budesonide" },
  "flagyl": { salt: "metronidazole", label: "Metronidazole" },
  "zifi": { salt: "cefixime", label: "Cefixime" },
  "taxim": { salt: "cefixime", label: "Cefixime" },
  "ciplox": { salt: "ciprofloxacin", label: "Ciprofloxacin" },
  "norflox": { salt: "norfloxacin", label: "Norfloxacin" },
  "ondem": { salt: "ondansetron", label: "Ondansetron", ref: "ondansetron" },
  "perinorm": { salt: "metoclopramide", label: "Metoclopramide" },
  "betadine": { salt: "povidone iodine", label: "Povidone-Iodine" },
  "volini": { salt: "diclofenac", label: "Diclofenac Gel", ref: "diclofenac" },
  "candid": { salt: "clotrimazole", label: "Clotrimazole" },
  "neosporin": { salt: "neomycin", label: "Neomycin + Polymyxin B + Bacitracin" },
  "t bact": { salt: "mupirocin", label: "Mupirocin" },
  "soframycin": { salt: "framycetin", label: "Framycetin" },
  "electral": { salt: "oral rehydration salts", label: "Oral Rehydration Salts (ORS)", ref: "ors" },
  "caladryl": { salt: "calamine", label: "Calamine + Diphenhydramine" },
  "duphalac": { salt: "lactulose", label: "Lactulose" },
  "cremaffin": { salt: "magnesium hydroxide", label: "Milk of Magnesia + Liquid Paraffin" },
  "neurobion": { salt: "cyanocobalamin", label: "Vitamin B Complex (B1, B6, B12)" },
  "becosules": { salt: "ascorbic acid", label: "B-Complex + Vitamin C" },
  "paracetamol": { salt: "acetaminophen", label: "Paracetamol (Acetaminophen)", ref: "paracetamol" }
};

const DEMO_BARCODES = {
  "8901148000650": { name: "Dolo 650", ref: "paracetamol", strength: "650 mg", form: "Tablet", qty: 15, unit: "tablets", low: 4, rx: false },
  "8901058000405": { name: "Pan 40", ref: "pantoprazole", strength: "40 mg", form: "Tablet", qty: 15, unit: "tablets", low: 4, rx: true },
  "8901425000102": { name: "Cetzine", ref: "cetirizine", strength: "10 mg", form: "Tablet", qty: 10, unit: "tablets", low: 3, rx: false },
  "8901030801020": { name: "Crocin", ref: "paracetamol", strength: "500 mg", form: "Tablet", qty: 15, unit: "tablets", low: 4, rx: false },
  "8901491100120": { name: "ORS sachets", ref: "ors", strength: "21.8 g", form: "Sachet", qty: 5, unit: "sachets", low: 2, rx: false },
  "0305730150205": { name: "Ibuprofen 200", ref: "ibuprofen", strength: "200 mg", form: "Tablet", qty: 24, unit: "tablets", low: 6, rx: false },
  "305730150205": { name: "Ibuprofen 200", ref: "ibuprofen", strength: "200 mg", form: "Tablet", qty: 24, unit: "tablets", low: 6, rx: false }
};
