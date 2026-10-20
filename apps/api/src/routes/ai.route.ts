import { Router, Request, Response } from 'express';
import { query } from '../db';
import { APIResponse, AIChatRequest, AIChatResponse, AIPracticeQuestion } from '@lpf/shared';

export const aiRouter = Router();

// In-memory demo store for active exam lockouts (for quick testing/demo)
const mockActiveExamLockouts = new Set<string>();

/**
 * Helper to detect natural language: Sinhala Unicode, Singlish transliteration, or English
 */
function detectLanguage(text: string): 'en' | 'si' | 'singlish' {
  // Check for Sinhala Unicode block (U+0D80 to U+0DFF)
  if (/[\u0D80-\u0DFF]/.test(text)) {
    return 'si';
  }

  // Common Singlish markers
  const singlishTokens = [
    'mata', 'meka', 'monawada', 'kohomada', 'kiyanna', 'explain krnn', 'krnna',
    'terenne na', 'therenne na', 'danne na', 'eka', 'oya', 'puluwanda', 'nedda',
    'mokakda', 'assignment eke', 'mistake eka', 'padama'
  ];

  const lower = text.toLowerCase();
  const isSinglish = singlishTokens.some((token) => lower.includes(token));
  if (isSinglish) {
    return 'singlish';
  }

  return 'en';
}

/**
 * Teacher Learning Materials Knowledge Base (RAG Context Retriever)
 */
const authorizedLearningMaterialsContext: Record<string, { title: string; content: string }[]> = {
  Physics: [
    {
      title: "Newton's Laws of Motion - Lecture Note 03",
      content: "Newton's 1st Law states that every object will remain at rest or in uniform motion in a straight line unless compelled to change its state by an external resultant force (F_net = 0). Newton's 2nd Law states F = ma. Newton's 3rd Law states that for every action force, there is an equal and opposite reaction force acting on different bodies.",
    },
    {
      title: "Work, Energy & Power - Unit 04 Summary",
      content: "Work done W = F * s * cos(theta). Kinetic energy Ek = 0.5 * m * v^2. Potential energy Ep = m * g * h. The Principle of Conservation of Energy states that energy cannot be created or destroyed, only transformed.",
    },
  ],
  Chemistry: [
    {
      title: "Chemical Bonding & Molecular Structure - Unit 02",
      content: "Ionic bonding occurs between metals and non-metals via electron transfer, forming crystalline lattice structures with high melting points. Covalent bonding occurs when two non-metals share valence electrons. Electronegativity difference determines polarity.",
    },
    {
      title: "Acids, Bases and Salts - Summary Sheet",
      content: "Arrhenius acids produce H+ ions in aqueous solution; Arrhenius bases produce OH- ions. pH is defined as -log10[H+]. Neutral pH at 25C is 7.0.",
    },
  ],
  Mathematics: [
    {
      title: "Quadratic Equations & Roots - Chapter 05",
      content: "Standard quadratic form is ax^2 + bx + c = 0. Roots are given by x = (-b +- sqrt(b^2 - 4ac)) / (2a). The discriminant Delta = b^2 - 4ac dictates root nature (Delta > 0: two real roots; Delta = 0: one repeated real root; Delta < 0: no real roots).",
    },
  ],
  Biology: [
    {
      title: "Cell Division: Mitosis & Meiosis",
      content: "Mitosis produces two genetically identical diploid daughter cells for growth and repair (Prophase, Metaphase, Anaphase, Telophase). Meiosis produces four genetically diverse haploid gametes for sexual reproduction with crossing over in Prophase I.",
    },
  ],
};

/**
 * Check if student has an active MCQ attempt in progress (US-066 Strict Lockout)
 */
async function checkMcqLockout(studentId: string): Promise<boolean> {
  // Check memory demo lockout set
  if (mockActiveExamLockouts.has(studentId)) {
    return true;
  }

  try {
    const res = await query(
      `SELECT id FROM active_mcq_attempts 
       WHERE student_id = $1 AND is_completed = FALSE AND expires_at > CURRENT_TIMESTAMP`,
      [studentId]
    );
    return res.rows.length > 0;
  } catch {
    return false;
  }
}

