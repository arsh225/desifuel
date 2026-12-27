/**
 * Works out the nutrition of a meal described in plain words.
 *
 * The text is split into foods and amounts, and each food is looked up by its whole name. A food that is not in the
 * list is reported as not found. It is never swapped for a dish that only shares a word with it.
 */

import type { FoodItem, NutritionEstimate } from '@/types';
import type { FoodDatabaseType } from '@/hooks/useFoodDatabase';

// ============================================================================
// TYPES
// ============================================================================

export interface ParsedIngredient {
  name: string;
  /** What we counted, for people to check: "2 × Whole wheat roti (80 g)" */
  label: string;
  quantity: number;
  unit: string; // '' when the food itself is counted ("2 roti")
  grams: number;
  confidence: number; // 0-1
  food: FoodItem;
}

export interface ParsedRecipe {
  ingredients: ParsedIngredient[];
  notFound: NutritionEstimate['notFound'];
  servings: number;
}

export interface ParseOptions {
  database: FoodDatabaseType;
  defaultServings?: number;
}

// ============================================================================
// AMOUNTS
// ============================================================================

/** Grams in a measure when the food lists no serving of its own for it. */
const UNIT_TO_GRAMS: Record<string, number> = {
  g: 1, kg: 1000, ml: 1, l: 1000,
  katori: 150, bowl: 150, cup: 180, glass: 200, tbsp: 15, tsp: 5, handful: 30, slice: 30,
};

const NUMBER_WORDS: Record<string, number> = {
  half: 0.5, quarter: 0.25, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  couple: 2, few: 3, 'a little': 0.5, thoda: 0.5, thodi: 0.5, thode: 0.5, pinch: 0.01, dash: 0.02,
  aadha: 0.5, aadhi: 0.5, adha: 0.5, ek: 1, dedh: 1.5, dhai: 2.5, teen: 3, chaar: 4, char: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, das: 10,
};
/** Not an amount: a "half fry" is an egg, and "half tandoori chicken" is half of the bird, not of a serving */
const HALVES = String.raw`(?:half|quarter)[ -](?:fry|fried|boiled|grill|al ?faham|(?:tandoori|roast) (?:chicken|murgh)|tandoori(?: and| with| ?[,.\n]|$))`;
/** "Half", "a couple of" */
const NUMBER_WORD = new RegExp(String.raw`\b(?:an? )?(?!${HALVES})(${Object.keys(NUMBER_WORDS).join('|')})(?: of)?\b`, 'g');

// Spellings of a measure → its name in UNIT_TO_GRAMS and in serving labels
const MEASURES: Record<string, string> = {
  g: 'g', gm: 'g', gms: 'g', grm: 'g', grms: 'g', gram: 'g', grams: 'g', kg: 'kg', kgs: 'kg', kilogram: 'kg',
  ml: 'ml', l: 'l', lt: 'l', ltr: 'l', liter: 'l', litre: 'l', liters: 'l', litres: 'l',
  katori: 'katori', katoris: 'katori', vati: 'katori', wati: 'katori', bowl: 'bowl', bowls: 'bowl',
  cup: 'cup', cups: 'cup', kulhad: 'cup', glass: 'glass', glasses: 'glass', gilas: 'glass',
  tbsp: 'tbsp', tbs: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp', chammach: 'tbsp', chamach: 'tbsp', spoon: 'tbsp', spoons: 'tbsp',
  tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  handful: 'handful', handfuls: 'handful', slice: 'slice', slices: 'slice',
  piece: 'piece', pieces: 'piece', pc: 'piece', pcs: 'piece', nos: 'piece',
  plate: 'plate', plates: 'plate', serving: 'serving', servings: 'serving', portion: 'serving', portions: 'serving',
  packet: 'packet', packets: 'packet', pack: 'packet', packs: 'packet', pkt: 'packet', sachet: 'sachet', sachets: 'sachet',
  scoop: 'scoop', scoops: 'scoop', can: 'can', cans: 'can', bottle: 'bottle', bottles: 'bottle', pint: 'pint', pints: 'pint',
  peg: 'peg', pegs: 'peg', shot: 'peg', shots: 'peg', bar: 'bar', bars: 'bar', cube: 'cube', cubes: 'cube', cone: 'cone', cones: 'cone',
};
const MEASURE = Object.keys(MEASURES)
  .sort((a, b) => b.length - a.length)
  .join('|');
const WEIGHTS = ['g', 'kg', 'ml', 'l'];

const NUMBER = String.raw`(?:\d+ \d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)`;
const AMOUNTS = new RegExp(
  String.raw`(?<![\w.])(${NUMBER})(?: ?(?:-|to) ?(${NUMBER}))? ?(?:x )?(?:(small|medium|large|big) )?(?:(${MEASURE})(?![a-z]))?`,
  'g'
);
/** "a glass", "had large katori": one of it */
const ONE_MEASURE = new RegExp(String.raw`\b(?:an?|had|ate|in) (?=(?:(?:small|medium|large|big) )?(?:${MEASURE})\b)`, 'g');

/** "3 pizza slices" */
const PIECES_OF = new RegExp(String.raw`(\d) ((?:(?!(?:with|and|aur|${MEASURE})\b)[a-z]+ ){1,3})(pieces?|pcs|slices?|scoops?)\b`, 'g');

/** Words around a food in a question or a sentence, in English and in Hinglish. Compared as spelled: "good" sounds like gud. */
const SENTENCE = new Set(
  (
    'how many much what whats which is are was were am be been there do does did i im ive we my me our us you your he she it its this that the a an some any if ' +
    'can could should would will have has had having get got take took taken make made grab grabbed order ordered buy bought eat ate eaten eating drink drank drunk drinking ' +
    'consume consumed finish finished try tried want wanted need needed like just then also only now today tonight yesterday morning afternoon evening night breakfast brunch lunch ' +
    'dinner supper snack snacks meal food for at on by about in of from as to so per around approx approximately roughly almost maybe please pls plz tell show log logged add ' +
    'added estimate count calculate check find give see know suggest recommend contain contains include includes including mom mum moms mums office out info value values content ' +
    'calorie calories cal cals kcal macro macros nutrition nutritional nutrient nutrients hi hey hello ok okay thanks something ' +
    'good best nice healthy delicious yummy high low little bit extra ' +
    'kitna kitni kitne hai hain h hota hoti hote hua hui tha thi mai main mein maine mene mujhe mere mera meri hum humne ne ko se sa si tak bhi toh abhi sirf bas khana khaya khayi ' +
    'khaye khata khati khate khane piya piyi liya liye aaj kal subah dopahar shaam raat din nashta nashte batao bata karo kar kya chahiye paas'
  ).split(' ')
);
/** Asked about a food, "protein in paneer", unless a food comes next: "protein paratha" and "low fat milk" are names. */
const NUTRIENTS = new Set('protein proteins carb carbs fat fats fiber fibre'.split(' '));

