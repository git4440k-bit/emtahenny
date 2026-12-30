import type { DatabaseSync } from 'node:sqlite';

type CurriculumSubject = {
  code: string;
  grade: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  lessons: Array<[string, string]>;
};

// Course and lesson catalog for the three Egyptian general-secondary grades.
// Lessons are kept additive so starting the server can safely complete an older database.
const curriculum: CurriculumSubject[] = [
  {
    code: 'ARAB-1', grade: 'الصف الأول الثانوي', nameAr: 'اللغة العربية', nameEn: 'Arabic Language',
    descriptionAr: 'القراءة والنصوص والأدب والنحو والتعبير.', descriptionEn: 'Reading, literature, grammar, and writing.',
    lessons: [['القراءة والفهم', 'Reading and Comprehension'], ['النصوص الأدبية', 'Literary Texts'], ['الأدب والعصور الأدبية', 'Literary History'], ['النحو والصرف', 'Grammar and Morphology'], ['البلاغة', 'Rhetoric'], ['التعبير والكتابة', 'Writing'], ['القصة المقررة', 'Prescribed Story']],
  },
  {
    code: 'ENG-1', grade: 'الصف الأول الثانوي', nameAr: 'اللغة الإنجليزية', nameEn: 'English Language',
    descriptionAr: 'المفردات والقواعد والقراءة والكتابة والاستماع.', descriptionEn: 'Vocabulary, grammar, reading, writing, and listening.',
    lessons: [['المفردات والتواصل', 'Vocabulary and Communication'], ['القواعد الأساسية', 'Core Grammar'], ['القراءة والفهم', 'Reading Comprehension'], ['الكتابة', 'Writing'], ['القصة المقررة', 'Prescribed Story']],
  },
  {
    code: 'MATH-1', grade: 'الصف الأول الثانوي', nameAr: 'الرياضيات', nameEn: 'Mathematics',
    descriptionAr: 'الجبر والعلاقات والدوال والهندسة وحساب المثلثات.', descriptionEn: 'Algebra, functions, geometry, and trigonometry.',
    lessons: [['الأعداد المركبة والمعادلات التربيعية', 'Complex Numbers and Quadratic Equations'], ['العلاقات والدوال والمتباينات', 'Relations, Functions, and Inequalities'], ['التشابه', 'Similarity'], ['نظريات التناسب في المثلث', 'Triangle Proportionality'], ['الزوايا الموجهة', 'Directed Angles'], ['الدوال المثلثية', 'Trigonometric Functions'], ['الإحصاء والاحتمال', 'Statistics and Probability']],
  },
  {
    code: 'SCI-1', grade: 'الصف الأول الثانوي', nameAr: 'العلوم المتكاملة', nameEn: 'Integrated Science',
    descriptionAr: 'الأنظمة البيئية وموارد الأرض والتفاعلات العلمية المتكاملة.', descriptionEn: 'Integrated study of ecosystems, Earth resources, and science.',
    lessons: [['الغلاف المائي وخصائص الماء', 'Hydrosphere and Water Properties'], ['الأنظمة البيئية المائية', 'Aquatic Ecosystems'], ['التكيفات والتوازن البيئي', 'Adaptation and Ecological Balance'], ['الغلاف الجوي ومكوناته', 'Atmosphere and Its Components'], ['الطقس والمناخ', 'Weather and Climate'], ['الغلاف الحيوي', 'Biosphere'], ['الغلاف الصخري وموارد الأرض', 'Lithosphere and Earth Resources']],
  },
  {
    code: 'HIST-1', grade: 'الصف الأول الثانوي', nameAr: 'التاريخ', nameEn: 'History',
    descriptionAr: 'دراسة الحضارة المصرية وتطور المجتمعات عبر العصور.', descriptionEn: 'Egyptian civilization and the development of societies.',
    lessons: [['مدخل إلى دراسة التاريخ', 'Introduction to History'], ['مصر قبل التاريخ', 'Prehistoric Egypt'], ['الحضارة المصرية القديمة', 'Ancient Egyptian Civilization'], ['مصر في العصرين اليوناني والروماني', 'Egypt in the Greek and Roman Periods'], ['الحضارات القديمة ومصادرها', 'Ancient Civilizations and Sources']],
  },
  {
    code: 'PHIL-1', grade: 'الصف الأول الثانوي', nameAr: 'الفلسفة والمنطق', nameEn: 'Philosophy and Logic',
    descriptionAr: 'التفكير الفلسفي ومهارات المنطق والاستدلال.', descriptionEn: 'Philosophical thinking, logic, and reasoning.',
    lessons: [['التفكير الإنساني ومهاراته', 'Human Thought and Its Skills'], ['الفلسفة وطبيعة التفكير الفلسفي', 'Philosophy and Philosophical Thinking'], ['المنطق ومبادئ الاستدلال', 'Logic and Reasoning'], ['القضايا والحجج المنطقية', 'Propositions and Logical Arguments']],
  },
  {
    code: 'LANG2-1', grade: 'الصف الأول الثانوي', nameAr: 'اللغة الأجنبية الثانية', nameEn: 'Second Foreign Language',
    descriptionAr: 'اختر اللغة التي تدرسها: الفرنسية أو الألمانية أو الإيطالية أو الإسبانية.', descriptionEn: 'Choose the language you study: French, German, Italian, or Spanish.',
    lessons: [['التعارف والتواصل اليومي', 'Introductions and Everyday Communication'], ['الأسرة والحياة اليومية', 'Family and Daily Life'], ['المدرسة والأنشطة', 'School and Activities'], ['المدينة والاتجاهات', 'Places and Directions'], ['القراءة والكتابة الأساسية', 'Basic Reading and Writing']],
  },
  {
    code: 'AI-1', grade: 'الصف الأول الثانوي', nameAr: 'البرمجة والذكاء الاصطناعي', nameEn: 'Programming and Artificial Intelligence',
    descriptionAr: 'أساسيات البرمجة والتفكير الحاسوبي ومبادئ الذكاء الاصطناعي.', descriptionEn: 'Programming fundamentals, computational thinking, and AI basics.',
    lessons: [['التفكير الحاسوبي والخوارزميات', 'Computational Thinking and Algorithms'], ['أساسيات البرمجة', 'Programming Fundamentals'], ['المتغيرات وأنواع البيانات', 'Variables and Data Types'], ['الشروط والتكرار', 'Conditionals and Loops'], ['البيانات والذكاء الاصطناعي', 'Data and Artificial Intelligence'], ['السلامة والمسؤولية الرقمية', 'Digital Safety and Responsibility']],
  },
  {
    code: 'REL-1', grade: 'الصف الأول الثانوي', nameAr: 'التربية الدينية', nameEn: 'Religious Education',
    descriptionAr: 'المقررات الدينية الإسلامية أو المسيحية وفق اختيار الطالب.', descriptionEn: 'Islamic or Christian education according to the student’s course.',
    lessons: [['القيم والإيمان', 'Faith and Values'], ['العبادات والسلوك', 'Worship and Conduct'], ['السيرة والشخصيات الدينية', 'Religious Biography and Figures'], ['المواطنة والتعايش', 'Citizenship and Coexistence']],
  },
  {
    code: 'ARAB-2', grade: 'الصف الثاني الثانوي', nameAr: 'اللغة العربية', nameEn: 'Arabic Language',
    descriptionAr: 'النصوص والأدب والبلاغة والنحو والكتابة.', descriptionEn: 'Literature, rhetoric, grammar, and writing.',
    lessons: [['القراءة والنصوص', 'Reading and Texts'], ['الأدب واتجاهاته', 'Literature and Its Movements'], ['البلاغة والتذوق الأدبي', 'Rhetoric and Literary Appreciation'], ['النحو والصرف', 'Grammar and Morphology'], ['التعبير والكتابة', 'Writing'], ['القصة المقررة', 'Prescribed Story']],
  },
  {
    code: 'ENG-2', grade: 'الصف الثاني الثانوي', nameAr: 'اللغة الإنجليزية', nameEn: 'English Language',
    descriptionAr: 'الوحدات اللغوية والقواعد والقراءة والكتابة والقصة.', descriptionEn: 'Language units, grammar, reading, writing, and literature.',
    lessons: [['المفردات والتعبيرات', 'Vocabulary and Expressions'], ['القواعد والتراكيب', 'Grammar and Structures'], ['القراءة والفهم', 'Reading Comprehension'], ['الكتابة والتواصل', 'Writing and Communication'], ['القصة المقررة', 'Prescribed Story']],
  },
  {
    code: 'MATH-2', grade: 'الصف الثاني الثانوي · مشترك', nameAr: 'الرياضيات', nameEn: 'Mathematics',
    descriptionAr: 'الجبر والدوال والتفاضل والتكامل والهندسة وفق الشعبة.', descriptionEn: 'Algebra, functions, calculus, and geometry by track.',
    lessons: [['الدوال والعلاقات', 'Functions and Relations'], ['المتتابعات والمتسلسلات', 'Sequences and Series'], ['التفاضل وتطبيقاته', 'Differentiation and Applications'], ['التكامل وتطبيقاته', 'Integration and Applications'], ['الهندسة والتحليل', 'Geometry and Analysis'], ['الاحتمال والإحصاء', 'Probability and Statistics']],
  },
  {
    code: 'PHYS-2', grade: 'الصف الثاني الثانوي · علمي', nameAr: 'الفيزياء', nameEn: 'Physics',
    descriptionAr: 'الحركة والقوى والطاقة والخواص الفيزيائية للمادة.', descriptionEn: 'Motion, forces, energy, and physical properties of matter.',
    lessons: [['الحركة الخطية', 'Linear Motion'], ['القوى وقوانين نيوتن', 'Forces and Newton’s Laws'], ['الشغل والطاقة', 'Work and Energy'], ['خواص الموائع', 'Properties of Fluids'], ['الحرارة وانتقالها', 'Heat and Its Transfer'], ['الموجات والضوء', 'Waves and Light']],
  },
  {
    code: 'CHEM-2', grade: 'الصف الثاني الثانوي · علمي', nameAr: 'الكيمياء', nameEn: 'Chemistry',
    descriptionAr: 'بنية المادة والتفاعلات والحسابات الكيميائية والاتزان.', descriptionEn: 'Matter, reactions, chemical calculations, and equilibrium.',
    lessons: [['بنية الذرة والجدول الدوري', 'Atomic Structure and Periodic Table'], ['الروابط والأشكال الجزيئية', 'Bonds and Molecular Shapes'], ['المعادلات والحسابات الكيميائية', 'Equations and Chemical Calculations'], ['سرعة التفاعل والاتزان', 'Reaction Rate and Equilibrium'], ['الأحماض والقواعد', 'Acids and Bases'], ['الكيمياء العضوية الأساسية', 'Introductory Organic Chemistry']],
  },
  {
    code: 'BIO-2', grade: 'الصف الثاني الثانوي · علمي', nameAr: 'الأحياء', nameEn: 'Biology',
    descriptionAr: 'الخلية والوراثة ووظائف الكائنات الحية وتنوعها.', descriptionEn: 'Cells, genetics, organism functions, and biodiversity.',
    lessons: [['الخلية وتركيبها', 'The Cell and Its Structure'], ['النقل عبر الأغشية', 'Transport Across Membranes'], ['الطاقة والعمليات الحيوية', 'Energy and Life Processes'], ['الوراثة والمادة الوراثية', 'Genetics and Genetic Material'], ['التكاثر والنمو', 'Reproduction and Growth'], ['التنوع والتصنيف', 'Diversity and Classification']],
  },
  {
    code: 'HIST-2', grade: 'الصف الثاني الثانوي · مشترك', nameAr: 'التاريخ', nameEn: 'History',
    descriptionAr: 'تطور التاريخ المصري والعالمي وتحليل المصادر والأحداث.', descriptionEn: 'Egyptian and world history, sources, and historical events.',
    lessons: [['الحضارات القديمة', 'Ancient Civilizations'], ['مصر في العصور الوسطى', 'Medieval Egypt'], ['العالم الإسلامي وأوروبا', 'The Islamic World and Europe'], ['مصر في العصر الحديث', 'Modern Egypt'], ['قراءة المصادر التاريخية', 'Reading Historical Sources']],
  },
  {
    code: 'GEOG-2', grade: 'الصف الثاني الثانوي · أدبي', nameAr: 'الجغرافيا', nameEn: 'Geography',
    descriptionAr: 'جغرافيا التنمية والموارد والسكان والأنشطة الاقتصادية.', descriptionEn: 'Development geography, resources, population, and economies.',
    lessons: [['مدخل إلى جغرافيا التنمية', 'Introduction to Development Geography'], ['الموارد الطبيعية والبشرية', 'Natural and Human Resources'], ['السكان والتنمية', 'Population and Development'], ['الأنشطة الاقتصادية', 'Economic Activities'], ['التنمية المستدامة', 'Sustainable Development']],
  },
  {
    code: 'PSY-2', grade: 'الصف الثاني الثانوي · أدبي', nameAr: 'علم النفس والاجتماع', nameEn: 'Psychology and Sociology',
    descriptionAr: 'السلوك الإنساني والشخصية والتفاعل والعلاقات الاجتماعية.', descriptionEn: 'Human behavior, personality, interaction, and society.',
    lessons: [['مدخل إلى علم النفس', 'Introduction to Psychology'], ['السلوك والدوافع والانفعالات', 'Behavior, Motivation, and Emotion'], ['التعلم والذاكرة', 'Learning and Memory'], ['الشخصية والصحة النفسية', 'Personality and Mental Health'], ['مدخل إلى علم الاجتماع', 'Introduction to Sociology'], ['التنشئة والعلاقات الاجتماعية', 'Socialization and Relationships']],
  },
  {
    code: 'LANG2-2', grade: 'الصف الثاني الثانوي', nameAr: 'اللغة الأجنبية الثانية', nameEn: 'Second Foreign Language',
    descriptionAr: 'الفرنسية أو الألمانية أو الإيطالية أو الإسبانية وفق اختيار الطالب.', descriptionEn: 'French, German, Italian, or Spanish according to the student’s course.',
    lessons: [['التواصل والمواقف اليومية', 'Communication and Daily Situations'], ['الدراسة والعمل', 'Study and Work'], ['السفر والثقافة', 'Travel and Culture'], ['القواعد والتراكيب', 'Grammar and Structures'], ['القراءة والكتابة', 'Reading and Writing']],
  },
  {
    code: 'REL-2', grade: 'الصف الثاني الثانوي', nameAr: 'التربية الدينية', nameEn: 'Religious Education',
    descriptionAr: 'المقررات الدينية الإسلامية أو المسيحية وفق اختيار الطالب.', descriptionEn: 'Islamic or Christian education according to the student’s course.',
    lessons: [['الإيمان والقيم', 'Faith and Values'], ['العبادات والمعاملات', 'Worship and Conduct'], ['السيرة والشخصيات', 'Biography and Figures'], ['المجتمع والتعايش', 'Community and Coexistence']],
  },
  {
    code: 'ARAB-3', grade: 'الصف الثالث الثانوي', nameAr: 'اللغة العربية', nameEn: 'Arabic Language',
    descriptionAr: 'النصوص والأدب والبلاغة والنحو والتعبير والقصة.', descriptionEn: 'Texts, literature, rhetoric, grammar, writing, and the prescribed story.',
    lessons: [['القراءة المتحررة', 'Unseen Reading'], ['النصوص الأدبية', 'Literary Texts'], ['الأدب واتجاهاته', 'Literary Movements'], ['البلاغة', 'Rhetoric'], ['النحو والصرف', 'Grammar and Morphology'], ['التعبير والكتابة', 'Writing'], ['القصة المقررة', 'Prescribed Story']],
  },
  {
    code: 'ENG-3', grade: 'الصف الثالث الثانوي', nameAr: 'اللغة الإنجليزية', nameEn: 'English Language',
    descriptionAr: 'المفردات والقواعد والقراءة والكتابة والقصة المقررة.', descriptionEn: 'Vocabulary, grammar, reading, writing, and the prescribed story.',
    lessons: [['المفردات والتعبيرات', 'Vocabulary and Expressions'], ['القواعد والتراكيب', 'Grammar and Structures'], ['القراءة والفهم', 'Reading Comprehension'], ['الكتابة والترجمة', 'Writing and Translation'], ['القصة المقررة', 'Prescribed Story']],
  },
  {
    code: 'PHYS-3', grade: 'الصف الثالث الثانوي · علمي', nameAr: 'الفيزياء', nameEn: 'Physics',
    descriptionAr: 'الكهربية التيارية والكهرومغناطيسية والفيزياء الحديثة.', descriptionEn: 'Current electricity, electromagnetism, and modern physics.',
    lessons: [['التيار الكهربي وقانون أوم', 'Electric Current and Ohm’s Law'], ['توصيل المقاومات وقانونا كيرشوف', 'Resistors and Kirchhoff’s Laws'], ['التأثير المغناطيسي وأجهزة القياس', 'Magnetic Effects and Measuring Instruments'], ['الحث الكهرومغناطيسي', 'Electromagnetic Induction'], ['دوائر التيار المتردد', 'Alternating Current Circuits'], ['ازدواجية الموجة والجسيم', 'Wave-Particle Duality'], ['الأطياف الذرية', 'Atomic Spectra'], ['الليزر', 'Lasers'], ['الإلكترونيات الحديثة', 'Modern Electronics']],
  },
  {
    code: 'CHEM-3', grade: 'الصف الثالث الثانوي · علمي', nameAr: 'الكيمياء', nameEn: 'Chemistry',
    descriptionAr: 'الكيمياء غير العضوية والتحليلية والكهربية والعضوية.', descriptionEn: 'Inorganic, analytical, electrochemical, and organic chemistry.',
    lessons: [['العناصر الانتقالية', 'Transition Elements'], ['التحليل الكيميائي', 'Chemical Analysis'], ['الاتزان الكيميائي', 'Chemical Equilibrium'], ['الكيمياء الكهربية', 'Electrochemistry'], ['العضوية: الهيدروكربونات', 'Organic Chemistry: Hydrocarbons'], ['مشتقات الهيدروكربونات', 'Hydrocarbon Derivatives'], ['الكيمياء الحيوية والبوليمرات', 'Biochemistry and Polymers']],
  },
  {
    code: 'BIO-3', grade: 'الصف الثالث الثانوي · علمي علوم', nameAr: 'الأحياء', nameEn: 'Biology',
    descriptionAr: 'الدعامة والحركة والتنسيق والتكاثر والوراثة والمناعة.', descriptionEn: 'Support, movement, coordination, reproduction, genetics, and immunity.',
    lessons: [['الدعامة والحركة في الكائنات الحية', 'Support and Movement'], ['التنسيق الهرموني', 'Hormonal Coordination'], ['التكاثر في الكائنات الحية', 'Reproduction'], ['المناعة ومقاومة الأمراض', 'Immunity and Disease Resistance'], ['الحمض النووي والتعبير الجيني', 'DNA and Gene Expression'], ['الوراثة والتكنولوجيا الحيوية', 'Genetics and Biotechnology']],
  },
  {
    code: 'MATH-3', grade: 'الصف الثالث الثانوي · علمي رياضة', nameAr: 'الرياضيات البحتة والتطبيقية', nameEn: 'Pure and Applied Mathematics',
    descriptionAr: 'التفاضل والتكامل والجبر والهندسة والميكانيكا.', descriptionEn: 'Calculus, algebra, geometry, and mechanics.',
    lessons: [['الاشتقاق وتطبيقاته', 'Differentiation and Applications'], ['التكامل وتطبيقاته', 'Integration and Applications'], ['المعادلات والدوال', 'Equations and Functions'], ['الجبر والاحتمالات', 'Algebra and Probability'], ['الهندسة الفراغية', 'Solid Geometry'], ['الاستاتيكا', 'Statics'], ['الديناميكا', 'Dynamics']],
  },
  {
    code: 'HIST-3', grade: 'الصف الثالث الثانوي · أدبي', nameAr: 'التاريخ', nameEn: 'History',
    descriptionAr: 'التاريخ المصري الحديث والمعاصر وتحليل الأحداث التاريخية.', descriptionEn: 'Modern and contemporary Egyptian history and analysis.',
    lessons: [['الحملة الفرنسية وبناء الدولة الحديثة', 'French Campaign and the Modern State'], ['مصر في القرن التاسع عشر', 'Egypt in the Nineteenth Century'], ['مصر والحركة الوطنية', 'Egypt and the National Movement'], ['الثورة المصرية والتحولات السياسية', 'Egyptian Revolution and Political Change'], ['مصر والعالم المعاصر', 'Egypt in the Contemporary World']],
  },
  {
    code: 'GEOG-3', grade: 'الصف الثالث الثانوي · أدبي', nameAr: 'الجغرافيا', nameEn: 'Geography',
    descriptionAr: 'الجغرافيا السياسية والعلاقات الدولية والخرائط.', descriptionEn: 'Political geography, international relations, and maps.',
    lessons: [['مدخل إلى الجغرافيا السياسية', 'Introduction to Political Geography'], ['الدولة ومقوماتها', 'The State and Its Components'], ['الحدود السياسية', 'Political Boundaries'], ['التكتلات والمنظمات الدولية', 'International Blocs and Organizations'], ['القوى السياسية والعلاقات الدولية', 'Political Powers and International Relations']],
  },
  {
    code: 'STAT-3', grade: 'الصف الثالث الثانوي · أدبي', nameAr: 'الإحصاء', nameEn: 'Statistics',
    descriptionAr: 'البيانات الوصفية والاحتمال والتوزيعات الإحصائية.', descriptionEn: 'Descriptive data, probability, and statistical distributions.',
    lessons: [['عرض البيانات وتلخيصها', 'Data Presentation and Summary'], ['مقاييس النزعة المركزية والتشتت', 'Central Tendency and Dispersion'], ['الارتباط والانحدار', 'Correlation and Regression'], ['الاحتمال وقواعده', 'Probability and Its Rules'], ['التوزيعات الاحتمالية', 'Probability Distributions']],
  },
  {
    code: 'LANG2-3', grade: 'الصف الثالث الثانوي', nameAr: 'اللغة الأجنبية الثانية', nameEn: 'Second Foreign Language',
    descriptionAr: 'الفرنسية أو الألمانية أو الإيطالية أو الإسبانية وفق اختيار الطالب.', descriptionEn: 'French, German, Italian, or Spanish according to the student’s course.',
    lessons: [['مواقف التواصل اليومية', 'Everyday Communication'], ['المجتمع والثقافة', 'Society and Culture'], ['القواعد والتراكيب', 'Grammar and Structures'], ['القراءة والفهم', 'Reading Comprehension'], ['الكتابة والتعبير', 'Writing and Expression']],
  },
  {
    code: 'REL-3', grade: 'الصف الثالث الثانوي', nameAr: 'التربية الدينية', nameEn: 'Religious Education',
    descriptionAr: 'المقررات الدينية الإسلامية أو المسيحية وفق اختيار الطالب.', descriptionEn: 'Islamic or Christian education according to the student’s course.',
    lessons: [['الإيمان والقيم والأخلاق', 'Faith, Values, and Ethics'], ['العبادات والسلوك', 'Worship and Conduct'], ['السيرة والشخصيات الدينية', 'Religious Biography and Figures'], ['المواطنة والتعايش', 'Citizenship and Coexistence']],
  },
];

