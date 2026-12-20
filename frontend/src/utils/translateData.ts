import { TRANSLATIONS } from '../data/translations';
import { LanguagePreference, NotificationItem } from '../data/types';
import { formatDateShort } from './format';

type LangMap = Record<LanguagePreference, string>;

const SOIL_MAP: Record<string, LangMap> = {
  'Red Soil': { en: 'Red Soil', te: 'ఎర్ర నేల', hi: 'लाल मिट्टी' },
  'Clay Soil': { en: 'Clay Soil', te: 'బంకమట్టి నేల', hi: 'चिकनी मिट्टी' },
  'Black Cotton & Clay Loam': {
    en: 'Black Cotton & Clay Loam',
    te: 'నల్లరేగడి & బంకమట్టి లోమ్',
    hi: 'काली कपास व दोमट मिट्टी',
  },
  'Alluvial Paddy Loam': {
    en: 'Alluvial Paddy Loam',
    te: 'ఒండ్రు వరి లోమ్ నేల',
    hi: 'जलोढ़ धान दोमट मिट्टी',
  },
  'Red Sandy Loam': {
    en: 'Red Sandy Loam',
    te: 'ఎర్ర ఇసుక లోమ్ నేల',
    hi: 'लाल बलुई दोमट मिट्टी',
  },
  'Delta Clay Loam': {
    en: 'Delta Clay Loam',
    te: 'డెల్టా బంకమట్టి లోమ్',
    hi: 'डेल्टा चिकनी दोमट मिट्टी',
  },
  'Black Cotton': {
    en: 'Black Cotton',
    te: 'నల్లరేగడి నేల',
    hi: 'काली कपास मिट्टी',
  },
};

const IRRIGATION_MAP: Record<string, LangMap> = {
  'Drip Irrigation': { en: 'Drip Irrigation', te: 'బిందు సేద్యం', hi: 'ड्रिप सिंचाई' },
  Drip: { en: 'Drip', te: 'బిందు సేద్యం', hi: 'ड्रिप सिंचाई' },
  'Drip + Canal': { en: 'Drip + Canal', te: 'బిందు సేద్యం + కాలువ', hi: 'ड्रिप + नहर' },
  'Canal Gravity Irrigation': {
    en: 'Canal Gravity Irrigation',
    te: 'కాలువ పారుదల నీటిపారుదల',
    hi: 'नहर गुरुत्वाकर्षण सिंचाई',
  },
  'Borewell Drip': { en: 'Borewell Drip', te: 'బోరుబావి బిందు సేద్యం', hi: 'बोरवेल ड्रिप' },
  'Rainfed + Micro-Sprinkler': {
    en: 'Rainfed + Micro-Sprinkler',
    te: 'వర్షాధారం + మైక్రో స్ప్రింక్లర్',
    hi: 'वर्षा आधारित + माइक्रो-स्प्रिंकलर',
  },
};

const DISTRICT_MAP: Record<string, LangMap> = {
  'All AP Regions': { en: 'All AP Regions', te: 'అన్ని AP ప్రాంతాలు', hi: 'सभी AP क्षेत्र' },
  Anakapalli: { en: 'Anakapalli', te: 'అనకాపల్లి', hi: 'अनकापल्ली' },
  Guntur: { en: 'Guntur', te: 'గుంటూరు', hi: 'गुंटूर' },
  Krishna: { en: 'Krishna', te: 'కృష్ణా', hi: 'कृष्णा' },
  NTR: { en: 'NTR', te: 'ఎన్‌టిఆర్', hi: 'एनटीआर' },
  Palnadu: { en: 'Palnadu', te: 'పల్నాడు', hi: 'पलनाडु' },
  Bapatla: { en: 'Bapatla', te: 'బాపట్ల', hi: 'बापटला' },
  Prakasam: { en: 'Prakasam', te: 'ప్రకాశం', hi: 'प्रकाशम' },
  Nellore: { en: 'Nellore', te: 'నెల్లూరు', hi: 'नेल्लोर' },
  'East Godavari': { en: 'East Godavari', te: 'తూర్పు గోదావరి', hi: 'पूर्वी गोदावरी' },
  'West Godavari': { en: 'West Godavari', te: 'పశ్చిమ గోదావరి', hi: 'पश्चिमी गोदावरी' },
  Kakinada: { en: 'Kakinada', te: 'కాకినాడ', hi: 'काकीनाडा' },
  Konaseema: { en: 'Konaseema', te: 'కోనసీమ', hi: 'कोनसीमा' },
  Eluru: { en: 'Eluru', te: 'ఏలూరు', hi: 'एलुरु' },
  Visakhapatnam: { en: 'Visakhapatnam', te: 'విశాఖపట్నం', hi: 'विशाखापत्तनम' },
  Vizianagaram: { en: 'Vizianagaram', te: 'విజయనగరం', hi: 'विजयनगरम' },
  Srikakulam: { en: 'Srikakulam', te: 'శ్రీకాకుళం', hi: 'श्रीकाकुलम' },
  Anantapur: { en: 'Anantapur', te: 'అనంతపురం', hi: 'अनंतपुर' },
  Kurnool: { en: 'Kurnool', te: 'కర్నూలు', hi: 'कर्नूल' },
  Nandyal: { en: 'Nandyal', te: 'నంద్యాల', hi: 'नंद्याल' },
  Kadapa: { en: 'Kadapa', te: 'కడప', hi: 'कडपा' },
  Tirupati: { en: 'Tirupati', te: 'తిరుపతి', hi: 'तिरुपति' },
  Chittoor: { en: 'Chittoor', te: 'చిత్తూరు', hi: 'चित्तूर' },
  Vijayawada: { en: 'Vijayawada', te: 'విజయవాడ', hi: 'विजयवाड़ा' },
  Vuyyuru: { en: 'Vuyyuru', te: 'ఉయ్యూరు', hi: 'वुय्युरु' },
  Ongole: { en: 'Ongole', te: 'ఒంగోలు', hi: 'ओंगोल' },
  Tenali: { en: 'Tenali', te: 'తెనాలి', hi: 'तेनाली' },
  Chilakaluripet: { en: 'Chilakaluripet', te: 'చిలకలూరిపేట', hi: 'चिलकलुरिपेट' },
  'Andhra Pradesh': { en: 'Andhra Pradesh', te: 'ఆంధ్రప్రదేశ్', hi: 'आंध्र प्रदेश' },
};