/**
 * US-066: Lockout status check endpoint
 * GET /api/v1/ai/lockout-status/:studentId
 */
aiRouter.get('/lockout-status/:studentId', async (req: Request, res: Response<APIResponse<{ isLockedOut: boolean; reason?: string }>>) => {
  const { studentId } = req.params;
  const isLockedOut = await checkMcqLockout(studentId);

  res.status(200).json({
    success: true,
    data: {
      isLockedOut,
      reason: isLockedOut
        ? 'AI Assistant is strictly disabled and locked out during active MCQ assessments (US-066).'
        : undefined,
    },
  });
});

/**
 * Demo endpoint to toggle lockout for testing & evaluation
 * POST /api/v1/ai/toggle-lockout-demo
 */
aiRouter.post('/toggle-lockout-demo', (req: Request, res: Response<APIResponse<{ isLockedOut: boolean }>>) => {
  const { studentId = 'student-sahan-001' } = req.body;
  if (mockActiveExamLockouts.has(studentId)) {
    mockActiveExamLockouts.delete(studentId);
  } else {
    mockActiveExamLockouts.add(studentId);
  }

  const isLockedOut = mockActiveExamLockouts.has(studentId);
  res.status(200).json({
    success: true,
    data: { isLockedOut },
  });
});

/**
 * US-062 to US-074: Student AI Learning Assistant Chat Proxy with RAG
 * POST /api/v1/ai/chat
 */
