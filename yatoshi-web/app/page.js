import Link from 'next/link';
import Script from 'next/script';
import Bootstrap from '../components/home/Bootstrap.jsx';

export const metadata = {
  title: 'Yatoshi Shop id: nomor OTP dan produk digital, otomatis 24 jam',
  description: ' layanan Beli nomor OTP untuk WhatsApp, Telegram, Shopee dan aplikasi lain dari 8 server. Deposit QRIS, kode OTP masuk otomatis ke dasbor. otp fast,murah,aman dan terpercaya🚀❗',
};

// Sel QR dekoratif (aria-hidden) sama seperti blok .dash-qr / .deposit__qr di prototipe.
const qrCells = (n = 81) => Array.from({ length: n }, (_, i) => <i key={i}></i>);

// CSS khusus halaman ini, diambil apa adanya dari <style> di kepala prototype/index.html.
const gaya = `:root {
  --p-bg: #ddd6c6; --p-surface: #d2cab8; --p-ink: #2a2a26; --p-muted: #55534b;
  --p-accent: #4f6238; --p-accent-ink: #ffffff; --p-action: #4f6238; --p-action-ink: #ffffff;
  --p-inv-bg: #2a2a26; --p-inv-surface: #353430; --p-inv-ink: #ddd6c6; --p-inv-muted: #a39e92;
  --p-inv-accent: #ddd6c6; --p-inv-accent-ink: #2a2a26; --p-inv-action: #ddd6c6; --p-inv-action-ink: #2a2a26;
  --font-display: "Urbanist", system-ui, sans-serif;
  --font-text: "Urbanist", system-ui, sans-serif;
  --font-mono: "DM Mono", ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
  --display-weight: 500;
  --display-tracking: -0.03em;
  --display-tracking-xl: -0.04em;
}
/* ---------------------------------------------------------------- the product window
   One app window, drawn in the page's own tokens: the bar, the side menu, the order panel.
   It is a visual (aria-hidden), so its text is UI chrome, not page copy. */
.app-win { background: var(--p-bg); color: var(--p-ink); border: 1px solid color-mix(in oklab, var(--p-ink) 16%, transparent);
  border-radius: 14px; overflow: hidden; box-shadow: 0 30px 80px -44px rgb(42 42 38 / .55); font-family: var(--font-text); font-size: 13px; line-height: 1.35; }
.app-win__bar { display: flex; align-items: center; gap: 12px; height: 38px; padding: 0 14px; border-bottom: 1px solid var(--line);
  background: color-mix(in oklab, var(--p-bg) 52%, var(--p-surface)); color: var(--p-muted); font-size: 12px; }
.ui-dots { display: inline-flex; gap: 4px; }
.ui-dots i { width: 8px; height: 8px; border-radius: 50%; background: color-mix(in oklab, var(--p-ink) 20%, transparent); }
.app-win__url { font-family: var(--font-mono); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.app-win__bal { margin-left: auto; white-space: nowrap; }
.app-win__bal b { color: var(--p-ink); font-weight: 500; }
.app-win__body { display: grid; grid-template-columns: 196px minmax(0, 1fr); }
.app-side { border-right: 1px solid var(--line); padding: 12px 10px; display: grid; align-content: start; gap: 2px; }
.app-side__brand { display: flex; align-items: center; gap: 8px; padding: 2px 8px 12px; font: 500 14px/1 var(--font-display); }
.app-side__brand .mark { width: 18px; height: 18px; }
.app-side__label { padding: 10px 8px 4px; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; color: var(--p-muted); }
.app-side__item { display: flex; align-items: center; gap: 8px; height: 30px; padding: 0 8px; border-radius: 7px; color: var(--p-muted); }
.app-side__item.is-on { background: color-mix(in oklab, var(--p-accent) 13%, transparent); color: var(--p-ink); font-weight: 500; }
.app-side__item svg { width: 14px; height: 14px; flex: none; }
.app-side__user { margin-top: 10px; padding: 10px 8px 0; border-top: 1px solid var(--line); display: flex; align-items: center; gap: 8px; color: var(--p-muted); }
.app-av { width: 24px; height: 24px; flex: none; border-radius: 50%; background: var(--p-accent); color: #fff; display: grid; place-items: center; font-size: 11px; font-weight: 500; }
.app-main { padding: 14px 16px 16px; display: grid; gap: 12px; align-content: start; }
.app-head { display: flex; align-items: center; gap: 10px; }
.app-head .app-head__t { margin: 0; font: 500 15px/1.2 var(--font-text); letter-spacing: -.01em; }
.app-chip { display: inline-flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border-radius: 999px;
  border: 1px solid var(--line-strong); font-size: 11.5px; color: var(--p-muted); white-space: nowrap; }
.app-chip--live { border-color: transparent; background: color-mix(in oklab, var(--p-accent) 14%, transparent); color: var(--p-accent); }
.app-chip--live::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.app-head .app-chip { margin-left: auto; }
.app-label { margin: 0; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; color: var(--p-muted); }
.app-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.app-num { display: inline-grid; place-items: center; width: 26px; height: 24px; border-radius: 6px; border: 1px solid var(--line-strong); font-size: 12px; font-variant-numeric: tabular-nums; }
.app-num.is-on { background: var(--p-ink); border-color: var(--p-ink); color: var(--p-bg); }
.app-services { display: flex; flex-wrap: wrap; gap: 5px; }
.app-service { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 9px 0 6px; border-radius: 999px; border: 1px solid var(--line-strong); font-size: 12px; }
.app-service img { width: 13px; height: 13px; object-fit: contain; }
.app-service.is-on { border-color: var(--p-ink); background: color-mix(in oklab, var(--p-ink) 5%, transparent); font-weight: 500; }
.app-code { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 10px;
  background: color-mix(in oklab, var(--p-accent) 12%, var(--p-bg)); border: 1px solid color-mix(in oklab, var(--p-accent) 30%, transparent); }
.app-code__label { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: var(--p-muted); }
.app-code__num { font: 500 26px/1 var(--font-mono); letter-spacing: .14em; }
.app-code__time { font-family: var(--font-mono); font-size: 12px; color: var(--p-muted); }
.app-code .app-btn { margin-left: auto; }
.app-btn { display: inline-flex; align-items: center; justify-content: center; height: 30px; padding: 0 12px; border-radius: 999px;
  background: var(--p-action); color: var(--p-action-ink); font-size: 12px; font-weight: 500; white-space: nowrap; }
.app-btn--ghost { background: transparent; color: var(--p-ink); border: 1px solid var(--line-strong); }
.app-buy { display: flex; align-items: center; gap: 12px; padding-top: 2px; }
.app-buy__what { display: grid; gap: 2px; min-width: 0; }
.app-buy__what b { font-weight: 500; }
.app-buy__what small { color: var(--p-muted); font-size: 12px; }
.app-price { margin-left: auto; font: 500 18px/1 var(--font-display); letter-spacing: -.01em; white-space: nowrap; }
.app-price small { font: 400 11px/1 var(--font-text); color: var(--p-muted); letter-spacing: 0; }
/* the hero's window stands in a 335px frame: keep the order panel, drop the side menu */
@media (max-width: 639px) {
  .app-win__body { grid-template-columns: minmax(0, 1fr); }
  .app-side { display: none; }
  .app-win__bar { font-size: 11px; }
  .app-services .app-service:nth-child(n+4) { display: none; }
  .app-code__num { font-size: 22px; }
}
/* ---------------------------------------------------------------- the app-frame section: the same window, full width */
.app-frame { flex: 1 1 0; min-height: 0; }
.app-frame .app-win { height: 100%; display: grid; grid-template-rows: auto minmax(0, 1fr); }
.app-frame .app-win__body { min-height: 0; grid-template-columns: 224px minmax(0, 1fr); }
.app-frame .app-main { overflow: hidden; align-content: start; }
.dash-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.dash-stat { padding: 10px 12px; border: 1px solid var(--line); border-radius: 9px; display: grid; gap: 3px; }
.dash-stat span { font-size: 11.5px; color: var(--p-muted); }
.dash-stat b { font: 500 20px/1.1 var(--font-display); letter-spacing: -.01em; }
.dash-cols { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 10px; align-items: start; }
.dash-card { border: 1px solid var(--line); border-radius: 9px; padding: 12px; display: grid; gap: 9px; align-content: start; }
.dash-card__head { display: flex; align-items: baseline; gap: 8px; }
.dash-card__head b { font: 500 13px/1.2 var(--font-text); }
.dash-card__head span { margin-left: auto; font-size: 11.5px; color: var(--p-muted); }
.dash-row { display: flex; align-items: center; gap: 8px; padding: 7px 0; border-top: 1px solid var(--line); font-size: 12px; }
.dash-row:first-of-type { border-top: 0; }
.dash-row img { width: 14px; height: 14px; object-fit: contain; }
.dash-row em { margin-left: auto; font-style: normal; font-variant-numeric: tabular-nums; }
.dash-row .app-chip { height: 19px; font-size: 10.5px; }
.dash-code { display: flex; align-items: baseline; gap: 10px; padding: 10px 12px; border-radius: 8px; background: color-mix(in oklab, var(--p-accent) 12%, var(--p-bg)); }
.dash-code b { font: 500 24px/1 var(--font-mono); letter-spacing: .12em; }
.dash-code span { font-size: 11.5px; color: var(--p-muted); }
.dash-deposit { display: grid; gap: 7px; }
.dash-deposit .app-chips .app-num { width: auto; padding: 0 9px; font-variant-numeric: tabular-nums; }
.dash-qr { display: grid; grid-template-columns: repeat(9, 1fr); gap: 2px; width: 62px; height: 62px; padding: 4px; background: #fff; border-radius: 5px; }
.dash-qr i { background: var(--p-ink); border-radius: 1px; }
.dash-qr i:nth-child(3n) { background: transparent; }
.dash-qr i:nth-child(4n+1) { background: var(--p-ink); }
.dash-pay { display: flex; gap: 8px; align-items: center; }
.dash-pay small { color: var(--p-muted); font-size: 11px; line-height: 1.3; }
/* ---------------------------------------------------------------- features */
.card--feat { gap: var(--s-4); }
.card--feat .panel { --p-h: 236px; background: color-mix(in oklab, var(--p-surface) 55%, var(--p-bg)); }
.feat-ui { position: absolute; inset: 16px 16px auto; display: grid; gap: 9px; font-size: 12.5px; line-height: 1.35; }
.feat-ui__card { border: 1px solid var(--line); border-radius: 9px; background: var(--p-bg); padding: 10px 12px; display: grid; gap: 6px; }
.feat-ui__head { display: flex; align-items: center; gap: 7px; color: var(--p-muted); font-size: 11px; }
.feat-ui__head b { color: var(--p-ink); font-weight: 500; font-size: 12px; }
.feat-ui__head em { margin-left: auto; font-style: normal; font-variant-numeric: tabular-nums; }
.feat-code { font: 500 20px/1 var(--font-mono); letter-spacing: .12em; }
.feat-ui__row { display: flex; align-items: center; gap: 7px; padding: 6px 0; border-top: 1px solid var(--line); }
.feat-ui__row:first-of-type { border-top: 0; }
.feat-ui__row img { width: 13px; height: 13px; object-fit: contain; }
.feat-ui__row em { margin-left: auto; font-style: normal; color: var(--p-muted); font-variant-numeric: tabular-nums; }
.feat-ok { display: inline-flex; align-items: center; gap: 5px; color: var(--p-accent); font-weight: 500; }
.feat-ok::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
/* the hero's line and the cards' lines are read, so they take the ink (7:1 on the ground) */
.hero--centred .hero__lead { color: var(--ink); }
.card--feat > p { color: var(--ink); }
/* the secondary keeps the pill look with an ink outline, so it never fades into the ground */
html[data-buttons="pill"] .btn--secondary { border-color: var(--ink); }
/* ---------------------------------------------------------------- statement */
.sect-statement { background: var(--p-surface); }
.state-line { max-width: 22ch; }
.state-code { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--s-3) var(--s-5); margin-top: var(--s-5); }
.state-code span { font: 500 clamp(28px, 3.2vw, 52px)/1 var(--font-mono); letter-spacing: .12em; }
.state-code small { font: var(--t-small)/1.4 var(--font-text); color: var(--muted); letter-spacing: 0; }
.state-services { display: flex; align-items: center; gap: var(--s-5); margin-top: var(--s-5); }
.state-services img { width: 26px; height: 26px; object-fit: contain; }

/* ---------------------------------------------------------------- steps */
.steps { display: grid; gap: 0; }
.steps > li { display: grid; gap: var(--s-2); padding: var(--s-5) 0; border-bottom: 1px solid var(--line); }
.steps .step-num { margin-right: var(--s-2); vertical-align: 2px; }
.steps > li:first-child { padding-top: 0; }
.step-num { width: 32px; height: 32px; }
.steps h3 { font: 500 var(--t-card)/1.3 var(--font-text); letter-spacing: -.01em; }
.steps p { color: var(--ink); max-width: 52ch; }
.phone { width: min(100%, 470px); margin-inline: auto; border: 1px solid var(--line-strong); border-radius: 26px; padding: 10px; background: var(--p-bg); box-shadow: 0 30px 70px -46px rgb(42 42 38 / .5); }
.phone__screen { border-radius: 18px; overflow: hidden; background: var(--p-surface); display: grid; gap: 10px; padding: 14px 12px 16px; }
.phone__bar { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--p-muted); }
.phone__bar b { margin-left: auto; font-weight: 500; }
.phone__head { display: flex; align-items: center; gap: 8px; font: 500 13px/1.2 var(--font-text); }
.phone__head img { width: 16px; height: 16px; object-fit: contain; }
.phone__code { background: var(--p-bg); border-radius: 12px; padding: 14px; display: grid; gap: 6px; justify-items: center; }
.phone__code b { font: 500 34px/1 var(--font-mono); letter-spacing: .18em; }
.phone__code span { font-size: 11px; color: var(--p-muted); }
.phone__timer { height: 4px; border-radius: 99px; background: color-mix(in oklab, var(--p-ink) 12%, transparent); overflow: hidden; }
.phone__timer i { display: block; height: 100%; width: 62%; background: var(--p-accent); }
.phone__actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.phone__actions span { display: grid; place-items: center; height: 32px; border-radius: 99px; border: 1px solid var(--line-strong); font-size: 12px; }
.phone__actions span:first-child { background: var(--p-action); color: var(--p-action-ink); border-color: transparent; }
.phone__note { font-size: 11px; color: var(--p-muted); text-align: center; }
.phone__rows { margin: 0; display: grid; gap: 0; background: var(--p-bg); border-radius: 12px; padding: 4px 12px; }
.phone__rows > div { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-top: 1px solid var(--line); font-size: 12px; }
.phone__rows > div:first-child { border-top: 0; }
.phone__rows dt { color: var(--p-muted); } .phone__rows dd { margin: 0; font-weight: 500; }
.phone__hist { display: grid; gap: 6px; font-size: 11.5px; color: var(--p-muted); }
.phone__hist > div { display: flex; align-items: center; gap: 7px; background: var(--p-bg); border-radius: 9px; padding: 8px 10px; color: var(--p-ink); }
.phone__hist img { width: 13px; height: 13px; object-fit: contain; }
.phone__hist em { margin-left: auto; font-style: normal; font-variant-numeric: tabular-nums; }
/* ---------------------------------------------------------------- pricing */
.deposit { background: var(--p-bg); border: 1px solid var(--line); border-radius: var(--r-lg); padding: var(--s-6); display: grid; gap: var(--s-5); }
.deposit__head { display: flex; align-items: baseline; gap: var(--s-3); }
.deposit__head b { font: 500 var(--t-card)/1.2 var(--font-text); }
.deposit__head span { margin-left: auto; font-size: var(--t-small); color: var(--muted); }
.deposit__amounts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--s-2); }
.deposit__amounts span { display: grid; place-items: center; height: 40px; border: 1px solid var(--line-strong); border-radius: var(--r-sm); font-size: var(--t-small); font-variant-numeric: tabular-nums; }
.deposit__amounts span.is-on { background: var(--p-ink); color: var(--p-bg); border-color: var(--p-ink); font-weight: 500; }
.deposit__pay { display: grid; grid-template-columns: 132px minmax(0, 1fr); gap: var(--s-5); align-items: center; }
.deposit__line { display: flex; justify-content: space-between; gap: var(--s-4); font-size: var(--t-small); color: var(--muted); }
.deposit__line b { color: var(--ink); font-weight: 500; font-variant-numeric: tabular-nums; }
.deposit__qr { display: grid; grid-template-columns: repeat(9, 1fr); gap: 2px; aspect-ratio: 1; padding: 6px; background: #fff; border-radius: 8px; }
.deposit__qr i { background: var(--p-ink); border-radius: 1px; }
.deposit__qr i:nth-child(3n) { background: transparent; }
.deposit__qr i:nth-child(5n+2) { background: var(--p-ink); }
.deposit__pay small { display: block; margin-top: 6px; color: var(--muted); font-size: var(--t-small); line-height: 1.45; }
.deposit__total { display: flex; align-items: baseline; justify-content: space-between; }
.deposit__total b { font: var(--display-weight) var(--t-h3)/1 var(--font-display); letter-spacing: var(--display-tracking); }
/* the proof row: the dealt counter-rolls moment, the figures from the backup */
.proof { margin-top: var(--s-6); }
#faq .faq > .faq__item { padding-block: 6px; gap: 4px; }
#faq .section-head { margin-bottom: var(--s-3); }
.proof .stat { display: grid; gap: var(--s-2); align-content: start; }
.state-rows { margin-top: var(--s-5); }
@media (max-width: 639px) { #angka .state-rows { display: none; } #angka .state-services img { width: 22px; height: 22px; } #angka .state-code { margin-top: var(--s-3); } #angka .proof { margin-top: var(--s-5); } #angka > .wrap > p.t-small { margin-top: var(--s-3) !important; } #angka .state-code span { font-size: 26px; } }
.state-rows > li { padding-block: var(--s-3); }
.state-rows .rows__value { color: var(--muted); }
@media (max-width: 639px) { #layanan .grid { row-gap: var(--s-5); } .proof .stat { grid-column: 1 / -1; } .card--feat .panel { --p-h: 160px; } .app-win__url { display: none; } }
/* ---------------------------------------------------------------- faq */
.faq-side { display: grid; gap: var(--s-5); align-content: start; }
.faq-side__box { display: grid; gap: var(--s-3); padding-top: var(--s-5); border-top: 1px solid var(--line); }
.faq-side__box:first-child { padding-top: 0; border-top: 0; }
.faq-chat { display: grid; gap: var(--s-2); border: 1px solid var(--line); border-radius: var(--r-md); padding: var(--s-4); background: var(--p-bg); font-size: var(--t-small); }
.faq-chat__head { display: flex; align-items: center; gap: var(--s-2); padding-bottom: var(--s-2); border-bottom: 1px solid var(--line); }
.faq-chat__head img { width: 26px; height: 26px; object-fit: contain; }
.faq-chat__head b { font-weight: 500; }
.faq-chat__head span { margin-left: auto; font-size: var(--t-label); color: var(--muted); }
@media (max-width: 479px) { .faq-chat__head span { display: none; } }
.faq-chat__msg { justify-self: start; max-width: 92%; padding: var(--s-3) var(--s-4); border-radius: 12px 12px 12px 3px; background: var(--p-surface); font-size: var(--t-label); line-height: 1.45; }
.faq-chat__msg--out { justify-self: end; border-radius: 12px 12px 3px 12px; background: color-mix(in oklab, var(--p-accent) 16%, var(--p-bg)); }
.faq-chat__foot { display: flex; justify-content: space-between; padding-top: var(--s-2); border-top: 1px solid var(--line); font-size: var(--t-label); color: var(--muted); }
.faq-channel { display: flex; align-items: center; gap: var(--s-3); border: 1px solid var(--line); border-radius: var(--r-md); padding: var(--s-3); font-size: var(--t-small); }
.faq-channel img { width: 20px; height: 20px; object-fit: contain; }
.faq-channel span:nth-of-type(1) { display: grid; gap: 2px; min-width: 0; }
.faq-channel b { font-weight: 500; }
.faq-channel small { color: var(--muted); }
.faq-channel .app-chip { margin-left: auto; }
.faq-side__links { display: flex; flex-wrap: wrap; gap: var(--s-3) var(--s-5); font-size: var(--t-small); }
.faq-side__box b { font: 500 var(--t-card)/1.3 var(--font-text); }
.faq-side__box p { font-size: var(--t-small); color: var(--ink); }
@media (max-width: 1023px) { .dash-cols { grid-template-columns: minmax(0, 1fr); } }
@media (min-width: 640px) and (max-width: 1023px) { .closing__links .footer__col { grid-column: auto / span 4; } .phone { max-width: 360px; } .phone__hist { display: none; } }
@media (max-width: 639px) {
  .hero--centred .hero__c > .pill { justify-self: stretch; justify-content: center; }
  .phone { max-width: 300px; } .phone__rows, .phone__hist, .phone__note { display: none; }
  #cara .steps > li { padding: var(--s-4) 0; }
  #cara .section-head { margin-bottom: var(--s-6); }
  #layanan .card--feat .panel { --p-h: 160px; }
  #harga .rows, #harga > .wrap > .grid > .span-6 > .section-head + .rows + p.t-small { display: none; }
  .deposit-app__qr { grid-template-columns: 96px minmax(0, 1fr); gap: var(--s-4); }
  .app-frame .app-win__body { grid-template-columns: minmax(0, 1fr); }
  .app-frame .app-side { display: none; }
  .dash-stats { grid-template-columns: minmax(0, 1fr); }
  .dash-cols { grid-template-columns: minmax(0, 1fr); }
  .deposit { padding: var(--s-4); }
  .deposit__amounts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;

export default function Beranda() {
  return (
    <>
      <Bootstrap />
      <style>{gaya}</style>
      {/* stylesheet komponen desain yang dipakai landing page ini, di luar tiga CSS global di root layout */}
      <link rel="stylesheet" href="/assets/ui/cards.css" />
      <link rel="stylesheet" href="/assets/backgrounds/backgrounds.css" />
      <link rel="stylesheet" href="/assets/layout/layout.css" />
      <link rel="stylesheet" href="/assets/icons/icon.css" />

      <header className="nav nav--centre">
        <div className="wrap nav__bar">
          <a className="skip-link" href="#top">Langsung ke isi</a>
          <a className="nav__logo" href="#top"><span className="mark" data-mark="ring" aria-hidden="true"></span>Yatoshi</a>
          <nav className="nav__links" aria-label="Utama">
            <div className="nav__item"><a className="nav__link" href="#layanan">Layanan</a></div>
            <div className="nav__item"><a className="nav__link" href="#cara">Cara kerja</a></div>
            <div className="nav__item"><a className="nav__link" href="#harga">Harga</a></div>
            <div className="nav__item"><a className="nav__link" href="#faq">FAQ</a></div>
          </nav>
          <div className="nav__actions">
            <Link className="nav__link" href="/masuk">Masuk</Link>
            <Link className="btn btn--primary" href="/dashboard">Beli nomor OTP</Link>
          </div>
          <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </button>
        </div>
      </header>

      <main id="top">
        {/* HERO (dealt: centred) */}
        <section className="hero hero--centred" data-enter="" aria-labelledby="hero-h">
          <div className="wrap"><div className="hero-text">
            <div className="hero__c">
              <a className="pill" href="#harga"><span>Deposit QRIS</span><span className="muted">Saldo masuk otomatis</span></a>
              <h1 id="hero-h"><span className="mark" data-mark="ring" aria-hidden="true"></span> Nomor OTP untuk WhatsApp dan Shopee</h1>
              <p className="hero__lead">Beli nomor verifikasi dari 8 server, bayar pakai QRIS, lalu kode OTP masuk otomatis ke dasbor. Sisa saldo bisa dipakai untuk order berikutnya.</p>
              <div className="btn-row">
                <Link className="btn btn--primary" href="/dashboard">Beli nomor OTP</Link>
                <a className="btn btn--secondary" href="#harga">Pilih paket saldo</a>
              </div>
            </div>
            <div className="hero__window" role="img" aria-label="Panel beli nomor OTP: pilih server dan layanan, harga per nomor tampil, lalu kode OTP muncul di order yang sama.">
              <div className="ly-piece app-win ui" aria-hidden="true">
                <div className="app-win__bar">
                  <span className="ui-dots"><i></i><i></i><i></i></span>
                  <span className="app-win__url">yatoshi.store / beli-nomor</span>
                  <span className="app-win__bal">Saldo <b>Rp 24.500</b></span>
                </div>
                <div className="app-win__body">
                  <div className="app-side">
                    <span className="app-side__brand"><span className="mark" data-mark="ring" aria-hidden="true"></span>Yatoshi</span>
                    <span className="app-side__item is-on"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="3" width="12" height="10" rx="2" /><path d="M2 7h12" /></svg>Beli nomor</span>
                    <span className="app-side__item"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="2.5" width="12" height="11" rx="2" /><path d="M5 6h6M5 9h4" /></svg>Dasbor</span>
                    <span className="app-side__item"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 2v12M3.5 5.5h9M3.5 10.5h9" /></svg>Deposit</span>
                    <span className="app-side__item"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></svg>Riwayat</span>
                    <span className="app-side__item"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 13.5S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.4a2.9 2.9 0 0 1 5.5 1.8C13.5 10 8 13.5 8 13.5Z" /></svg>Favorit</span>
                    <span className="app-side__label">Order aktif</span>
                    <span className="app-side__item">WhatsApp · 02:41</span>
                    <span className="app-side__item">Telegram · menunggu</span>
                    <span className="app-side__user"><span className="app-av">R</span>HALO TUAN SELAMAT DATANG · pelanggan VIP KHUSUS</span>
                  </div>
                  <div className="app-main">
                    <div className="app-head">
                      <span className="app-head__t">Beli nomor OTP</span>
                      <span className="app-chip app-chip--live">OTP masuk</span>
                    </div>
                    <div className="app-code">
                      <div>
                        <span className="app-code__label">Kode OTP · WhatsApp</span>
                        <b className="app-code__num">482 913</b>
                      </div>
                      <span className="app-code__time">02:41</span>
                      <span className="app-btn">Salin</span>
                    </div>
                    <p className="app-label">Server</p>
                    <div className="app-chips">
                      <span className="app-num">1</span><span className="app-num">2</span><span className="app-num">3</span>
                      <span className="app-num is-on">4</span><span className="app-num">5</span><span className="app-num">6</span>
                      <span className="app-num">7</span><span className="app-num">8</span>
                    </div>
                    <p className="app-label">Layanan</p>
                    <div className="app-services">
                      <span className="app-service is-on"><img src="/assets/icons/whatsapp.svg" alt="" width="14" height="14" />WhatsApp</span>
                      <span className="app-service"><img src="/assets/icons/telegram.svg" alt="" width="14" height="14" />Telegram</span>
                      <span className="app-service"><img src="/assets/icons/shopee.svg" alt="" width="14" height="14" />Shopee</span>
                      <span className="app-service"><img src="/assets/icons/gojek.svg" alt="" width="14" height="14" />Gojek</span>
                      <span className="app-service"><img src="/assets/icons/tiktok.svg" alt="" width="14" height="14" />TikTok</span>
                    </div>
                    <div className="app-buy">
                      <span className="app-buy__what"><b>WhatsApp · Indonesia</b><small>Server 4 · nomor siap dipakai</small></span>
                      <span className="app-price" data-assumed="">Rp 3.500</span>
                      <span className="app-btn">Beli nomor</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div></div>
        </section>

        {/* APP-FRAME: the product big */}
        <section className="section" id="dasbor" aria-labelledby="dasbor-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="dasbor-h">Satu dasbor untuk nomor, saldo dan riwayat</h2>
              <p>Pilih server, negara dan layanan. Kode OTP tersimpan di order yang sama, jadi tidak perlu mencari chat lama.</p>
            </div>
            <div className="app-frame">
              <div className="app-win ui" role="img" aria-label="Dasbor Yatoshi: saldo di atas, order aktif dengan kode OTP, riwayat order dan panel deposit.">
                <div className="app-win__bar" aria-hidden="true">
                  <span className="ui-dots"><i></i><i></i><i></i></span>
                  <span className="app-win__url">yatoshi.store / dasbor</span>
                  <span className="app-win__bal">TUAN · <b>Rp 24.500</b></span>
                </div>
                <div className="app-win__body" aria-hidden="true">
                  <div className="app-side">
                    <span className="app-side__brand"><span className="mark" data-mark="ring" aria-hidden="true"></span>Yatoshi</span>
                    <span className="app-side__item is-on"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="2.5" width="12" height="11" rx="2" /><path d="M5 6h6M5 9h4" /></svg>Dasbor</span>
                    <span className="app-side__item"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="3" width="12" height="10" rx="2" /><path d="M2 7h12" /></svg>Beli nomor</span>
                    <span className="app-side__item"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 2v12M3.5 5.5h9M3.5 10.5h9" /></svg>Deposit</span>
                    <span className="app-side__item"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></svg>Riwayat</span>
                    <span className="app-side__item"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M8 13.5S2.5 10 2.5 6.2A2.9 2.9 0 0 1 8 4.4a2.9 2.9 0 0 1 5.5 1.8C13.5 10 8 13.5 8 13.5Z" /></svg>Favorit</span>
                    <span className="app-side__label">Bantuan</span>
                    <span className="app-side__item">Kebijakan</span>
                    <span className="app-side__item">Channel Telegram</span>
                    <span className="app-side__user"><span className="app-av">R</span>TUAN YANG TERHORMAT · pelanggan</span>
                  </div>
                  <div className="app-main">
                    <div className="app-head">
                      <span className="app-head__t">Halo, TUHAN YANG TERHORMAT</span>
                      <span className="app-chip">Semua server normal</span>
                    </div>
                    <div className="dash-stats">
                      <div className="dash-stat"><span>Saldo</span><b>Rp 24.500</b></div>
                      <div className="dash-stat"><span>Order aktif</span><b>2</b></div>
                      <div className="dash-stat"><span>Order bulan ini</span><b>12</b></div>
                    </div>
                    <div className="dash-cols">
                      <div className="dash-card">
                        <div className="dash-card__head"><b>Order aktif</b><span>02:41 tersisa</span></div>
                        <div className="dash-code"><b>482 913</b><span>WhatsApp · Indonesia</span></div>
                        <div className="dash-row"><img src="/assets/icons/telegram.svg" alt="" width="14" height="14" loading="lazy" />Telegram · Malaysia<em>menunggu</em></div>
                        <div className="dash-row"><img src="/assets/icons/shopee.svg" alt="" width="14" height="14" loading="lazy" />Shopee · Indonesia<em>02:41</em></div>
                      </div>
                      <div className="dash-card">
                        <div className="dash-card__head"><b>Isi saldo</b><span>QRIS</span></div>
                        <div className="dash-deposit">
                          <div className="app-chips"><span className="app-num">25.000</span><span className="app-num is-on">50.000</span><span className="app-num">250.000</span><span className="app-num">1.000.000</span></div>
                          <div className="dash-pay">
                            <span className="dash-qr">{qrCells()}</span>
                            <small>Scan dengan e-wallet atau m-banking. Saldo masuk otomatis setelah dibayar.</small>
                          </div>
                          <span className="app-btn">Buat kode QRIS</span>
                        </div>
                      </div>
                    </div>
                    <div className="dash-card">
                      <div className="dash-card__head"><b>Riwayat terakhir</b><span>Lihat semua</span></div>
                      <div className="dash-row"><img src="/assets/icons/whatsapp.svg" alt="" width="14" height="14" loading="lazy" />WhatsApp · Indonesia<span className="app-chip">Selesai</span><em>Rp 3.500</em></div>
                      <div className="dash-row"><img src="/assets/icons/shopee.svg" alt="" width="14" height="14" loading="lazy" />Shopee · Indonesia<span className="app-chip">Selesai</span><em>Rp 4.500</em></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES (2x2) */}
        <section className="section g2 ground-surface" id="layanan" aria-labelledby="layanan-h">
          <div className="wrap">
            <div className="group">
              <div className="section-head">
                <h2 id="layanan-h">Nomor OTP, deposit dan panel. <span className="muted">Satu saldo untuk semuanya.</span></h2>
              </div>
              <div className="grid">
                <article className="card card--row card--open card--feat span-6">
                  <h3>Kode OTP masuk ke order</h3>
                  <p>Kode dari nomor yang kamu beli dikirim otomatis, disimpan di order yang sama, dan bisa disalin sekali tekan.</p>
                  <div className="panel" role="img" aria-label="Kartu order dengan kode OTP masuk dan tombol salin.">
                    <div className="feat-ui ui" aria-hidden="true">
                      <div className="feat-ui__card">
                        <div className="feat-ui__head"><b>WhatsApp · Indonesia</b><em>02:41</em></div>
                        <div className="feat-code">482 913</div>
                        <div className="feat-ui__row"><span className="feat-ok">OTP diterima</span><em>Salin</em></div>
                      </div>
                    </div>
                  </div>
                </article>
                <article className="card card--row card--open card--feat span-6">
                  <h3>Deposit QRIS, saldo langsung bertambah</h3>
                  <p>Bayar dari e-wallet atau m-banking. Saldo masuk setelah pembayaran diterima, tanpa konfirmasi manual.</p>
                  <div className="panel" role="img" aria-label="Panel deposit QRIS dengan status pembayaran berhasil dan saldo bertambah.">
                    <div className="feat-ui ui" aria-hidden="true">
                      <div className="feat-ui__card">
                        <div className="feat-ui__head"><b>Deposit Rp 50.000</b><em>QRIS</em></div>
                        <div className="feat-ui__row">Status<span className="feat-ok">Dibayar</span></div>
                        <div className="feat-ui__row">Saldo masuk<em>Rp 50.000</em></div>
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            </div>
            <div className="grid">
              <article className="card card--row card--open card--feat span-6">
                <h3>Favorit dan beli lagi</h3>
                <p>Simpan sampai sepuluh layanan favorit. Harga terbaru dicek dulu sebelum order diulang.</p>
                <div className="panel" role="img" aria-label="Daftar layanan favorit dengan tombol beli lagi.">
                  <div className="feat-ui ui" aria-hidden="true">
                    <div className="feat-ui__card">
                      <div className="feat-ui__head"><b>Favorit</b><em>3 dari 10</em></div>
                      <div className="feat-ui__row"><img src="/assets/icons/whatsapp.svg" alt="" width="14" height="14" loading="lazy" />WhatsApp · Indonesia<em>Beli lagi</em></div>
                      <div className="feat-ui__row"><img src="/assets/icons/shopee.svg" alt="" width="14" height="14" loading="lazy" />Shopee · Indonesia<em>Beli lagi</em></div>
                      <div className="feat-ui__row"><img src="/assets/icons/tiktok.svg" alt="" width="14" height="14" loading="lazy" />TikTok · Malaysia<em>Beli lagi</em></div>
                    </div>
                  </div>
                </div>
              </article>
              <article className="card card--row card--open card--feat span-6">
                <h3>Panel hosting dan produk digital</h3>
                <p>Selain nomor OTP, saldo yang sama dipakai untuk paket panel dan produk digital lain.</p>
                <div className="panel" role="img" aria-label="Daftar produk digital: paket panel hosting dan APK premium dengan status aktif.">
                  <div className="feat-ui ui" aria-hidden="true">
                    <div className="feat-ui__card">
                      <div className="feat-ui__head"><b>Panel hosting</b><em>paket</em></div>
                      <div className="feat-ui__row">1GB Unlimited<span className="feat-ok">Aktif</span></div>
                      <div className="feat-ui__row">2GB Unlimited<span className="feat-ok">Aktif</span></div>
                      <div className="feat-ui__row">ADP Partner Panel<em>lihat</em></div>
                    </div>
                    <div className="feat-ui__card">
                      <div className="feat-ui__head"><b>Produk digital</b><em>APK</em></div>
                      <div className="feat-ui__row">Dark Naga Rat X<span className="feat-ok">Ready</span></div>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* STATEMENT with the counter-rolls moment */}
        <section className="section sect-statement" id="angka" aria-labelledby="angka-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="angka-h" className="state-line">Satu saldo untuk nomor OTP, produk digital dan panel.</h2>
              <p>Tidak ada langganan dan tidak ada biaya bulanan. Saldo dipakai hanya saat kamu order, dan sisanya tetap di akun sampai kapan pun.</p>
            </div>
            <div className="state-code"><span>482 913</span><small>Contoh kode OTP dari order WhatsApp di server 4.</small></div>
            <div className="state-services" aria-hidden="true">
              <img src="/assets/icons/whatsapp.svg" alt="" width="26" height="26" loading="lazy" /><img src="/assets/icons/telegram.svg" alt="" width="26" height="26" loading="lazy" /><img src="/assets/icons/shopee.svg" alt="" width="26" height="26" loading="lazy" /><img src="/assets/icons/gojek.svg" alt="" width="26" height="26" loading="lazy" /><img src="/assets/icons/tiktok.svg" alt="" width="26" height="26" loading="lazy" />
            </div>
            <ul className="rows state-rows">
              <li><span className="rows__name">Nomor</span><span className="rows__value">sementara, sekali pakai</span></li>
              <li><span className="rows__name">Kode</span><span className="rows__value">kedaluwarsa mengikuti order</span></li>
              <li><span className="rows__name">Saldo</span><span className="rows__value">kembali bila order batal</span></li>
            </ul>
            <div className="grid proof" data-moment="counter-rolls">
              <div className="span-4 stat"><p className="t-stat">8</p><p className="t-small muted">server nomor OTP</p></div>
              <div className="span-4 stat"><p className="t-stat">24</p><p className="t-small muted">jam layanan otomatis</p></div>
              <div className="span-4 stat"><p className="t-stat">1.000</p><p className="t-small muted">rupiah deposit minimum</p></div>
            </div>
            <p className="t-small" style={{ marginTop: 'var(--s-5)' }}><Link className="link" href="/kebijakan">Baca kebijakan refund</Link></p>
          </div>
        </section>

        {/* STEPS */}
        <section className="section" id="cara" aria-labelledby="cara-h">
          <div className="wrap">
            <div className="section-head">
              <h2 id="cara-h">Tiga langkah dari saldo ke kode</h2>
              <p>Mulai dari deposit, berakhir dengan kode verifikasi di layar.</p>
            </div>
            <div className="grid grid--top">
              <div className="span-6">
                <ol className="steps">
                  <li><h3><span className="step-num">1</span> Isi saldo</h3><p>Deposit QRIS mulai Rp 10.000. Saldo bisa dipakai kapan saja dan tidak hangus.</p></li>
                  <li><h3><span className="step-num">2</span> Pilih server, negara dan layanan OTP</h3><p>Harga per nomor tampil sebelum kamu bayar. Stok nomor mengikuti server yang aktif.</p></li>
                  <li><h3><span className="step-num">3</span> Ambil kode OTP</h3><p>Kode masuk otomatis ke order. Salin, lalu lanjutkan verifikasi di aplikasi tujuan.</p></li>
                </ol>
              </div>
              <div className="span-6 start-7">
                <div className="phone ui" role="img" aria-label="Layar ponsel: kode OTP 482 913 dari WhatsApp dengan sisa waktu dan tombol salin.">
                  <div className="phone__screen" aria-hidden="true">
                    <div className="phone__bar"><span>yatoshi.store</span><b>SEGAR</b></div>
                    <div className="phone__head"><img src="/assets/icons/whatsapp.svg" alt="" width="14" height="14" loading="lazy" />WhatsApp · Indonesia</div>
                    <div className="phone__code"><b>482 913</b><span>Kode OTP · Server 4</span></div>
                    <div className="phone__timer"><i></i></div>
                    <div className="phone__actions"><span>Salin kode</span><span>Ganti nomor</span></div>
                    <dl className="phone__rows">
                      <div><dt>Layanan</dt><dd>WhatsApp</dd></div>
                      <div><dt>Negara</dt><dd>Indonesia</dd></div>
                      <div><dt>Server</dt><dd>Server 4</dd></div>
                      <div><dt>Harga</dt><dd>Rp 3.500</dd></div>
                      <div><dt>Status</dt><dd>OTP diterima</dd></div>
                    </dl>
                    <div className="phone__hist">
                      <span>Order sebelumnya</span>
                      <div><img src="/assets/icons/shopee.svg" alt="" width="14" height="14" loading="lazy" />Shopee · Indonesia<em>Rp 4.500</em></div>
                      <div><img src="/assets/icons/tiktok.svg" alt="" width="14" height="14" loading="lazy" />TikTok · Malaysia<em>Rp 2.000</em></div>
                    </div>
                    <p className="phone__note">Kode kedaluwarsa dalam 02:41</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PRICING */}
        <section className="section" id="harga" aria-labelledby="harga-h">
          <div className="wrap">
            <div className="grid grid--top">
              <div className="span-6">
                <div className="section-head">
                  <h2 id="harga-h">Isi saldo, pakai untuk apa saja</h2>
                  <p>Deposit mulai Rp 10.000 lewat QRIS. Saldo tidak hangus dan tidak ada biaya langganan.</p>
                </div>
                <ul className="rows">
                  <li><span className="rows__name">Rp 25.000</span><span className="rows__value">deposit cepat</span></li>
                  <li><span className="rows__name">Rp 50.000</span><span className="rows__value">paling sering dipilih</span></li>
                  <li><span className="rows__name">Rp 250.000</span><span className="rows__value">beberapa order</span></li>
                  <li><span className="rows__name">Rp 1.000.000</span><span className="rows__value">hemat biaya admin</span></li>
                </ul>
                <p className="t-small" style={{ marginTop: 'var(--s-5)' }}>Minimal Rp 10.000, maksimal Rp 9.000.000 per deposit. Nominal lain bebas diisi dari dasbor.</p>
              </div>
              <div className="span-6 start-7">
                <div className="deposit ui" role="img" aria-label="Panel deposit: nominal dipilih, kode QRIS, dan total pembayaran.">
                  <div className="deposit__head" aria-hidden="true"><b>Isi saldo</b><span>QRIS · Dipay</span></div>
                  <div className="deposit__amounts" aria-hidden="true">
                    <span>25.000</span><span className="is-on">50.000</span><span>250.000</span><span>1.000.000</span>
                  </div>
                  <div className="deposit__pay" aria-hidden="true">
                    <span className="deposit__qr">{qrCells()}</span>
                    <div><b className="t-card">Scan, lalu bayar</b><small>Buka e-wallet atau m-banking, pilih QRIS, dan bayar tepat sesuai total. Saldo masuk otomatis.</small></div>
                  </div>
                  <div className="deposit__total" aria-hidden="true"><span className="t-small muted">Total bayar</span><b>Rp 50.000</b></div>
                  <div className="deposit__line" aria-hidden="true"><span>Metode</span><b>QRIS · Dipay</b></div>
                  <div className="deposit__line" aria-hidden="true"><span>Batas waktu</span><b>15 menit</b></div>
                  <Link className="btn btn--primary" href="/dashboard">Isi saldo di dasbor</Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="section" id="faq" style={{ '--hm': 2 }} aria-labelledby="faq-h">
          <div className="wrap">
            <div className="section-head"><h2 id="faq-h">Pertanyaan tentang OTP, saldo dan deposit</h2></div>
            <div className="grid grid--top">
              <div className="span-6">
                <div className="faq">
                  <div className="faq__item"><h3>Bagaimana cara deposit saldo?</h3><p>Buka menu Deposit di dasbor, pilih nominal, lalu bayar QRIS lewat e-wallet atau m-banking. Saldo masuk otomatis setelah pembayaran diterima.</p></div>
                  <div className="faq__item"><h3>Kode OTP tidak masuk, apa yang harus kulakukan?</h3><p>Coba tombol Minta Kode atau Resend OTP di order. Kalau masih kosong, batalkan order supaya saldo kembali, lalu coba layanan lain.</p></div>
                  <div className="faq__item"><h3>Apakah saldo OTP kembali kalau order batal?</h3><p>Ya, untuk order yang batal atau kedaluwarsa tanpa OTP. Nomor yang sudah menerima OTP tidak bisa direfund.</p></div>
                  <div className="faq__item"><h3>Berapa lama nomor OTP aktif?</h3><p>Nomor bersifat sementara dan mengikuti batas waktu order. Jangan pakai untuk akun penting: nomor sekali pakai bisa membuat akun kehilangan akses.</p></div>
                </div>
              </div>
              <div className="span-6 start-7 faq-side">
                <div className="faq-side__box">
                  <b>Butuh bantuan order?</b>
                  <p>Pantau pengumuman dan testimoni di channel resmi. Untuk kendala order, sertakan ID order dari halaman Riwayat.</p>
                  <div className="faq-chat ui" aria-hidden="true">
                    <div className="faq-chat__head"><img src="/assets/icons/telegram.svg" alt="" width="26" height="26" loading="lazy" /><b>@informasinokosyatoshi</b><span>Channel</span></div>
                    <div className="faq-chat__msg">Order WhatsApp server 4 selesai. Kode OTP dikirim ke akun pembeli.</div>
                    <div className="faq-chat__msg faq-chat__msg--out">Stok Shopee Indonesia tersedia lagi.</div>
                    <div className="faq-chat__msg">Deposit QRIS masuk otomatis, rata-rata di bawah satu menit.</div>
                    <div className="faq-chat__foot"><span>Ikuti channel</span><em>24 jam</em></div>
                  </div>
                </div>
                <div className="faq-side__box">
                  <b>Jam layanan</b>
                  <p>Order dan OTP berjalan otomatis 24 jam. Balasan admin mengikuti jam kerja.</p>
                  <div className="faq-channel ui" aria-hidden="true">
                    <span><b>Order otomatis</b><small>Setiap hari, 24 jam</small></span>
                    <span className="app-chip app-chip--live">Aktif</span>
                  </div>
                </div>
                <p className="faq-side__links"><a className="link" href="https://t.me/informasinokosyatoshi">Buka channel Yatoshi</a> <Link className="link" href="/kebijakan">Kebijakan dan peraturan</Link> <Link className="link" href="/masuk">Masuk ke akun</Link></p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER.CLOSING: close-word (row 1) and the directory (row 2) */}
      <footer className="footer closing" id="contact" style={{ '--hm': 2 }} aria-labelledby="close-h">
        <div className="wrap">
          <div className="closing__cta close--word">
            <div className="section-head--split">
              <div><h2 id="close-h">Isi saldo, lalu beli nomor OTP</h2><p className="t-lead">Deposit QRIS mulai Rp 10.000. Kode OTP masuk otomatis ke dasbor.</p></div>
              <Link className="btn btn--primary" href="/dashboard">Beli nomor OTP<svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path className="m-arrow__stem" d="M1 6h8" /><path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" /></svg></Link>
            </div>
            <p className="close__word" aria-hidden="true">Yatoshi</p>
          </div>
          <div className="closing__links">
            <div className="grid">
              <div className="span-6 stack-4">
                <a className="nav__logo" href="#top"><span className="mark" data-mark="ring" aria-hidden="true"></span>Yatoshi</a>
                <p className="footer__lede">Nomor OTP, produk digital dan panel hosting dengan satu saldo.</p>
              </div>
              <div className="span-2 footer__col"><h3>Produk</h3><ul><li><a href="#layanan">Nomor OTP</a></li><li><a href="#layanan">Produk digital</a></li><li><a href="#layanan">Panel hosting</a></li><li><a href="#harga">Harga</a></li></ul></div>
              <div className="span-2 footer__col"><h3>Bantuan</h3><ul><li><a href="#faq">FAQ</a></li><li><Link href="/kebijakan">Kebijakan</Link></li><li><a href="https://t.me/informasinokosyatoshi">Channel Telegram</a></li></ul></div>
              <div className="span-2 footer__col"><h3>Akun</h3><ul><li><Link href="/masuk">Masuk</Link></li><li><Link href="/masuk#daftar">Daftar</Link></li><li><Link href="/dashboard">Dasbor</Link></li><li><Link href="/admin">Admin</Link></li></ul></div>
            </div>
            <div className="footer__legal">
              <span>© 2026 Yatoshi &nbsp; <Link href="/kebijakan">Kebijakan</Link></span>
              <div className="socials"></div>
              <span className="t-small muted">Layanan otomatis 24 jam</span>
            </div>
          </div>
        </div>
      </footer>

      {/* runtime desain: nav, accordion, motion dan layout dari prototype/assets */}
      <Script src="/assets/system.js" type="module" strategy="afterInteractive" />
      <Script src="/assets/motion/motion.js" type="module" strategy="afterInteractive" />
      <Script src="/assets/layout/layout.js" type="module" strategy="afterInteractive" />
    </>
  );
}