const ROLE_STAGE_MAP: Record<string, LangMap> = {
  farmer: { en: 'Farmer', te: 'రైతు', hi: 'किसान' },
  buyer: { en: 'Buyer', te: 'కొనుగోలుదారు', hi: 'खरीदार' },
  aggregator: { en: 'Aggregator', te: 'అగ్రిగేటర్', hi: 'एग्रीगेटर' },
  transporter: { en: 'Transporter', te: 'రవాణాదారు', hi: 'ट्रांसपोर्टर' },
  retailer: { en: 'Retailer', te: 'రిటైలర్', hi: 'रिटेलर' },
  harvest: { en: 'Farm Harvest', te: 'పొలం కోత', hi: 'खेत कटाई' },
  admin: { en: 'Admin', te: 'అడ్మిన్', hi: 'एडमिन' },
};

const EXTRA_STATUS_MAP: Record<string, LangMap> = {
  Genuine: { en: 'Genuine', te: 'అసలైనది', hi: 'असली' },
  'No Handovers Yet': { en: 'No Handovers Yet', te: 'ఇంకా హ్యాండోవర్లు లేవు', hi: 'अभी कोई हैंडओवर नहीं' },
  'At Farm': { en: 'At Farm', te: 'పొలం వద్ద ఉంది', hi: 'खेत पर है' },
  Warning: { en: 'Warning', te: 'హెచ్చరిక', hi: 'चेतावनी' },
  Tampered: { en: 'Tampered', te: 'మార్పు జరిగింది', hi: 'छेड़छाड़ हुई' },
  'Tamper Detected': { en: 'Tamper Detected', te: 'మార్పు గుర్తించబడింది', hi: 'छेड़छाड़ पाई गई' },
  Missed: { en: 'Missed', te: 'గుర్తించబడలేదు', hi: 'छूट गया' },
};

const PAYMENT_METHOD_MAP: Record<string, LangMap> = {
  'Online UPI / NetBanking': {
    en: 'Online UPI / NetBanking',
    te: 'ఆన్‌లైన్ UPI / నెట్‌బ్యాంకింగ్',
    hi: 'ऑनलाइन UPI / नेटबैंकिंग',
  },
  'Pay on Delivery': {
    en: 'Pay on Delivery',
    te: 'డెలివరీ వద్ద చెల్లింపు (COD)',
    hi: 'डिलीवरी पर भुगतान (COD)',
  },
};

