import { CourseCollection, Lesson, UserChallenge } from '../types';

export const COVER_IMAGES = {
  miniStories: '/src/assets/images/cover_mini_stories_1796746758270.jpg',
  news: '/src/assets/images/cover_news_briefing_1796746758567.jpg',
  podcast: '/src/assets/images/cover_podcast_transcript_1796746759248.jpg',
  japanese: '/src/assets/images/cover_japanese_essays_1796746759276.jpg',
  literature: '/src/assets/images/cover_classic_literature_1796746760058.jpg',
};

export const COURSES: CourseCollection[] = [
  {
    id: 'course_es_mini',
    language: 'es',
    title: 'Mini Historias — Ciclo Cotidiano',
    description: 'Graded A1–A2 stories that naturally repeat core verbs and everyday expressions across 4 episodes.',
    level: 'A1',
    category: 'Mini Stories',
    coverImage: COVER_IMAGES.miniStories,
    lessonCount: 3,
  },
  {
    id: 'course_es_news',
    language: 'es',
    title: 'Crónica Urbana y Cultura',
    description: 'Authentic journalism and urban lifestyle essays from Madrid, Mexico City, and Buenos Aires.',
    level: 'B1',
    category: 'News',
    coverImage: COVER_IMAGES.news,
    lessonCount: 2,
  },
  {
    id: 'course_fr_mini',
    language: 'fr',
    title: 'Mini Histoires — La Vie Quotidienne',
    description: 'Short narrative episodes repeating essential French verbs, connectors, and spoken phrasing.',
    level: 'A1',
    category: 'Mini Stories',
    coverImage: COVER_IMAGES.miniStories,
    lessonCount: 2,
  },
  {
    id: 'course_ja_essays',
    language: 'ja',
    title: '京都の暮らしと季節の随筆',
    description: 'Accessible Japanese essays and mini stories tokenized cleanly into words without spaces.',
    level: 'A2',
    category: 'Culture',
    coverImage: COVER_IMAGES.japanese,
    lessonCount: 2,
  },
  {
    id: 'course_de_podcast',
    language: 'de',
    title: 'Alltag & Ideen — Podcast-Transkripte',
    description: 'Natural conversational German transcripts about coffee culture, trains, and city neighborhoods.',
    level: 'B1',
    category: 'Podcast',
    coverImage: COVER_IMAGES.podcast,
    lessonCount: 2,
  },
];

