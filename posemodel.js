// Modelo de pose: 'full' (preciso) o 'lite' (rápido). Por defecto full, salvo en equipos modestos.
const lowEnd = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 4) <= 2;
export function poseModel() {
  const v = new URLSearchParams(location.search).get('modelo') || localStorage.getItem('posemodel');
  return v === 'full' || v === 'lite' ? v : lowEnd ? 'lite' : 'full';
}
export const poseModelFile = () => 'pose_landmarker_' + poseModel() + '.task';
export const modelLabel = () => '🎯 Detector: ' + (poseModel() === 'full' ? 'Preciso' : 'Rápido');
// selector en el panel de ajustes; al cambiar se recarga para volver a cargar el detector
export function addModelSelect() {
  const m = document.getElementById('menu');
  if (m) {
    const b = document.createElement('div'); b.textContent = modelLabel();
    b.style.cssText = 'font:700 13px system-ui;color:#ffd43b;border:1px solid #ffd43b66;border-radius:99px;padding:3px 12px';
    const h = m.querySelector('h2'); if (h) h.after(b); else m.prepend(b);
  }
  const p = document.getElementById('panel'); if (!p) return;
  const l = document.createElement('label');
  l.innerHTML = 'Detector <select><option value="full">Preciso</option><option value="lite">Rápido</option></select>';
  const s = l.querySelector('select'); s.value = poseModel();
  s.onchange = () => { localStorage.setItem('posemodel', s.value); const u = new URL(location.href); u.searchParams.delete('modelo'); location.replace(u); };
  p.appendChild(l);
}
