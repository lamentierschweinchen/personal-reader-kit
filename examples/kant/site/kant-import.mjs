import {anchorStatus} from './core.mjs'

// Only the two first private transcriptions may cross to the Kolimo+ editions.
// Never guess a substitution. Keep an unmatched record with its old identity.
const legacy={
 'pro-de':'b2000c95852496d2da96510d2d8e01eda8a54ac343c374f0ace3ff43a6d1c989',
 'ground-de':'36cde9cdc6f8d3442c36758804b2a382203c708f03344b54862dd135d90f0f63'
}
export function checkImport(state,books){
 let archived=0
 for(const n of [...state.notes,...(state.connections||[]).flatMap(c=>c.passages)]){
  const book=books[n.bookId]
  if(anchorStatus(n,book).valid)continue
  if(!book||legacy[n.bookId]!==n.revision)throw Error('Different book')
  const revision=book.source.sha256
  if(anchorStatus({...n,revision},book).valid)n.revision=revision
  else archived++
 }
 for(const [id,p] of Object.entries(state.positions)){
  const book=books[id]
  if(!book||![legacy[id],book.source.sha256].includes(p.revision))throw Error('Different book')
  const unit=book.sections.find(u=>u.id===p.sectionId)
  if(!unit||p.blockId&&!unit.blocks.some(b=>b.id===p.blockId))throw Error('Unknown location')
  p.revision=book.source.sha256
 }
 return archived?'Backup merged. Some passages belong to the earlier German edition. Their quotations remain in Notes without a highlight.':'Backup merged. Reopen the section to refresh highlights.'
}
