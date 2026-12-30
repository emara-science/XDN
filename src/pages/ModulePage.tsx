import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

type ModulePageProps = { titleKey: "hub" | "rankBot" | "warAlly" };

const panels = {
  hub: [
    { icon: "◉", title: "Alliance Chat", detail: "A shared space for members to communicate." },
    { icon: "▤", title: "Announcements", detail: "Official updates published by alliance leadership." },
    { icon: "⌖", title: "Player Guide", detail: "Guides, tips and researched game knowledge." },
  ],
  rankBot: [
    { icon: "▦", title: "Weekly Records", detail: "Collect activity evidence and review each reporting week." },
    { icon: "◫", title: "Activity Review", detail: "Power, kills, hunting and Dragon Arena participation." },
    { icon: "↗", title: "Final Report", detail: "A weekly PDF with development evaluations and recommendations." },
  ],
  warAlly: [
    { icon: "✥", title: "Diplomacy", detail: "Keep track of allies, enemies and open alliances." },
    { icon: "⚔", title: "War Calendar", detail: "Coordinate upcoming wars and alliance events." },
    { icon: "◷", title: "War Updates", detail: "A shared place for important battlefield updates." },
  ],
};

export function ModulePage({ titleKey }: ModulePageProps) {
  const { t } = useTranslation();
  const items = panels[titleKey];

  return (
    <section className="module-page">
      <Link to="/" className="back-link">← {t("backHome")}</Link>
      <div className="module-page-heading">
        <span className="eyebrow">XDN ALLIANCE PLATFORM</span>
        <h1>{t(titleKey)}</h1>
        <p>{t(titleKey + "Description")}</p>
      </div>
      <div className="module-status">
        <span className="status-dot" />
        <span>Workspace foundation</span>
        <span className="status-separator">·</span>
        <span>Secure member access will be enabled with the backend</span>
      </div>
      <div className="workspace-grid">
        {items.map((item, index) => (
          <article className="workspace-card" key={item.title}>
            <span className="workspace-index">0{index + 1}</span>
            <span className="workspace-icon" aria-hidden="true">{item.icon}</span>
            <h2>{item.title}</h2>
            <p>{item.detail}</p>
            <span className="workspace-state">PLANNED WORKSPACE</span>
          </article>
        ))}
      </div>
      <div className="module-security-note">
        <strong>Access control</strong>
        <p>Member permissions will be enforced by the database, not only by the interface.</p>
      </div>
    </section>
  );
}