export function ensureCurriculum(db: DatabaseSync): void {
  const teacher = db.prepare("SELECT id FROM users WHERE role = 'teacher' ORDER BY id LIMIT 1").get() as { id: number } | undefined;
  const fallback = db.prepare('SELECT id FROM users ORDER BY id LIMIT 1').get() as { id: number } | undefined;
  const teacherId = teacher?.id ?? fallback?.id;
  if (!teacherId) return;

  const insertSubject = db.prepare(`
    INSERT INTO subjects (name_ar, name_en, code, grade_level, description_ar, description_en, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      grade_level = excluded.grade_level,
      description_ar = excluded.description_ar,
      description_en = excluded.description_en
  `);
  const selectSubject = db.prepare('SELECT id FROM subjects WHERE code = ?') as unknown as { get(code: string): { id: number } | undefined };
  const linkTeacher = db.prepare('INSERT OR IGNORE INTO subject_teacher (subject_id, teacher_id) VALUES (?, ?)');
  const selectLesson = db.prepare('SELECT id FROM lessons WHERE subject_id = ? AND title_ar = ?') as unknown as { get(subjectId: number, titleAr: string): { id: number } | undefined };
  const insertLesson = db.prepare('INSERT INTO lessons (subject_id, teacher_id, title_ar, title_en, order_index, created_at) VALUES (?, ?, ?, ?, ?, ?)');
  const now = Date.now();

  for (const subject of curriculum) {
    insertSubject.run(subject.nameAr, subject.nameEn, subject.code, subject.grade, subject.descriptionAr, subject.descriptionEn, now);
    const row = selectSubject.get(subject.code);
    if (!row) continue;
    if (teacher) linkTeacher.run(row.id, teacher.id);
    subject.lessons.forEach(([titleAr, titleEn], index) => {
      if (!selectLesson.get(row.id, titleAr)) insertLesson.run(row.id, teacherId, titleAr, titleEn, index + 1, now);
    });
  }
}