const EXACT_PHRASE_MAP: Record<string, LangMap> = {
  'Nursery Transplanting': {
    en: 'Nursery Transplanting',
    te: 'నారు నాటడం',
    hi: 'नर्सरी रोपाई',
  },
  'Healthy Sannam S4 seedlings transplanted at 60cm row spacing.': {
    en: 'Healthy Sannam S4 seedlings transplanted at 60cm row spacing.',
    te: 'ఆరోగ్యకరమైన సన్నం S4 మొక్కలను 60 సెం.మీ వరుస దూరంలో నాటారు.',
    hi: 'स्वस्थ सन्नम S4 पौधों की 60 सेमी कतार दूरी पर रोपाई की गई।',
  },
  'Neem Cake & Drip Fertigation': {
    en: 'Neem Cake & Drip Fertigation',
    te: 'వేప పిండి & డ్రిప్ ఎరువుల సరఫరా',
    hi: 'नीम खली व ड्रिप उर्वरक सिंचाई',
  },
  'Basal organic manure and drip potassium schedule completed.': {
    en: 'Basal organic manure and drip potassium schedule completed.',
    te: 'ప్రాథమిక సేంద్రీయ ఎరువు మరియు డ్రిప్ పొటాష్ షెడ్యూల్ పూర్తయింది.',
    hi: 'आधार जैविक खाद और ड्रिप पोटाश कार्यक्रम पूर्ण हुआ।',
  },
  'Puddled Paddy Transplanting': {
    en: 'Puddled Paddy Transplanting',
    te: 'దమ్ము చేసిన పొలంలో వరి నాట్లు',
    hi: 'कीचड़ खेत में धान रोपाई',
  },
  'ANGRAU certified BPT-5204 seed lot transplanted after green manuring.': {
    en: 'ANGRAU certified BPT-5204 seed lot transplanted after green manuring.',
    te: 'పచ్చిరొట్ట ఎరువు తర్వాత ANGRAU ధృవీకరించిన BPT-5204 విత్తన నారు నాటారు.',
    hi: 'हरी खाद के बाद ANGRAU प्रमाणित BPT-5204 बीज की रोपाई की गई।',
  },
  'Panicle Initiation Check': {
    en: 'Panicle Initiation Check',
    te: 'కంకి ఏర్పడే దశ తనిఖీ',
    hi: 'बाली निकलने की अवस्था जांच',
  },
  'Uniform panicle emergence with 2 cm standing water depth.': {
    en: 'Uniform panicle emergence with 2 cm standing water depth.',
    te: '2 సెం.మీ నీటి మట్టంతో సమానంగా కంకులు బయటకు వచ్చాయి.',
    hi: '2 सेमी पानी स्तर के साथ समान रूप से बालियां निकलीं।',
  },
  'Ridge & Furrow Sowing': {
    en: 'Ridge & Furrow Sowing',
    te: 'బోదె & సాలు విత్తనం వేయడం',
    hi: 'मेंड़ और नाली विधि से बुवाई',
  },
  'Sown after light rain; pheromone traps installed at 5 per acre.': {
    en: 'Sown after light rain; pheromone traps installed at 5 per acre.',
    te: 'తేలికపాటి వర్షం తర్వాత విత్తారు; ఎకరాకు 5 ఫెరోమోన్ ట్రాప్‌లు అమర్చారు.',
    hi: 'हल्की बारिश के बाद बुवाई; प्रति एकड़ 5 फेरोमोन ट्रैप लगाए गए।',
  },
  'Field log updated.': {
    en: 'Field log updated.',
    te: 'పొలం లాగ్ నవీకరించబడింది.',
    hi: 'खेत लॉग अपडेट किया गया।',
  },
  'Sun-dried on clean tarpaulin sheets to 10.2% moisture; deep crimson pod colour.': {
    en: 'Sun-dried on clean tarpaulin sheets to 10.2% moisture; deep crimson pod colour.',
    te: 'శుభ్రమైన టార్పాలిన్‌పై 10.2% తేమకు ఎండబెట్టారు; గాఢమైన ఎరుపు కాయలు.',
    hi: 'साफ तिरपाल पर 10.2% नमी तक धूप में सुखाया गया; गहरी लाल मिर्च फलियां।',
  },
  'Clean low-moisture BPT-5204 raw paddy ready for millers and wholesale.': {
    en: 'Clean low-moisture BPT-5204 raw paddy ready for millers and wholesale.',
    te: 'మిల్లర్లు మరియు హోల్‌సేల్ కొనుగోలుకు సిద్ధంగా ఉన్న తక్కువ తేమ BPT-5204 వరి.',
    hi: 'मिलरों और थोक व्यापार के लिए तैयार साफ, कम नमी वाला BPT-5204 धान।',
  },
  'Dry first-picking long-staple kapash stored moisture-free.': {
    en: 'Dry first-picking long-staple kapash stored moisture-free.',
    te: 'తేమ లేకుండా నిల్వ చేసిన పొడవు పింజ మొదటి కోత పత్తి.',
    hi: 'नमी-रहित संग्रहित पहली तुड़ाई की लंबी रेशे वाली कपास।',
  },
  'Early second-sort lot dispatched to Vijayawada Spice Traders.': {
    en: 'Early second-sort lot dispatched to Vijayawada Spice Traders.',
    te: 'విజయవాడ స్పైస్ ట్రేడర్స్‌కు పంపిన రెండవ గ్రేడ్ మిరప లాట్.',
    hi: 'विजयवाड़ा स्पाइस ट्रेडर्स को भेजा गया द्वितीय ग्रेड लॉट।',
  },
  'Delivered to Heritage AgriMart ginning unit.': {
    en: 'Delivered to Heritage AgriMart ginning unit.',
    te: 'హెరిటేజ్ అగ్రిమార్ట్ జిన్నింగ్ యూనిట్‌కు డెలివరీ చేయబడింది.',
    hi: 'हेरिटेज एग्रीमार्ट जिनिंग यूनिट को डिलीवर किया गया।',
  },
  'Rabi-summer carryover lot sold cleanly.': {
    en: 'Rabi-summer carryover lot sold cleanly.',
    te: 'రబీ-వేసవి లాట్ పూర్తిగా విక్రయించబడింది.',
    hi: 'रबी-ग्रीष्मकालीन लॉट सफलतापूर्वक बेचा गया।',
  },
  'Clean raw paddy lot from Vuyyuru canal ayacut; low moisture.': {
    en: 'Clean raw paddy lot from Vuyyuru canal ayacut; low moisture.',
    te: 'ఉయ్యూరు కాలువ ఆయకట్టు నుండి తక్కువ తేమ గల స్వచ్ఛమైన వరి లాట్.',
    hi: 'वुय्युरु नहर क्षेत्र से कम नमी वाला स्वच्छ धान लॉट।',
  },
  'Long-staple clean kapas lot from Ongole black cotton belt.': {
    en: 'Long-staple clean kapas lot from Ongole black cotton belt.',
    te: 'ఒంగోలు నల్లరేగడి ప్రాంతం నుండి పొడవు పింజ పత్తి లాట్.',
    hi: 'ओंगोल काली कपास क्षेत्र से स्वच्छ लंबी रेशे वाली कपास।',
  },
  'First-pick sun-dried Guntur Sannam S4 (1,400 kg, 10.2% moisture).': {
    en: 'First-pick sun-dried Guntur Sannam S4 (1,400 kg, 10.2% moisture).',
    te: 'మొదటి కోత ఎండబెట్టిన గుంటూరు సన్నం S4 (1,400 కిలోలు, 10.2% తేమ).',
    hi: 'पहली तुड़ाई धूप में सुखाई गुंटूर सन्नम S4 (1,400 किग्रा, 10.2% नमी)।',
  },
  'Grade A moisture & aflatoxin check passed; 40 kg jute bags sealed.': {
    en: 'Grade A moisture & aflatoxin check passed; 40 kg jute bags sealed.',
    te: 'గ్రేడ్ A తేమ & నాణ్యత పరీక్ష ఉత్తీర్ణమైంది; 40 కిలోల గోనె సంచులు సీల్ చేయబడ్డాయి.',
    hi: 'ग्रेड A नमी और गुणवत्ता जांच सफल; 40 किग्रा जूट बोरियां सील की गईं।',
  },
  'Dry ventilated cargo dispatch; seal #CT-TR-884 intact.': {
    en: 'Dry ventilated cargo dispatch; seal #CT-TR-884 intact.',
    te: 'గాలి ప్రసరణ గల పొడి వాహన రవాణా; సీల్ #CT-TR-884 సురక్షితంగా ఉంది.',
    hi: 'हवादार सूखे वाहन से रवानगी; सील #CT-TR-884 सुरक्षित है।',
  },
  'Batch received at retail cold bay; QR passport verified for consumers.': {
    en: 'Batch received at retail cold bay; QR passport verified for consumers.',
    te: 'రిటైల్ శీతల గిడ్డంగికి చేరింది; వినియోగదారుల కోసం QR పాస్‌పోర్ట్ ధృవీకరించబడింది.',
    hi: 'खुदरा कोल्ड बे पर प्राप्त; उपभोक्ताओं के लिए QR पासपोर्ट सत्यापित।',
  },
  'Land & Seed Verified': { en: 'Land & Seed Verified', te: 'భూమి & విత్తనం ధృవీకరించబడింది', hi: 'भूमि व बीज सत्यापित' },
  'Crop Care & Residue-Safe Spray Log': {
    en: 'Crop Care & Residue-Safe Spray Log',
    te: 'పంట సంరక్షణ & సురక్షిత పిచికారీ లాగ్',
    hi: 'फसल देखभाल व सुरक्षित छिड़काव लॉग',
  },
  'First Pick Harvest & Sun Drying': {
    en: 'First Pick Harvest & Sun Drying',
    te: 'మొదటి కోత & ఎండబెట్టడం',
    hi: 'पहली तुड़ाई व धूप में सुखाना',
  },
  'Quality Graded & QR Sealed': {
    en: 'Quality Graded & QR Sealed',
    te: 'నాణ్యత గ్రేడింగ్ & QR సీలింగ్',
    hi: 'गुणवत्ता ग्रेडिंग व QR सीलिंग',
  },
  'Open for Direct Buyer Handover': {
    en: 'Open for Direct Buyer Handover',
    te: 'నేరుగా కొనుగోలుదారు హ్యాండోవర్‌కు సిద్ధం',
    hi: 'सीधे खरीदार हैंडओवर के लिए उपलब्ध',
  },
  'Paddy Transplanted': { en: 'Paddy Transplanted', te: 'వరి నాట్లు పూర్తయ్యాయి', hi: 'धान रोपाई पूर्ण' },
  'Combine Harvest & Winnowing': {
    en: 'Combine Harvest & Winnowing',
    te: 'కోత & తూర్పారబట్టడం',
    hi: 'कटाई व ओसाई',
  },
  'QR Lot Tagged & Packed': {
    en: 'QR Lot Tagged & Packed',
    te: 'QR లాట్ ట్యాగింగ్ & ప్యాకింగ్',
    hi: 'QR लॉट टैगिंग व पैकिंग',
  },
  'Sowing Logged': { en: 'Sowing Logged', te: 'విత్తనం నమోదు', hi: 'बुवाई दर्ज' },
  'First Picking & Baling': {
    en: 'First Picking & Baling',
    te: 'మొదటి కోత & బేలింగ్',
    hi: 'पहली तुड़ाई व गांठ बनाना',
  },
  'Harvest & Grading': { en: 'Harvest & Grading', te: 'కోత & గ్రేడింగ్', hi: 'कटाई व ग्रेडिंग' },
  'Harvest & Moisture Tested': {
    en: 'Harvest & Moisture Tested',
    te: 'కోత & తేమ పరీక్ష',
    hi: 'कटाई व नमी जांच',
  },
  'Harvest & Ginning Grade A': {
    en: 'Harvest & Ginning Grade A',
    te: 'కోత & గ్రేడ్ A జిన్నింగ్',
    hi: 'कटाई व ग्रेड A जिनिंग',
  },
  'Uploaded Land Record': {
    en: 'Uploaded Land Record',
    te: 'అప్‌లోడ్ చేసిన భూమి పత్రం',
    hi: 'अपलोड किया गया भूमि दस्तावेज़',
  },
  'Quality Mismatch': { en: 'Quality Mismatch', te: 'నాణ్యత తేడా', hi: 'गुणवत्ता अंतर' },
  'Damaged / Spoiled Produce': {
    en: 'Damaged / Spoiled Produce',
    te: 'దెబ్బతిన్న / పాడైన పంట',
    hi: 'खराब / क्षतिग्रस्त उपज',
  },
  'Wrong Weight': { en: 'Wrong Weight', te: 'తప్పు బరువు', hi: 'गलत वजन' },
  'Suspected Tampering': { en: 'Suspected Tampering', te: 'ట్యాంపరింగ్ అనుమానం', hi: 'संदिग्ध छेड़छाड़' },
  Other: { en: 'Other', te: 'ఇతర', hi: 'अन्य' },
  'Pickup ready within 48 hours in Vijayawada refrigerated van. Moisture < 11% confirmed.': {
    en: 'Pickup ready within 48 hours in Vijayawada refrigerated van. Moisture < 11% confirmed.',
    te: '48 గంటల్లో విజయవాడ శీతల వ్యాన్‌లో పికప్ సిద్ధం. తేమ < 11% నిర్ధారించబడింది.',
    hi: '48 घंटे में विजयवाड़ा रेफ्रिजरेटेड वैन से पिकअप तैयार। नमी < 11% पुष्ट।',
  },
  'Requesting 10 quintals (1,000 kg) BPT-5204 paddy from Kakinada North Bund.': {
    en: 'Requesting 10 quintals (1,000 kg) BPT-5204 paddy from Kakinada North Bund.',
    te: 'కాకినాడ నార్త్ బండ్ నుండి 10 క్వింటాళ్ల (1,000 కిలోలు) BPT-5204 వరి అభ్యర్థన.',
    hi: 'काकीनाडा नॉर्थ बंड से 10 क्विंटल (1,000 किग्रा) BPT-5204 धान का अनुरोध।',
  },
  'Initial lot bid for 400 kg Guntur Sannam Chilli.': {
    en: 'Initial lot bid for 400 kg Guntur Sannam Chilli.',
    te: '400 కిలోల గుంటూరు సన్నం మిరపకు ప్రారంభ బిడ్.',
    hi: '400 किग्रा गुंटूर सन्नम मिर्च के लिए प्रारंभिक बोली।',
  },
  'Grade sorted & clean moisture under 11%, ₹188/kg farm-gate final.': {
    en: 'Grade sorted & clean moisture under 11%, ₹188/kg farm-gate final.',
    te: 'గ్రేడ్ చేసిన & 11% లోపు తేమ గల సరుకు, పొలం వద్ద తుది ధర ₹188/కిలో.',
    hi: 'ग्रेड किया गया व 11% से कम नमी, खेत स्तर अंतिम भाव ₹188/किग्रा।',
  },
  'Accepted counter-offer at ₹188/kg.': {
    en: 'Accepted counter-offer at ₹188/kg.',
    te: '₹188/కిలో కౌంటర్ ఆఫర్ ఆమోదించబడింది.',
    hi: '₹188/किग्रा का काउंटर ऑफर स्वीकार किया गया।',
  },
};

