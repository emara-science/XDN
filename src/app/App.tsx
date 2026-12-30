import { useEffect } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supportedLanguages, type LanguageCode } from "../i18n";
import { HomePage } from "../pages/HomePage";
import { ModulePage } from "../pages/ModulePage";
import { supabase } from "../lib/supabase";

function LanguageBar() {
  const { i18n, t } = useTranslation();
  const current = (i18n.resolvedLanguage || "en") as LanguageCode;

  async function changeLanguage(code: LanguageCode) {
    await i18n.changeLanguage(code);
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      await supabase.from("profiles").update({ preferred_language: code }).eq("user_id", data.user.id);
    }
  }

  return (
    <header className="topbar">
      <Link className="brand" to="/" aria-label="XDN Alliance home">
        <span className="brand-mark">X</span>
        <span>XDN <small>ALLIANCE</small></span>
      </Link>
      <a className="app-download-link" href="https://github.com/emara-science/XDN/releases/latest/download/XDN.apk" aria-label="Download XDN Android app">↓ <span>Download App</span></a>
      <label className="language-control">
        <span>{t("language")}</span>
        <select value={current} onChange={(event) => void changeLanguage(event.target.value as LanguageCode)}>
          {supportedLanguages.map((language) => (
            <option value={language.code} key={language.code}>{language.nativeName}</option>
          ))}
        </select>
      </label>
    </header>
  );
}

export default function App() {
  const location = useLocation();
  const { i18n } = useTranslation();

  useEffect(() => {
    if (localStorage.getItem("xdn-language")) return;
    let alive = true;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (!alive || !data.user) return;
      const { data: profile } = await supabase.from("profiles").select("preferred_language").eq("user_id", data.user.id).maybeSingle();
      if (alive && profile?.preferred_language) await i18n.changeLanguage(profile.preferred_language);
    });
    return () => { alive = false; };
  }, [i18n]);

  useEffect(() => {
    const language = i18n.resolvedLanguage || "en";
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [i18n.resolvedLanguage, location.pathname]);

  return (
    <div className="app-shell">
      <LanguageBar />
      <main className="page-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/hub/*" element={<ModulePage titleKey="hub" />} />
          <Route path="/rank-bot/*" element={<ModulePage titleKey="rankBot" />} />
          <Route path="/war-ally/*" element={<ModulePage titleKey="warAlly" />} />
          <Route path="/hard-management/*" element={<ModulePage titleKey="hardManagement" />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </main>
      <footer className="site-footer">XDN ALLIANCE <span>•</span> {new Date().getFullYear()}</footer>
    </div>
  );
}