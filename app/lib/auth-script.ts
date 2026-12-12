// The inline <head> script that sets <html data-auth="in|out"> before the first paint (see
// app/components/auth/AuthState.tsx). It lives in a plain module, not the client component,
// because the root layout is a server component: a value imported from a "use client" file
// reaches it as a client reference, not as the string.

export const AUTH_SCRIPT = `(function(){var a="out";try{var m=document.cookie.match(/(?:^|;\\s*)token=([^;]+)/);if(m){a="in";var p=decodeURIComponent(m[1]).split(".")[1];if(!p)a="out";else{var c=JSON.parse(atob(p.replace(/-/g,"+").replace(/_/g,"/")));if(typeof c.exp==="number"&&c.exp-30<=Date.now()/1000)a="out"}}}catch(e){a="out"}document.documentElement.setAttribute("data-auth",a)})()`;