export function translateSoil(value: string, lang: LanguagePreference): string {
  return SOIL_MAP[value]?.[lang] ?? value;
}

export function translateIrrigation(value: string, lang: LanguagePreference): string {
  return IRRIGATION_MAP[value]?.[lang] ?? value;
}

export function translateRoleOrStage(value: string, lang: LanguagePreference): string {
  if (!value) return value;
  const key = value.trim().toLowerCase();
  return ROLE_STAGE_MAP[key]?.[lang] ?? value;
}

export function translateDistrictText(value: string, lang: LanguagePreference): string {
  if (!value || lang === 'en') return value;
  let out = value;
  const distWord = lang === 'te' ? 'జిల్లా' : 'जिला';
  const sortedKeys = Object.keys(DISTRICT_MAP).sort((a, b) => b.length - a.length);
  for (const key of sortedKeys) {
    out = out.replace(new RegExp(`\\b${key}\\b`, 'g'), DISTRICT_MAP[key][lang]);
  }
  out = out.replace(/\bDistrict\b/g, distWord).replace(/\bAP\b/g, lang === 'te' ? 'ఆం.ప్ర.' : 'आं.प्र.');
  return out;
}

export function translateStatusExtra(status: string, lang: LanguagePreference): string {
  const dict = TRANSLATIONS[lang].statuses as Record<string, string>;
  return dict[status] ?? EXTRA_STATUS_MAP[status]?.[lang] ?? status;
}

