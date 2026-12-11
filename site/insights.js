// Vercel Web Analytics queue, in its own file so the page keeps its strict
// security rule (no inline scripts). Counts visits only; collects no personal data
// and sets no cookies (Vercel's own description). Does nothing until the owner
// switches Web Analytics on for this project in Vercel.
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
