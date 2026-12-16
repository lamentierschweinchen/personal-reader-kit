// Bibliography and visit addresses only. The authors’ words are private
// prepared data from the publisher's article and the Mainz volume.
const mainz='https://openscience.ub.uni-mainz.de/server/api/core/bitstreams/db320987-6536-45c9-a6ed-480c4f425379/content'
const cambridge='https://www.cambridge.org/core/services/aop-cambridge-core/content/view/6BE70293C50F3BD09B1A83166C2B64C9/S1369415424000128a.pdf/understanding-the-first-paralogism-a-friendly-disagreement.pdf'
const volume='Knowledge, Freedom, and Taste · Internationaler Kant-Preis 2024: Paul Guyer. Edited by Konstantin Pollok. De Gruyter, 2024.'
const printed=(number,page)=>(number?mainz:cambridge)+'#page='+(number?page+10:page-288)
const item=(name,title,part,page,number,context,links)=>({
 name,title,part,context,links,
 publication:number?volume:'Kantian Review 29 (2024), 289–298. Cambridge University Press on behalf of Kantian Review.',
 pdf:printed(number,page),printed:p=>printed(number,p),
 doi:'https://doi.org/'+(number?'10.1515/9783111544731-00'+number:'10.1017/S1369415424000128')
})
const reply=(part,page,context,links)=>item('Paul Guyer','Response',part,page,8,context,links)
export const entries={
 kitcher:item('Patricia Kitcher','Understanding the First Paralogism: A Friendly Disagreement',
  '§§ 4–5 · pp. 294–297',294,0,
  'Kitcher is answering Ian Proops. Five links stand in for displayed quotations from modern translations. They open the same passages in this collection’s editions.',
  [['The first paralogism · German A','critique-de-a','paralogisms',20],['The “I think” · B 131–132','critique-en','deduction',22]]),
 wuerth:item('Julian Wuerth','Guyer, the Grounding of Kant’s Categorical Imperative, and the Elimination of Sensibility Procedure',
  'From § 2, “An Alternative Approach” · pp. 46–47, 50–55',46,4,
  'FUL stands for the Formula of Universal Law. FH stands for the Formula of Humanity. […] marks omitted translations.',
  [['Universal law · Groundwork II','ground-en','formulae',40],['Humanity · Groundwork II','ground-en','formulae',60]]),
 law:reply('On Wuerth · pp. 127–129',127,
  'Guyer gives three textual reasons for his objection. […] marks an omitted translated quotation on p. 128.',
  [['Proofs · First Critique','critique-en','method',95],['Freedom and the law · Second Critique','practical-en','preface',6]]),
 moran:item('Kate Moran','A Modest Defense of the Personal Highest Good',
  'End of § 3 and § 4 · pp. 73–75',73,5,
  'In the closing pages of her essay, Moran asks what a team needs to believe about its chances of winning.',
  [['Virtue and happiness · Second Critique','practical-en','good',2],['The antinomy · Second Critique','practical-en','antinomy',2]]),
 good:reply('On Moran · pp. 129–131',129,
  'The repeated “individual happiness” on p. 130 follows the published text.',
  [['A kingdom of ends · Groundwork II','ground-en','formulae',75],['Immortality · Second Critique','practical-en','immortality',2]]),
 winegar:item('Reed Winegar','The Beautiful and the Sublime in Kant’s Early Natural Philosophy',
  'End of § 4 and § 5 · pp. 114–115',114,7,
  'Winegar has just quoted Kant’s Universal Natural History on the soul’s survival amid the destruction of nature. The quotation is on p. 114.',
  [['The sublime · Third Critique, § 23','judgment-en','sublime',2],['The waterfall · § 28','judgment-en','might',7,'lofty waterfall']]),
 taste:reply('On Winegar · pp. 132–134',132,
  'Guyer returns to the question of what changed in the third Critique. […] marks an omitted translated quotation on p. 133.',
  [['Beauty as a symbol · § 59','judgment-en','dialectic',52],['The watch · § 65','judgment-en','organism',29],['The final purpose · § 84','judgment-en','method',41]])
}
export const studies=[
 ['Critique of Pure Reason','kitcher'],
 ['Groundwork','wuerth','law'],
 ['Critique of Practical Reason','moran','good'],
 ['Critique of Judgment','winegar','taste']
]
export const quotations={
 'AA 4:391':['Groundwork · Abbott','ground-en','preface',11,'they do not distinguish'],
 'AA 4:390':['Groundwork · Abbott','ground-en','preface',11,'Just because it was'],
 'A 55–56 / B 79–80':['Transcendental logic · Meiklejohn','critique-en','logic',13,'pure and empirical thought'],
 'B 133':['B 133 · Meiklejohn','critique-en','deduction',23,'empirical consciousness'],
 'B 158–159':['B 158–159 · Meiklejohn','critique-en','deduction',60,'conscious only of its faculty'],
 'AA 4:333–334':['Prolegomena § 46 · Carus','pro-en','metaphysics',20],
 'B 157':['B 157 · Meiklejohn','critique-en','deduction',60,'conscious of myself'],
 'A 116':['A 116 · German A','critique-de-a','deduction',54,'durchgängigen Identität']
}
export const plates={
 orrery:['The moving observer · B xvi','critique-en','preface-b',13],
 shell:['The two helices · Prolegomena § 13','pro-en','math',19],
 moon:['The starry heavens · Second Critique','practical-en','conclusion',2],
 waterfall:['Nature as might · § 28','judgment-en','might',7,'lofty waterfall']
}