/**
 * What the words may name, with less and less of the sentence around them. "I had an energy drink today" gives
 * "energy drink" before "energy". The last one has every sentence word taken out. A comma stands for an amount.
 */
const namesIn = (said: string[]): string[] => {
  const isAround = (w = ',') => w === ',' || SENTENCE.has(w);
  const around = said.map((w, i) => isAround(w) || (NUTRIENTS.has(w) && (isAround(said[i + 1]) || NUTRIENTS.has(said[i + 1]))));
  const [start, end] = [around.indexOf(false), around.lastIndexOf(false) + 1];
  if (!end) return [];
  const text = (some: string[]) => some.filter((w) => w !== ',').join(' ');
  const out: string[] = [];
  for (let from = 0; from <= start; from++) for (let to = said.length; to >= end; to--) out.push(text(said.slice(from, to)));
  return [...out, text(said.filter((_, i) => !around[i]))];
};

/** When it was eaten: "banana before my workout" is a banana. */
export const MEAL_TIME = /\b(?:pre|post|before|after)[ -]?(?:my |the |a )?(?:work ?out|gym|training|exercise|run|yoga|walk)\b/gi;

/** "for 4 people", "serves 4", "makes 4 servings". Not "2 servings of dal", which is an amount eaten. */
const SERVINGS = /(?:(?:for|makes) )?(\d+) ?(?:people|persons)\b|(?:serves? (?=\d+\b)|(?:makes|for) (?=\d+ servings?\b))(\d+)(?: servings?)?/g;

const toNumber = (text: string): number =>
  text.split(' ').reduce((sum, part) => {
    const [top, bottom] = part.split('/').map(Number);
    return sum + (bottom ? top / bottom : top);
  }, 0);

interface Amount {
  quantity: number;
  unit: string; // '' when the food itself is counted ("2 roti")
  size?: string;
}

// ============================================================================
// FOOD NAMES
// ============================================================================

/**
 * One word per line in its spellings and translations. The first is the one we compare by. "_" joins two words.
 * Only what `sound` misses: "panner", "sabji", "gobhi" and "chapathi" need no entry here.
 */
const SAME_WORD = `
aloo alu potato batata bateta batatyachi alugadda alugedde urulai urulaikizhangu urulai_kizhangu
gobi cauliflower phool_gobi phulkopi
cabbage patta_gobi band_gobi bandhakopi kobi kobichi muttaikose
capsicum shimla_mirch bell_pepper
shakarkandi sweet_potato shakarkand
baingan brinjal eggplant aubergine baigan bengan began begun vangi vangyache vangyachi ringan ringna vankaya kathirikai kathirikkai badanekai vazhuthananga
bhindi okra lady_finger ladies_finger ladyfinger bhendi bhendichi bhinda bendakaya vendakkai vendakka bendekai dherosh
lauki dudhi ghiya bottle_gourd lau sorakaya sorakkai sorekai anapakaya churakka
karela bitter_gourd pavakkai pavakka kakarakaya hagalakai uchhe korola karli karle
turai tori ridge_gourd beerakaya peerkangai heerekai dodka
parwal pointed_gourd potol potoler potala
kundru ivy_gourd tindora tendli tondli dondakaya kovakkai kovakka tondekai giloda
kaddu pumpkin bhopla kumro mathanga poosanikai gummadikaya kumbalakai kohda
matar mutter matter muttar pea green_pea vatana
gajar carrot
mooli radish
pyaz onion pyaza kanda ullipaya vengayam ulli savala dungri
tamatar tomato tameta thakkali
kamalkakdi kamal_kakdi lotus_stem
kathal jackfruit
suran yam jimikand zimikand ol oal senaikizhangu
beetroot beet chukandar
kheera cucumber kakdi
palak spinach palakura palong keerai
methi fenugreek methichi menthya menthula
mint pudina pudinay
dhania dhaniya coriander cilantro
ginger adrak
garlic lehsun lahsun lasun
chilli mirch mirchi
jeera cumin zeera
corn sweet_corn sweetcorn bhutta makka makki makke makai
mushroom khumb
soyachunk soya_chunk soy_chunk soyabean_chunk soya_nugget meal_maker nutrela
soya soy soyabean soybean
paneer cottage_cheese
tofu bean_curd
rajma kidney_bean
chole chickpea chick_pea chhole chola choley garbanzo
moong green_gram pesara
masoor red_lentil
toor arhar tuvar pigeon_pea
urad udad black_gram ulundu minapa
kulthi horse_gram kollu ulavalu
kalachana kala_chana kale_chane kale_chana black_chana black_chickpea kadala
chana chane bengal_gram
besan gram_flour chickpea_flour
dal lentil pappu paruppu parippu varan
dahi curd yogurt yoghurt youghurt perugu thayir mosaru doi
suji rava rawa semolina
semiya semiyan vermicelli seviyan seviya
bajra pearl_millet bajre bajri sajja kambu
jowar sorghum jwari jowari jonna jolada cholam
ragi finger_millet nachni mandua madua marua
rajgira amaranth ramdana
makhani makhni makhanwala makhanwali
chaas buttermilk butter_milk chaach
milk doodh
butter makhan
chai tea
rice chawal bhaat annam sadam sadham choru
roti chapati rotla rotlo rotli rotte
bread double_roti
pav pao
paratha parathe parantha paranthe prantha
biryani briyani
pulao pulav pilaf pilau polao
khichdi khichri khichadi khichuri khitchdi khitchri
sabudana sago sabudhana
tadka tarka tadaka
poha pohe aval avalakki atukulu
dosa dosai dose
vada vade vadai bada
uttapam utappa
upma uppuma
chutney chutny chatni
raita rayta
sabzi sabji subzi shaak palya
curry curries kari kuzhambu kulambu koora iguru pulusu tarkari torkari jhol jhola rassa
kabab kebab kabob
kadai karahi karhai kadahi
kofta kofte
samosa samose
pakora pakoda pakore pakode pakodi bhajiya
kachori kachodi kachauri
barfi burfi
jalebi jilebi
chicken murgh murga murgir kozhi kodi kombdi kukkad kukuda
mutton gosht goat mamsam mangsho mangsher
keema mince qeema minced_meat minced_mutton
fish machli machi meen maach macher machha chepa chepala
prawn shrimp jhinga eral iral chemmeen royyala royyalu chingri chingudi kolambi
egg anda ande guddu kodi_guddu muttai mutta dimer
omelette omelet omlet omlette amlet
veg vegetable veggie vegetarian mix_veg mix_vegetable mixed_veg mixed_vegetable
mix mixed
fry fried varuval vepudu bhaja
soup shorba shoraba
roast roasted
stuffed bharwa
boiled ubla uble
lemon nimbu limbu lime
mosambi sweet_lime mausambi
apple seb
banana kela kele
mango aam
orange santra narangi
peach aadu aadoo
plum aloo_bukhara alubukhara
grape angoor
papaya papita
pomegranate anar
guava amrood
watermelon tarbooz water_melon
muskmelon kharbuja musk_melon
pineapple ananas pine_apple
pear nashpati
litchi lychee lichi
chikoo sapota
custardapple custard_apple sitaphal sharifa
fig anjeer
date khajur
amla avla gooseberry
coconut nariyal thengai kobbari narkel narikol
tamarind imli
almond badam
cashew kaju cashewnut cashew_nut
walnut akhrot
pistachio pista
peanut moongphali groundnut shengdana singdana verkadalai
raisin kishmish
flaxseed flax_seed
sesame til ellu nuvvula
makhana phool_makhana fox_nut foxnut
jaggery gur gud vellam bellam
sugar chini shakkar
salt namak
honey shahad
kesar saffron
oil tel
lobia lobiya chawli chavli chowli rongi karamani alasande black_eyed_pea
gawar gavar guvar guar gwar cluster_bean kothavarangai
arbi arvi colocasia taro ghuiya seppankizhangu
drumstick murungakkai murungai munagakaya sajna shevga saragvo
rawbanana raw_banana kaccha_kela kacche_kele kachcha_kela vazhakkai aratikaya balekai plantain
crab kekda nandu
poriyal thoran mezhukkupuratti upperi
kheer payasam payesh
sharbat sarbat
halwa halua
parotta porotta
mustard sarson
pickle achar
papad papadum poppadom appalam
noodle chowmein chow_mein
schezwan szechuan sichuan schezuan
sandwich sandwhich sandwitch
icecream ice_cream
shake milkshake milk_shake
cornflake corn_flake
popcorn pop_corn
cheesecake cheese_cake
cupcake cup_cake
donut doughnut
amul mother_dairy country_delight milky_mist true_elements burger_king pizza_hut
`;