export function translatePaymentMethod(method: string, lang: LanguagePreference): string {
  return PAYMENT_METHOD_MAP[method]?.[lang] ?? method;
}

export function translateRelativeTimestamp(ts: string, lang: LanguagePreference): string {
  if (!ts) return '—';
  if (lang === 'en') return ts;
  const L = TRANSLATIONS[lang].dashboard.activityLabels;
  if (ts === 'Just now') return L.justNow;
  if (ts === 'Yesterday') return lang === 'te' ? 'నిన్న' : 'कल';
  if (ts.startsWith('Today,')) {
    const rest = ts.slice('Today,'.length).trim();
    return `${L.todayAt}, ${rest}`;
  }
  const daysMatch = ts.match(/^(\d+)\s+days?\s+ago$/i);
  if (daysMatch) {
    return lang === 'te' ? `${daysMatch[1]} రోజుల క్రితం` : `${daysMatch[1]} दिन पहले`;
  }
  return formatDateShort(ts, lang);
}

export function translateKnownText(text: string, lang: LanguagePreference): string {
  if (!text) return '';
  if (lang === 'en') return text;
  if (EXACT_PHRASE_MAP[text]) return EXACT_PHRASE_MAP[text][lang];

  const orderConfMatch = text.match(/^Order confirmed at ₹([\d,.]+)\/kg \((₹[\d,.]+)\)\.$/);
  if (orderConfMatch) {
    return lang === 'te'
      ? `ఆర్డర్ ₹${orderConfMatch[1]}/కిలో (${orderConfMatch[2]}) వద్ద ఖరారైంది.`
      : `ऑर्डर ₹${orderConfMatch[1]}/किग्रा (${orderConfMatch[2]}) पर पक्का हुआ।`;
  }

  const bidMatch = text.match(/^Direct purchase bid for ([\d,.]+) kg at ₹([\d,.]+)\/kg\.$/);
  if (bidMatch) {
    return lang === 'te'
      ? `${bidMatch[1]} కిలోలకు ₹${bidMatch[2]}/కిలో చొప్పున కొనుగోలు బిడ్.`
      : `${bidMatch[1]} किग्रा के लिए ₹${bidMatch[2]}/किग्रा पर सीधी खरीद बोली।`;
  }

  return text;
}

