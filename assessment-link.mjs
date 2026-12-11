import {isMiniTool} from './platform.mjs';
export const SHARE_IMAGE_ALT='我的2026年度动物明信片，含判词与工具入口二维码';
export const SHARE_PRIVACY_COPY='分享图只包含预览中的文字与插画。二维码打开工具首页，不包含你的回答。年度雷达和完整回顾留在个人结果中。';
export const PUBLIC_ENTRY='https://vanesacoding.github.io/year-in-review-2026/#directory';
export function entryUrl(href=PUBLIC_ENTRY){if(isMiniTool()){const published=typeof __PUBLISHED_TOOL_ENTRY__==='string'?__PUBLISHED_TOOL_ENTRY__:'';try{const u=new URL(published);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href;}catch{}return PUBLIC_ENTRY;}try{const u=new URL(href);if(!['https:','http:'].includes(u.protocol)||['localhost','127.0.0.1','[::1]'].includes(u.hostname))return PUBLIC_ENTRY;const result=new URL('./',u);result.search='';result.hash='directory';result.username='';result.password='';return result.href;}catch{return PUBLIC_ENTRY;}}
export function makeQr(value,factory=globalThis.qrcode){if(typeof factory!=='function')throw new Error('二维码暂时没有加载成功，请重新打开后再试。');const qr=factory(0,'M');qr.addData(value);qr.make();return qr;}
