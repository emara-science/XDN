import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

const sections = [
  { key: "hub", path: "/hub", icon: "◈", tone: "blue", active: true },
  { key: "rankBot", path: "/rank-bot", icon: "⌘", tone: "red", active: true },
  { key: "warAlly", path: "/war-ally", icon: "⚔", tone: "navy", active: true },
  { key: "hardManagement", path: "/hard-management", icon: "◆", tone: "white", active: true },
] as const;

export function HomePage() {
  const { t } = useTranslation();

  return (
    <section className="home">
      <div className="hero">
        <div className="hero-emblem">XDN</div>
        <p className="eyebrow">ALLIANCE PLATFORM</p>
        <h1>{t("welcome")}</h1>
        <p className="tagline">{t("tagline")}</p>
      </div>
      <div className="section-heading">
        <span>{t("chooseSection")}</span>
        <span className="section-line" />
      </div>
      <div className="module-grid">
        {sections.map((section, index) => {
          const content = (
            <>
              <span className="module-number">0{index + 1}</span>
              <span className="module-icon" aria-hidden="true">{section.icon}</span>
              <span className="module-title">{t(section.key)}</span>
              <span className="module-description">{t(section.key + "Description")}</span>
              <span className="module-arrow" aria-hidden="true">↗</span>
            </>
          );
          return section.active ? (
            <Link className={`module-card ${section.tone}`} to={section.path} key={section.key}>
              {content}
            </Link>
          ) : (
            <div className={`module-card ${section.tone} disabled`} key={section.key} aria-disabled="true">
              {content}
              <span className="locked-label">{t("comingSoon")}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}