// Shared by <Hold> (app/components/ds/Hold.tsx) and the root layout. Kept out of the client
// component so the layout gets the script as a string.

export const HOLD_KEY = "fs-hold:v1";

/**
 * Inline in <head>: for each block saved at this window width, sets --hold-<id> (its height)
 * and data-hold-<id> (so a block that may be absent can take no room when nothing is saved).
 */
export const HOLD_SCRIPT = `try{var m=JSON.parse(localStorage.getItem("${HOLD_KEY}")||"{}"),w=innerWidth,s=document.documentElement.style;for(var k in m){var e=m[k];if(e&&e.w===w&&e.h>=0){s.setProperty("--hold-"+k,e.h+"px");document.documentElement.setAttribute("data-hold-"+k,"")}}}catch(e){}`;
