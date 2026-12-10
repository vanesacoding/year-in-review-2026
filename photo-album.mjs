export const PHOTO_SCOPES=['personal','friends','family'];
export const PHOTO_LABELS={personal:'我自己',friends:'我和朋友',family:'我和家人',unfiled:'还没归类'};
export function normalizePhotoItems(items){
 const unique=new Map();
 for(const item of Array.isArray(items)?items:[]){
  if(!/^photo-[a-z0-9-]{1,80}$/i.test(item?.photo||''))continue;
  const scopes=PHOTO_SCOPES.filter(s=>Array.isArray(item.scopes)&&item.scopes.includes(s));
  const previous=unique.get(item.photo);
  if(previous)previous.scopes=PHOTO_SCOPES.filter(s=>previous.scopes.includes(s)||scopes.includes(s));
  else if(unique.size<9)unique.set(item.photo,{photo:item.photo,scopes});
 }
 return [...unique.values()];
}
export function scopedItems(album,scope){return album.items.filter(p=>scope==='unfiled'?!p.scopes?.length:p.scopes?.includes(scope));}
export function scopedAlbum(album,scope){return {...album,items:scopedItems(album,scope)};}
export function togglePhotoScope(item,scope){if(!PHOTO_SCOPES.includes(scope))return;const current=item.scopes||[];item.scopes=PHOTO_SCOPES.filter(s=>s===scope?!current.includes(s):current.includes(s));}