export function formatCropWithVariety(
  cropName: string,
  variety: string | undefined,
  tCrop: (s: string) => string,
  tVariety: (s: string) => string
): string {
  const c = tCrop(cropName);
  if (!variety) return c;
  const v = tVariety(variety);
  if (c.toLowerCase().includes(v.toLowerCase())) return c;
  return `${c} (${v})`;
}

export function translateNotificationItem(
  item: NotificationItem,
  lang: LanguagePreference
): { title: string; description: string; timestamp: string } {
  const timestamp = translateRelativeTimestamp(item.timestamp, lang);
  if (lang === 'en') return { title: item.title, description: item.description, timestamp };

  const dict = TRANSLATIONS[lang];
  const tCrop = (name: string) => (dict.crops as Record<string, string>)[name] ?? name;
  const tBuyer = (name: string) => (dict.buyers as Record<string, string>)[name] ?? name;
  const tDisease = (name: string) => (dict.diseases as Record<string, string>)[name] ?? name;
  const tPlot = (name: string) => (dict.plots as Record<string, string>)[name] ?? name;

  const byId: Record<string, { title: string; description: string }> = {
    'NTF-1': {
      title:
        lang === 'te'
          ? `${tBuyer('FreshMart Wholesale')} నుండి కొత్త కొనుగోలు అభ్యర్థన`
          : `${tBuyer('FreshMart Wholesale')} से नया खरीद अनुरोध`,
      description:
        lang === 'te'
          ? `500 కిలోల ${tCrop('Guntur Sannam Chilli')} @ ₹185/కిలో (మొత్తం ₹92,500).`
          : `500 किग्रा ${tCrop('Guntur Sannam Chilli')} @ ₹185/किग्रा (कुल ₹92,500)।`,
    },
    'NTF-2': {
      title:
        lang === 'te'
          ? `పంట ఆరోగ్య హెచ్చరిక: ${tDisease('Cercospora Leaf Spot')}`
          : `फसल स्वास्थ्य अलर्ट: ${tDisease('Cercospora Leaf Spot')}`,
      description:
        lang === 'te'
          ? `${tPlot('East Canal Plot')} లో గుర్తించబడింది (${tCrop('Guntur Sannam Chilli')}, 94% నిర్ధారణ).`
          : `${tPlot('East Canal Plot')} में पहचाना गया (${tCrop('Guntur Sannam Chilli')}, 94% विश्वसनीयता)।`,
    },
    'NTF-3': {
      title:
        lang === 'te'
          ? `${tBuyer('Heritage AgriMart')} నుండి కొనుగోలు అభ్యర్థన`
          : `${tBuyer('Heritage AgriMart')} से खरीद अनुरोध`,
      description:
        lang === 'te'
          ? `1,000 కిలోల ${tCrop('BPT-5204 Sona Masoori Paddy')} @ ₹42/కిలో (మొత్తం ₹42,000).`
          : `1,000 किग्रा ${tCrop('BPT-5204 Sona Masoori Paddy')} @ ₹42/किग्रा (कुल ₹42,000)।`,
    },
    'NTF-4': {
      title: lang === 'te' ? 'మూల QR CT-104 ధృవీకరించబడింది' : 'मूल QR CT-104 सत्यापित',
      description:
        lang === 'te'
          ? 'కొనుగోలుదారుల స్కాన్‌ల కోసం పబ్లిక్ ట్రేసబిలిటీ పేజీ సిద్ధంగా ఉంది.'
          : 'खरीदार स्कैन के लिए पब्लिक ट्रेसेबिलिटी पेज तैयार है।',
    },
    'NTF-B1': {
      title:
        lang === 'te'
          ? 'ఆర్డర్ ORD-602 ఆమోదించబడింది — చెల్లింపు రిమైండర్'
          : 'ऑर्डर ORD-602 स्वीकृत — भुगतान अनुस्मारक',
      description:
        lang === 'te'
          ? `${tBuyer('FreshMart Wholesale')} — 800 కిలోల ${tCrop('BPT-5204 Sona Masoori Paddy')} (₹34,400) చెల్లింపు పెండింగ్.`
          : `${tBuyer('FreshMart Wholesale')} — 800 किग्रा ${tCrop('BPT-5204 Sona Masoori Paddy')} (₹34,400) भुगतान शेष।`,
    },
    'NTF-B2': {
      title: lang === 'te' ? 'ఆర్డర్ ORD-601 రవాణాలో ఉంది' : 'ऑर्डर ORD-601 परिवहन में है',
      description:
        lang === 'te'
          ? `${tBuyer('Vijayawada Spice Traders')} — 400 కిలోల ${tCrop('Guntur Sannam Chilli')} NH-16 ద్వారా పంపబడింది.`
          : `${tBuyer('Vijayawada Spice Traders')} — 400 किग्रा ${tCrop('Guntur Sannam Chilli')} NH-16 से भेजा गया।`,
    },
    'NTF-T1': {
      title:
        lang === 'te'
          ? 'పికప్ సిద్ధం: ఆర్డర్ ORD-602 (బ్యాచ్ CT-103)'
          : 'पिकअप तैयार: ऑर्डर ORD-602 (बैच CT-103)',
      description:
        lang === 'te'
          ? `విజయవాడ డెలివరీ కోసం ${translateDistrictText('Anakapalli', lang)} లో 800 కిలోల ${tCrop('BPT-5204 Sona Masoori Paddy')} సిద్ధం.`
          : `विजयवाड़ा डिलीवरी के लिए ${translateDistrictText('Anakapalli', lang)} में 800 किग्रा ${tCrop('BPT-5204 Sona Masoori Paddy')} तैयार।`,
    },
    'NTF-T2': {
      title:
        lang === 'te'
          ? 'హ్యాండోవర్ సీల్ తనిఖీ: బ్యాచ్ CT-104'
          : 'हैंडओवर सील जांच: बैच CT-104',
      description:
        lang === 'te'
          ? `${tCrop('Guntur Sannam Chilli')} కోసం అగ్రిగేటర్/రవాణాదారు చెక్‌పాయింట్ నమోదు చేయండి.`
          : `${tCrop('Guntur Sannam Chilli')} के लिए एग्रीगेटर/ट्रांसपोर्टर चेकपॉइंट दर्ज करें।`,
    },
    'NTF-A1': {
      title:
        lang === 'te'
          ? 'భద్రతా ఆడిట్ షెడ్యూల్: SHA-256 గొలుసు'
          : 'अखंडता ऑडिट निर्धारित: SHA-256 श्रृंखला',
      description:
        lang === 'te'
          ? '5-రికార్డుల ట్యాంపర్ తనిఖీ నడపండి మరియు ఇటీవలి హ్యాండోవర్ హాష్‌లను పరిశీలించండి.'
          : '5-रिकॉर्ड छेड़छाड़ जांच चलाएं और हालिया हैंडओवर हैश देखें।',
    },
    'NTF-A2': {
      title: lang === 'te' ? 'ఆడిట్ లాగ్ నవీకరించబడింది (CT-104)' : 'ऑडिट लॉग अपडेट हुआ (CT-104)',
      description:
        lang === 'te'
          ? 'మార్పు చేయలేని ఆడిట్ లాగ్‌లలో 4 ధృవీకరించిన హ్యాండోవర్ ఘటనలు నమోదయ్యాయి.'
          : 'अपरिवर्तनीय ऑडिट लॉग में 4 सत्यापित हैंडओवर घटनाएं दर्ज हुईं।',
    },
  };

  if (byId[item.id]) {
    return { ...byId[item.id], timestamp };
  }

  let title = item.title;
  let description = item.description;
  for (const [k, v] of Object.entries(dict.crops)) {
    title = title.split(k).join(v);
    description = description.split(k).join(v);
  }
  for (const [k, v] of Object.entries(dict.diseases)) {
    title = title.split(k).join(v);
    description = description.split(k).join(v);
  }
  for (const [k, v] of Object.entries(dict.buyers)) {
    title = title.split(k).join(v);
    description = description.split(k).join(v);
  }
  description = description.replace(/\bkg\b/g, dict.units.kg);
  return { title, description, timestamp };
}

