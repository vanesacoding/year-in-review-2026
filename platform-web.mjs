// Web-only capabilities. The mini-tool build replaces this module entirely.
export const browserRead = key => localStorage.getItem(key);
export const browserWrite = (key,value) => localStorage.setItem(key,value);
export const copyToClipboard = value => navigator.clipboard.writeText(value);
export const requestPrint = () => window.print();
export function browserDownload(content,filename,type='text/plain;charset=utf-8'){
 const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type}));
 const a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
let dbPromise;
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('jiannian-archive-photos-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('images');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(new Error('照片未能保存在本机，请保留本页。'));});return dbPromise;}
export async function photoGet(id){const d=await db();return new Promise((resolve,reject)=>{const r=d.transaction('images').objectStore('images').get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
export async function photoPut(id,data){const d=await db();await new Promise((resolve,reject)=>{const t=d.transaction('images','readwrite');t.objectStore('images').put(data,id);t.oncomplete=resolve;t.onerror=()=>reject(new Error('照片没有保存成功，请检查本机可用空间。'));});}
