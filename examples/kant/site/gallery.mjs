export const gallery={
 orrery:{
  title:'A Philosopher Giving a Lecture on the Orrery',artist:'William Pether after Joseph Wright',date:'1768',
  credit:'National Gallery of Art, Washington, Paul Mellon Fund, 2001.96.12',url:'https://www.nga.gov/artworks/119599-philosopher-giving-lecture-orrery',
  alt:'Eight observers gather around a model of the solar system. A child seen from behind obscures the light that illuminates two faces opposite.',
  size:[2200,1820],detail:'Look through the rings',point:'The central light is hidden from our seat. Notice how much we can tell about its position from the children’s faces.'},
 waterfall:{
  title:'Cascade dessus Wasserberg (Waterfall above Wasserberg)',artist:'Caspar Wolf',date:'c. 1774',
  credit:'National Gallery of Art, Washington, Anonymous Gift, 2003.55.1',url:'https://www.nga.gov/artworks/126992-cascade-dessus-wasserberg-waterfall-above-wasserberg',
  alt:'A white cascade drops from a cliff toward two small figures on a brown outcrop. One lifts an arm.',
  size:[2200,3292],detail:'Find the spectators',point:'The two people stand on rock just left of the falling water. Compare the height of the raised arm to the ledge underfoot.'},
 moon:{
  title:'Two Men Contemplating the Moon',artist:'Caspar David Friedrich',date:'ca. 1825–30',
  credit:'The Metropolitan Museum of Art, Wrightsman Fund, 2000, 2000.51',url:'https://www.metmuseum.org/art/collection/search/438417',
  alt:'Two men seen from behind stand close together under a leaning tree, looking at a crescent moon.',
  size:[1200,971],detail:'Look between the branches',point:'The crescent makes the dark disk visible. Look for the tiny point of light beside it.'},
 shell:{
  title:'The Shell',artist:'Rembrandt van Rijn',date:'1650',
  credit:'Rijksmuseum, Amsterdam, RP-P-OB-242',url:'https://www.rijksmuseum.nl/en/collection/object/The-Shell--7474b656f8aa8eaa110ec5c728ea2369',
  alt:'A patterned cone shell lies on its side with its point to the right and a signature below it.',
  size:[1600,1217],detail:'Reflect the print',point:'Digital reflection. The point now faces left. Even the artist’s signature has changed direction.'}
}
export function picture(key){
 const {alt,size:[w,h]}=gallery[key]
 return `<img width="${w}" height="${h}" src="./${key}.jpg" alt="${alt}">`
}
export function caption(key){
 const a=gallery[key]
 return `<figcaption>${a.artist}, <i>${a.title}</i>, ${a.date}. <a href="${a.url}" rel="noopener noreferrer" target="_blank">${a.credit} · Public domain</a></figcaption>`
}
export function artwork(key){
 const a=gallery[key]
 return `<figure class="picture ${key}"><div>${picture(key)}</div>
 <button data-a="detail" data-v="${key}" aria-pressed="false">${a.detail}</button>
 <p hidden aria-live="polite">${a.point}</p>${caption(key)}</figure>`
}
export function detail(button,key){
 const figure=button.closest('figure')
 const active=figure.classList.toggle('detail')
 button.setAttribute('aria-pressed',String(active))
 button.textContent=active?(key==='shell'?'Restore the print':'See the full work'):gallery[key].detail
 figure.querySelector('p').hidden=!active
 figure.querySelector('img').alt=active?gallery[key].point:gallery[key].alt
 figure.querySelector('div').scrollIntoView({block:'center'})
}
