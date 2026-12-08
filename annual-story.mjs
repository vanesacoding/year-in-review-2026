export const MONTHS = ['一月','二月','三月','四月','五月','六月','七月','八月','九月','十月','十一月','十二月'];
export const MONTH_EN = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
export const THEMES = { sunset: ['白纸涂鸦','#ffffff','#242420','#667b4c'], meadow: ['青芽留白','#f0f5e8','#262d20','#657e45'], midnight: ['黑墨小记','#242420','#ffffff','#c7dda8'] };
export const STORY_WORDS = ['慢慢来','好好生活','重新出发','尽兴','探索','有你真好','勇敢一点','平淡也好'];
const text = (v, n) => typeof v === 'string' ? v.slice(0,n) : '';
export const safeImage = v => typeof v === 'string' && v.length <= 600000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : '';
export const hasMonth = m => !!(m.image || m.caption.trim());
export function createAnnualDraft() {
  return {version:2,name:'',title:'',theme:'sunset',keywords:[],months:MONTHS.map((_,i)=>({month:i+1,image:'',caption:''})),reflections:{change:'',thanks:'',next:''},inbox:[]};
}
export function normalizeAnnualDraft(value) {
  const out=createAnnualDraft(); if (!value || typeof value !== 'object') return out;
  out.name=text(value.name,20); out.title=text(value.title,40); out.theme=THEMES[value.theme]?value.theme:'sunset';
  out.keywords=Array.isArray(value.keywords)?[...new Set(value.keywords.filter(v=>typeof v==='string').map(v=>text(v,12)))].slice(0,3):[];
  for (const k of ['change','thanks','next']) out.reflections[k]=text(value.reflections?.[k],100);
  if (value.version===1 && Array.isArray(value.highlights)) {
    // Keep old photos in an inbox. Their capture months are unknown, so do not invent dates.
    out.inbox=value.highlights.slice(0,5).map(v=>({image:safeImage(v?.image),caption:text(v?.caption,100)})).filter(hasMonth);
    if (value.note) out.reflections.thanks=text(value.note,100);
  } else {
    const seen=new Set();
    for(const m of Array.isArray(value.months)?value.months:[]){
      if (!m || !Number.isInteger(m.month) || m.month<1 || m.month>12 || seen.has(m.month))continue;
      seen.add(m.month); out.months[m.month-1]={month:m.month,image:safeImage(m.image),caption:text(m.caption,100)};
    }
    out.inbox=(Array.isArray(value.inbox)?value.inbox:[]).slice(0,5).map(v=>({image:safeImage(v?.image),caption:text(v?.caption,100)})).filter(hasMonth);
  }
  return out;
}
export function annualTitle(s) {return s.title.trim() || (s.keywords.length?`这一年，${s.keywords.join('、')}。`:'2026，我把日子过成了故事。');}
export function makeAnnualStory(value) {
  const d=normalizeAnnualDraft(value); const months=d.months.filter(hasMonth);
  if(!months.length)throw new Error('先选一个月份，放一张照片或留一句故事，就可以生成了。');
  return {version:2,name:d.name.trim(),title:annualTitle(d),theme:d.theme,keywords:d.keywords,months,reflections:d.reflections};
}