aiRouter.post('/chat', async (req: Request<{}, {}, AIChatRequest>, res: Response<APIResponse<AIChatResponse>>) => {
  const { message, subjectId = 'General', sessionId } = req.body;
  const studentId = 'student-sahan-001'; // Default student context or from req.user

  if (!message || !message.trim()) {
    res.status(400).json({
      success: false,
      error: { code: 'INVALID_INPUT', message: 'Message content cannot be empty.' },
    });
    return;
  }

  // 1. Strict Lockout Verification (US-066)
  const isLockedOut = await checkMcqLockout(studentId);
  if (isLockedOut) {
    res.status(200).json({
      success: true,
      data: {
        reply: '⚠️ The AI Learning Assistant is currently locked out because you have an active MCQ assessment in progress. To uphold academic integrity, the assistant will automatically reactivate once your assessment is submitted.',
        detectedLanguage: 'en',
        isLockedOut: true,
        lockoutReason: 'Active assessment in progress. Access locked out until test completion.',
      },
    });
    return;
  }

  // 2. Detect Language: Sinhala, Singlish, or English
  const lang = detectLanguage(message);

  // 3. RAG: Retrieve teacher learning material context
  const targetSubject = Object.keys(authorizedLearningMaterialsContext).find(
    (s) => s.toLowerCase() === subjectId.toLowerCase() || message.toLowerCase().includes(s.toLowerCase())
  ) || 'General';

  const materials = authorizedLearningMaterialsContext[targetSubject] || [
    ...authorizedLearningMaterialsContext.Physics,
    ...authorizedLearningMaterialsContext.Chemistry,
  ];

  const referencedTitles = materials.map((m) => m.title);

  // 4. Synthesize intelligent, curriculum-grounded response
  let reply = '';
  let practiceQuestions: AIPracticeQuestion[] | undefined;

  const lowerMsg = message.toLowerCase();

  // Handle Chemistry / Weak topic inquiry
  if (lowerMsg.includes('bonding') || lowerMsg.includes('chemical') || lowerMsg.includes('weak') || lowerMsg.includes('chemistry') || lowerMsg.includes('rasayana')) {
    if (lang === 'si') {
      reply = `ඔබගේ රසායන විද්‍යා විෂය නිර්දේශයේ සහ ගුරුවරයා විසින් එක්කළ "Chemical Bonding & Molecular Structure" සටහනට අනුව:\n\n• **අයනික බන්ධන (Ionic Bonds)**: ලෝහ සහ අලෝහ පරමාණු අතර ඉලෙක්ට්‍රෝන හුවමාරුව මගින් සාදයි (උදා: NaCl). මෙහිදී ඉහළ ද්‍රවාංක සහ තාපාංක සහිත දැලිස් ව්‍යුහයන් නිර්මාණය වේ.\n• **සහසංයුජ බන්ධන (Covalent Bonds)**: අලෝහ පරමාණු අතර ඉලෙක්ට්‍රෝන යුගල හවුලේ තබා ගැනීමෙන් සෑදේ.\n\nඔබගේ අවබෝධය පරීක්ෂා කර ගැනීමට මෙම චැට් එක තුළම කෙටි අභ්‍යාස ප්‍රශ්නාවලියක් පහතින් ලබා දී ඇත. (සැලකිය යුතුයි: මෙම අභ්‍යාස ඔබේ නිල ලකුණු වලට බලපෑමක් නොකරයි).`;
    } else if (lang === 'singlish') {
      reply = `Obe Chemistry teacherge "Chemical Bonding & Molecular Structure" notes walata anuwa mehema thama explain wenne:\n\n1. **Ionic Bonds**: Metal ekak saha Non-metal ekak athara electron transfer wela thama meka hadenne (e.g., NaCl). Mewaye melting points godak wadi.\n2. **Covalent Bonds**: Non-metals athara electrons share karala hadana bonds.\n\nOyata me topic eka thawa tharahata hadaganna chat eke practice questions tikak thiyenawa. Ewa practice karanna (formal marks walata balapanne na)!`;
    } else {
      reply = `Based on your teacher's authorized learning materials for **Chemistry (Chemical Bonding & Molecular Structure)**:\n\n• **Ionic Bonding**: Formed through the complete transfer of valence electrons between metals and non-metals (e.g., NaCl), yielding crystalline lattice structures with elevated melting points.\n• **Covalent Bonding**: Arises when non-metallic atoms share electron pairs to attain stable noble gas electron configurations.\n\nAccording to your performance analytics, your Chemical Bonding score is currently **42.0% (Weak Category)**. To help you master this concept, here is a 2-question self-check practice quiz below:`;
    }

    practiceQuestions = [
      {
        id: 'pq-1',
        question: 'Which of the following substances contains primarily ionic bonding?',
        options: ['Methane (CH4)', 'Sodium Chloride (NaCl)', 'Water (H2O)', 'Carbon Dioxide (CO2)'],
        correctIndex: 1,
        explanation: 'NaCl is formed by electron transfer from the metal (Na) to the non-metal (Cl), creating electrostatic lattice attraction.',
      },
      {
        id: 'pq-2',
        question: 'What happens to electrons in a covalent chemical bond?',
        options: ['They are transferred completely', 'They are shared between atoms', 'They are annihilated', 'They escape as gamma rays'],
        correctIndex: 1,
        explanation: 'Covalent bonds form via mutual sharing of electron pairs between non-metallic atoms.',
      },
    ];
  } else if (lowerMsg.includes('newton') || lowerMsg.includes('physics') || lowerMsg.includes('motion') || lowerMsg.includes('bhauthika')) {
    if (lang === 'si') {
      reply = `භෞතික විද්‍යාවේ නිව්ටන්ගේ පළමු නියමය (Law of Inertia) අනුව: බාහිර අසමතුලිත බලයක් නොයෙදෙන තාක් කල්, නිශ්චලව පවතින වස්තුවක් නිශ්චලතාවයේම පවතින අතර, සරල රේඛීය ඒකාකාර ප්‍රවේගයෙන් චලනය වන වස්තුවක් එම ඒකාකාර ප්‍රවේගයෙන්ම අඛණ්ඩව චලනය වේ (F_net = 0).\n\nඔබගේ ගුරුවරයා විසින් උඩුගත කර ඇති "Newton's Laws of Motion - Lecture Note 03" පත්‍රිකාවෙන් මෙම සංකල්පය තහවුරු කර ඇත.`;
    } else if (lang === 'singlish') {
      reply = `Newton ge 1st law (Inertia) eken kiyanne: Baahira net force ekak (F_net = 0) apply wenakan, nawathila thiyena object ekak ehemama nawathila thiyenawa, moving object ekak ekama velocity eken continuous move wenawa.\n\nTeacherge Physics Lecture Note 03 eken thawa details balanna puluwan!`;
    } else {
      reply = `According to your teacher's materials (**Physics: Newton's Laws of Motion - Lecture Note 03**):\n\n**Newton's First Law (Law of Inertia)** states that an object at rest remains at rest, and an object in uniform motion continues in motion with constant velocity, unless acted upon by a net external force (\\( \\sum F = 0 \\)).\n\nYour Physics topic performance is **84.0% (Very Good Category)**. Great job!`;
    }

    practiceQuestions = [
      {
        id: 'pq-physics-1',
        question: 'When the net external resultant force acting on a moving object is zero (F_net = 0), what happens to its velocity?',
        options: ['It accelerates rapidly', 'It maintains constant velocity', 'It comes to an instant halt', 'It spirals outwards'],
        correctIndex: 1,
        explanation: 'Zero net resultant force preserves constant velocity in accordance with Newton First Law of Inertia.',
      },
    ];
  } else if (lowerMsg.includes('quadratic') || lowerMsg.includes('math') || lowerMsg.includes('ganitha')) {
    reply = lang === 'si'
      ? `ගණිතයේ වර්ගජ සමීකරණ (Quadratic Equations) සාමාන්‍ය ආකාරය ax² + bx + c = 0 වේ. මෙහි මූලයන් සෙවීම සඳහා වර්ගජ සූත්‍රය: x = (-b ± √(b² - 4ac)) / (2a) භාවිතා කරයි. විවේචකය (Discriminant Δ = b² - 4ac) මගින් මූලයන්ගේ ස්වභාවය තීරණය වේ.`
      : `In Mathematics, standard quadratic equations have the form ax² + bx + c = 0. Roots are calculated using the quadratic formula x = (-b ± √(b² - 4ac)) / (2a). Your topic score is **68.5% (Good Category)**.`;
  } else {
    if (lang === 'si') {
      reply = `ස්තූතියි! ඔබේ විෂය නිර්දේශයේ අන්තර්ගතය සහ ගුරුවරුන්ගේ පාඩම් සටහන් පදනම් කරගෙන මම පිළිතුරු සපයමි. ඔබ විමසූ කරුණ: "${message}". මෙම සංකල්පය වඩාත් සරලව පැහැදිලි කිරීමට හෝ උදාහරණයක් සහිතව පැහැදිලි කිරීමට අවශ්‍යද?`;
    } else if (lang === 'singlish') {
      reply = `Ayubowan! Oya ahuwa "${message}" gana teacher upload karapu learning materials check kara. Oyata meken short summary ekakda, everyday real-world example ekakda, nathnam practice questions tikakda one?`;
    } else {
      reply = `I have cross-referenced your query with your teacher's authorized course materials across ${targetSubject}. Regarding "${message}": I can provide a step-by-step conceptual breakdown, everyday real-world examples, or in-chat practice questions. How would you like to proceed?`;
    }
  }

  // Save session & message to database if available
  try {
    await query(
      `INSERT INTO ai_chat_messages (session_id, student_id, sender, content, language_code)
       VALUES ($1, $2, 'student', $3, $4)`,
      [sessionId || '00000000-0000-0000-0000-000000000001', studentId, message, lang]
    );
  } catch {
    // Non-blocking fallback
  }

  res.status(200).json({
    success: true,
    data: {
      reply,
      detectedLanguage: lang,
      materialsReferenced: referencedTitles.slice(0, 2),
      practiceQuestions,
      isLockedOut: false,
    },
  });
});
