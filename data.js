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
      name: "पैरासिटामोल (एसिटामिनोफेन)",
      storageNote: "सामान्य तापमान पर सूखी और ठंडी जगह रखें; भाप, नमी और धूप से बचाएँ।",
      uses: "हल्के से मध्यम दर्द से राहत और बुखार कम करने के लिए।",
      warnings: [
        "अधिक मात्रा लिवर को गंभीर नुकसान पहुँचा सकती है।",
        "पैरासिटामोल वाली दो अलग-अलग दवाएँ एक साथ न लें।",
        "यदि लिवर की बीमारी हो, नियमित शराब पीते हों, गर्भवती हों या स्तनपान कराती हों तो डॉक्टर को बताएँ।"
      ]
    },
    mr: {
      name: "पॅरासिटामॉल (अ‍ॅसिटामिनोफेन)",
      storageNote: "खोलीच्या सामान्य तापमानाला कोरड्या आणि थंड जागी ठेवा; ओलावा व उष्णतेपासून दूर ठेवा.",
      uses: "सौम्य ते मध्यम वेदना कमी करण्यासाठी आणि ताप उतरवण्यासाठी.",
      warnings: [
        "जास्त प्रमाणामुळे यकृताला गंभीर इजा होऊ शकते.",
        "पॅरासिटामॉल असलेली दोन उत्पादने एकत्र घेऊ नका.",
        "यकृताचा आजार असल्यास, नियमित मद्यपान करत असल्यास, गर्भवती किंवा स्तनपान देत असल्यास डॉक्टरांना सांगा."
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
      name: "सेटिरिज़ीन",
      storageNote: "नमी और भाप से दूर ठंडी, सूखी जगह पर बंद पैक में रखें।",
      uses: "एलर्जी के लक्षण जैसे छींक, बहती नाक, आँखों की खुजली और पित्ती से राहत के लिए।",
      warnings: [
        "इससे नींद या सुस्ती आ सकती है। गाड़ी चलाते समय सावधानी रखें और शराब से बचें।",
        "किडनी या लिवर की बीमारी, गर्भावस्था या स्तनपान के बारे में डॉक्टर को बताएँ।",
        "लंबे समय तक लेने के बाद बंद करने पर तेज खुजली हो सकती है।"
      ]
    },
    mr: {
      name: "सेटिरीझिन",
      storageNote: "ओलावा व वाफेपासून दूर थंड, कोरड्या जागी घट्ट बंद ठेवा.",
      uses: "शिंका येणे, नाक वाहणे, डोळ्यांना खाज सुटणे व अंगावर पित्त उठणे या अ‍ॅलर्जीच्या लक्षणांवर आराम देण्यासाठी.",
      warnings: [
        "यामुळे झोप किंवा गुंगी येऊ शकते. वाहन चालवताना काळजी घ्या आणि मद्यपान टाळा.",
        "मूत्रपिंड किंवा यकृताचा आजार, गर्भधारणा किंवा स्तनपान याबाबत डॉक्टरांना सांगा.",
        "दीर्घकाळ वापरानंतर बंद केल्यास तीव्र खाज येऊ शकते."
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
      name: "पैंटोप्राज़ोल",
      storageNote: "असली पत्ते (ब्लिस्टर) में सूखी जगह रखें; नमी से गोली खराब हो सकती है।",
      uses: "एसिड रिफ्लक्स (GERD) और पेट में अधिक एसिड बनने की स्थिति के लिए।",
      warnings: [
        "कुछ दवाएँ और आयरन सप्लीमेंट इसके साथ असर बदल सकते हैं।",
        "लंबे समय तक या अधिक खुराक से हड्डी टूटने का खतरा बढ़ सकता है।",
        "65 वर्ष से अधिक उम्र के लोगों को डॉक्टर से जोखिम पर बात करनी चाहिए।"
      ]
    },
    mr: {
      name: "पँटोप्राझोल",
      storageNote: "मूळ ब्लिस्टर पॅकमध्ये कोरड्या जागी ठेवा; ओलाव्यामुळे गोळ्या खराब होतात.",
      uses: "अ‍ॅसिड रिफ्लक्स (GERD) आणि पोटात जास्त आम्ल तयार होण्याच्या त्रासावर.",
      warnings: [
        "काही औषधे आणि आयर्न सप्लिमेंट्स याच्याशी प्रतिक्रिया देऊ शकतात.",
        "दीर्घकाळ किंवा जास्त मात्रेने हाडे ठिसूळ होण्याचा धोका वाढू शकतो.",
        "65 वर्षे किंवा त्यापेक्षा जास्त वयाच्या व्यक्तींनी डॉक्टरांचा सल्ला घ्यावा."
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
      name: "मेटफॉर्मिन",
      storageNote: "गर्मी और नमी से दूर सूखे, बंद डिब्बे या पत्ते में सामान्य तापमान पर रखें।",
      uses: "टाइप 2 डायबिटीज़ में ब्लड शुगर कम करने के लिए। टाइप 1 डायबिटीज़ में उपयोग नहीं होता।",
      warnings: [
        "दुर्लभ मामलों में लैक्टिक एसिडोसिस हो सकता है, जो जानलेवा है। किडनी रोग और अधिक शराब से खतरा बढ़ता है।",
        "असामान्य थकान, उल्टी या तेज गहरी सांस लेने पर तुरंत डॉक्टर से मिलें।",
        "सर्जरी या कॉन्ट्रास्ट डाई वाले स्कैन से पहले डॉक्टर को बताएँ।"
      ]
    },
    mr: {
      name: "मेटफॉर्मिन",
      storageNote: "उष्णता आणि ओलाव्यापासून दूर कोरड्या जागी खोलीच्या तापमानाला ठेवा.",
      uses: "टाईप 2 मधुमेहामध्ये रक्तातील साखर नियंत्रित करण्यासाठी. टाईप 1 मधुमेहासाठी वापरले जात नाही.",
      warnings: [
        "क्वचित प्रसंगी लॅक्टिक अ‍ॅसिडोसिस होऊ शकतो, जो धोकादायक असतो. मूत्रपिंडाचा आजार व जास्त मद्यपानामुळे धोका वाढतो.",
        "असामान्य थकवा, उलट्या किंवा जलद व खोल श्वास लागल्यास त्वरित वैद्यकीय मदत घ्या.",
        "शस्त्रक्रिया किंवा कॉन्ट्रास्ट डाय स्कॅनपूर्वी डॉक्टरांना सांगा."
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
      name: "एम्लोडिपिन",
      storageNote: "तेज़ रोशनी और नमी से दूर सामान्य तापमान पर रखें।",
      uses: "उच्च रक्तचाप (हाई बीपी), कुछ प्रकार के सीने के दर्द (एंजाइना) और हृदय धमनी रोग के लिए।",
      warnings: [
        "तबीयत ठीक लगने पर भी डॉक्टर से पूछे बिना दवा बंद न करें।",
        "दिल या लिवर की बीमारी, गर्भावस्था या स्तनपान के बारे में डॉक्टर को बताएँ।",
        "सीने में तेज दर्द, बेहोशी या तेज धड़कन होने पर तुरंत आपातकालीन मदद लें।"
      ]
    },
    mr: {
      name: "अ‍ॅम्लोडिपिन",
      storageNote: "थेट प्रकाश आणि ओलाव्यापासून दूर सामान्य तापमानाला ठेवा.",
      uses: "उच्च रक्तदाब, काही प्रकारच्या छातीतील वेदना (अँजायना) आणि हृदयविकारांसाठी.",
      warnings: [
        "बरे वाटत असले तरी डॉक्टरांशी बोलल्याशिवाय औषध बंद करू नका.",
        "हृदय किंवा यकृताचा आजार, गर्भधारणा किंवा स्तनपानाबद्दल डॉक्टरांना सांगा.",
        "छातीत तीव्र दुखणे, चक्कर येणे किंवा हृदयाचे ठोके वाढल्यास तात्काळ मदत घ्या."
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
      name: "ओरल रिहाइड्रेशन साल्ट (ORS)",
      storageNote: "बिना खुले पाउच पूरी तरह सूखी जगह रखें; घोल बनने के 24 घंटे बाद बचा घोल फेंक दें।",
      uses: "दस्त के कारण होने वाली पानी की कमी (डिहाइड्रेशन) को रोकने और ठीक करने के लिए।",
      warnings: [
        "पाउच पर लिखे निर्देशों के अनुसार ही ठीक मात्रा में पानी मिलाएँ।",
        "उल्टी होने पर 10 मिनट रुकें, फिर छोटे-छोटे घूँट पिलाते रहें।",
        "गंभीर पानी की कमी के लक्षण दिखें तो तुरंत डॉक्टर के पास ले जाएँ।"
      ]
    },
    mr: {
      name: "ओरल रिहायड्रेशन सॉल्ट्स (ORS)",
      storageNote: "न उघडलेले पाऊच पूर्णपणे कोरड्या जागी ठेवा; तयार केलेले द्रावण 24 तासांनंतर टाकून द्या.",
      uses: "अतिसारामुळे होणारी शरीरातील पाण्याची कमतरता टाळण्यासाठी व भरून काढण्यासाठी.",
      warnings: [
        "पाऊचवरील सूचनेप्रमाणेच अचूक पाण्यात मिसळा.",
        "उलट्या होत असल्यास 10 मिनिटे थांबा, नंतर थोड्या-थोड्या घोटांनी द्या.",
        "तीव्र निर्जलीकरणाची लक्षणे दिसल्यास तात्काळ वैद्यकीय मदत घ्या."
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
      name: "इबुप्रोफेन",
      storageNote: "नमी और गर्मी से दूर बंद डिब्बे या पत्ते में सामान्य तापमान पर रखें।",
      uses: "बुखार कम करने और हल्के से मध्यम दर्द या सूजन से राहत के लिए।",
      warnings: [
        "NSAID दवाएँ पेट में अल्सर, रक्तस्राव, किडनी या हृदय संबंधी जोखिम बढ़ा सकती हैं।",
        "डॉक्टर की सलाह के बिना अन्य NSAID (जैसे डाइक्लोफेनाक) के साथ न लें।",
        "पेट के अल्सर, किडनी/दिल की बीमारी, अस्थमा या गर्भावस्था के बारे में डॉक्टर को बताएँ।"
      ]
    },
    mr: {
      name: "इबुप्रोफेन",
      storageNote: "ओलावा आणि उष्णतेपासून दूर बंद डब्यात सामान्य तापमानाला ठेवा.",
      uses: "ताप कमी करण्यासाठी आणि सौम्य ते मध्यम वेदना व सूज कमी करण्यासाठी.",
      warnings: [
        "NSAID औषधांमुळे पोटातील अल्सर, रक्तस्त्राव, मूत्रपिंड किंवा हृदयाचा धोका वाढू शकतो.",
        "डॉक्टरांच्या सल्ल्याशिवाय इतर NSAID औषधांसोबत (उदा. डायक्लोफेनॅक) घेऊ नका.",
        "पोटाचा अल्सर, मूत्रपिंड/हृदयरोग, दमा किंवा गर्भधारणेबद्दल डॉक्टरांना सांगा."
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
      name: "एज़िथ्रोमाइसिन",
      storageNote: "गोलियों को सूखी जगह रखें; सिरप या घोल की बोतल पर भंडारण निर्देश पढ़ें।",
      uses: "डॉक्टर द्वारा बताए गए जीवाणु (बैक्टीरियल) संक्रमण के लिए एंटीबायोटिक। वायरल सर्दी-जुकाम में काम नहीं करती।",
      warnings: [
        "एंटीबायोटिक केवल डॉक्टर की पर्ची पर ही लें; बची हुई गोलियाँ अपने मन से न खाएँ।",
        "दुर्लभ मामलों में हृदय की लय या लिवर पर असर डाल सकती है।",
        "गंभीर दस्त, दाने, पीलिया या अनियमित धड़कन होने पर डॉक्टर से मिलें।"
      ]
    },
    mr: {
      name: "अ‍ॅझिथ्रोमायसिन",
      storageNote: "गोळ्या कोरड्या जागी ठेवा; पातळ औषध असल्यास बाटलीवरील सूचना तपासा.",
      uses: "डॉक्टरांनी लिहून दिलेल्या जिवाणू संसर्गावरील अँटीबायोटिक. व्हायरल सर्दी किंवा फ्लूवर उपयुक्त नाही.",
      warnings: [
        "डॉक्टरांच्या सल्ल्याशिवाय उरलेली अँटीबायोटिक औषधे स्वतःहून घेऊ नका.",
        "क्वचित हृदयाच्या ठोक्यांवर किंवा यकृतावर परिणाम होऊ शकतो.",
        "तीव्र अतिसार, पुरळ, कावीळ किंवा अनियमित ठोके जाणवल्यास वैद्यकीय मदत घ्या."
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
      name: "एमोक्सिसिलिन",
      storageNote: "कैप्सूल/गोलियाँ सूखी जगह रखें; पानी मिला सिरप अक्सर फ्रिज में रखना होता है और 7–14 दिन में खराब हो जाता है।",
      uses: "जीवाणु संक्रमण के इलाज के लिए पेनिसिलिन वर्ग की एंटीबायोटिक (केवल डॉक्टर की सलाह से)।",
      warnings: [
        "यदि पेनिसिलिन या सेफलोस्पोरिन से एलर्जी है तो उपयोग न करें।",
        "बिना डॉक्टर की जांच के बची हुई एंटीबायोटिक न लें।",
        "सांस लेने में कठिनाई, चेहरे/गले में सूजन या तेज दाने होने पर तुरंत मदद लें।"
      ]
    },
    mr: {
      name: "अ‍ॅमॉक्सिसिलिन",
      storageNote: "कॅप्सूल/गोळ्या कोरड्या जागी ठेवा; पाण्यात मिसळलेले लिक्विड बहुधा फ्रिजमध्ये ठेवावे लागते व 7–14 दिवसांत संपवावे लागते.",
      uses: "डॉक्टरांच्या सल्ल्यानुसार जिवाणू संसर्गावर वापरले जाणारे पेनिसिलिन गटातील अँटीबायोटिक.",
      warnings: [
        "पेनिसिलिन किंवा सेफॅलोस्पोरिनची अ‍ॅलर्जी असल्यास वापरू नका.",
        "वैद्यकीय तपासणीशिवाय उरलेली अँटीबायोटिक्स घेऊ नका.",
        "श्वास घेण्यास त्रास, चेहरा/घसा सुजणे किंवा तीव्र पुरळ आल्यास तात्काळ मदत घ्या."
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
      name: "ओमेप्राज़ोल",
      storageNote: "नमी और सीधी गर्मी से दूर बंद पत्ते या डिब्बे में रखें।",
      uses: "सीने में जलन, एसिडिटी (GERD) और पेट के अल्सर के लिए।",
      warnings: [
        "खून पतला करने वाली दवाओं (जैसे क्लोपिडोग्रेल) के साथ इसका असर बदल सकता है।",
        "लंबे समय तक उपयोग से मैग्नीशियम या विटामिन B12 कम हो सकता है।",
        "निगलने में परेशानी, काला मल या बिना कारण वजन घटने पर डॉक्टर को दिखाएँ।"
      ]
    },
    mr: {
      name: "ओमेप्राझोल",
      storageNote: "ओलावा आणि थेट उष्णतेपासून दूर घट्ट बंद ठेवा.",
      uses: "छातीत जळजळ, अ‍ॅसिड रिफ्लक्स (GERD) आणि पोटाच्या अल्सरसाठी.",
      warnings: [
        "रक्त पातळ करणाऱ्या औषधांशी (उदा. क्लोपिडोग्रेल) प्रतिक्रिया होऊ शकते.",
        "दीर्घकाळ वापराने मॅग्नेशियम किंवा व्हिटॅमिन B12 कमी होऊ शकते.",
        "गिळण्यास त्रास, काळी शौच किंवा कारण नसताना वजन घटल्यास डॉक्टरांना भेटा."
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
      storageNote: "जेल ट्यूब का ढक्कन कसकर बंद रखें और 25°C से नीचे रखें; फ्रीज न करें।",
      uses: "जोड़ों या मांसपेशियों के दर्द, जकड़न और सूजन से राहत के लिए।",
      warnings: [
        "कटी, छिली या संक्रमित त्वचा पर जेल न लगाएँ और आँखों से बचाएँ।",
        "डॉक्टर की सलाह के बिना अन्य दर्द निवारक गोलियों के साथ न मिलाएँ।",
        "जेल लगाने के बाद हाथ धो लें।"
      ]
    },
    mr: {
      name: "डायक्लोफेनॅक (जेल / गोळी)",
      storageNote: "जेलची ट्यूब घट्ट बंद ठेवा व 25°C पेक्षा कमी तापमानाला ठेवा; गोठवू नका.",
      uses: "सांधे किंवा स्नायूंच्या वेदना, ताठरपणा आणि सुजेवर आराम देण्यासाठी.",
      warnings: [
        "जखम झालेल्या किंवा फाटलेल्या त्वचेवर जेल लावू नका आणि डोळ्यांपासून दूर ठेवा.",
        "डॉक्टरांच्या सल्ल्याशिवाय इतर वेदनाशामक गोळ्यांसोबत वापरू नका.",
        "जेल लावल्यानंतर हात स्वच्छ धुवा."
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
      name: "एटोरवास्टेटिन",
      storageNote: "सूखे, बंद पैक में सामान्य तापमान पर रखें।",
      uses: "खराब कोलेस्ट्रॉल कम करने और दिल के दौरे व स्ट्रोक के खतरे को घटाने के लिए।",
      warnings: [
        "मांसपेशियों में बिना कारण दर्द या कमजोरी हो तो डॉक्टर को बताएँ।",
        "अधिक चकोतरा (ग्रेपफ्रूट) जूस से बचें और शराब के बारे में डॉक्टर से बात करें।",
        "गर्भावस्था या स्तनपान के दौरान उपयोग न करें।"
      ]
    },
    mr: {
      name: "अ‍ॅटोरव्हास्टॅटिन",
      storageNote: "कोरड्या, बंद पॅकमध्ये खोलीच्या तापमानाला ठेवा.",
      uses: "कोलेस्टेरॉल कमी करण्यासाठी आणि हृदयविकाराचा झटका व पक्षाघाताचा धोका कमी करण्यासाठी.",
      warnings: [
        "स्नायूंमध्ये कारण नसताना वेदना किंवा अशक्तपणा जाणवल्यास डॉक्टरांना सांगा.",
        "जास्त ग्रेपफ्रूट ज्यूस टाळा आणि मद्यपानाबाबत डॉक्टरांचा सल्ला घ्या.",
        "गर्भधारणेदरम्यान किंवा स्तनपान करताना वापरू नका."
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
      name: "लोपरामाइड",
      storageNote: "नमी से दूर सामान्य तापमान पर रखें।",
      uses: "अचानक दस्त को रोकने के लिए अल्पकालिक मदद (यह ORS की जगह नहीं लेता)।",
      warnings: [
        "तेज बुखार या मल में खून होने पर इसका उपयोग न करें — डॉक्टर से मिलें।",
        "छोटे बच्चों को डॉक्टर की सलाह के बिना न दें।",
        "पानी की कमी से बचने के लिए ORS या तरल पदार्थ पीते रहें।"
      ]
    },
    mr: {
      name: "लोपेरामाइड",
      storageNote: "ओलाव्यापासून दूर खोलीच्या तापमानाला ठेवा.",
      uses: "अचानक सुरू झालेल्या जुलाबावर तात्पुरते नियंत्रण ठेवण्यासाठी (ही ORS ची जागा घेत नाही).",
      warnings: [
        "तीव्र ताप किंवा शौचातून रक्त येत असल्यास वापरू नका — डॉक्टरांना भेटा.",
        "लहान मुलांना डॉक्टरांच्या सल्ल्याशिवाय देऊ नका.",
        "निर्जलीकरण टाळण्यासाठी ORS किंवा द्रव पदार्थ घेत राहा."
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
      name: "फेक्सोफेनाडिन",
      storageNote: "नमी से बचाकर सामान्य तापमान पर रखें।",
      uses: "मौसमी एलर्जी और पित्ती से राहत के लिए (कम नींद लाने वाली दवा)।",
      warnings: [
        "फलों का जूस (सेब, संतरा, चकोतरा) और कुछ एंटासिड इसका असर कम कर सकते हैं।",
        "किडनी रोग, गर्भावस्था या स्तनपान में डॉक्टर से पूछें।"
      ]
    },
    mr: {
      name: "फेक्सोफेनाडिन",
      storageNote: "ओलाव्यापासून सुरक्षित व खोलीच्या तापमानाला ठेवा.",
      uses: "हंगामी अ‍ॅलर्जी आणि पित्त उठण्यावर आराम देण्यासाठी (कमी गुंगी येणारे औषध).",
      warnings: [
        "फळांचे रस (सफरचंद, संत्रे, ग्रेपफ्रूट) आणि काही अँटासिड्स याचा परिणाम कमी करू शकतात.",
        "मूत्रपिंडाचा आजार, गर्भधारणा किंवा स्तनपान असल्यास डॉक्टरांचा सल्ला घ्या."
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
      name: "ओन्डेनसेट्रॉन",
      storageNote: "सूखी जगह रखें; मुंह में घुलने वाली गोली उपयोग से ठीक पहले ही पत्ते से निकालें।",
      uses: "डॉक्टर की सलाह पर मतली और उल्टी रोकने के लिए।",
      warnings: [
        "हृदय रोग या इलेक्ट्रोलाइट की कमी वाले लोगों में हृदय की लय प्रभावित हो सकती है।",
        "यदि पानी भी न टिके या चक्कर आएँ तो तुरंत डॉक्टर के पास जाएँ।"
      ]
    },
    mr: {
      name: "ओन्डेनसेट्रॉन",
      storageNote: "कोरड्या जागी ठेवा; तोंडात विरघळणाऱ्या गोळ्या वापरण्यापूर्वीच पॅकमधून काढा.",
      uses: "डॉक्टरांच्या सल्ल्याने मळमळ आणि उलट्या रोखण्यासाठी.",
      warnings: [
        "हृदयविकार किंवा क्षारांच्या कमतरतेत हृदयाच्या लयीवर परिणाम होऊ शकतो.",
        "पाणीही पोटात राहत नसल्यास किंवा चक्कर येत असल्यास त्वरित वैद्यकीय मदत घ्या."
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
      name: "डेक्सट्रोमेथॉर्फन",
      storageNote: "बोतल का ढक्कन कसकर बंद रखें और सामान्य तापमान पर रखें।",
      uses: "सूखी खांसी से अस्थायी राहत के लिए (बलगम वाली खांसी के लिए नहीं)।",
      warnings: [
        "छोटे बच्चों को डॉक्टर की सलाह के बिना खांसी की दवा न दें।",
        "लेबल ध्यान से पढ़ें — कई खांसी के सिरप में एक से अधिक दवाएँ मिली होती हैं।",
        "कुछ मानसिक स्वास्थ्य दवाओं के साथ लेने से पहले डॉक्टर से पूछें।"
      ]
    },
    mr: {
      name: "डेक्स्ट्रोमेथॉर्फन",
      storageNote: "बाटलीचे झाकण घट्ट बंद करून सामान्य तापमानाला ठेवा.",
      uses: "कोरड्या खोकल्यावर तात्पुरत्या आरामासाठी (कफाच्या खोकल्यासाठी नाही).",
      warnings: [
        "लहान मुलांना डॉक्टरांच्या सल्ल्याशिवाय खोकल्याची औषधे देऊ नका.",
        "लेबल काळजीपूर्वक वाचा — अनेक खोकल्याच्या सिरपमध्ये एकापेक्षा जास्त घटक असतात.",
        "काही औषधांसोबत घेण्यापूर्वी डॉक्टरांचा सल्ला घ्या."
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
      name: "लुब्रिकेटिंग आई ड्रॉप्स (आर्टिफिशियल टियर्स)",
      storageNote: "ड्रॉपर की नोक साफ रखें; खुलने के 28 दिन बाद अधिकांश आई ड्रॉप्स फेंक देनी चाहिए।",
      uses: "आँखों के सूखेपन और हल्की जलन से राहत के लिए।",
      warnings: [
        "ड्रॉपर की नोक को आँख, उँगली या किसी भी सतह से न छुएँ।",
        "परिवार के किसी अन्य सदस्य के साथ अपनी आई ड्रॉप साझा न करें।",
        "आँख में दर्द, धुंधला दिखना या 72 घंटे से अधिक लाली रहे तो डॉक्टर को दिखाएँ।"
      ]
    },
    mr: {
      name: "लुब्रिकेटिंग आय ड्रॉप्स (कृत्रिम अश्रू)",
      storageNote: "ड्रॉपरची टीप स्वच्छ ठेवा; उघडल्यानंतर 28 दिवसांनी बहुतेक आय ड्रॉप्स टाकून द्यावे लागतात.",
      uses: "डोळ्यांतील कोरडेपणा आणि सौम्य जळजळ कमी करण्यासाठी.",
      warnings: [
        "ड्रॉपरची टीप डोळ्याला, बोटाला किंवा कोणत्याही पृष्ठभागाला लागू देऊ नका.",
        "कुटुंबातील इतरांसोबत आय ड्रॉप्स शेअर करू नका.",
        "डोळे दुखणे, दृष्टी धूसर होणे किंवा 72 तासांपेक्षा जास्त लालसरपणा असल्यास डॉक्टरांना दाखवा."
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
