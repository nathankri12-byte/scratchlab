(function () {
  const style = document.createElement("style");
  style.textContent = "html:not(.lc-auth-ready) body{visibility:hidden!important}";
  document.head.appendChild(style);

  const PROJECT_URL = "https://mnquvazmphzrzkozqqql.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_uRgpNfVBgpv2FASaHeCnGw_BqMjHlMg";

  function returnToCampus() {
    try {
      if (window.top && window.top !== window.self) {
        window.top.location.replace(new URL("index.html", window.location.href).href);
        return;
      }
    } catch (_) {}
    window.location.replace(new URL("index.html", window.location.href).href);
  }

  const loader = document.createElement("script");
  loader.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  loader.onload = async function () {
    try {
      const client = window.supabase.createClient(PROJECT_URL, PUBLISHABLE_KEY);
      client.auth.onAuthStateChange(function (_event, session) {
        if (!session) returnToCampus();
      });
      const { data, error } = await client.auth.getSession();
      if (error || !data.session) {
        returnToCampus();
        return;
      }
      document.documentElement.classList.add("lc-auth-ready");
    } catch (_) {
      returnToCampus();
    }
  };
  loader.onerror = returnToCampus;
  document.head.appendChild(loader);
})();