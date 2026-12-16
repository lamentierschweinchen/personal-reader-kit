export const works = {
  critique: ['critique-en','critique-de-a','critique-de-b'],
  practical: ['practical-en','practical-de'],
  judgment: ['judgment-en','judgment-de'],
  pro: ['pro-en','pro-de'],
  ground: ['ground-en','ground-de']
}
export const code = id => id.split('-')[0]
export const blockId = n => typeof n==='number' ? 'b'+String(n).padStart(4,'0') : n
export const voice = {
 'critique-en':'Meiklejohn', 'critique-de-a':'Deutsch A · 1781', 'critique-de-b':'Deutsch B · 1787',
 'practical-en':'Abbott · Practical Reason','practical-de':'Deutsch · AA V, 1788',
 'judgment-en':'Bernard · 1914','judgment-de':'Deutsch · AA V, 1793',
 'pro-en':'Carus · 1912', 'pro-de':'Deutsch · Prolegomena', 'ground-en':'Abbott','ground-de':'Deutsch · Grundlegung'
}
// Addresses are block IDs, never ratios or counts. Zero marks a missing counterpart.
const rows={
 practical:{
  preface:[['Freedom and the law',5,5]],
  principles:[['I · Definition',4,5],['II',8,9],['III',12,13],['IV',24,23]],
  problems:[['VI · A free will',4,4],['False testimony',8,8]],
  law:[['The formula',2,2],['Fact of reason',4,4]],
  motives:[['Respect for the law',8,7]],
  antinomy:[['II · Solution',3,3]],
  belief:[['IX · Human faculties',8,6]],
  method:[['The child as judge',9,8]],
  conclusion:[['The starry heavens',2,2]]
 },
 judgment:{
  intro:[['I',2,2],['II',10,10],['III',20,20]],
  reflection:[['IV',1,1],['V',7,7],['VI',15,15]],
  division:[['VII',1,1],['VIII',9,9],['IX',14,14]]
 },
 critique:{
  'preface-a':[['The court of reason',7,6,0]],
  'preface-b':[['Copernicus',13,0,13],['The limits of knowledge',23,0,20]],
  intro:[['Experience',4,0,4],['Analytic and synthetic judgments',16,0,15],['The general problem',27,0,27]],
  aesthetic:[['Intuition',4,4,5],['Space',10,11,12],['Time',26,24,30],['General remarks',47,0,51]],
  logic:[['Sensibility and understanding',5,5,5],['Transcendental logic',12,12,12],['Truth',16,16,16],['Analytic and dialectic',24,24,24]],
  categories:[['Logical function',11,10,10],['Pure concepts',20,21,22]],
  deduction:[['The revised argument',16,0,18],['Apprehension',0,23,0],['Reproduction',0,27,0],['Recognition',0,31,0],['The unity of consciousness',22,0,24],['Objective unity',33,0,35],['Judgment',35,0,37],['Application',50,0,52],['Experience',62,0,65],['Result',72,0,77]],
  schematism:[['Schematism',15,13,14]],
  principles:[['Analytic judgments',7,6,7],['Synthetic judgments',12,12,13],['System',23,22,23],['Axioms',32,32,34],['Anticipations',40,38,42],['Analogies',58,52,58],['First Analogy',69,60,68],['Second Analogy',83,72,81],['The ship',89,75,88],['Third Analogy',115,101,114],['Postulates',130,114,129],['Refutation of Idealism',144,0,143],['General remark',160,0,161]],
  noumena:[['Amphiboly',21,25,24]],
  dialectic:[['Illusion',4,4,4],['Pure reason',9,9,9],['Logical use',20,20,20],['Pure use',24,24,24],['Ideas',35,35,35],['Transcendental ideas',45,45,45],['System of ideas',59,59,59]],
  paralogisms:[['First paralogism',0,20,0],['Second paralogism',0,29,0],['Third paralogism',0,52,0],['Fourth paralogism',0,64,0],['Mendelssohn',32,0,34]],
  antinomy:[['Cosmological ideas',7,8,8],['Antithetic',24,27,27],['First conflict',33,37,37],['Second conflict',55,61,61],['Third conflict',71,79,79],['Fourth conflict',87,96,96]],
  resolving:[['IV',23,22,22],['V',32,31,31],['VI',44,43,43],['VII',52,51,52],['VIII',66,66,67],['IX',75,75,76],['First solution',78,78,79],['Second solution',92,92,93],['Third solution',104,105,106],['Fourth solution',136,138,139]],
  ideal:[['II · The transcendental ideal',8,9,9],['III · Proofs of existence',29,31,31],['IV · Ontological proof',43,45,45],['V · Cosmological proof',59,61,61],['VI · Physico-theological proof',83,85,85],['VII · Theology',101,102,102]],
  regulative:[['Ultimate end',37,36,36]],
  method:[['Dogmatic use',12,12,12],['Polemics',42,42,42],['Court of reason',59,59,59],['Hypotheses',81,81,81],['Proofs',95,96,96]],
  canon:[['Ultimate end',5,5,5],['Highest good',16,16,16],['Three questions',19,19,19],['Opinion and belief',42,42,42]]
 },
 pro:{preface:[['Cause and effect',10,10],['Hume’s intervention',15,14],['Generalizing the problem',16,15]],
   math:[['The two helices',19,20]], nature:[['The stone · note 13',21,24]], appendix:[['The patchwork',19,17]]},
 ground:{
  common:[['The good will',4,4],['The merchant',10,10],['Beneficence',12,12],['Moral worth',15,15],['Respect',16,16],['The law',20,18],['Common reason',22,21]],
  formulae:[['The will',16,13],['Obligation',18,15],['Possibility',31,25],['Universal law',40,32],['Four examples',43,35],['Borrowing money',46,37],['Ends',57,47],['Humanity',60,50],['False promises',64,52],['Legislation',69,56],['Kingdom of ends',75,61],['Dignity',82,68],['Three formulas',86,72],['Autonomy',97,80],['Heteronomy',101,82],['Classification',105,84]],
  freedom:[['Freedom and autonomy',4,2],['Presupposition',11,6],['Interest',16,8],['Possibility',30,21],['Limits',36,25],['Conclusion',55,42]]
 }
}
const cues={
 'False testimony':['Ask him, however','Fragt ihn aber'],
 'Fact of reason':['a fact of reason','ein Factum der Vernunft'],
 'Respect for the law':['Thus the respect','Und so ist die Achtung'],
 'The child as judge':['imagining that it is set','Knaben zur Beurtheilung']
}
export function landmarks(books,id,section){
 const group=code(id), ids=works[group], col=ids.indexOf(id), book=books[id]
 const s=book.sections.find(x=>x.id===section)
 const points=[...(rows[group][section]||[])]
 if((group==='pro'||group==='judgment')&&!['front','source-notes'].includes(section)){
   const numbered=ids.map(key=>Object.fromEntries((books[key].sections.find(x=>x.id===section)?.blocks||[]).flatMap(b=>{
     const m=b.text.match(/^(?:APPENDIX\s+)?§\.?\s*(\d+)(?:\.?([abc])\b)?/)
     return m?[[m[1]+(m[2]==='a'&&m[1]==='52'?'':m[2]||''),b.id]]:[]
   })))
   for(const n of Object.keys(numbered[0])) points.push(['§ '+n,...numbered.map(t=>t[n])])
 }
 return points.filter(p=>p[col+1]).map(([name,...nums])=>{
   const targets=Object.fromEntries(ids.flatMap((v,i)=>nums[i]?[[v,blockId(nums[i])]]:[]))
   const offsets={}
   if(group==='practical'&&cues[name])for(const [i,v] of ids.entries()){
    const mark=books[v].sections.find(u=>u.id===section).blocks.find(b=>b.id===targets[v])
    offsets[v]=mark.text.indexOf(cues[name][i])
    if(offsets[v]<0)throw Error('Missing landmark '+name)
   }
   return {name,targets,offsets,index:s.blocks.findIndex(b=>b.id===targets[id])}
 }).sort((a,b)=>a.index-b.index)
}
