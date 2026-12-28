import {initializeApp} from 'firebase/app'
import {getAuth, GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged,type User} from 'firebase/auth'
import {getFirestore,doc,getDocFromServer,setDoc} from 'firebase/firestore'
import {useState,useEffect} from 'react'
const projectId=import.meta.env.VITE_FIREBASE_PROJECT_ID
const app=initializeApp({projectId,apiKey:import.meta.env.VITE_FIREBASE_API_KEY,appId:import.meta.env.VITE_FIREBASE_APP_ID,authDomain:projectId+'.firebaseapp.com'})
const auth=getAuth(app),db=getFirestore(app)
export default function Cloud({saved,restore,hi}:{saved:string[],restore:(numbers:string[])=>void,hi:boolean}){
 const [user,set]=useState<User|null>(null),[msg,note]=useState(''),[busy,wait]=useState(false)
 useEffect(()=>onAuthStateChanged(auth,set),[])
 async function run(mode:string){
 wait(true);note('')
 try{
 if(!user){await signInWithPopup(auth,new GoogleAuthProvider());return}
 if(mode==='exit'){await signOut(auth);return}
 const ref=doc(db,'favourites',user.uid)
 if(mode==='pull'){
 const data=(await getDocFromServer(ref)).data()?.numbers
 if(!Array.isArray(data)){note(hi?'कोई बैकअप नहीं':'No backup found');return}
 restore([...new Set([...saved,...data.filter(v=>typeof v==='string'&&/^\d{5}$/.test(v))])])
 }else if(confirm(hi?'क्लाउड बैकअप बदलें?':'Replace your cloud backup with this device’s saved trains?'))await setDoc(ref,{numbers:saved})
 else return
 note(hi?'पूरा हुआ':'Done')
 }catch{note(hi?'सिंक असफल':'Account or backup unavailable')}finally{wait(false)}
 }
 return <section><p>{user?.displayName}</p>{(user?[['push',hi?'बैकअप लें':'Back up favourites'],['pull',hi?'बैकअप मिलाएँ':'Merge backup'],['exit',hi?'साइन आउट':'Sign out']]:[['login',hi?'Google से साइन इन करें':'Sign in with Google']]).map(([key,label])=><button key={key} className="row" disabled={busy} onClick={()=>run(key)}>{label}</button>)}<p role="status">{msg}</p></section>
}