/** Words that join a name but say nothing about the food. */
const JOINERS = 'and with plus aur n of on the a an ka ki ke kaa da di nu ni na wala wali wale vali';
/** Words that do not change which dish it is: "homemade bhindi sabzi" is still the bhindi dish. None may sound like a food. */
const LOOSE =
  'sabzi curry gravy bhaji dish veg homemade home made fresh hot warm plain simple normal regular desi indian style tasty spicy cooked special classic leftover toasted sada dry sukhi sukha ' +
  'restaurant dhaba street hotel ghar ' +
  'punjabi hyderabadi lucknowi awadhi mughlai amritsari delhi bombay mumbai kolkata bengali gujarati rajasthani marathi maharashtrian kerala malabar andhra goan kashmiri south north ' +
  // Brands. Two-word ones are listed with amul in SAME_WORD
  'amul haldiram britannia nestle kissan nandini verka heritage aavin epigamia bikaji bikano bikanervala kelloggs quaker saffola bagrrys pintola myfitness alpino disano ' +
  'veeba cadbury mcvities parle sunfeast tropicana dabur patanjali muscleblaze myprotein vadilal havmor kwality dominos mcdonalds mcd kfc subway starbucks ccd chaayos wow';
/** Of those, the ones that say it was cooked: "apple curry" is not an apple. */
const COOKED = 'sabzi curry gravy bhaji';

/** Spellings that sound alike come out the same: paneer, panir; sabzi, sabji; gobi, gobhi; poori, puri. */
const sound = (word: string): string =>
  word
    .replace(/oo/g, 'u')
    .replace(/ee/g, 'i')
    .replace(/ph/g, 'f')
    .replace(/chh/g, 'ch')
    .replace(/([bdgjkt])h/g, '$1')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/ck/g, 'k')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');

const singular = (word: string): string =>
  word.length > 3 && word !== 'oats' && !word.endsWith('ss')
    ? word.replace(/s$/, '').replace(/rie$/, 'ry').replace(/oe$/, 'o').replace(/(ch|sh)e$/, '$1')
    : word;
const heard = new Map<string, string>();
/** Keeps the work per word to once: the list holds about 8,000 names but far fewer different words. */
const hear = (word: string): string => {
  let out = heard.get(word);
  if (out === undefined) heard.set(word, (out = sound(singular(word))));
  return out;
};

const sameWord = new Map<string, string>();
for (const line of SAME_WORD.trim().split('\n')) {
  const [first, ...others] = line.split(' ').map((w) => w.split('_').map(hear).join(' '));
  for (const w of [first, ...others]) sameWord.set(w, first);
}
const wordSet = (list: string) => new Set(list.split(' ').map((w) => sameWord.get(hear(w)) ?? hear(w)));
const joiners = wordSet(JOINERS);
const loose = wordSet(LOOSE);
const cooked = wordSet(COOKED);

