// Search metadata for the public catalogue. Reader applications and the personal
// entrance keep their own indexing and hosting controls.
import assert from 'node:assert/strict';

export const catalogueOrigin='https://newreading.app';
const websiteId=catalogueOrigin+'/#website';
const websiteDescription='Make a personal digital book reader with a free, open-source kit. Read complete books, keep passages and make an edition your own.';
const website={ '@type':'WebSite','@id':websiteId,name:'New reading',url:catalogueOrigin+'/',description:websiteDescription };
const websiteReference={ '@id':websiteId };

// JSON-LD is inert data, based on the visible catalogue, never browser records.
function jsonLd(value){
  return '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org',...value}).replace(/</g,'\\u003c')+'</script>';
}
export function homepageDiscovery(){return jsonLd(website);}
export function cataloguePageDiscovery({title,description,url}){
  return jsonLd({'@type':'WebPage',name:title,description,url,isPartOf:websiteReference});
}
export function libraryDiscovery(editions,metadata){
  return jsonLd({
    '@type':'CollectionPage',name:metadata.title,description:metadata.description,url:metadata.url,isPartOf:websiteReference,
    mainEntity:{'@type':'ItemList',numberOfItems:editions.length,itemListElement:editions.map((book,index)=>({
      '@type':'ListItem',position:index+1,name:book.title,url:catalogueOrigin+'/library/'+book.id+'/'
    }))}
  });
}
export function editionDiscovery(book,metadata){
  // The catalogue includes collections, translations and a range of written works.
  // The credit as displayed avoids mislabeling translators as the original author.
  return jsonLd({
    '@type':'WebPage',name:metadata.title,description:metadata.description,url:metadata.url,isPartOf:websiteReference,
    mainEntity:{'@type':'CreativeWork',name:book.title,creditText:book.author,description:book.description,citation:book.sourceUrls,
      mainEntityOfPage:metadata.url}
  });
}
export function discoveryFiles(editionPages){
  const paths=['/','/learn/','/library/','/privacy/'];
  for(const page of editionPages){
    assert.match(page.path,/^library\/[a-z0-9-]+\/index\.html$/,'Sitemap includes only static catalogue items');
    paths.push('/'+page.path.slice(0,-'index.html'.length));
  }
  assert.equal(new Set(paths).size,paths.length,'Duplicate sitemap path');
  const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+
    paths.map(route=>`  <url><loc>${catalogueOrigin}${route}</loc></url>`).join('\n')+'\n</urlset>\n';
  // Both hosts previously had no robots.txt. Preserve their existing crawler policy.
  const robots='User-agent: *\nDisallow:\n';
  return new Map([
    ['robots.txt',robots+'Sitemap: '+catalogueOrigin+'/sitemap.xml\n'],
    ['sitemap.xml',sitemap],
    ['personal/robots.txt',robots]
  ]);
}
