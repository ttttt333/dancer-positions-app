import { useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ChoreoCoreLogo } from "../../components/ChoreoCoreLogo";
import { btnSecondary } from "../../components/stageButtonStyles";
import { useI18n } from "../../i18n/I18nContext";
import {
  LEGAL_PATHS,
  PRIVACY_EN,
  PRIVACY_JA,
  TERMS_EN,
  TERMS_JA,
  type LegalDoc,
} from "../../lib/legalDocs";
import { TOKUSHOHO_PATH } from "../../lib/commercialDisclosure";
import { shell } from "../../theme/choreoShell";

const pageWrap: CSSProperties = {
  minHeight: "100dvh",
  background: `radial-gradient(1200px 600px at 10% -10%, ${shell.brandGlow}, transparent 55%), ${shell.bgDeep}`,
  color: shell.text,
  fontFamily:
    "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Hiragino Sans', 'Noto Sans JP', sans-serif",
};

const footerLink: CSSProperties = {
  color: shell.textMuted,
  textDecoration: "underline",
  textUnderlineOffset: 3,
  display: "inline-flex",
  alignItems: "center",
  minHeight: 44,
  padding: "0 4px",
  fontSize: 13,
};

/** 利用規約／プライバシーポリシー（日本語正文・英語版切替） */
export function LegalDocPage({ kind }: { kind: "terms" | "privacy" }) {
  const { t, locale } = useI18n();
  const [lang, setLang] = useState<"ja" | "en">(locale === "ja" ? "ja" : "en");
  const doc: LegalDoc =
    kind === "terms"
      ? lang === "ja"
        ? TERMS_JA
        : TERMS_EN
      : lang === "ja"
        ? PRIVACY_JA
        : PRIVACY_EN;

  return (
    <div style={pageWrap}>
      <header
        style={{
          borderBottom: `1px solid ${shell.border}`,
          background: shell.bgChrome,
          padding:
            "max(10px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) 10px max(16px, env(safe-area-inset-left, 0px))",
        }}
      >
        <div
          style={{
            maxWidth: 820,
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              textDecoration: "none",
              color: shell.text,
              minHeight: 44,
            }}
          >
            <ChoreoCoreLogo height={36} title="ChoreoCore" withWordmark />
          </Link>
          <div style={{ flex: 1, minWidth: 8 }} />
          <div role="group" aria-label="Language" style={{ display: "flex", gap: 6 }}>
            {(["ja", "en"] as const).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={lang === l}
                onClick={() => setLang(l)}
                style={{
                  ...btnSecondary,
                  minHeight: 44,
                  padding: "8px 16px",
                  fontSize: 13,
                  fontWeight: lang === l ? 700 : 500,
                  opacity: lang === l ? 1 : 0.65,
                }}
              >
                {l === "ja" ? "日本語" : "English"}
              </button>
            ))}
          </div>
          <Link
            to="/"
            style={{
              ...btnSecondary,
              minHeight: 44,
              display: "inline-flex",
              alignItems: "center",
              padding: "8px 14px",
              fontSize: 13,
              textDecoration: "none",
            }}
          >
            {t("legal.tokushoho.home")}
          </Link>
        </div>
      </header>

      <main style={{ maxWidth: 820, margin: "0 auto", padding: "20px 18px 48px" }}>
        <p
          style={{
            margin: "8px 0 4px",
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: "0.14em",
            color: shell.accent,
          }}
        >
          LEGAL
        </p>
        <h1 style={{ margin: "0 0 8px", fontSize: 26, fontWeight: 750, letterSpacing: "-0.02em" }}>
          {doc.title}
        </h1>
        <p style={{ margin: "0 0 18px", fontSize: 13, color: shell.textMuted }}>
          {doc.updatedLabel}
        </p>
        <article
          style={{
            padding: "18px 18px 8px",
            borderRadius: 12,
            border: `1px solid ${shell.border}`,
            background: shell.surface,
            fontSize: 14,
            lineHeight: 1.75,
          }}
        >
          <p style={{ margin: "0 0 18px" }}>{doc.intro}</p>
          {doc.sections.map((section) => (
            <section key={section.heading} style={{ marginBottom: 20 }}>
              <h2 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700 }}>
                {section.heading}
              </h2>
              {section.body.map((paragraph, i) => (
                <p key={i} style={{ margin: "0 0 8px", whiteSpace: "pre-wrap" }}>
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </article>

        <nav
          aria-label={t("legal.navAria")}
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "4px 14px",
            marginTop: 20,
          }}
        >
          <Link to={LEGAL_PATHS.terms} style={footerLink}>
            {t("legal.terms.link")}
          </Link>
          <Link to={LEGAL_PATHS.privacy} style={footerLink}>
            {t("legal.privacy.link")}
          </Link>
          <Link to={TOKUSHOHO_PATH} style={footerLink}>
            {t("legal.tokushoho.link")}
          </Link>
        </nav>
      </main>
    </div>
  );
}