export const CURATED_LESSONS: Lesson[] = [
  // SPANISH
  {
    id: 'es_mini_1',
    language: 'es',
    title: 'Mini Historia 1: El café de la mañana',
    subtitle: 'Mini Historias · Episodio 1',
    category: 'Mini Stories',
    courseId: 'course_es_mini',
    courseTitle: 'Mini Historias — Ciclo Cotidiano',
    episodeNumber: 1,
    level: 'A1',
    coverImage: COVER_IMAGES.miniStories,
    sourceType: 'library',
    text: `Todos los días, Elena se despierta a las siete de la mañana. Abre la ventana de su pequeño apartamento en Valencia y respira el aire fresco del mar. Hoy tiene una reunión importante en el centro, pero primero necesita tomar un café muy fuerte.

Elena baja las escaleras rápidamente y camina por la calle tranquila. En la esquina hay una cafetería antigua que se llama El Sol. El dueño, Mateo, siempre saluda a todos los clientes con una sonrisa amable.

—Buenos días, Elena —dice Mateo mientras prepara la máquina—. ¿Lo de siempre?

—Sí, por favor, un café con leche y una tostada con tomate —responde ella mirando su reloj.

Mientras espera, Elena escucha la conversación de dos señores mayores que leen el periódico. Hablan del tiempo, del fútbol y de los precios en el mercado central. Elena sonríe porque le gusta escuchar el ritmo de su barrio por la mañana.

Cuando termina su desayuno, paga con unas monedas y sale hacia la estación del metro. El sol brilla sobre los edificios antiguos. Aunque el día será largo y lleno de trabajo, Elena siente que todo va a salir bien.`,
    durationMinutes: 3,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 192,
  },
  {
    id: 'es_mini_2',
    language: 'es',
    title: 'Mini Historia 2: El tren de las nueve',
    subtitle: 'Mini Historias · Episodio 2',
    category: 'Mini Stories',
    courseId: 'course_es_mini',
    courseTitle: 'Mini Historias — Ciclo Cotidiano',
    episodeNumber: 2,
    level: 'A1',
    coverImage: COVER_IMAGES.miniStories,
    sourceType: 'library',
    text: `Elena llega a la estación justo a las ocho y cincuenta. Muchas personas caminan deprisa con mochilas y carpetas. Ella busca su billete en el bolsillo del abrigo, pero no lo encuentra.

—¿Dónde está mi tarjeta del metro? —piensa preocupada.

Mira dentro de su bolso, entre las llaves, un cuaderno azul y sus gafas de sol. Por fin, encuentra la tarjeta debajo de un libro pequeño. Respira tranquila y pasa por el control antes de que cierren las puertas del tren.

Dentro del vagón no hay asientos libres, así que Elena se queda de pie cerca de la puerta. Un niño pequeño mira por la ventana con curiosidad y señala los carteles de colores. Su madre lee una novela en silencio.

Tres paradas después, Elena baja en la plaza principal. Sube las escaleras hacia la calle amplia y ve el edificio moderno donde trabaja. Llega cinco minutos antes de la reunión, justo a tiempo para preparar sus notas.`,
    durationMinutes: 3,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 164,
  },
  {
    id: 'es_mini_3',
    language: 'es',
    title: 'Mini Historia 3: La cena en el mercado',
    subtitle: 'Mini Historias · Episodio 3',
    category: 'Mini Stories',
    courseId: 'course_es_mini',
    courseTitle: 'Mini Historias — Ciclo Cotidiano',
    episodeNumber: 3,
    level: 'A2',
    coverImage: COVER_IMAGES.miniStories,
    sourceType: 'library',
    text: `Por la tarde, después de terminar su trabajo, Elena queda con su amigo Carlos cerca del mercado. Carlos ha pasado todo el día en la biblioteca estudiando historia del arte y tiene mucha hambre.

—¿Qué te apetece cenar hoy? —pregunta Carlos cuando se encuentran bajo el reloj antiguo.

—Podemos comprar fruta fresca, queso y pan caliente, y luego sentarnos en la plaza —sugiere Elena.

Entran juntos en el mercado cubierto. El lugar huele a especias, aceitunas y pan recién hecho. Compran naranjas dulces, un trozo de queso curado y dos empanadas todavía tibias. La vendedora les regala un par de higos para probar.

Más tarde, se sientan en un banco de piedra mientras cae la tarde. El cielo cambia de azul claro a naranja suave. Hablan de sus planes para el verano y de un viaje en tren hacia el norte que quieren hacer pronto.`,
    durationMinutes: 3,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 155,
  },
  {
    id: 'es_news_1',
    language: 'es',
    title: 'Las librerías independientes resisten en el centro histórico',
    subtitle: 'Crónica Urbana · Cultura',
    category: 'News',
    courseId: 'course_es_news',
    courseTitle: 'Crónica Urbana y Cultura',
    level: 'B1',
    coverImage: COVER_IMAGES.news,
    sourceType: 'library',
    text: `En los últimos cinco años, decenas de librerías de barrio han transformado su modelo para sobrevivir al comercio digital y al aumento de los alquileres urbanos. En lugar de competir en volumen, estos espacios apuestan por la curaduría personal, los clubes de lectura semanales y los encuentros con traductores y ensayistas.

Cada jueves por la tarde, un grupo diverso de lectores se reúne entre estanterías de madera para debatir una novela breve. Algunos llegan directamente desde la oficina; otros son estudiantes universitarios que buscan recomendaciones fuera de los algoritmos habituales.

"La gente no entra solamente a comprar un libro concreto", explica Lucía Navarro, propietaria de un local fundado en 1998. "Viene a conversar, a descubrir un autor desconocido y a pasar media hora sin mirar el teléfono."

Además, varias tiendas han incorporado pequeñas barras de café de especialidad y secciones dedicadas a idiomas extranjeros, lo que atrae tanto a viajeros como a residentes que aprenden una segunda lengua mediante la lectura extensa.`,
    durationMinutes: 4,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 165,
  },
  {
    id: 'es_podcast_1',
    language: 'es',
    title: 'Episodio 14: Cómo escuchar mejor cuando lees en otro idioma',
    subtitle: 'Podcast Comprensible · Transcripción',
    category: 'Podcast',
    courseId: 'course_es_news',
    courseTitle: 'Crónica Urbana y Cultura',
    level: 'B2',
    coverImage: COVER_IMAGES.podcast,
    sourceType: 'library',
    text: `Bienvenidos a un nuevo episodio de Palabras en Contexto. Hoy vamos a conversar sobre un hábito que cambia por completo la velocidad con la que adquirimos vocabulario: combinar la lectura diaria con la escucha repetida de textos auténticos.

Muchas personas piensan que primero deben memorizar listas interminables de verbos irregulares antes de abrir un libro o escuchar un pódcast real. Sin embargo, cuando leemos una historia interesante que entendemos al ochenta o noventa por ciento, el cerebro deduce el sentido de las palabras nuevas sin esfuerzo consciente.

Si además escuchamos ese mismo episodio mientras caminamos o cocinamos, consolidamos la pronunciación, el ritmo de las frases y las preposiciones naturales. No hace falta entender cada detalle la primera vez; la repetición espaciada ocurre de forma orgánica al volver a encontrar las mismas expresiones en artículos distintos.`,
    durationMinutes: 4,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 140,
  },

  // FRENCH
  {
    id: 'fr_mini_1',
    language: 'fr',
    title: 'Mini Histoire 1 : Le marché du dimanche',
    subtitle: 'Mini Histoires · Épisode 1',
    category: 'Mini Stories',
    courseId: 'course_fr_mini',
    courseTitle: 'Mini Histoires — La Vie Quotidienne',
    episodeNumber: 1,
    level: 'A1',
    coverImage: COVER_IMAGES.miniStories,
    sourceType: 'library',
    text: `Chaque dimanche matin, Lucas va au marché près du canal avec son grand sac en toile. Il aime arriver tôt, quand les rues sont encore calmes et que les boulangers sortent les croissants chauds.

Devant le premier stand, une dame vend des pommes rouges, des poires et des tomates du jardin. Lucas choisit quatre pommes et demande le prix avec politesse.

—Bonjour madame, combien coûtent ces poires aujourd'hui ?

—Trois euros le kilo, jeune homme. Elles sont très sucrées cette semaine !

Plus loin, un musicien joue de l'accordéon sous les arbres. Les voisins discutent devant les étals de fromage et achètent des fleurs pour la table du déjeuner. Lucas achète une baguette fraîche et rentre chez lui à pied en écoutant les oiseaux.`,
    durationMinutes: 3,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 128,
  },
  {
    id: 'fr_mini_2',
    language: 'fr',
    title: 'Mini Histoire 2 : La lettre oubliée',
    subtitle: 'Mini Histoires · Épisode 2',
    category: 'Mini Stories',
    courseId: 'course_fr_mini',
    courseTitle: 'Mini Histoires — La Vie Quotidienne',
    episodeNumber: 2,
    level: 'A2',
    coverImage: COVER_IMAGES.literature,
    sourceType: 'library',
    text: `En rangeant un vieux bureau en chêne, Claire découvre une enveloppe bleue glissée derrière un tiroir. L'écriture à l'encre noire appartient à son grand-père, qui voyageait souvent entre Lyon et Marseille dans les années soixante.

Dans cette lettre courte, il décrit une soirée d'été passée sur le port, le bruit des bateaux et une recette secrète de tarte aux abricots. Claire sourit en lisant chaque phrase lentement. Elle décide d'essayer la recette dès ce week-end avec sa sœur.`,
    durationMinutes: 2,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 83,
  },
  {
    id: 'fr_news_1',
    language: 'fr',
    title: 'Les trains de nuit retrouvent de nouveaux voyageurs en Europe',
    subtitle: 'Actualités · Société',
    category: 'News',
    level: 'B1',
    coverImage: COVER_IMAGES.news,
    sourceType: 'library',
    text: `Après plusieurs décennies de déclin, les lignes ferroviaires de nuit connaissent un regain d'intérêt remarquable à travers le continent. De plus en plus de voyageurs préfèrent s'endormir dans une cabine confortable à Paris ou à Vienne et se réveiller au cœur d'une autre capitale européenne.

Ce mode de transport répond à la fois à des préoccupations écologiques et au désir de retrouver un rythme de voyage plus lent. Les compagnies investissent désormais dans des voitures modernisées, équipées de prises électriques, de cabines familiales et d'un petit-déjeuner servi avant l'arrivée en gare.`,
    durationMinutes: 3,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 95,
  },

  // JAPANESE
  {
    id: 'ja_mini_1',
    language: 'ja',
    title: '朝の静かな喫茶店',
    subtitle: '京都の暮らし · 第1話',
    category: 'Mini Stories',
    courseId: 'course_ja_essays',
    courseTitle: '京都の暮らしと季節の随筆',
    episodeNumber: 1,
    level: 'A2',
    coverImage: COVER_IMAGES.japanese,
    sourceType: 'library',
    text: `毎朝、健太は七時に起きて、近所の小さな喫茶店へ行きます。店の前には古い木の看板があり、中に入ると温かいコーヒーのいい匂いがします。

「おはようございます。今日も寒いですね」と店主が笑顔で言います。

健太は窓の近くの席に座って、熱いブラックコーヒーと厚切りのトーストを注文します。窓の外では、学生たちが自転車に乗って急いで通っていきます。健太はカバンから文庫本を出して、ゆっくりと十ページほど読みます。朝のこの静かな時間が、一日の中で一番好きです。`,
    durationMinutes: 3,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 110,
  },
  {
    id: 'ja_essay_1',
    language: 'ja',
    title: '雨の日の古本屋散歩',
    subtitle: '京都の暮らし · 第2話',
    category: 'Culture',
    courseId: 'course_ja_essays',
    courseTitle: '京都の暮らしと季節の随筆',
    episodeNumber: 2,
    level: 'B1',
    coverImage: COVER_IMAGES.japanese,
    sourceType: 'library',
    text: `土曜日の午後、雨が降り始めたので、美咲は傘をさして大学の近くの古本屋へ入りました。店内はとても静かで、古い紙の落ち着いた香りが漂っています。

棚には文学、歴史、旅行記など、たくさんの本が並んでいます。美咲は表紙の色がきれいな古いエッセイ集を一冊見つけました。ページをめくると、前の持ち主が鉛筆で引いた細い線が少しだけ残っています。知らない誰かが昔この文章を大切にしていたと思うと、不思議な気持ちになります。`,
    durationMinutes: 3,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 105,
  },

  // GERMAN
  {
    id: 'de_podcast_1',
    language: 'de',
    title: 'Kaffeehauskultur und ruhige Nachmittage',
    subtitle: 'Alltag & Ideen · Folge 1',
    category: 'Podcast',
    courseId: 'course_de_podcast',
    courseTitle: 'Alltag & Ideen — Podcast-Transkripte',
    episodeNumber: 1,
    level: 'B1',
    coverImage: COVER_IMAGES.podcast,
    sourceType: 'library',
    text: `Willkommen zu einer neuen Folge unseres Podcasts. Heute sprechen wir über ein Thema, das fast jeder aus eigener Erfahrung kennt: die Ruhe eines traditionellen Kaffeehauses am Nachmittag.

Viele Menschen gehen nicht nur dorthin, um schnell einen Espresso zu trinken. Sie nehmen eine Zeitung mit, schreiben Gedanken in ein Notizbuch oder beobachten einfach den Regen draußen vor dem großen Fenster. In einer Welt voller kurzer Nachrichten bietet ein solcher Ort genau die richtige Pause, um konzentriert ein Buch zu lesen.`,
    durationMinutes: 3,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 84,
  },
  {
    id: 'de_mini_1',
    language: 'de',
    title: 'Der Spaziergang am Fluss',
    subtitle: 'Alltag & Ideen · Folge 2',
    category: 'Mini Stories',
    courseId: 'course_de_podcast',
    courseTitle: 'Alltag & Ideen — Podcast-Transkripte',
    episodeNumber: 2,
    level: 'A1',
    coverImage: COVER_IMAGES.miniStories,
    sourceType: 'library',
    text: `Am Samstagmorgen scheint die Sonne hell über der Stadt. Jonas zieht seine Jacke an und geht mit seinem Hund zum Fluss. Auf dem Weg trifft er seine Nachbarin Anna, die gerade frische Brötchen vom Bäcker holt.

Sie unterhalten sich kurz über das schöne Wochenende und gehen dann weiter. Am Wasser sitzen schon einige Leute auf den Bänken und trinken warmen Tee aus Thermoskannen.`,
    durationMinutes: 2,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 64,
  },

  // ITALIAN
  {
    id: 'it_mini_1',
    language: 'it',
    title: 'Una passeggiata nel centro storico',
    subtitle: 'Racconti Brevi · Episodio 1',
    category: 'Mini Stories',
    level: 'A2',
    coverImage: COVER_IMAGES.miniStories,
    sourceType: 'library',
    text: `Ogni pomeriggio, Giulia esce dal lavoro alle cinque e fa una passeggiata attraverso le strade strette del centro. Le piace fermarsi davanti alla vecchia libreria vicino alla piazza e guardare i nuovi romanzi in vetrina.

Oggi compra un giornale locale e prende un caffè al banco prima di tornare a casa. Il barista conosce tutti i clienti per nome e prepara sempre un espresso perfetto in pochi secondi.`,
    durationMinutes: 2,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 69,
  },

  // MANDARIN CHINESE
  {
    id: 'zh_mini_1',
    language: 'zh',
    title: '周末的茶馆和老朋友',
    subtitle: '日常故事 · 第一课',
    category: 'Mini Stories',
    level: 'A2',
    coverImage: COVER_IMAGES.japanese,
    sourceType: 'library',
    text: `星期天下午，天气很凉爽，小李和两位大学同学约在公园旁边的一家茶馆见面。茶馆里很安静，窗外可以看到高大的树和慢慢走过的行人。

他们点了一壶热乌龙茶和几盘点心。大家聊起了最近读过的书、工作的变化，还有下个月去南方旅行的计划。一边喝茶一边聊天，时间过得很快。`,
    durationMinutes: 2,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 90,
  },

  // PORTUGUESE
  {
    id: 'pt_mini_1',
    language: 'pt',
    title: 'A livraria perto da praia',
    subtitle: 'Histórias Curtas · Episódio 1',
    category: 'Mini Stories',
    level: 'A2',
    coverImage: COVER_IMAGES.literature,
    sourceType: 'library',
    text: `Toda sexta-feira à tarde, Mariana caminha até uma pequena livraria perto da avenida principal. O lugar tem estantes altas, música calma e um cheiro agradável de papel novo.

Ela gosta de escolher um romance curto para ler durante o fim de semana na varanda. Enquanto procura um livro na prateleira de história, encontra um amigo antigo que não via há dois anos.`,
    durationMinutes: 2,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 64,
  },

  // KOREAN
  {
    id: 'ko_mini_1',
    language: 'ko',
    title: '조용한 동네 서점에서',
    subtitle: '일상 이야기 · 1화',
    category: 'Mini Stories',
    level: 'A2',
    coverImage: COVER_IMAGES.literature,
    sourceType: 'library',
    text: `비 오는 일요일 오후에 민수는 집 근처에 있는 작은 서점에 갔습니다. 서점 안에는 따뜻한 조명이 켜져 있고 잔잔한 음악이 흐르고 있었습니다.

민수는 새로 나온 수필집 한 권을 골라 창가 의자에 앉았습니다. 창밖으로 우산을 쓰고 지나가는 사람들의 모습이 보였습니다. 따뜻한 차를 마시며 책을 읽는 시간이 참 편안했습니다.`,
    durationMinutes: 2,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 55,
  },

  // RUSSIAN
  {
    id: 'ru_mini_1',
    language: 'ru',
    title: 'Утренний поезд в Петербург',
    subtitle: 'Короткие истории · Выпуск 1',
    category: 'Mini Stories',
    level: 'A2',
    coverImage: COVER_IMAGES.news,
    sourceType: 'library',
    text: `Ранним утром Алексей пришёл на вокзал с небольшим рюкзаком и термосом горячего чая. За окном поезда медленно проплывали леса, маленькие деревянные станции и тихие поля.

Он открыл интересную книгу и начал читать, иногда поглядывая на пейзаж. В вагоне было спокойно, и дорога показалась совсем короткой.`,
    durationMinutes: 2,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 47,
  },

  // ARABIC
  {
    id: 'ar_mini_1',
    language: 'ar',
    title: 'صباح في المكتبة القديمة',
    subtitle: 'قصص قصيرة · الحلقة 1',
    category: 'Mini Stories',
    level: 'A2',
    coverImage: COVER_IMAGES.literature,
    sourceType: 'library',
    text: `في صباح يوم السبت، ذهب سامي إلى المكتبة القديمة في وسط المدينة. كانت الرفوف الخشبية مليئة بالكتب التاريخية والروايات الكلاسيكية. جلس سامي بجانب النافذة وبدأ يقرأ قصة قصيرة بهدوء بينما يشرب الشاي الدافئ.`,
    durationMinutes: 2,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 36,
  },
];

