import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

type ModulePageProps = { titleKey: "hub" | "rankBot" | "warAlly" };

export function ModulePage({ titleKey }: ModulePageProps) {
  const { t } = useTranslation();
  return (
    <section className="module-placeholder">
      <Link to="/" className="back-link">← {t("backHome")}</Link>
      <div className="placeholder-mark">XDN</div>
      <h1>{t(titleKey)}</h1>
      <p>{t("comingSoon")}</p>
      <span className="placeholder-note">MODULE FOUNDATION · V1</span>
    </section>
  );
}