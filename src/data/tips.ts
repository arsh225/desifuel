export const TIPS: { title: string; body: string }[] = [
  { title: 'Dal + rice is a complete protein', body: 'Cereal and pulse together give all essential amino acids. Pair roti with rajma or rice with sambar rather than eating either alone.' },
  { title: 'Ghee is not the enemy', body: 'One teaspoon of ghee per meal adds flavour and helps absorb fat-soluble vitamins. Just count it — it is ~45 kcal.' },
  { title: 'Millets, your grandmother’s superfood', body: 'Ragi, jowar and bajra have more fibre and a lower glycaemic load than polished rice. Swap one meal a day to start.' },
  { title: 'Protein at every meal', body: 'Most Indian plates are carbohydrate-heavy. Add curd, paneer, dal or an egg to breakfast to stay full past 11 am.' },
  { title: 'Watch the fried snacks', body: 'One samosa is ~157 kcal and three pakoras ~200 kcal. Roasted chana or makhana gives the same crunch for a fraction.' },
  { title: 'Chaas over cola', body: 'A glass of chaas is ~80 kcal with protein and probiotics. Sugary drinks spike hunger soon after.' },
  { title: 'Fill half the plate with sabzi', body: 'Vegetables add volume, fibre and micronutrients for very few calories. Start with sabzi, then roti and dal.' },
  { title: 'Chai without sugar adds up', body: 'Two teaspoons a day is ~50 kcal. Cutting it for a month saves about 1,500 kcal — nearly half a day of meals.' },
  { title: 'Chew slowly, stop at 80%', body: 'Indian meals are often eaten fast. Slowing down helps your fullness signals catch up before you overeat.' },
  { title: 'Poha is a great pre-workout', body: 'Light, easy to digest and carb-rich. Add peanuts and a squeeze of lemon for flavour and a little protein.' },
  { title: 'Hydrate before you snack', body: 'Thirst often feels like hunger. Drink a glass of water and wait ten minutes before reaching for namkeen.' },
  { title: 'Go easy on the gravy', body: 'Restaurant curries can hide 2–3 teaspoons of oil per serving. Ask for less gravy or share the dish.' },
  { title: 'Sweet once, not daily', body: 'Festivals are for mithai. On ordinary days, fruit or a small piece of jaggery does the job.' },
  { title: 'Walk after dinner', body: 'A 15-minute walk after your evening meal helps blood sugar control and adds ~50 kcal of burn without feeling like exercise.' },
  { title: 'Sleep is part of the plan', body: 'Short sleep raises hunger hormones. Aim for 7–8 hours — it makes every food choice easier.' },
];

export const tipForDay = (dateKey: string) => {
  const n = dateKey.split('-').reduce((a, b) => a + Number(b), 0);
  return TIPS[n % TIPS.length];
};
