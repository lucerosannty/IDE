/* Stub mínimo de Firebase compat (app + auth + firestore) para pruebas locales.
   Se inyecta en lugar de los scripts de gstatic. El escenario se define en window.__STUB
   antes de cargar la página:
   { user: {uid,email,emailVerified,displayName,google} | null,
     doc:  {p:{...}} | null,            // documento usuarios/{uid}
     foro: [{n,x,t:Date}],              // mensajes del foro
     foroError: "permission-denied" | undefined,
     slow: ms }                         // demora de Firestore get()
*/
(function(){
 const S = window.__STUB || (window.__STUB = {});
 const log = (window.__LOG = []);
 const wait = ms => new Promise(r => setTimeout(r, ms));
 const ts = d => ({ toDate: () => new Date(d) });
 const mkUser = u => u && Object.assign({
  uid: "u1", email: "ana@example.test", emailVerified: true, displayName: "",
  providerData: [{ providerId: u.google ? "google.com" : "password" }],
  reload: async () => {}, updateProfile: async p => { log.push(["updateProfile", p]) },
  sendEmailVerification: async () => { log.push(["sendEmailVerification"]) }
 }, u);
 let current = mkUser(S.user || null);
 const listeners = [];
 const emit = () => listeners.forEach(cb => cb(current));
 const usuarios = {};
 if (S.user && S.doc) usuarios[current.uid] = S.doc;
 const foro = (S.foro || []).map(p => ({ ...p, t: ts(p.t || Date.now()) }));
 const foroSubs = [];
 const pushForo = () => foroSubs.forEach(cb => cb({ docs: foro.slice().sort((a, b) => b.t.toDate() - a.t.toDate()).map(d => ({ data: () => d })) }));

 const auth = {
  onAuthStateChanged(cb){ listeners.push(cb); setTimeout(() => cb(current), S.authDelay || 30) },
  async signOut(){ current = null; log.push(["signOut"]); emit() },
  async signInWithEmailAndPassword(e, p){
   log.push(["signIn", e]);
   if (String(p).startsWith("mala")) throw { code: "auth/invalid-credential" };
   current = mkUser({ ...(S.signInAs || S.user || {}), email: e }); emit();
   return { user: current };
  },
  async createUserWithEmailAndPassword(e){
   log.push(["createUser", e]);
   if (S.existing === e) throw { code: "auth/email-already-in-use" };
   current = mkUser({ uid: "nuevo", email: e, emailVerified: false }); emit();
   return { user: current };
  },
  async sendPasswordResetEmail(e){ log.push(["reset", e]) },
  async signInWithPopup(){ current = mkUser({ ...(S.user || {}), google: true }); emit(); return { user: current } }
 };
 function GoogleAuthProvider(){ this.setCustomParameters = () => {} }

 const fs = {
  settings(){},
  collection(name){
   if (name === "foro") return {
    orderBy(){ return this }, limit(){ return this },
    onSnapshot(ok, err){
     if (S.foroError) { setTimeout(() => err({ code: S.foroError }), 50); return () => {} }
     foroSubs.push(ok); setTimeout(pushForo, S.foroDelay || 60); return () => {};
    },
    async add(d){ log.push(["foro.add", d]); foro.push({ ...d, t: ts(Date.now()) }); pushForo(); return { id: "x" } }
   };
   return {
    doc(id){ return {
     async get(){ await wait(S.slow || 40); const d = usuarios[id]; return { exists: !!d, data: () => d } },
     async set(d){ log.push(["usuarios.set", id, JSON.parse(JSON.stringify(d))]); usuarios[id] = d }
    } }
   };
  }
 };
 const firestore = () => fs;
 firestore.FieldValue = { serverTimestamp: () => "SERVER_TS" };
 const authFn = () => auth;
 authFn.GoogleAuthProvider = GoogleAuthProvider;
 window.firebase = { initializeApp(){ return {} }, firestore, auth: authFn };
 window.__fb = { setUser(u){ current = mkUser(u); emit() }, usuarios, foro };
})();