/** Apostrophes taken out, and numbers and sizes that belong to a name written so that they are not read as an amount. */
const asName = (text: string): string => {
  const name = text.toLowerCase().replace(/[’']/g, '');
  // Few names have any of these, and a phone goes through all 8,000 of them
  if (!/\d|seven|five|big /.test(name)) return name;
  return name
    .replace(/\b(?:7|seven)[ -]?up\b/g, 'sprite')
    .replace(/\b(?:5|five)[ -]?star\b/g, 'fivestar')
    .replace(/\bbig (?=mac\b|babol\b)/g, 'big')
    .replace(/\bact[ -]?2\b/g, 'act ii');
};

/** The words of a name by sound only: "gobhi" is "gobi", but not yet "cauliflower". Takes what `asName` gives. */
const spoken = (name: string): string[] => (name.match(/[a-z0-9]+/g) ?? []).map((w) => (w === '65' ? 'sixtyfive' : hear(w)));

/** The words of a name, in the one form we compare by. */
export const words = (text: string): string[] => meant(spoken(asName(text)));

const meant = (all: string[]): string[] => {
  const out: string[] = [];
  for (let i = 0; i < all.length; i++) {
    const pair = sameWord.get(`${all[i]} ${all[i + 1]}`);
    if (pair) i++;
    const word = pair ?? sameWord.get(all[i]) ?? all[i];
    if (!joiners.has(word)) out.push(word);
  }
  return out;
};

/** "Something special", but not "curry" */
const saysNothing = (name: string) => words(name).every((w) => loose.has(w) && !cooked.has(w));

/** "Dal tadka (toor dal)" → "Dal tadka" */
const plainName = (food: FoodItem) => food.name.replace(/\s*[(/].*$/, '');
const isIngredient = (food: FoodItem) => !!food.tags?.includes('ingredient');

/**
 * Mistakes between two spellings: letters added, dropped, changed, or swapped with the next one.
 * A consonant counts double, because it usually makes another word: "dalma" is not "dalda" and "lapsi" is not "lassi".
 */
const typos = (a: string, b: string): number => {
  const cost = (letter: string) => ('aeiouyh'.includes(letter) ? 1 : 2);
  const d: number[][] = [[0]];
  for (let i = 0; i <= a.length; i++) {
    d[i] ??= [];
    for (let j = 0; j <= b.length; j++) {
      if (!i && !j) continue;
      const [x, y] = [a[i - 1], b[j - 1]];
      d[i][j] = Math.min(
        i ? d[i - 1][j] + cost(x) : Infinity,
        j ? d[i][j - 1] + cost(y) : Infinity,
        i && j ? d[i - 1][j - 1] + (x === y ? 0 : Math.max(cost(x), cost(y))) : Infinity,
        i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y ? d[i - 2][j - 2] + 1 : Infinity
      );
    }
  }
  return d[a.length][b.length];
};

const BREAD_AND_RICE = new Set(['Breads & Grains', 'Rice & Biryani', 'South Indian']);
const PLAIN_BREAD_AND_RICE = new Set([
  'steamed-rice', 'brown-rice', 'jeera-rice', 'roti', 'phulka', 'tandoori-roti', 'makki-roti', 'bajra-roti', 'jowar-roti', 'missi-roti', 'rumali-roti',
  'bhakri', 'naan', 'butter-naan', 'garlic-naan', 'lachha-paratha', 'kerala-parotta', 'puri', 'luchi', 'bhatura', 'bread-white', 'pav',
]);
const PLAIN_RICE = new Set(['steamed-rice', 'brown-rice', 'jeera-rice']);
/** Goes with any meal, and says nothing about the dish named before it */
const ON_THE_PLATE = new Set(['dal-tadka', 'mix-veg']);
const TEA_AND_COFFEE = new Set(['chai-masala', 'chai-no-sugar', 'coffee-milk', 'filter-coffee', 'coffee-black', 'green-tea', 'black-tea']);
const INGREDIENT_LIKE = new Set(['egg-boiled', 'paneer', 'cheese-slice', 'sprouts-moong']);
const ON_THE_SIDE = new Set(['Dairy & Drinks', 'Fats & Condiments']);
const CURRIES = new Set(['Dals & Legumes', 'Sabzi & Curries', 'Non-Veg']);
const SNACKS = new Set(['Breakfast & Snacks', 'Street Food']);
const RAW = new Set(['Fruits', 'Salads & Vegetables', 'Nuts & Seeds']);

/** "Pumpkin", "chicken" or "egg" on its own is as likely what the next dish is made of */
const isPartOfADish = (food: FoodItem, oneWord: boolean): boolean =>
  INGREDIENT_LIKE.has(food.id) || (oneWord && CURRIES.has(food.category) && !ON_THE_PLATE.has(food.id));

/** Whether two foods named in a row are two foods, as in "dal chawal", and not one we do not have, as in "pumpkin raita". */
const sideBySide = (a: FoodItem, b: FoodItem, oneWord: boolean): boolean => {
  if (a === b) return false;
  if (PLAIN_BREAD_AND_RICE.has(b.id) || ON_THE_PLATE.has(b.id)) return !RAW.has(a.category) && a.category !== 'Sweets';
  // "rice cake" and "bread halwa", but "rice sambar" and "puri halwa"
  if (a.id === 'steamed-rice' || a.id === 'bread-white') return CURRIES.has(b.category) || ON_THE_SIDE.has(b.category);
  if (BREAD_AND_RICE.has(a.category)) return b.category !== 'Chinese & Fast Food' && b.category !== 'Street Food';
  if (a.category === 'Dairy & Drinks' && a.category === b.category) return false; // "amul gold milk"
  if (TEA_AND_COFFEE.has(a.id)) return SNACKS.has(b.category) || b.category === 'Breads & Grains';
  if (RAW.has(a.category)) return a.category === b.category && a.category !== 'Salads & Vegetables';
  if (isPartOfADish(a, oneWord)) return false;
  if (SNACKS.has(a.category) && b.category === 'Sweets') return true; // "poha jalebi"
  return (CURRIES.has(a.category) || SNACKS.has(a.category) || ON_THE_SIDE.has(a.category)) && (ON_THE_SIDE.has(b.category) || b.id === 'salad-green');
};

class FoodNames {
  /** Each food's name, then its other names, as words */
  private names = new Map<FoodItem, string[][]>();
  /** The same as typed, each with a space before it, for the search box */
  private typed = new Map<FoodItem, { name: string; others: string }>();
  /** As spelled, then as it sounds. "Gobi" is the dish and "cauliflower" the vegetable, though the words mean the same. */
  private asWritten = new Map<string, FoodItem>();
  private inOrder = new Map<string, FoodItem>();
  private anyOrder = new Map<string, FoodItem>();
  private withoutLoose = new Map<string, FoodItem[]>();
  /** Names with "and" or "with" in them, which would otherwise be split into two foods */
  private joined = new Set<string>();
  private known = new Map(sameWord);
  private repaired = new Map<string, string[]>();
  private items: FoodItem[];

  constructor(items: FoodItem[]) {
    this.items = items;
    for (const w of [...joiners, ...loose]) this.known.set(w, w);
    const all = items.map((food) => {
      const spelled = [plainName(food), ...(food.aliases ?? [])].map((t) => asName(t).trim());
      const said = spelled.map(spoken);
      const names = said.map(meant);
      spelled.forEach((t, i) => / (and|with) /.test(t) && this.joined.add(names[i].join(' ')));
      this.names.set(food, names);
      this.typed.set(food, { name: ` ${food.name.toLowerCase()}`, others: ` ${(food.aliases ?? []).join('; ').toLowerCase()}` });
      return { food, names, forms: [spelled, said.map((w) => w.join(' '))] };
    });
    const add = (food: FoodItem, name: string[]) => {
      const [ordered, sorted, core] = [name.join(' '), [...name].sort().join(' '), this.core(name)];
      if (!this.inOrder.has(ordered)) this.inOrder.set(ordered, food);
      if (!this.anyOrder.has(sorted)) this.anyOrder.set(sorted, food);
      const same = this.withoutLoose.get(core);
      if (same) same.push(food);
      else this.withoutLoose.set(core, [food]);
      for (const w of name) if (!this.known.has(w)) this.known.set(w, w);
    };
    // A food's own name beats another food's nickname
    for (const { food, names } of all) add(food, names[0]);
    for (const { food, names } of all) names.slice(1).forEach((n) => add(food, n));
    const write = (food: FoodItem, name: string) => this.asWritten.has(name) || this.asWritten.set(name, food);
    for (const form of [0, 1]) {
      for (const { food, forms } of all) write(food, forms[form][0]);
      for (const { food, forms } of all) forms[form].slice(1).forEach((t) => write(food, t));
    }
  }

  private core = (name: string[]) => name.filter((w) => !loose.has(w)).sort().join(' ');

  /** The food these words name: as they stand, in another order, or give or take a word like "sabzi". */
  private whole(asked: string[]): FoodItem | undefined {
    // "Curry" on its own is no dish. It only sounds like "khari"
    if (asked.join() === 'curi') return undefined;
    const food = this.inOrder.get(asked.join(' ')) ?? this.anyOrder.get([...asked].sort().join(' '));
    // "2 egg cheese omelette": an omelette is always of eggs
    if (!food && asked.includes('omelete') && asked.includes('eg')) return this.whole(asked.filter((w) => w !== 'eg'));
    const core = this.core(asked);
    // "dal sabzi" is a dal and a sabzi
    if (food || !core || (asked.includes('dal') && asked.includes('sabji'))) return food;
    const isCooked = asked.some((w) => cooked.has(w));
    const isVeg = asked.includes('veg');
    return [this.anyOrder.get(core), ...(this.withoutLoose.get(core) ?? [])].find(
      (f) => f && (!isCooked || (CURRIES.has(f.category) && !isIngredient(f))) && !(isVeg && (f.diet === 'nonveg' || f.diet === 'egg'))
    );
  }

  /** What a word no food uses may have meant: "chiken", or "vadapav" for two words. The closest ones, if several are as close. */
  private repair(word: string): string[] {
    let out = this.repaired.get(word);
    if (!out) this.repaired.set(word, (out = this.guess(word)));
    return out;
  }

  private guess(word: string): string[] {
    const same = this.known.get(word);
    if (same) return [same];
    for (let i = 3; i <= word.length - 3; i++) {
      const [a, b] = [this.known.get(word.slice(0, i)), this.known.get(word.slice(i))];
      if (a && b) return [`${a} ${b}`];
    }
    // Short words are too easily another word: "kale" is not "kela"
    if (word.length < 5) return [];
    let fewest = word.length < 8 ? 1 : 2;
    let best = new Set<string>();
    for (const [w, first] of this.known) {
      if (w[0] !== word[0] || Math.abs(w.length - word.length) > fewest) continue;
      const n = typos(w, word);
      if (n > fewest) continue;
      if (n < fewest) best = new Set();
      best.add(first);
      fewest = n;
    }
    return [...best];
  }

  /** Whole foods named one after the other: "dal chawal sabzi". */
  private inARow(asked: string[], before?: FoodItem, oneWord = false): FoodItem[] | undefined {
    if (!asked.length) return [];
    for (let n = asked.length; n > 0; n--) {
      const food = this.whole(asked.slice(0, n));
      if (!food || isIngredient(food) || (before && !sideBySide(before, food, oneWord))) continue;
      const rest = this.inARow(asked.slice(n), food, n === 1);
      if (rest) return [food, ...rest];
    }
    return undefined;
  }

  /** What was named, or nothing. `phrases` are the same words with and without the sentence around them. */
  find(phrases: string[]): { foods: FoodItem[]; confidence: number } {
    for (const phrase of phrases) {
      const spelled = asName(phrase).trim();
      const said = spoken(spelled);
      const food = this.asWritten.get(spelled) ?? this.asWritten.get(said.join(' ')) ?? this.whole(meant(said));
      if (food) return { foods: [food], confidence: 0.85 };
    }
    let guesses = [''];
    // ponytail: at most 50 readings of a badly misspelled line, more would only find odder dishes
    for (const w of words(phrases.at(-1) ?? '')) guesses = guesses.flatMap((g) => this.repair(w).map((r) => `${g} ${r}`)).slice(0, 50);
    const readings = guesses.map((g) => g.trim().split(' ')).filter((g) => g[0]);
    for (const reading of readings) {
      const food = this.whole(reading);
      if (food) return { foods: [food], confidence: 0.75 };
    }
    for (const reading of readings) {
      const foods = this.inARow(reading);
      if (foods) return { foods, confidence: 0.75 };
    }
    return { foods: [], confidence: 0 };
  }

  /** Dishes that share the most words with a food we do not have. */
  closest(name: string): string[] {
    const said = words(name).filter((w) => !loose.has(w));
    const known = said.filter((w) => this.known.has(w));
    // A misspelling is only worth a guess when no other word is known
    const asked = new Set(known.length ? known : said.flatMap((w) => this.repair(w).flatMap((r) => r.split(' '))));
    const kind = [...asked].at(-1); // the naan of a "peshawari naan"
    return this.items
      .filter((f) => !isIngredient(f))
      .map((food) => {
        const own = this.names.get(food)![0];
        return { food, shared: own.filter((w) => asked.has(w)).length, isKind: own.at(-1) === kind, size: own.length };
      })
      .filter((m) => m.shared)
      .sort((a, b) => b.shared - a.shared || +b.isKind - +a.isKind || +CURRIES.has(b.food.category) - +CURRIES.has(a.food.category) || a.size - b.size)
      .slice(0, 3)
      .map((m) => plainName(m.food));
  }

  /** "Oats with milk" is one food, and so is "cabbage and peas" when there is a sabzi of just that. */
  isJoined(name: string): boolean {
    const asked = words(name);
    return this.joined.has(asked.join(' ')) || (this.core(asked).includes(' ') && this.whole(asked)?.category === 'Sabzi & Curries');
  }

  /** Whether `first` belongs to the dish we do not know after it: the cheese of a "cheese and tomato sandwich". */
  isPartOf(first: string, dish: string): boolean {
    const { foods } = this.find([first]);
    const [food] = foods;
    const asked = words(dish);
    return (
      foods.length === 1 && asked.length > 1 && (RAW.has(food.category) || isPartOfADish(food, words(first).length === 1)) &&
      this.known.has(asked[asked.length - 1]) && !this.find([dish]).foods.length
    );
  }

  /** For the search box, where the last word is still being typed. Best matches first. */
  search(query: string): FoodItem[] {
    const typed = query.trim().toLowerCase();
    const asked = words(typed).flatMap((w) => (this.repair(w)[0] ?? w).split(' '));
    const named = new Set(this.find([typed]).foods);
    const last = asked.pop() ?? '';
    const found = this.starting(typed, asked, last, named);
    // "aloo panne", on the way to "panner": go by the letters before the slip
    return found.length || last.length < 4 ? found : this.starting(typed, asked, last.slice(0, -1), named);
  }

  private starting(typed: string, asked: string[], last: string, named: Set<FoodItem>): FoodItem[] {
    const fits = (name: string[]) => !!last && name.some((n) => n.startsWith(last)) && asked.every((w) => name.includes(w));
    const start = ` ${typed}`;
    const rank = (food: FoodItem) => {
      if (named.has(food)) return 0;
      const { name, others } = this.typed.get(food)!;
      if (name.startsWith(start)) return 1;
      const all = this.names.get(food)!;
      if (name.includes(start) || fits(all[0])) return 2;
      if (name.includes(typed) || others.includes(start) || all.some(fits)) return 3;
      return food.category.toLowerCase().includes(typed) ? 4 : 5;
    };
    const ranks: FoodItem[][] = [[], [], [], [], [], []];
    for (const food of this.items) ranks[rank(food)].push(food);
    return ranks.slice(0, 5).flat();
  }
}

const indexes = new WeakMap<FoodItem[], FoodNames>();
const namesOf = (items: FoodItem[]): FoodNames => {
  let index = indexes.get(items);
  if (!index) indexes.set(items, (index = new FoodNames(items)));
  return index;
};

/** Foods for the search box, by any of their names, spellings or translations. */
export const searchFoods = (items: FoodItem[], query: string): FoodItem[] => namesOf(items).search(query);

// ============================================================================
// PARSER
// ============================================================================

export class NutritionParser {
  private database: FoodDatabaseType;
  private defaultServings: number;

  constructor(options: ParseOptions) {
    this.database = options.database;
    this.defaultServings = options.defaultServings ?? 1;
  }

  /**
   * Main entry point: parse natural language description
   */
  async parse(description: string): Promise<NutritionEstimate> {
    return this.calculateNutrition(this.parseRecipe(this.normalizeText(description)));
  }

  private normalizeText(text: string): string {
    const plain = asName(text.replace(/^ *\d+[.)] /gm, '')) // without the numbers of a list
      .replace(/½/g, ' 1/2')
      .replace(/¼/g, ' 1/4')
      .replace(/¾/g, ' 3/4')
      .replace(/[–—]/g, '-')
      .replace(/[×*]/g, ' x ')
      .replace(/[()[\]]/g, ' ')
      .replace(/ +/g, ' ')
      .replace(/\bw\/o\b/g, 'without')
      .replace(/\bw\/ ?(?=[a-z])/g, 'with ')
      .replace(/ ke (?:saath|sath)\b/g, ' with')
      .replace(MEAL_TIME, ' ')
      .replace(/\bno (?=(?:sugar|milk|ghee|oil|butter|salt)\b)/g, 'without ')
      .replace(/\b(?:with |in )?(?:less|little|low|kam) (?:sugar|salt|oil|ghee|butter|masala|spice|spicy|chini|tel)\b/g, ' ')
      .replace(/\b([a-z]+)\/([a-z]+)(?: \1\b)?/g, (_, a, b) => (this.areTwoFoods(a, b) ? `${a} , ${b}` : a))
      .replace(/(\d),(?=\d{3}\b)/g, '$1')
      // Numbers that are not amounts of food: "2% milk", "in 500 calories", "at 8:30 am"
      .replace(/\b\d+(?:\.\d+)? ?(?:%|k?cals?\b|calories\b)/g, ' ')
      .replace(/(?:\bat )?\b\d+(?:[:.]\d\d)? ?[ap]m\b|\bat \d+(?::\d\d)?\b/g, ' ')
      .replace(/ and (?:a )?half\b/g, ' 1/2')
      .replace(/\b((?:tandoori|grill(?:ed)?|roast) chicken|al ?faham) (half|quarter|full)\b(?! (?:plate|kg|portion|serving))/g, '$2 $1')
      .replace(NUMBER_WORD, (_, word) => String(NUMBER_WORDS[word]))
      .replace(/([a-z]) ?[:=-] ?(?=\d)/g, '$1 ')
      .replace(/\bx ?(?=\d)/g, '')
      // Numbers and measures that belong to a name. "Chicken 65" is not 65 chickens, unless it is "chicken 65 g"
      .replace(/\b2[ -]min(?:ute)?s? (?=noodle|maggi)/g, '')
      .replace(/([a-z]) 65\b(?! ?(?:g|gm|gms|grams?|ml)\b)/g, '$1 sixtyfive')
      .replace(/\bbottle gourd/g, 'lauki')
      .replace(/\bcup cake/g, 'cupcake')
      .replace(/(?<!\d )\bcup noodle/g, 'instant noodle')
      .replace(/\bfull (?=(?:plate|bowl|glass|cup|katori|packet|bottle)\b)/g, '')
      .replace(ONE_MEASURE, '1 ')
      // "3 pizza slices" is 3 slices of pizza, and an "omelette with 3 eggs" is a 3 egg omelette
      .replace(PIECES_OF, '$1 $3 $2')
      .replace(/\b((?:masala |cheese )?om\w*let\w*|bh?urji) (?:(?:with|of) )?(\d+) (?:eggs?|anda|ande)\b/g, '$2 egg $1')
      // A full stop or comma ends a food, except the point in "1.5"
      .replace(/\.(?!\d)|[,;:?!\n]/g, ' , ')
      .replace(/\s+/g, ' ')
      .trim();
    // "do roti" is two rotis, but "how much do eggs have" and "paneer do pyaza" are not
    return /\b(how|what|which|much|many)\b/.test(plain) ? plain : plain.replace(/\bdo([ -])(?!i\b|we\b|you\b|not\b|p[iy]+a+z)/g, '2$1');
  }

  /** "dal/rice", but not "roti/chapati", which is one food under two names */
  private areTwoFoods(a: string, b: string): boolean {
    const [first, second] = [a, b].map((name) => namesOf(this.database.items).find([name]).foods[0]);
    return !!first && !!second && first !== second;
  }

  private parseRecipe(text: string): ParsedRecipe {
    const names = namesOf(this.database.items);
    const ingredients: ParsedIngredient[] = [];
    const notFound: ParsedRecipe['notFound'] = [];

    const parts = text
      .replace(SERVINGS, ' ')
      .split(',')
      .flatMap((clause) => this.splitFoods(clause, names))
      .flatMap((part) => this.splitAmounts(part, names));

    for (const part of parts) {
      const { first, last, readings, name } = this.read(part);
      if (!name) continue;
      // "roti without ghee" is a roti, unless the list has the dish without it, as for "chai without sugar"
      const { foods, confidence } = names.find([...readings, name.replace(/ without .*/, '')]);
      // "Something good" names no food
      if (!foods.length && !saysNothing(name)) notFound.push({ name, closest: names.closest(name) });
      const isWeight = (amount?: Amount) => !!amount && WEIGHTS.includes(amount.unit);
      const only = first && last ? undefined : first ?? last;
      const isRice = PLAIN_RICE.has(foods[foods.length - 1]?.id);
      const usual = foods.reduce((sum, food) => sum + food.servingGrams, 0);
      foods.forEach((food, i) => {
        // In "1 glass milk 250 ml" the weight says more than the glass
        if (foods.length === 1) return ingredients.push(this.weigh(food, isWeight(last) ? last : first ?? last, name, confidence));
        // "2 roti sabzi" is two rotis and a sabzi, but "2 plates rajma chawal" and "300 g dal rice" are for all of it
        let amount = i === 0 ? first : i === foods.length - 1 ? last : undefined;
        if (only?.unit === 'plate') amount = { ...only, unit: 'serving' };
        else if (only && isWeight(only) && isRice) amount = { ...only, quantity: (only.quantity * food.servingGrams) / usual };
        ingredients.push(this.weigh(food, amount, name, confidence));
      });
    }

    return { ingredients, notFound, servings: this.extractServings(text) ?? this.defaultServings };
  }

  private extractServings(text: string): number | null {
    const match = text.match(new RegExp(SERVINGS.source));
    return match ? parseInt(match[1] ?? match[2], 10) : null;
  }

  /** "roti with dal" is two foods. "Oats with milk" is one, when the list has it under that name and the milk has no amount. */
  private splitFoods(clause: string, names: FoodNames): string[] {
    const parts = clause.split(/[&+]| (?=(?:and|with|plus|aur) )/).map((p) => p.trim()).filter(Boolean);
    const foods: string[] = [];
    const hasAmount = (part: string) => !!(this.read(part).first ?? this.read(part).last);
    const isOne = (some: string[]) => !some.slice(1).some(hasAmount) && names.isJoined(this.read(some.join(' ')).name);
    for (let i = 0; i < parts.length; ) {
      let end = parts.length;
      while (end > i + 1 && !isOne(parts.slice(i, end))) end--;
      foods.push(parts.slice(i, end).join(' ').replace(/^(?:and|with|plus|aur) /, ''));
      i = end;
    }
    for (let i = foods.length - 1; i > 0; i--) {
      if (!hasAmount(foods[i]) && names.isPartOf(this.read(foods[i - 1]).name, this.read(foods[i]).name))
        foods.splice(i - 1, 2, `${foods[i - 1]} and ${foods[i]}`);
    }
    return foods;
  }

  /**
   * Foods with nothing but amounts between them. The amounts come before each food in "2 roti 1 katori dal", after it in
   * "roti 2 dal 1 katori", and only the second food has one in "dal 2 roti".
   */
  private splitAmounts(part: string, names: FoodNames): string[] {
    const amounts = [...part.matchAll(AMOUNTS)].map((m) => ({ start: m.index, end: m.index + m[0].length }));
    const nameIn = (from: number, to?: number) => this.read(part.slice(from, to)).name;
    const isFood = (from: number, to: number) => {
      const name = nameIn(from, to);
      return !!name && names.find([name]).foods.length > 0;
    };
    const comeAfter = amounts.length > 1 && isFood(0, amounts[0].start) && !nameIn(amounts[amounts.length - 1].end);
    const parts: string[] = [];
    let from = 0;
    amounts.forEach(({ start, end }, i) => {
      const next = amounts[i + 1];
      const isBetween = !!nameIn(end, next?.start);
      if ((!isBetween && !next) || !isFood(from, start)) return;
      const cut = comeAfter || !isBetween ? end : start;
      parts.push(part.slice(from, cut));
      from = cut;
    });
    return [...parts, part.slice(from)];
  }

  /**
   * The amounts before and after a food, and what is left: `name` without the sentence around it, and all its `readings`.
   * A weight counts for more than a measure next to it, as in "1 katori (150 g) dal".
   */
  private read(text: string): { first?: Amount; last?: Amount; readings: string[]; name: string } {
    let first: Amount | undefined;
    let last: Amount | undefined;
    const said = text
      .trim()
      // "plate of momos": a measure on its own means one of it
      .replace(/^(?=(?:(?:small|medium|large|big) )?(?:katori|bowl|cup|glass|plate|handful|slice|piece|serving|portion|packet|scoop|bottle)\b)/, '1 ')
      .replace(AMOUNTS, (match, from, to, size, measure, at, whole) => {
        const quantity = to ? (toNumber(from) + toNumber(to)) / 2 : toNumber(from);
        const amount = { quantity, unit: measure ? MEASURES[measure] : '', size: size?.replace('big', 'large') };
        if (!whole.slice(at + match.length).trim()) last = amount;
        else if (!first || WEIGHTS.includes(amount.unit)) first = amount;
        return ' , ';
      })
      .replace(/\b(small|medium|large|big)\b/g, (size) => {
        if (first && !first.size) first.size = size.replace('big', 'large');
        return ' ';
      })
      .trim()
      .split(/\s+/);
    const readings = namesIn(said);
    return { first, last, readings, name: readings.at(-1) ?? '' };
  }

  private weigh(food: FoodItem, amount: Amount | undefined, name: string, confidence: number): ParsedIngredient {
    const { quantity = 1, unit = '' } = amount ?? {};
    const own = words(plainName(food));
    const [counted] = words(name);
    // "3 egg omelette" counts the eggs, not the omelettes
    const part = amount && !unit && counted !== own[own.length - 1] && food.servingVariants.find((v) => words(v.label).pop() === counted);
    const grams = part ? (quantity * part.grams) / parseFloat(part.label) : this.gramsOf(food, amount);
    const count = Math.round(quantity * 100) / 100;
    const units = count <= 1 || ['katori', 'tbsp', 'tsp', ...WEIGHTS].includes(unit) ? unit : unit === 'glass' ? 'glasses' : `${unit}s`;
    const what = plainName(food);
    const label = WEIGHTS.includes(unit)
      ? `${count} ${unit} ${what}`
      : part
        ? `${what}, ${count} ${part.label.replace(/^\d+ |s$/g, '')}${count > 1 ? 's' : ''} (${Math.round(grams)} g)`
        : `${unit ? `${count} ${units} ` : amount ? `${count} × ` : ''}${what} (${Math.round(grams)} g)`;
    return { name, label, quantity, unit, grams, confidence, food };
  }

  /** Grams eaten, from the food's own household servings where it has them. No amount means one usual serving. */
  private gramsOf(food: FoodItem, amount?: Amount): number {
    if (!amount) return food.servingGrams;
    const { quantity, unit, size } = amount;
    if (WEIGHTS.includes(unit)) return quantity * UNIT_TO_GRAMS[unit];

    const single = (label: RegExp) => food.servingVariants.find((v) => /^1 /.test(v.label) && label.test(v.label));
    const sized = size && single(new RegExp(`\\b${size}\\b.*${unit === 'piece' ? '' : unit}`));
    if (sized) return quantity * sized.grams;

    const piece = unit === 'piece' && single(/piece/);
    if (piece) return quantity * piece.grams;
    if (unit && unit !== 'serving' && unit !== 'piece') {
      const own = single(new RegExp(`^1 ${unit}\\b`)) ?? single(new RegExp(`\\b${unit}\\b`));
      if (own) return quantity * own.grams;
      // A bowl of popcorn is far lighter than a bowl of dal, so go by another measure the food does list
      const listed = ['katori', 'cup', 'glass', 'bowl', 'tbsp'].find((u) => single(new RegExp(`^1 ${u}\\b`)));
      const full = UNIT_TO_GRAMS[unit] ?? food.servingGrams;
      if (!listed || !UNIT_TO_GRAMS[unit]) return quantity * full;
      return (quantity * full * single(new RegExp(`^1 ${listed}\\b`))!.grams) / UNIT_TO_GRAMS[listed];
    }

    // "10 almonds", "2 idli": the usual serving says how many pieces it holds
    if (unit !== 'serving') {
      const own = words(plainName(food));
      const each = [
        { label: food.servingLabel, grams: food.servingGrams },
        ...food.servingVariants.filter((v) => v.label.startsWith('~')),
      ].find((s) => {
        const noun = words(s.label).pop();
        return noun === 'piece' || noun === 'halve' || noun === 'slice' || (noun && own.includes(noun));
      });
      if (each) {
        const [from, to] = each.label.match(/\d+/g)?.map(Number) ?? [1];
        return (quantity * each.grams) / (to ? (from + to) / 2 : from);
      }
    }
    return quantity * food.servingGrams;
  }

  private calculateNutrition({ ingredients, notFound, servings }: ParsedRecipe): NutritionEstimate {
    const perServing = servings > 1;
    const people = perServing ? servings : 1;
    const round1 = (n: number) => Math.round(n * 10) / 10;
    // Figures in the list are for the cooked dish, so nothing is added for frying or tempering
    const eaten = (i: ParsedIngredient, per100: number) => (per100 * i.grams) / 100 / people;
    const total = (pick: (f: FoodItem) => number) => ingredients.reduce((sum, i) => sum + eaten(i, pick(i.food)), 0);
    const confidence = ingredients.length
      ? ingredients.reduce((sum, i) => sum + i.confidence, 0) / ingredients.length - notFound.length * 0.1
      : 0;

    return {
      grams: Math.round(ingredients.reduce((sum, i) => sum + i.grams, 0) / people),
      kcal: Math.round(total((f) => f.kcal)),
      protein: round1(total((f) => f.protein)),
      carbs: round1(total((f) => f.carbs)),
      fat: round1(total((f) => f.fat)),
      fiber: round1(total((f) => f.fiber)),
      perServing,
      confidence: Math.round(Math.max(0, confidence) * 100) / 100,
      source: 'calculated',
      ingredientBreakdown: ingredients.map((i) => ({
        ingredient: i.label,
        quantity: `${i.quantity} ${i.unit}`.trim(),
        kcal: Math.round(eaten(i, i.food.kcal)),
        protein: round1(eaten(i, i.food.protein)),
        carbs: round1(eaten(i, i.food.carbs)),
        fat: round1(eaten(i, i.food.fat)),
      })),
      notFound,
      assumptions: [],
      warnings: notFound.map((n) => `"${n.name}" is not in the dish list, so it is not counted.`),
    };
  }
}

// ============================================================================
// CONVENIENCE FUNCTION
// ============================================================================

export async function estimateNutrition(
  description: string,
  database: FoodDatabaseType
): Promise<NutritionEstimate> {
  const parser = new NutritionParser({ database });
  return parser.parse(description);
}

/** The description with a dish we have in place of a food we do not: "2 roti with chicken angara" → "2 roti with Chicken curry" */
export const swapFood = (description: string, notFound: string, dish: string): string => {
  // The name has the words of the sentence taken out, so there may be some between its own
  const name = new RegExp(`\\b${notFound.match(/[a-z0-9]+/g)?.join('\\b.*?\\b')}\\b`, 'i');
  return name.test(description) ? description.replace(name, dish) : `${description}, ${dish}`;
};
