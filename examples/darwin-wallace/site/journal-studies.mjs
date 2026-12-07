import {passageAt} from './core.mjs';

export const journalEditionDigest = '3e0dce36cd93c8926ebaf5ecaafed39ee543bb1378dca8abc26648440f8e888e';

export const studies = [
  {
    id: 'animals',
    title: 'An island dog and two horses',
    comparisons: [
      {
        question: 'What does speed let the animal do here?',
        readings: [
          {
            id: 'island-dog', author: 'Darwin', title: 'The island dog', pages: '49',
            section: 'darwin-manuscript', block: 'darwin-imaginary-island', range: [0, 1086],
            interpretation: 'Darwin imagines an island where rabbits are growing scarcer and hares more plentiful. Dogs better able to catch hares stand a better chance of surviving the lean season and rearing young. Their offspring tend to inherit those slight advantages. The greyhound shows how far small differences can accumulate when breeders favor them generation after generation.'
          },
          {
            id: 'horses', author: 'Wallace', title: 'The horses on the pampas', pages: '60',
            section: 'wallace-essay', block: 'wallace-domestic-varieties', range: [575, 1231],
            interpretation: 'Wallace imagines both kinds of horse turned loose on the pampas. One can run fast but has little endurance. The other’s strength is suited to hauling a load. Without food and protection supplied by people, he argues, these varieties might die out or lose their extreme traits. A horse that has to feed itself and keep itself safe needs a different balance of abilities.'
          }
        ],
        conclusion: 'Wallace uses the horses to answer the objection with which he opens his essay. When a domestic variety changes after it is turned loose, it tells us what happens when its circumstances change. It gives no reason to think wild varieties must return to their ancestral form.',
        related: ['domestic-objection']
      }
    ]
  },
  {
    id: 'bad-season',
    title: 'What survives the bad season?',
    comparisons: [
      {
        question: 'Where does a growing population meet its limit?',
        readings: [
          {
            id: 'checks', author: 'Darwin', title: 'The losses that go unseen', pages: '48',
            section: 'darwin-manuscript', block: 'darwin-checks', range: [1125, 1878],
            interpretation: 'Both naturalists reckon with more young being born than a place can support. Darwin looks for checks that are easy to miss, from losses among seeds and young to the occasional harsh season.'
          },
          {
            id: 'pigeon', author: 'Wallace', title: 'The passenger pigeon', pages: '55',
            section: 'wallace-essay', block: 'wallace-population', range: [2895, 3754],
            interpretation: 'Wallace asks why the passenger pigeon is so abundant when it rears so few young. Its long flights, he argues, let it find food when supplies fail in one place. Later he imagines a pigeon variety with weaker wings. It would have a harder time reaching another feeding ground.'
          }
        ],
        conclusion: 'If hardship recurs, Wallace argues, it might eliminate a weaker variety first, then the parent form. The surviving variety can itself vary again. With another change of conditions even its advantage can reverse. Some differences may have no perceptible effect on survival.',
        related: ['replacement', 'changed-conditions']
      },
      {
        title: 'When descendants diverge',
        question: 'How could several forms come from one?',
        readings: [
          {
            id: 'tree', author: 'Darwin', title: 'A plot of grass, a branching tree', pages: '52–53',
            section: 'darwin-gray-letter', block: 'darwin-divergence', range: [497, 1607],
            interpretation: 'The same place can support more life, Darwin says, if its residents make a living in different ways. He points to a plot said to yield more when sown with more kinds of grass. Some descendants can occupy different places in the local economy, and successful new forms often displace their parent. In his image of a tree, branches grow apart and branches die out.'
          },
          {
            id: 'governor', author: 'Wallace', title: 'Wings, feet, and the governor', pages: '61–62',
            section: 'wallace-essay', block: 'wallace-lamarck', range: [1720, 2563],
            interpretation: 'On his last page Wallace compares the check on disabling defects to a steam-engine governor. Powerful wings can compensate for weak feet. The image brings us back to the horses. A variety can keep changing while its combination of abilities still allows it to live and reproduce. Wallace sees several lines of descent from a common type.'
          }
        ],
        related: ['wallace-divergence-lines']
      }
    ]
  }
];

const relatedReadings = [
  {id: 'domestic-objection', title: 'Wallace’s opening objection', pages: '53', section: 'wallace-essay', block: 'wallace-instability'},
  {id: 'replacement', title: 'Wallace’s weaker-winged variety and replacement', pages: '58', section: 'wallace-essay', block: 'wallace-replacement', range: [664, 2598]},
  {id: 'changed-conditions', title: 'What if conditions change again?', pages: '59', section: 'wallace-essay', block: 'wallace-divergence', range: [1099, 1805]},
  {id: 'wallace-divergence-lines', title: 'Wallace on divergence', pages: '62', section: 'wallace-essay', block: 'wallace-lamarck', range: [2564, 3070]}
];

export function journalReading(id) {
  return studies.flatMap(study => study.comparisons.flatMap(comparison => comparison.readings)).find(reading => reading.id === id)
    ?? relatedReadings.find(reading => reading.id === id);
}

export function journalPassage(book, reading) {
  const section = book.sections.find(item => item.id === reading.section);
  const block = section?.blocks.find(item => item.id === reading.block);
  if (!block) return null;
  const [start, end] = reading.range ?? [0, block.text.length];
  if (start < 0 || end <= start || end > block.text.length) return null;
  return passageAt(book, section, block, start, end);
}