export function translateAuditAction(action: string, lang: LanguagePreference): string {
  if (lang === 'en') return action;
  const map: Record<string, LangMap> = {
    BATCH_CREATED: { en: 'BATCH_CREATED', te: 'బ్యాచ్ సృష్టి', hi: 'बैच निर्माण' },
    HANDOVER_HARVEST: { en: 'HANDOVER_HARVEST', te: 'కోత హ్యాండోవర్', hi: 'कटाई हैंडओवर' },
    HANDOVER_AGGREGATOR: { en: 'HANDOVER_AGGREGATOR', te: 'అగ్రిగేటర్ హ్యాండోవర్', hi: 'एग्रीगेटर हैंडओवर' },
    HANDOVER_TRANSPORTER: { en: 'HANDOVER_TRANSPORTER', te: 'రవాణాదారు హ్యాండోవర్', hi: 'ट्रांसपोर्टर हैंडओवर' },
    HANDOVER_RETAILER: { en: 'HANDOVER_RETAILER', te: 'రిటైలర్ హ్యాండోవర్', hi: 'रिटेलर हैंडओवर' },
    BUYER_QUALITY_REPORT: { en: 'BUYER_QUALITY_REPORT', te: 'కొనుగోలుదారు నాణ్యత నివేదిక', hi: 'खरीदार गुणवत्ता रिपोर्ट' },
    RATE_LIMIT_429_DEMO_TEST: { en: 'RATE_LIMIT_429_DEMO_TEST', te: 'రేట్ లిమిట్ 429 పరీక్ష', hi: 'रेट लिमिट 429 परीक्षण' },
    RATE_LIMIT_429_LOGIN: { en: 'RATE_LIMIT_429_LOGIN', te: 'లాగిన్ రేట్ లిమిట్ 429', hi: 'लॉगिन रेट लिमिट 429' },
    RATE_LIMIT_429_BID: { en: 'RATE_LIMIT_429_BID', te: 'బిడ్ రేట్ లిమిట్ 429', hi: 'बोली रेट लिमिट 429' },
    RATE_LIMIT_429_HANDOVER: { en: 'RATE_LIMIT_429_HANDOVER', te: 'హ్యాండోవర్ రేట్ లిమిట్ 429', hi: 'हैंडओवर रेट लिमिट 429' },
  };
  return map[action]?.[lang] ?? action;
}

