// Anuncios (solo en la app Android): un intersticial al terminar algunas partidas, nunca durante el juego.
// Antes de publicar: poner TEST=false y los IDs reales de AdMob (APP_ID tambien va en AndroidManifest.xml).
(() => {
  if (!window.Capacitor || !Capacitor.isNativePlatform || !Capacitor.isNativePlatform()) { window.camAds = {gameOver() {}}; return; }
  const TEST = true;
  const INTERSTITIAL_ID = TEST ? 'ca-app-pub-3940256099942544/1033173712' : 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY';
  const EVERY = 2, MIN_GAP_MS = 90000, FIRST_AFTER = 2;     // cada 2 partidas, con 90 s de separacion minima, nunca tras la primera
  const AdMob = Capacitor.registerPlugin('AdMob');
  let ready = false, loaded = false, games = +(sessionStorage.getItem('camGames') || 0), lastAd = 0;

  async function init() {
    try {
      // consentimiento (UMP / RGPD / EEE-Reino Unido); en otras regiones no muestra nada
      try {
        const info = await AdMob.requestConsentInfo();
        if (info.isConsentFormAvailable && info.status === 'REQUIRED') await AdMob.showConsentForm();
      } catch (e) { console.warn('consent', e); }
      await AdMob.initialize({initializeForTesting: TEST, tagForUnderAgeOfConsent: false, tagForChildDirectedTreatment: false});
      ready = true; preload();
    } catch (e) { console.warn('AdMob init', e); }
  }
  async function preload() {
    if (!ready || loaded) return;
    try { await AdMob.prepareInterstitial({adId: INTERSTITIAL_ID, isTesting: TEST}); loaded = true; }
    catch (e) { console.warn('prepare', e); setTimeout(preload, 60000); }
  }
  AdMob.addListener && AdMob.addListener('onAdDismissed', () => { loaded = false; setTimeout(preload, 1000); });
  AdMob.addListener && AdMob.addListener('onAdFailedToShow', () => { loaded = false; setTimeout(preload, 5000); });

  window.camAds = {
    // llamar cuando termina una partida (pantalla de resultados)
    gameOver() {
      games++; sessionStorage.setItem('camGames', games);
      if (games < FIRST_AFTER || games % EVERY !== 0 || Date.now() - lastAd < MIN_GAP_MS || !ready || !loaded) return;
      setTimeout(async () => {
        try { lastAd = Date.now(); await AdMob.showInterstitial(); } catch (e) { console.warn('show', e); }
      }, 2500);                                           // deja ver el resultado antes
    },
  };
  init();
})();
