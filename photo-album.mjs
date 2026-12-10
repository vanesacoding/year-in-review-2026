export const PHOTO_SCOPES=['personal','friends','family'];
export const PHOTO_LABELS={personal:'我自己',friends:'我和朋友',family:'我和家人',unfiled:'还没归类'};
export const PHOTO_TITLES={personal:'留给自己的画面',friends:'和朋友走过的片刻',family:'家常里的画面',unfiled:'这一年，想留下的画面'};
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
export function scopedAlbum(album,scope){const own=album.collections?.[scope],defaultTitle='我的2026，几个想留下的画面';return {scope,items:scopedItems(album,scope),title:own?(own.title||PHOTO_TITLES[scope]):album.title&&album.title!==defaultTitle?album.title:PHOTO_TITLES[scope],caption:own?own.caption:album.caption||''};}
export function normalizePhotoCollections(raw,clean){const result={};for(const scope of [...PHOTO_SCOPES,'unfiled']){const value=raw?.[scope];if(value&&typeof value==='object')result[scope]={title:clean(value.title,40),caption:clean(value.caption,120)};}return result;}
export function editPhotoCollection(album,scope,field,value){if(![...PHOTO_SCOPES,'unfiled'].includes(scope)||!['title','caption'].includes(field))return;const current=scopedAlbum(album,scope);if(!album.collections)album.collections={};album.collections[scope]={title:current.title||'',caption:current.caption||'',[field]:String(value||'')};}
export function togglePhotoScope(item,scope){if(!PHOTO_SCOPES.includes(scope))return;const current=item.scopes||[];item.scopes=PHOTO_SCOPES.filter(s=>s===scope?!current.includes(s):current.includes(s));}