export function translateAuditTagLabel(key: string, lang: LanguagePreference): string {
  const map: Record<string, LangMap> = {
    sequence_no: { en: 'Step', te: 'దశ', hi: 'चरण' },
    stage: { en: 'Stage', te: 'స్థాయి', hi: 'अवस्था' },
    location: { en: 'Location', te: 'ప్రదేశం', hi: 'स्थान' },
    price_per_kg: { en: 'Price', te: 'ధర', hi: 'भाव' },
    crop_name: { en: 'Crop', te: 'పంట', hi: 'फसल' },
    crop_id: { en: 'Crop ID', te: 'పంట ID', hi: 'फसल ID' },
    listing_id: { en: 'Listing', te: 'లిస్టింగ్', hi: 'लिस्टिंग' },
    order_id: { en: 'Order', te: 'ఆర్డర్', hi: 'ऑर्डर' },
    txn_id: { en: 'Txn', te: 'లావాదేవీ', hi: 'लेनदेन' },
    method: { en: 'Method', te: 'విధానం', hi: 'माध्यम' },
    status: { en: 'Status', te: 'స్థితి', hi: 'स्थिति' },
    quantity_kg: { en: 'Qty', te: 'పరిమాణం', hi: 'मात्रा' },
    event_hash: { en: 'Hash', te: 'హాష్', hi: 'हैश' },
    attempted_path: { en: 'Path', te: 'మార్గం', hi: 'पथ' },
    user_role: { en: 'Role', te: 'పాత్ర', hi: 'भूमिका' },
    required_role: { en: 'Required', te: 'అవసరమైన పాత్ర', hi: 'आवश्यक भूमिका' },
    limiter_key: { en: 'Limiter', te: 'లిమిటర్', hi: 'लिमिटर' },
    error: { en: 'Reason', te: 'కారణం', hi: 'कारण' },
    report_id: { en: 'Report ID', te: 'నివేదిక ID', hi: 'रिपोर्ट ID' },
    issue_type: { en: 'Issue Type', te: 'సమస్య రకం', hi: 'समस्या प्रकार' },
    description: { en: 'Details', te: 'వివరాలు', hi: 'विवरण' },
  };
  return map[key]?.[lang] ?? key.replace(/_/g, ' ');
}

export function normalizeFarmerDistrict(village: string | undefined, district: string | undefined): string {
  const v = (village || '').toLowerCase();
  const d = (district || '').trim();
  if (v.includes('anakapalli') && (!d || d.toLowerCase().includes('guntur'))) {
    return 'Anakapalli District, Andhra Pradesh';
  }
  return d || 'Anakapalli District, Andhra Pradesh';
}

export function translateTamperReason(reason: string, lang: LanguagePreference): string {
  if (lang === 'en') return reason;
  if (reason.includes('price_per_kg changed')) {
    return lang === 'te'
      ? 'దశ 2 (అగ్రిగేటర్) లో price_per_kg ₹182 నుండి ₹999 కు మార్చబడింది'
      : 'चरण 2 (एग्रीगेटर) पर price_per_kg ₹182 से ₹999 में बदला गया';
  }
  if (reason.includes('Date/notes backdated')) {
    return lang === 'te'
      ? 'దశ 1 (కోత) లో తేదీ/గమనికలు 2026-11-24 నుండి 2026-10-01 కు మార్చబడ్డాయి'
      : 'चरण 1 (कटाई) पर तिथि/नोट्स 2026-11-24 से 2026-10-01 किए गए';
  }
  if (reason.includes('location changed')) {
    return lang === 'te'
      ? 'దశ 3 (రవాణాదారు) లో ప్రదేశం "ధృవీకరించని గిడ్డంగి, హైదరాబాద్" కు మార్చబడింది'
      : 'चरण 3 (ट्रांसपोर्टर) पर स्थान बदलकर "असत्यापित गोदाम, हैदराबाद" किया गया';
  }
  if (reason.includes('handler_name changed')) {
    return lang === 'te'
      ? 'దశ 4 (రిటైలర్) లో నిర్వహకుడి పేరు "నకిలీ మధ్యవర్తి ట్రేడర్స్" కు మార్చబడింది'
      : 'चरण 4 (रिटेलर) पर हैंडलर नाम बदलकर "नकली बिचौलिया ट्रेडर्स" किया गया';
  }
  if (reason.includes('prev_hash link forged')) {
    return lang === 'te'
      ? 'దశ 5 (రిటైలర్) లో prev_hash లింక్ 0000...0000 కు నకిలీ చేయబడింది'
      : 'चरण 5 (रिटेलर) पर prev_hash लिंक 0000...0000 में जाली किया गया';
  }
  return reason;
}

export function translateTamperLabel(label: string, lang: LanguagePreference): string {
  if (lang === 'en') return label;
  const map: Record<string, LangMap> = {
    'Price altered': { en: 'Price altered', te: 'ధర మార్పు', hi: 'भाव बदला गया' },
    'Date/Notes altered': { en: 'Date/Notes altered', te: 'తేదీ/గమనికలు మార్పు', hi: 'तिथि/नोट्स बदले गए' },
    'Location altered': { en: 'Location altered', te: 'ప్రదేశం మార్పు', hi: 'स्थान बदला गया' },
    'Handler name altered': { en: 'Handler name altered', te: 'పేరు మార్పు', hi: 'हैंडलर नाम बदला गया' },
    'Chain link (prev_hash) altered': { en: 'Chain link (prev_hash) altered', te: 'గొలుసు లింక్ మార్పు', hi: 'श्रृंखला लिंक बदला गया' },
  };
  return map[label]?.[lang] ?? label;
}