export const DEFAULT_CHALLENGES: UserChallenge[] = [
  {
    id: 'challenge_90_day',
    title: '90-Day Reading & Listening Challenge',
    description: 'Read 15,000 target-language words over 90 days through daily stories and articles.',
    language: 'all',
    targetWords: 15000,
    progressWords: 0,
    durationDays: 90,
    joined: true,
  },
  {
    id: 'challenge_30_sprint',
    title: '30-Day 5,000-Word Sprint',
    description: 'Build momentum by logging 5,000 words read this month across any lessons.',
    language: 'all',
    targetWords: 5000,
    progressWords: 0,
    durationDays: 30,
    joined: false,
  },
  {
    id: 'challenge_weekend_story',
    title: 'Mini Stories Immersion Week',
    description: 'Complete 1,500 words of graded Mini Stories and review due Linx daily.',
    language: 'all',
    targetWords: 1500,
    progressWords: 0,
    durationDays: 7,
    joined: false,
  },
];

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  metric: 'knownWords' | 'linx' | 'streak' | 'wordsRead' | 'reviews';
  threshold: number;
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  { id: 'first_linx', title: 'First Linx Saved', description: 'Save your first word in context', metric: 'linx', threshold: 1 },
  { id: 'linx_25', title: 'Collector of Phrases', description: 'Create 25 tracked Linx', metric: 'linx', threshold: 25 },
  { id: 'known_50', title: '50 Known Words', description: 'Reach 50 known words in your active language', metric: 'knownWords', threshold: 50 },
  { id: 'known_250', title: '250 Known Words', description: 'Reach 250 known words in your active language', metric: 'knownWords', threshold: 250 },
  { id: 'known_500', title: 'A1 Foundation', description: 'Unlock 500 known words milestone', metric: 'knownWords', threshold: 500 },
  { id: 'read_1000', title: 'Avid Reader', description: 'Read 1,000 words across lessons', metric: 'wordsRead', threshold: 1000 },
  { id: 'streak_7', title: '7-Day Habit', description: 'Maintain a 7-day learning streak', metric: 'streak', threshold: 7 },
  { id: 'reviews_20', title: 'Memory Builder', description: 'Complete 20 SRS vocabulary reviews', metric: 'reviews', threshold: 20 },
];

export function buildFallbackStarterLesson(languageCode: string, languageName: string, nativeName: string): Lesson {
  return {
    id: `starter_${languageCode}`,
    language: languageCode,
    title: `${nativeName} Starter Guide: Input & Reading Practice`,
    subtitle: 'Guided Introduction · Ready to Import',
    category: 'Mini Stories',
    level: 'A1',
    coverImage: COVER_IMAGES.miniStories,
    sourceType: 'library',
    text: `Welcome to ${languageName} (${nativeName}) on Lektura. Import any ${languageName} article, YouTube transcript, podcast episode, or short story using the Import Lesson button above, or paste your own ${languageName} text directly to begin tapping words, listening to native speech, and building your Known Words count.`,
    durationMinutes: 1,
    currentPage: 0,
    completedPages: [],
    isCompleted: false,
    wordCount: 52,
  };
}
